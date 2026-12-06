import React, { useState, useEffect, useMemo } from 'react';
import {
  Shield,
  UserPlus,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  Filter,
  RefreshCw,
  Eye,
  Check,
  X,
  Lock,
  Mail,
  User,
  Calendar,
  FileText,
  KeyRound,
  Copy,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AccessRequest, AccessRequestStatus, AccessRequestsSummary } from '../../types/logistics';
import {
  fetchAccessRequests,
  approveAccessRequest,
  rejectAccessRequest
} from '../../services/supabase';
import { TruckLoading } from '../common/TruckLoading';

interface AccessRequestsViewProps {
  onNavigate?: (route: string) => void;
  onRefreshCount?: () => void;
}

export const AccessRequestsView: React.FC<AccessRequestsViewProps> = ({
  onNavigate,
  onRefreshCount
}) => {
  const { user: currentAdmin, isAdmin } = useAuth();

  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [summary, setSummary] = useState<AccessRequestsSummary>({
    pending: 0,
    approved: 0,
    rejected: 0,
    total: 0
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters & Search
  const [statusFilter, setStatusFilter] = useState<'All' | AccessRequestStatus>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selected Request for Modal
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null);
  const [reviewMode, setReviewMode] = useState<'details' | 'confirm-approve' | 'confirm-reject'>('details');
  const [adminNoteInput, setAdminNoteInput] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [actionResult, setActionResult] = useState<{
    success: boolean;
    message: string;
    tempPassword?: string | null;
    provisioningStatus?: string | null;
  } | null>(null);

  // Copied password state
  const [copiedPass, setCopiedPass] = useState<boolean>(false);

  const loadRequests = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    else setRefreshing(true);
    setErrorMsg(null);

    try {
      const res = await fetchAccessRequests();
      if (res.success) {
        setRequests(res.requests);
        setSummary(res.summary);
        if (onRefreshCount) onRefreshCount();
      } else {
        setErrorMsg(res.error || 'Failed to fetch access requests.');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error communicating with access requests service.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadRequests();
    }
  }, [isAdmin]);

  // Filtered requests list
  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      // Filter by status tab
      if (statusFilter !== 'All' && req.status !== statusFilter) {
        return false;
      }
      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = req.full_name?.toLowerCase().includes(q);
        const matchEmail = req.corporate_email?.toLowerCase().includes(q);
        const matchRole = req.requested_role?.toLowerCase().includes(q);
        const matchNotes = req.access_notes?.toLowerCase().includes(q);
        return matchName || matchEmail || matchRole || matchNotes;
      }
      return true;
    });
  }, [requests, statusFilter, searchQuery]);

  // Open review modal
  const handleOpenReview = (request: AccessRequest) => {
    setSelectedRequest(request);
    setReviewMode('details');
    setAdminNoteInput('');
    setActionResult(null);
    setCopiedPass(false);
  };

  const handleCloseModal = () => {
    setSelectedRequest(null);
    setReviewMode('details');
    setAdminNoteInput('');
    setActionResult(null);
    setCopiedPass(false);
  };

  // Execute approval
  const handleApprove = async () => {
    if (!selectedRequest) return;
    setActionLoading(true);
    setActionResult(null);

    try {
      const res = await approveAccessRequest(selectedRequest.id, adminNoteInput);
      if (res.success && res.request) {
        setActionResult({
          success: true,
          message: res.message || 'Access request approved successfully.',
          tempPassword: res.temporary_password,
          provisioningStatus: res.provisioning_status
        });
        setSelectedRequest(res.request);
        // Refresh local requests list
        loadRequests(true);
      } else {
        setActionResult({
          success: false,
          message: res.error || res.message || 'Failed to approve request.'
        });
      }
    } catch (err: any) {
      setActionResult({
        success: false,
        message: err.message || 'Approval execution failed.'
      });
    } finally {
      setActionLoading(false);
    }
  };

  // Execute rejection
  const handleReject = async () => {
    if (!selectedRequest) return;
    setActionLoading(true);
    setActionResult(null);

    try {
      const res = await rejectAccessRequest(selectedRequest.id, adminNoteInput);
      if (res.success && res.request) {
        setActionResult({
          success: true,
          message: res.message || 'Access request rejected successfully.'
        });
        setSelectedRequest(res.request);
        // Refresh local requests list
        loadRequests(true);
      } else {
        setActionResult({
          success: false,
          message: res.error || res.message || 'Failed to reject request.'
        });
      }
    } catch (err: any) {
      setActionResult({
        success: false,
        message: err.message || 'Rejection execution failed.'
      });
    } finally {
      setActionLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPass(true);
    setTimeout(() => setCopiedPass(false), 2000);
  };

  // Format date helper
  const formatDate = (isoString?: string | null) => {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoString;
    }
  };

  // Relative time helper
  const formatRelativeTime = (isoString?: string | null) => {
    if (!isoString) return '';
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours < 1) {
        const diffMins = Math.max(1, Math.floor(diffMs / (1000 * 60)));
        return `${diffMins}m ago`;
      }
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch {
      return '';
    }
  };

  // Role Pill Styler
  const getRoleBadge = (role: string) => {
    const norm = role.toLowerCase().replace(/[\s_-]+/g, '');
    if (norm === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/15 text-purple-700 border border-purple-200">
          <ShieldCheck className="w-3 h-3 text-purple-600" />
          Admin
        </span>
      );
    }
    if (norm === 'operations' || norm === 'ops') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-700 border border-blue-200">
          Operations
        </span>
      );
    }
    if (norm === 'dispatcher' || norm === 'dispatch') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 border border-amber-200">
          Dispatcher
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 border border-emerald-200">
        Customer Support
      </span>
    );
  };

  // Status Badge Styler
  const getStatusBadge = (status: AccessRequestStatus) => {
    if (status === 'Pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          Pending Review
        </span>
      );
    }
    if (status === 'Approved') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300">
          <Check className="w-3 h-3 text-emerald-600" />
          Approved
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-300">
        <X className="w-3 h-3 text-rose-600" />
        Rejected
      </span>
    );
  };

  // Non-admin check
  if (!isAdmin) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 max-w-md mx-auto my-12 space-y-4 shadow-sm">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Access Restricted</h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          Access Requests & Provisioning is restricted exclusively to System Administrators.
        </p>
        <button
          onClick={() => onNavigate && onNavigate('dashboard')}
          className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // Check if current reviewing admin is the applicant
  const isSelfRequest = (req: AccessRequest | null) => {
    if (!req || !currentAdmin?.email) return false;
    return req.corporate_email.toLowerCase() === currentAdmin.email.toLowerCase();
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-blue-600 uppercase tracking-wider mb-1">
            <Shield className="w-3.5 h-3.5" />
            <span>Admin Governance & Identity Provisioning</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            <span>Access Requests</span>
            {summary.pending > 0 && (
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-500 text-white animate-pulse">
                {summary.pending} Pending
              </span>
            )}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Review, validate, approve, or reject account access requests submitted via the Control Tower registration gateway.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => loadRequests(true)}
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            title="Refresh access requests"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-blue-600' : 'text-slate-500'}`} />
            <span>Refresh</span>
          </button>
          {onNavigate && (
            <button
              onClick={() => onNavigate('user-management')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors shadow-sm cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-cyan-400" />
              <span>User Management</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pending Requests */}
        <div
          onClick={() => setStatusFilter('Pending')}
          className={`p-4 rounded-xl border transition-all cursor-pointer shadow-sm ${
            statusFilter === 'Pending'
              ? 'bg-amber-50/90 border-amber-300 ring-2 ring-amber-400/30'
              : 'bg-white border-slate-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pending Requests</span>
            <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{summary.pending}</span>
            {summary.pending > 0 && (
              <span className="text-[11px] font-medium text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full">
                Action required
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Awaiting administrator review</div>
        </div>

        {/* Total Requests */}
        <div
          onClick={() => setStatusFilter('All')}
          className={`p-4 rounded-xl border transition-all cursor-pointer shadow-sm ${
            statusFilter === 'All'
              ? 'bg-blue-50/90 border-blue-300 ring-2 ring-blue-400/30'
              : 'bg-white border-slate-200 hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total Requests</span>
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{summary.total}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">All-time submitted applicants</div>
        </div>

        {/* Approved Requests */}
        <div
          onClick={() => setStatusFilter('Approved')}
          className={`p-4 rounded-xl border transition-all cursor-pointer shadow-sm ${
            statusFilter === 'Approved'
              ? 'bg-emerald-50/90 border-emerald-300 ring-2 ring-emerald-400/30'
              : 'bg-white border-slate-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Approved</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{summary.approved}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Provisioned into system profiles</div>
        </div>

        {/* Rejected Requests */}
        <div
          onClick={() => setStatusFilter('Rejected')}
          className={`p-4 rounded-xl border transition-all cursor-pointer shadow-sm ${
            statusFilter === 'Rejected'
              ? 'bg-rose-50/90 border-rose-300 ring-2 ring-rose-400/30'
              : 'bg-white border-slate-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Rejected</span>
            <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{summary.rejected}</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Declined access requests</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 ${
                statusFilter === tab
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  statusFilter === tab ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                }`}
              >
                {tab === 'All'
                  ? summary.total
                  : tab === 'Pending'
                  ? summary.pending
                  : tab === 'Approved'
                  ? summary.approved
                  : summary.rejected}
              </span>
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, or role..."
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 placeholder-slate-400"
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
      </div>

      {/* Error alert */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-semibold">Error: </span>
            {errorMsg}
          </div>
          <button
            onClick={() => loadRequests()}
            className="text-xs text-rose-700 hover:text-rose-900 underline font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Requests Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <TruckLoading 
            message="Loading Access Requests..."
            subMessage="Synchronizing user access requests and authorization status from Supabase"
          />
        ) : filteredRequests.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <h4 className="text-sm font-semibold text-slate-800">No Access Requests Found</h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery
                ? `No requests matching "${searchQuery}". Try clearing search.`
                : statusFilter !== 'All'
                ? `No requests currently marked as "${statusFilter}".`
                : 'No access requests have been submitted yet.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Applicant</th>
                  <th className="py-3 px-4">Requested Role</th>
                  <th className="py-3 px-4">Submitted Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Review Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequests.map((req) => (
                  <tr
                    key={req.id}
                    className="hover:bg-slate-50/60 transition-colors group cursor-pointer"
                    onClick={() => handleOpenReview(req)}
                  >
                    {/* Applicant */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs uppercase shrink-0">
                          {req.full_name?.charAt(0) || 'U'}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition-colors">
                            {req.full_name}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                            <Mail className="w-3 h-3 text-slate-400" />
                            <span>{req.corporate_email}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Requested Role */}
                    <td className="py-3.5 px-4">{getRoleBadge(req.requested_role)}</td>

                    {/* Submitted Date */}
                    <td className="py-3.5 px-4">
                      <div className="text-slate-900 font-medium">{formatDate(req.created_at)}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {formatRelativeTime(req.created_at)}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-4">{getStatusBadge(req.status)}</td>

                    {/* Action */}
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenReview(req);
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-sm cursor-pointer ${
                          req.status === 'Pending'
                            ? 'btn-primary-animated bg-blue-600 hover:bg-blue-700 text-white'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{req.status === 'Pending' ? 'Review & Decide' : 'View Details'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Review Details & Action Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Access Request Details</h3>
                  <div className="text-[11px] font-mono text-slate-500">ID: {selectedRequest.id}</div>
                </div>
              </div>
              <button
                onClick={handleCloseModal}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 overflow-y-auto text-xs">
              {/* Action Result Notice */}
              {actionResult && (
                <div
                  className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${
                    actionResult.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {actionResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1.5 flex-1">
                    <div className="font-semibold">{actionResult.message}</div>
                    {actionResult.provisioningStatus && (
                      <div className="text-[11px] font-mono">
                        Provisioning status: <span className="font-bold">{actionResult.provisioningStatus}</span>
                      </div>
                    )}
                    {actionResult.tempPassword && (
                      <div className="mt-2 p-2.5 rounded-lg bg-emerald-100/70 border border-emerald-300 space-y-1">
                        <div className="text-[10px] uppercase font-bold text-emerald-900 tracking-wider">
                          Temporary Credentials Provisioned
                        </div>
                        <div className="flex items-center justify-between font-mono font-bold text-xs text-emerald-950">
                          <span>{actionResult.tempPassword}</span>
                          <button
                            onClick={() => copyToClipboard(actionResult.tempPassword!)}
                            className="flex items-center gap-1 text-[11px] px-2 py-0.5 bg-emerald-600 text-white rounded hover:bg-emerald-700 cursor-pointer"
                          >
                            {copiedPass ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            <span>{copiedPass ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <div className="text-[10px] text-emerald-700">
                          Provide this temporary password securely to the user for their initial sign-in.
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Applicant Card */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Applicant Profile
                    </div>
                    <div className="text-sm font-bold text-slate-900 mt-0.5">{selectedRequest.full_name}</div>
                    <div className="text-slate-600 font-mono mt-0.5 flex items-center gap-1">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span>{selectedRequest.corporate_email}</span>
                    </div>
                  </div>
                  <div>{getStatusBadge(selectedRequest.status)}</div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/80">
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Requested Role
                    </div>
                    <div className="mt-1">{getRoleBadge(selectedRequest.requested_role)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Submitted Date
                    </div>
                    <div className="mt-1 text-slate-700 font-medium">
                      {formatDate(selectedRequest.created_at)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Access Notes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Access Notes / Stated Purpose
                </label>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed min-h-[50px]">
                  {selectedRequest.access_notes ? (
                    selectedRequest.access_notes
                  ) : (
                    <span className="text-slate-400 italic">No additional notes provided by applicant.</span>
                  )}
                </div>
              </div>

              {/* Audit Section (If reviewed) */}
              {selectedRequest.status !== 'Pending' && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Review Audit Trail
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      <span className="text-slate-400">Reviewed By: </span>
                      <span className="font-mono font-medium">{selectedRequest.reviewed_by || 'Admin'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400">Reviewed At: </span>
                      <span className="font-medium">{formatDate(selectedRequest.reviewed_at)}</span>
                    </div>
                  </div>
                  {selectedRequest.admin_notes && (
                    <div className="pt-2 border-t border-slate-200/70">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Admin Decision Note</span>
                      <span className="text-slate-800 italic">{selectedRequest.admin_notes}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Confirmation States for Pending Requests */}
              {selectedRequest.status === 'Pending' && (
                <>
                  {isSelfRequest(selectedRequest) ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[11px] flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>Security Policy: Administrators cannot approve or reject their own access requests.</span>
                    </div>
                  ) : reviewMode === 'confirm-approve' ? (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                      <div className="flex items-center gap-2 text-emerald-900 font-bold">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Confirm Access Approval</span>
                      </div>
                      <p className="text-emerald-800 leading-relaxed">
                        Are you sure you want to approve access for{' '}
                        <strong className="text-emerald-950 font-bold">{selectedRequest.full_name}</strong> as{' '}
                        <strong className="text-emerald-950 font-bold">{selectedRequest.requested_role}</strong>?
                        This will automatically provision their user account in Supabase Auth and assign their RBAC profile.
                      </p>
                      <div>
                        <label className="block text-emerald-900 font-semibold mb-1">
                          Admin Notes (Optional)
                        </label>
                        <input
                          type="text"
                          value={adminNoteInput}
                          onChange={(e) => setAdminNoteInput(e.target.value)}
                          placeholder="e.g. Identity verified via enterprise directory."
                          className="w-full px-3 py-1.5 text-xs bg-white border border-emerald-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-slate-900"
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={handleApprove}
                          disabled={actionLoading}
                          className="flex-1 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-sm cursor-pointer disabled:opacity-50"
                        >
                          {actionLoading ? 'Provisioning Account...' : 'Confirm & Approve Access'}
                        </button>
                        <button
                          onClick={() => setReviewMode('details')}
                          disabled={actionLoading}
                          className="py-2 px-3 rounded-lg bg-white border border-emerald-300 text-emerald-800 font-semibold text-xs hover:bg-emerald-100/50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : reviewMode === 'confirm-reject' ? (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                      <div className="flex items-center gap-2 text-rose-900 font-bold">
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Confirm Request Rejection</span>
                      </div>
                      <p className="text-rose-800 leading-relaxed">
                        Are you sure you want to reject the access request from{' '}
                        <strong className="text-rose-950 font-bold">{selectedRequest.full_name}</strong>?
                      </p>
                      <div>
                        <label className="block text-rose-900 font-semibold mb-1">
                          Rejection Reason / Admin Notes
                        </label>
                        <input
                          type="text"
                          value={adminNoteInput}
                          onChange={(e) => setAdminNoteInput(e.target.value)}
                          placeholder="e.g. Corporate domain not recognized, please reapply with sponsor."
                          className="w-full px-3 py-1.5 text-xs bg-white border border-rose-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-rose-500/20 text-slate-900"
                        />
                      </div>
                      <div className="flex items-center gap-2 pt-2">
                        <button
                          onClick={handleReject}
                          disabled={actionLoading}
                          className="flex-1 py-2 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs shadow-sm cursor-pointer disabled:opacity-50"
                        >
                          {actionLoading ? 'Rejecting...' : 'Confirm Rejection'}
                        </button>
                        <button
                          onClick={() => setReviewMode('details')}
                          disabled={actionLoading}
                          className="py-2 px-3 rounded-lg bg-white border border-rose-300 text-rose-800 font-semibold text-xs hover:bg-rose-100/50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={handleCloseModal}
                className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>

              {selectedRequest.status === 'Pending' && reviewMode === 'details' && !isSelfRequest(selectedRequest) && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setReviewMode('confirm-reject');
                      setAdminNoteInput('');
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-rose-300 text-rose-700 font-semibold text-xs hover:bg-rose-50 cursor-pointer shadow-sm"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                  <button
                    onClick={() => {
                      setReviewMode('confirm-approve');
                      setAdminNoteInput('');
                    }}
                    className="btn-primary-animated flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer shadow-sm"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve Access</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
