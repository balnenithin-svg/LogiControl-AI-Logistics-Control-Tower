import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  X,
  Send,
  Sparkles,
  Database,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  BookOpen,
  FileText,
  HelpCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  AlertTriangle,
  RotateCcw,
  Search,
  Filter,
  Layers,
  Info
} from 'lucide-react';
import {
  DataCoRecord,
  OrderLogisticsRecord,
  MonitorLogisticsRecord,
  RAGSourceReference,
  RAGQueryResponse,
  KnowledgeBaseDocSummary
} from '../../types/logistics';
import {
  queryLogisticsRAG,
  fetchKnowledgeBaseCatalog
} from '../../services/supabase';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  operationsAssistant?: boolean;
  initialQuery?: string;
  dataCoRecords?: DataCoRecord[];
  orders?: OrderLogisticsRecord[];
  monitors?: MonitorLogisticsRecord[];
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  sources?: RAGSourceReference[];
  hasRelevantKnowledge?: boolean;
  metadata?: {
    modelUsed?: string;
    engineType?: string;
    datasetGrounding?: string;
    highestScore?: number;
  };
  isError?: boolean;
}

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  isOpen,
  onClose,
  operationsAssistant = false,
  initialQuery,
  dataCoRecords = [],
  orders = [],
  monitors = []
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init_1',
      sender: 'assistant',
      text: 'Welcome to the **LogiControl AI Logistics Operations Control Tower**. I answer operational inquiries using our **approved company logistics knowledge base** (SOPs, shipping policies, carrier SLAs, customs rules, and hub directories) combined with recorded telemetry records.\n\nAsk me about delay escalation workflows, cold-chain temperature thresholds, recipient absent protocols, hub cutoffs, or recorded shipment tracking.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      hasRelevantKnowledge: true,
      metadata: {
        modelUsed: 'gemini-3.8-flash',
        engineType: 'Gemini-3.8-Flash RAG / Grounded Synthesizer'
      }
    }
  ]);

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isMaximized, setIsMaximized] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});

  // Knowledge base catalog metadata
  const [kbDocs, setKbDocs] = useState<KnowledgeBaseDocSummary[]>([]);
  const [kbCategories, setKbCategories] = useState<string[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Suggested operational prompt buttons
  const suggestedPrompts = [
    { label: 'Delay Escalation SOP', query: 'What is the mandatory notification timeline for Tier 2 and Tier 3 delays?' },
    { label: 'Cold-Chain Protocol', query: 'What are the temperature standards and excursion limits for cold-chain cargo?' },
    { label: 'Failed Delivery / Absent Recipient', query: 'What is the protocol when a recipient is absent during urban courier delivery?' },
    { label: 'Milan Hub Cutoffs', query: 'What are the cutoff hours and linehaul departure times for Milan Central Depot?' },
    { label: 'Customs & HS Codes', query: 'What documentation is required on a commercial invoice for international customs?' },
    { label: 'Bike Fleet Limits', query: 'What are the maximum weight and payload limits for cargo bikes?' },
    { label: 'Order Telemetry Audit', query: 'What is the recorded status and GPS waypoints for ORD-2024-101?' }
  ];

  // Load knowledge base catalog on mount or when modal opens
  useEffect(() => {
    if (isOpen) {
      loadCatalog();
    }
  }, [isOpen]);

  // Pre-populate input when opened with initialQuery (e.g. from Waybill OCR)
  useEffect(() => {
    if (isOpen && initialQuery) {
      setInput(initialQuery);
    }
  }, [isOpen, initialQuery]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const loadCatalog = async () => {
    setIsLoadingCatalog(true);
    try {
      const data = await fetchKnowledgeBaseCatalog();
      setKbDocs(data.documents || []);
      setKbCategories(data.categories || []);
    } catch (err) {
      console.warn('Failed to load knowledge base catalog:', err);
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const handleSend = async (questionText?: string) => {
    const textToSend = (questionText || input).trim();
    if (!textToSend || isLoading) return;

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    if (!questionText) setInput('');
    setIsLoading(true);

    try {
      const result: RAGQueryResponse = await queryLogisticsRAG(
        textToSend,
        selectedCategory !== 'all' ? selectedCategory : undefined,
        operationsAssistant
      );

      const assistantMsg: ChatMessage = {
        id: `asst_${Date.now()}`,
        sender: 'assistant',
        text: result.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        sources: result.sources,
        hasRelevantKnowledge: result.hasRelevantKnowledge,
        isError: !result.success || Boolean(result.error),
        metadata: {
          modelUsed: result.retrievalMetadata?.modelUsed,
          engineType: result.retrievalMetadata?.engineType,
          datasetGrounding: result.retrievalMetadata?.datasetGrounding,
          highestScore: result.retrievalMetadata?.highestScore
        }
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          sender: 'assistant',
          text: `Inquiry processing error: ${err.message || 'Unable to connect to logistics RAG service.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSourceExpand = (sourceKey: string) => {
    setExpandedSources(prev => ({
      ...prev,
      [sourceKey]: !prev[sourceKey]
    }));
  };

  const clearChat = () => {
    setMessages([
      {
        id: 'init_reset',
        sender: 'assistant',
        text: 'Session reset. Ready for your next logistics operational inquiry.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        hasRelevantKnowledge: true
      }
    ]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-50 animate-in fade-in duration-150">
      <div
        className={`bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden transition-all duration-200 ${
          isMaximized
            ? 'w-full h-full max-w-7xl max-h-[96vh]'
            : 'w-full max-w-4xl h-[720px] max-h-[92vh]'
        }`}
      >
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-sm">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm tracking-tight">LogiControl AI Assistant</h3>
                <span className="text-[10px] font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  RAG Knowledge Retrieval Active
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-2">
                <span>Approved Logistics SOPs · Carrier SLAs · Customs Regulations</span>
                <span className="text-slate-600">|</span>
                <span className="text-emerald-400 font-mono text-[10px]">Strict Zero-Hallucination Policy</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* View Catalog Toggle */}
            <button
              onClick={() => setShowCatalog(!showCatalog)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                showCatalog
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
              title="Browse approved logistics documents"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Knowledge Catalog ({kbDocs.length || 10})</span>
            </button>

            {/* Clear Chat */}
            <button
              onClick={clearChat}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
              title="Clear conversation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* Maximize Toggle */}
            <button
              onClick={() => setIsMaximized(!isMaximized)}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
              title={isMaximized ? 'Restore size' : 'Maximize window'}
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Close */}
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition ml-1"
              title="Close assistant"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filter & Document Search Bar */}
        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            <span className="text-[10px] uppercase font-bold text-slate-400 mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3 text-slate-400" />
              Category:
            </span>
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              All Domains
            </button>
            <button
              onClick={() => setSelectedCategory('Standard Operating Procedures')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                selectedCategory === 'Standard Operating Procedures'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              SOPs
            </button>
            <button
              onClick={() => setSelectedCategory('Shipping Policies')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                selectedCategory === 'Shipping Policies'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Shipping Policies
            </button>
            <button
              onClick={() => setSelectedCategory('Customs & Compliance')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                selectedCategory === 'Customs & Compliance'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Customs & Compliance
            </button>
            <button
              onClick={() => setSelectedCategory('Hub & Network Rules')}
              className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                selectedCategory === 'Hub & Network Rules'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              Hub & Network
            </button>
          </div>

          <div className="text-[11px] text-slate-500 font-mono hidden md:flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Read-Only Operations Mode</span>
          </div>
        </div>

        {/* Body Area: Split View if Catalog Open, otherwise full chat */}
        <div className="flex-1 flex min-h-0 overflow-hidden bg-slate-100/50">
          {/* Main Chat Stream */}
          <div className="flex-1 flex flex-col min-h-0 bg-white">
            {/* Suggested Prompts Banner */}
            <div className="p-3 bg-slate-50/80 border-b border-slate-100 overflow-x-auto">
              <div className="flex items-center gap-2 whitespace-nowrap text-xs">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider shrink-0 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-500" />
                  Quick Queries:
                </span>
                {suggestedPrompts.map((p, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(p.query)}
                    disabled={isLoading}
                    className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50/50 transition text-[11px] disabled:opacity-50 cursor-pointer shadow-2xs shrink-0"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Messages */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs">
              {messages.map(msg => {
                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'} max-w-3xl ${
                      isUser ? 'ml-auto' : 'mr-auto'
                    }`}
                  >
                    {/* Sender Label */}
                    <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-slate-400">
                      {isUser ? (
                        <>
                          <span className="font-semibold text-slate-600">You</span>
                          <span>·</span>
                          <span className="font-mono">{msg.timestamp}</span>
                        </>
                      ) : (
                        <>
                          <div className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[9px] font-bold">
                            LC
                          </div>
                          <span className="font-semibold text-slate-700">LogiControl AI Engine</span>
                          <span>·</span>
                          <span className="font-mono">{msg.timestamp}</span>
                          {msg.metadata?.engineType && (
                            <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded font-mono">
                              {msg.metadata.engineType}
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Message Bubble */}
                    <div
                      className={`p-4 rounded-2xl leading-relaxed ${
                        isUser
                          ? 'bg-indigo-600 text-white rounded-tr-xs shadow-sm max-w-xl'
                          : msg.isError
                          ? 'bg-rose-50 text-rose-900 border border-rose-200 rounded-tl-xs shadow-2xs w-full'
                          : 'bg-slate-50 text-slate-900 border border-slate-200/90 rounded-tl-xs shadow-2xs w-full space-y-3'
                      }`}
                    >
                      {/* Formatted Text Content */}
                      <div className="space-y-2 whitespace-pre-line font-sans text-xs">
                        {msg.text}
                      </div>

                      {!isUser && !msg.isError && msg.hasRelevantKnowledge === false && (
                        <div
                          role="status"
                          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"
                        >
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          <div className="space-y-1">
                            <p className="font-semibold">No relevant knowledge found</p>
                            <p>
                              The approved logistics knowledge base did not contain enough information to answer this question.
                              Try rephrasing it or asking about a supported logistics topic.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Source Citations Drawer if Knowledge was Retrieved */}
                      {msg.sources && msg.sources.length > 0 && (
                        <div className="pt-3 border-t border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                              Approved Knowledge Sources ({msg.sources.length}):
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              Verified Company SOPs & Policies
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {msg.sources.map((src, idx) => {
                              const key = `${msg.id}_src_${idx}`;
                              const isExpanded = !!expandedSources[key];
                              return (
                                <div
                                  key={key}
                                  className="bg-white border border-slate-200 rounded-lg p-2.5 text-[11px] shadow-2xs space-y-1.5"
                                >
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-1.5 py-0.5 rounded text-[10px]">
                                        {src.id}
                                      </span>
                                      <span className="font-semibold text-slate-800">
                                        {src.title}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded font-mono font-semibold">
                                        {Math.round(src.relevanceScore * 100)}% Match
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => toggleSourceExpand(key)}
                                        className="text-slate-400 hover:text-slate-700 p-0.5"
                                      >
                                        {isExpanded ? (
                                          <ChevronUp className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    </div>
                                  </div>

                                  <div className="text-[10px] text-slate-500 font-medium">
                                    {src.category} · <em>{src.section}</em>
                                  </div>

                                  {isExpanded && (
                                    <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-600 bg-slate-50/80 p-2 rounded leading-relaxed font-mono text-[10.5px]">
                                      {src.excerpt}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Loading Indicator */}
              {isLoading && (
                <div className="flex flex-col items-start max-w-xl">
                  <div className="flex items-center gap-1.5 mb-1 px-1 text-[11px] text-slate-400">
                    <div className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[9px] font-bold">
                      LC
                    </div>
                    <span className="font-semibold text-slate-700">Retrieval & Grounding in progress...</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl rounded-tl-xs shadow-2xs space-y-2">
                    <div className="flex items-center gap-2 text-indigo-700 font-medium text-xs">
                      <div className="w-2 h-2 rounded-full bg-indigo-600 animate-ping"></div>
                      <span>Querying approved company SOPs and live telemetry...</span>
                    </div>
                    <div className="w-48 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className="w-full h-full bg-indigo-600 animate-pulse"></div>
                    </div>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3 bg-white border-t border-slate-200">
              <form
                onSubmit={e => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2"
              >
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    placeholder="Ask an operational logistics question (e.g. delay escalation tiers, cold-chain excursions, hub cutoffs, ORD-2024-101)..."
                    disabled={isLoading}
                    className="w-full pl-3.5 pr-10 py-2.5 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 text-slate-900 placeholder-slate-400 shadow-2xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="btn-primary-animated px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-sm shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Submit Query</span>
                </button>
              </form>

              <div className="flex items-center justify-between mt-2 px-1 text-[10px] text-slate-400">
                <span>RAG Grounding: Logistics Knowledge Base + Orders + Monitors + DataCo Supply Chain</span>
                <span className="font-mono">Model: Gemini-3.8-Flash RAG</span>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Approved Knowledge Base Catalog (Toggleable) */}
          {showCatalog && (
            <div className="w-80 border-l border-slate-200 bg-slate-50 flex flex-col min-h-0 animate-in slide-in-from-right duration-150">
              <div className="p-3 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  Approved Knowledge Documents
                </div>
                <button
                  onClick={() => setShowCatalog(false)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 overflow-y-auto space-y-2.5 flex-1 text-xs">
                {kbDocs.map(doc => (
                  <div
                    key={doc.id}
                    className="bg-white border border-slate-200 rounded-xl p-3 shadow-2xs space-y-1.5 hover:border-indigo-300 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[10px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                        {doc.id}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {doc.category}
                      </span>
                    </div>

                    <h5 className="font-bold text-slate-800 text-xs leading-tight">
                      {doc.title}
                    </h5>

                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {doc.summary}
                    </p>

                    <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400">{doc.sectionCount} sections</span>
                      <button
                        type="button"
                        onClick={() => handleSend(`Summarize the operational rules in ${doc.id}: ${doc.title}`)}
                        className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
                      >
                        Ask About This →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
