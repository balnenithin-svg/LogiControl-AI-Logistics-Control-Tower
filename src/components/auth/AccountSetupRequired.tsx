import React from 'react';
import { ShieldAlert, LogOut, Mail, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface AccountSetupRequiredProps {
  onRefresh?: () => void;
  accessStatus?: 'pending' | 'inactive' | 'unprovisioned';
}

export const AccountSetupRequired: React.FC<AccountSetupRequiredProps> = ({ onRefresh, accessStatus = 'unprovisioned' }) => {
  const { user, signOut } = useAuth();
  const isInactive = accessStatus === 'inactive';
  const isPending = accessStatus === 'pending';

  const title = isInactive
    ? 'Account Inactive'
    : isPending
      ? 'Pending Admin Approval'
      : 'Account Setup Required';
  const summary = isInactive
    ? 'This account is inactive. Dashboard access is disabled; contact an authorized Administrator for help.'
    : isPending
      ? 'Your Google account is authenticated, but LogiControl access is pending. An authorized Administrator must assign and activate your role before you can continue.'
      : 'Your account is authenticated, but no valid operational role is active yet. An authorized Administrator must provision access before you can continue.';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-amber-100 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto shadow-sm">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          {title}
        </h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto">
          {summary}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl shadow-slate-200/50 sm:rounded-2xl border border-slate-200/80 space-y-6 text-xs text-slate-600">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1">
            <span className="text-[10px] uppercase font-mono text-slate-400 font-semibold block">
              Authenticated Identity
            </span>
            <div className="font-bold text-slate-900">{user?.full_name || 'User'}</div>
            <div className="font-mono text-slate-500">{user?.email}</div>
          </div>

          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-2">
            <div className="font-bold">Access Restricted:</div>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              No dashboard or logistics data is available until the authenticated profile has an approved role and Active status. Google account details and OAuth metadata never assign privileges.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {onRefresh && (
              <button
                onClick={onRefresh}
                className="btn-primary-animated w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Check Role Activation</span>
              </button>
            )}

            <button
              onClick={() => signOut()}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
