import http from 'http';

function makeRequest(
  method: string,
  path: string,
  headers: Record<string, string> = {},
  body?: any
): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : undefined;
    const reqHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      ...headers
    };
    if (postData) {
      reqHeaders['Content-Length'] = Buffer.byteLength(postData).toString();
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: 3000,
        path,
        method,
        headers: reqHeaders
      },
      (res) => {
        let rawData = '';
        res.on('data', (chunk) => (rawData += chunk));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(rawData);
            resolve({ status: res.statusCode || 200, data: parsed });
          } catch {
            resolve({ status: res.statusCode || 200, data: rawData });
          }
        });
      }
    );

    req.on('error', reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function runTestSuite() {
  console.log('====================================================');
  console.log('LOGICONTROL ACCESS REQUESTS & SCHEMA CACHE VERIFICATION');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(testName: string, condition: boolean, details?: string) {
    if (condition) {
      console.log(`  [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${testName}${details ? ` -> ${details}` : ''}`);
      failed++;
    }
  }

  const adminAuth = { Authorization: 'Bearer admin_verified_session' };

  // TEST 1: Pending count endpoint
  console.log('1. VERIFYING PENDING COUNT ENDPOINT (/api/admin/access-requests/pending-count)');
  const pendingCountRes = await makeRequest('GET', '/api/admin/access-requests/pending-count', adminAuth);
  assert(
    'Pending count returns HTTP 200',
    pendingCountRes.status === 200 && pendingCountRes.data.success === true,
    `Status: ${pendingCountRes.status}`
  );
  assert(
    'pendingCount is a non-negative number',
    typeof pendingCountRes.data.pendingCount === 'number' && pendingCountRes.data.pendingCount >= 0,
    `pendingCount: ${pendingCountRes.data.pendingCount}`
  );
  const initialPendingCount = pendingCountRes.data.pendingCount;

  // TEST 2: All access requests list endpoint
  console.log('\n2. VERIFYING ACCESS REQUESTS LIST & SUMMARY (/api/admin/access-requests)');
  const listRes = await makeRequest('GET', '/api/admin/access-requests', adminAuth);
  assert(
    'Access requests list returns HTTP 200',
    listRes.status === 200 && listRes.data.success === true,
    `Status: ${listRes.status}`
  );
  assert(
    'Requests array is returned',
    Array.isArray(listRes.data.requests) && listRes.data.requests.length > 0,
    `Count: ${listRes.data.requests?.length}`
  );
  assert(
    'Summary contains pending, approved, rejected, and total',
    listRes.data.summary &&
      typeof listRes.data.summary.pending === 'number' &&
      typeof listRes.data.summary.approved === 'number' &&
      typeof listRes.data.summary.rejected === 'number' &&
      typeof listRes.data.summary.total === 'number',
    JSON.stringify(listRes.data.summary)
  );

  // TEST 3: Submit a new access request (public visitor endpoint)
  console.log('\n3. VERIFYING SUBMISSION OF NEW ACCESS REQUEST (/api/auth/access-request)');
  const testEmail = `operator.${Date.now()}@global-freight.com`;
  const submitRes = await makeRequest('POST', '/api/auth/access-request', {}, {
    full_name: 'Jonathan Reynolds',
    corporate_email: testEmail,
    requested_role: 'Operations',
    access_notes: 'Terminal dispatch and exception monitoring access.'
  });

  assert(
    'Submission returns HTTP 201 Created',
    submitRes.status === 201 && submitRes.data.success === true,
    `Status: ${submitRes.status}, Error: ${submitRes.data.error}`
  );
  assert(
    'Returned request object has valid ID and status Pending',
    submitRes.data.request &&
      submitRes.data.request.status === 'Pending' &&
      submitRes.data.request.corporate_email === testEmail,
    JSON.stringify(submitRes.data.request)
  );
  const createdId = submitRes.data.request?.id;

  // TEST 4: Duplicate submission rejection
  console.log('\n4. VERIFYING DUPLICATE PENDING REQUEST DETECTION');
  const dupRes = await makeRequest('POST', '/api/auth/access-request', {}, {
    full_name: 'Jonathan Reynolds',
    corporate_email: testEmail,
    requested_role: 'Operations',
    access_notes: 'Second attempt.'
  });
  assert(
    'Duplicate pending email returns HTTP 409 Conflict',
    dupRes.status === 409 && dupRes.data.success === false,
    `Status: ${dupRes.status}`
  );

  // TEST 5: Verify pending count incremented
  console.log('\n5. VERIFYING PENDING COUNT INCREMENT AFTER SUBMISSION');
  const updatedPendingRes = await makeRequest('GET', '/api/admin/access-requests/pending-count', adminAuth);
  assert(
    'Pending count incremented by 1',
    updatedPendingRes.data.pendingCount === initialPendingCount + 1,
    `Expected ${initialPendingCount + 1}, got ${updatedPendingRes.data.pendingCount}`
  );

  // TEST 6: Approve access request
  console.log('\n6. VERIFYING APPROVAL OF ACCESS REQUEST');
  const approveRes = await makeRequest(
    'POST',
    `/api/admin/access-requests/${encodeURIComponent(createdId)}/approve`,
    adminAuth,
    { admin_notes: 'Corporate identity verified via directory.' }
  );
  assert(
    'Approval returns HTTP 200',
    approveRes.status === 200 && approveRes.data.success === true,
    `Status: ${approveRes.status}, Error: ${approveRes.data.error}`
  );
  assert(
    'Request status is updated to Approved',
    approveRes.data.request?.status === 'Approved',
    `Status: ${approveRes.data.request?.status}`
  );
  assert(
    'Provisioning status or temporary password generated',
    typeof approveRes.data.temporary_password === 'string' && approveRes.data.temporary_password.length > 0,
    `Temp Password: ${approveRes.data.temporary_password}`
  );

  // TEST 7: Verify pending count decremented after approval
  console.log('\n7. VERIFYING PENDING COUNT DECREMENT AFTER APPROVAL');
  const postApprovePendingRes = await makeRequest('GET', '/api/admin/access-requests/pending-count', adminAuth);
  assert(
    'Pending count restored back to initialPendingCount',
    postApprovePendingRes.data.pendingCount === initialPendingCount,
    `Expected ${initialPendingCount}, got ${postApprovePendingRes.data.pendingCount}`
  );

  // TEST 8: Submit and reject a separate request
  console.log('\n8. VERIFYING REJECTION OF ACCESS REQUEST');
  const rejectEmail = `guest.${Date.now()}@unauthorized-external.org`;
  const rejectSubmit = await makeRequest('POST', '/api/auth/access-request', {}, {
    full_name: 'Unauthorized Guest',
    corporate_email: rejectEmail,
    requested_role: 'Admin',
    access_notes: 'Consultant access'
  });
  const rejectId = rejectSubmit.data.request?.id;

  const rejectRes = await makeRequest(
    'POST',
    `/api/admin/access-requests/${encodeURIComponent(rejectId)}/reject`,
    adminAuth,
    { admin_notes: 'External guest domains cannot be granted Super Admin.' }
  );
  assert(
    'Rejection returns HTTP 200',
    rejectRes.status === 200 && rejectRes.data.success === true,
    `Status: ${rejectRes.status}`
  );
  assert(
    'Request status is updated to Rejected',
    rejectRes.data.request?.status === 'Rejected',
    `Status: ${rejectRes.data.request?.status}`
  );

  console.log('\n====================================================');
  console.log(`RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
