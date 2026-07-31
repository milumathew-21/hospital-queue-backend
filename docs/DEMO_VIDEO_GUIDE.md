# Demo Video Guide & Presentation Script (5–10 Minutes)

**Hospital Appointment & Queue Management System**  
*Assignment Deliverable 4 - Video Presentation Script & Demo Outline*

---

## 📽️ Video Recording Overview

- **Target Duration**: 5 to 8 Minutes
- **Required Sections**: Problem Introduction, System Architecture Overview, Live Walkthrough of all 7 APIs, Redis Queue & Cache Verification, Real-Time WebSockets Event Stream, AI Slot Recommendation Engine.

---

## 🎬 Step-by-Step Video Script & Timeline

### Section 1: Introduction & Objective (0:00 - 1:00)
- **Visual**: Show GitHub Repository README and `docs/SYSTEM_DESIGN.md`.
- **Script**:
  > *"Hello everyone! In this presentation, I am demonstrating the backend design and implementation for the **Hospital Appointment and Queue Management System** built with Node.js, Express (MVC), SQLite/PostgreSQL, Redis queueing and caching, real-time WebSockets event broadcasting, and an AI-driven slot recommendation engine.*
  > *Our backend exposes 7 RESTful APIs that fulfill all mandatory assignment requirements including input validation, database transactions, Redis list manipulation, event triggers, and pattern analytics."*

---

### Section 2: Architecture & MVC Overview (1:00 - 2:00)
- **Visual**: Open VS Code showing project directory structure (`src/controllers`, `src/services`, `src/models`, `src/config`).
- **Script**:
  > *"Let's examine the project structure. We follow strict **MVC Architecture**:
  > - **Routes**: Bind REST endpoints with validation schemas using Zod.
  > - **Controllers**: Handle HTTP request/response formatting.
  > - **Services**: Contain core business logic for appointment booking, queue indexing, slot caching, and AI scoring.
  > - **Models**: Manage relational persistence in SQLite/PostgreSQL.
  > - **Redis Config**: Utilizes `ioredis` with an automatic in-memory fallback so the application runs seamlessly on any machine."*

---

### Section 3: Live Demo - All 7 REST APIs (2:00 - 6:00)

Open the Interactive Web Dashboard at `http://localhost:3000` or use cURL/Postman.

#### Demo Step 1: Check Slot Availability & Redis Caching (API 6)
- **Action**: Click "Check Cache" for Dr. Sarah Jenkins (`doc-101`).
- **Script**: *"First, API 6 computes open slots. The initial request performs a DB calculation and caches results in Redis (`slots:doctor:doc-101:date`). The second request returns a ⚡ REDIS CACHE HIT instantly."*

#### Demo Step 2: Book Appointment & Redis Queue Insertion (API 1)
- **Action**: Fill the booking form for patient John Doe (`pat-201`) at time `11:30`, click "Create & Queue Patient".
- **Script**: *"API 1 validates the input payload, inserts the appointment into DB, pushes patient `pat-201` into the Redis Queue (`queue:doctor:doc-101`), invalidates the slot cache in Redis, and emits a real-time event."*

#### Demo Step 3: Fetch Live Doctor Queue from Redis (API 2)
- **Action**: Point to the "Current Waiting Line" panel.
- **Script**: *"API 2 executes `LRANGE queue:doctor:doc-101 0 -1` on Redis to return the ordered queue list enriched with patient details."*

#### Demo Step 4: Peek Next Patient (API 4)
- **Action**: Click "⚡ Get Next Patient".
- **Script**: *"API 4 inspects the head of the Redis queue (`LRANGE 0 0`) and returns next patient details."*

#### Demo Step 5: Run AI Slot Recommendation Engine (API 7)
- **Action**: Click "🧠 Analyze Patterns".
- **Script**: *"API 7 evaluates candidate time slots using our Multi-Attribute Utility Optimization engine. It analyzes historical queue congestion, wait times, and cancellation risks to output ranked recommendations with confidence scores (e.g. 94%) and clear explanations."*

#### Demo Step 6: Update Consultation Status & Event Dispatch (API 3)
- **Action**: Select status `Completed` for an appointment and click "Update Status & Emit Event".
- **Script**: *"API 3 updates status in DB to `completed`. Because the status is completed, it pops the patient from the Redis queue (`LREM`), determines the next patient in line, and triggers a real-time WebSocket event (`patient:next`) alerting the doctor."*

#### Demo Step 7: Cancel Appointment & Purge Queue (API 5)
- **Action**: Run `DELETE /api/appointments/:id`.
- **Script**: *"API 5 marks the appointment as cancelled in DB, purges the patient from Redis queue, and clears cached slots."*

---

### Section 4: Integration Test Suite & Automated Verification (6:00 - 7:00)
- **Action**: Open terminal and run `npm run test:api`.
- **Script**:
  > *"To ensure 100% code reliability, we have an automated integration test suite that executes all 7 APIs in sequence. As you can see, all 7 tests pass clean with 0 errors!"*

---

### Section 5: Conclusion & Summary (7:00 - 7:30)
- **Visual**: Switch back to README overview.
- **Script**:
  > *"In summary, we have built a complete, assignment-compliant backend system demonstrating MVC architecture, database persistence, Redis queueing & caching, real-time WebSockets event handling, and AI recommendation logic. Thank you!"*

---

## 🧪 Quick Test Commands for Recording

```bash
# 1. Start Server & Dashboard
npm start

# 2. Run Automated API Test Suite
npm run test:api

# 3. Health Check Verification
curl http://localhost:3000/health
```
