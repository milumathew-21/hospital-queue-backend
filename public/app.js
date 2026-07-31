const socket = io();

// State
let currentDoctorId = 'doc-101';

// DOM Elements
const doctorSelect = document.getElementById('doctorSelect');
const queueList = document.getElementById('queueList');
const queueCount = document.getElementById('queueCount');
const btnNextPatient = document.getElementById('btnNextPatient');
const btnRefreshQueue = document.getElementById('btnRefreshQueue');
const nextPatientBox = document.getElementById('nextPatientBox');
const nextPatientDetails = document.getElementById('nextPatientDetails');

const bookForm = document.getElementById('bookForm');
const patientIdInput = document.getElementById('patientId');
const timeSlotInput = document.getElementById('timeSlot');
const notesInput = document.getElementById('notes');

const updateApptId = document.getElementById('updateApptId');
const updateStatus = document.getElementById('updateStatus');
const btnUpdateStatus = document.getElementById('btnUpdateStatus');

const btnGetSlots = document.getElementById('btnGetSlots');
const cacheBadge = document.getElementById('cacheBadge');
const slotsBox = document.getElementById('slotsBox');
const btnRunAI = document.getElementById('btnRunAI');
const aiResults = document.getElementById('aiResults');
const eventLog = document.getElementById('eventLog');
const btnClearLogs = document.getElementById('btnClearLogs');

// Set default time slot in input
const today = new Date().toISOString().split('T')[0];
timeSlotInput.value = `${today} 11:30`;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  joinDoctorRoom(currentDoctorId);
  fetchQueue(currentDoctorId);
  fetchSlots(currentDoctorId);

  // Event Listeners
  doctorSelect.addEventListener('change', (e) => {
    currentDoctorId = e.target.value;
    joinDoctorRoom(currentDoctorId);
    fetchQueue(currentDoctorId);
    fetchSlots(currentDoctorId);
  });

  btnRefreshQueue.addEventListener('click', () => fetchQueue(currentDoctorId));
  btnNextPatient.addEventListener('click', () => fetchNextPatient(currentDoctorId));
  btnGetSlots.addEventListener('click', () => fetchSlots(currentDoctorId));
  btnRunAI.addEventListener('click', () => runAIRecommendation(currentDoctorId));
  btnClearLogs.addEventListener('click', () => { eventLog.innerHTML = ''; });

  bookForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await createAppointment();
  });

  btnUpdateStatus.addEventListener('click', async () => {
    await updateConsultationStatus();
  });
});

// WebSockets Setup
function joinDoctorRoom(doctorId) {
  socket.emit('join:doctor_room', doctorId);
  logEvent(`Joined WebSocket room doctor:${doctorId}`, 'info');
}

socket.on('queue:updated', (data) => {
  logEvent(`⚡ [Event: queue:updated] ${data.event}`, 'event');
  fetchQueue(currentDoctorId);
});

socket.on('patient:next', (data) => {
  logEvent(`🔔 [Event: patient:next] ${data.message}`, 'success');
  if (data.next_patient) {
    showNextPatientBox(data.next_patient);
  }
});

// API Calls
async function fetchQueue(doctorId) {
  try {
    const res = await fetch(`/api/doctors/${doctorId}/queue`);
    const result = await res.json();
    if (result.status === 'success') {
      renderQueue(result.data.queue);
    }
  } catch (err) {
    logEvent(`Error fetching queue: ${err.message}`, 'info');
  }
}

function renderQueue(queue) {
  queueCount.innerText = queue.length;
  if (!queue || queue.length === 0) {
    queueList.innerHTML = '<div class="empty-state">No patients currently queued for this doctor.</div>';
    return;
  }

  queueList.innerHTML = queue
    .map(
      (item) => `
    <div class="queue-item">
      <div style="display:flex; align-items:center; gap:12px;">
        <div class="queue-pos">${item.position}</div>
        <div>
          <div style="font-weight:600;">${item.patient_name} <span style="font-size:0.75rem; color:#94a3b8;">(${item.patient_id})</span></div>
          <div style="font-size:0.75rem; color:#94a3b8;">Age: ${item.age || 'N/A'} | Gender: ${item.gender || 'N/A'}</div>
        </div>
      </div>
      <button class="btn btn-sm btn-outline" onclick="copyPatientId('${item.patient_id}')">Copy ID</button>
    </div>
  `
    )
    .join('');
}

