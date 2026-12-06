import React, { useState, useEffect } from 'react';
import {
  Settings,
  Database,
  Shield,
  Key,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  UploadCloud,
  FileCode,
  UserCheck
} from 'lucide-react';
import {
  getSupabaseCredentials,
  saveSupabaseCredentials,
  testSupabaseConnection,
  seedTablesToSupabase
} from '../../services/supabase';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/logistics';

export const SettingsView: React.FC<{ onRefreshData?: () => void }> = ({ onRefreshData }) => {
  const { role, switchRole, user, isAdmin } = useAuth();

  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success?: boolean; message?: string } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<{ success?: boolean; message?: string } | null>(null);

  useEffect(() => {
    const creds = getSupabaseCredentials();
    setUrl(creds.url);
    setAnonKey(creds.anonKey);
  }, []);

  const handleSave = () => {
    saveSupabaseCredentials(url, anonKey);
    setTestResult({ success: true, message: 'Supabase credentials saved successfully!' });
    if (onRefreshData) onRefreshData();
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testSupabaseConnection(url, anonKey);
    setTesting(false);
    setTestResult(result);
  };

  const handleSeed = async () => {
    setSeeding(true);
    setSeedResult(null);
    const result = await seedTablesToSupabase();
    setSeeding(false);
    setSeedResult(result);
    if (onRefreshData) onRefreshData();
  };

  const rolesList: { id: UserRole; name: string; desc: string; access: string }[] = [
    {
      id: 'admin',
      name: 'Admin',
      desc: 'Full access to create, edit, delete records, manage users and data schemas.',
      access: 'Full CRUD & RLS Admin'
    },
    {
      id: 'operations',
      name: 'Operations Team',
      desc: 'View dashboard, shipments, tracking, exceptions, analytics, and reports.',
      access: 'View-Only'
    },
    {
      id: 'dispatcher',
      name: 'Dispatcher',
      desc: 'View shipments, tracking, vehicles, allocated bikes, routes, and delivery status.',
      access: 'View-Only'
    },
    {
      id: 'customer_support',
      name: 'Customer Support',
      desc: 'Search orders, view customer/recipient details, delivery window, and status timeline.',
      access: 'View-Only'
    }
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">System Configuration &amp; Supabase</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure dynamic database connection, authenticate user roles, and enforce Row Level Security.
          </p>
        </div>
      </div>

      {/* Supabase Dynamic Connection Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">Supabase Dynamic Backend Connection</h3>
          </div>
          <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded">
            PostgreSQL &amp; Auth Provider
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          LogiControl is built to connect dynamically to your Supabase project. Enter your project URL and anon public key below. The app will immediately query and persist to your live Supabase tables (or fall back gracefully to the verified dataset store if offline).
        </p>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Supabase Project URL (e.g. https://xyzcompany.supabase.co)
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-project.supabase.co"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">
              Supabase Anon Public Key
            </label>
            <input
              type="password"
              value={anonKey}
              onChange={(e) => setAnonKey(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              onClick={handleSave}
              className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors"
            >
              Save Credentials
            </button>
            <button
              onClick={handleTest}
              disabled={testing || !url}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
            <button
              onClick={handleSeed}
              disabled={seeding || !url}
              className="px-4 py-2 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors disabled:opacity-50 flex items-center gap-1.5"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>{seeding ? 'Seeding...' : 'Seed Datasets into Supabase'}</span>
            </button>
          </div>

          {testResult && (
            <div
              className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                testResult.success
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {testResult.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{testResult.message}</span>
            </div>
          )}

          {seedResult && (
            <div
              className={`p-3 rounded-lg text-xs flex items-center gap-2 ${
                seedResult.success
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}
            >
              {seedResult.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{seedResult.message}</span>
            </div>
          )}
        </div>
      </div>

      {/* Role-Based Access Evaluation Switcher - Admin Only */}
      {isAdmin ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Role-Based Access Control (RBAC) Switcher</h3>
            </div>
            <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-semibold">
              Active: {role ? role.toUpperCase() : 'GUEST'}
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            As an Administrator, you can switch the evaluation perspective to verify that module views, navigation items, and Create/Edit/Delete controls strictly adapt according to role authorization:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {rolesList.map((r) => {
              const isCurrent = role === r.id;
              return (
                <div
                  key={r.id}
                  onClick={() => switchRole(r.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    isCurrent
                      ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-500/20'
                      : 'bg-slate-50/60 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-slate-900">{r.name}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        r.id === 'admin'
                          ? 'bg-blue-100 text-blue-800 font-bold'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {r.access}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px] leading-relaxed">{r.desc}</p>
                  {isCurrent && (
                    <div className="mt-2 text-[10px] text-blue-700 font-semibold flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Current Active Session</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">Role &amp; Permissions</h3>
            </div>
            <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-semibold border border-emerald-200">
              Assigned: {role ? role.toUpperCase().replace('_', ' ') : 'VIEW ONLY'}
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            Your account role is fixed and governed by strict Role-Based Access Control policies. Role assignments and permission modifications are exclusively managed by System Administrators in User Management.
          </p>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1.5">
            <div className="flex justify-between text-slate-700">
              <span className="font-medium">Account Role:</span>
              <span className="font-semibold capitalize">{role?.replace('_', ' ')}</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span className="font-medium">Data Privileges:</span>
              <span className="font-mono text-emerald-700 font-medium">View Only</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px] pt-1 border-t border-slate-200">
              <span>Role Switching:</span>
              <span className="text-slate-600 font-medium">Disabled for non-admin accounts</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
