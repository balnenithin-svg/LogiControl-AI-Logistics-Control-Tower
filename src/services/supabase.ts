
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  DataCoRecord,
  OrderLogisticsRecord,
  MonitorLogisticsRecord,
  TrainLogisticsRecord,
  UserProfile,
  UserRole,
  SupabaseConfig,
  OperationsDashboardData,
  AnalyticsDashboardData,
  AdminDashboardData,
  PredictionModelInfo,
  DeliveryPredictionRequest,
  DeliveryPredictionResponse,
  RAGQueryResponse,
  KnowledgeBaseCatalogResponse,
  ProcessWaybillResponse,
  NotificationCandidateResponse,
  NotificationSummary,
  NotificationHistoryResponse,
  CustomerNotification,
  AccessRequest,
  AccessRequestsSummary,
  ReportsData,
  EmbeddingBackfillStatusResponse,
  EmbeddingBackfillStartResponse
} from '../types/logistics';
import {
  initialDataCoRecords,
  initialOrdersRecords,
  initialMonitorsRecords,
  initialTrainRecords
} from './datasetData';

// Storage keys
const SUPABASE_URL_KEY = 'logicontrol_supabase_url';
const SUPABASE_KEY_KEY = 'logicontrol_supabase_key';
const LOCAL_DATACO_KEY = 'logicontrol_local_dataco';
const LOCAL_ORDERS_KEY = 'logicontrol_local_orders';
const LOCAL_MONITORS_KEY = 'logicontrol_local_monitors';
const LOCAL_TRAIN_KEY = 'logicontrol_local_train';

// Get current Supabase client or null
let cachedClient: SupabaseClient | null = null;
let currentUrl = '';
let currentKey = '';

export function normalizeSupabaseUrl(url: string): string {
  if (!url) return '';
  return url.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
}

export function getSupabaseCredentials(): { url: string; anonKey: string } {
  const envUrl = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
    (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_URL) || '';
  const envKey = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
    (typeof process !== 'undefined' && process.env?.VITE_SUPABASE_ANON_KEY) || '';
  const storedUrl = typeof window !== 'undefined' ? localStorage.getItem(SUPABASE_URL_KEY) || '' : '';
  const storedKey = typeof window !== 'undefined' ? localStorage.getItem(SUPABASE_KEY_KEY) || '' : '';

  const rawUrl = storedUrl || envUrl;
  return {
    url: normalizeSupabaseUrl(rawUrl),
    anonKey: (storedKey || envKey).trim()
  };
}

export function getSupabaseProjectRef(): string {
  const { url } = getSupabaseCredentials();
  try {
    const host = new URL(url).hostname;
    const match = host.match(/^([a-z0-9]+)\.supabase\.(?:co|in)$/i);
    return match?.[1] || 'unrecognized';
  } catch {
    return 'unconfigured';
  }
}

export function saveSupabaseCredentials(url: string, anonKey: string) {
  const cleanUrl = normalizeSupabaseUrl(url);
  if (typeof window !== 'undefined') {
    localStorage.setItem(SUPABASE_URL_KEY, cleanUrl);
    localStorage.setItem(SUPABASE_KEY_KEY, anonKey.trim());
  }
  cachedClient = null;
  currentUrl = '';
  currentKey = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey } = getSupabaseCredentials();
  if (!url || !anonKey) {
    return null;
  }

  if (cachedClient && currentUrl === url && currentKey === anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
    currentUrl = url;
    currentKey = anonKey;
    return cachedClient;
  } catch (err) {
    console.error('Failed to create Supabase client:', err);
    return null;
  }
}

// Local store helpers with persistence
export function getLocalDataCo(): DataCoRecord[] {
  if (typeof window === 'undefined') return initialDataCoRecords;
  const raw = localStorage.getItem(LOCAL_DATACO_KEY);
  if (!raw) {
    localStorage.setItem(LOCAL_DATACO_KEY, JSON.stringify(initialDataCoRecords));
    return initialDataCoRecords;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return initialDataCoRecords;
  }
}

export function setLocalDataCo(records: DataCoRecord[]) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_DATACO_KEY, JSON.stringify(records));
  }
}

export function getLocalOrders(): OrderLogisticsRecord[] {
  if (typeof window === 'undefined') return initialOrdersRecords;
  const raw = localStorage.getItem(LOCAL_ORDERS_KEY);
  if (!raw) {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(initialOrdersRecords));
    return initialOrdersRecords;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return initialOrdersRecords;
  }
}

export function setLocalOrders(orders: OrderLogisticsRecord[]) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders));
  }
}

export function getLocalMonitors(): MonitorLogisticsRecord[] {
  if (typeof window === 'undefined') return initialMonitorsRecords;
  const raw = localStorage.getItem(LOCAL_MONITORS_KEY);
  if (!raw) {
    localStorage.setItem(LOCAL_MONITORS_KEY, JSON.stringify(initialMonitorsRecords));
    return initialMonitorsRecords;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return initialMonitorsRecords;
  }
}

export function setLocalMonitors(records: MonitorLogisticsRecord[]) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(LOCAL_MONITORS_KEY, JSON.stringify(records));
  }
}

export function getLocalTrain(): TrainLogisticsRecord[] {
  if (typeof window === 'undefined') return initialTrainRecords;
  const raw = localStorage.getItem(LOCAL_TRAIN_KEY);
  if (!raw) {
    localStorage.setItem(LOCAL_TRAIN_KEY, JSON.stringify(initialTrainRecords));
    return initialTrainRecords;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return initialTrainRecords;
  }
}

// Data access operations (dynamically connects to Supabase when configured, or local authentic dataset store)
export async function fetchAllDataCo(): Promise<DataCoRecord[]> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('dataco_supply_chain')
        .select('*')
        .limit(1000);
      if (!error && data && data.length > 0) {
        return data as DataCoRecord[];
      }
    } catch (e) {
      console.warn('Supabase fetch for dataco_supply_chain failed, falling back to verified dataset records:', e);
    }
  }
  return getLocalDataCo();
}

export async function fetchAllOrders(): Promise<OrderLogisticsRecord[]> {
  try {
    const authHeader = await getClientAuthHeader();
    const res = await fetch('/api/logistics/orders', {
      headers: authHeader ? { Authorization: authHeader } : {}
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data) && json.data.length > 0) {
        setLocalOrders(json.data as OrderLogisticsRecord[]);
        return json.data as OrderLogisticsRecord[];
      }
    }
  } catch {
    // Continue to direct Supabase client fallback
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('orders_logistics')
        .select('*')
        .order('createdAt', { ascending: false });
      if (!error && data && data.length > 0) {
        setLocalOrders(data as OrderLogisticsRecord[]);
        return data as OrderLogisticsRecord[];
      }
    } catch (e) {
      console.warn('Supabase fetch for orders_logistics failed, using verified dataset store:', e);
    }
  }
  return getLocalOrders();
}

