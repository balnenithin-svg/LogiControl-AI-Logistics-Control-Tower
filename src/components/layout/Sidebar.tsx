import React from 'react';
import {
  LayoutDashboard,
  Package,
  Navigation,
  Activity,
  BarChart3,
  Users,
  FileText,
  FileCheck,
  Database,
  Settings,
  Shield,
  Bot,
  BellRing,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchPendingAccessRequestsCount } from '../../services/supabase';

export type NavPage =
  | 'dashboard'
  | 'user-management'
  | 'access-requests'
  | 'shipments'
  | 'tracking'
  | 'operations'
  | 'dispatcher'
  | 'analytics'
  | 'customers'
  | 'notifications'
  | 'reports'
  | 'data-management'
  | 'prediction'
  | 'documents'
  | 'settings';

interface SidebarProps {
  currentPage: NavPage;
  onSelectPage: (page: NavPage) => void;
  onOpenAI: () => void;
  onNavigateHome?: () => void;
  pendingRequestsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onSelectPage,
  onOpenAI,
  onNavigateHome,
  pendingRequestsCount: propPendingCount
}) => {
  const { role, isAdmin, isOperations, isDispatcher, isCustomerSupport } = useAuth();
  const effectivePendingCount = propPendingCount ?? 0;

  // Strict RBAC: Define which navigation items are visible based on the authenticated role
  const navItems: { id: NavPage; label: string; icon: React.ReactNode; show: boolean; badge?: number }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
      show: true // All roles see their customized dashboard
    },
    {
      id: 'user-management',
      label: 'User Management',
      icon: <Users className="w-4 h-4 text-cyan-400" />,
      show: isAdmin // ONLY available to Admin users
    },
    {
      id: 'access-requests',
      label: 'Access Requests',
      icon: <UserCheck className="w-4 h-4 text-amber-400" />,
      show: isAdmin, // ONLY available to Admin users
      badge: effectivePendingCount > 0 ? effectivePendingCount : undefined
    },
    {
      id: 'shipments',
      label: 'Shipments',
      icon: <Package className="w-4 h-4" />,
      show: true // All roles have shipments view (Admin CRUD, others read-only)
    },
    {
      id: 'tracking',
      label: 'Tracking',
      icon: <Navigation className="w-4 h-4" />,
      show: true // All roles have tracking view
    },
    {
      id: 'operations',
      label: 'Operations',
      icon: <Activity className="w-4 h-4" />,
      show: isAdmin || isOperations // Admin and Operations only
    },
    {
      id: 'dispatcher',
      label: isAdmin ? 'Fleet Dispatch' : 'Operations & Dispatch',
      icon: <Activity className="w-4 h-4" />,
      show: isAdmin || isDispatcher // Admin and Dispatcher only
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: <BarChart3 className="w-4 h-4" />,
      show: isAdmin || isOperations // Admin and Operations only
    },
    {
      id: 'customers',
      label: 'Customer Support',
      icon: <Users className="w-4 h-4" />,
      show: isAdmin || isCustomerSupport // Admin and Customer Support only
    },
    {
      id: 'prediction',
      label: 'Delivery Prediction',
      icon: <Shield className="w-4 h-4" />,
      show: isAdmin || isOperations // Admin and Operations only
    },
    {
      id: 'documents',
      label: 'Waybill & OCR',
      icon: <FileCheck className="w-4 h-4 text-emerald-400" />,
      show: true // Available to Admin, Operations, Dispatcher, Customer Support
    },
    {
      id: 'notifications',
      label: 'Customer Notifications',
      icon: <BellRing className="w-4 h-4 text-amber-400" />,
      show: true // Available to Admin, Operations, Dispatcher, Customer Support
    },
    {
      id: 'reports',
      label: 'Reports',
      icon: <FileText className="w-4 h-4" />,
      show: true // All roles have reports access
    },
    {
      id: 'data-management',
      label: 'Data Management',
      icon: <Database className="w-4 h-4" />,
      show: isAdmin // Admin only
    },
    {
      id: 'settings',
      label: 'Supabase & Settings',
      icon: <Settings className="w-4 h-4" />,
      show: true
    }
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-r border-slate-800 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/80">
        <div className="flex items-center gap-3.5">
          <img
            src="/logicontrol-logo.png"
            alt=""
            className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <h1 className="whitespace-nowrap text-[17px] sm:text-lg font-extrabold tracking-tight">
              <span className="text-white">LOGI</span><span className="text-cyan-400">CONTROL</span>
            </h1>
            <p className="text-[9px] sm:text-[10px] text-slate-300 font-medium leading-tight tracking-[0.06em] mt-1 uppercase">
              AI Logistics Control Tower
            </p>
          </div>
        </div>
      </div>

      {/* Role Pill Display in Sidebar */}
      <div className="px-4 py-3 mx-3 my-3 bg-slate-800/60 rounded-lg border border-slate-700/50">
        <div className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-1">
          Active Role
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-white capitalize">
            {role ? role.replace('_', ' ') : 'Guest'}
          </span>
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${
              isAdmin
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            }`}
          >
            {isAdmin ? 'Full CRUD' : 'View Only'}
          </span>
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-3 py-1">
          Operations Platform
        </div>
        {navItems
          .filter(item => item.show)
          .map(item => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectPage(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left ${
                  active
                    ? 'bg-blue-600 text-white font-semibold shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={active ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950 font-mono">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
      </nav>

      {/* AI Assistant Quick Launcher Card */}
      <div className="p-3 border-t border-slate-800">
        <button
          onClick={onOpenAI}
          className="w-full flex items-center justify-between p-2.5 rounded-lg bg-gradient-to-r from-blue-950 to-slate-800 border border-blue-800/40 text-left hover:border-blue-600/70 transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-blue-600/30 text-blue-400 group-hover:text-blue-300 transition-colors">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white leading-tight">AI Assistant</div>
              <div className="text-[10px] text-slate-400">Ask control tower</div>
            </div>
          </div>
          <span className="text-[10px] font-mono bg-blue-900/60 text-blue-300 px-1.5 py-0.5 rounded">
            Live
          </span>
        </button>

        {onNavigateHome && (
          <button
            onClick={onNavigateHome}
            className="w-full mt-2 py-1.5 px-2 text-[11px] text-slate-400 hover:text-white bg-slate-800/40 hover:bg-slate-800 rounded-md transition-colors text-center cursor-pointer font-medium"
          >
            ← View Public Website
          </button>
        )}

        <div className="mt-3 px-2 text-[10px] text-slate-400 flex items-center justify-between font-mono">
          <span>v2.4.0 Production</span>
          <span>Supabase Ready</span>
        </div>
      </div>
    </aside>
  );
};
