-- ============================================================
-- Supabase SQL Migration: Hybrid & Semantic RAG Search RPCs (Phase 2 - Step 1)
-- Migration: 20261113_rag_hybrid_search.sql
-- Description: Additive migration creating SECURITY INVOKER RPC functions for:
--              1. public.match_knowledge_chunks (768-dim cosine similarity search)
--              2. public.hybrid_search_knowledge_chunks (Vector + PG FTS + Exact ID/Tag + RRF)
--              Preserves all Phase 1 tables, columns, indexes, seed data, and RLS policies.
-- ============================================================

-- ============================================================
-- 1. FUNCTION: public.match_knowledge_chunks
-- Pure 768-dimensional pgvector cosine similarity search using HNSW index.
-- Enforces Phase 1 RLS policies via SECURITY INVOKER.
-- ============================================================
CREATE OR REPLACE FUNCTION public.match_knowledge_chunks(
  query_embedding vector(768),
  match_count INTEGER DEFAULT 10,
  filter_category TEXT DEFAULT NULL,
  min_similarity DOUBLE PRECISION DEFAULT 0.0
)
RETURNS TABLE (
  chunk_id TEXT,
  document_id TEXT,
  document_title TEXT,
  category TEXT,
  tags TEXT[],
  effective_date DATE,
  section_heading TEXT,
  chunk_index INTEGER,
  content TEXT,
  token_count INTEGER,
  metadata JSONB,
  similarity DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT
    c.id AS chunk_id,
    c.document_id,
    d.title AS document_title,
    d.category,
    d.tags,
    d.effective_date,
    c.section_heading,
    c.chunk_index,
    c.content,
    c.token_count,
    c.metadata,
    (1.0::DOUBLE PRECISION - (c.embedding <=> query_embedding)::DOUBLE PRECISION) AS similarity
  FROM public.knowledge_chunks c
  INNER JOIN public.knowledge_documents d
    ON d.id = c.document_id
  WHERE query_embedding IS NOT NULL
    AND c.embedding IS NOT NULL
    AND (
      filter_category IS NULL
      OR btrim(filter_category) = ''
      OR lower(btrim(filter_category)) = 'all'
      OR lower(d.category) = lower(btrim(filter_category))
    )
    AND (1.0::DOUBLE PRECISION - (c.embedding <=> query_embedding)::DOUBLE PRECISION) >= COALESCE(min_similarity, 0.0)
  ORDER BY c.embedding <=> query_embedding ASC
  LIMIT GREATEST(1, LEAST(COALESCE(match_count, 10), 100));
$$;

-- ============================================================
-- 2. FUNCTION: public.hybrid_search_knowledge_chunks
-- Hybrid retrieval combining:
--   - Semantic branch: pgvector cosine similarity (idx_knowledge_chunks_embedding_hnsw)
--   - Lexical branch: PostgreSQL GIN FTS (idx_knowledge_chunks_fts) + exact document ID & tag matching
--   - Fusion: Reciprocal Rank Fusion (RRF)
-- Gracefully degrades to FTS + Exact ID/Tag mode when query_embedding IS NULL.
-- Enforces Phase 1 RLS policies via SECURITY INVOKER.
-- ============================================================
CREATE OR REPLACE FUNCTION public.hybrid_search_knowledge_chunks(
  query_text TEXT,
  query_embedding vector(768) DEFAULT NULL,
  match_count INTEGER DEFAULT 5,
  filter_category TEXT DEFAULT NULL,
  rrf_k INTEGER DEFAULT 60,
  vector_weight DOUBLE PRECISION DEFAULT 1.0,
  fts_weight DOUBLE PRECISION DEFAULT 1.0
)
RETURNS TABLE (
  chunk_id TEXT,
  document_id TEXT,
  document_title TEXT,
  category TEXT,
  tags TEXT[],
  effective_date DATE,
  section_heading TEXT,
  chunk_index INTEGER,
  content TEXT,
  token_count INTEGER,
  metadata JSONB,
  vector_similarity DOUBLE PRECISION,
  fts_score DOUBLE PRECISION,
  rrf_score DOUBLE PRECISION,
  normalized_score DOUBLE PRECISION,
  vec_rank BIGINT,
  fts_rank BIGINT,
  exact_doc_match BOOLEAN,
  exact_tag_match BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH params AS (
    SELECT
      NULLIF(btrim(COALESCE(query_text, '')), '') AS clean_query,
      GREATEST(1, LEAST(COALESCE(match_count, 5), 100)) AS final_limit,
      GREATEST(20, LEAST(COALESCE(match_count, 5), 100) * 4) AS candidate_limit,
      GREATEST(1, COALESCE(rrf_k, 60)) AS k_val,
      GREATEST(0.0::DOUBLE PRECISION, COALESCE(vector_weight, 1.0)) AS v_weight,
      GREATEST(0.0::DOUBLE PRECISION, COALESCE(fts_weight, 1.0)) AS f_weight,
      CASE
        WHEN NULLIF(btrim(COALESCE(query_text, '')), '') IS NOT NULL
         AND NULLIF(websearch_to_tsquery('english', btrim(query_text))::text, '') IS NOT NULL
        THEN websearch_to_tsquery('english', btrim(query_text))
        ELSE NULL::tsquery
      END AS strict_tsq,
      CASE
        WHEN NULLIF(btrim(COALESCE(query_text, '')), '') IS NOT NULL
         AND NULLIF(plainto_tsquery('english', btrim(query_text))::text, '') IS NOT NULL
        THEN replace(plainto_tsquery('english', btrim(query_text))::text, ' & ', ' | ')::tsquery
        ELSE NULL::tsquery
      END AS or_tsq,
      CASE
        WHEN NULLIF(btrim(COALESCE(query_text, '')), '') IS NOT NULL
         AND NULLIF(phraseto_tsquery('english', btrim(query_text))::text, '') IS NOT NULL
        THEN phraseto_tsquery('english', btrim(query_text))
        ELSE NULL::tsquery
      END AS phrase_tsq
  ),
  semantic_raw AS (
    SELECT
      c.id AS chunk_id,
      (c.embedding <=> query_embedding)::DOUBLE PRECISION AS vector_distance
    FROM public.knowledge_chunks c
    INNER JOIN public.knowledge_documents d
      ON d.id = c.document_id
    WHERE query_embedding IS NOT NULL
      AND c.embedding IS NOT NULL
      AND (
        filter_category IS NULL
        OR btrim(filter_category) = ''
        OR lower(btrim(filter_category)) = 'all'
        OR lower(d.category) = lower(btrim(filter_category))
      )
    ORDER BY c.embedding <=> query_embedding ASC
    LIMIT (SELECT candidate_limit FROM params)
  ),
  semantic_candidates AS (
    SELECT
      sr.chunk_id,
      (1.0::DOUBLE PRECISION - sr.vector_distance) AS vector_similarity,
      ROW_NUMBER() OVER (ORDER BY sr.vector_distance ASC, sr.chunk_id ASC) AS vec_rank
    FROM semantic_raw sr
  ),
  lexical_scored AS (
    SELECT
      c.id AS chunk_id,
      c.chunk_index,
      (p.clean_query IS NOT NULL AND position(lower(d.id) IN lower(p.clean_query)) > 0) AS exact_doc_match,
      (
        p.clean_query IS NOT NULL
        AND EXISTS (
          SELECT 1
          FROM unnest(d.tags) AS t(tag)
          WHERE lower(p.clean_query) LIKE '%' || lower(t.tag) || '%'
             OR lower(t.tag) = ANY(regexp_split_to_array(lower(p.clean_query), '[^a-z0-9-]+'))
        )
      ) AS exact_tag_match,
      (
        -- Base English FTS rank (OR-expanded for natural-language recall)
        COALESCE(
          CASE
            WHEN p.or_tsq IS NOT NULL
             AND to_tsvector('english', c.section_heading || ' ' || c.content) @@ p.or_tsq
            THEN ts_rank_cd(to_tsvector('english', c.section_heading || ' ' || c.content), p.or_tsq)::DOUBLE PRECISION
            ELSE 0.0::DOUBLE PRECISION
          END,
          0.0::DOUBLE PRECISION
        )
        -- Boost when ALL non-stopword query terms match (AND precision)
        + COALESCE(
          CASE
            WHEN p.strict_tsq IS NOT NULL
             AND to_tsvector('english', c.section_heading || ' ' || c.content) @@ p.strict_tsq
            THEN ts_rank_cd(to_tsvector('english', c.section_heading || ' ' || c.content), p.strict_tsq)::DOUBLE PRECISION * 1.5
            ELSE 0.0::DOUBLE PRECISION
          END,
          0.0::DOUBLE PRECISION
        )
        -- Boost for contiguous phrase match (e.g. "UN 3481", "commercial invoice")
        + COALESCE(
          CASE
            WHEN p.phrase_tsq IS NOT NULL
             AND to_tsvector('english', c.section_heading || ' ' || c.content) @@ p.phrase_tsq
            THEN 0.75::DOUBLE PRECISION
            ELSE 0.0::DOUBLE PRECISION
          END,
          0.0::DOUBLE PRECISION
        )
        -- Direct substring match for alphanumeric codes / thresholds (e.g. "UN 3481", "BIKE-MIL-xx")
        + CASE
            WHEN p.clean_query IS NOT NULL
             AND length(p.clean_query) >= 3
             AND position(lower(p.clean_query) IN lower(c.section_heading || ' ' || c.content)) > 0
            THEN 1.25::DOUBLE PRECISION
            ELSE 0.0::DOUBLE PRECISION
          END
        -- Exact document ID match (e.g. "SOP-LOG-01", "POL-SHP-03", "HUB-NET-01")
        + CASE
            WHEN p.clean_query IS NOT NULL
             AND position(lower(d.id) IN lower(p.clean_query)) > 0
            THEN 2.0::DOUBLE PRECISION
            ELSE 0.0::DOUBLE PRECISION
          END
        -- Document tag match
        + CASE
            WHEN p.clean_query IS NOT NULL
             AND EXISTS (
               SELECT 1
               FROM unnest(d.tags) AS t(tag)
               WHERE lower(p.clean_query) LIKE '%' || lower(t.tag) || '%'
                  OR lower(t.tag) = ANY(regexp_split_to_array(lower(p.clean_query), '[^a-z0-9-]+'))
             )
            THEN 0.6::DOUBLE PRECISION
            ELSE 0.0::DOUBLE PRECISION
          END
      ) AS fts_score
    FROM public.knowledge_chunks c
    INNER JOIN public.knowledge_documents d
      ON d.id = c.document_id
    CROSS JOIN params p
    WHERE p.clean_query IS NOT NULL
      AND (
        filter_category IS NULL
        OR btrim(filter_category) = ''
        OR lower(btrim(filter_category)) = 'all'
        OR lower(d.category) = lower(btrim(filter_category))
      )
      AND (
        (p.or_tsq IS NOT NULL AND to_tsvector('english', c.section_heading || ' ' || c.content) @@ p.or_tsq)
        OR position(lower(d.id) IN lower(p.clean_query)) > 0
        OR (
          length(p.clean_query) >= 3
          AND position(lower(p.clean_query) IN lower(c.section_heading || ' ' || c.content)) > 0
        )
        OR EXISTS (
          SELECT 1
          FROM unnest(d.tags) AS t(tag)
          WHERE lower(p.clean_query) LIKE '%' || lower(t.tag) || '%'
             OR lower(t.tag) = ANY(regexp_split_to_array(lower(p.clean_query), '[^a-z0-9-]+'))
        )
      )
  ),
  lexical_candidates AS (
    SELECT
      ls.chunk_id,
      ls.exact_doc_match,
      ls.exact_tag_match,
      ls.fts_score,
      ROW_NUMBER() OVER (ORDER BY ls.fts_score DESC, ls.chunk_index ASC) AS fts_rank
    FROM lexical_scored ls
    WHERE ls.fts_score > 0.0
    ORDER BY ls.fts_score DESC, ls.chunk_index ASC
    LIMIT (SELECT candidate_limit FROM params)
  ),
  fused AS (
    SELECT
      COALESCE(s.chunk_id, l.chunk_id) AS chunk_id,
      COALESCE(s.vector_similarity, 0.0::DOUBLE PRECISION) AS vector_similarity,
      COALESCE(l.fts_score, 0.0::DOUBLE PRECISION) AS fts_score,
      s.vec_rank,
      l.fts_rank,
      COALESCE(l.exact_doc_match, false) AS exact_doc_match,
      COALESCE(l.exact_tag_match, false) AS exact_tag_match,
      (
        COALESCE(p.v_weight / (p.k_val + s.vec_rank)::DOUBLE PRECISION, 0.0::DOUBLE PRECISION)
        + COALESCE(p.f_weight / (p.k_val + l.fts_rank)::DOUBLE PRECISION, 0.0::DOUBLE PRECISION)
      ) AS rrf_score,
      CASE
        WHEN query_embedding IS NOT NULL AND p.clean_query IS NOT NULL AND (p.v_weight + p.f_weight) > 0.0
          THEN (p.v_weight + p.f_weight) / (p.k_val + 1)::DOUBLE PRECISION
        WHEN query_embedding IS NOT NULL AND p.clean_query IS NULL AND p.v_weight > 0.0
          THEN p.v_weight / (p.k_val + 1)::DOUBLE PRECISION
        WHEN query_embedding IS NULL AND p.clean_query IS NOT NULL AND p.f_weight > 0.0
          THEN p.f_weight / (p.k_val + 1)::DOUBLE PRECISION
        ELSE 1.0::DOUBLE PRECISION
      END AS max_possible_rrf
    FROM semantic_candidates s
    FULL OUTER JOIN lexical_candidates l
      ON s.chunk_id = l.chunk_id
    CROSS JOIN params p
  )
  SELECT
    c.id AS chunk_id,
    c.document_id,
    d.title AS document_title,
    d.category,
    d.tags,
    d.effective_date,
    c.section_heading,
    c.chunk_index,
    c.content,
    c.token_count,
    c.metadata,
    f.vector_similarity,
    f.fts_score,
    f.rrf_score,
    LEAST(1.0::DOUBLE PRECISION, f.rrf_score / NULLIF(f.max_possible_rrf, 0.0::DOUBLE PRECISION)) AS normalized_score,
    f.vec_rank,
    f.fts_rank,
    f.exact_doc_match,
    f.exact_tag_match
  FROM fused f
  INNER JOIN public.knowledge_chunks c
    ON c.id = f.chunk_id
  INNER JOIN public.knowledge_documents d
    ON d.id = c.document_id
  ORDER BY f.rrf_score DESC, f.vector_similarity DESC, f.fts_score DESC, c.chunk_index ASC
  LIMIT (SELECT final_limit FROM params);
$$;

-- ============================================================
-- 3. LEAST-PRIVILEGE RPC EXECUTION GRANTS
-- Deny anonymous/public access; allow authenticated users and service_role only.
-- ============================================================
REVOKE ALL ON FUNCTION public.match_knowledge_chunks(vector, INTEGER, TEXT, DOUBLE PRECISION) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.match_knowledge_chunks(vector, INTEGER, TEXT, DOUBLE PRECISION) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.hybrid_search_knowledge_chunks(TEXT, vector, INTEGER, TEXT, INTEGER, DOUBLE PRECISION, DOUBLE PRECISION) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hybrid_search_knowledge_chunks(TEXT, vector, INTEGER, TEXT, INTEGER, DOUBLE PRECISION, DOUBLE PRECISION) TO authenticated, service_role;