export async function fetchAllMonitors(): Promise<MonitorLogisticsRecord[]> {
  try {
    const authHeader = await getClientAuthHeader();
    const res = await fetch('/api/logistics/monitors', {
      headers: authHeader ? { Authorization: authHeader } : {}
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        try {
          // Only attempt to cache in localStorage if payload is reasonable (e.g., < 1MB or < 500 records)
          // LocalStorage has a strict 5-10MB limit; 532 records with large location JSONs can exceed this.
          if (json.data.length > 0 && json.data.length < 500) {
            setLocalMonitors(json.data as MonitorLogisticsRecord[]);
          }
        } catch (e) {
          console.warn('LocalStorage save failed for monitors_logistics (likely quota exceeded):', e);
        }
        
        const arr = [...json.data] as MonitorLogisticsRecord[] & { isLive?: boolean };
        arr.isLive = Boolean(json.isLive);
        return arr;
      }
    }
  } catch (err) {
    console.error('Fetch error in fetchAllMonitors:', err);
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('monitors_logistics')
        .select('*');
      if (!error && data && data.length > 0) {
        setLocalMonitors(data as MonitorLogisticsRecord[]);
        const arr = [...data] as MonitorLogisticsRecord[] & { isLive?: boolean };
        arr.isLive = true;
        return arr;
      }
    } catch (e) {
      console.warn('Supabase fetch for monitors_logistics failed, using verified dataset store:', e);
    }
  }
  const local = [...getLocalMonitors()] as MonitorLogisticsRecord[] & { isLive?: boolean };
  local.isLive = false;
  return local;
}

export async function fetchAllMonitorsWithMeta(): Promise<{ data: MonitorLogisticsRecord[]; isLive: boolean }> {
  const records = await fetchAllMonitors();
  return {
    data: records,
    isLive: Boolean((records as any).isLive)
  };
}

export async function fetchAllTrain(): Promise<TrainLogisticsRecord[]> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('train_logistics')
        .select('*')
        .limit(1000);
      if (!error && data && data.length > 0) {
        return data as TrainLogisticsRecord[];
      }
    } catch (e) {
      console.warn('Supabase fetch for train_logistics failed, using verified dataset store:', e);
    }
  }
  return getLocalTrain();
}

// Admin only CRUD: Orders
export async function createOrderRecord(order: OrderLogisticsRecord, userRole: UserRole): Promise<{ success: boolean; error?: string }> {
  if (userRole !== 'admin') {
    return { success: false, error: 'Unauthorized: Only Admin users can create order records.' };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { error } = await client.from('orders_logistics').insert([order]);
      if (error) {
        console.error('Supabase insert failed:', error.message);
        return {
          success: false,
          error: error.code === '23505'
            ? `Duplicate Order ID: A shipment with ID "${order.OrderID}" already exists.`
            : `Database Error (${error.code || 'RLS'}): ${error.message}`
        };
      }
    } catch (err: any) {
      console.error('Supabase insert error:', err);
      return {
        success: false,
        error: `Database connection error: ${err.message || 'Operation failed.'}`
      };
    }
  }

  // Update local store only if remote operation succeeded or if in offline/demo mode
  const current = getLocalOrders();
  if (current.some(item => item.OrderID.trim().toLowerCase() === order.OrderID.trim().toLowerCase())) {
    return { success: false, error: `Duplicate Order ID: A shipment with ID "${order.OrderID}" already exists in the registry.` };
  }
  setLocalOrders([order, ...current]);
  return { success: true };
}

export async function updateOrderRecord(order: OrderLogisticsRecord, userRole: UserRole): Promise<{ success: boolean; error?: string }> {
  if (userRole !== 'admin') {
    return { success: false, error: 'Unauthorized: Only Admin users can update order records.' };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { error } = await client
        .from('orders_logistics')
        .update(order)
        .eq('OrderID', order.OrderID);
      if (error) {
        console.error('Supabase update failed:', error.message);
        return {
          success: false,
          error: `Database Error (${error.code || 'RLS'}): ${error.message}`
        };
      }
    } catch (err: any) {
      console.error('Supabase update error:', err);
      return {
        success: false,
        error: `Database connection error: ${err.message || 'Operation failed.'}`
      };
    }
  }

  const current = getLocalOrders();
  const updated = current.map(item => item.OrderID === order.OrderID ? order : item);
  setLocalOrders(updated);
  return { success: true };
}

export async function deleteOrderRecord(orderId: string, userRole: UserRole): Promise<{ success: boolean; error?: string }> {
  if (userRole !== 'admin') {
    return { success: false, error: 'Unauthorized: Only Admin users can delete order records.' };
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const { error } = await client
        .from('orders_logistics')
        .delete()
        .eq('OrderID', orderId);
      if (error) {
        console.error('Supabase delete failed:', error.message);
        return {
          success: false,
          error: `Database Error (${error.code || 'RLS'}): ${error.message}`
        };
      }
    } catch (err: any) {
      console.error('Supabase delete error:', err);
      return {
        success: false,
        error: `Database connection error: ${err.message || 'Operation failed.'}`
      };
    }
  }

  const current = getLocalOrders();
  const filtered = current.filter(item => item.OrderID !== orderId);
  setLocalOrders(filtered);

  // Also remove corresponding monitor records
  const monitors = getLocalMonitors();
  setLocalMonitors(monitors.filter(m => m.orderId !== orderId));

  return { success: true };
}

// Admin only CRUD: DataCo
export async function createDataCoRecord(record: DataCoRecord, userRole: UserRole): Promise<{ success: boolean; error?: string }> {
  if (userRole !== 'admin') {
    return { success: false, error: 'Unauthorized: Only Admin users can create DataCo records.' };
  }
  const current = getLocalDataCo();
  setLocalDataCo([record, ...current]);
  return { success: true };
}

export async function deleteDataCoRecord(orderId: number, userRole: UserRole): Promise<{ success: boolean; error?: string }> {
  if (userRole !== 'admin') {
    return { success: false, error: 'Unauthorized: Only Admin users can delete DataCo records.' };
  }
  const current = getLocalDataCo();
  setLocalDataCo(current.filter(r => r['Order Id'] !== orderId));
  return { success: true };
}

