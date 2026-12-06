import React from 'react';
import { ShieldAlert, ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { UserRole } from '../../types/logistics';

interface AccessDeniedViewProps {
  attemptedRoute: string;
  currentRole: UserRole;
  onNavigateHome: () => void;
  requiredRoles?: UserRole[];
}

export const AccessDeniedView: React.FC<AccessDeniedViewProps> = ({
  attemptedRoute,
  currentRole,
  onNavigateHome,
  requiredRoles
}) => {
  const roleDisplay = currentRole ? currentRole.replace('_', ' ') : 'unauthorized';

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="max-w-lg w-full bg-white rounded-2xl border border-rose-200/90 shadow-lg p-8 text-center space-y-6">
        {/* Warning Icon Badge */}
        <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
          <ShieldAlert className="w-8 h-8 text-rose-600" />
        </div>

        {/* Title & Status */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold bg-rose-100 text-rose-800 border border-rose-200">
            <Lock className="w-3.5 h-3.5" />
            <span>403 FORBIDDEN — ACCESS DENIED</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Unauthorized Module Access
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
            You do not have permission to access the <span className="font-mono font-bold text-slate-900">"{attemptedRoute}"</span> module. Strict Role-Based Access Control (RBAC) policies prohibit unauthorized navigation across operational divisions.
          </p>
        </div>

        {/* Role Diagnostic Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-left space-y-2.5">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <span className="text-slate-500 font-medium">Your Active Role:</span>
            <span className="font-semibold capitalize px-2 py-0.5 rounded bg-slate-200/80 text-slate-800 font-mono">
              {roleDisplay}
            </span>
          </div>

          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <span className="text-slate-500 font-medium">Requested Route:</span>
            <span className="font-mono font-semibold text-rose-700">
              /{attemptedRoute}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">RBAC Security Policy:</span>
            <span className="text-emerald-700 font-medium flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Role Isolation Enforced
            </span>
          </div>
        </div>

        {/* Helpful Explanation */}
        <p className="text-[11px] text-slate-400 leading-normal">
          Manual URL tampering, hash modification, or direct API invocations outside of your assigned role privileges are strictly logged and blocked. Please return to your authorized dashboard.
        </p>

        {/* Navigation Action */}
        <div className="pt-2 flex justify-center">
          <button
            onClick={onNavigateHome}
            className="btn-primary-animated flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Authorized Dashboard</span>
          </button>
        </div>
      </div>
    </div>
  );
};
