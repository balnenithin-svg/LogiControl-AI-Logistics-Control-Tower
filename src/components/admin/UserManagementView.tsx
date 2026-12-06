import React, { useState, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Edit2,
  UserCheck,
  UserX,
  KeyRound,
  Trash2,
  Copy,
  Check,
  Clock,
  Mail,
  RefreshCw,
  X,
  ChevronRight,
  Sparkles,
  Lock,
  ChevronDown
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ManagedUser, ManagedUserStatus, UserRole, UserStatus } from '../../types/logistics';

interface UserManagementViewProps {
  onNavigate?: (route: string) => void;
  embeddedInDashboard?: boolean;
}

// Cryptographically diverse temporary password generator (avoids hardcoded defaults)
function generateSecurePassword(): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;
  let res = '';
  res += upper[Math.floor(Math.random() * upper.length)];
  res += lower[Math.floor(Math.random() * lower.length)];
  res += digits[Math.floor(Math.random() * digits.length)];
  res += symbols[Math.floor(Math.random() * symbols.length)];
  for (let i = 4; i < 16; i++) {
    res += all[Math.floor(Math.random() * all.length)];
  }
  return res.split('').sort(() => 0.5 - Math.random()).join('');
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({
  onNavigate,
  embeddedInDashboard = false
}) => {
  const {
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
    refreshManagedUsers,
    user: currentLoggedInUser
  } = useAuth();

  // Active view tab: 'table' | 'add-user'
  const [activeTab, setActiveTab] = useState<'table' | 'add-user'>('table');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ManagedUserStatus>('all');

  // Add User Form state (Section 3: Full Name, Email Address, Role, Account Status)
  const [formFullName, setFormFullName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('operations');
  const [formStatus, setFormStatus] = useState<UserStatus | ''>('');
  const [formPassword, setFormPassword] = useState(() => generateSecurePassword());
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formSuccessMessage, setFormSuccessMessage] = useState<string | null>(null);
  const [formErrorMessage, setFormErrorMessage] = useState<string | null>(null);
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; pass: string; role: string } | null>(null);

  // Modals state for Table Actions
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('operations');
  const [editStatus, setEditStatus] = useState<ManagedUserStatus>('Active');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Change Role Modal
  const [roleModalUser, setRoleModalUser] = useState<ManagedUser | null>(null);
  const [selectedNewRole, setSelectedNewRole] = useState<UserRole>('operations');

  // Reset Access Modal
  const [resetModalUser, setResetModalUser] = useState<ManagedUser | null>(null);
  const [resetResultPassword, setResetResultPassword] = useState<string | null>(null);
  const [resetCopied, setResetCopied] = useState(false);

  // Delete User Confirmation Modal
  const [deleteModalUser, setDeleteModalUser] = useState<ManagedUser | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Copy helper
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const managedUsersLoadAttempted = React.useRef(false);
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Fetch users on mount if list is empty
  React.useEffect(() => {
    if (managedUsers.length === 0 && !managedUsersLoadAttempted.current) {
      managedUsersLoadAttempted.current = true;
      console.log('[LogiControl UI] UserManagementView mount: triggering refreshManagedUsers');
      refreshManagedUsers();
    }
  }, [managedUsers.length, refreshManagedUsers]);

  // Toast / feedback message banner
  const [actionFeedback, setActionFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setActionFeedback({ text, type });
    setTimeout(() => setActionFeedback(null), 3500);
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const total = managedUsers.length;
    const active = managedUsers.filter(u => u.status === 'Active').length;
    const inactive = managedUsers.filter(u => u.status === 'Inactive').length;
    const admins = managedUsers.filter(u => u.role === 'admin').length;
    const ops = managedUsers.filter(u => u.role === 'operations').length;
    const dispatchers = managedUsers.filter(u => u.role === 'dispatcher').length;
    const support = managedUsers.filter(u => u.role === 'customer_support').length;
    return { total, active, inactive, admins, ops, dispatchers, support };
  }, [managedUsers]);

  // Filtered Users for Table
  const filteredUsers = useMemo(() => {
    return managedUsers.filter(u => {
      // Query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (u.full_name || '').toLowerCase().includes(q);
        const matchesEmail = u.email.toLowerCase().includes(q);
        const matchesId = u.id.toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesId) return false;
      }

      // Role filter
      if (roleFilter !== 'all' && u.role !== roleFilter) {
        return false;
      }

      // Status filter
      if (statusFilter !== 'all' && u.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [managedUsers, searchQuery, roleFilter, statusFilter]);

  // Handle Create User Submit (Section 3)
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErrorMessage(null);
    setFormSuccessMessage(null);
    setCreatedCredentials(null);

    if (!formFullName.trim()) {
      setFormErrorMessage('Full Name is required.');
      return;
    }
    const cleanEmail = formEmail.trim().toLowerCase();
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      setFormErrorMessage('Please enter a valid corporate email address.');
      return;
    }
    if (formStatus !== 'Active' && formStatus !== 'Inactive') {
      setFormErrorMessage('Select an account status before creating the user.');
      return;
    }
    const selectedStatus: UserStatus = formStatus;

    const trimmedPassword = formPassword.trim();
    if (!trimmedPassword || trimmedPassword.length < 8) {
      setFormErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (!/[A-Z]/.test(trimmedPassword) || !/[a-z]/.test(trimmedPassword) || !/[0-9]/.test(trimmedPassword) || !/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(trimmedPassword)) {
      setFormErrorMessage('Password must include uppercase, lowercase, numbers, and special symbols.');
      return;
    }

    setFormSubmitting(true);
    const res = await createManagedUser({
      full_name: formFullName.trim(),
      email: cleanEmail,
      role: formRole,
      status: selectedStatus,
      password: trimmedPassword
    });
    setFormSubmitting(false);

    if (res.success && res.user) {
      // Required exact success message in Section 3: "User account created successfully."
      setFormSuccessMessage('User account created successfully.');
      setCreatedCredentials({
        email: res.user.email,
        pass: trimmedPassword,
        role: res.user.role
      });
      // Reset form fields with a fresh unique secure password
      setFormFullName('');
      setFormEmail('');
      setFormRole('operations');
      setFormStatus('');
      setFormPassword(generateSecurePassword());
      showFeedback(`User ${res.user.email} created successfully.`);
    } else {
      setFormErrorMessage(res.error || 'Failed to create user account.');
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (user: ManagedUser) => {
    setEditingUser(user);
    setEditFullName(user.full_name);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditStatus(user.status);
    setEditError(null);
  };

  // Submit Edit Modal
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    if (!editFullName.trim() || !editEmail.trim()) {
      setEditError('Name and email cannot be blank.');
      return;
    }
    setEditSubmitting(true);
    const res = await updateManagedUser(editingUser.id, {
      full_name: editFullName.trim(),
      email: editEmail.trim().toLowerCase(),
      role: editRole
    });
    if (!res.success) {
      setEditSubmitting(false);
      setEditError(res.error || 'Failed to update user.');
      return;
    }
    if (editStatus !== editingUser.status && editStatus !== 'Unverified') {
      const statusResult = await setManagedUserStatus(editingUser.id, editStatus);
      if (!statusResult.success) {
        setEditSubmitting(false);
        setEditError(statusResult.error || 'Failed to update user status.');
        return;
      }
    }
    setEditSubmitting(false);
    setEditingUser(null);
    showFeedback(`User profile for ${editEmail} updated.`);
  };

  // Open Change Role Modal
  const handleOpenChangeRole = (user: ManagedUser) => {
    setRoleModalUser(user);
    setSelectedNewRole(user.role);
  };

  // Submit Change Role
  const handleConfirmChangeRole = async () => {
    if (!roleModalUser) return;
    const res = await changeManagedUserRole(roleModalUser.id, selectedNewRole);
    if (res.success) {
      showFeedback(`Role for ${roleModalUser.email} changed to ${formatRoleName(selectedNewRole)}.`);
      setRoleModalUser(null);
    } else {
      showFeedback(res.error || 'Failed to change role.', 'error');
    }
  };

  // Handle Toggle Status (Activate / Deactivate)
  const handleToggleStatus = async (user: ManagedUser) => {
    const res = await toggleManagedUserStatus(user.id);
    if (res.success) {
      showFeedback(
        `Account ${user.email} is now ${res.newStatus === 'Active' ? 'Active' : 'Deactivated'}.`,
        res.newStatus === 'Active' ? 'success' : 'error'
      );
    } else {
      showFeedback(res.error || 'Failed to change account status.', 'error');
    }
  };

  // Open Reset Access Modal
  const handleOpenResetAccess = (user: ManagedUser) => {
    setResetModalUser(user);
    setResetResultPassword(null);
    setResetCopied(false);
  };

  // Confirm Reset Access
  const handleConfirmResetAccess = async () => {
    if (!resetModalUser) return;
    const res = await resetManagedUserAccess(resetModalUser.id);
    if (res.success && res.tempPassword) {
      setResetResultPassword(res.tempPassword);
      showFeedback(`Access credentials reset for ${resetModalUser.email}.`);
    } else {
      showFeedback(res.error || 'Failed to reset access credentials.', 'error');
    }
  };

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    if (!deleteModalUser) return;
    setDeleteError(null);
    const res = await deleteManagedUser(deleteModalUser.id);
    if (res.success) {
      showFeedback(`Account ${deleteModalUser.email} deleted.`);
      setDeleteModalUser(null);
    } else {
      setDeleteError(res.error || 'Failed to delete account.');
    }
  };

  // Role Badge Styling Helper
  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'admin':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30">
            <Shield className="w-3 h-3 text-purple-600" />
            <span>Admin</span>
          </span>
        );
      case 'operations':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30">
            <ShieldCheck className="w-3 h-3 text-blue-600" />
            <span>Operations</span>
          </span>
        );
      case 'dispatcher':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            <KeyRound className="w-3 h-3 text-amber-600" />
            <span>Dispatcher</span>
          </span>
        );
      case 'customer_support':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
            <Users className="w-3 h-3 text-emerald-600" />
            <span>Customer Support</span>
          </span>
        );
    }
  };

  // Format role label
  const formatRoleName = (r: UserRole) => {
    switch (r) {
      case 'admin': return 'Admin';
      case 'operations': return 'Operations';
      case 'dispatcher': return 'Dispatcher';
      case 'customer_support': return 'Customer Support';
    }
  };

  // Format Date string
  const formatDate = (isoString?: string | null) => {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className={`space-y-6 ${embeddedInDashboard ? '' : 'p-6 max-w-7xl mx-auto'}`}>
      {/* Action Toast Feedback */}
      {actionFeedback && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-xl border flex items-center gap-2.5 text-xs font-semibold backdrop-blur-md transition-all animate-in fade-in slide-in-from-top-2 ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-200 border-emerald-500/40 shadow-emerald-900/30'
              : 'bg-rose-950/90 text-rose-200 border-rose-500/40 shadow-rose-900/30'
          }`}
        >
          {actionFeedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400" />
          )}
          <span>{actionFeedback.text}</span>
        </div>
      )}

      {/* Top Header & Breadcrumb */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-1">
            <span>Admin Dashboard</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-blue-600 font-semibold">User Management</span>
            {activeTab === 'add-user' && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-cyan-600 font-semibold">Add User</span>
              </>
            )}
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Users className="w-6 h-6 text-blue-600" />
            <span>User Management</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full font-mono font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 border border-blue-200 dark:border-blue-700/50">
              Admin Control Tower
            </span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Admin-controlled account provisioning, enterprise role assignment, and access security management.
          </p>
        </div>

        {/* View / Tab Controls */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={async () => {
              const btn = document.getElementById('refresh-users-btn');
              if (btn) btn.classList.add('animate-spin');
              await refreshManagedUsers();
              if (btn) btn.classList.remove('animate-spin');
            }}
            className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer group"
            title="Refresh Users List"
          >
            <RefreshCw id="refresh-users-btn" className="w-4 h-4 group-hover:text-blue-600 transition-colors" />
          </button>

          <button
            onClick={() => setActiveTab('table')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'table'
                ? 'bg-slate-900 text-white shadow-md'
                : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>{(isLoadingManagedUsers || (managedUsersError && managedUsers.length === 0)) ? 'All Users' : `All Users (${managedUsers.length})`}</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('add-user');
              setFormSuccessMessage(null);
              setFormErrorMessage(null);
            }}
            className={`btn-primary-animated px-4 py-2 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'add-user'
                ? 'bg-gradient-to-r from-blue-600 via-cyan-500 to-sky-400 text-white shadow-lg shadow-cyan-500/25 ring-2 ring-cyan-400/50'
                : 'bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white shadow-md hover:shadow-cyan-500/20'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Add User</span>
          </button>
        </div>
      </div>

      {managedUsersError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-start gap-2.5" role="alert">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="font-semibold">Unable to load the Supabase user profiles.</p>
            <p className="text-xs mt-1">{managedUsersError}</p>
            {managedUsers.length > 0 && (
              <p className="text-xs mt-1">The list below is the last successfully loaded list and may be out of date.</p>
            )}
          </div>
        </div>
      )}

      {/* Metric Stat Cards */}
      {!(isLoadingManagedUsers && managedUsers.length === 0) && !(managedUsersError && managedUsers.length === 0) && (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Total Users
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats.total}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">Admin-provisioned accounts</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/60 dark:border-blue-800 flex items-center justify-center text-blue-600">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Active Accounts</span>
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats.active}
            </div>
            <div className="text-[10px] text-emerald-600/80 mt-1">Authorized access ready</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800 flex items-center justify-center text-emerald-600">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Inactive / Suspended
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {stats.inactive}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">Sign-in strictly blocked</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500">
            <UserX className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-purple-600 uppercase tracking-wider">
              Role Distribution
            </div>
            <div className="text-xs font-semibold text-slate-900 dark:text-white mt-1 space-x-1">
              <span>{stats.admins} Adm</span> • <span>{stats.ops} Ops</span> • <span>{stats.dispatchers} Disp</span> • <span>{stats.support} Supp</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-1">4 system access tiers</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200/60 dark:border-purple-800 flex items-center justify-center text-purple-600">
            <Shield className="w-5 h-5" />
          </div>
        </div>
      </div>

      )}

      {/* ============================================================ */}
      {/* SECTION 3: CREATE USER FORM (Add User View) */}
      {/* ============================================================ */}
      {activeTab === 'add-user' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-blue-600/20">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Add User
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Provision a new operator profile with designated roles and credentials.
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('table')}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <span>Back to Users Table</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Success Banner: Exactly "User account created successfully." */}
          {formSuccessMessage && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 text-emerald-900 dark:text-emerald-200 space-y-3">
              <div className="flex items-center gap-2.5 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>{formSuccessMessage}</span>
              </div>
              {createdCredentials && (
                <div className="p-3 bg-white dark:bg-slate-900 rounded-lg border border-emerald-200/80 dark:border-emerald-800/50 text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-slate-500">Email:</span>{' '}
                    <span className="font-bold text-slate-900 dark:text-white">{createdCredentials.email}</span>
                    <span className="mx-2 text-slate-300">|</span>
                    <span className="text-slate-500">Temp Password:</span>{' '}
                    <span className="font-bold text-blue-600 dark:text-cyan-400">{createdCredentials.pass}</span>
                    <span className="mx-2 text-slate-300">|</span>
                    <span className="text-slate-500">Role:</span>{' '}
                    <span className="font-bold uppercase text-purple-600">{createdCredentials.role}</span>
                  </div>
                  <button
                    onClick={() =>
                      copyToClipboard(
                        `LogiControl Credentials:\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.pass}\nRole: ${createdCredentials.role}`,
                        'created_creds'
                      )
                    }
                    className="px-2.5 py-1 text-[11px] font-sans font-semibold rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 transition-colors flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                  >
                    {copiedId === 'created_creds' ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-700" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Login Credentials</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Error Banner */}
          {formErrorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{formErrorMessage}</span>
            </div>
          )}

          <form onSubmit={handleCreateUser} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Field 1: Full Name */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  placeholder="e.g. Rachel Adams (Operations Specialist)"
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-white placeholder-slate-400 outline-none transition-all"
                />
              </div>

              {/* Field 2: Email Address */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Email Address <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="e.g. rachel.adams@logicontrol.io"
                    className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-white placeholder-slate-400 outline-none transition-all"
                  />
                </div>
              </div>

              {/* Field 3: Role (Dropdown: Admin, Operations, Dispatcher, Customer Support) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Role <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={formRole}
                    onChange={(e) => setFormRole(e.target.value as UserRole)}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-white outline-none transition-all appearance-none cursor-pointer"
                  >
                    <option value="admin">Admin</option>
                    <option value="operations">Operations</option>
                    <option value="dispatcher">Dispatcher</option>
                    <option value="customer_support">Customer Support</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <p className="text-[11px] text-slate-400">
                  {formRole === 'admin' && 'Full administrative authority: user management, datasets, and CRUD.'}
                  {formRole === 'operations' && 'Operational control tower: delays, weather, carrier KPIs & analytics.'}
                  {formRole === 'dispatcher' && 'Fleet operations: bike routes, urban delivery dispatch & tracking.'}
                  {formRole === 'customer_support' && 'Support desk: customer order inquiries, POD verification & exceptions.'}
                </p>
              </div>

              {/* Field 4: Account Status (Dropdown / Radio: Active, Inactive) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Account Status <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as UserStatus | '')}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-white outline-none transition-all appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Select a status</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                  <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <p className="text-[11px] text-slate-400">
                  {formStatus === 'Active'
                    ? 'Active users can immediately sign in with their assigned role.'
                    : formStatus === 'Inactive'
                      ? 'Inactive accounts are blocked from logging in until re-activated.'
                      : 'Choose Active or Inactive explicitly; no status is assumed.'}
                </p>
              </div>

              {/* Initial Password Specification */}
              <div className="space-y-1.5 md:col-span-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Initial Account Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setFormPassword(generateSecurePassword())}
                    className="text-[11px] text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Generate Strong Password</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder="Enter password or keep generated"
                    className="w-full pl-9 pr-3.5 py-2.5 text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-white outline-none transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Password is securely provisioned in Supabase Auth via backend proxy. Never stored in application tables.
                </p>
              </div>
            </div>

            {/* Form Action Buttons */}
            <div className="flex items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={formSubmitting}
                className="btn-primary-animated px-6 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-blue-600 via-cyan-500 to-sky-400 hover:from-blue-500 hover:via-cyan-400 hover:to-sky-300 rounded-xl shadow-lg shadow-cyan-500/25 transition-all duration-200 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {formSubmitting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>Create User</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('table');
                  setFormSuccessMessage(null);
                  setFormErrorMessage(null);
                }}
                className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================ */}
      {/* SECTION 4: USER MANAGEMENT TABLE */}
      {/* ============================================================ */}
      {activeTab === 'table' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden space-y-0">
          {/* Table Controls Bar: Search & Role / Status Filters */}
          <div className="p-4 bg-slate-50/70 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, or user ID..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 dark:text-white placeholder-slate-400 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Dropdowns */}
            <div className="flex items-center gap-2 overflow-x-auto">
              {/* Role filter */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs shrink-0">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-400 text-[11px]">Role:</span>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as any)}
                  className="bg-transparent text-slate-900 dark:text-white font-medium outline-none text-xs cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  <option value="admin">Admin</option>
                  <option value="operations">Operations</option>
                  <option value="dispatcher">Dispatcher</option>
                  <option value="customer_support">Customer Support</option>
                </select>
              </div>

              {/* Status filter */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-slate-800 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs shrink-0">
                <span className="text-slate-400 text-[11px]">Status:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="bg-transparent text-slate-900 dark:text-white font-medium outline-none text-xs cursor-pointer"
                >
                  <option value="all">All Status</option>
                  <option value="Active">Active Only</option>
                  <option value="Inactive">Inactive Only</option>
                  <option value="Unverified">Unverified Only</option>
                </select>
              </div>

              {(searchQuery || roleFilter !== 'all' || statusFilter !== 'all') && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setRoleFilter('all');
                    setStatusFilter('all');
                  }}
                  className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 px-2 py-1.5 cursor-pointer shrink-0"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>

          {/* Table Container */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  <th className="py-3.5 px-4">Name</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Created Date</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      {isLoadingManagedUsers ? (
                        <div className="font-semibold text-slate-700 dark:text-slate-300">Loading Supabase user profiles...</div>
                      ) : managedUsersError ? (
                        <div className="font-semibold text-rose-700 dark:text-rose-300">User count unavailable until profiles can be loaded.</div>
                      ) : (
                        <>
                          <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                          <div className="font-semibold text-slate-700 dark:text-slate-300">No users match the criteria</div>
                          <div className="text-xs text-slate-400 mt-0.5">Try adjusting your search query or role filter.</div>
                        </>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelf = currentLoggedInUser?.id === u.id;
                    return (
                      <tr
                        key={u.id}
                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                          u.status === 'Inactive' ? 'opacity-70 bg-slate-50/30' : ''
                        }`}
                      >
                        {/* Name & Avatar */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <div className="w-9 h-9 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-xs overflow-hidden shrink-0 ring-2 ring-slate-100 dark:ring-slate-800">
                                {u.avatar_url ? (
                                  <img src={u.avatar_url} alt={u.full_name} className="w-full h-full object-cover" />
                                ) : (
                                  <span>{(u.full_name || u.email || '?').substring(0, 2).toUpperCase()}</span>
                                )}
                              </div>
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white dark:border-slate-900 ${
                                  u.status === 'Active' ? 'bg-emerald-500' : 'bg-slate-400'
                                }`}
                                title={u.status}
                              />
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span>{u.full_name || 'Name not provided'}</span>
                                {isSelf && (
                                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 font-semibold dark:bg-blue-900/60 dark:text-blue-300">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                ID: {u.id}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Email Address */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300">
                            <span>{u.email}</span>
                            <button
                              onClick={() => copyToClipboard(u.email, `email_${u.id}`)}
                              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                              title="Copy Email"
                            >
                              {copiedId === `email_${u.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Role Badge */}
                        <td className="py-3.5 px-4">{getRoleBadge(u.role)}</td>

                        {/* Account Status */}
                        <td className="py-3.5 px-4">
                          {u.status === 'Active' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              <span>Active</span>
                            </span>
                          ) : u.status === 'Inactive' ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                              <span>Inactive</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              <span>Unverified</span>
                            </span>
                          )}
                        </td>

                        {/* Created Date */}
                        <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                          {formatDate(u.created_at)}
                        </td>

                        {/* Actions (Section 4: Edit, Change Role, Activate / Deactivate, Reset Access) */}
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {/* Action 1: Edit */}
                            <button
                              onClick={() => handleOpenEdit(u)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors cursor-pointer"
                              title="Edit user details"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>

                            {/* Action 2: Change Role */}
                            <button
                              onClick={() => handleOpenChangeRole(u)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/60 transition-colors cursor-pointer"
                              title="Change Role"
                            >
                              <Shield className="w-3.5 h-3.5" />
                            </button>

                            {/* Action 3: Activate / Deactivate */}
                            <button
                              onClick={() => handleToggleStatus(u)}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                u.status === 'Active'
                                  ? 'text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60'
                                  : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                              }`}
                              title={u.status === 'Active' ? 'Deactivate account' : 'Activate account'}
                            >
                              {u.status === 'Active' ? (
                                <UserX className="w-3.5 h-3.5" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              )}
                            </button>

                            {/* Action 4: Reset Access */}
                            <button
                              onClick={() => handleOpenResetAccess(u)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/60 transition-colors cursor-pointer"
                              title="Reset access / generate temporary password"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>

                            {/* Optional: Delete / Deactivate */}
                            {!isSelf && (
                              <button
                                onClick={() => setDeleteModalUser(u)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-colors cursor-pointer"
                                title="Delete account"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer Summary */}
          <div className="p-3 bg-slate-50/70 dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between">
            <span>
              {managedUsersError && managedUsers.length === 0
                ? 'User count unavailable until profiles can be loaded.'
                : `Showing ${filteredUsers.length} of ${managedUsers.length} registered accounts`}
            </span>
            <span className="font-mono text-slate-400">LogiControl RBAC Engine</span>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 1: EDIT USER DETAILS */}
      {/* ============================================================ */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 flex items-center justify-center">
                  <Edit2 className="w-4 h-4" />
                </div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">Edit User Details</h4>
              </div>
              <button
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Email Address</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Role</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white cursor-pointer"
                  >
                    <option value="admin">Admin</option>
                    <option value="operations">Operations</option>
                    <option value="dispatcher">Dispatcher</option>
                    <option value="customer_support">Customer Support</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as ManagedUserStatus)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white cursor-pointer"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Unverified" disabled>Unverified (status must be verified)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="btn-primary-animated px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  {editSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 2: CHANGE ROLE */}
      {/* ============================================================ */}
      {roleModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-purple-600" />
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">Change User Role</h4>
              </div>
              <button onClick={() => setRoleModalUser(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              Select the new security clearance and role for <strong className="text-slate-900 dark:text-white">{roleModalUser.full_name || roleModalUser.email}</strong>:
            </p>

            <div className="space-y-2">
              {(['admin', 'operations', 'dispatcher', 'customer_support'] as UserRole[]).map((r) => {
                const isSelected = selectedNewRole === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setSelectedNewRole(r)}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'border-purple-500 bg-purple-50/80 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-bold'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="capitalize">{formatRoleName(r)}</div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        {r === 'admin' && 'Full platform control & user access'}
                        {r === 'operations' && 'Delay metrics, port analytics & alerts'}
                        {r === 'dispatcher' && 'Fleet, bicycle couriers & live dispatch'}
                        {r === 'customer_support' && 'Order status & customer resolution'}
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-purple-600" />}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setRoleModalUser(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmChangeRole}
                className="btn-primary-animated px-4 py-1.5 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors cursor-pointer"
              >
                Apply Role
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 3: RESET ACCESS / GENERATE TEMPORARY PASSWORD */}
      {/* ============================================================ */}
      {resetModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-amber-600" />
                <h4 className="font-bold text-slate-900 dark:text-white text-sm">Reset User Access</h4>
              </div>
              <button onClick={() => setResetModalUser(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {!resetResultPassword ? (
              <>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  This will generate a fresh secure temporary password for{' '}
                  <strong className="text-slate-900 dark:text-white">{resetModalUser.email}</strong> and restore active login access.
                </p>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200/80 text-[11px] text-amber-800 dark:text-amber-200">
                  The user will be able to log in immediately with the new temporary credentials.
                </div>
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    onClick={() => setResetModalUser(null)}
                    className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmResetAccess}
                    className="px-4 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition-colors cursor-pointer"
                  >
                    Generate Reset Credentials
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 text-center space-y-2">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    New Credentials Generated
                  </div>
                  <div className="text-xs text-slate-500 font-mono">
                    User: {resetModalUser.email}
                  </div>
                  <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-emerald-300 font-mono text-sm font-bold text-blue-600 select-all">
                    {resetResultPassword}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(resetResultPassword);
                      setResetCopied(true);
                      setTimeout(() => setResetCopied(false), 2000);
                    }}
                    className="btn-primary-animated flex-1 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {resetCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{resetCopied ? 'Copied to Clipboard!' : 'Copy Temporary Password'}</span>
                  </button>
                  <button
                    onClick={() => setResetModalUser(null)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                  >
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 4: DELETE CONFIRMATION */}
      {/* ============================================================ */}
      {deleteModalUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-2.5 text-rose-600">
              <ShieldAlert className="w-6 h-6" />
              <h4 className="font-bold text-slate-900 dark:text-white text-sm">Delete Account</h4>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to permanently delete the account for{' '}
              <strong className="text-slate-900 dark:text-white">{deleteModalUser.email}</strong>?
            </p>

            {deleteError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteModalUser(null)}
                className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-colors cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