// Supabase Connection test
export async function testSupabaseConnection(url: string, key: string): Promise<{ success: boolean; message: string; tablesFound?: string[] }> {
  if (!url || !key) {
    return { success: false, message: 'Supabase URL and Anon Key are required.' };
  }

  try {
    const cleanUrl = normalizeSupabaseUrl(url);
    const testClient = createClient(cleanUrl, key.trim());
    // Attempt ping or query
    const { data: datacoTest, error: datacoError } = await testClient.from('dataco_supply_chain').select('count').limit(1);
    const { data: ordersTest, error: ordersError } = await testClient.from('orders_logistics').select('count').limit(1);

    const tablesFound: string[] = [];
    if (!datacoError) tablesFound.push('dataco_supply_chain');
    if (!ordersError) tablesFound.push('orders_logistics');

    if (tablesFound.length > 0) {
      return {
        success: true,
        message: `Connected successfully! Detected active tables: ${tablesFound.join(', ')}.`,
        tablesFound
      };
    }

    // Even if tables don't exist yet, check auth API
    const { data: authData, error: authError } = await testClient.auth.getSession();
    if (!authError) {
      return {
        success: true,
        message: 'Connected to Supabase project! Ready to apply SQL schema & seed tables.',
        tablesFound: []
      };
    }

    return {
      success: false,
      message: `Failed to connect: ${authError?.message || 'Check project URL and anon public key.'}`
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Connection error: ${err.message || 'Unknown network error'}`
    };
  }
}

export interface ClientAuthDiagnostic {
  projectRef: string;
  clientConfigured: boolean;
  sessionExists: boolean;
  userId: string | null;
  tokenExpiresAt: string | null;
  refreshAttempted: boolean;
  refreshSucceeded: boolean | null;
  refreshErrorCode?: string | null;
  refreshErrorStatus?: number | null;
  sessionErrorCode?: string | null;
  sessionErrorStatus?: number | null;
}

// Helper: Extract valid Bearer authorization header strictly from active Supabase Auth session.
// Optional diagnostics deliberately contain no token or credential values.
export async function getClientAuthHeader(
  onDiagnostic?: (diagnostic: ClientAuthDiagnostic) => void,
  forceRefresh = false
): Promise<string> {
  const client = getSupabaseClient();
  if (!client) {
    onDiagnostic?.({
      projectRef: getSupabaseProjectRef(),
      clientConfigured: false,
      sessionExists: false,
      userId: null,
      tokenExpiresAt: null,
      refreshAttempted: false,
      refreshSucceeded: null
    });
    return '';
  }

  let refreshAttempted = false;
  let currentSession: Awaited<ReturnType<typeof client.auth.getSession>>['data']['session'] = null;
  try {
    const { data: { session }, error } = await client.auth.getSession();
    currentSession = session;
    if (error || !session?.access_token) {
      const safeError = error as (typeof error & { status?: number; code?: string }) | null;
      onDiagnostic?.({
        projectRef: getSupabaseProjectRef(),
        clientConfigured: true,
        sessionExists: false,
        userId: null,
        tokenExpiresAt: null,
        refreshAttempted: false,
        refreshSucceeded: null,
        sessionErrorCode: safeError?.code || null,
        sessionErrorStatus: safeError?.status || null
      });
      return '';
    }

    if (session?.access_token) {
      const expiresAtMs = (session.expires_at ?? 0) * 1000;
      if (forceRefresh || (expiresAtMs > 0 && expiresAtMs <= Date.now() + 30_000)) {
        refreshAttempted = true;
        const { data: refreshed, error: refreshError } = await client.auth.refreshSession();
        if (refreshed?.session?.access_token) {
          onDiagnostic?.({
            projectRef: getSupabaseProjectRef(),
            clientConfigured: true,
            sessionExists: true,
            userId: refreshed.session.user?.id || session.user?.id || null,
            tokenExpiresAt: refreshed.session.expires_at
              ? new Date(refreshed.session.expires_at * 1000).toISOString()
              : null,
            refreshAttempted: true,
            refreshSucceeded: true,
            refreshErrorCode: null,
            refreshErrorStatus: null
          });
          return `Bearer ${refreshed.session.access_token}`;
        }
        const safeError = refreshError as (typeof refreshError & { status?: number; code?: string }) | null;
        onDiagnostic?.({
          projectRef: getSupabaseProjectRef(),
          clientConfigured: true,
          sessionExists: true,
          userId: session.user?.id || null,
          tokenExpiresAt: session.expires_at
            ? new Date(session.expires_at * 1000).toISOString()
            : null,
          refreshAttempted: true,
          refreshSucceeded: false,
          refreshErrorCode: safeError?.code || null,
          refreshErrorStatus: safeError?.status || null
        });
        // Never send an access token that is expired or about to expire when refresh fails.
        return '';
      }
      onDiagnostic?.({
        projectRef: getSupabaseProjectRef(),
        clientConfigured: true,
        sessionExists: true,
        userId: session.user?.id || null,
        tokenExpiresAt: session.expires_at
          ? new Date(session.expires_at * 1000).toISOString()
          : null,
        refreshAttempted: false,
        refreshSucceeded: null
      });
      return `Bearer ${session.access_token}`;
    }
  } catch (error: any) {
    const safeError = error as { status?: number; code?: string } | null;
    onDiagnostic?.({
      projectRef: getSupabaseProjectRef(),
      clientConfigured: true,
      sessionExists: Boolean(currentSession?.access_token),
      userId: currentSession?.user?.id || null,
      tokenExpiresAt: currentSession?.expires_at
        ? new Date(currentSession.expires_at * 1000).toISOString()
        : null,
      refreshAttempted,
      refreshSucceeded: refreshAttempted ? false : null,
      refreshErrorCode: refreshAttempted ? safeError?.code || null : undefined,
      refreshErrorStatus: refreshAttempted ? safeError?.status || null : undefined,
      sessionErrorCode: safeError?.code || null,
      sessionErrorStatus: safeError?.status || null
    });
  }

  return '';
}

// Fetch complete, dynamically calculated Operations Dashboard metrics from Supabase
export async function fetchOperationsDashboardData(
  statusFilter?: string
): Promise<OperationsDashboardData> {
  // Resolve the active session immediately before the request so initial load and
  // retries cannot reuse a token captured before a session refresh.
  const authHeader = await getClientAuthHeader();
  if (!authHeader) {
    throw new Error('Authentication required. Please sign in again to load operations metrics.');
  }

  const queryParam = statusFilter && statusFilter !== 'all' ? `?status=${encodeURIComponent(statusFilter)}` : '';
  const resp = await fetch(`/api/operations/dashboard-data${queryParam}`, {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    throw new Error(`Failed to load operations metrics from server (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || 'Server returned unsuccessful operations response');
  }

  return data as OperationsDashboardData;
}

export interface DatasetTableCounts {
  dataco: number;
  orders: number;
  monitors: number;
  train: number;
}

// Dynamically query actual Supabase table counts using COUNT(*)
export async function fetchDatasetTableCounts(): Promise<DatasetTableCounts> {
  const authHeader = await getClientAuthHeader();

  // 1. Query server admin endpoint (uses adminClient to execute COUNT(*) queries on all 4 tables)
  try {
    const resp = await fetch('/api/admin/table-counts', {
      headers: authHeader ? { Authorization: authHeader } : {}
    });
    if (resp.ok) {
      const json = await resp.json();
      if (json.success && json.counts) {
        return json.counts;
      }
    }
  } catch (e) {
    console.warn('API table-counts fetch failed, falling back to direct Supabase client:', e);
  }

  // 2. Direct Supabase client query fallback using count: 'exact', head: true (COUNT(*))
  const client = getSupabaseClient();
  if (client) {
    try {
      const [dc, ord, mon, trn] = await Promise.all([
        client.from('dataco_supply_chain').select('*', { count: 'exact', head: true }),
        client.from('orders_logistics').select('*', { count: 'exact', head: true }),
        client.from('monitors_logistics').select('*', { count: 'exact', head: true }),
        client.from('train_logistics').select('*', { count: 'exact', head: true })
      ]);

      if (dc.count !== null || ord.count !== null || mon.count !== null || trn.count !== null) {
        return {
          dataco: dc.count ?? 0,
          orders: ord.count ?? 0,
          monitors: mon.count ?? 0,
          train: trn.count ?? 0
        };
      }
    } catch (e) {
      console.warn('Direct Supabase count query error:', e);
    }
  }

  return {
    dataco: 0,
    orders: 0,
    monitors: 0,
    train: 0
  };
}

// Fetch complete, dynamically calculated Analytics & Supply Chain Intelligence metrics from Supabase
export async function fetchAnalyticsDashboardData(category?: string, market?: string): Promise<AnalyticsDashboardData> {
  const authHeader = await getClientAuthHeader();

  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  if (market && market !== 'all') params.set('market', market);
  const queryString = params.toString() ? `?${params.toString()}` : '';

  const resp = await fetch(`/api/analytics/dashboard-data${queryString}`, {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    throw new Error(`Failed to load analytics metrics from server (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || 'Server returned unsuccessful analytics response');
  }

  return data as AnalyticsDashboardData;
}

// Fetch Admin Dashboard dynamic metrics, KPIs, and chart aggregations from public.dataco_supply_chain (180,519 records)
export async function fetchAdminDashboardData(
  filters?: {
    shippingMode?: string;
    orderRegion?: string;
    orderCountry?: string;
    deliveryStatus?: string;
    year?: string;
  },
  search?: string
): Promise<AdminDashboardData> {
  const authHeader = await getClientAuthHeader();

  const params = new URLSearchParams();
  if (filters?.shippingMode && filters.shippingMode !== 'all') params.set('shippingMode', filters.shippingMode);
  if (filters?.orderRegion && filters.orderRegion !== 'all') params.set('orderRegion', filters.orderRegion);
  if (filters?.orderCountry && filters.orderCountry !== 'all') params.set('orderCountry', filters.orderCountry);
  if (filters?.deliveryStatus && filters.deliveryStatus !== 'all') params.set('deliveryStatus', filters.deliveryStatus);
  if (filters?.year && filters.year !== 'all') params.set('year', filters.year);
  if (search && search.trim()) params.set('search', search.trim());
  const queryString = params.toString() ? `?${params.toString()}` : '';

  const resp = await fetch(`/api/admin/dashboard-data${queryString}`, {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    throw new Error(`Failed to load admin metrics from server (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || 'Server returned unsuccessful admin dashboard response');
  }

  return data as AdminDashboardData;
}

// Fetch Delivery Prediction ML model status, metadata, and verified Supabase metrics (public.train_logistics - 10,999 records)
export async function fetchPredictionModelInfo(): Promise<{
  verifiedRowCount: number;
  isLiveSupabaseConnected: boolean;
  modelInfo: PredictionModelInfo;
}> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/prediction/model-info', {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    throw new Error(`Failed to load prediction model info from server (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || 'Server returned unsuccessful prediction model info response');
  }

  return data;
}

// Execute real-time delivery prediction inference against server-side ML model
export async function predictDeliveryStatus(
  input: DeliveryPredictionRequest
): Promise<DeliveryPredictionResponse> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/prediction/predict', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {})
    },
    body: JSON.stringify(input)
  });

  if (!resp.ok) {
    const errorJson = await resp.json().catch(() => ({}));
    throw new Error(errorJson.error || `Prediction inference failed with status ${resp.status}`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || 'Prediction model failed to return inference result');
  }

  return data as DeliveryPredictionResponse;
}

