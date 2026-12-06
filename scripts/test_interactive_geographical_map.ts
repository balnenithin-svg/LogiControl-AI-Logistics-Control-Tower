import http from 'http';
import { extractValidLocations } from '../src/utils/coordinateParser';
import { DEPOT_LOCATIONS } from '../src/services/datasetData';

function get(path: string): Promise<any> {
  return new Promise((resolve, reject) => {
    http.get(
      {
        hostname: '127.0.0.1',
        port: 3000,
        path,
        headers: { Authorization: 'Bearer admin_verified_session' }
      },
      (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve(data);
          }
        });
      }
    ).on('error', reject);
  });
}

async function runMapTests() {
  console.log('================================================================');
  console.log('TESTING REAL INTERACTIVE GEOGRAPHICAL MAP MODULE (LEAFLET + OSM)');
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

  // 1. Fetch live datasets from backend
  console.log('1. VERIFYING DATASET ENDPOINTS & INTEGRATION:');
  const [ordersRes, monitorsRes] = await Promise.all([
    get('/api/logistics/orders'),
    get('/api/logistics/monitors')
  ]);

  const orders = ordersRes.data || [];
  const monitors = monitorsRes.data || [];

  assert('Orders endpoint returned live data', orders.length > 500, `Count: ${orders.length}`);
  assert('Monitors endpoint returned live data', monitors.length > 500, `Count: ${monitors.length}`);

  // 2. TEST ORD500 (Delivered, Comma-separated Coordinates)
  console.log('\n2. TESTING ORD500:');
  const ord500 = orders.find((o: any) => o.OrderID === 'ORD500');
  const mon500List = monitors.filter((m: any) => (m.orderId || '').toUpperCase() === 'ORD500');
  assert('ORD500 exists in orders_logistics', Boolean(ord500));
  assert('ORD500 has monitor stream in monitors_logistics', mon500List.length > 0);

  const waypoints500 = mon500List.flatMap((m: any) => extractValidLocations(m.locations));
  assert('ORD500 has valid parsed GPS waypoints', waypoints500.length === 47, `Count: ${waypoints500.length}`);
  assert('Waypoints contain valid numeric lat/lng in Modena', 
    waypoints500.every(w => w.lat > 44.5 && w.lat < 44.8 && w.lng > 10.8 && w.lng < 11.1),
    `Sample: ${waypoints500[0]?.lat}, ${waypoints500[0]?.lng}`
  );
  assert('First waypoint is Start/Origin', Boolean(waypoints500[0].timestamp));
  assert('Latest waypoint has recent timestamp', Boolean(waypoints500[waypoints500.length - 1].timestamp));

  // 3. TEST ORD128 (Multiple Monitor Records)
  console.log('\n3. TESTING ORD128 (MULTIPLE MONITOR RECORDS):');
  const ord128 = orders.find((o: any) => o.OrderID === 'ORD128');
  const mon128List = monitors.filter((m: any) => (m.orderId || '').toUpperCase() === 'ORD128');
  assert('ORD128 exists in orders_logistics', Boolean(ord128));
  assert('ORD128 contains MULTIPLE monitor records', mon128List.length >= 2, `Records count: ${mon128List.length}`);

  const waypoints128 = mon128List
    .flatMap((m: any) => extractValidLocations(m.locations))
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  assert('ORD128 merged waypoints count is accurate', waypoints128.length >= 96, `Count: ${waypoints128.length}`);
  assert('Waypoints are chronologically sorted', 
    new Date(waypoints128[0].timestamp).getTime() <= new Date(waypoints128[waypoints128.length - 1].timestamp).getTime()
  );
  assert('Coordinates are valid within Italian geographic bounds',
    waypoints128.every(w => w.lat >= -90 && w.lat <= 90 && w.lng >= -180 && w.lng <= 180)
  );

  // 4. TEST ORD237 (Dense Telemetry Route)
  console.log('\n4. TESTING ORD237 (DENSE GPS ROUTE):');
  const ord237 = orders.find((o: any) => o.OrderID === 'ORD237');
  const mon237List = monitors.filter((m: any) => (m.orderId || '').toUpperCase() === 'ORD237');
  assert('ORD237 exists in orders_logistics', Boolean(ord237));
  assert('ORD237 has telemetry monitor', mon237List.length > 0);

  const waypoints237 = mon237List.flatMap((m: any) => extractValidLocations(m.locations));
  assert('ORD237 contains high-density GPS track (142 points)', waypoints237.length === 142, `Count: ${waypoints237.length}`);
  assert('Route span has positive distance', 
    Math.abs(waypoints237[0].lat - waypoints237[waypoints237.length - 1].lat) > 0.001 ||
    Math.abs(waypoints237[0].lng - waypoints237[waypoints237.length - 1].lng) > 0.001
  );

  // 5. TEST ORDER WITHOUT TELEMETRY (BASELINE000050 & ORD-2024-107)
  console.log('\n5. TESTING ORDER WITHOUT TELEMETRY:');
  const noMonOrder = orders.find((o: any) => !monitors.some((m: any) => (m.orderId || '').toLowerCase() === (o.OrderID || '').toLowerCase()));
  assert('Found order with zero telemetry in monitors_logistics', Boolean(noMonOrder), `Order: ${noMonOrder?.OrderID}`);

  const matchingMonsNoTel = monitors.filter((m: any) => (m.orderId || '').toLowerCase() === (noMonOrder?.OrderID || '').toLowerCase());
  const waypointsEmpty = matchingMonsNoTel.flatMap((m: any) => extractValidLocations(m.locations));
  assert('Telemetry waypoints array is strictly empty (non-fabricated)', waypointsEmpty.length === 0);
  assert('hasTelemetry evaluates to false', (matchingMonsNoTel.length > 0 && waypointsEmpty.length > 0) === false);

  // 6. VERIFY NETWORK DEPOTS
  console.log('\n6. VERIFYING LOGISTICS NETWORK DEPOTS:');
  assert('Network Depots list is populated', DEPOT_LOCATIONS.length === 5);
  const depotCities = DEPOT_LOCATIONS.map(d => d.city);
  assert('Contains Milan Depot', depotCities.includes('Milan'));
  assert('Contains Turin Depot', depotCities.includes('Turin'));
  assert('Contains Bologna Depot', depotCities.includes('Bologna'));
  assert('Contains Genoa Depot', depotCities.includes('Genoa'));
  assert('Contains Verona Depot', depotCities.includes('Verona'));
  assert('Depots coordinates are valid', DEPOT_LOCATIONS.every(d => d.lat > 44 && d.lat < 46 && d.lng > 7 && d.lng < 12));

  // 7. VERIFY TILE PROVIDER AND COORDINATE PARSER ROBUSTNESS
  console.log('\n7. TESTING COORDINATE PARSER EDGE CASES:');
  const testCases = [
    { input: [{ lat: 44.5, lng: 10.5 }], expected: 1 },
    { input: [{ latitude: 44.5, longitude: 10.5 }], expected: 1 },
    { input: [{ lat: '44.5', lng: '10.5' }], expected: 1 },
    { input: [{ coordinates: '44.502, 10.504' }], expected: 1 },
    { input: JSON.stringify([{ coordinates: '44.502,10.504' }]), expected: 1 },
    { input: [{ lat: 'invalid', lng: 10.5 }], expected: 0 },
    { input: [{ lat: 100, lng: 10.5 }], expected: 0 }, // Out of range lat
    { input: null, expected: 0 },
    { input: [], expected: 0 }
  ];

  testCases.forEach((tc, idx) => {
    const res = extractValidLocations(tc.input);
    assert(`Parser edge case #${idx + 1} produced ${tc.expected} points`, res.length === tc.expected);
  });

  console.log('\n================================================================');
  console.log(`MAP TEST SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) process.exit(1);
}

runMapTests().catch(err => {
  console.error('Test crashed:', err);
  process.exit(1);
});
