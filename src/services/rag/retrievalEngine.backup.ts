import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

export interface KnowledgeSection {
  heading: string;
  content: string;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  category: string;
  tags: string[];
  effectiveDate: string;
  summary: string;
  sections: KnowledgeSection[];
}

export interface KnowledgeBaseData {
  version: string;
  lastUpdated: string;
  organization: string;
  documents: KnowledgeDocument[];
}

export interface RetrievedChunk {
  documentId: string;
  documentTitle: string;
  category: string;
  sectionHeading: string;
  content: string;
  relevanceScore: number;
  matchedTerms: string[];
}

export interface RAGResponse {
  success: boolean;
  answer: string;
  sources: Array<{
    id: string;
    title: string;
    category: string;
    section: string;
    excerpt: string;
    relevanceScore: number;
  }>;
  hasRelevantKnowledge: boolean;
  query: string;
  retrievalMetadata: {
    chunksRetrieved: number;
    highestScore: number;
    modelUsed: string;
    engineType: 'Gemini-3.8-Flash RAG' | 'Deterministic Knowledge Synthesizer';
    datasetGrounding?: string;
  };
}

let cachedKnowledge: KnowledgeBaseData | null = null;

export function getKnowledgeBase(): KnowledgeBaseData {
  if (cachedKnowledge) return cachedKnowledge;
  const filePath = path.join(process.cwd(), 'src', 'data', 'logistics_knowledge_base.json');
  if (!fs.existsSync(filePath)) {
    throw new Error(`Knowledge base file not found at: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, 'utf-8');
  cachedKnowledge = JSON.parse(raw) as KnowledgeBaseData;
  return cachedKnowledge;
}

// Tokenize and normalize query text
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 1 && !STOP_WORDS.has(t));
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'in', 'to', 'for', 'of', 'or', 'by',
  'with', 'as', 'do', 'does', 'what', 'how', 'when', 'where', 'who', 'why', 'can', 'should',
  'our', 'my', 'we', 'you', 'it', 'its', 'be', 'are', 'was', 'were', 'have', 'has', 'had'
]);

// Synonym & Domain Expansion Dictionary
const DOMAIN_SYNONYMS: Record<string, string[]> = {
  'late': ['delay', 'sla', 'excursion', 'tier', 'slowdown', 'behind'],
  'delay': ['late', 'sla', 'behind', 'escalation', 'slowdown', 'traffic'],
  'temperature': ['cold-chain', 'perishable', 'refrigerated', 'frozen', 'chilled', 'celsius', 'sensor', 'excursion'],
  'cold': ['cold-chain', 'temperature', 'refrigerated', 'perishable', 'frozen'],
  'signature': ['pod', 'proof', 'recipient', 'absent', 'id', 'handover'],
  'absent': ['failed', 'leave', 'unattended', 'reschedule', 'rts', 'attempts'],
  'failed': ['absent', 'reschedule', 'return', 'attempts', 'undelivered'],
  'battery': ['lithium', 'hazmat', 'dangerous', 'iata', 'un3481'],
  'lithium': ['battery', 'hazmat', 'dangerous', 'iata', 'charge'],
  'hazardous': ['hazmat', 'dangerous', 'adr', 'flammable', 'prohibited'],
  'customs': ['invoice', 'hs', 'tariff', 'duty', 'ddp', 'dap', 'de minimis', 'border', 'clearance'],
  'duty': ['customs', 'ddp', 'dap', 'ddu', 'tariff', 'taxes', 'vat'],
  'duties': ['customs', 'ddp', 'dap', 'ddu', 'tariff', 'taxes', 'vat'],
  'cutoff': ['hub', 'hours', 'departure', 'milan', 'schedule', 'shift', 'nightly'],
  'hours': ['cutoff', 'schedule', 'transit', 'sla', 'shift'],
  'milan': ['hub', 'depot', 'cutoff', 'linehaul', 'ripamonti', 'central'],
  'bike': ['courier', 'cargo', 'payload', 'dimensions', 'capacity', 'urban', 'weight'],
  'weight': ['mass', 'volumetric', 'heavy', 'kg', 'grams', 'capacity', 'dimensions'],
  'flight': ['air', 'expedited', 'plane', 'airfreight', 'airport', 'priority'],
  'ship': ['maritime', 'port', 'freight', 'sea', 'ocean', 'container'],
  'road': ['truck', 'ground', 'linehaul', 'highway', 'courier']
};

export function retrieveRelevantKnowledge(
  query: string,
  categoryFilter?: string,
  topK: number = 4
): RetrievedChunk[] {
  const kb = getKnowledgeBase();
  const rawTokens = tokenize(query);

  if (rawTokens.length === 0) {
    return [];
  }

  // Expand query tokens with domain synonyms
  const queryTokens = new Set<string>(rawTokens);
  for (const token of rawTokens) {
    const syns = DOMAIN_SYNONYMS[token];
    if (syns) {
      syns.forEach(s => queryTokens.add(s));
    }
  }

  const queryTerms = Array.from(queryTokens);
  const scoredChunks: RetrievedChunk[] = [];

  for (const doc of kb.documents) {
    if (categoryFilter && categoryFilter !== 'all' && doc.category.toLowerCase() !== categoryFilter.toLowerCase()) {
      continue;
    }

    const docIdLower = doc.id.toLowerCase();
    const docTitleLower = doc.title.toLowerCase();
    const docTags = doc.tags.map(t => t.toLowerCase());

    for (const sec of doc.sections) {
      const headingLower = sec.heading.toLowerCase();
      const contentLower = sec.content.toLowerCase();
      const fullText = `${docIdLower} ${docTitleLower} ${docTags.join(' ')} ${headingLower} ${contentLower}`;

      let matches = 0;
      const matchedTerms: string[] = [];

      for (const term of queryTerms) {
        if (fullText.includes(term)) {
          matches++;
          matchedTerms.push(term);
        }
      }

      if (matches === 0) continue;

      // Calculate BM25-style term weight and domain relevance score
      let score = 0;

      // Exact ID boost
      if (query.toLowerCase().includes(docIdLower)) score += 0.50;

      // Title & Tag matches boost
      for (const t of rawTokens) {
        if (docTitleLower.includes(t)) score += 0.25;
        if (docTags.includes(t)) score += 0.20;
        if (headingLower.includes(t)) score += 0.20;
      }

      // Content coverage ratio
      const coverage = matches / Math.max(1, queryTerms.length);
      score += coverage * 0.35;

      const relevanceScore = Math.min(0.99, Math.round(score * 100) / 100);

      if (relevanceScore >= 0.15) {
        scoredChunks.push({
          documentId: doc.id,
          documentTitle: doc.title,
          category: doc.category,
          sectionHeading: sec.heading,
          content: sec.content,
          relevanceScore,
          matchedTerms
        });
      }
    }
  }

  // Sort by relevance score descending
  scoredChunks.sort((a, b) => b.relevanceScore - a.relevanceScore);

  return scoredChunks.slice(0, topK);
}

// Generate grounded RAG response
export async function executeLogisticsRAG(
  query: string,
  categoryFilter?: string,
  liveContext?: {
    orderRecord?: any;
    monitorRecord?: any;
    delayStats?: any;
  }
): Promise<RAGResponse> {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      success: false,
      answer: 'Please enter a logistics operational inquiry (e.g. cold-chain protocols, delay escalation tiers, customs documentation, hub cutoffs, or carrier SLA windows).',
      sources: [],
      hasRelevantKnowledge: false,
      query: '',
      retrievalMetadata: {
        chunksRetrieved: 0,
        highestScore: 0,
        modelUsed: 'none',
        engineType: 'Deterministic Knowledge Synthesizer'
      }
    };
  }

  // Step 1: Retrieve matching knowledge chunks from approved company repository
  const chunks = retrieveRelevantKnowledge(trimmed, categoryFilter, 3);
  const highestScore = chunks.length > 0 ? chunks[0].relevanceScore : 0;
  const hasRelevantKnowledge = chunks.length > 0 && highestScore >= 0.20;

  // Step 2: Format sources list
  const sources = chunks.map(c => ({
    id: c.documentId,
    title: c.documentTitle,
    category: c.category,
    section: c.sectionHeading,
    excerpt: c.content,
    relevanceScore: c.relevanceScore
  }));

  // Step 3: Check if Gemini API is configured
  const apiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();

  if (apiKey && hasRelevantKnowledge) {
    try {
      const ai = new GoogleGenAI({ apiKey });

      // Grounding context
      const knowledgeContext = chunks
        .map(
          c =>
            `[DOCUMENT: ${c.documentId} - ${c.documentTitle}]\nSection: ${c.sectionHeading}\nContent: ${c.content}`
        )
        .join('\n\n');

      let liveDataSnippet = '';
      if (liveContext?.orderRecord) {
        liveDataSnippet += `\n[LIVE ORDERS_LOGISTICS RECORD]:\n${JSON.stringify(liveContext.orderRecord, null, 2)}\n`;
      }
      if (liveContext?.monitorRecord) {
        liveDataSnippet += `\n[LIVE MONITORS_LOGISTICS TELEMETRY]:\n${JSON.stringify(liveContext.monitorRecord, null, 2)}\n`;
      }
      if (liveContext?.delayStats) {
        liveDataSnippet += `\n[VERIFIED DATACO DELAY METRICS]:\n${JSON.stringify(liveContext.delayStats, null, 2)}\n`;
      }

      const prompt = `You are the official LogiControl AI Logistics Operations Control Tower Assistant.
Your job is to assist logistics dispatchers, operations managers, and freight controllers using ONLY the approved company documentation and verified database records provided below.

CRITICAL OPERATIONAL RULES:
1. Answer using the retrieved approved company documents and verified metrics below.
2. Clearly cite the document ID (e.g. SOP-LOG-01, POL-SHP-02, REG-CUS-01, HUB-NET-01) when referencing rules, thresholds, or procedures.
3. If the user question is NOT covered by the provided documents or verified live data, clearly state: "The approved company knowledge base does not contain specific documentation on this topic." Do NOT fabricate company policies or SLA guarantees.
4. Distinguish between retrieved company policy and live shipment status.
5. Provide a professional, structured, and actionable answer with clear operational bullet points.

APPROVED COMPANY KNOWLEDGE BASE EXCERPTS:
${knowledgeContext}
${liveDataSnippet ? `\nVERIFIED DATABASE RECORDS:\n${liveDataSnippet}` : ''}

USER INQUIRY:
"${trimmed}"`;

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini API timeout / rate limit')), 4000)
      );

      const response = await Promise.race([
        ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt
        }),
        timeoutPromise
      ]);

      if (response && response.text) {
        return {
          success: true,
          answer: response.text.trim(),
          sources,
          hasRelevantKnowledge: true,
          query: trimmed,
          retrievalMetadata: {
            chunksRetrieved: chunks.length,
            highestScore,
            modelUsed: 'gemini-3.8-flash',
            engineType: 'Gemini-3.8-Flash RAG',
            datasetGrounding: liveDataSnippet ? 'Active Supabase Grounding' : 'Knowledge Base Documents'
          }
        };
      }
    } catch (err: any) {
      console.warn('Gemini RAG call encountered transient issue, engaging verified domain synthesizer fallback:', err.message);
    }
  }

  // Step 4: Deterministic Grounded Synthesis Fallback
  // (Safe, highly accurate, never invents non-existent policies or numbers)
  if (!hasRelevantKnowledge) {
    return {
      success: true,
      answer: `No relevant approved logistics SOPs, policies, or network rules were found in the company knowledge base matching "${trimmed}".\n\n**Search Guidance:**\n• For delay escalation workflows, search **"delay escalation"** or **"tier classification"** (SOP-LOG-01).\n• For temperature regimes and telemetry excursions, search **"cold-chain"** or **"perishable cargo"** (SOP-LOG-02).\n• For urban courier handovers and missed recipients, search **"failed delivery"** or **"recipient absent"** (SOP-LOG-03).\n• For hub schedules, linehaul transit, and cutoffs, search **"hub cutoff"** or **"Milan depot"** (HUB-NET-01).\n• For customs, HS codes, and Incoterms, search **"commercial invoice"** or **"DDP vs DAP"** (REG-CUS-01 / 02).\n• For specific shipment tracking, enter the Order ID (e.g. **ORD-2024-101**).`,
      sources: [],
      hasRelevantKnowledge: false,
      query: trimmed,
      retrievalMetadata: {
        chunksRetrieved: 0,
        highestScore: 0,
        modelUsed: 'deterministic-knowledge-synthesizer',
        engineType: 'Deterministic Knowledge Synthesizer'
      }
    };
  }

  // Synthesize answer directly from top retrieved chunks
  const primaryChunk = chunks[0];
  const secondaryChunks = chunks.slice(1);

  let synthesizedAnswer = `### **${primaryChunk.documentTitle}** (\`${primaryChunk.documentId}\`)\n`;
  synthesizedAnswer += `**Category**: ${primaryChunk.category} | **Section**: ${primaryChunk.sectionHeading}\n\n`;
  synthesizedAnswer += `${primaryChunk.content}\n\n`;

  if (secondaryChunks.length > 0) {
    synthesizedAnswer += `#### **Related Approved Protocols:**\n`;
    for (const sec of secondaryChunks) {
      synthesizedAnswer += `• **${sec.documentTitle}** (\`${sec.documentId}\` — *${sec.sectionHeading}*):\n  ${sec.content}\n\n`;
    }
  }

  if (liveContext?.orderRecord) {
    synthesizedAnswer += `#### **Live Shipment Grounding (${liveContext.orderRecord.OrderID}):**\n`;
    synthesizedAnswer += `• Recipient: ${liveContext.orderRecord.DeliverToRecipientName} (${liveContext.orderRecord.DropOffLocation})\n`;
    synthesizedAnswer += `• Status: ${liveContext.orderRecord.isDelivered ? 'Delivered' : 'In Transit'} | Courier Vehicle: ${liveContext.orderRecord.AllocatedBikeID || 'Unassigned'}\n`;
    if (liveContext.monitorRecord?.locations?.length > 0) {
      const lastWp = liveContext.monitorRecord.locations[liveContext.monitorRecord.locations.length - 1];
      synthesizedAnswer += `• Latest GPS Waypoint: ${lastWp.address || 'In transit'} (${lastWp.speed_kmh || 0} km/h)\n`;
    }
  }

  return {
    success: true,
    answer: synthesizedAnswer.trim(),
    sources,
    hasRelevantKnowledge: true,
    query: trimmed,
    retrievalMetadata: {
      chunksRetrieved: chunks.length,
      highestScore,
      modelUsed: 'deterministic-knowledge-synthesizer',
      engineType: 'Deterministic Knowledge Synthesizer',
      datasetGrounding: liveContext ? 'Active Supabase Grounding' : 'Knowledge Base Documents'
    }
  };
}
