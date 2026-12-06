import { GoogleGenAI } from '@google/genai';

export const GEMINI_EMBEDDING_MODEL = 'gemini-embedding-2';
export const GEMINI_EMBEDDING_DIMENSIONS = 768;

export interface EmbeddingGenerationOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

function assertServerSideRuntime(): void {
  if (typeof window !== 'undefined') {
    throw new Error('Security violation: Gemini API client must only be used on the server.');
  }
}

export function isGeminiConfigured(): boolean {
  assertServerSideRuntime();
  return Boolean((process.env.GEMINI_API_KEY || '').trim());
}

export function getServerGeminiClient(): GoogleGenAI {
  assertServerSideRuntime();

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }

  if (cachedClient && cachedApiKey === apiKey) {
    return cachedClient;
  }

  cachedClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  cachedApiKey = apiKey;

  return cachedClient;
}

/**
 * Formats a knowledge chunk using Google's documented asymmetric document
 * task-instruction format for gemini-embedding-2 (without taskType parameters).
 */
export function formatDocumentForEmbedding(title: string, content: string): string {
  const cleanTitle = (title || '').trim() || 'none';
  const cleanContent = (content || '').trim();
  return `title: ${cleanTitle} | text: ${cleanContent}`;
}

/**
 * Formats a search query using Google's documented asymmetric query
 * task-instruction format for gemini-embedding-2 (without taskType parameters).
 */
export function formatQueryForEmbedding(query: string): string {
  const cleanQuery = (query || '').trim();
  return `task: search result | query: ${cleanQuery}`;
}

function isRetryableGeminiError(error: any): boolean {
  const status = error?.status ?? error?.code ?? error?.httpStatusCode;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  const msg = String(error?.message || '').toLowerCase();
  if (
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('network') ||
    msg.includes('unavailable') ||
    msg.includes('503')
  ) {
    return true;
  }

  return false;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Validates that an embedding vector has exact length 768 and finite numeric values.
 * Note: gemini-embedding-2 automatically normalizes reduced-dimension outputs,
 * so no manual normalization is applied.
 */
export function validateEmbeddingVector(values: unknown): number[] {
  if (!Array.isArray(values)) {
    throw new Error('Gemini embedding response did not contain a numeric vector array.');
  }
  if (values.length !== GEMINI_EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Invalid embedding dimensionality: expected ${GEMINI_EMBEDDING_DIMENSIONS}, received ${values.length}.`
    );
  }
  for (let i = 0; i < values.length; i++) {
    if (typeof values[i] !== 'number' || !Number.isFinite(values[i])) {
      throw new Error(`Invalid non-finite numeric value at embedding index ${i}.`);
    }
  }
  return values;
}

/**
 * Generates a 768-dimensional embedding vector using gemini-embedding-2.
 */
export async function generateEmbedding(
  formattedText: string,
  options: EmbeddingGenerationOptions = {}
): Promise<number[]> {
  assertServerSideRuntime();

  const cleanInput = (formattedText || '').trim();
  if (!cleanInput) {
    throw new Error('Cannot generate embedding for empty text input.');
  }

  const timeoutMs = Math.max(1000, options.timeoutMs ?? 15000);
  const maxRetries = Math.max(0, options.maxRetries ?? 3);
  const baseDelayMs = Math.max(100, options.baseDelayMs ?? 600);

  const ai = getServerGeminiClient();
  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await withTimeout(
        ai.models.embedContent({
          model: GEMINI_EMBEDDING_MODEL,
          contents: cleanInput,
          config: {
            outputDimensionality: GEMINI_EMBEDDING_DIMENSIONS,
          },
        }),
        timeoutMs,
        'Gemini embedContent'
      );

      const rawValues = response.embeddings?.[0]?.values;
      return validateEmbeddingVector(rawValues);
    } catch (err: any) {
      lastError = err;
      if (attempt < maxRetries && isRetryableGeminiError(err)) {
        const jitter = Math.floor(Math.random() * 250);
        const waitMs = baseDelayMs * Math.pow(2, attempt) + jitter;
        await sleep(waitMs);
        continue;
      }
      throw err;
    }
  }

  throw lastError || new Error('Embedding generation failed after retries.');
}

/**
 * Generates a 768-dimensional document embedding using gemini-embedding-2
 * with Google's documented document task-instruction format.
 */
export async function generateDocumentEmbedding(
  title: string,
  content: string,
  options: EmbeddingGenerationOptions = {}
): Promise<number[]> {
  const formatted = formatDocumentForEmbedding(title, content);
  return generateEmbedding(formatted, options);
}

/**
 * Generates a 768-dimensional query embedding using gemini-embedding-2
 * with Google's documented retrieval query task-instruction format.
 */
export async function generateQueryEmbedding(
  query: string,
  options: EmbeddingGenerationOptions = {}
): Promise<number[]> {
  const formatted = formatQueryForEmbedding(query);
  return generateEmbedding(formatted, options);
}