// Fetch approved logistics knowledge base catalog & metadata
export async function fetchKnowledgeBaseCatalog(): Promise<KnowledgeBaseCatalogResponse> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/ai/knowledge-base', {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    throw new Error(`Failed to load knowledge base catalog (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || 'Failed to retrieve knowledge base catalog');
  }

  return data as KnowledgeBaseCatalogResponse;
}

// Execute RAG query against approved logistics knowledge base & verified database metrics
export async function queryLogisticsRAG(
  query: string,
  categoryFilter?: string,
  operationsAssistant = false
): Promise<RAGQueryResponse> {
  const authHeader = await getClientAuthHeader();
  if (!authHeader) {
    throw new Error('Authentication required. Please sign in again to submit a RAG query.');
  }

  const endpoint = operationsAssistant
    ? '/api/operations/ai/rag-query'
    : '/api/ai/rag-query';
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {})
    },
    body: JSON.stringify({ query, categoryFilter })
  });

  if (!resp.ok) {
    const errorJson = await resp.json().catch(() => ({}));
    throw new Error(errorJson.error || `RAG query failed with status ${resp.status}`);
  }

  const data = await resp.json();
  return data as RAGQueryResponse;
}

// Admin-only: Retrieve current knowledge base chunk embedding backfill status
export async function fetchKnowledgeBaseEmbeddingStatus(): Promise<EmbeddingBackfillStatusResponse> {
  const authHeader = await getClientAuthHeader();
  if (!authHeader) {
    throw new Error('Verified Supabase Auth session is required. Please sign out and sign in with your Admin account.');
  }

  const resp = await fetch('/api/admin/knowledge-base/embeddings/status', {
    headers: { Authorization: authHeader }
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.success) {
    throw new Error(
      data?.error || `Failed to load embedding backfill status (${resp.status})`
    );
  }

  return data as EmbeddingBackfillStatusResponse;
}

// Admin-only: Trigger incremental embedding backfill for chunks with embedding IS NULL
export async function startKnowledgeBaseEmbeddingBackfill(options?: {
  batchSize?: number;
  interBatchDelayMs?: number;
}): Promise<EmbeddingBackfillStartResponse & { statusCode: number }> {
  const authHeader = await getClientAuthHeader();
  if (!authHeader) {
    throw new Error('Verified Supabase Auth session is required. Please sign out and sign in with your Admin account.');
  }

  const resp = await fetch('/api/admin/knowledge-base/embeddings/backfill', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader
    },
    body: JSON.stringify(options || {})
  });

  const data = (await resp.json().catch(() => ({}))) as EmbeddingBackfillStartResponse;

  // 409 indicates a backfill run is already active and returns current progress
  if (resp.status === 409) {
    return {
      ...data,
      statusCode: resp.status
    };
  }

  if (!resp.ok || !data?.success) {
    throw new Error(
      data?.error || `Failed to start embedding backfill (${resp.status})`
    );
  }

  return {
    ...data,
    statusCode: resp.status
  };
}

