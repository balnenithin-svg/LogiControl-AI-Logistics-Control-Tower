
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

  const filePath = path.join(
    process.cwd(),
    'src',
    'data',
    'logistics_knowledge_base.json'
  );

  if (!fs.existsSync(filePath)) {
    throw new Error(`Knowledge base file not found at: ${filePath}`);
  }

  const raw = fs.readFileSync(filePath, 'utf-8');
  cachedKnowledge = JSON.parse(raw) as KnowledgeBaseData;

  return cachedKnowledge;
}

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'in', 'to',
  'for', 'of', 'or', 'by', 'with', 'as', 'do', 'does', 'what',
  'how', 'when', 'where', 'who', 'why', 'can', 'should', 'our',
  'my', 'we', 'you', 'it', 'its', 'be', 'are', 'was', 'were',
  'have', 'has', 'had', 'i', 'me', 'this', 'that', 'than',
  'then', 'their', 'them', 'from', 'about'
]);

const WORD_NORMALIZATION: Record<string, string> = {
  delayed: 'delay',
  delays: 'delay',
  delaying: 'delay',
  lateness: 'late',
  shipments: 'shipment',
  hours: 'hour',
  hrs: 'hour',
  escalations: 'escalation',
  escalated: 'escalation',
  escalating: 'escalation',
  procedures: 'procedure',
  actions: 'action',
  drivers: 'driver',
  carriers: 'carrier',
  customers: 'customer',
  policies: 'policy'
};

const DOMAIN_SYNONYMS: Record<string, string[]> = {
  late: ['delay', 'sla', 'behind', 'overdue'],
  delay: ['late', 'sla', 'behind', 'escalation', 'slowdown'],
  shipment: ['consignment', 'order', 'freight', 'cargo'],
  escalation: ['tier', 'critical', 'duty lead', 'incident'],
  temperature: ['cold-chain', 'perishable', 'refrigerated', 'frozen', 'chilled'],
  cold: ['cold-chain', 'temperature', 'refrigerated', 'perishable', 'frozen'],
  signature: ['pod', 'proof', 'recipient', 'handover'],
  absent: ['failed', 'unattended', 'reschedule', 'rts'],
  failed: ['absent', 'reschedule', 'return', 'undelivered'],
  battery: ['lithium', 'hazmat', 'dangerous', 'iata'],
  lithium: ['battery', 'hazmat', 'dangerous', 'iata'],
  hazardous: ['hazmat', 'dangerous', 'adr', 'flammable'],
  customs: ['invoice', 'hs', 'tariff', 'duty', 'ddp', 'dap', 'clearance'],
  duty: ['customs', 'ddp', 'dap', 'tariff', 'taxes', 'vat'],
  cutoff: ['hub', 'departure', 'schedule', 'shift'],
  hours: ['cutoff', 'schedule', 'transit', 'sla'],
  milan: ['hub', 'depot', 'cutoff', 'linehaul'],
  bike: ['courier', 'cargo', 'payload', 'capacity'],
  weight: ['mass', 'volumetric', 'heavy', 'kg', 'capacity'],
  flight: ['air', 'expedited', 'airfreight', 'airport'],
  ship: ['maritime', 'port', 'freight', 'sea', 'ocean'],
  road: ['truck', 'ground', 'linehaul', 'highway']
};

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(term => term.length > 1 && !STOP_WORDS.has(term))
    .map(term => WORD_NORMALIZATION[term] || term);
}

function normalizeDocumentText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .map(term => WORD_NORMALIZATION[term] || term)
    .join(' ');
}

