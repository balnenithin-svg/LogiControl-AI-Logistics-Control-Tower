-- ============================================================
-- Supabase SQL Migration: Knowledge Base & Vector Store Schema (Phase 1)
-- Migration: 20261111_knowledge_base_rag.sql
-- Description: Creates knowledge_documents and knowledge_chunks tables,
--              enables pgvector, configures GIN full-text and HNSW vector
--              indexes, enforces strict RBAC RLS policies, and idempotently
--              migrates the 10 approved LogiControl knowledge documents.
-- ============================================================

-- 1. Enable pgvector Extension (Idempotent)
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- 2. TABLE: public.knowledge_documents
-- Stores top-level document metadata, category, versioning, and summaries
-- ============================================================
CREATE TABLE IF NOT EXISTS public.knowledge_documents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  effective_date DATE,
  summary TEXT,
  version TEXT DEFAULT '1.0.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indexes for knowledge_documents
CREATE INDEX IF NOT EXISTS idx_knowledge_documents_category ON public.knowledge_documents (category);
CREATE INDEX IF NOT EXISTS idx_knowledge_documents_effective_date ON public.knowledge_documents (effective_date);

-- ============================================================
-- 3. TABLE: public.knowledge_chunks
-- Stores granular text sections, token counts, JSONB metadata,
-- and 768-dimensional dense vectors (Google Gemini text-embedding-004 compatible)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.knowledge_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES public.knowledge_documents(id) ON DELETE CASCADE,
  section_heading TEXT NOT NULL,
  chunk_index INT NOT NULL DEFAULT 0,
  content TEXT NOT NULL,
  token_count INT NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  embedding vector(768) DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- B-Tree Indexes for relational lookups and ordering
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc_id ON public.knowledge_chunks (document_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_doc_chunk ON public.knowledge_chunks (document_id, chunk_index);

-- GIN Full-Text Search Index across section heading and content
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_fts 
  ON public.knowledge_chunks 
  USING GIN (to_tsvector('english', section_heading || ' ' || content));

-- HNSW Cosine Distance Vector Index for fast Approximate Nearest Neighbor (ANN) search
-- Note: Embeddings are populated in Phase 2; HNSW index is ready for cosine similarity (<=>)
CREATE INDEX IF NOT EXISTS idx_knowledge_chunks_embedding_hnsw 
  ON public.knowledge_chunks 
  USING hnsw (embedding vector_cosine_ops);

-- ============================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- Security Model:
--   - SELECT: All 4 authenticated enterprise roles (admin, operations, dispatcher, customer_support)
--   - INSERT, UPDATE, DELETE: Strictly restricted to 'admin' role
--   - Anonymous access: DENIED (public cannot read or write internal operational knowledge)
-- ============================================================
ALTER TABLE public.knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;

-- 4.1 knowledge_documents Policies
DROP POLICY IF EXISTS "knowledge_documents_select_policy" ON public.knowledge_documents;
CREATE POLICY "knowledge_documents_select_policy"
  ON public.knowledge_documents FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

DROP POLICY IF EXISTS "knowledge_documents_admin_policy" ON public.knowledge_documents;
CREATE POLICY "knowledge_documents_admin_policy"
  ON public.knowledge_documents FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- 4.2 knowledge_chunks Policies
DROP POLICY IF EXISTS "knowledge_chunks_select_policy" ON public.knowledge_chunks;
CREATE POLICY "knowledge_chunks_select_policy"
  ON public.knowledge_chunks FOR SELECT
  TO authenticated
  USING (public.has_role('admin', 'operations', 'dispatcher', 'customer_support'));

DROP POLICY IF EXISTS "knowledge_chunks_admin_policy" ON public.knowledge_chunks;
CREATE POLICY "knowledge_chunks_admin_policy"
  ON public.knowledge_chunks FOR ALL
  TO authenticated
  USING (public.has_role('admin'))
  WITH CHECK (public.has_role('admin'));

-- ============================================================
-- 5. IDEMPOTENT DATA MIGRATION: 10 APPROVED DOCUMENTS (27 CHUNKS)
-- Preserves verbatim text from src/data/logistics_knowledge_base.json
-- ============================================================

-- Document 1: SOP-LOG-01
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'SOP-LOG-01',
  'Delay Escalation, Customer Communication & SLA Management',
  'Standard Operating Procedures',
  ARRAY['delay', 'sla', 'escalation', 'late delivery', 'exception', 'customer notification'],
  '2024-01-15',
  'Establishes mandatory protocols for identifying, classifying, and escalating shipping delays across all transport modes.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for SOP-LOG-01
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'SOP-LOG-01-sec-1',
  'SOP-LOG-01',
  '1. Delay Classification Tiers',
  1,
  'Delays are categorized into three severity levels: Tier 1 (Minor: 1-4 hours behind schedule, ground transit slowdowns); Tier 2 (Moderate: 4-24 hours behind schedule, missed regional hub cutoff or linehaul breakdown); Tier 3 (Critical: >24 hours behind schedule, international customs hold, lost tracking signal, or perishable cargo compromise).',
  59,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-01", "effective_date": "2024-01-15", "section": "1. Delay Classification Tiers", "tags": ["delay", "sla", "escalation", "late delivery", "exception", "customer notification"]}'::jsonb,
  NULL
),
(
  'SOP-LOG-01-sec-2',
  'SOP-LOG-01',
  '2. Notification & Escalation Timeframes',
  2,
  'For Tier 1 delays, automated status updates are queued without dispatcher intervention. For Tier 2 delays, the assigned fleet dispatcher must log an operational incident within 60 minutes of detection. For Tier 3 delays, the Operations Duty Lead must be notified immediately and an automated proactive customer warning must be transmitted within 2 hours.',
  63,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-01", "effective_date": "2024-01-15", "section": "2. Notification & Escalation Timeframes", "tags": ["delay", "sla", "escalation", "late delivery", "exception", "customer notification"]}'::jsonb,
  NULL
),
(
  'SOP-LOG-01-sec-3',
  'SOP-LOG-01',
  '3. Carrier Accountability & Claims',
  3,
  'When shipment delays exceed contractual SLAs due to carrier failure (excluding documented force majeure events such as extreme weather or port labor strikes), freight penalty credits must be filed within 14 calendar days of delivery confirmation. Standard Class freight guarantees allow up to 48 hours buffer before penalty eligibility.',
  58,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-01", "effective_date": "2024-01-15", "section": "3. Carrier Accountability & Claims", "tags": ["delay", "sla", "escalation", "late delivery", "exception", "customer notification"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 2: SOP-LOG-02
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'SOP-LOG-02',
  'Cold-Chain Transportation & Temperature-Sensitive Cargo Handling',
  'Standard Operating Procedures',
  ARRAY['cold-chain', 'temperature', 'refrigerated', 'perishable', 'pharma', 'sensor'],
  '2024-02-01',
  'Defines packaging, monitoring, and corrective action requirements for temperature-controlled logistics.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for SOP-LOG-02
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'SOP-LOG-02-sec-1',
  'SOP-LOG-02',
  '1. Temperature Range Standards',
  1,
  'Cargo is handled under three strict regimes: Frozen (-20°C to -10°C), Refrigerated / Chilled (+2°C to +8°C), and Controlled Ambient (+15°C to +25°C). All packages must be equipped with active data loggers or single-use RFID threshold indicators.',
  46,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-02", "effective_date": "2024-02-01", "section": "1. Temperature Range Standards", "tags": ["cold-chain", "temperature", "refrigerated", "perishable", "pharma", "sensor"]}'::jsonb,
  NULL
),
(
  'SOP-LOG-02-sec-2',
  'SOP-LOG-02',
  '2. Telemetry Breach Protocols',
  2,
  'If a monitor sensor registers a temperature excursion exceeding 30 continuous minutes outside the target band, the onboard IoT tracker automatically triggers an alert to the Operations Control Tower. The courier or vehicle operator must divert immediately to the nearest certified secondary refrigeration point.',
  53,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-02", "effective_date": "2024-02-01", "section": "2. Telemetry Breach Protocols", "tags": ["cold-chain", "temperature", "refrigerated", "perishable", "pharma", "sensor"]}'::jsonb,
  NULL
),
(
  'SOP-LOG-02-sec-3',
  'SOP-LOG-02',
  '3. Quarantine & Inspection',
  3,
  'Any cold-chain unit subject to an unresolved excursion exceeding 2 hours must be flagged for Quality Assurance quarantine upon depot arrival. Dispatchers must not release quarantined stock for final last-mile handover without written QA supervisor clearance.',
  44,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-02", "effective_date": "2024-02-01", "section": "3. Quarantine & Inspection", "tags": ["cold-chain", "temperature", "refrigerated", "perishable", "pharma", "sensor"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 3: SOP-LOG-03
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'SOP-LOG-03',
  'Last-Mile Delivery Protocol & Failed Delivery Attempts',
  'Standard Operating Procedures',
  ARRAY['last-mile', 'failed delivery', 'recipient absent', 'signature', 'courier', 'reschedule'],
  '2024-03-01',
  'Standardized procedure for urban courier parcel handovers, recipient absence, and reschedule workflows.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for SOP-LOG-03
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'SOP-LOG-03-sec-1',
  'SOP-LOG-03',
  '1. Recipient Identity & Proof of Delivery (PoD)',
  1,
  'Every delivered order requires electronic signature capture and GPS timestamp waypoint recording at the delivery threshold. For packages valued above $200 or marked with Priority ''High''/''Urgent'', the courier must verify recipient government-issued photo ID matching DeliverToRecipientName.',
  49,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-03", "effective_date": "2024-03-01", "section": "1. Recipient Identity & Proof of Delivery (PoD)", "tags": ["last-mile", "failed delivery", "recipient absent", "signature", "courier", "reschedule"]}'::jsonb,
  NULL
),
(
  'SOP-LOG-03-sec-2',
  'SOP-LOG-03',
  '2. Recipient Absent Protocol',
  2,
  'When a recipient is unavailable, the courier must attempt phone contact via the registered customer number twice with at least a 3-minute interval. Couriers must NEVER leave unattended packages in unsecured common hallways, porches, or curbsides unless explicit written customer leave-safe authorization is attached to the Order.',
  58,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-03", "effective_date": "2024-03-01", "section": "2. Recipient Absent Protocol", "tags": ["last-mile", "failed delivery", "recipient absent", "signature", "courier", "reschedule"]}'::jsonb,
  NULL
),
(
  'SOP-LOG-03-sec-3',
  'SOP-LOG-03',
  '3. Reschedule Limits & Return to Depot',
  3,
  'A maximum of 3 delivery attempts are permitted per consignment. After the second failed attempt, the shipment is returned to the local hub (e.g. LogiHub Central Depot Milan or East Cargo Terminal Verona). The customer has 5 business days to claim the parcel or authorize a re-delivery date before automated return-to-sender (RTS) processing.',
  63,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-03", "effective_date": "2024-03-01", "section": "3. Reschedule Limits & Return to Depot", "tags": ["last-mile", "failed delivery", "recipient absent", "signature", "courier", "reschedule"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 4: SOP-LOG-04
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'SOP-LOG-04',
  'High-Value Cargo & Expedited Air Freight Dispatch',
  'Standard Operating Procedures',
  ARRAY['air freight', 'expedited', 'flight', 'high value', 'priority', 'security'],
  '2024-02-15',
  'Security protocols and expedited handling procedures for cargo valued over $250 or dispatched via Flight mode.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for SOP-LOG-04
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'SOP-LOG-04-sec-1',
  'SOP-LOG-04',
  '1. Expedited Flight Manifest Rules',
  1,
  'Air freight consignments must be consolidated and tendered to the air cargo terminal at least 90 minutes prior to scheduled flight departure. Flight mode is prioritized for high-importance items and packages requiring transit times under 24 hours between regional hubs.',
  48,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-04", "effective_date": "2024-02-15", "section": "1. Expedited Flight Manifest Rules", "tags": ["air freight", "expedited", "flight", "high value", "priority", "security"]}'::jsonb,
  NULL
),
(
  'SOP-LOG-04-sec-2',
  'SOP-LOG-04',
  '2. Tamper-Evident Packaging',
  2,
  'All shipments with Cost_of_the_Product exceeding $200 must be sealed using serialized tamper-evident security tape. The serial number must be recorded in the Order notes and verified by the receiving operator upon arrival.',
  42,
  '{"category": "Standard Operating Procedures", "doc_id": "SOP-LOG-04", "effective_date": "2024-02-15", "section": "2. Tamper-Evident Packaging", "tags": ["air freight", "expedited", "flight", "high value", "priority", "security"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 5: POL-SHP-01
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'POL-SHP-01',
  'Carrier SLA Tiers & Guaranteed Delivery Windows',
  'Shipping Policies',
  ARRAY['sla', 'shipping mode', 'same day', 'first class', 'second class', 'standard class', 'delivery window'],
  '2024-01-01',
  'Defines contractual transit windows, delivery commitments, and cutoff criteria across shipping modes.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for POL-SHP-01
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'POL-SHP-01-sec-1',
  'POL-SHP-01',
  '1. Mode Transit Time Commitments',
  1,
  'Same Day: Guaranteed delivery within 6 hours of order placement (urban delivery radius <25km, orders placed before 14:00). First Class: 1 to 2 business days scheduled delivery. Second Class: 3 to 4 business days. Standard Class: 4 to 6 business days.',
  53,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-01", "effective_date": "2024-01-01", "section": "1. Mode Transit Time Commitments", "tags": ["sla", "shipping mode", "same day", "first class", "second class", "standard class", "delivery window"]}'::jsonb,
  NULL
),
(
  'POL-SHP-01-sec-2',
  'POL-SHP-01',
  '2. Scheduled vs. Real Days Variance',
  2,
  'Any consignment where Days for shipping (real) exceeds Days for shipment (scheduled) is automatically marked with Delivery Status = ''Late delivery'' and recorded in the exceptions register. On-time performance target for First Class is 95%, Standard Class is 85%.',
  50,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-01", "effective_date": "2024-01-01", "section": "2. Scheduled vs. Real Days Variance", "tags": ["sla", "shipping mode", "same day", "first class", "second class", "standard class", "delivery window"]}'::jsonb,
  NULL
),
(
  'POL-SHP-01-sec-3',
  'POL-SHP-01',
  '3. Priority Surcharges',
  3,
  'Orders designated with Priority ''Urgent'' or ''High'' bypass standard staging buffers and receive immediate bike or vehicle dispatch allocation at regional depots.',
  28,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-01", "effective_date": "2024-01-01", "section": "3. Priority Surcharges", "tags": ["sla", "shipping mode", "same day", "first class", "second class", "standard class", "delivery window"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 6: POL-SHP-02
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'POL-SHP-02',
  'Parcel Dimensional Limits, Weight Restrictions & Courier Capacity',
  'Shipping Policies',
  ARRAY['weight', 'dimensions', 'oversized', 'bike capacity', 'heavy parcel', 'limits'],
  '2024-01-10',
  'Specifies physical mass, volume constraints, and vehicle assignment rules across the fleet.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for POL-SHP-02
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'POL-SHP-02-sec-1',
  'POL-SHP-02',
  '1. Cargo Bike Fleet Limitations',
  1,
  'Cargo e-bikes (AllocatedBikeID format ''BIKE-MIL-xx'') are strictly limited to payloads under 45 kg and maximum dimensions of 70cm x 50cm x 50cm. Packages exceeding 20 kg must be positioned at the base of the cargo bay for stability.',
  51,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-02", "effective_date": "2024-01-10", "section": "1. Cargo Bike Fleet Limitations", "tags": ["weight", "dimensions", "oversized", "bike capacity", "heavy parcel", "limits"]}'::jsonb,
  NULL
),
(
  'POL-SHP-02-sec-2',
  'POL-SHP-02',
  '2. Heavy Parcel Transit Thresholds',
  2,
  'Individual parcels weighing between 1,000g and 2,000g qualify for automated rapid-sort lanes. Parcels in the 2,000g–4,000g corridor require manual sorting scans. Parcels exceeding 5,000g must be routed via cargo vans rather than two-wheel courier bikes.',
  48,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-02", "effective_date": "2024-01-10", "section": "2. Heavy Parcel Transit Thresholds", "tags": ["weight", "dimensions", "oversized", "bike capacity", "heavy parcel", "limits"]}'::jsonb,
  NULL
),
(
  'POL-SHP-02-sec-3',
  'POL-SHP-02',
  '3. Volumetric Weight Calculation',
  3,
  'Volumetric weight is computed as (Length x Width x Height in cm) / 5000. Freight charges and load capacity calculations use whichever is greater: actual scale weight in kg or volumetric weight.',
  38,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-02", "effective_date": "2024-01-10", "section": "3. Volumetric Weight Calculation", "tags": ["weight", "dimensions", "oversized", "bike capacity", "heavy parcel", "limits"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 7: POL-SHP-03
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'POL-SHP-03',
  'Dangerous Goods, Hazardous Materials & Lithium Batteries',
  'Shipping Policies',
  ARRAY['dangerous goods', 'hazmat', 'lithium', 'batteries', 'safety', 'flammable'],
  '2024-02-10',
  'Mandatory safety classifications, packaging rules, and modal restrictions for dangerous materials.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for POL-SHP-03
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'POL-SHP-03-sec-1',
  'POL-SHP-03',
  '1. Lithium Battery Transport',
  1,
  'Electronic devices containing lithium-ion batteries (UN 3481) must be charged to less than 30% state of charge for air transport (Flight mode). Packages must display the IATA Class 9 lithium battery handling mark.',
  43,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-03", "effective_date": "2024-02-10", "section": "1. Lithium Battery Transport", "tags": ["dangerous goods", "hazmat", "lithium", "batteries", "safety", "flammable"]}'::jsonb,
  NULL
),
(
  'POL-SHP-03-sec-2',
  'POL-SHP-03',
  '2. Prohibited Goods for Urban Courier Dispatch',
  2,
  'Cargo bikes are prohibited from transporting Class 1 (Explosives), Class 2.3 (Toxic Gases), Class 7 (Radioactive), and bulk flammable liquids (>5 liters). Such goods require specialized certified ADR freight vehicles.',
  38,
  '{"category": "Shipping Policies", "doc_id": "POL-SHP-03", "effective_date": "2024-02-10", "section": "2. Prohibited Goods for Urban Courier Dispatch", "tags": ["dangerous goods", "hazmat", "lithium", "batteries", "safety", "flammable"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 8: REG-CUS-01
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'REG-CUS-01',
  'Customs Documentation, Commercial Invoices & HS Codes',
  'Customs & Compliance',
  ARRAY['customs', 'international', 'commercial invoice', 'hs code', 'tariff', 'cross-border', 'de minimis'],
  '2024-01-20',
  'Requirements for cross-border documentation, commercial valuation, and tariff code classification.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for REG-CUS-01
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'REG-CUS-01-sec-1',
  'REG-CUS-01',
  '1. Commercial Invoice Minimum Data Elements',
  1,
  'All cross-border orders outside the European Single Market require a 3-copy commercial invoice indicating: full legal sender/receiver names, EORI / VAT numbers, precise English commodity descriptions (no generic terms like ''samples'' or ''goods''), 6-digit Harmonized System (HS) code, country of origin, unit price, and currency.',
  58,
  '{"category": "Customs & Compliance", "doc_id": "REG-CUS-01", "effective_date": "2024-01-20", "section": "1. Commercial Invoice Minimum Data Elements", "tags": ["customs", "international", "commercial invoice", "hs code", "tariff", "cross-border", "de minimis"]}'::jsonb,
  NULL
),
(
  'REG-CUS-01-sec-2',
  'REG-CUS-01',
  '2. De Minimis Thresholds & Duty Exemption',
  2,
  'Shipments valued under the destination jurisdiction de minimis threshold (e.g. $800 for the United States, €150 for EU customs duties with VAT collected via IOSS) are eligible for informal clearance. For values exceeding de minimis, formal customs entry documentation is mandatory.',
  52,
  '{"category": "Customs & Compliance", "doc_id": "REG-CUS-01", "effective_date": "2024-01-20", "section": "2. De Minimis Thresholds & Duty Exemption", "tags": ["customs", "international", "commercial invoice", "hs code", "tariff", "cross-border", "de minimis"]}'::jsonb,
  NULL
),
(
  'REG-CUS-01-sec-3',
  'REG-CUS-01',
  '3. Customs Inspection Hold Resolution',
  3,
  'When a shipment is placed on customs hold (Delivery Status = ''Late delivery'' or reason ''customs_hold''), the customs broker must submit requested missing documents (certificate of origin, invoice amendment, or license) within 72 hours to prevent demurrage charges.',
  51,
  '{"category": "Customs & Compliance", "doc_id": "REG-CUS-01", "effective_date": "2024-01-20", "section": "3. Customs Inspection Hold Resolution", "tags": ["customs", "international", "commercial invoice", "hs code", "tariff", "cross-border", "de minimis"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 9: REG-CUS-02
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'REG-CUS-02',
  'Incoterms, Delivery Duty Paid (DDP) vs. Delivered at Place (DAP)',
  'Customs & Compliance',
  ARRAY['incoterms', 'ddp', 'dap', 'ddu', 'duties', 'taxes', 'import'],
  '2024-02-01',
  'Clarifies seller vs. buyer financial responsibility for import clearance, duties, and VAT.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for REG-CUS-02
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'REG-CUS-02-sec-1',
  'REG-CUS-02',
  '1. DDP (Delivered Duty Paid) Protocol',
  1,
  'Under DDP terms, the merchant shipper absorbs all customs import duties, clearance administrative fees, and local taxes. The recipient must not be requested to pay any fees upon parcel delivery. Couriers must never collect Contrassegno (Cash on Delivery) for DDP consignments.',
  54,
  '{"category": "Customs & Compliance", "doc_id": "REG-CUS-02", "effective_date": "2024-02-01", "section": "1. DDP (Delivered Duty Paid) Protocol", "tags": ["incoterms", "ddp", "dap", "ddu", "duties", "taxes", "import"]}'::jsonb,
  NULL
),
(
  'REG-CUS-02-sec-2',
  'REG-CUS-02',
  '2. DAP (Delivered at Place) / DDU Protocol',
  2,
  'Under DAP terms, import duties and local VAT are the legal obligation of the recipient. If duties remain unpaid after 7 calendar days of customs arrival notice, the carrier will initiate return-to-origin procedures unless storage extension is approved.',
  51,
  '{"category": "Customs & Compliance", "doc_id": "REG-CUS-02", "effective_date": "2024-02-01", "section": "2. DAP (Delivered at Place) / DDU Protocol", "tags": ["incoterms", "ddp", "dap", "ddu", "duties", "taxes", "import"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;

-- Document 10: HUB-NET-01
INSERT INTO public.knowledge_documents (id, title, category, tags, effective_date, summary, version)
VALUES (
  'HUB-NET-01',
  'Regional Distribution Hub Cutoff Times & Sorting Shifts',
  'Hub & Network Rules',
  ARRAY['hub', 'cutoff', 'milan', 'turin', 'bologna', 'genoa', 'verona', 'sorting', 'depot'],
  '2024-01-05',
  'Operating schedules, staging deadlines, and cutoff hours for all network hub facilities.',
  '1.0.0'
)
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  category = EXCLUDED.category,
  tags = EXCLUDED.tags,
  effective_date = EXCLUDED.effective_date,
  summary = EXCLUDED.summary,
  version = EXCLUDED.version,
  updated_at = timezone('utc'::text, now());

-- Chunks for HUB-NET-01
INSERT INTO public.knowledge_chunks (id, document_id, section_heading, chunk_index, content, token_count, metadata, embedding)
VALUES
(
  'HUB-NET-01-sec-1',
  'HUB-NET-01',
  '1. Network Hub Directory & Capacities',
  1,
  'LogiHub Central Depot (Milan, Via Ripamonti 88, 24 bike capacity); North Warehouse B-12 (Turin, Corso Regina Margherita, 16 bike capacity); South Hub 3 (Bologna, Viale Silvani, 18 bike capacity); Port Distribution Center (Genoa, Porto Antico, 12 bike capacity); East Cargo Terminal (Verona, Stradone San Fermo, 14 bike capacity).',
  60,
  '{"category": "Hub & Network Rules", "doc_id": "HUB-NET-01", "effective_date": "2024-01-05", "section": "1. Network Hub Directory & Capacities", "tags": ["hub", "cutoff", "milan", "turin", "bologna", "genoa", "verona", "sorting", "depot"]}'::jsonb,
  NULL
),
(
  'HUB-NET-01-sec-2',
  'HUB-NET-01',
  '2. Same-Day & Next-Day Cutoff Deadlines',
  2,
  'Milan Central Hub: Morning shift dispatch cutoff is 08:30; Afternoon dispatch cutoff is 14:00. Next-day linehaul departure to regional hubs (Turin, Bologna, Verona) closes at 20:00 nightly. Shipments tendered after 20:00 are queued for next-morning outbound transit.',
  51,
  '{"category": "Hub & Network Rules", "doc_id": "HUB-NET-01", "effective_date": "2024-01-05", "section": "2. Same-Day & Next-Day Cutoff Deadlines", "tags": ["hub", "cutoff", "milan", "turin", "bologna", "genoa", "verona", "sorting", "depot"]}'::jsonb,
  NULL
),
(
  'HUB-NET-01-sec-3',
  'HUB-NET-01',
  '3. Inter-Hub Transit Windows',
  3,
  'Transit between Milan Central and Turin/Verona hubs is scheduled at 3.5 hours linehaul duration. Transit between Milan and Bologna/Genoa is scheduled at 4.0 hours linehaul duration. Delays exceeding 45 minutes on highway routes must be flagged with event ''traffic_slowdown'' in telemetry logs.',
  53,
  '{"category": "Hub & Network Rules", "doc_id": "HUB-NET-01", "effective_date": "2024-01-05", "section": "3. Inter-Hub Transit Windows", "tags": ["hub", "cutoff", "milan", "turin", "bologna", "genoa", "verona", "sorting", "depot"]}'::jsonb,
  NULL
)
ON CONFLICT (id) DO UPDATE SET
  document_id = EXCLUDED.document_id,
  section_heading = EXCLUDED.section_heading,
  chunk_index = EXCLUDED.chunk_index,
  content = EXCLUDED.content,
  token_count = EXCLUDED.token_count,
  metadata = EXCLUDED.metadata;