// Upload & Process Waybill / Shipping Manifest via server OCR & Database Cross-Validation
export async function uploadAndProcessWaybill(payload: {
  fileName: string;
  fileType: string;
  fileSizeBytes: number;
  base64Data?: string;
  textContent?: string;
}): Promise<ProcessWaybillResponse> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/documents/process-waybill', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {})
    },
    body: JSON.stringify(payload)
  });

  if (!resp.ok) {
    const errorJson = await resp.json().catch(() => ({}));
    throw new Error(errorJson.error || `Waybill processing failed with status ${resp.status}`);
  }

  const data = await resp.json();
  return data as ProcessWaybillResponse;
}

// Fetch Customer Notification candidates and summary
export async function fetchNotificationCandidates(): Promise<NotificationCandidateResponse> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/notifications/candidates', {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    throw new Error(`Failed to load notification candidates (${resp.status})`);
  }

  const data = await resp.json();
  if (!data.success) {
    throw new Error(data.error || 'Server returned unsuccessful notifications response');
  }

  return data as NotificationCandidateResponse;
}

// Fetch Notification History (simulated or sent records)
export async function fetchNotificationHistory(): Promise<NotificationHistoryResponse> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/notifications/history', {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    throw new Error(`Failed to load notification history (${resp.status})`);
  }

  const data = await resp.json();
  return data as NotificationHistoryResponse;
}

// Approve Notification (Human review step in workflow: Draft / Pending Review -> Approved)
export async function approveNotificationRecord(
  notificationId: string
): Promise<{ success: boolean; notification?: CustomerNotification; error?: string }> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/notifications/approve', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {})
    },
    body: JSON.stringify({ notificationId })
  });

  const data = await resp.json();
  return data;
}

// Safely simulate sending customer notification
export async function simulateSendNotificationRecord(
  notificationId: string
): Promise<{ success: boolean; notification?: CustomerNotification; isSimulated?: boolean; providerNotice?: string; error?: string }> {
  const authHeader = await getClientAuthHeader();

  const resp = await fetch('/api/notifications/simulate-send', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(authHeader ? { Authorization: authHeader } : {})
    },
    body: JSON.stringify({ notificationId })
  });

  const data = await resp.json();
  return data;
}

// Submit new Access Request from Login / Registration modal (Public)
export async function submitAccessRequest(payload: {
  full_name: string;
  corporate_email: string;
  requested_role: string;
  access_notes?: string;
}): Promise<{ success: boolean; message: string; request?: AccessRequest; error?: string }> {
  try {
    const resp = await fetch('/api/auth/access-request', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await resp.json();
    if (!resp.ok || !data.success) {
      return {
        success: false,
        message: data.error || 'Failed to submit access request.',
        error: data.error
      };
    }

    return {
      success: true,
      message: data.message || 'Access request submitted successfully. An administrator will review your request.',
      request: data.request
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Network error while submitting access request.',
      error: err.message
    };
  }
}

// Fetch all Access Requests with Summary (Admin only)
export async function fetchAccessRequests(): Promise<{
  success: boolean;
  requests: AccessRequest[];
  summary: AccessRequestsSummary;
  error?: string;
}> {
  try {
    const authHeader = await getClientAuthHeader();
    const resp = await fetch('/api/admin/access-requests', {
      headers: authHeader ? { Authorization: authHeader } : {}
    });

    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      return {
        success: false,
        requests: [],
        summary: { pending: 0, approved: 0, rejected: 0, total: 0 },
        error: errData.error || `HTTP error ${resp.status}`
      };
    }

    const data = await resp.json();
    return {
      success: true,
      requests: data.requests || [],
      summary: data.summary || { pending: 0, approved: 0, rejected: 0, total: 0 }
    };
  } catch (err: any) {
    return {
      success: false,
      requests: [],
      summary: { pending: 0, approved: 0, rejected: 0, total: 0 },
      error: err.message
    };
  }
}

// Fetch Pending Access Requests Count (Admin only)
export async function fetchPendingAccessRequestsCount(): Promise<number> {
  try {
    const authHeader = await getClientAuthHeader();
    if (!authHeader) return 0;
    const resp = await fetch('/api/admin/access-requests/pending-count', {
      headers: { Authorization: authHeader }
    });
    if (!resp.ok) return 0;
    const data = await resp.json();
    return typeof data.pendingCount === 'number' ? data.pendingCount : 0;
  } catch {
    return 0;
  }
}

// Approve Access Request (Admin only)
export async function approveAccessRequest(
  id: string,
  adminNotes?: string
): Promise<{
  success: boolean;
  message: string;
  request?: AccessRequest;
  provisioning_status?: string;
  temporary_password?: string;
  error?: string;
}> {
  try {
    const authHeader = await getClientAuthHeader();
    const resp = await fetch(`/api/admin/access-requests/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader ? { Authorization: authHeader } : {})
      },
      body: JSON.stringify({ admin_notes: adminNotes })
    });

    const data = await resp.json();
    if (!resp.ok || !data.success) {
      return {
        success: false,
        message: data.error || 'Failed to approve access request.',
        error: data.error
      };
    }

    return {
      success: true,
      message: data.message || 'Access request approved.',
      request: data.request,
      provisioning_status: data.provisioning_status,
      temporary_password: data.temporary_password
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Network error while approving request.',
      error: err.message
    };
  }
}

// Reject Access Request (Admin only)
export async function rejectAccessRequest(
  id: string,
  adminNotes?: string
): Promise<{
  success: boolean;
  message: string;
  request?: AccessRequest;
  error?: string;
}> {
  try {
    const authHeader = await getClientAuthHeader();
    const resp = await fetch(`/api/admin/access-requests/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader ? { Authorization: authHeader } : {})
      },
      body: JSON.stringify({ admin_notes: adminNotes })
    });

    const data = await resp.json();
    if (!resp.ok || !data.success) {
      return {
        success: false,
        message: data.error || 'Failed to reject access request.',
        error: data.error
      };
    }

    return {
      success: true,
      message: data.message || 'Access request rejected.',
      request: data.request
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Network error while rejecting request.',
      error: err.message
    };
  }
}

// Fetch comprehensive Reports data dynamically calculated from verified Supabase tables
export async function fetchReportsData(filters?: {
  shippingMode?: string;
  deliveryStatus?: string;
  destination?: string;
  year?: string;
}): Promise<ReportsData> {
  const authHeader = await getClientAuthHeader();
  const query = new URLSearchParams();
  if (filters?.shippingMode && filters.shippingMode !== 'all') query.set('shippingMode', filters.shippingMode);
  if (filters?.deliveryStatus && filters.deliveryStatus !== 'all') query.set('deliveryStatus', filters.deliveryStatus);
  if (filters?.destination && filters.destination !== 'all') query.set('destination', filters.destination);
  if (filters?.year && filters.year !== 'all') query.set('year', filters.year);

  const url = `/api/reports/data${query.toString() ? `?${query.toString()}` : ''}`;
  const resp = await fetch(url, {
    headers: authHeader ? { Authorization: authHeader } : {}
  });

  if (!resp.ok) {
    const errorJson = await resp.json().catch(() => ({}));
    throw new Error(errorJson.error || `Failed to fetch reports data (${resp.status})`);
  }

  const json = await resp.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Server did not return reports payload');
  }

  return json.data as ReportsData;
}

