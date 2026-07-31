# Hospital Appointment and Queue Management System 🏥

> **Advanced Backend System Design & AI-driven Data Systems**  
> *Assignment (Project-Based) – 50 Marks Submission*

---

## 📌 Project Overview

This repository contains a full-featured, assignment-compliant backend system for a **Hospital Appointment and Queue Management System** (Option 1). It implements core backend engineering principles including **MVC Architecture**, database persistence, low-latency in-memory **Redis queueing and caching**, real-time **WebSockets / Event-Driven Processing**, and an **AI Slot Recommendation Engine**.

---

## 🚀 Key Technical Features

- **MVC Architecture**: Clean separation between Routes, Controllers, Services, Models, and Middlewares.
- **7 RESTful APIs**: Complete implementation of all required assignment APIs beyond basic CRUD.
- **Relational Database**: Persistent database storage for Doctors, Patients, Schedules, and Appointments (SQLite with PostgreSQL schema compatibility).
- **Redis Queue & Cache**:
  - Redis List data structure (`RPUSH`, `LRANGE`, `LREM`, `LPOP`) for $O(1)$ patient queue management.
  - Read-Through Redis Caching (`SETEX 300s`, `GET`, `DEL`) for doctor slot availability.
  - Automatic in-memory Redis fallback so server runs with 100% zero-configuration resilience on any machine.
- **Real-Time Event Engine**: WebSockets (`socket.io`) and Node.js `EventEmitter` triggering instant queue state updates and `patient:next` calls when consultations complete.
- **AI Slot Recommendation**: Multi-Attribute Utility Optimization engine scoring time slots based on historical wait times, peak queue congestion, and cancellation risks.
- **Interactive UI Dashboard**: Glassmorphism web interface at `http://localhost:3000` to interactively demo all 7 APIs, live queue status, and WebSocket events.

---

## 🛠️ Technology Stack

- **Runtime & Language**: Node.js v24+, ES Modules (JavaScript)
- **Framework**: Express.js
- **Database**: SQLite / PostgreSQL dialect
- **Caching & Queue**: Redis (`ioredis` with embedded memory fallback)
- **Validation**: Zod schema validation
- **Real-Time**: Socket.io & Native EventEmitter
- **Logging**: Winston structured logger

---

## 📋 API Summary Matrix

| # | Endpoint Name | HTTP Method | Endpoint Route | Key Technical Feature |
|---|---------------|-------------|----------------|-----------------------|
| 1 | Create Appointment | `POST` | `/api/appointments` | DB Insert + Redis Queue Push + Cache Purge |
| 2 | Get Doctor Queue | `GET` | `/api/doctors/:doctor_id/queue` | Redis List Lookup (`LRANGE`) + DB Enrichment |
| 3 | Update Consultation Status | `PUT` | `/api/appointments/:appointment_id/status` | DB Status Update + Redis Pop + WebSocket Event |
| 4 | Get Next Patient | `GET` | `/api/doctors/:doctor_id/next` | Redis Head Queue Peek (`LRANGE 0 0`) |
| 5 | Cancel Appointment | `DELETE` | `/api/appointments/:appointment_id` | DB Update + Redis Queue Purge + Cache Invalidation |
| 6 | Get Available Slots | `GET` | `/api/doctors/:doctor_id/slots` | Redis Cache Check (`SETEX 300s`) or DB Compute |
| 7 | AI Slot Recommendation | `POST`/`GET` | `/api/doctors/:doctor_id/ai-recommendations` | AI Multi-Attribute Utility Heuristic Engine |

---

## ⚡ Quick Start Guide

### 1. Installation
Clone the repository and install dependencies:
```bash
git clone <repository-url>
cd hospital-queue-backend
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

### 3. Seed Database & Redis
Pre-populate default doctors, patients, schedules, and sample appointment history:
```bash
npm run seed
```

### 4. Run Server
Start the development server:
```bash
npm start
```
The server will boot up at:
- **Interactive Web Dashboard**: `http://localhost:3000`
- **Health Check**: `http://localhost:3000/health`

---

## 🧪 Running Automated Integration Tests

To run the automated test suite verifying all 7 APIs in sequence:
```bash
npm run test:api
```

---

## 📁 Repository & Project Structure

```
hospital-queue-backend/
├── src/
│   ├── config/
│   │   ├── database.js          # Relational DB connection & query engine
│   │   └── redis.js             # ioredis client with auto memory fallback
│   ├── controllers/             # MVC Controllers
│   │   ├── appointmentController.js
│   │   ├── queueController.js
│   │   └── slotController.js
│   ├── services/                # Business Logic & Core Services
│   │   ├── appointmentService.js
│   │   ├── queueService.js
│   │   ├── slotService.js
│   │   ├── eventService.js
│   │   └── aiService.js
│   ├── models/                  # DB Entity Access Objects
│   │   ├── appointmentModel.js
│   │   ├── doctorModel.js
│   │   └── patientModel.js
│   ├── middlewares/
│   │   ├── validate.js          # Zod payload validator
│   │   └── errorHandler.js      # Global exception handler
│   ├── events/
│   │   └── queueEmitter.js      # Custom EventEmitter bus
│   ├── routes/                  # Express REST Routes
│   │   ├── appointmentRoutes.js
│   │   ├── queueRoutes.js
│   │   └── slotRoutes.js
│   ├── utils/
│   │   ├── logger.js            # Winston logger
│   │   └── seedData.js          # Database seeding script
│   └── app.js                   # Application entry point
├── public/                      # Interactive Visual Dashboard UI
│   ├── index.html
│   ├── style.css
│   └── app.js
├── docs/                        # Mandatory Deliverable Documents
│   ├── API_DOCUMENTATION.md     # Endpoint contracts & request/response specs
│   ├── SYSTEM_DESIGN.md         # 2-3 page Architecture, ERD, Redis & Event design
│   └── DEMO_VIDEO_GUIDE.md      # Presentation script & 5-10 min video guide
├── test/
│   └── apiTest.js               # All 7 APIs integration test suite
├── .env.example
├── package.json
└── README.md
```

---

## 📚 Deliverables Checklist

- [x] **Deliverable 1: Source Code**: Clean MVC architecture with complete business logic.
- [x] **Deliverable 2: API Documentation**: [docs/API_DOCUMENTATION.md](file:///C:/Users/HP/.gemini/antigravity-ide/scratch/hospital-queue-backend/docs/API_DOCUMENTATION.md)
- [x] **Deliverable 3: System Design Document**: [docs/SYSTEM_DESIGN.md](file:///C:/Users/HP/.gemini/antigravity-ide/scratch/hospital-queue-backend/docs/SYSTEM_DESIGN.md)
- [x] **Deliverable 4: Demo Video Guide**: [docs/DEMO_VIDEO_GUIDE.md](file:///C:/Users/HP/.gemini/antigravity-ide/scratch/hospital-queue-backend/docs/DEMO_VIDEO_GUIDE.md)

---

## 📄 License
MIT License.
