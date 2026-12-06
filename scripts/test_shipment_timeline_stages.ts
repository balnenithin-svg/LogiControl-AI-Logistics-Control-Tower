import http from 'http';
import { initialOrdersRecords, initialMonitorsRecords } from '../src/services/datasetData';
import {
  ShipmentTrackingTimeline,
  StageInfo
} from '../src/components/common/ShipmentTrackingTimeline';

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
    req.end();
  });
}

import { resolveShipmentStatus } from '../src/utils/shipmentStatus';

// Logic helper mirror to test stage computation algorithm directly via authoritative resolver
function computeTimelineStages(order: any, monitor: any, notifications: any[] = []) {
  const resolved = resolveShipmentStatus(order, monitor, notifications);
  const { isCancelled, isDelayed, isDelivered, activeStageIndex, statusTitle, statusBadgeLabel } = resolved;

  const parseStageDate = (raw?: string | null) => {
    if (!raw) return { date: null, time: null };
    const d = new Date(raw);
    if (isNaN(d.getTime())) return { date: null, time: null };
    return {
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      time: d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    };
  };

  let firstWaypointTime: string | null = null;
  let latestWaypointTime: string | null = null;

  if (monitor?.locations && monitor.locations.length > 0) {
    const firstLoc = monitor.locations[0];
    const lastLoc = monitor.locations[monitor.locations.length - 1];
    if (firstLoc?.timestamp) firstWaypointTime = firstLoc.timestamp;
    if (lastLoc?.timestamp) latestWaypointTime = lastLoc.timestamp;
  }

  const orderedDates = parseStageDate(order?.createdAt);
  const shippedRawTimestamp = monitor?.createdAt || firstWaypointTime || null;
  const shippedDates = parseStageDate(shippedRawTimestamp);
  const outForDeliveryRaw = latestWaypointTime || monitor?.updatedAt || null;
  const outForDeliveryDates = parseStageDate(outForDeliveryRaw);
  const deliveredDates = parseStageDate(order?.Delivered_at);

  const isShippedDone = !isCancelled && activeStageIndex > 1;
  const isShippedCurrent = !isCancelled && activeStageIndex === 1;
  const isOutDone = !isCancelled && activeStageIndex > 2;
  const isOutCurrent = !isCancelled && activeStageIndex === 2;

  const stages = [
    {
      id: 'ordered',
      label: 'Ordered',
      status: isCancelled ? 'completed' : activeStageIndex >= 0 ? (activeStageIndex === 0 ? 'current' : 'completed') : 'upcoming',
      dateStr: orderedDates.date,
      timeStr: orderedDates.time,
      isUnavailable: !orderedDates.date
    },
    {
      id: 'shipped',
      label: 'Shipped',
      status: isCancelled ? 'cancelled' : isShippedDone ? 'completed' : isShippedCurrent ? 'current' : 'upcoming',
      dateStr: shippedDates.date,
      timeStr: shippedDates.time,
      isUnavailable: (isShippedDone || isShippedCurrent) && !shippedDates.date
    },
    {
      id: 'out_for_delivery',
      label: 'Out for Delivery',
      status: isCancelled ? 'cancelled' : isOutDone ? 'completed' : isOutCurrent ? 'current' : 'upcoming',
      dateStr: outForDeliveryDates.date,
      timeStr: outForDeliveryDates.time,
      isUnavailable: (isOutDone || isOutCurrent) && !outForDeliveryDates.date
    },
    {
      id: 'delivered',
      label: 'Delivered',
      status: isCancelled ? 'cancelled' : isDelivered ? 'completed' : 'upcoming',
      dateStr: deliveredDates.date,
      timeStr: deliveredDates.time,
      isUnavailable: isDelivered && !deliveredDates.date
    }
  ];

  return {
    isCancelled,
    isDelayed,
    isDelivered,
    activeStageIndex,
    statusTitle,
    statusBadgeLabel,
    status: resolved.status,
    stages,
    resolved
  };
}

