import http from 'http';
import {
  formatNumber,
  extractCoordinates,
  formatCoord,
  formatTimeStr,
  formatDateStr,
  formatDateTimeStr
} from '../src/components/dashboards/CustomerSupportDashboard';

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

async function runTests() {
  console.log('====================================================');
  console.log('CUSTOMER SUPPORT DASHBOARD RUNTIME SAFETY VERIFICATION');
  console.log('====================================================\n');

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

  // 1. UNIT TEST: formatNumber safety
  console.log('1. VERIFYING formatNumber SAFETY:');
  assert('formatNumber handles undefined', formatNumber(undefined) === '0.00');
  assert('formatNumber handles null', formatNumber(null) === '0.00');
  assert('formatNumber handles NaN', formatNumber(NaN) === '0.00');
  assert('formatNumber handles empty string', formatNumber('') === '0.00');
  assert('formatNumber handles string number "15.4"', formatNumber('15.4', 2) === '15.40');
  assert('formatNumber handles number 12.3456', formatNumber(12.3456, 2) === '12.35');
  assert('formatNumber handles custom fallback', formatNumber(undefined, 2, 'N/A') === 'N/A');
  assert('formatNumber handles zero', formatNumber(0, 2) === '0.00');
  assert('formatNumber handles currency string "€45.50"', formatNumber('€45.50', 2) === '45.50');

  // 2. UNIT TEST: extractCoordinates safety
  console.log('\n2. VERIFYING extractCoordinates SAFETY:');
  assert('extractCoordinates handles undefined', extractCoordinates(undefined).lat === null);
  assert('extractCoordinates handles null', extractCoordinates(null).lat === null);
  assert('extractCoordinates handles empty object', extractCoordinates({}).lat === null);
  
  const standardWp = { lat: 45.4412, lng: 9.1983 };
  assert('extractCoordinates handles standard lat/lng', 
    extractCoordinates(standardWp).lat === 45.4412 && extractCoordinates(standardWp).lng === 9.1983
  );

  const stringCoordsWp = { coordinates: '44.6494277,10.9287755' };
  const parsedStringCoords = extractCoordinates(stringCoordsWp);
  assert('extractCoordinates handles comma-separated string coordinates',
    parsedStringCoords.lat === 44.6494277 && parsedStringCoords.lng === 10.9287755
  );

  const latitudeLongitudeWp = { latitude: 41.9028, longitude: 12.4964 };
  const parsedAlt = extractCoordinates(latitudeLongitudeWp);
  assert('extractCoordinates handles latitude/longitude aliases',
    parsedAlt.lat === 41.9028 && parsedAlt.lng === 12.4964
  );

  const malformedWp = { coordinates: 'invalid,coords' };
  assert('extractCoordinates handles malformed coordinates string',
    extractCoordinates(malformedWp).lat === null
  );

  // 3. UNIT TEST: formatCoord safety
  console.log('\n3. VERIFYING formatCoord SAFETY:');
  assert('formatCoord handles undefined', formatCoord(undefined) === 'N/A');
  assert('formatCoord handles null', formatCoord(null) === 'N/A');
  assert('formatCoord handles valid number', formatCoord(45.441234, 4) === '45.4412');
  assert('formatCoord handles string float', formatCoord('45.441234', 4) === '45.4412');

  // 4. UNIT TEST: date formatters safety
  console.log('\n4. VERIFYING DATE FORMATTERS SAFETY:');
  assert('formatTimeStr handles undefined', formatTimeStr(undefined) === 'N/A');
  assert('formatTimeStr handles invalid string', formatTimeStr('invalid_date') === 'N/A');
  assert('formatDateStr handles undefined', formatDateStr(undefined) === 'N/A');
  assert('formatDateStr handles invalid string', formatDateStr('invalid_date') === 'N/A');
  assert('formatDateTimeStr handles undefined', formatDateTimeStr(undefined) === 'N/A');
  assert('formatDateTimeStr handles invalid string', formatDateTimeStr('invalid_date') === 'N/A');

  const validIso = '2024-03-12T08:30:00Z';
  assert('formatDateTimeStr handles valid ISO date', formatDateTimeStr(validIso) !== 'N/A');

  // 5. INTEGRATION TEST: Real monitors_logistics data from backend
  console.log('\n5. INTEGRATING LIVE BACKEND MONITORS & ORDERS:');
  const token = 'admin_verified_session';
  const monitorsRes = await makeRequest('GET', '/api/logistics/monitors', {
    Authorization: `Bearer ${token}`
  });

  assert('Monitors endpoint returns HTTP 200', monitorsRes.status === 200 && monitorsRes.data.success);
  const monitorsList = monitorsRes.data.data || [];
  assert('Monitors list is populated', monitorsList.length > 0, `Count: ${monitorsList.length}`);

  // Test normalizing all waypoints across all real monitors
  let totalWaypointsChecked = 0;
  let totalSuccessfulCoords = 0;
  let errorsEncountered = 0;

  for (const mon of monitorsList) {
    if (mon.locations && Array.isArray(mon.locations)) {
      for (const loc of mon.locations) {
        totalWaypointsChecked++;
        try {
          const coords = extractCoordinates(loc);
          if (coords.lat !== null && coords.lng !== null) {
            totalSuccessfulCoords++;
            // Test formatCoord on the extracted coordinates
            const formattedLat = formatCoord(coords.lat, 4);
            const formattedLng = formatCoord(coords.lng, 4);
            if (!formattedLat || !formattedLng || formattedLat === 'N/A' || formattedLng === 'N/A') {
              errorsEncountered++;
            }
          }
        } catch (e) {
          errorsEncountered++;
        }
      }
    }
  }

  assert('Processed all waypoints with zero exceptions', errorsEncountered === 0, `Errors: ${errorsEncountered}`);
  assert('Successfully parsed real comma-separated coordinates', totalSuccessfulCoords > 0, `Parsed ${totalSuccessfulCoords}/${totalWaypointsChecked} coordinates`);

  // Test ORD500 specific record (the default searched record in CustomerSupportDashboard)
  const ord500Monitor = monitorsList.find((m: any) => (m.orderId || '').toUpperCase() === 'ORD500');
  if (ord500Monitor) {
    assert('Found default monitor for ORD500', true);
    const ord500Wps = ord500Monitor.locations || [];
    assert('ORD500 has waypoints', ord500Wps.length > 0, `Count: ${ord500Wps.length}`);
    const lastWp = ord500Wps[ord500Wps.length - 1];
    const lastCoords = extractCoordinates(lastWp);
    assert('ORD500 last waypoint parses valid coordinates', 
      lastCoords.lat !== null && lastCoords.lng !== null,
      `lat: ${lastCoords.lat}, lng: ${lastCoords.lng}`
    );
    const latFormatted = formatCoord(lastCoords.lat, 4);
    const lngFormatted = formatCoord(lastCoords.lng, 4);
    assert('ORD500 formatCoord produces valid string', latFormatted !== 'N/A' && lngFormatted !== 'N/A', `${latFormatted}, ${lngFormatted}`);
  }

  // 6. VERIFY EXISTING RBAC ENDPOINTS REMAIN UNTOUCHED
  console.log('\n6. VERIFYING RBAC & OTHER ROLES ARE UNAFFECTED:');
  const usersRes = await makeRequest('GET', '/api/admin/users', {
    Authorization: `Bearer ${token}`
  });
  assert('Admin users API functions properly', usersRes.status === 200 && usersRes.data.success);

  const opsRes = await makeRequest('GET', '/api/operations/dashboard-data', {
    Authorization: `Bearer ${token}`
  });
  assert('Operations dashboard data API functions properly', opsRes.status === 200 && opsRes.data.success);

  console.log('\n====================================================');
  console.log(`SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Test script crashed:', err);
  process.exit(1);
});
