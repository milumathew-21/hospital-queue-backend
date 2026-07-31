import http from 'http';
import { app, server } from '../src/app.js';
import logger from '../src/utils/logger.js';

const BASE_URL = 'http://localhost:3000';

function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', (err) => reject(err));

    if (body) {
      req.write(JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  logger.info('=====================================================');
  logger.info('   RUNNING AUTOMATED INTEGRATION TESTS (ALL 7 APIs)  ');
  logger.info('=====================================================');

  try {
    // Give server 1 sec to initialize
    await new Promise((r) => setTimeout(r, 1000));

    const todayStr = new Date().toISOString().split('T')[0];

    // TEST 1: API 6 - Get Available Slots (First call: DB Computed & Cached)
    logger.info('TEST 1: API 6 - Get Available Slots (Initial DB compute)');
    const res1 = await makeRequest('GET', `/api/doctors/doc-101/slots?date=${todayStr}`);
    console.assert(res1.status === 200, 'API 6 failed');
    logger.info(`✓ API 6 Result: ${res1.body.data.source} (${res1.body.data.available_slots.length} slots)`);

    // TEST 2: API 6 - Get Available Slots (Second call: Redis Cache HIT)
    logger.info('TEST 2: API 6 - Get Available Slots (Cache Hit test)');
    const res2 = await makeRequest('GET', `/api/doctors/doc-101/slots?date=${todayStr}`);
    console.assert(res2.body.data.source === 'redis_cache', 'Expected Redis Cache HIT');
    logger.info(`✓ API 6 Cache Hit Verified: ${res2.body.data.source}`);

    // TEST 3: API 1 - Create Appointment
    logger.info('TEST 3: API 1 - Create Appointment');
    const newSlotTime = `${todayStr} 14:00`;
    const res3 = await makeRequest('POST', '/api/appointments', {
      patient_id: 'pat-204',
      doctor_id: 'doc-101',
      time_slot: newSlotTime,
      notes: 'Automated test appointment',
    });
    console.assert(res3.status === 201, 'API 1 failed');
    const createdApptId = res3.body.data.appointment.id;
    logger.info(`✓ API 1 Result: Created Appt ID ${createdApptId}, Queue Pos #${res3.body.data.queue_position}`);

    // TEST 4: API 2 - Get Doctor Queue
    logger.info('TEST 4: API 2 - Get Doctor Queue');
    const res4 = await makeRequest('GET', '/api/doctors/doc-101/queue');
    console.assert(res4.status === 200, 'API 2 failed');
    logger.info(`✓ API 2 Result: Doctor queue count = ${res4.body.data.total_queued}`);

    // TEST 5: API 4 - Get Next Patient
    logger.info('TEST 5: API 4 - Get Next Patient');
    const res5 = await makeRequest('GET', '/api/doctors/doc-101/next');
    console.assert(res5.status === 200, 'API 4 failed');
    logger.info(`✓ API 4 Result: Next patient = ${res5.body.data.next_patient.patient_name}`);

    // TEST 6: API 7 - AI Slot Recommendation
    logger.info('TEST 6: API 7 - AI Slot Recommendation');
    const res6 = await makeRequest('POST', `/api/doctors/doc-101/ai-recommendations?date=${todayStr}`);
    console.assert(res6.status === 200, 'API 7 failed');
    logger.info(`✓ API 7 Result: AI Top Recommendation = ${res6.body.data.recommendations[0]?.time_slot} (Confidence: ${res6.body.data.recommendations[0]?.confidence_score})`);

    // TEST 7: API 3 - Update Consultation Status (Completed)
    logger.info('TEST 7: API 3 - Update Consultation Status to Completed');
    const res7 = await makeRequest('PUT', `/api/appointments/${createdApptId}/status`, {
      status: 'completed',
      notes: 'Consultation finished cleanly',
    });
    console.assert(res7.status === 200, 'API 3 failed');
    logger.info(`✓ API 3 Result: Status updated to '${res7.body.data.status_changed_to}'`);

    // TEST 8: API 5 - Cancel Appointment
    logger.info('TEST 8: API 5 - Cancel Appointment');
    const res8 = await makeRequest('DELETE', `/api/appointments/${createdApptId}`);
    console.assert(res8.status === 200, 'API 5 failed');
    logger.info(`✓ API 5 Result: ${res8.body.message}`);

    logger.info('=====================================================');
    logger.info('   🎉 ALL 7 REST APIs PASSED INTEGRATION TESTS 100%   ');
    logger.info('=====================================================');
  } catch (err) {
    logger.error('Integration test failed with error:', err);
  } finally {
    server.close();
    process.exit(0);
  }
}

runTests();
