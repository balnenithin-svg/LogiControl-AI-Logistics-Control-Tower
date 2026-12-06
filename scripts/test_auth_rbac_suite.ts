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
  console.log('LOGICONTROL AUTHENTICATION & RBAC ROLE-RESOLUTION SUITE');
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

  // TEST 1: Retrieve all users from /api/admin/users as Admin
  console.log('1. VERIFYING USER ROLES IN USER MANAGEMENT & DATABASE');
  const adminSessionToken = 'admin_verified_session';
  const usersRes = await makeRequest('GET', '/api/admin/users', {
    Authorization: `Bearer ${adminSessionToken}`
  });

  assert(
    'Admin endpoint returns HTTP 200',
    usersRes.status === 200 && usersRes.data.success === true
  );

  const users: any[] = usersRes.data.users || [];
  assert('Returned users list is non-empty', users.length > 0, `Got ${users.length} users`);

  // Check the presence of all 4 roles
  const adminUsers = users.filter((u) => u.role === 'admin');
  const opsUsers = users.filter((u) => u.role === 'operations');
  const dispUsers = users.filter((u) => u.role === 'dispatcher');
  const suppUsers = users.filter((u) => u.role === 'customer_support');

  assert('Contains Admin accounts', adminUsers.length > 0, `Count: ${adminUsers.length}`);
  assert('Contains Operations accounts', opsUsers.length > 0, `Count: ${opsUsers.length}`);
  assert('Contains Dispatcher accounts', dispUsers.length > 0, `Count: ${dispUsers.length}`);
  assert('Contains Customer Support accounts', suppUsers.length > 0, `Count: ${suppUsers.length}`);

  // Specifically check known admin accounts
  const nikithaAdmin = users.find((u) => u.email === 'palamakulanikhithanikhitha@gmail.com');
  assert(
    'User palamakulanikhithanikhitha@gmail.com has Admin role in database',
    nikithaAdmin && nikithaAdmin.role === 'admin',
    `Current role: ${nikithaAdmin?.role}`
  );

  // TEST 2: RBAC Endpoint Protection across roles
  console.log('\n2. RBAC ENDPOINT PERMISSION MATRIX');

  // Admin access to admin-only endpoint
  const adminAccess = await makeRequest('GET', '/api/admin/users', {
    Authorization: `Bearer ${adminSessionToken}`
  });
  assert('Admin can access /api/admin/users', adminAccess.status === 200);

  // Operations access to admin-only endpoint (must be rejected 403)
  const opsSessionToken = Buffer.from(
    JSON.stringify({ id: 'usr_ops_02', email: 'operations@logicontrol.io', role: 'operations', status: 'Active' })
  ).toString('base64');
  const opsToAdmin = await makeRequest('GET', '/api/admin/users', {
    Authorization: `Bearer ${opsSessionToken}`
  });
  assert(
    'Operations role is FORBIDDEN (403) from accessing /api/admin/users',
    opsToAdmin.status === 403,
    `Status: ${opsToAdmin.status}`
  );

  // Dispatcher access to admin-only endpoint (must be rejected 403)
  const dispSessionToken = Buffer.from(
    JSON.stringify({ id: 'usr_disp_03', email: 'dispatcher@logicontrol.io', role: 'dispatcher', status: 'Active' })
  ).toString('base64');
  const dispToAdmin = await makeRequest('GET', '/api/admin/users', {
    Authorization: `Bearer ${dispSessionToken}`
  });
  assert(
    'Dispatcher role is FORBIDDEN (403) from accessing /api/admin/users',
    dispToAdmin.status === 403,
    `Status: ${dispToAdmin.status}`
  );

  // Customer Support access to admin-only endpoint (must be rejected 403)
  const suppSessionToken = Buffer.from(
    JSON.stringify({ id: 'usr_supp_04', email: 'support@logicontrol.io', role: 'customer_support', status: 'Active' })
  ).toString('base64');
  const suppToAdmin = await makeRequest('GET', '/api/admin/users', {
    Authorization: `Bearer ${suppSessionToken}`
  });
  assert(
    'Customer Support role is FORBIDDEN (403) from accessing /api/admin/users',
    suppToAdmin.status === 403,
    `Status: ${suppToAdmin.status}`
  );

  // TEST 3: Operations & Admin access to operations-level endpoints
  console.log('\n3. OPERATIONS ROLE ACCESS VERIFICATION');
  // Operations accessing /api/notifications/approve without body -> returns 400 (not 401/403, meaning authorized)
  const opsNotif = await makeRequest('POST', '/api/notifications/approve', {
    Authorization: `Bearer ${opsSessionToken}`
  }, {});
  assert(
    'Operations role is authorized on /api/notifications/approve',
    opsNotif.status === 400, // 400 = authorized to endpoint, missing body
    `Status: ${opsNotif.status}`
  );

  // Customer support accessing /api/notifications/approve -> must be rejected 403
  const suppNotif = await makeRequest('POST', '/api/notifications/approve', {
    Authorization: `Bearer ${suppSessionToken}`
  }, {});
  assert(
    'Customer Support role is FORBIDDEN (403) on /api/notifications/approve',
    suppNotif.status === 403,
    `Status: ${suppNotif.status}`
  );

  // TEST 4: Inactive Account Rejection
  console.log('\n4. INACTIVE ACCOUNT BLOCKING VERIFICATION');
  const inactiveToken = Buffer.from(
    JSON.stringify({ id: 'usr_inactive_01', email: 'inactive@logicontrol.io', role: 'admin', status: 'Inactive' })
  ).toString('base64');

  const inactiveReq = await makeRequest('GET', '/api/admin/users', {
    Authorization: `Bearer ${inactiveToken}`
  });
  assert(
    'Inactive account is blocked with 403 Forbidden even if role claims admin',
    inactiveReq.status === 403,
    `Status: ${inactiveReq.status}`
  );

  // TEST 5: Provisioning User with Admin Role and Immediate Synchronization
  console.log('\n5. DYNAMIC ADMIN USER PROVISIONING & ROLE PERSISTENCE');
  const testAdminEmail = `admin_test_auto_${Date.now()}@logicontrol.io`;
  const provRes = await makeRequest(
    'POST',
    '/api/admin/provision-user',
    { Authorization: `Bearer ${adminSessionToken}` },
    {
      full_name: 'Automated Test Admin',
      email: testAdminEmail,
      role: 'admin',
      status: 'Active',
      password: 'LogiPass2026!Test'
    }
  );

  assert(
    'Provisioning new Admin account succeeds (201)',
    provRes.status === 201 && provRes.data.success === true,
    `Status: ${provRes.status}, error: ${provRes.data.error}`
  );

  if (provRes.status === 201 && provRes.data.user) {
    const createdId = provRes.data.user.id;
    assert('Created user has role admin', provRes.data.user.role === 'admin');

    // Verify user is returned in /api/admin/users with role admin
    const checkUsers = await makeRequest('GET', '/api/admin/users', {
      Authorization: `Bearer ${adminSessionToken}`
    });
    const found = checkUsers.data.users?.find((u: any) => u.email === testAdminEmail);
    assert(
      'Provisioned user appears in database with role admin',
      found && found.role === 'admin',
      `Found role: ${found?.role}`
    );

    // TEST 6: Change user role from admin to operations
    console.log('\n6. ROLE MODIFICATION SYNCHRONIZATION');
    const changeRoleRes = await makeRequest(
      'POST',
      '/api/admin/change-user-role',
      { Authorization: `Bearer ${adminSessionToken}` },
      { id: createdId, role: 'operations' }
    );
    assert(
      'Change role to operations succeeds (200)',
      changeRoleRes.status === 200 && changeRoleRes.data.success === true
    );

    // Verify role in database
    const verifyRole = await makeRequest('GET', '/api/admin/users', {
      Authorization: `Bearer ${adminSessionToken}`
    });
    const updatedUser = verifyRole.data.users?.find((u: any) => u.email === testAdminEmail);
    assert(
      'Database profile role reflects updated operations role',
      updatedUser && updatedUser.role === 'operations',
      `Role: ${updatedUser?.role}`
    );

    // Clean up created test user
    console.log('\n7. CLEANUP');
    const delRes = await makeRequest('DELETE', `/api/admin/delete-user/${createdId}`, {
      Authorization: `Bearer ${adminSessionToken}`
    });
    assert('Test user cleanup succeeded', delRes.status === 200);
  }

  console.log('\n====================================================');
  console.log(`TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTestSuite().catch((err) => {
  console.error('Test suite uncaught error:', err);
  process.exit(1);
});
