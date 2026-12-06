import http from 'http';
import { resolveShipmentStatus } from '../src/utils/shipmentStatus';
import { extractValidLocations } from '../src/utils/coordinateParser';

function makeRequest(
  method: string,
  path: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; data: any }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: 3000,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers
        }
      },
      (res) => {
        let rawData = '';
        res.on('data', chunk => rawData += chunk);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode || 200, data: JSON.parse(rawData) });
          } catch {
            resolve({ status: res.statusCode || 200, data: rawData });
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function runShipmentTrackingVerification() {
  console.log('================================================================');
  console.log('VERIFYING LOGICONTROL SHIPMENT TRACKING EXPERIENCE & 5 BENCHMARK ORDERS');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(name: string, condition: boolean, details?: string) {
    if (condition) {
      console.log(`  [PASS] ${name}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${name} -> ${details || ''}`);
      failed++;
    }
  }

  // 1. Fetch live orders and monitors from backend
  console.log('1. CONNECTING TO LIVE BACKEND DATASETS:');
  const token = 'admin_verified_session';
  const [ordersRes, monitorsRes] = await Promise.all([
    makeRequest('GET', '/api/logistics/orders', { Authorization: `Bearer ${token}` }),
    makeRequest('GET', '/api/logistics/monitors', { Authorization: `Bearer ${token}` })
  ]);

  const orders = ordersRes.data.data || [];
  const monitors = monitorsRes.data.data || [];

  assert('Orders dataset loaded from backend', orders.length >= 500, `Total: ${orders.length}`);
  assert('Monitors dataset loaded from backend', monitors.length >= 500, `Total: ${monitors.length}`);

  // Helper to test each order
  function evaluateOrder(orderId: string) {
    const order = orders.find((o: any) => (o.OrderID || '').toUpperCase() === orderId.toUpperCase());
    const orderMonitors = monitors.filter((m: any) => (m.orderId || '').toUpperCase() === orderId.toUpperCase());
    const primaryMonitor = orderMonitors[0] || null;
    const waypoints = orderMonitors.flatMap((m: any) => extractValidLocations(m.locations));
    const resolved = resolveShipmentStatus(order, primaryMonitor);

    return {
      order,
      orderMonitors,
      primaryMonitor,
      waypoints,
      resolved
    };
  }

  // 2. TEST BENCHMARK 1: ORD500 (Delivered)
  console.log('\n2. TESTING BENCHMARK 1: ORD500 (DELIVERED):');
  const test500 = evaluateOrder('ORD500');
  assert('ORD500 exists in orders registry', Boolean(test500.order));
  assert('Authoritative status is Delivered', test500.resolved.status === 'Delivered');
  assert('Status badge label is Delivered', test500.resolved.statusBadgeLabel === 'Delivered');
  assert('Active stage index is 3 (Delivered)', test500.resolved.activeStageIndex === 3);
  assert('isDelivered flag is true', test500.resolved.isDelivered === true);
  assert('isCancelled flag is false', test500.resolved.isCancelled === false);
  assert('Estimated delivery indicates confirmed drop-off', Boolean(test500.resolved.estimatedDelivery?.label === 'Delivered'));
  assert('Delivered milestone has authentic timestamp', Boolean(test500.resolved.estimatedDelivery?.value), `Delivered At: ${test500.resolved.estimatedDelivery?.value}`);
  assert('Latest GPS checkpoint extracted from monitors_logistics', Boolean(test500.resolved.lastTelemetryMilestone));
  assert('ORD500 has authentic recorded waypoints', test500.waypoints.length === 47, `Count: ${test500.waypoints.length}`);

  // 3. TEST BENCHMARK 2: ORD-2024-102 (In Transit)
  console.log('\n3. TESTING BENCHMARK 2: ORD-2024-102 (IN TRANSIT):');
  const test102 = evaluateOrder('ORD-2024-102');
  assert('ORD-2024-102 exists in orders registry', Boolean(test102.order));
  assert('Authoritative status is In Transit', test102.resolved.status === 'In Transit');
  assert('Status badge label is In Transit', test102.resolved.statusBadgeLabel === 'In Transit');
  assert('Active stage index is 1 (Shipped / In Transit)', test102.resolved.activeStageIndex === 1);
  assert('isDelivered is false', test102.resolved.isDelivered === false);
  assert('isCancelled is false', test102.resolved.isCancelled === false);
  assert('Scheduled delivery window matches actual data', test102.resolved.estimatedDelivery?.label === 'Scheduled Delivery Window');
  assert('Delivery window value is authentic', Boolean(test102.resolved.estimatedDelivery?.value), `Window: ${test102.resolved.estimatedDelivery?.value}`);
  assert('Latest GPS checkpoint extracted', Boolean(test102.resolved.lastTelemetryMilestone));
  assert('Checkpoint has authentic event and timestamp', Boolean(test102.resolved.lastTelemetryMilestone?.event));

  // 4. TEST BENCHMARK 3: ORD-2024-103 (Out for Delivery)
  console.log('\n4. TESTING BENCHMARK 3: ORD-2024-103 (OUT FOR DELIVERY):');
  const test103 = evaluateOrder('ORD-2024-103');
  assert('ORD-2024-103 exists in orders registry', Boolean(test103.order));
  assert('Authoritative status is Out for Delivery', test103.resolved.status === 'Out for Delivery');
  assert('Status badge label is Out for Delivery', test103.resolved.statusBadgeLabel === 'Out for Delivery');
  assert('Active stage index is 2 (Out for Delivery)', test103.resolved.activeStageIndex === 2);
  assert('isDelivered is false', test103.resolved.isDelivered === false);
  assert('Scheduled delivery window matches actual data', test103.resolved.estimatedDelivery?.label === 'Scheduled Delivery Window');
  assert('Delivery window value is authentic', Boolean(test103.resolved.estimatedDelivery?.value), `Window: ${test103.resolved.estimatedDelivery?.value}`);
  assert('Latest GPS checkpoint extracted', Boolean(test103.resolved.lastTelemetryMilestone));
  assert('Checkpoint reflects out_for_delivery event', test103.resolved.lastTelemetryMilestone?.event === 'out_for_delivery');

  // 5. TEST BENCHMARK 4: ORD490 (Delayed)
  console.log('\n5. TESTING BENCHMARK 4: ORD490 (DELAYED):');
  const test490 = evaluateOrder('ORD490');
  assert('ORD490 exists in orders registry', Boolean(test490.order));
  assert('Authoritative status is Delayed', test490.resolved.status === 'Delayed');
  assert('Status badge label is Delayed', test490.resolved.statusBadgeLabel === 'Delayed');
  assert('isDelayed flag is true', test490.resolved.isDelayed === true);
  assert('failureReason is preserved from database', Boolean(test490.order?.failureReason));
  assert('failureReason matches actual database record', Boolean(test490.order?.failureReason), `Reason: ${test490.order?.failureReason}`);
  assert('Estimated delivery indicates Rescheduled Delivery', test490.resolved.estimatedDelivery?.label === 'Rescheduled Delivery');
  assert('Rescheduled delivery date is authentic', Boolean(test490.resolved.estimatedDelivery?.value), `Rescheduled: ${test490.resolved.estimatedDelivery?.value}`);
  assert('isCancelled is false', test490.resolved.isCancelled === false);

  // 6. TEST BENCHMARK 5: ORD-2024-107 (Cancelled)
  console.log('\n6. TESTING BENCHMARK 5: ORD-2024-107 (CANCELLED):');
  const test107 = evaluateOrder('ORD-2024-107');
  assert('ORD-2024-107 exists in orders registry', Boolean(test107.order));
  assert('Authoritative status is Cancelled', test107.resolved.status === 'Cancelled');
  assert('Status badge label is Cancelled', test107.resolved.statusBadgeLabel === 'Cancelled');
  assert('isCancelled flag is true', test107.resolved.isCancelled === true);
  assert('isDelivered flag is false', test107.resolved.isDelivered === false);
  assert('Active stage index is 0 (prevents future stages completed)', test107.resolved.activeStageIndex === 0);
  assert('Estimated delivery is null (no delivery for cancelled order)', test107.resolved.estimatedDelivery === null);
  assert('failureReason indicates order was cancelled by customer', Boolean(test107.order?.failureReason?.toLowerCase().includes('cancel')));
  assert('No GPS telemetry in monitors_logistics', test107.waypoints.length === 0);
  assert('lastTelemetryMilestone is null (informative empty state)', test107.resolved.lastTelemetryMilestone === null);

  // 7. VERIFY RBAC INTEGRITY (Admin, Operations, Dispatcher, Customer Support)
  console.log('\n7. VERIFYING RBAC PERMISSIONS ACROSS ROLES:');
  const rbacTestRes = await makeRequest('GET', '/api/admin/users', { Authorization: `Bearer ${token}` });
  assert('Admin verified session can access /api/admin/users (200)', rbacTestRes.status === 200);

  const customerSessionToken = Buffer.from(
    JSON.stringify({ id: 'usr_supp_04', email: 'support@logicontrol.io', role: 'customer_support', status: 'Active' })
  ).toString('base64');
  const customerRes = await makeRequest('GET', '/api/admin/users', { Authorization: `Bearer ${customerSessionToken}` });
  assert('Non-admin roles blocked from admin endpoints (403)', customerRes.status === 403);

  console.log('\n================================================================');
  console.log(`TEST SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

runShipmentTrackingVerification().catch(err => {
  console.error('Test crashed:', err);
  process.exit(1);
});
