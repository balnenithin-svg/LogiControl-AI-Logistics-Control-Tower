import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Database,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchKnowledgeBaseEmbeddingStatus,
  startKnowledgeBaseEmbeddingBackfill
} from '../../services/supabase';
import { EmbeddingBackfillProgress } from '../../types/logistics';

const STATUS_BADGE_MAP: Record<
  EmbeddingBackfillProgress['status'],
  { label: string; className: string }
> = {
  idle: {
    label: 'Idle',
    className: 'bg-slate-100 text-slate-700 border-slate-200'
  },
  running: {
    label: 'Running',
    className: 'bg-blue-50 text-blue-700 border-blue-200'
  },
  completed: {
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  },
  completed_with_errors: {
    label: 'Completed With Errors',
    className: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  failed: {
    label: 'Failed',
    className: 'bg-rose-50 text-rose-700 border-rose-200'
  }
};

export const RagEmbeddingManagementCard: React.FC = () => {
  const { isAuthenticated, isAdmin, role } = useAuth();
  const isAuthorizedAdmin = isAuthenticated && isAdmin && role === 'admin';

  const [progress, setProgress] = useState<EmbeddingBackfillProgress | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean>(true);
  const [isLoadingStatus, setIsLoadingStatus] = useState<boolean>(false);
  const [isStartingBackfill, setIsStartingBackfill] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const loadStatus = useCallback(
    async (silent = false) => {
      if (!isAuthorizedAdmin) return;
      if (!silent) {
        setIsLoadingStatus(true);
      }
      try {
        const res = await fetchKnowledgeBaseEmbeddingStatus();
        setProgress(res.progress);
        setGeminiConfigured(res.geminiConfigured);

        if (res.progress.status !== 'running') {
          stopPolling();
          if (silent && res.progress.status === 'completed') {
            setSuccessMessage(
              res.progress.remaining === 0
                ? `Embedding backfill complete: all ${res.progress.totalChunks} chunks are indexed.`
                : `Embedding backfill finished (${res.progress.newlyEmbedded} newly embedded).`
            );
          } else if (silent && res.progress.status === 'completed_with_errors') {
            setErrorMessage(
              `Backfill finished with ${res.progress.failed} failed chunk(s) and ${res.progress.remaining} remaining.`
            );
          } else if (silent && res.progress.status === 'failed') {
            setErrorMessage(
              res.progress.lastError || 'Embedding backfill failed.'
            );
          }
        }
      } catch (err: any) {
        stopPolling();
        setErrorMessage(
          err?.message || 'Unable to load knowledge base embedding status.'
        );
      } finally {
        if (!silent) {
          setIsLoadingStatus(false);
        }
      }
    },
    [isAuthorizedAdmin, stopPolling]
  );

  const startPolling = useCallback(() => {
    stopPolling();
    pollTimerRef.current = window.setInterval(() => {
      void loadStatus(true);
    }, 2000);
  }, [loadStatus, stopPolling]);

  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    let cancelled = false;

    const init = async () => {
      setIsLoadingStatus(true);
      setErrorMessage(null);
      try {
        const res = await fetchKnowledgeBaseEmbeddingStatus();
        if (cancelled) return;
        setProgress(res.progress);
        setGeminiConfigured(res.geminiConfigured);
        if (res.progress.status === 'running') {
          startPolling();
        }
      } catch (err: any) {
        if (!cancelled) {
          setErrorMessage(
            err?.message || 'Unable to load knowledge base embedding status.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingStatus(false);
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      stopPolling();
    };
  }, [isAuthorizedAdmin, startPolling, stopPolling]);

  if (!isAuthorizedAdmin) {
    return null;
  }

  const handleGenerateMissingEmbeddings = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsStartingBackfill(true);

    try {
      const res = await startKnowledgeBaseEmbeddingBackfill({
        batchSize: 5,
        interBatchDelayMs: 350
      });

      if (res.progress) {
        setProgress(res.progress);
      }

      if (res.statusCode === 409) {
        setSuccessMessage('An embedding backfill run is already in progress. Tracking status...');
        startPolling();
        return;
      }

      if (res.progress?.status === 'running') {
        setSuccessMessage(
          res.message || 'Incremental embedding backfill started. Refreshing status every 2s...'
        );
        startPolling();
      } else {
        setSuccessMessage(
          res.message || 'All knowledge chunks already have embeddings.'
        );
        stopPolling();
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Failed to start knowledge base embedding backfill.'
      );
    } finally {
      setIsStartingBackfill(false);
    }
  };

  const isRunning = progress?.status === 'running';
  const remainingCount = progress?.remaining ?? 0;
  const totalCount = progress?.totalChunks ?? 0;
  const embeddedCount = Math.max(0, totalCount - remainingCount);
  const completionPct =
    totalCount > 0 ? Math.min(100, Math.round((embeddedCount / totalCount) * 100)) : 0;

  const badge = progress
    ? STATUS_BADGE_MAP[progress.status]
    : STATUS_BADGE_MAP.idle;

  const isButtonDisabled =
    isStartingBackfill ||
    isLoadingStatus ||
    isRunning ||
    !geminiConfigured ||
    (progress !== null && progress.remaining === 0);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0 mt-0.5">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                RAG Knowledge Base Embedding Management
              </h3>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badge.className}`}
              >
                {badge.label}
              </span>
              <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                {progress?.model || 'gemini-embedding-2'} · {progress?.dimensions || 768}d
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Admin-only incremental vector backfill for unembedded knowledge chunks (preserving existing embeddings).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => void loadStatus(false)}
            disabled={isLoadingStatus}
            className="p-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
            title="Refresh embedding status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => void handleGenerateMissingEmbeddings()}
            disabled={isButtonDisabled}
            className="btn-primary-animated flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {isStartingBackfill || isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>Generate Missing Embeddings</span>
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Total Chunks
          </div>
          <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
            {progress ? progress.totalChunks : '—'}
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Already Embedded
          </div>
          <div className="text-lg font-bold text-slate-900 font-mono mt-0.5">
            {progress ? progress.alreadyEmbedded : '—'}
          </div>
        </div>

        <div className="bg-blue-50/60 border border-blue-100 rounded-lg px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-blue-700">
            Newly Embedded
          </div>
          <div className="text-lg font-bold text-blue-700 font-mono mt-0.5">
            {progress ? progress.newlyEmbedded : '—'}
          </div>
        </div>

        <div className="bg-rose-50/60 border border-rose-100 rounded-lg px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
            Failed
          </div>
          <div className="text-lg font-bold text-rose-700 font-mono mt-0.5">
            {progress ? progress.failed : '—'}
          </div>
        </div>

        <div className="bg-amber-50/60 border border-amber-100 rounded-lg px-3 py-2.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">
            Remaining
          </div>
          <div className="text-lg font-bold text-amber-800 font-mono mt-0.5">
            {progress ? progress.remaining : '—'}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {progress && totalCount > 0 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              Vector coverage: <strong className="text-slate-700">{embeddedCount}</strong> of{' '}
              <strong className="text-slate-700">{totalCount}</strong> chunks
            </span>
            <span className="font-mono font-semibold text-slate-700">{completionPct}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                progress.failed > 0 ? 'bg-amber-500' : 'bg-blue-600'
              }`}
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Alerts */}
      {!geminiConfigured && (
        <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>Server embedding API key is not configured. Backfill cannot be started.</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-start gap-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {progress?.errors && progress.errors.length > 0 && (
        <div className="text-[11px] text-rose-700 bg-rose-50/70 border border-rose-200 rounded-lg px-3 py-2 space-y-1">
          <div className="font-semibold">Recent Chunk Errors:</div>
          {progress.errors.slice(0, 5).map((item) => (
            <div key={item.chunkId} className="font-mono truncate">
              {item.chunkId}: {item.message}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
