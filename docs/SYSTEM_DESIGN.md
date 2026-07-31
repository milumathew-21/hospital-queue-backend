# System Design Document 

**Hospital Appointment & Queue Management System**  


## 1. Executive Summary & Problem Overview

In modern healthcare and clinical operations, managing patient footfall, appointment scheduling, and doctor queue management requires low-latency, scalable backend infrastructure. Traditional database-only architectures suffer from lock contention, poor queue retrieval latency ($O(N)$ table scans), and lack real-time feedback loops for waiting patients and clinicians.

This backend system addresses these bottlenecks using a **Layered MVC Architecture** paired with:
1. **In-Memory Redis Queue Operations**: Constant time $O(1)$ patient queue pushes and $O(1)$ head pops.
2. **Read-Through Redis Cache**: Fast slot availability lookups with automatic TTL expiration.
3. **Event-Driven Architecture**: WebSockets and Node.js `EventEmitter` for instant queue status updates and next-patient alerts.
4. **AI-Driven Slot Utility Optimization**: An analytical heuristic model predicting optimal time slots to minimize patient waiting time and cancellation risks.

---

## 2. High-Level System Architecture Diagram

```
                        +---------------------------------------+
                        |  Client Applications & Dashboard UI   |
                        |  (REST API Client / WebSocket Stream) |
                        +-------------------+-------------------+
                                            |
                                  HTTP / WebSockets
                                            |
                                            v
     +---------------------------------------------------------------------+
     |                     EXPRESS API GATEWAY & MVC ROUTER                 |
     |  - Request Validation Middleware (Zod)                               |
     |  - Structured Logging (Winston) & Error Handler                      |
     +---------+----------------------------+--------------------+---------+
               |                            |                    |
               v                            v                    v
     +---------+----------+      +----------+----------+      +--+-------+---------+
     |  Appointment       |      |    Queue Service    |      |  Slot & AI         |
     |  Controller        |      |    Controller       |      |  Controller        |
     +---------+----------+      +----------+----------+      +--+-------+---------+
               |                            |                    |
               v                            v                    v
     +---------+----------------------------+--------------------+---------+
     |                          SERVICES LAYER                             |
     |  - AppointmentService  - QueueService  - SlotService  - AIService   |
     +---------+----------------------------+--------------------+---------+
               |                            |                    |
               | DB Transactions            | Redis Ops          | Event Dispatch
               v                            v                    v
     +---------+----------+      +----------+----------+      +--+-----------------+
     | PostgreSQL / SQLite|      |  Redis Cache & Queue|      | Event Bus & Socket |
     |  - Doctors Table   |      |  - List: queue:doc  |      |  - EventEmitter    |
     |  - Patients Table  |      |  - String: slots:doc|      |  - Socket.io Server|
     |  - Appointments DB |      |  - TTL Expiration   |      |  - PubSub          |
     +--------------------+      +---------------------+      +--------------------+
```

---

## 3. Database Schema & Entity-Relationship Design (ERD)

The database persistence layer is modeled as a normalized relational schema supporting doctors, patients, schedules, and appointments.

```
+--------------------+        +--------------------+
|      DOCTORS       |        |      PATIENTS      |
+--------------------+        +--------------------+
| PK id              |        | PK id              |
|    name            |        |    name            |
|    specialty       |        |    age             |
|    max_patients    |        |    gender          |
|    avg_consult_min |        |    phone           |
|    created_at      |        |    email           |
+---------+----------+        +---------+----------+
          |                             |
          | 1                           | 1
          |                             |
          | N                           | N
+---------v----------+        +---------v----------+
|  DOCTOR_SCHEDULES  |        |    APPOINTMENTS    |
+--------------------+        +--------------------+
| PK id              |        | PK id              |
| FK doctor_id       |        | FK patient_id      |
|    day_of_week     |        | FK doctor_id       |
|    start_time      |        |    time_slot       |
|    end_time        |        |    status          |
|    slot_duration   |        |    notes           |
+--------------------+        +--------------------+
```

### Relational Tables Definition

1. **`doctors`**: Stores clinical profiles, daily capacity limits, and baseline consultation duration.
2. **`patients`**: Stores patient demographic records.
3. **`doctor_schedules`**: Maps recurring weekly work hours (e.g. 09:00 to 17:00).
4. **`appointments`**: Holds appointment bookings with status constraints (`scheduled`, `in-progress`, `completed`, `cancelled`).

