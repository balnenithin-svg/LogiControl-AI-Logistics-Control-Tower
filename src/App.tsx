import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Sidebar, NavPage } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { UserProfileModal } from './components/layout/UserProfileModal';
import { PortAtBlueHourBackground } from './components/layout/PortAtBlueHourBackground';
import { PublicHomePage } from './components/public/PublicHomePage';
import { LoginPage } from './components/auth/LoginPage';
import { SignUpPage } from './components/auth/SignUpPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { AccountSetupRequired } from './components/auth/AccountSetupRequired';
import { TruckLoading } from './components/common/TruckLoading';

// Existing Dashboards and Views (Preserved completely)
import { AdminDashboard } from './components/dashboards/AdminDashboard';
import { OperationsDashboard } from './components/dashboards/OperationsDashboard';
import { DispatcherDashboard } from './components/dashboards/DispatcherDashboard';
import { CustomerSupportDashboard } from './components/dashboards/CustomerSupportDashboard';
import { ShipmentsView } from './components/views/ShipmentsView';
import { TrackingView } from './components/views/TrackingView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { DataManagementView } from './components/views/DataManagementView';
import { ReportsView } from './components/views/ReportsView';
import { MLPredictionView } from './components/views/MLPredictionView';
import { DocumentProcessingView } from './components/views/DocumentProcessingView';
import { CustomerNotificationsView } from './components/views/CustomerNotificationsView';
import { SettingsView } from './components/views/SettingsView';
import { AIAssistantModal } from './components/views/AIAssistantModal';
import { UserManagementView } from './components/admin/UserManagementView';
import { AccessRequestsView } from './components/admin/AccessRequestsView';
import { AgentOperationsView } from './components/views/AgentOperationsView';

import {
  DataCoRecord,
  OrderLogisticsRecord,
  MonitorLogisticsRecord,
  TrainLogisticsRecord,
  UserRole
} from './types/logistics';
import {
  fetchAllDataCo,
  fetchAllOrders,
  fetchAllMonitors,
  fetchAllTrain,
  createOrderRecord,
  updateOrderRecord,
  deleteOrderRecord,
  fetchPendingAccessRequestsCount
} from './services/supabase';
import { AccessDeniedView } from './components/common/AccessDeniedView';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ShieldAlert, RefreshCw, Lock } from 'lucide-react';

export type AppRoute =
  | 'home'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'dashboard'
  | 'user-management'
  | 'access-requests'
  | 'shipments'
  | 'tracking'
  | 'operations'
  | 'dispatcher'
  | 'agent'
  | 'customers'
  | 'analytics'
  | 'reports'
  | 'data-management'
  | 'prediction'
  | 'documents'
  | 'notifications'
  | 'settings';

export const PROTECTED_ROUTES: AppRoute[] = [
  'dashboard',
  'user-management',
  'access-requests',
  'shipments',
  'tracking',
  'operations',
  'dispatcher',
  'agent',
  'customers',
  'analytics',
  'reports',
  'data-management',
  'prediction',
  'documents',
  'notifications',
  'settings'
];

// Strict RBAC: Definitive map of permitted modules per user role
export const ROLE_PERMITTED_ROUTES: Record<UserRole, AppRoute[]> = {
  admin: [
    'dashboard',
    'user-management',
    'access-requests',
    'shipments',
    'tracking',
    'operations',
    'dispatcher',
    'agent',
    'customers',
    'analytics',
    'reports',
    'data-management',
    'prediction',
    'documents',
    'notifications',
    'settings'
  ],
  operations: [
    'dashboard',
    'shipments',
    'tracking',
    'agent',
    'operations',
    'analytics',
    'prediction',
    'documents',
    'notifications',
    'reports',
    'data-management',
    'settings'
  ],
  dispatcher: [
    'dashboard',
    'shipments',
    'tracking',
    'dispatcher',
    'agent',
    'documents',
    'notifications',
    'reports',
    'data-management',
    'settings'
  ],
  customer_support: [
    'dashboard',
    'shipments',
    'tracking',
    'customers',
    'documents',
    'notifications',
    'reports',
    'data-management',
    'settings'
  ]
};

