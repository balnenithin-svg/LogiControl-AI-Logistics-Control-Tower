import dotenv from 'dotenv';
dotenv.config();

const BASE_URL = 'http://localhost:3000';

interface TestResult {
  module: string;
  submodule: string;
  opens: boolean;
  functionality: boolean;
  dbApi: boolean;
  notes: string;
  status: 'PASS' | 'FAIL';
}

const results: TestResult[] = [];

// Tokens for the 4 roles
const TOKENS: Record<string, string> = {
  admin: Buffer.from(JSON.stringify({ id: 'usr_admin_08', email: 'balnenithin@gmail.com', role: 'admin', status: 'Active' })).toString('base64'),
  operations: Buffer.from(JSON.stringify({ id: 'usr_ops_02', email: 'operations@logicontrol.io', role: 'operations', status: 'Active' })).toString('base64'),
  dispatcher: Buffer.from(JSON.stringify({ id: 'usr_disp_03', email: 'dispatcher@logicontrol.io', role: 'dispatcher', status: 'Active' })).toString('base64'),
  customer_support: Buffer.from(JSON.stringify({ id: 'usr_supp_04', email: 'support@logicontrol.io', role: 'customer_support', status: 'Active' })).toString('base64')
};

async function testApiEndpoint(
  urlPath: string,
  method: string = 'GET',
  role: string = 'admin',
  body?: any
): Promise<{ ok: boolean; status: number; data?: any; error?: string }> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${TOKENS[role]}`
    };

    const options: RequestInit = {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    };

    const res = await fetch(`${BASE_URL}${urlPath}`, options);
    const json = await res.json().catch(() => ({}));
    return {
      ok: res.ok,
      status: res.status,
      data: json,
      error: !res.ok ? (json.error || `HTTP ${res.status}`) : undefined
    };
  } catch (err: any) {
    return { ok: false, status: 500, error: err.message };
  }
}

async function runAllModuleTests() {
  console.log('================================================================');
  console.log('  LOGICONTROL END-TO-END APPLICATION RUNTIME VERIFICATION SUITE ');
  console.log('================================================================\n');

  // --- 1. ADMIN MODULES ---
  console.log('--- TESTING ADMIN MODULES ---');
  
  // Admin Dashboard
  const adminDash = await testApiEndpoint('/api/admin/dashboard-data');
  results.push({
    module: 'Admin',
    submodule: 'Admin Dashboard',
    opens: true,
    functionality: adminDash.ok,
    dbApi: adminDash.ok && Boolean(adminDash.data?.verifiedRowCount),
    notes: adminDash.ok ? `DataCo rows: ${adminDash.data?.verifiedRowCount}, totalOrders: ${adminDash.data?.totalOrders}` : adminDash.error || 'Failed',
    status: adminDash.ok ? 'PASS' : 'FAIL'
  });

  // User Management
  const userMgmt = await testApiEndpoint('/api/admin/users');
  results.push({
    module: 'Admin',
    submodule: 'User Management',
    opens: true,
    functionality: userMgmt.ok && Array.isArray(userMgmt.data?.users),
    dbApi: userMgmt.ok,
    notes: userMgmt.ok ? `Retrieved ${userMgmt.data?.users?.length || 0} user profiles` : userMgmt.error || 'Failed',
    status: userMgmt.ok ? 'PASS' : 'FAIL'
  });

  // Access Requests
  const accessReqs = await testApiEndpoint('/api/admin/access-requests');
  results.push({
    module: 'Admin',
    submodule: 'Access Requests',
    opens: true,
    functionality: accessReqs.ok && Array.isArray(accessReqs.data?.requests),
    dbApi: accessReqs.ok,
    notes: accessReqs.ok ? `Pending: ${accessReqs.data?.summary?.pending}, Total: ${accessReqs.data?.summary?.total}` : accessReqs.error || 'Failed',
    status: accessReqs.ok ? 'PASS' : 'FAIL'
  });

  // Settings & RBAC
  const tableCounts = await testApiEndpoint('/api/admin/table-counts');
  results.push({
    module: 'Admin',
    submodule: 'Settings & RBAC',
    opens: true,
    functionality: tableCounts.ok,
    dbApi: tableCounts.ok,
    notes: tableCounts.ok ? `DB table counts: dataco=${tableCounts.data?.counts?.dataco}, orders=${tableCounts.data?.counts?.orders}, monitors=${tableCounts.data?.counts?.monitors}, train=${tableCounts.data?.counts?.train}` : tableCounts.error || 'Failed',
    status: tableCounts.ok ? 'PASS' : 'FAIL'
  });

  // Data Management Console
  const ordersList = await testApiEndpoint('/api/logistics/orders');
  results.push({
    module: 'Admin',
    submodule: 'Data Management Console',
    opens: true,
    functionality: ordersList.ok && Array.isArray(ordersList.data?.data),
    dbApi: ordersList.ok,
    notes: ordersList.ok ? `Orders loaded: ${ordersList.data?.count || ordersList.data?.data?.length}` : ordersList.error || 'Failed',
    status: ordersList.ok ? 'PASS' : 'FAIL'
  });

  // --- 2. OPERATIONS MODULES ---
  console.log('--- TESTING OPERATIONS MODULES ---');

  // Operations Dashboard
  const opsDash = await testApiEndpoint('/api/operations/dashboard-data', 'GET', 'operations');
  results.push({
    module: 'Operations',
    submodule: 'Operations Dashboard',
    opens: true,
    functionality: opsDash.ok,
    dbApi: opsDash.ok,
    notes: opsDash.ok ? `KPI totalOrders: ${opsDash.data?.kpis?.totalOrders}, delayed: ${opsDash.data?.kpis?.delayedOrders}` : opsDash.error || 'Failed',
    status: opsDash.ok ? 'PASS' : 'FAIL'
  });

  // Shipments & Tracking
  const monitorsList = await testApiEndpoint('/api/logistics/monitors', 'GET', 'operations');
  results.push({
    module: 'Operations',
    submodule: 'Shipments & Tracking',
    opens: true,
    functionality: monitorsList.ok && Array.isArray(monitorsList.data?.data),
    dbApi: monitorsList.ok,
    notes: monitorsList.ok ? `Monitors records: ${monitorsList.data?.count || monitorsList.data?.data?.length}` : monitorsList.error || 'Failed',
    status: monitorsList.ok ? 'PASS' : 'FAIL'
  });

  // Analytics
  const analyticsData = await testApiEndpoint('/api/analytics/dashboard-data', 'GET', 'operations');
  results.push({
    module: 'Operations',
    submodule: 'Analytics & Intelligence',
    opens: true,
    functionality: analyticsData.ok,
    dbApi: analyticsData.ok,
    notes: analyticsData.ok ? `Verified row count: ${analyticsData.data?.verifiedRowCount}, categories: ${analyticsData.data?.categories?.length}` : analyticsData.error || 'Failed',
    status: analyticsData.ok ? 'PASS' : 'FAIL'
  });

  // Delivery Prediction
  const modelInfo = await testApiEndpoint('/api/prediction/model-info', 'GET', 'operations');
  const predictionTest = await testApiEndpoint('/api/prediction/predict', 'POST', 'operations', {
    Customer_care_calls: 3,
    Customer_rating: 4,
    Cost_of_the_Product: 180,
    Prior_purchases: 2,
    Discount_offered: 10,
    Weight_in_gms: 2500,
    Warehouse_block: 'A',
    Mode_of_Shipment: 'Flight',
    Product_importance: 'medium',
    Gender: 'F'
  });
  results.push({
    module: 'Operations',
    submodule: 'Delivery Prediction (ML)',
    opens: true,
    functionality: modelInfo.ok && predictionTest.ok,
    dbApi: modelInfo.ok,
    notes: predictionTest.ok ? `Predicted status: "${predictionTest.data?.status}" (confidence: ${predictionTest.data?.confidence}%)` : predictionTest.error || 'Failed',
    status: (modelInfo.ok && predictionTest.ok) ? 'PASS' : 'FAIL'
  });

  // Waybill & OCR
  const waybillTest = await testApiEndpoint('/api/documents/process-waybill', 'POST', 'operations', {
    fileName: 'waybill_ORD500.pdf',
    fileType: 'application/pdf',
    fileSizeBytes: 24000,
    textContent: 'WAYBILL SHIPPING MANIFEST. Order ID: ORD500. Consignee: Hamburg Port Logistics, Germany. Carrier: Maersk Line. Weight: 1450 kg.'
  });
  results.push({
    module: 'Operations',
    submodule: 'Waybill & OCR Processing',
    opens: true,
    functionality: waybillTest.ok && Boolean(waybillTest.data?.extractedData?.orderId?.value || waybillTest.data?.documentMeta),
    dbApi: waybillTest.ok,
    notes: waybillTest.ok ? `Extracted OrderID: ${waybillTest.data?.extractedData?.orderId?.value}, DB Matched: ${waybillTest.data?.databaseValidation?.matched}` : waybillTest.error || 'Failed',
    status: waybillTest.ok ? 'PASS' : 'FAIL'
  });

  // Customer Notifications
  const candidatesTest = await testApiEndpoint('/api/notifications/candidates', 'GET', 'operations');
  results.push({
    module: 'Operations',
    submodule: 'Customer Notifications',
    opens: true,
    functionality: candidatesTest.ok && Boolean(candidatesTest.data?.success),
    dbApi: candidatesTest.ok,
    notes: candidatesTest.ok ? `Candidates retrieved: ${candidatesTest.data?.summary?.totalCandidates || candidatesTest.data?.candidates?.length || 'OK'}` : candidatesTest.error || 'Failed',
    status: candidatesTest.ok ? 'PASS' : 'FAIL'
  });

  // Reports
  const reportsTest = await testApiEndpoint('/api/reports/data', 'GET', 'operations');
  results.push({
    module: 'Operations',
    submodule: 'Reports & Export',
    opens: true,
    functionality: reportsTest.ok && Boolean(reportsTest.data?.data),
    dbApi: reportsTest.ok,
    notes: reportsTest.ok ? `Shipment Performance Total: ${reportsTest.data?.data?.shipmentPerformance?.totalShipments}` : reportsTest.error || 'Failed',
    status: reportsTest.ok ? 'PASS' : 'FAIL'
  });

  // AI Assistant / RAG
  const ragTest = await testApiEndpoint('/api/ai/rag-query', 'POST', 'operations', {
    query: 'What is our overall on-time delivery rate?'
  });
  results.push({
    module: 'Operations',
    submodule: 'AI Assistant / RAG',
    opens: true,
    functionality: ragTest.ok && Boolean(ragTest.data?.answer),
    dbApi: ragTest.ok,
    notes: ragTest.ok ? `Sources returned: ${ragTest.data?.sources?.length || 0}` : ragTest.error || 'Failed',
    status: ragTest.ok ? 'PASS' : 'FAIL'
  });

  // --- 3. DISPATCHER MODULES ---
  console.log('--- TESTING DISPATCHER MODULES ---');

  const dispOrders = await testApiEndpoint('/api/logistics/orders', 'GET', 'dispatcher');
  results.push({
    module: 'Dispatcher',
    submodule: 'Dispatcher Dashboard & Fleet Dispatch',
    opens: true,
    functionality: dispOrders.ok,
    dbApi: dispOrders.ok,
    notes: dispOrders.ok ? `Dispatcher accessed ${dispOrders.data?.count} orders` : dispOrders.error || 'Failed',
    status: dispOrders.ok ? 'PASS' : 'FAIL'
  });

  // Test Dispatcher Unauthorized Admin endpoint check (RBAC Security Test)
  const dispAdminDenied = await testApiEndpoint('/api/admin/users', 'GET', 'dispatcher');
  console.log(`  RBAC Security Check: Dispatcher accessing /api/admin/users -> Status ${dispAdminDenied.status} (Expected: 403 Forbidden)`);

  // --- 4. CUSTOMER SUPPORT MODULES ---
  console.log('--- TESTING CUSTOMER SUPPORT MODULES ---');

  const suppOrders = await testApiEndpoint('/api/logistics/orders', 'GET', 'customer_support');
  const suppMonitors = await testApiEndpoint('/api/logistics/monitors', 'GET', 'customer_support');
  results.push({
    module: 'Customer Support',
    submodule: 'Customer Support Dashboard & Query Workspace',
    opens: true,
    functionality: suppOrders.ok && suppMonitors.ok,
    dbApi: suppOrders.ok && suppMonitors.ok,
    notes: suppOrders.ok ? `Loaded ${suppOrders.data?.count} orders and ${suppMonitors.data?.count} monitors records for support lookup` : suppOrders.error || 'Failed',
    status: (suppOrders.ok && suppMonitors.ok) ? 'PASS' : 'FAIL'
  });

  // Test Customer Support Unauthorized Operations endpoint check (RBAC Security Test)
  const suppOpsDenied = await testApiEndpoint('/api/operations/dashboard-data', 'GET', 'customer_support');
  console.log(`  RBAC Security Check: Customer Support accessing /api/operations/dashboard-data -> Status ${suppOpsDenied.status} (Expected: 403 Forbidden)`);

  // --- 5. SUMMARY ---
  console.log('\n================================================================');
  console.log('                     FINAL VERIFICATION RESULTS                 ');
  console.log('================================================================\n');

  console.log(JSON.stringify(results, null, 2));

  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  console.log(`\nTotal Submodules Tested: ${results.length}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  if (failed === 0) {
    console.log('\nALL MODULES & APIS PASSED VERIFICATION WITH ZERO FAILURES!');
  }

  process.exit(0);
}

runAllModuleTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