---

## 4. Redis Usage & Data Structure Design

Redis is leveraged for two core backend functionalities: **Queue Management** and **Response Caching**.

```
Redis In-Memory Key Space
│
├── Queue Structure (Redis List)
│   Key: queue:doctor:{doctor_id}
│   Type: LIST
│   Value: ["pat-201", "pat-202", "pat-203"]
│   Operations: 
│     - RPUSH (Enqueue patient) -> O(1)
│     - LRANGE 0 -1 (Fetch full line) -> O(N)
│     - LREM (Remove completed/cancelled) -> O(N)
│     - LPOP (Call next patient) -> O(1)
│
└── Slot Cache Structure (Key-Value with TTL)
    Key: slots:doctor:{doctor_id}:{YYYY-MM-DD}
    Type: STRING (JSON Array)
    Value: '["2026-08-01 09:00", "2026-08-01 09:15", ...]'
    TTL: 300 seconds
    Operations:
      - GET (Read-through cache hit) -> O(1)
      - SETEX (Write with expiration) -> O(1)
      - DEL (Invalidate on new booking) -> O(1)
```

---

## 5. Event Flow & Real-Time Sequence Diagram

```
Patient/Client           API Controller            Queue/Slot Service          Redis / DB            WebSocket Client
      |                         |                         |                         |                         |
      |-- 1. POST /appointment ->|                         |                         |                         |
      |                         |-- 2. DB Insert -------->|------------------------>| (Insert Appt)           |
      |                         |-- 3. RPUSH Patient ---->|------------------------>| (Push to Redis Queue)   |
      |                         |-- 4. DEL Slot Cache --->|------------------------>| (Purge Cache Key)       |
      |                         |-- 5. Emit Event --------|                         |                         |
      |                         |                         |=========================+========================>| (Broadcast queue:updated)
      |<-- 6. 201 Created ------|                         |                         |                         |
      |                         |                         |                         |                         |
      |                         |                         |                         |                         |
      |-- 7. PUT /status (done)->|                         |                         |                         |
      |                         |-- 8. DB Update Status ->|------------------------>| (Set status=completed)  |
      |                         |-- 9. LREM Patient ----->|------------------------>| (Remove from Redis)     |
      |                         |-- 10. LRANGE Head (Next)|------------------------>| (Peek Next Patient)     |
      |                         |-- 11. Emit Events ------>|                         |                         |
      |                         |                         |=========================+========================>| (Broadcast patient:next)
      |<-- 12. 200 OK ----------|                         |                         |                         |
```

---

## 6. AI Slot Recommendation Engine Design

The system implements a heuristic multi-attribute utility optimization algorithm to solve the clinical slot selection problem.

### Optimization Function

$$\text{Utility}(t) = w_{\text{avail}} \cdot A(t) + w_{\text{wait}} \cdot (1 - C(t)) + w_{\text{cancel}} \cdot (1 - R(t))$$

Where:
- $A(t)$: Remaining slot availability density.
- $C(t)$: Historical queue congestion factor at hour $t$ (0.0 to 1.0).
- $R(t)$: Historical cancellation probability for slot $t$.
- $w_{\text{avail}} = 0.40, w_{\text{wait}} = 0.35, w_{\text{cancel}} = 0.25$.

The calculated score is converted into an AI Confidence Percentage:

$$\text{Confidence Score} = \min\left(99\%, \max\left(65\%, \lfloor \text{Utility}(t) \times 100 \rfloor\right)\right)$$

This allows the backend to generate actionable, ranked recommendations alongside plain-text natural language explanations for patients.

---

## 7. Scalability, Concurrency & Failover Design

1. **Redis Fallback Resilience**: If the external Redis server is unreachable, the system automatically initializes an embedded `InMemoryRedis` emulator, preventing application startup failures.
2. **Cache Invalidation Strategy**: Event-driven cache invalidation ensures stale slot data is immediately purged whenever an appointment is created, updated, or cancelled.
3. **Database Concurrency**: The relational storage layer uses indexed foreign keys (`doctor_id`, `time_slot`, `status`) to avoid table locks during high concurrent request bursts.
