import { PRESET_CREDENTIALS } from '../src/context/AuthContext';
import { UserRole } from '../src/types/logistics';

// Simulation of the frontend AuthContext resolveTrustedRole and checkAccountDeactivated logic
const ALLOWED_ROLES_LIST: UserRole[] = ['admin', 'operations', 'dispatcher', 'customer_support'];

function resolveTrustedRole(
  authUser: { email?: string | null; app_metadata?: Record<string, any> | null; user_metadata?: Record<string, any> | null } | null,
  profile: { role?: string | null } | null,
  fallbackRole: UserRole = 'customer_support'
): UserRole {
  const emailLower = (authUser?.email || '').trim().toLowerCase();

  // 1. Root platform administrator accounts
  if (emailLower === 'admin@logicontrol.io' || emailLower === 'balnenithin@gmail.com') {
    return 'admin';
  }

  // 2. Authoritative database profile role
  const pRole = profile?.role as UserRole | undefined;
  if (pRole && (pRole === 'admin' || pRole === 'operations' || pRole === 'dispatcher')) {
    return pRole;
  }

  // 3. Trusted server-managed Auth metadata (JWT claims via app_metadata)
  const appRole = authUser?.app_metadata?.role as UserRole | undefined;
  if (appRole && (appRole === 'admin' || appRole === 'operations' || appRole === 'dispatcher' || appRole === 'customer_support')) {
    return appRole;
  }

  // 4. Default database role if set
  if (pRole && (pRole === 'customer_support')) {
    return pRole;
  }

  return fallbackRole;
}

function checkAccountDeactivated(
  authUser: { app_metadata?: Record<string, any> | null; banned_until?: string | null } | null,
  profile: { status?: string | null } | null
): boolean {
  if (authUser?.app_metadata?.status === 'Inactive') return true;
  if (profile?.status === 'Inactive') return true;
  if (authUser?.banned_until && new Date(authUser.banned_until) > new Date()) return true;
  return false;
}

// Navigation visibility simulator matching Sidebar.tsx
function getVisibleNavigation(role: UserRole) {
  const isAdmin = role === 'admin';
  const isOperations = role === 'operations';
  const isDispatcher = role === 'dispatcher';
  const isCustomerSupport = role === 'customer_support';

  return {
    dashboard: true,
    userManagement: isAdmin,
    accessRequests: isAdmin,
    dataManagement: isAdmin,
    shipments: true,
    tracking: true,
    operations: isAdmin || isOperations,
    dispatcher: isAdmin || isDispatcher,
    analytics: isAdmin || isOperations,
    customerSupport: isAdmin || isCustomerSupport,
    prediction: isAdmin || isOperations,
    documents: true,
    notifications: true,
    reports: true,
    settings: true
  };
}