const MainAppContent: React.FC = () => {
  const {
    isAuthenticated,
    isLoadingAuth,
    accountAccessStatus,
    user,
    role,
    isAdmin,
    canManageData
  } = useAuth();

  // Route state initialized from window hash or default 'home'
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() => {
    if (typeof window !== 'undefined') {
      try {
        if (window.sessionStorage.getItem('logicontrol_social_oauth_pending')) return 'login';
      } catch {}
      const hash = window.location.hash.replace('#', '').toLowerCase();
      if (hash === 'login' || hash === 'signin') return 'login';
      if (hash === 'signup' || hash === 'register') return 'login'; // Admin-controlled account creation
      if (hash === 'forgot-password') return 'forgot-password';
      if (hash === 'dashboard') return 'dashboard';
      if (hash === 'user-management' || hash === 'users') return 'user-management';
      if (hash === 'shipments') return 'shipments';
      if (hash === 'tracking') return 'tracking';
      if (hash === 'operations') return 'operations';
      if (hash === 'dispatcher') return 'dispatcher';
      if (hash === 'agent') return 'agent';
      if (hash === 'customers') return 'customers';
      if (hash === 'analytics') return 'analytics';
      if (hash === 'reports') return 'reports';
      if (hash === 'data' || hash === 'data-management') return 'data-management';
      if (hash === 'settings') return 'settings';
      if (hash === 'prediction') return 'prediction';
      if (hash === 'documents' || hash === 'ocr' || hash === 'waybill') return 'documents';
      if (hash === 'notifications' || hash === 'alerts') return 'notifications';
    }
    return 'home';
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [isAIOpen, setIsAIOpen] = useState(false);
  const [aiAssistantInitialQuery, setAiAssistantInitialQuery] = useState('');
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [selectedTrackingOrderId, setSelectedTrackingOrderId] = useState<string>('');

  // Logistics Data state
  const [dataCoRecords, setDataCoRecords] = useState<DataCoRecord[]>([]);
  const [orders, setOrders] = useState<OrderLogisticsRecord[]>([]);
  const [monitors, setMonitors] = useState<MonitorLogisticsRecord[]>([]);
  const [trainRecords, setTrainRecords] = useState<TrainLogisticsRecord[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Toast feedback state
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Admin pending access requests count for badge & header notification
  const [pendingAccessCount, setPendingAccessCount] = useState<number>(0);

  const refreshPendingAccessCount = React.useCallback(async () => {
    if (isAdmin && accountAccessStatus === 'active') {
      try {
        const count = await fetchPendingAccessRequestsCount();
        setPendingAccessCount(count);
      } catch {}
    }
  }, [isAdmin, accountAccessStatus]);

  useEffect(() => {
    if (isAdmin && accountAccessStatus === 'active') {
      refreshPendingAccessCount();
      const timer = setInterval(refreshPendingAccessCount, 15000);
      return () => clearInterval(timer);
    } else {
      setPendingAccessCount(0);
    }
  }, [isAdmin, accountAccessStatus, refreshPendingAccessCount]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Sync route with window hash
  const navigateTo = (route: string) => {
    let target = route.toLowerCase() as AppRoute;
    if (target === 'data' as any) target = 'data-management';
    if (target === 'signin' as any) target = 'login';
    if (target === 'users' as any) target = 'user-management';
    if (target === 'requests' as any) target = 'access-requests';
    if (target === 'register' as any || target === 'signup' as any) target = 'login';

    setCurrentRoute(target);
    if (typeof window !== 'undefined') {
      window.location.hash = target === 'home' ? '' : target;
    }
  };

  // Listen for hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      if (!hash) {
        setCurrentRoute('home');
      } else if (hash === 'login' || hash === 'signin') {
        setCurrentRoute('login');
      } else if (hash === 'signup' || hash === 'register') {
        // Enforce admin-controlled account creation
        setCurrentRoute('login');
      } else if (hash === 'forgot-password') {
        setCurrentRoute('forgot-password');
      } else if (hash === 'data' || hash === 'data-management') {
        setCurrentRoute('data-management');
      } else if (hash === 'user-management' || hash === 'users') {
        setCurrentRoute('user-management');
      } else if (PROTECTED_ROUTES.includes(hash as AppRoute)) {
        setCurrentRoute(hash as AppRoute);
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Fetch logistics data when authenticated
  const loadAllData = async () => {
    setIsLoadingData(true);
    setLoadError(null);
    try {
      const [dc, ord, mon, trn] = await Promise.all([
        fetchAllDataCo(),
        fetchAllOrders(),
        fetchAllMonitors(),
        fetchAllTrain()
      ]);
      setDataCoRecords(dc);
      setOrders(ord);
      setMonitors(mon);
      setTrainRecords(trn);
    } catch (err: any) {
      setLoadError('Failed to load logistics records. Please check Supabase credentials or network.');
      console.error(err);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && accountAccessStatus === 'active') {
      loadAllData();
    }
  }, [isAuthenticated, accountAccessStatus]);

  // Route protection effect (Section 15 & 18):
  // Unauthenticated users attempting to access protected routes are redirected to login.
  useEffect(() => {
    if (!isLoadingAuth) {
      if (!isAuthenticated && PROTECTED_ROUTES.includes(currentRoute)) {
        navigateTo('login');
      }
    }
  }, [isAuthenticated, isLoadingAuth, currentRoute]);

  // Handle successful login routing (Section 5: Role-based routing)
  const handleLoginSuccess = (userRole: UserRole) => {
    showToast(`Welcome back, ${user?.full_name || 'Operator'}! Routing to ${userRole.replace('_', ' ')} portal...`);
    switch (userRole) {
      case 'admin':
        navigateTo('dashboard');
        break;
      case 'operations':
        navigateTo('operations');
        break;
      case 'dispatcher':
        navigateTo('dispatcher');
        break;
      case 'customer_support':
        navigateTo('customers');
        break;
      default:
        navigateTo('dashboard');
    }
  };

  // OAuth returns to the app origin. After AuthContext verifies the
  // profile role and Active status, route the callback using that role only.
  useEffect(() => {
    if (isLoadingAuth || typeof window === 'undefined') return;

    let isSocialOAuthReturn = false;
    try {
      isSocialOAuthReturn = Boolean(window.sessionStorage.getItem('logicontrol_social_oauth_pending'));
    } catch {
      return;
    }
    if (!isSocialOAuthReturn) return;

    if (accountAccessStatus === 'active' && role) {
      window.sessionStorage.removeItem('logicontrol_social_oauth_pending');
      handleLoginSuccess(role);
    } else if (accountAccessStatus && accountAccessStatus !== 'active') {
      window.sessionStorage.removeItem('logicontrol_social_oauth_pending');
    }
  }, [isLoadingAuth, isAuthenticated, accountAccessStatus, role]);

  // CRUD Handlers
  const handleCreateOrder = async (newOrder: OrderLogisticsRecord): Promise<{ success: boolean; error?: string }> => {
    if (!role) return { success: false, error: 'User session role not resolved.' };
    const res = await createOrderRecord(newOrder, role);
    if (res.success) {
      setOrders(prev => [newOrder, ...prev]);
      showToast(`Shipment ${newOrder.OrderID} created successfully.`);
    } else {
      showToast(res.error || 'Failed to create shipment', 'error');
    }
    return res;
  };

  const handleUpdateOrder = async (updatedOrder: OrderLogisticsRecord): Promise<{ success: boolean; error?: string }> => {
    if (!role) return { success: false, error: 'User session role not resolved.' };
    const res = await updateOrderRecord(updatedOrder, role);
    if (res.success) {
      setOrders(prev => prev.map(o => o.OrderID === updatedOrder.OrderID ? updatedOrder : o));
      showToast(`Shipment ${updatedOrder.OrderID} updated.`);
    } else {
      showToast(res.error || 'Failed to update shipment', 'error');
    }
    return res;
  };

  const handleDeleteOrder = async (orderId: string): Promise<{ success: boolean; error?: string }> => {
    if (!role) return { success: false, error: 'User session role not resolved.' };
    const res = await deleteOrderRecord(orderId, role);
    if (res.success) {
      setOrders(prev => prev.filter(o => o.OrderID !== orderId));
      setMonitors(prev => prev.filter(m => m.orderId !== orderId));
      showToast(`Shipment ${orderId} and associated telemetry deleted.`);
    } else {
      showToast(res.error || 'Failed to delete shipment', 'error');
    }
    return res;
  };

  const navigateToTracking = (orderId: string) => {
    setSelectedTrackingOrderId(orderId);
    navigateTo('tracking');
  };

  // 1. Session Loading State (Section 18)
  if (isLoadingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center space-y-3 font-sans">
        <div className="w-9 h-9 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <div className="text-xs font-semibold text-slate-700">Verifying LogiControl session...</div>
    const navigateTo    <div className="text-[11px] text-slate-400">Authenticating credentials with Supabase</div>
      </div>
    );
  }

  if (accountAccessStatus && accountAccessStatus !== 'active') {
    return <AccountSetupRequired accessStatus={accountAccessStatus} />;
  }

  // 2. Public Pages when not authenticated (or explicitly navigating public pages)
  if (!isAuthenticated || currentRoute === 'home' || currentRoute === 'login' || currentRoute === 'signup' || currentRoute === 'forgot-password') {
    if (currentRoute === 'login') {
      return (
        <LoginPage
          onNavigate={navigateTo}
          onSuccessLogin={handleLoginSuccess}
        />
      );
    }

    if (currentRoute === 'signup') {
      // Enforce Admin-controlled account creation policy (Users cannot self-register)
      return (
        <LoginPage
          onNavigate={navigateTo}
          onSuccessLogin={handleLoginSuccess}
        />
      );
    }

    if (currentRoute === 'forgot-password') {
      return (
        <ForgotPasswordPage
          onNavigate={navigateTo}
        />
      );
    }

    // Default Public Home Page (Section 1 - 10)
    return (
      <PublicHomePage
        onNavigate={navigateTo}
        onOpenAIModal={() => setIsAIOpen(true)}
        onSuccessLogin={handleLoginSuccess}
      />
    );
  }

  // 3. Authenticated Role Check (Section 14)
  // If user is authenticated but has no valid role, show Account Setup Required
  if (!role) {
    return <AccountSetupRequired accessStatus="unprovisioned" />;
  }

  // 4. Render Role-Appropriate Dashboard when on 'dashboard' (Section 14)
  const renderRoleDashboard = () => {
    switch (role) {
      case 'admin':
        return (
          <AdminDashboard
            dataCoRecords={dataCoRecords}
            onOpenCreateModal={() => navigateTo('shipments')}
            onRefresh={loadAllData}
            searchFilter={searchQuery}
          />
        );

      case 'operations':
        return (
          <OperationsDashboard
            dataCoRecords={dataCoRecords}
            monitors={monitors}
            orders={orders}
            trainRecords={trainRecords}
            onSelectOrderForTracking={navigateToTracking}
          />
        );
      case 'dispatcher':
        return (
          <DispatcherDashboard
            orders={orders}
            monitors={monitors}
            onOpenTrackingView={navigateToTracking}
            onNavigateToDocuments={() => navigateTo('documents')}
            onNavigateToNotifications={() => navigateTo('notifications')}
            searchFilter={searchQuery}
          />
        );
      case 'customer_support':
        return (
          <CustomerSupportDashboard
            orders={orders}
            monitors={monitors}
            onTrackOrder={navigateToTracking}
            onNavigateToDocuments={() => navigateTo('documents')}
            onNavigateToNotifications={() => navigateTo('notifications')}
            onNavigateToReports={() => navigateTo('reports')}
          />
        );
      default:
        return <AccountSetupRequired accessStatus="unprovisioned" />;
    }
  };

  // 5. Render Protected Content View
  const renderProtectedContent = () => {
    if (isLoadingData) {
      return (
        <TruckLoading 
          message="Loading Control Tower Datasets..."
          subMessage="Synchronizing logistics records and verified telemetry streams from Supabase"
        />
      );
    }

    if (loadError) {
      return (
        <div className="p-8 text-center bg-white rounded-xl border border-rose-200 space-y-3 max-w-md mx-auto my-12">
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="font-bold text-slate-900 text-sm">Connection Alert</h3>
          <p className="text-xs text-slate-600">{loadError}</p>
          <button
            onClick={loadAllData}
            className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1.5 mx-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Query</span>
          </button>
        </div>
      );
    }

    // Strict Frontend RBAC Route Verification (Levels 1 & 2):
    // Verifies whether currentRoute is in the logged-in role's authorized module list.
    // If a user manually enters another role's URL/path/hash or refreshes a forbidden route,
    // access is immediately blocked and a clear "403 Forbidden Access Denied" page is shown.
    if (role && PROTECTED_ROUTES.includes(currentRoute)) {
      const allowedRoutes = ROLE_PERMITTED_ROUTES[role] || [];
      if (!allowedRoutes.includes(currentRoute)) {
        return (
          <AccessDeniedView
            attemptedRoute={currentRoute}
            currentRole={role}
            onNavigateHome={() => navigateTo('dashboard')}
          />
        );
      }
    }

    switch (currentRoute) {
      case 'dashboard':
        return (
          <ErrorBoundary moduleName="Dashboard">
            {renderRoleDashboard()}
          </ErrorBoundary>
        );

      case 'shipments':
        return (
          <ErrorBoundary moduleName="ShipmentsView">
            <ShipmentsView
              orders={orders}
              monitors={monitors}
              onCreateOrder={handleCreateOrder}
              onUpdateOrder={handleUpdateOrder}
              onDeleteOrder={handleDeleteOrder}
              onTrackOrder={navigateToTracking}
            />
          </ErrorBoundary>
        );

      case 'tracking':
        return (
          <ErrorBoundary moduleName="TrackingView">
            <TrackingView
              orders={orders}
              monitors={monitors}
              initialSelectedId={selectedTrackingOrderId}
            />
          </ErrorBoundary>
        );

      case 'operations':
        return (
          <ErrorBoundary moduleName="OperationsDashboard">
            <OperationsDashboard
              dataCoRecords={dataCoRecords}
              monitors={monitors}
              orders={orders}
              trainRecords={trainRecords}
              onSelectOrderForTracking={navigateToTracking}
            />
          </ErrorBoundary>
        );

      case 'dispatcher':
        return (
          <ErrorBoundary moduleName="DispatcherDashboard">
            <DispatcherDashboard
              orders={orders}
              monitors={monitors}
              onOpenTrackingView={navigateToTracking}
              onNavigateToDocuments={() => navigateTo('documents')}
              onNavigateToNotifications={() => navigateTo('notifications')}
              searchFilter={searchQuery}
            />
          </ErrorBoundary>
        );

      case 'agent':
        return (
          <ErrorBoundary moduleName="AgentOperationsView">
            <AgentOperationsView />
          </ErrorBoundary>
        );

      case 'analytics':
        return (
          <ErrorBoundary moduleName="AnalyticsView">
            <AnalyticsView dataCoRecords={dataCoRecords} />
          </ErrorBoundary>
        );

      case 'customers':
        return (
          <ErrorBoundary moduleName="CustomerSupportDashboard">
            <CustomerSupportDashboard
              orders={orders}
              monitors={monitors}
              onTrackOrder={navigateToTracking}
              onNavigateToDocuments={() => navigateTo('documents')}
              onNavigateToNotifications={() => navigateTo('notifications')}
              onNavigateToReports={() => navigateTo('reports')}
            />
          </ErrorBoundary>
        );

      case 'reports':
        return (
          <ErrorBoundary moduleName="ReportsView">
            <ReportsView
              dataCoRecords={dataCoRecords}
              orders={orders}
              monitors={monitors}
              trainRecords={trainRecords}
              onRefreshData={loadAllData}
            />
          </ErrorBoundary>
        );

      case 'data-management':
        // Strict Role Check (Section 12 & 16):
        // Only Admin can access Data Management
        if (!canManageData) {
          return (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 max-w-md mx-auto my-12 space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Access Restricted</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                The Data Management Console is restricted exclusively to Admin roles. Switch your evaluation session to Admin in the top-right profile menu to view schemas and DDL scripts.
              </p>
              <button
                onClick={() => navigateTo('dashboard')}
                className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>
          );
        }
        return (
          <ErrorBoundary moduleName="DataManagementView">
            <DataManagementView
              dataCoRecords={dataCoRecords}
              orders={orders}
              monitors={monitors}
              trainRecords={trainRecords}
              onRefresh={loadAllData}
            />
          </ErrorBoundary>
        );

      case 'prediction':
        return (
          <ErrorBoundary moduleName="MLPredictionView">
            <MLPredictionView onRefreshData={loadAllData} />
          </ErrorBoundary>
        );

      case 'documents':
        return (
          <ErrorBoundary moduleName="DocumentProcessingView">
            <DocumentProcessingView
              onOpenAIAssistantWithQuery={(query) => {
                setAiAssistantInitialQuery(query);
                setIsAIOpen(true);
              }}
            />
          </ErrorBoundary>
        );

      case 'notifications':
        return (
          <ErrorBoundary moduleName="CustomerNotificationsView">
            <CustomerNotificationsView
              onOpenAIAssistantWithQuery={(query) => {
                setAiAssistantInitialQuery(query);
                setIsAIOpen(true);
              }}
            />
          </ErrorBoundary>
        );

      case 'user-management':
        // Strict Role Check: ONLY Admin can access User Management
        if (!isAdmin) {
          return (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 max-w-md mx-auto my-12 space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Access Restricted</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                User Management is restricted exclusively to System Administrators.
              </p>
              <button
                onClick={() => navigateTo('dashboard')}
                className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>
          );
        }
        return (
          <ErrorBoundary moduleName="UserManagementView">
            <UserManagementView onNavigate={navigateTo} />
          </ErrorBoundary>
        );

      case 'access-requests':
        // Strict Role Check: ONLY Admin can access Access Requests & Provisioning
        if (!isAdmin) {
          return (
            <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 max-w-md mx-auto my-12 space-y-4 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Access Restricted</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Access Requests management is restricted exclusively to System Administrators.
              </p>
              <button
                onClick={() => navigateTo('dashboard')}
                className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
              >
                Return to Dashboard
              </button>
            </div>
          );
        }
        return (
          <ErrorBoundary moduleName="AccessRequestsView">
            <AccessRequestsView
              onNavigate={navigateTo}
              onRefreshCount={refreshPendingAccessCount}
            />
          </ErrorBoundary>
        );

      case 'settings':
        return (
          <ErrorBoundary moduleName="SettingsView">
            <SettingsView onRefreshData={loadAllData} />
          </ErrorBoundary>
        );

      default:
        return (
          <ErrorBoundary moduleName="Dashboard">
            {renderRoleDashboard()}
          </ErrorBoundary>
        );
    }
  };

  // Authenticated Layout with Port at Blue Hour (Option 17) Background
  return (
    <div className="flex h-screen bg-slate-900 text-slate-900 overflow-hidden font-sans">
      {/* Sidebar Navigation */}
      <Sidebar
        currentPage={currentRoute as NavPage}
        onSelectPage={(page) => {
          navigateTo(page);
          setSelectedTrackingOrderId('');
        }}
        onOpenAI={() => setIsAIOpen(true)}
        onNavigateHome={() => navigateTo('home')}
        pendingRequestsCount={pendingAccessCount}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative bg-[#070e22]">
        {/* Cinematic Port at Blue Hour Subtle Background Layer with Dark Translucent Overlays */}
        <PortAtBlueHourBackground />

        {/* Top Header */}
        <Header
          onOpenAI={() => setIsAIOpen(true)}
          onOpenSettings={() => navigateTo('settings')}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onLogout={() => navigateTo('home')}
          onOpenProfile={() => setIsProfileOpen(true)}
          onNavigateToAccessRequests={() => navigateTo('access-requests')}
          pendingRequestsCount={pendingAccessCount}
        />

        {/* Scrollable View Area with High-Contrast Typography & Preserved Cards */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8 relative z-10 authenticated-port-theme">
          <div className="max-w-7xl mx-auto">
            {renderProtectedContent()}
          </div>
        </main>
      </div>

      {/* User Profile Modal (Section 17) */}
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />

      {/* Toast Notification Container */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 animate-in slide-in-from-bottom duration-200 ${
            toast.type === 'success'
              ? 'bg-slate-900 text-white border border-slate-800'
              : 'bg-rose-600 text-white'
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* AI Logistics Assistant Modal */}
      <AIAssistantModal
        isOpen={isAIOpen}
        onClose={() => {
          setIsAIOpen(false);
          setAiAssistantInitialQuery('');
        }}
        operationsAssistant={role === 'operations'}
        initialQuery={aiAssistantInitialQuery}
        dataCoRecords={dataCoRecords}
        orders={orders}
        monitors={monitors}
      />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  );
}
