# REST API Specifications & Documentation

**Hospital Appointment & Queue Management System**  
*Assignment Deliverable 2 - API Documentation*

---

## Overview

Base URL: `http://localhost:3000/api`  
Content-Type: `application/json`

| # | Endpoint Name | HTTP Method | Route | Description | Technical Features |
|---|---------------|-------------|-------|-------------|--------------------|
| 1 | Create Appointment | `POST` | `/appointments` | Books appointment & adds patient to doctor queue | DB Insert, Redis Queue (`RPUSH`), Cache Invalidation, Event Emitter |
| 2 | Get Doctor Queue | `GET` | `/doctors/:doctor_id/queue` | Fetches ordered live waiting line | Redis List (`LRANGE`), DB Enrichment |
| 3 | Update Consultation Status | `PUT` | `/appointments/:appointment_id/status` | Updates status (`completed`/`in-progress`) & handles queue state | DB Update, Redis Queue (`LREM`), Next Patient Trigger, WebSocket Event |
| 4 | Get Next Patient | `GET` | `/doctors/:doctor_id/next` | Retrieves head patient in queue | Redis Queue (`LRANGE 0 0`) |
| 5 | Cancel Appointment | `DELETE` | `/appointments/:appointment_id` | Cancels booking & purges queue entry | DB Delete/Status, Redis Purge (`LREM`), Cache Invalidation |
| 6 | Get Available Slots | `GET` | `/doctors/:doctor_id/slots` | Computes available time slots | Redis Caching (`SETEX 300s`), DB Fallback |
| 7 | AI Slot Recommendation | `POST` / `GET` | `/doctors/:doctor_id/ai-recommendations` | Suggests optimal time slots based on analytics | Multi-Attribute Heuristic Utility Optimizer Engine |

---

## Detailed Endpoint Specifications

### 1. Create Appointment

- **Endpoint**: `POST /api/appointments`
- **Description**: Books an appointment for a patient with a specific doctor, inserts the record into the database, pushes the patient to the doctor's Redis queue, invalidates cached slots in Redis, and emits a real-time event.

#### Request Body
```json
{
  "patient_id": "pat-201",
  "doctor_id": "doc-101",
  "time_slot": "2026-08-01 10:30",
  "notes": "Annual Cardiology Checkup"
}
```

#### Response (201 Created)
```json
{
  "status": "success",
  "message": "Appointment created successfully and patient queued.",
  "data": {
    "appointment": {
      "id": "apt-8a7f1b2c",
      "patient_id": "pat-201",
      "doctor_id": "doc-101",
      "time_slot": "2026-08-01 10:30",
      "status": "scheduled",
      "notes": "Annual Cardiology Checkup",
      "created_at": "2026-07-31T10:00:00.000Z",
      "updated_at": "2026-07-31T10:00:00.000Z"
    },
    "patient_details": {
      "id": "pat-201",
      "name": "John Doe",
      "age": 34,
      "gender": "Male"
    },
    "doctor_details": {
      "id": "doc-101",
      "name": "Dr. Sarah Jenkins",
      "specialty": "Cardiology"
    },
    "queue_position": 1
  }
}
```

#### cURL Example
```bash
curl -X POST http://localhost:3000/api/appointments \
  -H "Content-Type: application/json" \
  -d '{"patient_id":"pat-201","doctor_id":"doc-101","time_slot":"2026-08-01 10:30"}'
```

---

### 2. Get Doctor Queue

- **Endpoint**: `GET /api/doctors/:doctor_id/queue`
- **Description**: Fetches the ordered list of patients waiting in Redis for the specified doctor.

#### Response (200 OK)
```json
{
  "status": "success",
  "message": "Doctor queue retrieved from Redis successfully.",
  "data": {
    "doctor_id": "doc-101",
    "doctor_name": "Dr. Sarah Jenkins",
    "specialty": "Cardiology",
    "total_queued": 2,
    "queue": [
      {
        "position": 1,
        "patient_id": "pat-201",
        "patient_name": "John Doe",
        "age": 34,
        "gender": "Male",
        "phone": "+1-555-0192"
      },
      {
        "position": 2,
        "patient_id": "pat-202",
        "patient_name": "Jane Smith",
        "age": 29,
        "gender": "Female",
        "phone": "+1-555-0144"
      }
    ]
  }
}
```

#### cURL Example
```bash
curl -X GET http://localhost:3000/api/doctors/doc-101/queue
```

---

### 3. Update Consultation Status

- **Endpoint**: `PUT /api/appointments/:appointment_id/status`
- **Description**: Updates the appointment status (`in-progress`, `completed`, `cancelled`). If completed, removes patient from Redis queue and emits `patient:next` event for the next patient.

#### Request Body
```json
{
  "status": "completed",
  "notes": "Patient prescribed medication"
}
```

#### Response (200 OK)
```json
{
  "status": "success",
  "message": "Consultation status updated to completed.",
  "data": {
    "appointment": {
      "id": "apt-8a7f1b2c",
      "status": "completed",
      "updated_at": "2026-07-31T10:15:00.000Z"
    },
    "status_changed_to": "completed",
    "next_patient_in_queue": {
      "position": 1,
      "patient_id": "pat-202",
      "patient_name": "Jane Smith"
    }
  }
}
```