async function runTests() {
  console.log('================================================================');
  console.log('VERIFYING AMAZON-STYLE SHIPMENT TRACKING TIMELINE STAGES');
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

  // Fetch orders & monitors from live backend
  const token = 'admin_verified_session';
  const [ordersRes, monitorsRes] = await Promise.all([
    makeRequest('GET', '/api/logistics/orders', { Authorization: `Bearer ${token}` }),
    makeRequest('GET', '/api/logistics/monitors', { Authorization: `Bearer ${token}` })
  ]);

  const liveOrders = ordersRes.data.data || [];
  const liveMonitors = monitorsRes.data.data || [];

  // Merge with benchmark records
  const allOrders = [...liveOrders];
  initialOrdersRecords.forEach(initOrd => {
    if (!allOrders.some(o => (o.OrderID || '').toLowerCase() === (initOrd.OrderID || '').toLowerCase())) {
      allOrders.push(initOrd);
    }
  });

  const allMonitors = [...liveMonitors];
  initialMonitorsRecords.forEach(initMon => {
    if (!allMonitors.some(m => (m.orderId || '').toLowerCase() === (initMon.orderId || '').toLowerCase())) {
      allMonitors.push(initMon);
    }
  });

  console.log(`Total orders available: ${allOrders.length}, monitors: ${allMonitors.length}\n`);

  // 1. TEST SCENARIO: DELIVERED SHIPMENT (ORD500)
  console.log('1. TESTING DELIVERED SHIPMENT (ORD500):');
  const ord500 = allOrders.find(o => o.OrderID === 'ORD500');
  const mon500 = allMonitors.find(m => (m.orderId || '').toUpperCase() === 'ORD500');
  assert('ORD500 exists in database', Boolean(ord500));

  const result500 = computeTimelineStages(ord500, mon500);
  assert('Status is Delivered', result500.isDelivered === true && result500.statusTitle.includes('Delivered'));
  assert('Stage 0 (Ordered) is completed', result500.stages[0].status === 'completed');
  assert('Stage 1 (Shipped) is completed', result500.stages[1].status === 'completed');
  assert('Stage 2 (Out for Delivery) is completed', result500.stages[2].status === 'completed');
  assert('Stage 3 (Delivered) is completed', result500.stages[3].status === 'completed');
  assert('Delivered milestone has authentic timestamp', Boolean(result500.stages[3].dateStr), `Timestamp: ${result500.stages[3].dateStr}`);
  assert('All 4 stages completed with green checkmarks', result500.stages.every(s => s.status === 'completed'));

  // 2. TEST SCENARIO: IN TRANSIT SHIPMENT (ORD-2024-102)
  console.log('\n2. TESTING IN TRANSIT SHIPMENT (ORD-2024-102):');
  const ord102 = allOrders.find(o => o.OrderID === 'ORD-2024-102');
  const mon102 = allMonitors.find(m => m.orderId === 'ORD-2024-102');
  assert('ORD-2024-102 exists', Boolean(ord102));

  const result102 = computeTimelineStages(ord102, mon102);
  assert('Not marked as delivered', result102.isDelivered === false);
  assert('Authoritative status is In Transit', result102.status === 'In Transit');
  assert('Status badge label is In Transit', result102.statusBadgeLabel === 'In Transit');
  assert('Status title is In Transit', result102.statusTitle === 'In Transit');
  assert('Active stage index is 1 (Shipped / In Transit)', result102.activeStageIndex === 1);
  assert('Stage 0 (Ordered) is completed', result102.stages[0].status === 'completed');
  assert('Stage 1 (Shipped - In Transit) is current active', result102.stages[1].status === 'current');
  assert('Stage 2 (Out for Delivery) is upcoming', result102.stages[2].status === 'upcoming');
  assert('Stage 3 (Delivered) is upcoming/pending', result102.stages[3].status === 'upcoming');
  assert('Shipped stage has courier dispatch timestamp', Boolean(result102.stages[1].dateStr), `Shipped: ${result102.stages[1].dateStr}`);
  assert('Delivered timestamp is null (non-hallucinated)', result102.stages[3].dateStr === null);

  // 3. TEST SCENARIO: OUT FOR DELIVERY SHIPMENT (ORD-2024-103)
  console.log('\n3. TESTING OUT FOR DELIVERY SHIPMENT (ORD-2024-103):');
  const ord103 = allOrders.find(o => o.OrderID === 'ORD-2024-103');
  const mon103 = allMonitors.find(m => m.orderId === 'ORD-2024-103');
  assert('ORD-2024-103 exists', Boolean(ord103));

  const result103 = computeTimelineStages(ord103, mon103);
  assert('Out for Delivery is highlighted as current', result103.activeStageIndex === 2);
  assert('Status headline displays Out for Delivery', result103.statusTitle === 'Out for Delivery');
  assert('Stage 3 (Delivered) remains upcoming', result103.stages[3].status === 'upcoming');

  // 4. TEST SCENARIO: DELAYED SHIPMENT (ORD490 from Supabase & ORD-2024-105)
  console.log('\n4. TESTING DELAYED SHIPMENTS (ORD490 from Supabase & ORD-2024-105):');
  const ord490 = allOrders.find(o => o.OrderID === 'ORD490');
  const mon490 = allMonitors.find(m => (m.orderId || '').toUpperCase() === 'ORD490');
  assert('ORD490 exists from live Supabase', Boolean(ord490));
  assert('ORD490 has failureReason in database', Boolean(ord490.failureReason && ord490.failureReason !== 'Not recorded'), `Reason: ${ord490.failureReason}`);

  const result490 = computeTimelineStages(ord490, mon490);
  assert('ORD490 detects delay exception', result490.isDelayed === true);
  assert('ORD490 has rescheduled date in database', Boolean(ord490.rescheduledDate));

  const ord105 = allOrders.find(o => o.OrderID === 'ORD-2024-105');
  const mon105 = allMonitors.find(m => m.orderId === 'ORD-2024-105');
  assert('ORD-2024-105 exists', Boolean(ord105));
  const result105 = computeTimelineStages(ord105, mon105);
  assert('ORD-2024-105 is delayed in transit', result105.isDelayed === true && result105.isDelivered === false);
  assert('ORD-2024-105 Stage 0 (Ordered) is completed', result105.stages[0].status === 'completed');
  assert('ORD-2024-105 Stage 1 (Shipped) is marked current with delay exception', result105.stages[1].status === 'current');
  assert('ORD-2024-105 Stage 2 and 3 remain upcoming', result105.stages[2].status === 'upcoming' && result105.stages[3].status === 'upcoming');
  assert('Status headline shows Shipment Delayed', result105.statusTitle === 'Shipment Delayed');

  // 5. TEST SCENARIO: CANCELLED SHIPMENT (ORD-2024-107)
  console.log('\n5. TESTING CANCELLED SHIPMENT (ORD-2024-107):');
  const ord107 = allOrders.find(o => o.OrderID === 'ORD-2024-107');
  assert('ORD-2024-107 exists', Boolean(ord107));
  const result107 = computeTimelineStages(ord107, null);
  assert('Detected as cancelled', result107.isCancelled === true);
  assert('Status headline shows Shipment Cancelled', result107.statusTitle === 'Shipment Cancelled');
  assert('Delivered is not completed or claimed', result107.stages[3].status === 'cancelled');
  assert('Subsequent stages marked cancelled', result107.stages[1].status === 'cancelled' && result107.stages[2].status === 'cancelled');

  // 6. NON-HALLUCINATION VERIFICATION
  console.log('\n6. VERIFYING STRICT NON-HALLUCINATION OF TIMESTAMPS:');
  const incompleteOrder = {
    _id: 'test_order',
    OrderID: 'TEST-NO-DATES',
    createdAt: null,
    isDelivered: true,
    Delivered_at: null,
    AllocatedBikeID: 'E-BIKE',
    failureReason: null
  };
  const incompleteResult = computeTimelineStages(incompleteOrder, null);
  assert('Missing ordered timestamp flagged as unavailable', incompleteResult.stages[0].isUnavailable === true);
  assert('Missing delivered timestamp flagged as unavailable rather than faked', incompleteResult.stages[3].isUnavailable === true);

  console.log('\n================================================================');
  console.log(`SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Test crashed:', err);
  process.exit(1);
});
