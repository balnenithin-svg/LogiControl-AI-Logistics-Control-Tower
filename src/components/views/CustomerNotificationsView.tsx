import React, { useState, useEffect } from 'react';
import {
  Bell,
  BellRing,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Send,
  Eye,
  RefreshCw,
  Search,
  Filter,
  Mail,
  MessageSquare,
  ShieldAlert,
  Bot,
  Database,
  Info,
  Check,
  X,
  FileText,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  CustomerNotification,
  NotificationSummary,
  NotificationStatus
} from '../../types/logistics';
import {
  fetchNotificationCandidates,
  fetchNotificationHistory,
  approveNotificationRecord,
  simulateSendNotificationRecord
} from '../../services/supabase';
import { TruckLoading } from '../common/TruckLoading';

interface CustomerNotificationsViewProps {
  onOpenAIAssistantWithQuery?: (query: string) => void;
}

export const CustomerNotificationsView: React.FC<CustomerNotificationsViewProps> = ({
  onOpenAIAssistantWithQuery
}) => {
  const { role, isAdmin, isOperations } = useAuth();
  const canManageNotifications = isAdmin || isOperations;

  const [candidates, setCandidates] = useState<CustomerNotification[]>([]);
  const [history, setHistory] = useState<CustomerNotification[]>([]);
  const [summary, setSummary] = useState<NotificationSummary | null>(null);
  const [providerNotice, setProviderNotice] = useState<string>(
    'Simulated Gateway (LogiControl Internal Telemetry Gateway) – No live third-party email/SMS provider credentials configured in environment. Dispatches operate in safe simulated mode with zero external messages sent.'
  );

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedFilter, setSelectedFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'candidates' | 'history'>('candidates');

  // Preview Modal State
  const [previewNotification, setPreviewNotification] = useState<CustomerNotification | null>(null);
  const [previewChannel, setPreviewChannel] = useState<'Email' | 'SMS'>('Email');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);

  // Load candidates and history from server API
  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const resp = await fetchNotificationCandidates();
      if (resp.success) {
        setCandidates(resp.candidates || []);
        setSummary(resp.summary);
        if (resp.providerStatus?.notice) {
          setProviderNotice(resp.providerStatus.notice);
        }
      }

      const histResp = await fetchNotificationHistory();
      if (histResp.success) {
        setHistory(histResp.history || []);
      }
    } catch (err: any) {
      console.error('Failed to load notifications:', err);
      setError(err.message || 'Failed to load exception notification candidates.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle Approve
  const handleApprove = async (notif: CustomerNotification) => {
    if (!canManageNotifications) return;
    setActionLoadingId(notif.id);
    setActionSuccessMessage(null);
    try {
      const res = await approveNotificationRecord(notif.id);
      if (res.success && res.notification) {
        setCandidates(prev => prev.map(c => c.id === notif.id ? res.notification! : c));
        if (previewNotification && previewNotification.id === notif.id) {
          setPreviewNotification(res.notification);
        }
        setActionSuccessMessage(`Order ${notif.orderId} notification approved for simulated dispatch.`);
        setTimeout(() => setActionSuccessMessage(null), 3000);
      } else {
        alert(res.error || 'Failed to approve notification.');
      }
    } catch (err: any) {
      alert(err.message || 'Error executing approval.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Handle Simulate Send
  const handleSimulateSend = async (notif: CustomerNotification) => {
    if (!canManageNotifications) return;
    setActionLoadingId(notif.id);
    setActionSuccessMessage(null);
    try {
      const res = await simulateSendNotificationRecord(notif.id);
      if (res.success && res.notification) {
        const updated = res.notification;
        setCandidates(prev => prev.map(c => c.id === notif.id ? updated : c));
        setHistory(prev => [updated, ...prev.filter(h => h.id !== notif.id)]);
        if (previewNotification && previewNotification.id === notif.id) {
          setPreviewNotification(updated);
        }
        setActionSuccessMessage(`Safely simulated ${updated.channel} dispatch for Order ${updated.orderId} (Status: Sent Simulated).`);
        setTimeout(() => setActionSuccessMessage(null), 3500);
      } else {
        alert(res.error || 'Failed to simulate dispatch.');
      }
    } catch (err: any) {
      alert(err.message || 'Error simulating dispatch.');
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filter candidates
  const filteredCandidates = candidates.filter(notif => {
    // Search
    const matchesSearch =
      notif.orderId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notif.recipientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      notif.exceptionType.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (notif.details && notif.details.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (selectedFilter === 'pending') return notif.status === 'Pending Review' || notif.status === 'Draft';
    if (selectedFilter === 'approved') return notif.status === 'Approved';
    if (selectedFilter === 'simulated') return notif.status === 'Sent (Simulated)' || notif.status === 'Simulated';
    if (selectedFilter === 'high_risk') return notif.riskLevel === 'High' || notif.riskLevel === 'Critical';
    if (selectedFilter === 'delay') return notif.exceptionType === 'Delivery Delay';

    return true;
  });

  // Risk badge color
  const getRiskBadge = (risk: string) => {
    switch (risk) {
      case 'Critical':
      case 'High':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'Medium':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  // Status badge color
  const getStatusBadge = (status: NotificationStatus) => {
    switch (status) {
      case 'Approved':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Sent (Simulated)':
      case 'Simulated':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Sent':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Failed':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'Pending Review':
      default:
        return 'bg-amber-100 text-amber-800 border-amber-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-amber-500" />
            <h2 className="text-xl font-bold text-slate-900 tracking-tight">Customer Notification &amp; Exception Control</h2>
            <span className="text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-mono font-medium">
              Real Data Exceptions
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Automated customer notification system grounded in real database failure records, telemetry slowdowns, and ML delivery risk predictions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Sync Exceptions</span>
          </button>
        </div>
      </div>

      {/* Provider Status Alert Banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-3 shadow-xs">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-amber-900">Provider Status: Simulated Gateway Mode</span>
            <span className="text-[10px] font-mono bg-amber-200/80 text-amber-900 px-1.5 py-0.2 rounded font-semibold">
              Safe Simulation
            </span>
          </div>
          <p className="text-[11px] text-amber-800 leading-relaxed">
            {providerNotice}
          </p>
        </div>
      </div>

      {/* Success banner if action just completed */}
      {actionSuccessMessage && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2 text-xs font-medium text-emerald-800 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionSuccessMessage}</span>
        </div>
      )}

      {/* KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Total Exceptions</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {summary?.totalExceptions ?? candidates.length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Real database records</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">High Risk</span>
            <ShieldAlert className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-bold text-rose-600 mt-2 font-mono">
            {summary?.highRiskCount ?? candidates.filter(c => c.riskLevel === 'High').length}
          </div>
          <div className="text-[10px] text-rose-600/80 mt-1">Vehicle / Damaged / ML Risk</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Delivery Delays</span>
            <Clock className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {summary?.delayedCount ?? candidates.filter(c => c.exceptionType === 'Delivery Delay').length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Active transit delays</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Pending Review</span>
            <FileText className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600 mt-2 font-mono">
            {summary?.pendingReviewCount ?? candidates.filter(c => c.status === 'Pending Review').length}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">Requires human review</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">Simulated Dispatches</span>
            <Send className="w-4 h-4 text-purple-500" />
          </div>
          <div className="text-2xl font-bold text-purple-600 mt-2 font-mono">
            {summary?.sentSimulatedCount ?? history.length}
          </div>
          <div className="text-[10px] text-purple-600/80 mt-1">Logged in Supabase</div>
        </div>
      </div>

      {/* Navigation Tabs (Candidates vs. History) */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('candidates')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'candidates'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Exception Candidates</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-slate-100 text-slate-600">
            {filteredCandidates.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'history'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-900'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Simulated Dispatch History</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono bg-purple-100 text-purple-700">
            {history.length}
          </span>
        </button>
      </div>

      {/* Candidates Tab Content */}
      {activeTab === 'candidates' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search by Order ID, Consignee, Issue..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {[
                { id: 'all', label: 'All' },
                { id: 'pending', label: 'Pending Review' },
                { id: 'approved', label: 'Approved' },
                { id: 'simulated', label: 'Simulated' },
                { id: 'high_risk', label: 'High Risk' },
                { id: 'delay', label: 'Delivery Delay' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setSelectedFilter(f.id)}
                  className={`px-2.5 py-1 text-xs rounded-lg transition-colors cursor-pointer shrink-0 ${
                    selectedFilter === f.id
                      ? 'bg-slate-900 text-white font-medium'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Table Container */}
          {isLoading ? (
            <TruckLoading 
              message="Scanning Exception Notifications..."
              subMessage="Analyzing delivery failure reasons and verified telemetry metrics from database"
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              {error ? (
              <div className="p-8 text-center space-y-3">
                <AlertTriangle className="w-6 h-6 text-rose-500 mx-auto" />
                <p className="text-xs text-rose-600 font-medium">{error}</p>
                <button
                  onClick={loadData}
                  className="btn-primary-animated px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
                >
                  Retry Scan
                </button>
              </div>
            ) : filteredCandidates.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <h4 className="text-sm font-bold text-slate-900">No Exception Candidates Matching Filters</h4>
                <p className="text-xs text-slate-500">All shipments in current view are either delivered or have no pending exceptions.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200 uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Order ID</th>
                      <th className="py-3 px-4">Recipient / Consignee</th>
                      <th className="py-3 px-4">Customer Contact</th>
                      <th className="py-3 px-4">Exception Type</th>
                      <th className="py-3 px-4">Risk Level</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredCandidates.map(notif => (
                      <tr key={notif.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          {notif.orderId}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">
                          {notif.recipientName}
                        </td>
                        <td className="py-3 px-4">
                          {notif.contactAvailable && notif.recipientContact !== 'Not available' ? (
                            <span className="font-mono text-[11px] text-slate-700">{notif.recipientContact}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                              Not available
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                            {notif.exceptionType}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${getRiskBadge(notif.riskLevel)}`}>
                            {notif.riskLevel}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusBadge(notif.status)}`}>
                            {notif.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                          {/* Preview button */}
                          <button
                            onClick={() => {
                              setPreviewNotification(notif);
                              setPreviewChannel(notif.channel || 'Email');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                            title="Preview and review message content"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Preview</span>
                          </button>

                          {/* Approve button (Admin/Ops only) */}
                          {canManageNotifications && (notif.status === 'Pending Review' || notif.status === 'Draft') && (
                            <button
                              onClick={() => handleApprove(notif)}
                              disabled={actionLoadingId === notif.id || !notif.contactAvailable}
                              className={`btn-primary-animated inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                                notif.contactAvailable
                                  ? 'text-white bg-blue-600 hover:bg-blue-700'
                                  : 'text-slate-400 bg-slate-100 cursor-not-allowed'
                              }`}
                              title={notif.contactAvailable ? 'Approve for simulation' : 'Cannot approve: Customer contact not available in dataset'}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                          )}

                          {/* Simulate Send button (Admin/Ops only) */}
                          {canManageNotifications && (notif.status === 'Approved') && (
                            <button
                              onClick={() => handleSimulateSend(notif)}
                              disabled={actionLoadingId === notif.id || !notif.contactAvailable}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                                notif.contactAvailable
                                  ? 'text-white bg-purple-600 hover:bg-purple-700 shadow-xs'
                                  : 'text-slate-400 bg-slate-100 cursor-not-allowed'
                              }`}
                              title={notif.contactAvailable ? 'Execute safe simulated dispatch' : 'Cannot simulate: Customer contact not available in dataset'}
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Simulate Send</span>
                            </button>
                          )}

                          {/* Ask RAG Context */}
                          {onOpenAIAssistantWithQuery && (
                            <button
                              onClick={() => onOpenAIAssistantWithQuery(`What is the approved logistics SOP for handling shipment exception: "${notif.details || notif.exceptionType}"?`)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                              title="Ask AI Assistant about SOP operational resolution"
                            >
                              <Bot className="w-3.5 h-3.5" />
                              <span>SOP</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </div>
          )}
        </div>
      )}

      {/* History Tab Content */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          {history.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Clock className="w-8 h-8 text-slate-300 mx-auto" />
              <h4 className="text-sm font-bold text-slate-900">No Simulated Dispatches in History</h4>
              <p className="text-xs text-slate-500">
                When you simulate sending approved notifications, records will appear here with timestamps and provider notices.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200 uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Dispatched At (UTC)</th>
                    <th className="py-3 px-4">Order ID</th>
                    <th className="py-3 px-4">Recipient</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Channel</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Simulation Gateway Notice</th>
                    <th className="py-3 px-4 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {item.sentAt ? new Date(item.sentAt).toLocaleString() : 'Recent'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {item.orderId}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {item.recipientName}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-600">
                        {item.recipientContact}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                          {item.channel === 'Email' ? <Mail className="w-3.5 h-3.5 text-blue-500" /> : <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />}
                          {item.channel}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusBadge(item.status)}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-500 max-w-xs truncate">
                        {item.simulationProviderInfo}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => {
                            setPreviewNotification(item);
                            setPreviewChannel(item.channel || 'Email');
                          }}
                          className="px-2 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Preview Modal */}
      {previewNotification && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Notification Preview &amp; Review – Order {previewNotification.orderId}
                </h3>
              </div>
              <button
                onClick={() => setPreviewNotification(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Disclaimer Notice */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-[11px] text-amber-800 flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Safe Simulation Mode:</strong> LogiControl is operating without a third-party gateway. Dispatches are strictly simulated and recorded to Supabase history.
                </span>
              </div>

              {/* Verified Grounding Provenance */}
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                    <Database className="w-3.5 h-3.5 text-blue-600" />
                    Verified Dataset Grounding: {previewNotification.groundingData?.dataset || 'public.orders_logistics'}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${getRiskBadge(previewNotification.riskLevel)}`}>
                    Risk Level: {previewNotification.riskLevel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 font-mono">
                  <div><strong>Exception:</strong> {previewNotification.exceptionType}</div>
                  <div><strong>Status:</strong> {previewNotification.status}</div>
                  <div><strong>Recipient:</strong> {previewNotification.recipientName}</div>
                  <div>
                    <strong>Contact:</strong>{' '}
                    {previewNotification.contactAvailable ? (
                      <span className="text-blue-700">{previewNotification.recipientContact}</span>
                    ) : (
                      <span className="text-rose-600 font-semibold">Not available in dataset</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Channel Selector Tab */}
              <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
                <button
                  onClick={() => setPreviewChannel('Email')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    previewChannel === 'Email'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email Channel Preview</span>
                </button>
                <button
                  onClick={() => setPreviewChannel('SMS')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    previewChannel === 'SMS'
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>SMS Channel Preview</span>
                </button>
              </div>

              {/* Message Content Render */}
              {previewChannel === 'Email' ? (
                <div className="space-y-2">
                  <div className="text-xs bg-slate-100 p-2 rounded-lg border border-slate-200 font-mono">
                    <span className="text-slate-500">Subject: </span>
                    <strong className="text-slate-900">{previewNotification.subject}</strong>
                  </div>
                  <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-[11px] whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
                    {previewNotification.messageBody}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs text-slate-500">SMS Body (Standard Mobile Display):</div>
                  <div className="bg-slate-900 text-slate-100 p-4 rounded-xl font-mono text-[12px] leading-relaxed">
                    {previewNotification.smsBody}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Character Count: {previewNotification.smsBody?.length || 0} / 160
                  </div>
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between p-4 border-t border-slate-200 bg-slate-50">
              <div className="text-[11px] text-slate-500">
                Idempotency Key: <code className="font-mono">{previewNotification.idempotencyKey.slice(0, 12)}...</code>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPreviewNotification(null)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                >
                  Close
                </button>

                {/* Approve Button */}
                {canManageNotifications && (previewNotification.status === 'Pending Review' || previewNotification.status === 'Draft') && (
                  <button
                    onClick={() => handleApprove(previewNotification)}
                    disabled={actionLoadingId === previewNotification.id || !previewNotification.contactAvailable}
                    className={`btn-primary-animated flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      previewNotification.contactAvailable
                        ? 'text-white bg-blue-600 hover:bg-blue-700'
                        : 'text-slate-400 bg-slate-200 cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve Notification</span>
                  </button>
                )}

                {/* Simulate Send Button */}
                {canManageNotifications && (previewNotification.status === 'Approved') && (
                  <button
                    onClick={() => handleSimulateSend(previewNotification)}
                    disabled={actionLoadingId === previewNotification.id || !previewNotification.contactAvailable}
                    className={`btn-primary-animated flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      previewNotification.contactAvailable
                        ? 'text-white bg-purple-600 hover:bg-purple-700 shadow-xs'
                        : 'text-slate-400 bg-slate-200 cursor-not-allowed'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Execute Safe Simulation</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
