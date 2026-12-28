import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle, Bot, CheckCircle2, Loader2, Play, RotateCcw, ShieldCheck, XCircle, Send, UserRound, Package, MapPin, Clock3, Sparkles } from 'lucide-react';
import { postAgentApi } from '../../services/agentApi';
import { AgentSource, normalizeAgentSources } from '../../services/agentSources';
import {
  parseDecisionWorkflowResponse,
  parseStartWorkflowResponse,
  WorkflowState
} from '../../services/agentWorkflow';

type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string; sources?: AgentSource[]; sourceDetailsUnavailable?: boolean; shipment?: Record<string, unknown> };

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi, I’m your LogiControl operations agent. Ask me about a shipment, its latest status or operator, a delay, or a logistics procedure. I’ll use authenticated shipment and knowledge-base data to answer.'
};

const asRecord = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const stringValue = (...values: unknown[]): string => {
  const value = values.find((item) => typeof item === 'string' && item.trim());
  return typeof value === 'string' ? value.trim() : '';
};

export const AgentOperationsView: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const chatEnd = useRef<HTMLDivElement>(null);
  const reassignmentRequestRef = useRef(0);
  const [orderId, setOrderId] = useState('');
  const [operator, setOperator] = useState('');
  const [workflow, setWorkflow] = useState<WorkflowState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, chatBusy]);

  const askAgent = async (prompt?: string) => {
    const question = (prompt ?? chatInput).trim();
    if (!question || chatBusy) return;
    setMessages((items) => [...items, { id: `u-${Date.now()}`, role: 'user', text: question }]);
    setChatInput(''); setChatBusy(true); setChatError('');
    try {
      const result = await postAgentApi('/chat', { question });
      const answer = result.answer;
      if (typeof answer !== 'string' || !answer.trim()) throw new Error('The Agent API returned no answer.');
      const normalizedSources = normalizeAgentSources(result);
      const shipment = asRecord(result.shipment);
      setMessages((items) => [...items, {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: answer,
        sources: normalizedSources.sources,
        sourceDetailsUnavailable: normalizedSources.hasSourceDetails && !normalizedSources.sources.length,
        ...(Object.keys(shipment).length ? { shipment } : {})
      }]);
    } catch (cause) { setChatError(cause instanceof Error ? cause.message : 'Could not reach the Agent API.'); }
    finally { setChatBusy(false); }
  };

  const suggestions = ['Where is shipment ORD078?', 'Why is this shipment delayed?', 'Who is the assigned operator?', 'What should operations do about a delivery issue?'];

  const request = async (path: string, body: Record<string, unknown>) => {
    return postAgentApi(path, body);
  };

  const resetChat = () => {
    reassignmentRequestRef.current += 1;
    setMessages([WELCOME_MESSAGE]);
    setChatInput('');
    setChatError('');
    setWorkflow(null);
    setError('');
    setBusy(false);
  };

  const startReassignment = async (event: FormEvent) => {
    event.preventDefault();
    const requestId = ++reassignmentRequestRef.current;
    setError('');
    setWorkflow(null);
    if (!orderId.trim() || !operator.trim()) {
      setError('Enter both an order ID and a new dispatcher/operator.');
      return;
    }
    setBusy(true);
    try {
      const data = await request('/agent/reassign/start', { order_id: orderId.trim(), new_operator: operator.trim() });
      if (reassignmentRequestRef.current !== requestId) return;
      setWorkflow(parseStartWorkflowResponse(data, orderId.trim(), operator.trim()));
    } catch (cause) {
      if (reassignmentRequestRef.current !== requestId) return;
      setError(cause instanceof Error ? cause.message : 'Could not start the reassignment workflow.');
    } finally {
      if (reassignmentRequestRef.current === requestId) {
        setBusy(false);
      }
    }
  };

  const decide = async (approved: boolean) => {
    if (!workflow?.threadId) return;
    const requestId = ++reassignmentRequestRef.current;
    const currentWorkflow = workflow;
    setBusy(true);
    setError('');
    try {
      const data = await request(`/agent/reassign/${encodeURIComponent(currentWorkflow.threadId)}/decision`, { approved });
      if (reassignmentRequestRef.current !== requestId) return;
      setWorkflow(parseDecisionWorkflowResponse(data, currentWorkflow));
    } catch (cause) {
      if (reassignmentRequestRef.current !== requestId) return;
      setError(cause instanceof Error ? cause.message : 'Could not submit the decision.');
    } finally {
      if (reassignmentRequestRef.current === requestId) {
        setBusy(false);
      }
    }
  };

  const awaitingApproval = workflow?.status === 'awaiting_approval';
  const completed = workflow?.status === 'completed' || workflow?.status === 'complete' || workflow?.status === 'success' || workflow?.status === 'succeeded';

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4 rounded-2xl border border-cyan-500/20 bg-slate-900/75 p-6 shadow-xl">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300"><Bot className="h-6 w-6" /></div>
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">LangGraph workflow</p><h1 className="mt-1 text-2xl font-bold text-white">Agent Operations</h1><p className="mt-1 text-sm text-slate-400">Start and review dispatcher reassignment requests.</p></div>
      </header>

      <section className="overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/85 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700/70 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300"><Sparkles className="h-5 w-5" /></div><div><h2 className="font-semibold text-white">Logistics AI Agent</h2><p className="text-xs text-slate-400">Authenticated shipment chat · policy RAG</p></div></div>
          <div className="flex items-center gap-2"><span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/5 px-3 py-1.5 text-xs text-emerald-200"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Connected to Agent API</span><button type="button" onClick={resetChat} disabled={chatBusy} className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50"><RotateCcw className="h-3.5 w-3.5" />Reset chat</button></div>
        </div>
        <div className="max-h-[470px] min-h-[280px] space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
          {messages.map((message) => {
            const validSources = (message.sources ?? []).filter((source) => typeof source.title === 'string' && source.title.trim().length > 0);
            const showUnavailable = message.sourceDetailsUnavailable || (!!message.sources?.length && !validSources.length);
            return <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${message.role === 'assistant' ? 'bg-cyan-400/10 text-cyan-300' : 'bg-slate-700 text-slate-200'}`}>{message.role === 'assistant' ? <Bot className="h-4 w-4" /> : <UserRound className="h-4 w-4" />}</div>
            <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${message.role === 'assistant' ? 'rounded-tl-sm border border-slate-700 bg-slate-800/80 text-slate-200' : 'rounded-tr-sm bg-cyan-500 text-slate-950'}`}>
              <p className="whitespace-pre-wrap">{message.text}</p>
              {message.shipment && Object.keys(message.shipment).length > 0 && <div className="mt-3 grid gap-2 rounded-xl border border-slate-600 bg-slate-950/50 p-3 text-xs text-slate-300 sm:grid-cols-3"><span className="flex gap-2"><Package className="h-4 w-4 text-cyan-300" />{stringValue(message.shipment.OrderID, message.shipment.order_id, message.shipment.id) || 'Shipment'}</span><span className="flex gap-2"><MapPin className="h-4 w-4 text-cyan-300" />{stringValue(message.shipment.status, message.shipment.delivery_status, message.shipment.location) || 'Status available in response'}</span><span className="flex gap-2"><Clock3 className="h-4 w-4 text-cyan-300" />{stringValue(message.shipment.operator, message.shipment.assigned_operator) || 'Operator in response'}</span></div>}
              {!!validSources.length && <details className="mt-3 border-t border-slate-700 pt-2 text-xs text-slate-400"><summary className="cursor-pointer font-medium text-cyan-300">Sources ({validSources.length})</summary><ul className="mt-2 list-disc space-y-2 pl-4">{validSources.map((source, index) => <li key={`${source.id}-${index}`}><span className="font-medium text-slate-300">{source.title}</span>{source.section && source.section !== source.title && <span className="block text-slate-500">{source.section}</span>}{source.excerpt && <p className="mt-0.5 line-clamp-3 text-slate-500">{source.excerpt}</p>}</li>)}</ul></details>}
              {showUnavailable && <div className="mt-3 border-t border-slate-700 pt-2 text-xs text-slate-400">Source details are unavailable.</div>}
            </div>
          </div>;
          })}
          {chatBusy && <div className="flex items-center gap-3 text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin text-cyan-300" />Checking shipment records and logistics guidance…</div>}
          <div ref={chatEnd} />
        </div>
        {messages.length < 3 && <div className="flex flex-wrap gap-2 px-4 pb-4 sm:px-6">{suggestions.map((suggestion) => <button key={suggestion} onClick={() => askAgent(suggestion)} disabled={chatBusy} className="rounded-full border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-50">{suggestion}</button>)}</div>}
        {chatError && <div role="alert" className="mx-4 mb-3 flex items-center gap-2 rounded-lg border border-rose-400/30 bg-rose-950/50 p-3 text-sm text-rose-200 sm:mx-6"><AlertCircle className="h-4 w-4 shrink-0" />{chatError}<button className="ml-auto underline" onClick={() => askAgent(messages.at(-1)?.role === 'user' ? messages.at(-1)?.text : undefined)}>Retry</button></div>}
        <form onSubmit={(event) => { event.preventDefault(); void askAgent(); }} className="flex gap-2 border-t border-slate-700/70 bg-slate-950/40 p-4 sm:px-6"><input aria-label="Ask logistics agent" value={chatInput} onChange={(event) => setChatInput(event.target.value)} disabled={chatBusy} placeholder="Ask about a shipment, delay, delivery status, or policy…" className="min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400" /><button type="submit" disabled={chatBusy || !chatInput.trim()} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"><Send className="h-4 w-4" /><span className="hidden sm:inline">Send</span></button></form>
      </section>

      <section className="rounded-2xl border border-slate-700/70 bg-slate-900/75 p-6 shadow-xl">
        <h2 className="text-base font-semibold text-white">Request reassignment</h2>
        <form onSubmit={startReassignment} className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="space-y-2 text-sm font-medium text-slate-300">Order ID<input value={orderId} onChange={(event) => setOrderId(event.target.value)} disabled={busy} placeholder="Enter order ID" className="w-full rounded-lg border border-slate-600 bg-slate-950/70 px-3 py-2.5 text-white outline-none focus:border-cyan-400" /></label>
          <label className="space-y-2 text-sm font-medium text-slate-300">New dispatcher/operator<input value={operator} onChange={(event) => setOperator(event.target.value)} disabled={busy} placeholder="Enter operator name or ID" className="w-full rounded-lg border border-slate-600 bg-slate-950/70 px-3 py-2.5 text-white outline-none focus:border-cyan-400" /></label>
          <button type="submit" disabled={busy} className="mt-1 inline-flex w-fit items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60 md:col-span-2">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}{busy ? 'Working…' : 'Start Reassignment'}</button>
        </form>
      </section>

      {error && <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-400/30 bg-rose-950/50 p-4 text-sm text-rose-200"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />{error}</div>}

      {busy && !workflow && <section className="flex items-center gap-3 rounded-2xl border border-slate-700/70 bg-slate-900/75 p-6 text-sm text-slate-300 shadow-xl"><Loader2 className="h-5 w-5 animate-spin text-cyan-300" /><span>Processing reassignment request…</span></section>}

      {workflow && <section className="space-y-5 rounded-2xl border border-slate-700/70 bg-slate-900/75 p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-base font-semibold text-white">Workflow status</h2><span className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${completed ? 'bg-emerald-400/10 text-emerald-300' : workflow.status === 'failed' || workflow.status === 'rejected' ? 'bg-rose-400/10 text-rose-300' : 'bg-amber-400/10 text-amber-200'}`}>{workflow.status.replaceAll('_', ' ')}</span></div>
        <dl className="grid gap-4 sm:grid-cols-3"><div className="rounded-lg bg-slate-950/60 p-4"><dt className="text-xs text-slate-500">Order ID</dt><dd className="mt-1 break-all text-sm font-medium text-white">{workflow.orderId}</dd></div><div className="rounded-lg bg-slate-950/60 p-4"><dt className="text-xs text-slate-500">Current operator</dt><dd className="mt-1 text-sm font-medium text-white">{workflow.currentOperator || 'Not provided by workflow'}</dd></div><div className="rounded-lg bg-slate-950/60 p-4"><dt className="text-xs text-slate-500">Proposed operator</dt><dd className="mt-1 text-sm font-medium text-white">{workflow.proposedOperator}</dd></div></dl>
        {workflow.approvalMessage && <p className="rounded-lg border border-slate-700 bg-slate-950/50 p-4 text-sm text-slate-300">{workflow.approvalMessage}</p>}
        {awaitingApproval && <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-5"><div className="flex items-center gap-2 text-sm font-semibold text-amber-200"><ShieldCheck className="h-5 w-5" />Approval required</div><p className="mt-2 text-sm text-slate-300">Review the operator change for order {workflow.orderId}, then record your decision.</p><div className="mt-4 flex flex-wrap gap-3"><button onClick={() => decide(true)} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}Approve</button><button onClick={() => decide(false)} disabled={busy} className="inline-flex items-center gap-2 rounded-lg border border-rose-400/40 px-4 py-2 text-sm font-semibold text-rose-200 hover:bg-rose-500/10 disabled:opacity-60"><XCircle className="h-4 w-4" />Reject</button></div></div>}
        {completed && <p className="flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-emerald-400/5 p-4 text-sm font-medium text-emerald-200"><CheckCircle2 className="h-5 w-5 shrink-0" />The backend confirmed reassignment completion.</p>}
        {(workflow.status === 'rejected' || workflow.status === 'failed') && <p className="flex items-center gap-2 rounded-lg border border-rose-400/25 bg-rose-400/5 p-4 text-sm text-rose-200"><XCircle className="h-5 w-5 shrink-0" />{workflow.status === 'rejected' ? 'The reassignment was rejected.' : 'The workflow reported a failure.'}</p>}
        <div><h3 className="text-sm font-semibold text-white">Workflow steps</h3>{workflow.steps.length ? <ol className="mt-3 space-y-2">{workflow.steps.map((step, index) => <li key={`${step.name}-${index}`} className="flex gap-3 rounded-lg bg-slate-950/50 p-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cyan-400/10 text-xs font-semibold text-cyan-300">{index + 1}</span><div><p className="text-sm text-slate-200">{step.name}{step.status ? <span className="ml-2 text-xs text-slate-500">{step.status}</span> : null}</p>{step.message && <p className="mt-1 text-xs text-slate-400">{step.message}</p>}</div></li>)}</ol> : <p className="mt-2 text-sm text-slate-500">The backend did not return individual workflow steps.</p>}</div>
      </section>}
    </div>
  );
};