export function retrieveRelevantKnowledge(
  query: string,
  categoryFilter?: string,
  topK: number = 4
): RetrievedChunk[] {
  const kb = getKnowledgeBase();
  const rawTokens = tokenize(query);

  if (rawTokens.length === 0) return [];

  const queryTokens = [...new Set(rawTokens)];

  const expandedTokens = new Set<string>(queryTokens);

  for (const token of queryTokens) {
    for (const synonym of DOMAIN_SYNONYMS[token] || []) {
      expandedTokens.add(normalizeDocumentText(synonym));
    }
  }

  const queryLower = query.toLowerCase();
  const scoredChunks: RetrievedChunk[] = [];

  const isDelayQuery =
    /\b(delay|delayed|delays|late|lateness|behind|overdue)\b/i.test(query);

  const isCriticalDelayQuery =
    isDelayQuery &&
    (
      /\b24\s*(hours?|hrs?|h)\b/i.test(query) ||
      /\bmore than 24\b/i.test(query) ||
      /\bover 24\b/i.test(query) ||
      /\bcritical\b/i.test(query)
    );

  for (const doc of kb.documents) {
    if (
      categoryFilter &&
      categoryFilter !== 'all' &&
      doc.category.toLowerCase() !== categoryFilter.toLowerCase()
    ) {
      continue;
    }

    const docIdLower = doc.id.toLowerCase();
    const titleLower = normalizeDocumentText(doc.title);
    const tagsLower = doc.tags.map(normalizeDocumentText);

    for (const sec of doc.sections) {
      const headingLower = normalizeDocumentText(sec.heading);
      const contentLower = normalizeDocumentText(sec.content);

      const metadataText =
        `${docIdLower} ${titleLower} ${tagsLower.join(' ')} ${headingLower}`;

      const fullText =
        `${metadataText} ${contentLower}`;

      const matchedTerms: string[] = [];

      let originalMatches = 0;
      let synonymMatches = 0;

      for (const token of queryTokens) {
        if (fullText.includes(token)) {
          originalMatches++;
          matchedTerms.push(token);
        } else {
          const synonyms = DOMAIN_SYNONYMS[token] || [];
          const foundSynonym = synonyms.some(synonym =>
            fullText.includes(normalizeDocumentText(synonym))
          );

          if (foundSynonym) {
            synonymMatches++;
            matchedTerms.push(token);
          }
        }
      }

      if (originalMatches === 0 && synonymMatches === 0) {
        continue;
      }

      let score = 0;

      // Original query coverage. Synonyms do not inflate the denominator.
      const coverage =
        (originalMatches + synonymMatches * 0.65) /
        Math.max(1, queryTokens.length);

      score += coverage * 0.45;

      // Document title relevance.
      for (const token of queryTokens) {
        if (titleLower.includes(token)) score += 0.10;
      }

      // Tag relevance.
      for (const token of queryTokens) {
        if (tagsLower.some(tag => tag.includes(token))) {
          score += 0.06;
        }
      }

      // Section heading relevance.
      for (const token of queryTokens) {
        if (headingLower.includes(token)) score += 0.12;
      }

      // Exact document ID match.
      if (queryLower.includes(docIdLower)) {
        score += 0.30;
      }

      // Delay-related relevance.
      if (
        isDelayQuery &&
        /\b(delay|late|escalation|tier|behind)\b/i.test(
          `${doc.title} ${sec.heading} ${sec.content}`
        )
      ) {
        score += 0.15;
      }

      // Critical delay and Tier 3 escalation relevance.
      if (
        isCriticalDelayQuery &&
        /\b(tier 3|critical|24 hour|duty lead|immediately|escalat|incident)\b/i.test(
          `${sec.heading} ${sec.content}`
        )
      ) {
        score += 0.25;
      }

      // Explicit time threshold relevance.
      if (
        /\b24\s*(hours?|hrs?|h)\b/i.test(query) &&
        /\b24\s*(hours?|hrs?|h)\b/i.test(sec.content)
      ) {
        score += 0.15;
      }

      const relevanceScore = Math.min(
        0.99,
        Math.round(score * 100) / 100
      );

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

  scoredChunks.sort((a, b) => b.relevanceScore - a.relevanceScore);

  return scoredChunks.slice(0, topK);
}

// Generate grounded RAG response.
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

  // Retrieve a wider selection so relevant escalation instructions
  // are less likely to be missed.
  const chunks = retrieveRelevantKnowledge(trimmed, categoryFilter, 5);

  const highestScore = chunks.length > 0
    ? chunks[0].relevanceScore
    : 0;

  const hasRelevantKnowledge =
    chunks.length > 0 && highestScore >= 0.20;

  const sources = chunks.map(chunk => ({
    id: chunk.documentId,
    title: chunk.documentTitle,
    category: chunk.category,
    section: chunk.sectionHeading,
    excerpt: chunk.content,
    relevanceScore: chunk.relevanceScore
  }));

  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    ''
  ).trim();

  if (apiKey && hasRelevantKnowledge) {
    try {
      const ai = new GoogleGenAI({ apiKey });

      const knowledgeContext = chunks
        .map(chunk =>
          `[DOCUMENT: ${chunk.documentId} - ${chunk.documentTitle}]
Section: ${chunk.sectionHeading}
Content: ${chunk.content}`
        )
        .join('\n\n');

      let liveDataSnippet = '';

      if (liveContext?.orderRecord) {
        liveDataSnippet +=
          `\n[LIVE ORDERS_LOGISTICS RECORD]:\n${JSON.stringify(liveContext.orderRecord, null, 2)}\n`;
      }

      if (liveContext?.monitorRecord) {
        liveDataSnippet +=
          `\n[LIVE MONITORS_LOGISTICS TELEMETRY]:\n${JSON.stringify(liveContext.monitorRecord, null, 2)}\n`;
      }

      if (liveContext?.delayStats) {
        liveDataSnippet +=
          `\n[VERIFIED DATACO DELAY METRICS]:\n${JSON.stringify(liveContext.delayStats, null, 2)}\n`;
      }

      const prompt = `You are the official LogiControl AI Logistics Operations Control Tower Assistant.

Use ONLY the approved company documentation and verified database records provided below.

CRITICAL OPERATIONAL RULES:
1. Answer using the retrieved approved company documents and verified metrics.
2. Cite document IDs such as SOP-LOG-01 when referencing procedures or thresholds.
3. Never invent company policies, escalation rules, SLA guarantees, or numbers.
4. Distinguish company policy from live shipment status.
5. Provide clear, actionable operational steps.
6. When multiple sections of the same SOP are provided, combine the relevant instructions into one coherent answer.
7. Do not stop at classifying a delay. Include the documented escalation, incident logging, and customer notification steps when those sections are provided.
8. If the supplied documents do not contain the requested information, clearly say: "The approved company knowledge base does not contain specific documentation on this topic."

APPROVED COMPANY KNOWLEDGE BASE:
${knowledgeContext}

${liveDataSnippet ? `VERIFIED DATABASE RECORDS:\n${liveDataSnippet}` : ''}

USER INQUIRY:
"${trimmed}"`;

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error('Gemini API timeout / rate limit')),
          10000
        )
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
            datasetGrounding: liveDataSnippet
              ? 'Active Supabase Grounding'
              : 'Knowledge Base Documents'
          }
        };
      }
    } catch (err: any) {
      console.warn(
        'Gemini RAG call encountered transient issue, engaging verified domain synthesizer fallback:',
        err.message
      );
    }
  }

  // Deterministic grounded synthesis fallback.
  if (!hasRelevantKnowledge) {
    return {
      success: true,
      answer: `No relevant approved logistics SOPs, policies, or network rules were found in the company knowledge base matching "${trimmed}".

**Search Guidance:**
• For delay escalation workflows, search **"delay escalation"** or **"tier classification"** (SOP-LOG-01).
• For temperature regimes and telemetry excursions, search **"cold-chain"** or **"perishable cargo"** (SOP-LOG-02).
• For urban courier handovers and missed recipients, search **"failed delivery"** or **"recipient absent"** (SOP-LOG-03).
• For hub schedules, linehaul transit, and cutoffs, search **"hub cutoff"** or **"Milan depot"** (HUB-NET-01).
• For customs, HS codes, and Incoterms, search **"commercial invoice"** or **"DDP vs DAP"** (REG-CUS-01 / 02).
• For specific shipment tracking, enter the Order ID (e.g. **ORD-2024-101**).`,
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

  // Build a grounded answer from retrieved knowledge.
  const primaryChunk = chunks[0];
  const secondaryChunks = chunks.slice(1);

  let synthesizedAnswer =
    `### **${primaryChunk.documentTitle}** (\`${primaryChunk.documentId}\`)\n`;

  synthesizedAnswer +=
    `**Category**: ${primaryChunk.category} | **Section**: ${primaryChunk.sectionHeading}\n\n`;

  synthesizedAnswer += `${primaryChunk.content}\n\n`;

  if (secondaryChunks.length > 0) {
    synthesizedAnswer += `#### **Related Approved Protocols:**\n`;

    for (const chunk of secondaryChunks) {
      synthesizedAnswer +=
        `• **${chunk.documentTitle}** (\`${chunk.documentId}\` — *${chunk.sectionHeading}*):\n${chunk.content}\n\n`;
    }
  }

  if (liveContext?.orderRecord) {
    synthesizedAnswer +=
      `#### **Live Shipment Grounding (${liveContext.orderRecord.OrderID}):**\n`;

    synthesizedAnswer +=
      `• Recipient: ${liveContext.orderRecord.DeliverToRecipientName} (${liveContext.orderRecord.DropOffLocation})\n`;

    synthesizedAnswer +=
      `• Status: ${liveContext.orderRecord.isDelivered ? 'Delivered' : 'In Transit'} | Courier Vehicle: ${liveContext.orderRecord.AllocatedBikeID || 'Unassigned'}\n`;

    if (liveContext.monitorRecord?.locations?.length > 0) {
      const lastWp =
        liveContext.monitorRecord.locations[
          liveContext.monitorRecord.locations.length - 1
        ];

      synthesizedAnswer +=
        `• Latest GPS Waypoint: ${lastWp.address || 'In transit'} (${lastWp.speed_kmh || 0} km/h)\n`;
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
      datasetGrounding: liveContext
        ? 'Active Supabase Grounding'
        : 'Knowledge Base Documents'
    }
  };
}