// Seed tables to Supabase directly if connected
export async function seedTablesToSupabase(): Promise<{ success: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, message: 'No Supabase connection configured. Set URL and anon key first.' };
  }

  try {
    // 1. Seed orders_logistics
    const orders = getLocalOrders();
    const { error: ordErr } = await client.from('orders_logistics').upsert(orders, { onConflict: 'OrderID' });
    if (ordErr) throw ordErr;

    // 2. Seed monitors_logistics
    const monitors = getLocalMonitors();
    const { error: monErr } = await client.from('monitors_logistics').upsert(monitors, { onConflict: '_id' });
    if (monErr) throw monErr;

    // 3. Seed dataco
    const dataco = getLocalDataCo();
    const { error: dataCoErr } = await client.from('dataco_supply_chain').upsert(dataco, { onConflict: 'Order Item Id' });
    if (dataCoErr) throw dataCoErr;

    // 4. Seed train
    const train = getLocalTrain();
    const { error: trainErr } = await client.from('train_logistics').upsert(train, { onConflict: 'ID' });
    if (trainErr) throw trainErr;

    return { success: true, message: 'Successfully seeded dataset tables to Supabase!' };
  } catch (err: any) {
    return { success: false, message: `Seeding error: ${err.message || 'Check database schema and table constraints.'}` };
  }
}

