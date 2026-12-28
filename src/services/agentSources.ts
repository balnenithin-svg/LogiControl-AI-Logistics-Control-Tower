export type AgentSource = {
  id: string;
  title: string;
  section: string;
  excerpt?: string;
};

export type NormalizedAgentSources = {
  sources: AgentSource[];
  hasSourceDetails: boolean;
};

const asRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;

const titleKeys = ['document_title', 'title', 'name', 'document_name', 'file_name', 'source_name'];
const sectionKeys = ['section_heading', 'section', 'section_name', 'heading', 'category'];
const excerptKeys = ['excerpt', 'content', 'text', 'snippet'];
const idKeys = ['chunk_id', 'id', 'source_id', 'document_id'];
const containerKeys = new Set([
  'data',
  'documents',
  'items',
  'matches',
  'results',
  'sources',
  'source_details',
  'citations',
  'chunks'
]);

const findString = (value: unknown, keys: string[], seen = new Set<object>()): string => {
  if (!value || typeof value !== 'object' || seen.has(value)) return '';
  seen.add(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findString(item, keys, seen);
      if (found) return found;
    }
    return '';
  }

  const record = value as Record<string, unknown>;
  for (const key of keys) {
    const candidate = record[key];
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
  }
  for (const candidate of Object.values(record)) {
    if (typeof candidate === 'string' && candidate.trim()) continue;
    const found = findString(candidate, keys, seen);
    if (found) return found;
  }
  return '';
};

const normalizeSourceRecord = (source: Record<string, unknown>, index: number): AgentSource | null => {
  const title = findString(source, titleKeys);
  const section = findString(source, sectionKeys);
  const excerpt = findString(source, excerptKeys);
  const id = findString(source, idKeys);

  if (!title && !section && !excerpt && !id) return null;

  return {
    id: id || `source-${index + 1}`,
    title: title || `Knowledge base source ${index + 1}`,
    section: section || 'Section not specified',
    ...(excerpt ? { excerpt } : {})
  };
};

const normalizeSources = (value: unknown, nextIndex: () => number, depth = 0): AgentSource[] => {
  if (depth > 10) return [];

  if (Array.isArray(value)) {
    return value.flatMap((item) => normalizeSources(item, nextIndex, depth + 1));
  }

  if (typeof value === 'string') {
    const title = value.trim();
    return title
      ? [{ id: `source-${nextIndex() + 1}`, title, section: 'Section not specified' }]
      : [];
  }

  const source = asRecord(value);
  if (!source) return [];

  const hasDirectSourceFields = [...titleKeys, ...sectionKeys, ...excerptKeys, ...idKeys]
    .some((key) => typeof source[key] === 'string' && !!(source[key] as string).trim());
  const nestedCollections = Object.entries(source)
    .filter(([key, child]) =>
      containerKeys.has(key.toLowerCase()) && (Array.isArray(child) || asRecord(child) !== null)
    )
    .map(([, child]) => child);

  if (nestedCollections.length && !hasDirectSourceFields) {
    return nestedCollections.flatMap((child) => normalizeSources(child, nextIndex, depth + 1));
  }

  const normalized = normalizeSourceRecord(source, nextIndex());
  return normalized ? [normalized] : [];
};

const hasSourcePayload = (value: unknown): boolean => {
  if (typeof value === 'string') return !!value.trim();
  if (Array.isArray(value)) return value.some((item) => item !== null && item !== undefined);
  const record = asRecord(value);
  return !!record && Object.keys(record).length > 0;
};

const hasStructuredSourceEntry = (value: unknown, depth = 0): boolean => {
  if (depth > 10 || !value || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasStructuredSourceEntry(item, depth + 1));
  }
  const record = value as Record<string, unknown>;
  const hasDirectFields = [...titleKeys, ...sectionKeys, ...excerptKeys, ...idKeys]
    .some((key) => typeof record[key] === 'string' && !!(record[key] as string).trim());
  if (hasDirectFields) return true;
  return Object.values(record).some((child) => hasStructuredSourceEntry(child, depth + 1));
};

const normalizeList = (value: unknown): AgentSource[] => {
  let index = 0;
  return normalizeSources(value, () => index++);
};

const unwrapSourcePayload = (payload: Record<string, unknown>): Record<string, unknown> => {
  if (payload.sources !== undefined || payload.source_details !== undefined) {
    return payload;
  }
  for (const key of ['data', 'result', 'response']) {
    const nested = asRecord(payload[key]);
    if (nested && (nested.sources !== undefined || nested.source_details !== undefined)) {
      return nested;
    }
  }
  return payload;
};

export const normalizeAgentSources = (payload: Record<string, unknown>): NormalizedAgentSources => {
  const sourcePayload = unwrapSourcePayload(payload);
  const normalizedSources = normalizeList(sourcePayload.sources);
  const normalizedDetails = normalizeList(sourcePayload.source_details);
  const sources =
    normalizedSources.length && (hasStructuredSourceEntry(sourcePayload.sources) || !normalizedDetails.length)
      ? normalizedSources
      : normalizedDetails;

  return {
    sources,
    hasSourceDetails: hasSourcePayload(sourcePayload.sources) || hasSourcePayload(sourcePayload.source_details)
  };
};
