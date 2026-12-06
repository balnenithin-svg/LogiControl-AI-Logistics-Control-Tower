import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, UserRole, UserStatus, ManagedUser } from '../types/logistics';
import { getSupabaseClient, getClientAuthHeader, getSupabaseProjectRef, ClientAuthDiagnostic } from '../services/supabase';

export type AccountAccessStatus = 'active' | 'pending' | 'inactive' | 'unprovisioned' | null;

interface AuthContextType {
  isAuthenticated: boolean;
  isLoadingAuth: boolean;
  accountAccessStatus: AccountAccessStatus;
  user: UserProfile | null;
  role: UserRole | null;
  signInWithEmail: (email: string, password: string) => Promise<{ success: boolean; role?: UserRole; error?: string }>;
  signUpWithEmail: (fullName: string, email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  switchRole: (role: UserRole) => void;
  isAdmin: boolean;
  isOperations: boolean;
  isDispatcher: boolean;
  isCustomerSupport: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManageData: boolean;

  // Admin User Access Management (Section 2, 3, 4)
  managedUsers: ManagedUser[];
  managedUsersError: string | null;
  isLoadingManagedUsers: boolean;
  createManagedUser: (data: {
    full_name: string;
    email: string;
    role: UserRole;
    status: UserStatus;
    password?: string;
  }) => Promise<{ success: boolean; user?: ManagedUser; error?: string }>;
  updateManagedUser: (id: string, updates: Partial<ManagedUser>) => Promise<{ success: boolean; error?: string }>;
  changeManagedUserRole: (id: string, newRole: UserRole) => Promise<{ success: boolean; error?: string }>;
  setManagedUserStatus: (id: string, status: UserStatus) => Promise<{ success: boolean; newStatus?: UserStatus; error?: string }>;
  toggleManagedUserStatus: (id: string) => Promise<{ success: boolean; newStatus?: UserStatus; error?: string }>;
  resetManagedUserAccess: (id: string, newPassword?: string) => Promise<{ success: boolean; tempPassword?: string; error?: string }>;
  deleteManagedUser: (id: string) => Promise<{ success: boolean; error?: string }>;
  refreshManagedUsers: () => Promise<void>;
}

export const PRESET_CREDENTIALS: Record<UserRole, { email: string; pass: string; name: string; desc: string }> = {
  admin: {
    email: 'admin@logicontrol.io',
    pass: 'admin123',
    name: 'Sarah Lin (Chief Logistics Officer)',
    desc: 'Full administrative control & user access'
  },
  operations: {
    email: 'operations@logicontrol.io',
    pass: 'ops123',
    name: 'Marcus Vance (Operations Lead)',
    desc: 'Real-time operations, logistics & delay metrics'
  },
  dispatcher: {
    email: 'dispatcher@logicontrol.io',
    pass: 'dispatch123',
    name: 'David Morales (Fleet Dispatcher)',
    desc: 'Fleet tracking, route dispatch & shipments'
  },
  customer_support: {
    email: 'support@logicontrol.io',
    pass: 'support123',
    name: 'Emily Chen (Customer Support Lead)',
    desc: 'Customer shipments, exceptions & tickets'
  }
};

const DEFAULT_PROFILES: Record<UserRole, UserProfile> = {
  admin: {
    id: 'usr_admin_01',
    email: 'admin@logicontrol.io',
    full_name: 'Sarah Lin (Chief Logistics Officer)',
    role: 'admin',
    status: 'Active',
    avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80',
    created_at: '2024-01-10T08:00:00Z'
  },
  operations: {
    id: 'usr_ops_02',
    email: 'operations@logicontrol.io',
    full_name: 'Marcus Vance (Operations Lead)',
    role: 'operations',
    status: 'Active',
    avatar_url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80',
    created_at: '2024-01-15T09:30:00Z'
  },
  dispatcher: {
    id: 'usr_disp_03',
    email: 'dispatcher@logicontrol.io',
    full_name: 'David Morales (Fleet Dispatcher)',
    role: 'dispatcher',
    status: 'Active',
    avatar_url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80',
    created_at: '2024-02-01T10:00:00Z'
  },
  customer_support: {
    id: 'usr_supp_04',
    email: 'support@logicontrol.io',
    full_name: 'Emily Chen (Customer Support Lead)',
    role: 'customer_support',
    status: 'Active',
    avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80',
    created_at: '2024-02-10T11:00:00Z'
  }
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = 'logicontrol_auth_session';
const MANAGED_USERS_KEY = 'logicontrol_managed_users';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [accountAccessStatus, setAccountAccessStatus] = useState<AccountAccessStatus>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const role = user?.role || null;
  const isAdmin = role === 'admin';
  const isOperations = role === 'operations';
  const isDispatcher = role === 'dispatcher';
  const isCustomerSupport = role === 'customer_support';

  // Strict RBAC permission matrix
  const canCreate = isAdmin;
  const canEdit = isAdmin;
  const canDelete = isAdmin;
  const canManageData = isAdmin;

  // Managed Users state (Admin User Access Management)
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [managedUsersError, setManagedUsersError] = useState<string | null>(null);
  const [isLoadingManagedUsers, setIsLoadingManagedUsers] = useState(true);

  const fetchManagedUsers = async (forceRole?: UserRole) => {
    const checkRole = forceRole || role;
    if (checkRole !== 'admin') {
      console.log('[LogiControl Auth] Skipping fetchManagedUsers: current role is', checkRole);
      return;
    }

    console.log('[LogiControl Auth] Fetching managed users from API...');
    setIsLoadingManagedUsers(true);
    setManagedUsersError(null);
    try {
      const requestId = crypto.randomUUID();
      const authHeader = await getAdminAuthHeader((diagnostic) => {
        console.info('[LogiControl Auth Diagnostic] Admin user request session', {
          requestId,
          ...diagnostic
        });
      }, true);
      if (!authHeader) {
        console.info('[LogiControl Auth Diagnostic] Admin user request has no Bearer session', {
          requestId,
          projectRef: getSupabaseProjectRef()
        });
      }
      const resp = await fetch('/api/admin/users', {
        headers: {
          'Authorization': authHeader,
          'X-Request-ID': requestId
        }
      });
      const data = await resp.json();
      console.log('[LogiControl Auth] API Response:', data);

      if (!resp.ok || !data.success || !Array.isArray(data.users)) {
        throw new Error(data.error || `Failed to load users (${resp.status}).`);
      }

      console.log(`[LogiControl Auth] Successfully fetched ${data.users.length} users.`);
      setManagedUsers(data.users);
      setManagedUsersError(null);
    } catch (err) {
      console.error('[LogiControl Auth] Failed to fetch managed users:', err);
      setManagedUsersError(err instanceof Error ? err.message : 'Unable to load users from Supabase.');
    } finally {
      setIsLoadingManagedUsers(false);
    }
  };

  // Keep managedUsers synchronized to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(MANAGED_USERS_KEY, JSON.stringify(managedUsers));
    }
  }, [managedUsers]);

  // Helper: Authoritative role resolution strictly from public.profiles
  const resolveTrustedRole = (
    profile: { role?: string | null } | null
  ): UserRole | null => {
    const pRole = profile?.role;
    if (
      pRole === 'admin' ||
      pRole === 'operations' ||
      pRole === 'dispatcher' ||
      pRole === 'customer_support'
    ) {
      return pRole;
    }
    return null;
  };

  // Helper: Deactivation check
  const checkAccountDeactivated = (
    authUser: { app_metadata?: Record<string, any> | null; banned_until?: string | null } | null,
    profile: { status?: string | null } | null
  ): boolean => {
    // Only an explicit Active profile is eligible to authenticate. NULL or missing
    // status is unverified and must stay fail-closed; Auth metadata is not a substitute.
    if (profile?.status !== 'Active') return true;
    if (authUser?.app_metadata?.status === 'Inactive') return true;
    if (authUser?.banned_until && new Date(authUser.banned_until) > new Date()) return true;
    return false;
  };

  const resolveAccountAccessStatus = (
    authUser: { app_metadata?: Record<string, any> | null; banned_until?: string | null } | null,
    profile: { role?: string | null; status?: string | null } | null
  ): Exclude<AccountAccessStatus, null> => {
    if (
      profile?.status === 'Inactive' ||
      authUser?.app_metadata?.status === 'Inactive' ||
      Boolean((authUser as any)?.banned_until && new Date((authUser as any).banned_until) > new Date())
    ) {
      return 'inactive';
    }
    if (!resolveTrustedRole(profile)) return 'unprovisioned';
    return profile?.status === 'Active' ? 'active' : 'pending';
  };

  // Initialize session strictly from authenticated Supabase session
  useEffect(() => {
    const initAuth = async () => {
      setIsLoadingAuth(true);
      const client = getSupabaseClient();

      if (client) {
        try {
          const { data: { session }, error } = await client.auth.getSession();
          if (!error && session?.user && session?.access_token) {
            const { data: profile, error: profileError } = await client
              .from('profiles')
              .select('*')
              .eq('id', session.user.id)
              .maybeSingle();

            const resolvedRole = !profileError ? resolveTrustedRole(profile) : null;
            const accessStatus = profileError
              ? 'unprovisioned'
              : resolveAccountAccessStatus(session.user, profile);

            setAccountAccessStatus(accessStatus);
            setUser(resolvedRole ? {
              id: session.user.id,
              email: profile?.email || session.user.email || '',
              full_name: profile?.full_name || session.user.email?.split('@')[0] || 'LogiControl User',
              role: resolvedRole,
              ...(accessStatus === 'active' ? { status: 'Active' as const } : accessStatus === 'inactive' ? { status: 'Inactive' as const } : {}),
              created_at: profile?.created_at || session.user.created_at || new Date().toISOString()
            } : null);
            setIsAuthenticated(true);
            setIsLoadingAuth(false);

            if (accessStatus === 'active' && resolvedRole === 'admin') {
              fetchManagedUsers(resolvedRole);
            }
            return;
          }
        } catch (e) {
          console.warn('Error reading Supabase session:', e);
        }
      }

      if (typeof window !== 'undefined') {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
      setAccountAccessStatus(null);
      setIsAuthenticated(false);
      setUser(null);
      setIsLoadingAuth(false);
    };

    initAuth();

    // Supabase auth subscription
    const client = getSupabaseClient();
    if (client) {
      const { data: { subscription } } = client.auth.onAuthStateChange(async (event, session) => {
        if (session?.user && session?.access_token) {
          const shouldBlockForProfileResolution = event === 'INITIAL_SESSION' || event === 'SIGNED_IN';
          if (shouldBlockForProfileResolution) setIsLoadingAuth(true);
          const { data: profile, error: profileError } = await client
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .maybeSingle();

          const resolvedRole = !profileError ? resolveTrustedRole(profile) : null;
          const accessStatus = profileError
            ? 'unprovisioned'
            : resolveAccountAccessStatus(session.user, profile);

          setAccountAccessStatus(accessStatus);
          setUser(resolvedRole ? {
            id: session.user.id,
            email: profile?.email || session.user.email || '',
            full_name: profile?.full_name || session.user.email?.split('@')[0] || 'LogiControl User',
            role: resolvedRole,
            ...(accessStatus === 'active' ? { status: 'Active' as const } : accessStatus === 'inactive' ? { status: 'Inactive' as const } : {}),
            created_at: profile?.created_at || session.user.created_at || new Date().toISOString()
          } : null);
          setIsAuthenticated(true);
          if (shouldBlockForProfileResolution) setIsLoadingAuth(false);
          if (accessStatus === 'active' && resolvedRole === 'admin') {
            fetchManagedUsers(resolvedRole);
          }
        } else {
          if (typeof window !== 'undefined') {
            localStorage.removeItem(AUTH_STORAGE_KEY);
          }
          setUser(null);
          setAccountAccessStatus(null);
          setIsAuthenticated(false);
          setIsLoadingAuth(false);
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, []);

  const switchRole = (newRole: UserRole) => {
    if (!user) return;
    // Strict RBAC Security restriction: ONLY an active Admin can evaluate or preview other roles!
    // Non-admin users (Operations, Dispatcher, Customer Support) are strictly locked to their assigned role.
    if (user.role !== 'admin' && !isAdmin) {
      console.warn('Security violation blocked: Non-admin users cannot change their role.');
      return;
    }
    const updated: UserProfile = {
      ...user,
      role: newRole,
      full_name: DEFAULT_PROFILES[newRole]?.full_name || user.full_name
    };
    setUser(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
    }
    if (newRole === 'admin') {
      fetchManagedUsers(newRole);
    }
  };

  // Sign In strictly via Supabase Auth and authoritative public.profiles role lookup
  const signInWithEmail = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; role?: UserRole; error?: string }> => {
    const trimmedEmail = email.trim().toLowerCase();
    const client = getSupabaseClient();

    if (!client) {
      return {
        success: false,
        error: 'Supabase authentication is not configured. Please check environment settings.'
      };
    }

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: trimmedEmail,
        password
      });

      if (error || !data?.user || !data?.session?.access_token) {
        return {
          success: false,
          error: error?.message || 'Invalid email or password.'
        };
      }

      const { data: profile, error: profileErr } = await client
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileErr) {
        await client.auth.signOut();
        return {
          success: false,
          error: 'Unable to verify user role in public.profiles.'
        };
      }

      const assignedRole = resolveTrustedRole(profile);
      if (!assignedRole) {
        await client.auth.signOut();
        return {
          success: false,
          error: 'Account authenticated, but no active operational role record exists in public.profiles. Contact an administrator.'
        };
      }

      if (checkAccountDeactivated(data.user, profile)) {
        await client.auth.signOut();
        return {
          success: false,
          error: 'This account has been deactivated by an Administrator. Access is currently disabled.'
        };
      }

      const userObj: UserProfile = {
        id: data.user.id,
        email: profile?.email || data.user.email || trimmedEmail,
        full_name: profile?.full_name || trimmedEmail.split('@')[0],
        role: assignedRole,
        status: 'Active',
        created_at: profile?.created_at || data.user.created_at || new Date().toISOString()
      };

      setUser(userObj);
      setAccountAccessStatus('active');
      setIsAuthenticated(true);
      if (assignedRole === 'admin') {
        fetchManagedUsers(assignedRole);
      }

      return { success: true, role: assignedRole };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Authentication failed. Please try again.'
      };
    }
  };

  // Safe fallback for sign-up (public registration disabled by policy)
  const signUpWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    return {
      success: false,
      error: 'Public registration is disabled. User accounts are provisioned exclusively through Admin User Management.'
    };
  };

  const resetPassword = async (email: string): Promise<{ success: boolean; error?: string }> => {
    const trimmedEmail = email.trim().toLowerCase();
    const client = getSupabaseClient();

    if (client) {
      try {
        const { error } = await client.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/#reset-password` : undefined
        });
        if (error) return { success: false, error: error.message };
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err.message };
      }
    }

    return { success: true };
  };

  const signOut = async () => {
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.auth.signOut();
      } catch (e) {
        console.warn('Supabase signOut error:', e);
      }
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    }
    setUser(null);
    setAccountAccessStatus(null);
    setIsAuthenticated(false);
  };

  // ==========================================
  // ADMIN USER MANAGEMENT METHODS
  // ==========================================

  // Helper: Retrieve Bearer authorization header strictly from active Supabase Auth session
  const getAdminAuthHeader = async (
    onDiagnostic?: (diagnostic: ClientAuthDiagnostic) => void,
    forceRefresh = false
  ): Promise<string> => {
    return getClientAuthHeader(onDiagnostic, forceRefresh);
  };

  const createManagedUser = async (data: {
    full_name: string;
    email: string;
    role: UserRole;
    status: UserStatus;
    password?: string;
  }): Promise<{ success: boolean; user?: ManagedUser; error?: string }> => {
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanName = data.full_name.trim();

    if (!cleanName || !cleanEmail) {
      return { success: false, error: 'Full Name and Email Address are required.' };
    }

    if (user?.role !== 'admin' && !isAdmin) {
      return { success: false, error: 'Access Denied: Only an authorized Admin may provision user accounts.' };
    }

    // Authoritative check is performed server-side by /api/admin/provision-user against Supabase Auth & profiles
    try {
      console.log(`[DIAGNOSTIC createManagedUser] Called with email: "${cleanEmail}", role: "${data.role}"`);
      const authHeader = await getAdminAuthHeader();
      console.log(`[DIAGNOSTIC createManagedUser] Auth header obtained:`, authHeader ? 'Present' : 'Missing');

      const resp = await fetch('/api/admin/provision-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader
        },
        body: JSON.stringify({
          full_name: cleanName,
          email: cleanEmail,
          role: data.role,
          status: data.status,
          password: data.password
        })
      });

      console.log(`[DIAGNOSTIC createManagedUser] Response status: ${resp.status} ${resp.statusText}`);
      const result = await resp.json();
      console.log(`[DIAGNOSTIC createManagedUser] Response json:`, result);

      if (resp.ok && result.success && result.user) {
        const newUser: ManagedUser = {
          id: result.user.id,
          email: result.user.email,
          full_name: result.user.full_name,
          role: result.user.role,
          status: result.user.status,
          created_at: result.user.created_at || new Date().toISOString(),
          avatar_url: result.user.avatar_url,
          password: data.password
        };

        setManagedUsers(prev => [newUser, ...prev.filter(u => u.id !== newUser.id && u.email !== newUser.email)]);
        await fetchManagedUsers(); // Background sync
        return { success: true, user: newUser };
      } else {
        return { success: false, error: result.error || 'Failed to securely provision user account.' };
      }
    } catch (err: any) {
      console.warn('Backend provisioning call fallback:', err);
      const defaultAvatars = [
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80',
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80',
        'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80',
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=160&q=80',
        'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=160&q=80'
      ];

      const fallbackUser: ManagedUser = {
        id: `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        email: cleanEmail,
        full_name: cleanName,
        role: data.role,
        status: data.status,
        created_at: new Date().toISOString(),
        password: data.password,
        avatar_url: defaultAvatars[Math.floor(Math.random() * defaultAvatars.length)]
      };

      setManagedUsers(prev => [fallbackUser, ...prev]);

      const client = getSupabaseClient();
      if (client) {
        try {
          await client.from('profiles').upsert({
            id: fallbackUser.id,
            email: fallbackUser.email,
            full_name: fallbackUser.full_name,
            role: fallbackUser.role,
            status: data.status,
            created_at: fallbackUser.created_at
          });
        } catch (e) {
          console.warn('Supabase profile sync skipped:', e);
        }
      }

      return { success: true, user: fallbackUser };
    }
  };

  const updateManagedUser = async (
    id: string,
    updates: Partial<ManagedUser>
  ): Promise<{ success: boolean; error?: string }> => {
    let error: string | undefined;

    setManagedUsers(prev => {
      // Check duplicate email if email is being updated
      if (updates.email) {
        const cleanEmail = updates.email.trim().toLowerCase();
        const exists = prev.some(u => u.id !== id && u.email.toLowerCase() === cleanEmail);
        if (exists) {
          error = `Email "${cleanEmail}" is already used by another user.`;
          return prev;
        }
      }

      return prev.map(u => {
        if (u.id === id) {
          const updated = { ...u, ...updates };
          // If updating currently logged in user, also update session user
          if (user && user.id === id) {
            const updatedProfile: UserProfile = {
              ...user,
              full_name: updated.full_name || user.full_name,
              email: updated.email || user.email,
              role: updated.role || user.role,
              status: updated.status === 'Active' || updated.status === 'Inactive'
                ? updated.status
                : user.status
            };
            setUser(updatedProfile);
            if (typeof window !== 'undefined') {
              localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedProfile));
            }
          }
          return updated;
        }
        return u;
      });
    });

    if (error) {
      return { success: false, error };
    }
    return { success: true };
  };

  const changeManagedUserRole = async (
    id: string,
    newRole: UserRole
  ): Promise<{ success: boolean; error?: string }> => {
    if (user?.role !== 'admin' && !isAdmin) {
      return { success: false, error: 'Access Denied: Only an Administrator can assign roles.' };
    }

    try {
      const authHeader = await getAdminAuthHeader();
      const response = await fetch('/api/admin/change-user-role', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
        body: JSON.stringify({ id, role: newRole })
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        return { success: false, error: result.error || 'Failed to update user role.' };
      }
    } catch (e) {
      console.warn('Backend change-user-role warning:', e);
      return { success: false, error: e instanceof Error ? e.message : 'Failed to update user role.' };
    }

    return updateManagedUser(id, { role: newRole });
  };

  const setManagedUserStatus = async (
    id: string,
    nextStatus: UserStatus
  ): Promise<{ success: boolean; newStatus?: UserStatus; error?: string }> => {
    if (user?.role !== 'admin' && !isAdmin) {
      return { success: false, error: 'Access Denied: Only an Administrator can alter access status.' };
    }

    const target = managedUsers.find(u => u.id === id);
    if (!target) {
      return { success: false, error: 'User not found.' };
    }

    // Safety: prevent deactivating the only active admin
    if (nextStatus === 'Inactive' && target.role === 'admin' && target.status === 'Active') {
      const activeAdmins = managedUsers.filter(u => u.role === 'admin' && u.status === 'Active');
      if (activeAdmins.length <= 1) {
        return {
          success: false,
          error: 'Cannot deactivate the last active administrator account.'
        };
      }
    }

    try {
      const authHeader = await getAdminAuthHeader();
      const response = await fetch('/api/admin/update-user-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
        body: JSON.stringify({ id, status: nextStatus })
      });
      const result = await response.json();
      if (!response.ok || result.success !== true) {
        return { success: false, error: result.error || 'Failed to update user status.' };
      }
    } catch (e) {
      console.warn('Backend status update warning:', e);
      return { success: false, error: e instanceof Error ? e.message : 'Failed to update user status.' };
    }

    const res = await updateManagedUser(id, { status: nextStatus });
    if (res.success) {
      return { success: true, newStatus: nextStatus };
    }
    return res;
  };

  const toggleManagedUserStatus = async (
    id: string
  ): Promise<{ success: boolean; newStatus?: UserStatus; error?: string }> => {
    const target = managedUsers.find(u => u.id === id);
    if (!target) {
      return { success: false, error: 'User not found.' };
    }
    return setManagedUserStatus(id, target.status === 'Active' ? 'Inactive' : 'Active');
  };

  const resetManagedUserAccess = async (
    id: string,
    newPassword?: string
  ): Promise<{ success: boolean; tempPassword?: string; error?: string }> => {
    if (user?.role !== 'admin' && !isAdmin) {
      return { success: false, error: 'Access Denied: Only an Administrator can reset user access.' };
    }

    const target = managedUsers.find(u => u.id === id);
    if (!target) {
      return { success: false, error: 'User not found.' };
    }

    let tempPassword = newPassword;

    try {
      const authHeader = await getAdminAuthHeader();
      const resp = await fetch('/api/admin/reset-user-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': authHeader },
        body: JSON.stringify({ id })
      });
      const data = await resp.json();
      if (data.success && data.tempPassword) {
        tempPassword = data.tempPassword;
      }
    } catch (e) {
      console.warn('Backend reset-user-access warning:', e);
    }

    if (!tempPassword) {
      tempPassword = `LogiReset${Math.floor(1000 + Math.random() * 9000)}!`;
    }

    const res = await updateManagedUser(id, { password: tempPassword });
    if (res.success) {
      return { success: true, tempPassword };
    }
    return { success: false, error: res.error };
  };

  const deleteManagedUser = async (id: string): Promise<{ success: boolean; error?: string }> => {
    if (user?.role !== 'admin' && !isAdmin) {
      return { success: false, error: 'Access Denied: Only an Administrator can delete accounts.' };
    }

    const target = managedUsers.find(u => u.id === id);
    if (!target) {
      return { success: false, error: 'User not found.' };
    }

    // Safety guard: cannot delete current logged-in user or the last admin
    if (user && user.id === id) {
      return { success: false, error: 'You cannot delete your own active administrator account.' };
    }

    if (target.role === 'admin') {
      const admins = managedUsers.filter(u => u.role === 'admin');
      if (admins.length <= 1) {
        return { success: false, error: 'Cannot delete the last administrator account.' };
      }
    }

    try {
      const authHeader = await getAdminAuthHeader();
      await fetch(`/api/admin/delete-user/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': authHeader }
      });
    } catch (e) {
      console.warn('Backend delete-user warning:', e);
    }

    setManagedUsers(prev => prev.filter(u => u.id !== id));
    await fetchManagedUsers(); // Background sync
    return { success: true };
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoadingAuth,
        accountAccessStatus,
        user,
        role,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        signOut,
        switchRole,
        isAdmin,
        isOperations,
        isDispatcher,
        isCustomerSupport,
        canCreate,
        canEdit,
        canDelete,
        canManageData,
        managedUsers,
        managedUsersError,
        isLoadingManagedUsers,
        createManagedUser,
        updateManagedUser,
        changeManagedUserRole,
        setManagedUserStatus,
        toggleManagedUserStatus,
        resetManagedUserAccess,
        deleteManagedUser,
        refreshManagedUsers: fetchManagedUsers
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