// Complete DDL Schema and Row Level Security SQL generator for Supabase
export const SUPABASE_SQL_SCHEMA = `-- ============================================================
-- LogiControl – Corrected Supabase DDL Migration & Row Level Security (RLS)
-- Four Datasets + Profiles with Strict Relationship Architecture:
-- 1. dataco_supply_chain (48 Columns, Primary Key: "Order Item Id")
-- 2. orders_logistics (Primary Key: "_id", Unique Key: "OrderID")
-- 3. monitors_logistics (Confirmed FK: "orderId" -> orders_logistics."OrderID")
-- 4. train_logistics (Standalone ML Baseline, Primary Key: "ID")
--
-- Confirmed Relational Join:
--    orders_logistics.OrderID (1-to-many) -> monitors_logistics.orderId
-- No invented relationships.
-- ============================================================

-- EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. PROFILES & USER ROLES (Auth & RBAC)
-- Four Roles: admin, operations, dispatcher, customer_support
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  role TEXT NOT NULL DEFAULT 'customer_support' CHECK (role IN ('admin', 'operations', 'dispatcher', 'customer_support')),
  status TEXT CHECK (status IS NULL OR status IN ('Active', 'Inactive')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status TEXT;
ALTER TABLE public.profiles ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.profiles ALTER COLUMN status DROP NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND conname = 'profiles_status_allowed_values'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_status_allowed_values
      CHECK (status IS NULL OR status IN ('Active', 'Inactive')) NOT VALID;
  END IF;
END;
$$;

ALTER TABLE public.profiles VALIDATE CONSTRAINT profiles_status_allowed_values;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Security Helper Function: Checks if authenticated user has one of allowed roles
CREATE OR REPLACE FUNCTION public.has_role(VARIADIC allowed_roles TEXT[])
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
      AND profiles.role = ANY(allowed_roles)
  );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Profiles Policies:
-- 1. Users can view their own profile; Admins can view all profiles
CREATE POLICY "profiles_select_policy"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.has_role('admin'));

-- 2. Users may update ONLY their own full_name (id, email, role, status, and created_at cannot be modified by non-admins)
CREATE POLICY "profiles_update_own_policy"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND id = (SELECT p.id FROM public.profiles p WHERE p.id = auth.uid())
    AND email = (SELECT p.email FROM public.profiles p WHERE p.id = auth.uid())
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND status = (SELECT p.status FROM public.profiles p WHERE p.id = auth.uid())
    AND created_at = (SELECT p.created_at FROM public.profiles p WHERE p.id = auth.uid())
  );

-- 3. Admins can view and manage all profiles, including changing roles and statuses
CREATE POLICY "profiles_admin_manage_policy"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- Trigger: Add new auth.users to public.profiles with an unverified (NULL) status.
-- Admin provisioning must explicitly assign Active or Inactive after verification.
-- User metadata ('role') is NEVER accepted to prevent self-elevation to admin, operations, or dispatcher
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'customer_support'
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = COALESCE(EXCLUDED.full_name, profiles.full_name);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Security Trigger: Prevent non-admins from changing id, email, role, status, or created_at (only full_name can be modified)
CREATE OR REPLACE FUNCTION public.enforce_profile_update_rules()
RETURNS TRIGGER AS $$
BEGIN
  -- If executing user is NOT an admin, strictly forbid altering id, email, role, status, or created_at
  IF NOT public.has_role('admin') THEN
    IF NEW.id <> OLD.id THEN
      RAISE EXCEPTION 'Security Violation: Users cannot change their ID.';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Security Violation: Users cannot change their email address.';
    END IF;
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Security Violation: Users cannot change their role. Only administrators can assign roles.';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Security Violation: Users cannot change account status. Only administrators can alter access status.';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Security Violation: Users cannot modify the created_at timestamp.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS protect_profile_update ON public.profiles;
CREATE TRIGGER protect_profile_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_update_rules();

-- ============================================================
-- 2. DATASET 1: dataco_supply_chain (~180,519 rows in full dataset)
-- ALL 48 Columns from DataCoSupplyChainDataset_CLEANED.csv
-- Primary Key: "Order Item Id" ("Order Id" is not unique due to multi-item orders)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.dataco_supply_chain (
  "Order Item Id" BIGINT PRIMARY KEY,
  "Type" TEXT,
  "Days for shipping (real)" INT,
  "Days for shipment (scheduled)" INT,
  "Benefit per order" NUMERIC(10,2),
  "Sales per customer" NUMERIC(10,2),
  "Delivery Status" TEXT,
  "Late_delivery_risk" SMALLINT,
  "Category Id" INT,
  "Category Name" TEXT,
  "Customer City" TEXT,
  "Customer Country" TEXT,
  "Customer Email" TEXT,
  "Customer Id" BIGINT,
  "Customer Segment" TEXT,
  "Customer State" TEXT,
  "Customer Street" TEXT,
  "Customer Zipcode" TEXT,
  "Department Id" INT,
  "Department Name" TEXT,
  "Latitude" NUMERIC(10,6),
  "Longitude" NUMERIC(10,6),
  "Market" TEXT,
  "Order City" TEXT,
  "Order Country" TEXT,
  "Order Customer Id" BIGINT,
  "order date (DateOrders)" TIMESTAMPTZ,
  "Order Id" BIGINT,
  "Order Item Cardprod Id" BIGINT,
  "Order Item Discount" NUMERIC(10,2),
  "Order Item Discount Rate" NUMERIC(6,4),
  "Order Item Product Price" NUMERIC(10,2),
  "Order Item Profit Ratio" NUMERIC(6,4),
  "Order Item Quantity" INT,
  "Sales" NUMERIC(10,2),
  "Order Item Total" NUMERIC(10,2),
  "Order Profit Per Order" NUMERIC(10,2),
  "Order Region" TEXT,
  "Order State" TEXT,
  "Order Status" TEXT,
  "Order Zipcode" TEXT,
  "Product Card Id" BIGINT,
  "Product Category Id" INT,
  "Product Name" TEXT,
  "Product Price" NUMERIC(10,2),
  "Product Status" INT,
  "shipping date (DateOrders)" TIMESTAMPTZ,
  "Shipping Mode" TEXT
);

-- Indexes for frequently searched fields (Order Id, Customer Id, Market, Delivery Status, Shipping Mode)
CREATE INDEX IF NOT EXISTS idx_dataco_order_id ON public.dataco_supply_chain ("Order Id");
CREATE INDEX IF NOT EXISTS idx_dataco_customer_id ON public.dataco_supply_chain ("Customer Id");
CREATE INDEX IF NOT EXISTS idx_dataco_delivery_status ON public.dataco_supply_chain ("Delivery Status");
CREATE INDEX IF NOT EXISTS idx_dataco_shipping_mode ON public.dataco_supply_chain ("Shipping Mode");
CREATE INDEX IF NOT EXISTS idx_dataco_order_region ON public.dataco_supply_chain ("Order Region");
CREATE INDEX IF NOT EXISTS idx_dataco_order_date ON public.dataco_supply_chain ("order date (DateOrders)");

ALTER TABLE public.dataco_supply_chain ENABLE ROW LEVEL SECURITY;

-- dataco_supply_chain RLS: Authenticated users with valid roles only; admin-only writes
CREATE POLICY "dataco_select_policy"
  ON public.dataco_supply_chain FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

CREATE POLICY "dataco_admin_all_policy"
  ON public.dataco_supply_chain FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- ============================================================
-- 3. DATASET 2: orders_logistics (~567 rows)
-- Primary Key: "_id", Unique Key: "OrderID"
-- ============================================================
CREATE TABLE IF NOT EXISTS public.orders_logistics (
  "_id" TEXT PRIMARY KEY,
  "OrderID" TEXT UNIQUE NOT NULL,
  "PickUpLocation" TEXT NOT NULL,
  "DropOffLocation" TEXT NOT NULL,
  "NumberofPackages" INT DEFAULT 1,
  "Weight_kg" NUMERIC(8,2) DEFAULT 0.0,
  "Priority" TEXT DEFAULT 'Medium',
  "DeliveryTimeWindow" TEXT,
  "Notes" TEXT,
  "company_name_sender" TEXT,
  "company_name_receiving" TEXT,
  "AllocatedBikeID" TEXT,
  "Contrassegno" NUMERIC(10,2) DEFAULT 0.0,
  "Delivered_at" TIMESTAMPTZ,
  "isDelivered" BOOLEAN DEFAULT false,
  "cost_operation_incoming" NUMERIC(10,2) DEFAULT 0.0,
  "roadName" TEXT,
  "DeliverToRecipientName" TEXT,
  "recipientName" TEXT,
  "ChosenDeliveryPath" TEXT,
  "signature" TEXT,
  "failureReason" TEXT,
  "rescheduledDate" TIMESTAMPTZ,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for frequently searched fields (OrderID, AllocatedBikeID, isDelivered, createdAt)
CREATE INDEX IF NOT EXISTS idx_orders_orderid ON public.orders_logistics ("OrderID");
CREATE INDEX IF NOT EXISTS idx_orders_allocated_bike ON public.orders_logistics ("AllocatedBikeID");
CREATE INDEX IF NOT EXISTS idx_orders_is_delivered ON public.orders_logistics ("isDelivered");
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders_logistics ("createdAt");

ALTER TABLE public.orders_logistics ENABLE ROW LEVEL SECURITY;

-- orders_logistics RLS: Authenticated roles can select; admin-only writes (INSERT, UPDATE, DELETE)
CREATE POLICY "orders_select_policy"
  ON public.orders_logistics FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

CREATE POLICY "orders_insert_policy"
  ON public.orders_logistics FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role('admin'));

CREATE POLICY "orders_update_policy"
  ON public.orders_logistics FOR UPDATE
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

CREATE POLICY "orders_delete_policy"
  ON public.orders_logistics FOR DELETE
  TO authenticated
  USING (public.has_role('admin'));

-- ============================================================
-- 4. DATASET 3: monitors_logistics (~507 rows)
-- Confirmed Relationship: orders_logistics.OrderID -> monitors_logistics.orderId (1-to-many)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.monitors_logistics (
  "_id" TEXT PRIMARY KEY,
  "orderId" TEXT REFERENCES public.orders_logistics("OrderID") ON DELETE CASCADE,
  "operator" TEXT NOT NULL,
  "locations" JSONB DEFAULT '[]'::jsonb,
  "createdAt" TIMESTAMPTZ DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for frequently searched fields (orderId, operator)
CREATE INDEX IF NOT EXISTS idx_monitors_orderid ON public.monitors_logistics ("orderId");
CREATE INDEX IF NOT EXISTS idx_monitors_operator ON public.monitors_logistics ("operator");

ALTER TABLE public.monitors_logistics ENABLE ROW LEVEL SECURITY;

-- monitors_logistics RLS: Authenticated roles can view; operational roles can insert/update; admin can delete
CREATE POLICY "monitors_select_policy"
  ON public.monitors_logistics FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

CREATE POLICY "monitors_insert_policy"
  ON public.monitors_logistics FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role('admin', 'dispatcher', 'operations'));

CREATE POLICY "monitors_update_policy"
  ON public.monitors_logistics FOR UPDATE
  TO authenticated
  USING (public.has_role('admin', 'dispatcher', 'operations'))
  WITH CHECK (public.has_role('admin', 'dispatcher', 'operations'));

CREATE POLICY "monitors_delete_policy"
  ON public.monitors_logistics FOR DELETE
  TO authenticated
  USING (public.has_role('admin'));

-- ============================================================
-- 5. DATASET 4: train_logistics (~10,999 rows, Independent ML Baseline)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.train_logistics (
  "ID" INT PRIMARY KEY,
  "Warehouse_block" TEXT,
  "Mode_of_Shipment" TEXT,
  "Customer_care_calls" INT,
  "Customer_rating" SMALLINT,
  "Cost_of_the_Product" NUMERIC(10,2),
  "Prior_purchases" INT,
  "Product_importance" TEXT,
  "Gender" TEXT,
  "Discount_offered" NUMERIC(6,2),
  "Weight_in_gms" INT,
  "Reached.on.Time_Y.N" SMALLINT
);

-- Indexes for frequently searched fields
CREATE INDEX IF NOT EXISTS idx_train_id ON public.train_logistics ("ID");
CREATE INDEX IF NOT EXISTS idx_train_warehouse_block ON public.train_logistics ("Warehouse_block");
CREATE INDEX IF NOT EXISTS idx_train_mode_of_shipment ON public.train_logistics ("Mode_of_Shipment");
CREATE INDEX IF NOT EXISTS idx_train_reached_on_time ON public.train_logistics ("Reached.on.Time_Y.N");

ALTER TABLE public.train_logistics ENABLE ROW LEVEL SECURITY;

-- train_logistics RLS: Authenticated admin and operations can view; admin-only modifications
CREATE POLICY "train_select_policy"
  ON public.train_logistics FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations'));

CREATE POLICY "train_admin_all_policy"
  ON public.train_logistics FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- ============================================================
-- 6. CUSTOMER NOTIFICATIONS & EXCEPTION ALERTS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.customer_notifications (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_contact TEXT,
  exception_type TEXT NOT NULL,
  risk_level TEXT NOT NULL DEFAULT 'Medium',
  status TEXT NOT NULL DEFAULT 'Pending Review' CHECK (status IN ('Draft', 'Pending Review', 'Approved', 'Simulated', 'Sent (Simulated)', 'Sent', 'Failed')),
  channel TEXT NOT NULL DEFAULT 'Email' CHECK (channel IN ('Email', 'SMS')),
  subject TEXT NOT NULL,
  message_body TEXT NOT NULL,
  sms_body TEXT,
  shipment_status TEXT NOT NULL,
  expected_delivery TEXT,
  carrier_or_mode TEXT,
  details TEXT,
  is_simulated BOOLEAN NOT NULL DEFAULT true,
  simulation_provider_info TEXT DEFAULT 'Simulated – provider not configured (LogiControl Internal Telemetry Gateway)',
  source_module TEXT NOT NULL,
  grounding_data JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  sent_at TIMESTAMPTZ,
  failure_reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_customer_notifications_order_id ON public.customer_notifications (order_id);
CREATE INDEX IF NOT EXISTS idx_customer_notifications_status ON public.customer_notifications (status);
CREATE INDEX IF NOT EXISTS idx_customer_notifications_exception_type ON public.customer_notifications (exception_type);
CREATE INDEX IF NOT EXISTS idx_customer_notifications_created_at ON public.customer_notifications (created_at DESC);

ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_select_policy" ON public.customer_notifications;
CREATE POLICY "notifications_select_policy"
  ON public.customer_notifications FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

DROP POLICY IF EXISTS "notifications_insert_policy" ON public.customer_notifications;
CREATE POLICY "notifications_insert_policy"
  ON public.customer_notifications FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role('admin', 'operations'));

DROP POLICY IF EXISTS "notifications_update_policy" ON public.customer_notifications;
CREATE POLICY "notifications_update_policy"
  ON public.customer_notifications FOR UPDATE
  TO authenticated
  USING (public.has_role('admin', 'operations'))
  WITH CHECK (public.has_role('admin', 'operations'));

DROP POLICY IF EXISTS "notifications_delete_policy" ON public.customer_notifications;
CREATE POLICY "notifications_delete_policy"
  ON public.customer_notifications FOR DELETE
  TO authenticated
  USING (public.has_role('admin'));

-- ============================================================
-- 7. ACCESS REQUESTS & WORKFLOW MANAGEMENT
-- ============================================================
CREATE TABLE IF NOT EXISTS public.access_requests (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  corporate_email TEXT NOT NULL,
  requested_role TEXT NOT NULL CHECK (requested_role IN ('admin', 'operations', 'dispatcher', 'customer_support', 'Admin', 'Operations', 'Dispatcher', 'Customer Support')),
  access_notes TEXT,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT,
  admin_notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_access_requests_email ON public.access_requests (corporate_email);
CREATE INDEX IF NOT EXISTS idx_access_requests_status ON public.access_requests (status);
CREATE INDEX IF NOT EXISTS idx_access_requests_created_at ON public.access_requests (created_at DESC);

ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;

-- Only Admins can select access requests
DROP POLICY IF EXISTS "access_requests_select_policy" ON public.access_requests;
CREATE POLICY "access_requests_select_policy"
  ON public.access_requests FOR SELECT
  TO authenticated
  USING (public.has_role('admin'));

-- Anyone (including public / pending users submitting request) can insert an access request
DROP POLICY IF EXISTS "access_requests_insert_policy" ON public.access_requests;
CREATE POLICY "access_requests_insert_policy"
  ON public.access_requests FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Only Admins can update access requests (approve / reject)
DROP POLICY IF EXISTS "access_requests_update_policy" ON public.access_requests;
CREATE POLICY "access_requests_update_policy"
  ON public.access_requests FOR UPDATE
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- Only Admins can delete access requests
DROP POLICY IF EXISTS "access_requests_delete_policy" ON public.access_requests;
CREATE POLICY "access_requests_delete_policy"
  ON public.access_requests FOR DELETE
  TO authenticated
  USING (public.has_role('admin'));

-- ============================================================
-- 8. KNOWLEDGE BASE & VECTOR EMBEDDINGS (RAG PHASE 1)
-- ============================================================
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS public.knowledge_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  effective_date DATE,
  summary TEXT,
  version TEXT DEFAULT '1.0.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_knowledge_documents_category ON public.knowledge_documents (category);
CREATE INDEX IF NOT EXISTS idx_knowledge_documents_effective_date ON public.knowledge_documents (effective_date);

CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  section_heading TEXT NOT NULL,
  chunk_index INT NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  token_count INT NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(768) DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc_id ON public.knowledge_chunks (document_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc_chunk ON public.knowledge_chunks (document_id, chunk_index);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_fts ON public.knowledge_chunks USING GIN (to_tsvector('english', section_heading || ' ' || content));
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding_hnsw ON public.knowledge_chunks USING hnsw (embedding vector_cosine_ops);

ALTER TABLE public.knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "knowledge_documents_select_policy" ON public.knowledge_documents;
CREATE POLICY "knowledge_documents_select_policy"
  ON public.knowledge_documents FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

DROP POLICY IF EXISTS "knowledge_documents_admin_policy" ON public.knowledge_documents;
CREATE POLICY "knowledge_documents_admin_policy"
  ON public.knowledge_documents FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

DROP POLICY IF EXISTS "knowledge_chunks_select_policy" ON public.knowledge_chunks;
CREATE POLICY "knowledge_chunks_select_policy"
  ON public.knowledge_chunks FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

DROP POLICY IF EXISTS "knowledge_chunks_admin_policy" ON public.knowledge_chunks;
CREATE POLICY "knowledge_chunks_admin_policy"
  ON public.knowledge_chunks FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));
`;

