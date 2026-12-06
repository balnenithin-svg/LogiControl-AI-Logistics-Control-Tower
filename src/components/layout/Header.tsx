import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  Bell,
  Database,
  Bot,
  User,
  ShieldCheck,
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  Settings,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/logistics';
import { getSupabaseCredentials, fetchPendingAccessRequestsCount } from '../../services/supabase';

interface HeaderProps {
  onOpenAI: () => void;
  onOpenSettings: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onLogout?: () => void;
  onOpenProfile?: () => void;
  onNavigateToAccessRequests?: () => void;
  pendingRequestsCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenAI,
  onOpenSettings,
  searchQuery,
  onSearchChange,
  onLogout,
  onOpenProfile,
  onNavigateToAccessRequests,
  pendingRequestsCount: propPendingCount
}) => {
  const { user, role, isAdmin, switchRole, signOut } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const effectivePendingCount = propPendingCount ?? 0;

  const profileButtonRef = useRef<HTMLButtonElement | null>(null);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const notificationsButtonRef = useRef<HTMLButtonElement | null>(null);
  const notificationsMenuRef = useRef<HTMLDivElement | null>(null);

  const [menuPosition, setMenuPosition] = useState<{
    top?: number;
    bottom?: number;
    right: number;
    maxHeight: number;
    placement: 'bottom' | 'top';
  } | null>(null);

  const updateMenuPosition = () => {
    if (!profileButtonRef.current) return;
    const rect = profileButtonRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const right = Math.max(16, window.innerWidth - rect.right);

    // If space below is at least 340px or greater than space above, place below; otherwise place above
    if (spaceBelow >= 360 || spaceBelow >= spaceAbove) {
      setMenuPosition({
        top: rect.bottom + 8,
        right,
        maxHeight: Math.min(520, Math.max(260, spaceBelow)),
        placement: 'bottom'
      });
    } else {
      setMenuPosition({
        bottom: window.innerHeight - rect.top + 8,
        right,
        maxHeight: Math.min(520, Math.max(260, spaceAbove)),
        placement: 'top'
      });
    }
  };

  useEffect(() => {
    if (!showProfileMenu) return;
    updateMenuPosition();

    const handleResizeOrScroll = () => {
      updateMenuPosition();
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(target) &&
        profileButtonRef.current &&
        !profileButtonRef.current.contains(target)
      ) {
        setShowProfileMenu(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowProfileMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResizeOrScroll);
    window.addEventListener('scroll', handleResizeOrScroll, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
    };
  }, [showProfileMenu]);

  useEffect(() => {
    if (!showNotifications) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        notificationsMenuRef.current &&
        !notificationsMenuRef.current.contains(target) &&
        notificationsButtonRef.current &&
        !notificationsButtonRef.current.contains(target)
      ) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showNotifications]);

  const { url } = getSupabaseCredentials();
  const isSupabaseConfigured = !!url;

  const rolesList: { id: UserRole; label: string; desc: string }[] = [
    { id: 'admin', label: 'Admin', desc: 'Full CRUD & management' },
    { id: 'operations', label: 'Operations Team', desc: 'View-only operations & delay metrics' },
    { id: 'dispatcher', label: 'Dispatcher', desc: 'View-only fleet, bike routes & orders' },
    { id: 'customer_support', label: 'Customer Support', desc: 'View-only track order & recipient details' }
  ];

  const handleLogout = async () => {
    setShowProfileMenu(false);
    await signOut();
    if (onLogout) onLogout();
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200/90 px-6 flex items-center justify-between relative z-40 select-none">
      {/* Search Input */}
      <div className="flex items-center gap-3 w-96">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search orders, recipients, cities, bikes..."
            className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 placeholder-slate-400"
          />
        </div>
      </div>

      {/* Header Actions */}
      <div className="flex items-center gap-3">
        {/* Supabase Connection Status Badge */}
        <button
          onClick={onOpenSettings}
          className={`flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
            isSupabaseConfigured
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
          }`}
          title="Click to configure Supabase URL & keys"
        >
          <Database className="w-3.5 h-3.5 text-current" />
          <span className="font-medium text-[11px]">
            {isSupabaseConfigured ? 'Supabase Connected' : 'Supabase (Local Sync)'}
          </span>
          <span className={`w-1.5 h-1.5 rounded-full ${isSupabaseConfigured ? 'bg-emerald-500' : 'bg-blue-500'}`} />
        </button>

        {/* AI Assistant Quick Button */}
        <button
          onClick={onOpenAI}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg border border-blue-200 transition-colors cursor-pointer"
        >
          <Bot className="w-3.5 h-3.5" />
          <span>AI Assistant</span>
        </button>

        {/* Admin Notification Indicator for Pending Access Requests */}
        {isAdmin && effectivePendingCount > 0 && (
          <button
            onClick={onNavigateToAccessRequests}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 transition-all shadow-xs cursor-pointer animate-pulse"
            title={`${effectivePendingCount} pending access requests await administrator review`}
          >
            <UserCheck className="w-3.5 h-3.5 text-amber-600" />
            <span>
              {effectivePendingCount} {effectivePendingCount === 1 ? 'pending request' : 'pending requests'}
            </span>
          </button>
        )}

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            ref={notificationsButtonRef}
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors relative cursor-pointer"
            title="Operational Alerts"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
          </button>

          {showNotifications && (
            <div
              ref={notificationsMenuRef}
              className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                <span className="text-xs font-semibold text-slate-900">Operations Feed</span>
                <span className="text-[10px] text-slate-400">Live system events</span>
              </div>
              <div className="space-y-2 text-xs">
                {isAdmin && effectivePendingCount > 0 && (
                  <div
                    onClick={() => {
                      setShowNotifications(false);
                      if (onNavigateToAccessRequests) onNavigateToAccessRequests();
                    }}
                    className="p-2 rounded bg-amber-50 border border-amber-200 flex items-start gap-2 cursor-pointer hover:bg-amber-100/70 transition-colors"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <div className="font-semibold text-amber-900 flex items-center justify-between">
                        <span>Access Requests</span>
                        <span className="text-[10px] bg-amber-200 text-amber-800 px-1.5 py-0.2 rounded-full font-bold">
                          {effectivePendingCount} pending
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-700 mt-0.5">
                        New account requests awaiting administrator review.
                      </div>
                    </div>
                  </div>
                )}
                <div className="p-2 rounded bg-rose-50/80 border border-rose-100 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-rose-900">Late Risk: ORD-2024-105</div>
                    <div className="text-[11px] text-rose-700 mt-0.5">Stradone San Fermo detour in progress.</div>
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-50 border border-slate-100 flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium text-slate-900">Delivered: ORD-2024-101</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Recipient Matteo Ferrari signed digital POD.</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-slate-200" />

        {/* Profile Menu (Section 17: Profile, Settings, Logout) */}
        <div className="relative">
          <button
            ref={profileButtonRef}
            onClick={() => {
              const next = !showProfileMenu;
              setShowProfileMenu(next);
              if (next) {
                updateMenuPosition();
              }
            }}
            aria-expanded={showProfileMenu}
            aria-haspopup="true"
            className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-200 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center font-semibold text-xs overflow-hidden">
              {user?.avatar_url ? (
                <img src={user.avatar_url} alt={user.full_name} className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4" />
              )}
            </div>
            <div className="text-left hidden sm:block">
              <div className="text-xs font-semibold text-slate-900 leading-tight">
                {user?.full_name ? user.full_name.split(' ')[0] : 'User'}
              </div>
              <div className="text-[11px] text-blue-600 font-medium capitalize flex items-center gap-1">
                <span>{role ? role.replace('_', ' ') : 'Guest'}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </div>
            </div>
          </button>

          {/* Portaled Viewport-Aware Profile Dropdown Menu */}
          {showProfileMenu && typeof document !== 'undefined' && createPortal(
            <div
              ref={profileMenuRef}
              role="menu"
              aria-label="User Profile Menu"
              style={{
                position: 'fixed',
                ...(menuPosition?.top !== undefined ? { top: `${menuPosition.top}px` } : {}),
                ...(menuPosition?.bottom !== undefined ? { bottom: `${menuPosition.bottom}px` } : {}),
                right: menuPosition ? `${menuPosition.right}px` : '24px',
                maxHeight: menuPosition ? `${menuPosition.maxHeight}px` : '520px',
                zIndex: 99999
              }}
              className="w-72 bg-white border border-slate-200/90 rounded-xl shadow-2xl p-2 overflow-y-auto animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="px-3 py-2 border-b border-slate-100">
                <div className="text-xs font-semibold text-slate-900">{user?.full_name}</div>
                <div className="text-[11px] text-slate-400 font-mono truncate">{user?.email}</div>
                <div className="mt-1 flex items-center gap-1 text-[10px] text-blue-700 font-semibold uppercase font-mono">
                  <span>Role: {role}</span>
                </div>
              </div>

              {/* Menu Options (Section 17: Profile, Settings, Logout) */}
              <div className="py-1 border-b border-slate-100 space-y-0.5">
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    if (onOpenProfile) onOpenProfile();
                  }}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>Profile Overview</span>
                </button>

                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    onOpenSettings();
                  }}
                  className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-500" />
                  <span>Settings &amp; Supabase</span>
                </button>
              </div>

              {/* Role Evaluation Switcher - strictly restricted to Administrators */}
              {isAdmin ? (
                <div className="py-2 border-b border-slate-100">
                  <span className="px-3 text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1">
                    Evaluate View as Role:
                  </span>
                  <div className="space-y-0.5">
                    {rolesList.map((r) => {
                      const isSelected = role === r.id;
                      return (
                        <button
                          key={r.id}
                          onClick={() => {
                            switchRole(r.id);
                            setShowProfileMenu(false);
                          }}
                          className={`w-full text-left px-3 py-1.5 rounded-md text-xs transition-colors flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? 'bg-blue-50 text-blue-900 font-semibold'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <span className="capitalize">{r.label}</span>
                          {isSelected && <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="py-2.5 px-3 border-b border-slate-100 text-xs bg-slate-50/50">
                  <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-0.5">
                    Assigned Account Role
                  </span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-semibold text-slate-800 capitalize">
                      {role ? role.replace('_', ' ') : 'User'}
                    </span>
                    <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">
                      View Only
                    </span>
                  </div>
                </div>
              )}

              {/* Logout Option (Section 17: Fully Visible and Clickable) */}
              <div className="pt-1.5 pb-0.5">
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-semibold cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-600" />
                  <span>Logout</span>
                </button>
              </div>
            </div>,
            document.body
          )}
        </div>
      </div>
    </header>
  );
};