async function fetchNextPatient(doctorId) {
  try {
    const res = await fetch(`/api/doctors/${doctorId}/next`);
    const result = await res.json();
    if (result.status === 'success') {
      if (result.data.has_waiting_patient) {
        showNextPatientBox(result.data.next_patient);
        logEvent(`API 4: Next patient is ${result.data.next_patient.patient_name} (ID: ${result.data.next_patient.patient_id})`, 'success');
      } else {
        alert('No patients in queue!');
      }
    }
  } catch (err) {
    logEvent(`Error getting next patient: ${err.message}`, 'info');
  }
}

function showNextPatientBox(patient) {
  nextPatientBox.style.display = 'block';
  nextPatientDetails.innerHTML = `
    <strong>Name:</strong> ${patient.patient_name} &nbsp;|&nbsp;
    <strong>Patient ID:</strong> ${patient.patient_id} &nbsp;|&nbsp;
    <strong>Position:</strong> #${patient.position}
  `;
}

async function createAppointment() {
  const patient_id = patientIdInput.value;
  const doctor_id = currentDoctorId;
  const time_slot = timeSlotInput.value;
  const notes = notesInput.value;

  try {
    const res = await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patient_id, doctor_id, time_slot, notes }),
    });

    const result = await res.json();
    if (res.ok) {
      logEvent(`API 1 SUCCESS: Appt ${result.data.appointment.id} created. Queue Position: #${result.data.queue_position}`, 'success');
      fetchQueue(currentDoctorId);
      fetchSlots(currentDoctorId);
      if (result.data.appointment.id) {
        updateApptId.value = result.data.appointment.id;
      }
    } else {
      alert(`Booking Error: ${result.message}`);
    }
  } catch (err) {
    alert(`Error: ${err.message}`);
  }
}

async function updateConsultationStatus() {
  const apptId = updateApptId.value.trim();
  const status = updateStatus.value;

  if (!apptId) {
    alert('Please enter an Appointment ID (e.g. apt-seed-2)');
    return;
  }

  try {
    const res = await fetch(`/api/appointments/${apptId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });

    const result = await res.json();
    if (res.ok) {
      logEvent(`API 3 SUCCESS: Appointment ${apptId} status updated to '${status}'`, 'success');
      fetchQueue(currentDoctorId);
    } else {
      alert(`Update Error: ${result.message}`);
    }
  } catch (err) {
    alert(`Error: ${err.message}`);
  }
}

async function fetchSlots(doctorId) {
  try {
    const res = await fetch(`/api/doctors/${doctorId}/slots?date=${today}`);
    const result = await res.json();
    if (result.status === 'success') {
      const source = result.data.source;
      cacheBadge.innerText = source === 'redis_cache' ? 'REDIS HIT ⚡' : 'DB COMPUTED 💾';
      cacheBadge.className = `badge ${source === 'redis_cache' ? 'badge-cache-hit' : 'badge-cache-miss'}`;

      slotsBox.innerHTML = result.data.available_slots
        .slice(0, 8)
        .map((s) => `<span class="slot-chip">${s.split(' ')[1]}</span>`)
        .join('');

      logEvent(`API 6: Fetched ${result.data.available_slots.length} available slots. Source: ${source}`, 'info');
    }
  } catch (err) {
    logEvent(`Error fetching slots: ${err.message}`, 'info');
  }
}

async function runAIRecommendation(doctorId) {
  try {
    aiResults.innerHTML = '<div class="empty-state">Running AI multi-attribute heuristic analysis...</div>';
    const res = await fetch(`/api/doctors/${doctorId}/ai-recommendations?date=${today}`, {
      method: 'POST',
    });
    const result = await res.json();

    if (result.status === 'success') {
      const recs = result.data.recommendations;
      logEvent(`API 7 SUCCESS: AI engine generated ${recs.length} optimal slot recommendations`, 'success');

      aiResults.innerHTML = recs
        .slice(0, 4)
        .map(
          (item) => `
        <div class="ai-card-item">
          <div class="ai-card-header">
            <strong>⏰ ${item.time_slot.split(' ')[1]}</strong>
            <span class="ai-score">Confidence: ${item.confidence_score}</span>
          </div>
          <div class="ai-reasoning">${item.reasoning}</div>
          <div style="font-size:0.75rem; margin-top:6px; color:#94a3b8;">
            Est. Wait: ~${item.estimated_wait_time_mins} mins | Cancellation Risk: ${item.cancellation_risk_level}
          </div>
        </div>
      `
        )
        .join('');
    }
  } catch (err) {
    aiResults.innerHTML = `<div class="empty-state">Error: ${err.message}</div>`;
  }
}

function logEvent(msg, type = 'info') {
  const time = new Date().toLocaleTimeString();
  const div = document.createElement('div');
  div.className = `log-entry log-${type}`;
  div.innerText = `[${time}] ${msg}`;
  eventLog.prepend(div);
}

function copyPatientId(id) {
  patientIdInput.value = id;
}
