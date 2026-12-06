import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  GEMINI_EMBEDDING_DIMENSIONS,
  GEMINI_EMBEDDING_MODEL,
  generateDocumentEmbedding,
  validateEmbeddingVector,
} from './geminiClient';

export interface EmbeddingBackfillOptions {
  batchSize?: number;
  interBatchDelayMs?: number;
  timeoutMs?: number;
  maxRetries?: number;
  supabaseClient?: SupabaseClient | null;
}

export interface ChunkEmbeddingRecord {
  id: string;
  document_id: string;
  section_heading: string;
  chunk_index: number;
  content: string;
  metadata: Record<string, any> | null;
  embedding: unknown;
  knowledge_documents?: {
    title?: string;
    category?: string;
  } | Array<{ title?: string; category?: string }>;
}

export interface BackfillErrorDetail {
  chunkId: string;
  documentId: string;
  message: string;
}

export interface BackfillProgress {
  status: 'idle' | 'running' | 'completed' | 'completed_with_errors' | 'failed';
  runId: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  model: string;
  dimensions: number;
  totalChunks: number;
  alreadyEmbedded: number;
  newlyEmbedded: number;
  failed: number;
  remaining: number;
  errors: BackfillErrorDetail[];
  lastError?: string;
}

let activeRunPromise: Promise<BackfillProgress> | null = null;
let lastKnownState: BackfillProgress = {
  status: 'idle',
  runId: null,
  startedAt: null,
  finishedAt: null,
  model: GEMINI_EMBEDDING_MODEL,
  dimensions: GEMINI_EMBEDDING_DIMENSIONS,
  totalChunks: 0,
  alreadyEmbedded: 0,
  newlyEmbedded: 0,
  failed: 0,
  remaining: 0,
  errors: [],
};

function assertServerSideRuntime(): void {
  if (typeof window !== 'undefined') {
    throw new Error('Security violation: Embedding service must only execute on the server.');
  }
}

function getServerSupabaseAdminClient(): SupabaseClient | null {
  assertServerSideRuntime();

  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/rest\/v1\/?$/, '')
    .replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function resolveDocTitle(row: ChunkEmbeddingRecord): string {
  const joined = Array.isArray(row.knowledge_documents)
    ? row.knowledge_documents[0]
    : row.knowledge_documents;
  const docTitle = (joined?.title || '').trim();
  return docTitle
    ? `${row.document_id} - ${docTitle} | ${row.section_heading}`
    : `${row.document_id} | ${row.section_heading}`;
}

export function formatPgVectorLiteral(vector: number[]): string {
  const validated = validateEmbeddingVector(vector);
  return `[${validated.join(',')}]`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getChunkEmbeddingCounts(
  clientOverride?: SupabaseClient | null
): Promise<{
  totalChunks: number;
  alreadyEmbedded: number;
  remaining: number;
}> {
  assertServerSideRuntime();
  const supabase = clientOverride ?? getServerSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Supabase server admin client is not configured.');
  }

  const [totalRes, missingRes] = await Promise.all([
    supabase.from('knowledge_chunks').select('id', { count: 'exact', head: true }),
    supabase.from('knowledge_chunks').select('id', { count: 'exact', head: true }).is('embedding', null),
  ]);

  if (totalRes.error) {
    throw new Error(`Failed to count knowledge_chunks: ${totalRes.error.message}`);
  }
  if (missingRes.error) {
    throw new Error(`Failed to count unembedded knowledge_chunks: ${missingRes.error.message}`);
  }

  const totalChunks = totalRes.count ?? 0;
  const remaining = missingRes.count ?? 0;
  const alreadyEmbedded = Math.max(0, totalChunks - remaining);

  return {
    totalChunks,
    alreadyEmbedded,
    remaining,
  };
}

/**
 * Stores a 768-dimensional embedding vector into public.knowledge_chunks
 * ONLY if embedding IS NULL, guaranteeing existing valid embeddings are never overwritten.
 */