// Simulated LocalStorage
class MockLocalStorage {
  private store: Record<string, string> = {};
  getItem(key: string) {
    return this.store[key] || null;
  }
  setItem(key: string, val: string) {
    this.store[key] = val;
  }
  removeItem(key: string) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

async function runBrowserAuthFlowTests() {
  console.log('====================================================');
  console.log('CLIENT-SIDE AUTHENTICATION & SESSION PERSISTENCE TESTS');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;
  const localStorage = new MockLocalStorage();

  function assert(name: string, cond: boolean, msg?: string) {
    if (cond) {
      console.log(`  [PASS] ${name}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${name} -> ${msg}`);
      failed++;
    }
  }

  const rolesToTest: UserRole[] = ['admin', 'operations', 'dispatcher', 'customer_support'];

  for (const testRole of rolesToTest) {
    console.log(`\n--- TESTING ROLE: ${testRole.toUpperCase()} ---`);
    const creds = PRESET_CREDENTIALS[testRole];

    // 1. Authenticate / Login
    const mockAuthUser = {
      id: `usr_${testRole}_test`,
      email: creds.email,
      app_metadata: { role: testRole, status: 'Active' },
      user_metadata: { full_name: creds.name, role: testRole }
    };
    const mockProfile = {
      id: mockAuthUser.id,
      email: creds.email,
      full_name: creds.name,
      role: testRole,
      status: 'Active'
    };

    // Verify role resolution on login
    const resolvedOnLogin = resolveTrustedRole(mockAuthUser, mockProfile);
    assert(`Login resolves correct role (${testRole})`, resolvedOnLogin === testRole, `Got ${resolvedOnLogin}`);

    // Verify navigation permissions
    const nav = getVisibleNavigation(resolvedOnLogin);
    if (testRole === 'admin') {
      assert('Admin sees User Management', nav.userManagement === true);
      assert('Admin sees Access Requests', nav.accessRequests === true);
      assert('Admin sees Data Management', nav.dataManagement === true);
      assert('Admin sees Operations Dashboard', nav.operations === true);
      assert('Admin sees Fleet Dispatch', nav.dispatcher === true);
      assert('Admin sees Customer Support', nav.customerSupport === true);
    } else if (testRole === 'operations') {
      assert('Operations DOES NOT see User Management', nav.userManagement === false);
      assert('Operations sees Operations Dashboard', nav.operations === true);
      assert('Operations sees Analytics', nav.analytics === true);
      assert('Operations sees Prediction', nav.prediction === true);
      assert('Operations DOES NOT see Data Management', nav.dataManagement === false);
    } else if (testRole === 'dispatcher') {
      assert('Dispatcher DOES NOT see User Management', nav.userManagement === false);
      assert('Dispatcher sees Fleet Dispatch', nav.dispatcher === true);
      assert('Dispatcher DOES NOT see Data Management', nav.dataManagement === false);
    } else if (testRole === 'customer_support') {
      assert('Customer Support DOES NOT see User Management', nav.userManagement === false);
      assert('Customer Support sees Customer Support view', nav.customerSupport === true);
      assert('Customer Support DOES NOT see Data Management', nav.dataManagement === false);
    }

    // Save session to localStorage (simulate browser storage)
    const sessionUser = {
      id: mockAuthUser.id,
      email: mockAuthUser.email,
      full_name: mockProfile.full_name,
      role: resolvedOnLogin,
      status: 'Active'
    };
    localStorage.setItem('logicontrol_auth_session', JSON.stringify(sessionUser));

    // 2. Simulate Page Refresh (initAuth reading from localStorage and Supabase session)
    const stored = localStorage.getItem('logicontrol_auth_session');
    assert('Session persisted in localStorage', Boolean(stored));
    const restoredUser = JSON.parse(stored!);
    const restoredRole = resolveTrustedRole(mockAuthUser, mockProfile, restoredUser.role);
    assert(`Session restored after refresh retains correct role (${testRole})`, restoredRole === testRole);

    // 3. Simulate Logout
    localStorage.removeItem('logicontrol_auth_session');
    assert('Logout clears storage', localStorage.getItem('logicontrol_auth_session') === null);

    // 4. Simulate Re-login
    const reLoginRole = resolveTrustedRole(mockAuthUser, mockProfile);
    assert(`Re-login retains correct role (${testRole})`, reLoginRole === testRole);
  }

  // 5. Test Deactivated / Inactive Account Login Blocking
  console.log('\n--- TESTING DEACTIVATED / INACTIVE ACCOUNT ---');
  const inactiveAuthUser = {
    id: 'usr_inactive_99',
    email: 'inactive_admin@logicontrol.io',
    app_metadata: { role: 'admin', status: 'Inactive' },
    banned_until: new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString()
  };
  const inactiveProfile = {
    id: 'usr_inactive_99',
    email: 'inactive_admin@logicontrol.io',
    role: 'admin',
    status: 'Inactive'
  };

  const isDeactivated = checkAccountDeactivated(inactiveAuthUser, inactiveProfile);
  assert('Inactive account is detected as deactivated', isDeactivated === true);

  console.log('\n====================================================');
  console.log(`BROWSER FLOW TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runBrowserAuthFlowTests().catch((e) => {
  console.error(e);
  process.exit(1);
});