#### cURL Example
```bash
curl -X PUT http://localhost:3000/api/appointments/apt-seed-1/status \
  -H "Content-Type: application/json" \
  -d '{"status":"completed"}'
```

---

### 4. Get Next Patient

- **Endpoint**: `GET /api/doctors/:doctor_id/next`
- **Description**: Retrieves details of the next patient waiting in the Redis queue without removing them.

#### Response (200 OK)
```json
{
  "status": "success",
  "message": "Next patient retrieved from Redis queue.",
  "data": {
    "doctor_id": "doc-101",
    "doctor_name": "Dr. Sarah Jenkins",
    "has_waiting_patient": true,
    "next_patient": {
      "position": 1,
      "patient_id": "pat-202",
      "patient_name": "Jane Smith",
      "age": 29,
      "gender": "Female"
    }
  }
}
```

#### cURL Example
```bash
curl -X GET http://localhost:3000/api/doctors/doc-101/next
```

---

### 5. Cancel Appointment

- **Endpoint**: `DELETE /api/appointments/:appointment_id`
- **Description**: Cancels an appointment, updates DB, purges entry from Redis queue, and invalidates slot cache.

#### Response (200 OK)
```json
{
  "status": "success",
  "message": "Appointment apt-8a7f1b2c cancelled successfully. Removed from queue and cache invalidated.",
  "data": {
    "success": true,
    "cancelled_appointment_id": "apt-8a7f1b2c"
  }
}
```

#### cURL Example
```bash
curl -X DELETE http://localhost:3000/api/appointments/apt-seed-2
```

---

### 6. Get Available Slots

- **Endpoint**: `GET /api/doctors/:doctor_id/slots?date=YYYY-MM-DD`
- **Description**: Computes open time slots. Checks Redis cache `slots:doctor:{doctor_id}:{date}`. If cache miss, calculates available slots from database and stores in Redis with a 300-second TTL.

#### Response (200 OK - Cache Hit)
```json
{
  "status": "success",
  "message": "Available time slots retrieved successfully.",
  "data": {
    "source": "redis_cache",
    "doctor_id": "doc-101",
    "date": "2026-08-01",
    "available_slots": [
      "2026-08-01 09:00",
      "2026-08-01 09:15",
      "2026-08-01 09:30",
      "2026-08-01 10:00"
    ]
  }
}
```

#### cURL Example
```bash
curl -X GET "http://localhost:3000/api/doctors/doc-101/slots?date=2026-08-01"
```

---

### 7. AI Slot Recommendation

- **Endpoint**: `POST /api/doctors/:doctor_id/ai-recommendations` or `GET`
- **Description**: Evaluates available time slots using a multi-attribute heuristic optimizer analyzing historical queue wait times, congestion patterns, and cancellation risks.

#### Request Query / Body (Optional)
`?date=2026-08-01`

#### Response (200 OK)
```json
{
  "status": "success",
  "message": "AI slot recommendations generated based on historical booking patterns.",
  "data": {
    "doctor_id": "doc-101",
    "doctor_name": "Dr. Sarah Jenkins",
    "specialty": "Cardiology",
    "target_date": "2026-08-01",
    "total_candidates_analyzed": 16,
    "ai_model": "Multi-Attribute Heuristic Utility Optimizer v1.0",
    "recommendations": [
      {
        "time_slot": "2026-08-01 14:15",
        "confidence_score": "94%",
        "raw_score": 0.845,
        "estimated_wait_time_mins": 5,
        "cancellation_risk_level": "Low",
        "reasoning": "Optimal Slot: Low historical wait time (~5 mins), minimal queue congestion, and high completion rate."
      },
      {
        "time_slot": "2026-08-01 14:30",
        "confidence_score": "91%",
        "raw_score": 0.812,
        "estimated_wait_time_mins": 7,
        "cancellation_risk_level": "Low",
        "reasoning": "Recommended Post-Lunch Slot: Doctor is typically on-schedule with lower patient overlap."
      }
    ]
  }
}
```

#### cURL Example
```bash
curl -X POST http://localhost:3000/api/doctors/doc-101/ai-recommendations
```

---

## Error Handling & Standard Responses

All non-2xx responses follow the standard error payload:

```json
{
  "status": "error",
  "error_code": "VALIDATION_ERROR",
  "message": "Input validation failed",
  "details": [
    {
      "field": "patient_id",
      "message": "patient_id is required"
    }
  ]
}
```

Common Error Codes:
- `400 BAD REQUEST`: Validation failure or malformed payload (`VALIDATION_ERROR`).
- `404 NOT FOUND`: Doctor, Patient, or Appointment record not found (`NOT_FOUND`).
- `409 CONFLICT`: Time slot double booking conflict (`CONFLICT`).
- `500 INTERNAL SERVER ERROR`: Unhandled system error (`INTERNAL_SERVER_ERROR`).
