import React from 'react';
import { X, ShieldCheck, Database, Award, CheckCircle } from 'lucide-react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs">
              LC
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">About LogiControl</h3>
              <p className="text-[11px] text-slate-500 font-mono">Internship Engineering Project</p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
          <p>
            <strong>LogiControl – AI Logistics Control Tower &amp; Customer Operations Platform</strong> is an enterprise software system architected to unify global freight metrics, last-mile urban dispatching, real-time courier telemetry, and customer care workflows.
          </p>
          <p>
            Built upon four authentic cleaned logistics datasets (<strong>DataCo Supply Chain</strong>, <strong>Orders Logistics</strong>, <strong>Monitors Logistics</strong>, and <strong>Train ML Baseline</strong>), the application avoids fake synthetic data while providing dynamic PostgreSQL persistence via Supabase.
          </p>

          <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/60 space-y-2 text-blue-900">
            <div className="font-bold flex items-center gap-1.5 text-xs">
              <Award className="w-4 h-4 text-blue-700" />
              <span>Core Architectural Tenets</span>
            </div>
            <ul className="space-y-1 text-[11px] text-blue-800 list-disc list-inside">
              <li>Deterministic Relational Join: <code>orders_logistics.OrderID → monitors_logistics.orderId</code></li>
              <li>Row Level Security (RLS) across 4 defined roles: Admin, Operations, Dispatcher, Support</li>
              <li>Real dataset-grounded AI natural language assistant with zero hallucination</li>
              <li>High-fidelity SVG charts with interactive tooltips and dynamic aggregations</li>
            </ul>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={onClose}
            className="btn-primary-animated px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
          >
            Close Overview
          </button>
        </div>
      </div>
    </div>
  );
};