export async function storeChunkEmbeddingIfMissing(
  chunkId: string,
  vector: number[],
  existingMetadata: Record<string, any> | null = {},
  clientOverride?: SupabaseClient | null
): Promise<{ updated: boolean; reason?: string }> {
  assertServerSideRuntime();
  const supabase = clientOverride ?? getServerSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Supabase server admin client is not configured.');
  }

  const validated = validateEmbeddingVector(vector);
  const vectorLiteral = formatPgVectorLiteral(validated);

  const mergedMetadata = {
    ...(existingMetadata && typeof existingMetadata === 'object' ? existingMetadata : {}),
    embedding_model: GEMINI_EMBEDDING_MODEL,
    embedding_dimensions: GEMINI_EMBEDDING_DIMENSIONS,
    embedded_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('knowledge_chunks')
    .update({
      embedding: vectorLiteral,
      metadata: mergedMetadata,
    })
    .eq('id', chunkId)
    .is('embedding', null)
    .select('id');

  if (error) {
    throw new Error(`Failed to persist embedding for chunk "${chunkId}": ${error.message}`);
  }

  if (!data || data.length === 0) {
    return {
      updated: false,
      reason: 'Chunk already has an embedding or was not found.',
    };
  }

  return { updated: true };
}

/**
 * Returns live embedding backfill progress combined with authoritative database counts.
 */
export async function getEmbeddingBackfillStatus(
  clientOverride?: SupabaseClient | null
): Promise<BackfillProgress> {
  assertServerSideRuntime();

  try {
    const counts = await getChunkEmbeddingCounts(clientOverride);
    if (lastKnownState.status === 'running') {
      return {
        ...lastKnownState,
        totalChunks: counts.totalChunks,
        remaining: counts.remaining,
      };
    }

    return {
      ...lastKnownState,
      totalChunks: counts.totalChunks,
      alreadyEmbedded: counts.alreadyEmbedded,
      remaining: counts.remaining,
    };
  } catch (err: any) {
    return {
      ...lastKnownState,
      lastError: err?.message || 'Unable to query database chunk counts.',
    };
  }
}

export function isEmbeddingBackfillRunning(): boolean {
  return activeRunPromise !== null && lastKnownState.status === 'running';
}

/**
 * Runs incremental embedding generation strictly for chunks where embedding IS NULL.
 * Processes chunks in small batches with rate-limit spacing, retries, and partial-failure isolation.
 */
