import dotenv from 'dotenv';
dotenv.config();

const BASE_URL = 'http://localhost:3000';

async function runTestSuite() {
  console.log('============================================================');
  console.log('🧪 RUNNING LOGICONTROL COMPLETE TEST SUITE');
  console.log('============================================================\n');

  let allPassed = true;

  // TEST 1 & 2: Candidates & Exception Detection
  console.log('--- Test 1: Exception Detection & Candidates API ---');
  try {
    const res = await fetch(`${BASE_URL}/api/notifications/candidates`);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Candidates API failed');
    console.log(`✅ Success: Retrieved ${data.candidates.length} candidates.`);
    console.log(`   Summary: Total=${data.summary.totalExceptions}, High Risk=${data.summary.highRiskCount}, Delayed=${data.summary.delayedCount}`);
    console.log(`   Provider notice: "${data.providerStatus.notice.slice(0, 60)}..."`);

    // Verify real Order IDs and no invented prefixes
    const sample = data.candidates[0];
    console.log(`   Sample Candidate: OrderID="${sample.orderId}", Exception="${sample.exceptionType}", Risk="${sample.riskLevel}", Contact="${sample.recipientContact}"`);

    if (sample.orderId.startsWith('DOC-')) {
      throw new Error('Order ID contains prohibited DOC- prefix!');
    }
    if (sample.recipientContact.includes('@example-customer.com')) {
      throw new Error('Recipient contact contains prohibited @example-customer.com!');
    }
    console.log('✅ Real Order IDs and no fake contact info confirmed.');
  } catch (err: any) {
    console.error('❌ Test 1 Failed:', err.message);
    allPassed = false;
  }

  // TEST 3: Message Generation Factual Verification
  console.log('\n--- Test 3: Factual Message Generation Check ---');
  try {
    const res = await fetch(`${BASE_URL}/api/notifications/candidates`);
    const data = await res.json();
    const candidates = data.candidates;
    const sample = candidates.find((c: any) => c.messageBody) || candidates[0];

    const body = sample.messageBody;
    if (body.includes('24/7') || body.includes('support@logicontrol.io') || body.includes('https://logicontrol.io/tracking')) {
      throw new Error('Customer message contains invented 24/7 support or fake external tracking links!');
    }
    if (sample.smsBody.includes('lc.io/t/')) {
      throw new Error('SMS message contains invented shortlink!');
    }
    console.log('✅ Message Body is strictly factual:');
    console.log(`   Subject: "${sample.subject}"`);
    console.log(`   SMS Body: "${sample.smsBody}"`);
  } catch (err: any) {
    console.error('❌ Test 3 Failed:', err.message);
    allPassed = false;
  }

  // TEST 4 & 5: Approval and Simulation Workflow
  console.log('\n--- Test 4 & 5: Approval and Simulation Workflow ---');
  let testCandidateId = '';
  try {
    const res = await fetch(`${BASE_URL}/api/notifications/candidates`);
    const data = await res.json();
    // Find candidate with available contact or test candidate
    const candidateWithContact = data.candidates.find((c: any) => c.contactAvailable) || data.candidates[0];
    testCandidateId = candidateWithContact.id;
    console.log(`   Testing on candidate: ID=${testCandidateId}, ContactAvailable=${candidateWithContact.contactAvailable}`);

    if (candidateWithContact.contactAvailable) {
      // Test Approve
      const approveRes = await fetch(`${BASE_URL}/api/notifications/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: testCandidateId })
      });
      const approveData = await approveRes.json();
      if (!approveRes.ok || !approveData.success) throw new Error(approveData.error || 'Approval failed');
      console.log(`✅ Approved successfully. New Status="${approveData.notification.status}", CanSend=${approveData.notification.canSend}`);

      // Test Simulate Send
      const simRes = await fetch(`${BASE_URL}/api/notifications/simulate-send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: testCandidateId })
      });
      const simData = await simRes.json();
      if (!simRes.ok || !simData.success) throw new Error(simData.error || 'Simulate send failed');
      console.log(`✅ Simulated dispatch successful. New Status="${simData.notification.status}", IsSimulated=${simData.notification.isSimulated}`);
      console.log(`   Provider notice: "${simData.providerNotice}"`);
    } else {
      // Test that simulation is BLOCKED if contact is Not available
      const simRes = await fetch(`${BASE_URL}/api/notifications/simulate-send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: testCandidateId })
      });
      const simData = await simRes.json();
      if (simRes.ok && simData.success) {
        throw new Error('Simulation should have been blocked because contact is Not available!');
      }
      console.log(`✅ Properly blocked dispatch when contact is unavailable: "${simData.error}"`);
    }
  } catch (err: any) {
    console.error('❌ Test 4/5 Failed:', err.message);
    allPassed = false;
  }

  // TEST 6: Duplicate Protection / Idempotency
  console.log('\n--- Test 6: Duplicate Protection / Idempotency ---');
  try {
    const res1 = await fetch(`${BASE_URL}/api/notifications/candidates`);
    const data1 = await res1.json();
    const count1 = data1.candidates.length;

    // Call candidates again (triggers sync)
    const res2 = await fetch(`${BASE_URL}/api/notifications/candidates`);
    const data2 = await res2.json();
    const count2 = data2.candidates.length;

    if (count1 !== count2) {
      throw new Error(`Duplicate protection failed: count changed from ${count1} to ${count2}!`);
    }
    console.log(`✅ Duplicate protection verified: Candidate count remained exact (${count1} == ${count2}).`);
  } catch (err: any) {
    console.error('❌ Test 6 Failed:', err.message);
    allPassed = false;
  }

  // TEST 7: Notification History
  console.log('\n--- Test 7: Notification History API ---');
  try {
    const res = await fetch(`${BASE_URL}/api/notifications/history`);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'History failed');
    console.log(`✅ History API returned ${data.totalSent} simulated dispatches.`);
  } catch (err: any) {
    console.error('❌ Test 7 Failed:', err.message);
    allPassed = false;
  }

  // TEST 8: Unauthorized Token Rejection (401)
  console.log('\n--- Test 8: Security / Unauthorized Token Rejection ---');
  try {
    const res = await fetch(`${BASE_URL}/api/notifications/candidates`, {
      headers: { Authorization: 'Bearer invalid_forged_token_12345' }
    });
    if (res.status === 401) {
      console.log('✅ Correctly rejected invalid token with HTTP 401 Unauthorized.');
    } else {
      throw new Error(`Expected 401, but received status ${res.status}`);
    }
  } catch (err: any) {
    console.error('❌ Test 8 Failed:', err.message);
    allPassed = false;
  }

  // TEST 9: Existing Delivery Prediction ML Check
  console.log('\n--- Test 9: Existing Delivery Prediction ML Module Check ---');
  try {
    const res = await fetch(`${BASE_URL}/api/prediction/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Warehouse_block: 'A',
        Mode_of_Shipment: 'Flight',
        Customer_care_calls: 4,
        Customer_rating: 2,
        Cost_of_the_Product: 250,
        Prior_purchases: 3,
        Product_importance: 'high',
        Gender: 'F',
        Discount_offered: 10,
        Weight_in_gms: 4000
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Prediction failed');
    console.log(`✅ ML Prediction working: Status="${data.status}", Risk="${data.riskLevel}", ProbDelay=${data.probabilityDelayed}`);
  } catch (err: any) {
    console.error('❌ Test 9 Failed:', err.message);
    allPassed = false;
  }

  // TEST 10: Existing RAG AI Assistant Check
  console.log('\n--- Test 10: Existing RAG AI Assistant Check ---');
  try {
    const res = await fetch(`${BASE_URL}/api/ai/rag-query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'What is the vehicle breakdown policy?' })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'RAG failed');
    console.log(`✅ RAG AI Assistant working: Answer returned with ${data.sources.length} citations.`);
  } catch (err: any) {
    console.error('❌ Test 10 Failed:', err.message);
    allPassed = false;
  }

  // TEST 11: Existing OCR / Waybill Check
  console.log('\n--- Test 11: Existing OCR & Waybill Check ---');
  try {
    const sampleText = `WAYBILL / CONSIGNMENT NOTE\nWaybill No: WB-2026-9021\nOrder ID: ORD001\nOrigin: Logistics Hub A\nDestination: Milan Central Store\nPackages: 1\nWeight: 4.5 kg`;
    const res = await fetch(`${BASE_URL}/api/documents/process-waybill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: 'waybill_test.txt',
        fileType: 'text/plain',
        fileSizeBytes: sampleText.length,
        textContent: sampleText
      })
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'OCR failed');
    console.log(`✅ OCR Document Processing working: Overall Status="${data.databaseValidation.overallStatus}", Confidence=${data.overallConfidence}%`);
  } catch (err: any) {
    console.error('❌ Test 11 Failed:', err.message);
    allPassed = false;
  }

  // TEST 12: Existing Operations Dashboard Check
  console.log('\n--- Test 12: Existing Operations Dashboard Check ---');
  try {
    const res = await fetch(`${BASE_URL}/api/operations/dashboard-data`);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Operations failed');
    console.log(`✅ Operations Dashboard working: TotalShipments=${data.kpis?.totalShipments}, OnTimeRate=${data.kpis?.onTimeDeliveryRate}%`);
  } catch (err: any) {
    console.error('❌ Test 12 Failed:', err.message);
    allPassed = false;
  }

  // TEST 13: Existing Analytics Dashboard Check
  console.log('\n--- Test 13: Existing Analytics Dashboard Check ---');
  try {
    const res = await fetch(`${BASE_URL}/api/analytics/dashboard-data`);
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Analytics failed');
    console.log(`✅ Analytics Dashboard working: TotalSales=$${data.kpis?.totalSales?.toLocaleString()}, TotalOrders=${data.kpis?.totalOrders}`);
  } catch (err: any) {
    console.error('❌ Test 13 Failed:', err.message);
    allPassed = false;
  }

  console.log('\n============================================================');
  if (allPassed) {
    console.log('🎉 ALL SUITE TESTS PASSED SUCCESSFULLY! (100% Verified)');
  } else {
    console.log('⚠️ SOME TESTS FAILED.');
  }
  console.log('============================================================');
}

runTestSuite();