export async function runIncrementalEmbeddingBackfill(
  options: EmbeddingBackfillOptions = {}
): Promise<BackfillProgress> {
  assertServerSideRuntime();

  if (activeRunPromise) {
    throw new Error('An embedding backfill job is already running.');
  }

  const supabase = options.supabaseClient ?? getServerSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Supabase server admin client is not configured.');
  }

  const batchSize = Math.max(1, Math.min(options.batchSize ?? 5, 10));
  const interBatchDelayMs = Math.max(0, options.interBatchDelayMs ?? 350);
  const timeoutMs = Math.max(2000, options.timeoutMs ?? 15000);
  const maxRetries = Math.max(0, options.maxRetries ?? 3);

  const runId = `emb_run_${Date.now()}`;
  const startedAt = new Date().toISOString();

  const execute = async (): Promise<BackfillProgress> => {
    try {
      const initialCounts = await getChunkEmbeddingCounts(supabase);

      lastKnownState = {
        status: 'running',
        runId,
        startedAt,
        finishedAt: null,
        model: GEMINI_EMBEDDING_MODEL,
        dimensions: GEMINI_EMBEDDING_DIMENSIONS,
        totalChunks: initialCounts.totalChunks,
        alreadyEmbedded: initialCounts.alreadyEmbedded,
        newlyEmbedded: 0,
        failed: 0,
        remaining: initialCounts.remaining,
        errors: [],
      };

      // Strictly select only chunks missing an embedding
      const { data: missingRows, error: fetchError } = await supabase
        .from('knowledge_chunks')
        .select('id, document_id, section_heading, chunk_index, content, metadata, knowledge_documents(title, category)')
        .is('embedding', null)
        .order('document_id', { ascending: true })
        .order('chunk_index', { ascending: true });

      if (fetchError) {
        throw new Error(`Failed to fetch unembedded chunks: ${fetchError.message}`);
      }

      const pendingChunks = (missingRows || []) as ChunkEmbeddingRecord[];

      if (pendingChunks.length === 0) {
        lastKnownState = {
          ...lastKnownState,
          status: 'completed',
          finishedAt: new Date().toISOString(),
          remaining: 0,
        };
        return { ...lastKnownState };
      }

      for (let i = 0; i < pendingChunks.length; i += batchSize) {
        const batch = pendingChunks.slice(i, i + batchSize);

        for (const chunk of batch) {
          try {
            const title = resolveDocTitle(chunk);
            const vector = await generateDocumentEmbedding(title, chunk.content, {
              timeoutMs,
              maxRetries,
            });

            const persistResult = await storeChunkEmbeddingIfMissing(
              chunk.id,
              vector,
              chunk.metadata,
              supabase
            );

            if (persistResult.updated) {
              lastKnownState.newlyEmbedded += 1;
            }
          } catch (chunkErr: any) {
            lastKnownState.failed += 1;
            lastKnownState.errors.push({
              chunkId: chunk.id,
              documentId: chunk.document_id,
              message: chunkErr?.message || 'Unknown chunk embedding failure',
            });
          } finally {
            lastKnownState.remaining = Math.max(
              0,
              initialCounts.remaining - (lastKnownState.newlyEmbedded + lastKnownState.failed)
            );
          }
        }

        if (i + batchSize < pendingChunks.length && interBatchDelayMs > 0) {
          await sleep(interBatchDelayMs);
        }
      }

      const finalCounts = await getChunkEmbeddingCounts(supabase);
      lastKnownState = {
        ...lastKnownState,
        status: lastKnownState.failed > 0 ? 'completed_with_errors' : 'completed',
        finishedAt: new Date().toISOString(),
        totalChunks: finalCounts.totalChunks,
        remaining: finalCounts.remaining,
      };

      return { ...lastKnownState };
    } catch (err: any) {
      lastKnownState = {
        ...lastKnownState,
        status: 'failed',
        finishedAt: new Date().toISOString(),
        lastError: err?.message || 'Backfill job failed unexpectedly.',
      };
      return { ...lastKnownState };
    } finally {
      activeRunPromise = null;
    }
  };

  activeRunPromise = execute();
  return activeRunPromise;
}

/**
 * Starts the incremental embedding backfill in the background (non-blocking)
 * and returns the initial running state immediately so Admin clients can poll status.
 */
export async function startBackgroundEmbeddingBackfill(
  options: EmbeddingBackfillOptions = {}
): Promise<BackfillProgress> {
  assertServerSideRuntime();

  if (activeRunPromise) {
    throw new Error('An embedding backfill job is already running.');
  }

  const supabase = options.supabaseClient ?? getServerSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Supabase server admin client is not configured.');
  }

  const counts = await getChunkEmbeddingCounts(supabase);
  if (counts.remaining === 0) {
    const runId = `emb_noop_${Date.now()}`;
    const now = new Date().toISOString();
    lastKnownState = {
      status: 'completed',
      runId,
      startedAt: now,
      finishedAt: now,
      model: GEMINI_EMBEDDING_MODEL,
      dimensions: GEMINI_EMBEDDING_DIMENSIONS,
      totalChunks: counts.totalChunks,
      alreadyEmbedded: counts.alreadyEmbedded,
      newlyEmbedded: 0,
      failed: 0,
      remaining: 0,
      errors: [],
    };
    return { ...lastKnownState };
  }

  // Kick off async run; catch prevents unhandled rejection
  void runIncrementalEmbeddingBackfill({ ...options, supabaseClient: supabase }).catch((err) => {
    console.error('[Embedding Backfill] Unhandled background error:', err?.message || err);
  });

  // Yield microtask so initial running state is populated
  await sleep(10);
  return { ...lastKnownState };
}
