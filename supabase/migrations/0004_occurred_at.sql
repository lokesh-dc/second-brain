-- Separate when a drop happened from when it was saved.
-- Existing rows keep their original timestamp as the occurrence time.
ALTER TABLE entries
  ADD COLUMN IF NOT EXISTS occurred_at timestamptz;

UPDATE entries
SET occurred_at = "timestamp"
WHERE occurred_at IS NULL;

ALTER TABLE entries
  ALTER COLUMN occurred_at SET DEFAULT timezone('utc'::text, now()),
  ALTER COLUMN occurred_at SET NOT NULL;

CREATE INDEX IF NOT EXISTS entries_user_occurred_at_idx
  ON entries (user_id, occurred_at DESC);

DROP FUNCTION IF EXISTS match_documents_filtered(vector, double precision, integer, uuid, text, timestamp with time zone, timestamp with time zone, text);
CREATE OR REPLACE FUNCTION match_documents_filtered(
  query_embedding vector(3072),
  match_threshold float,
  match_count int,
  p_user_id uuid,
  p_category text DEFAULT NULL,
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL,
  p_entity_name text DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  raw_text text,
  category_id uuid,
  category_name text,
  category_user_id uuid,
  category_icon text,
  category_is_default boolean,
  summary text,
  amount numeric,
  currency text,
  "timestamp" timestamptz,
  occurred_at timestamptz,
  tags text[],
  embedding_doc text,
  entities jsonb,
  similarity float
)
LANGUAGE sql STABLE
SET search_path = public, extensions
AS $$
  SELECT
    e.id,
    e.user_id,
    e.raw_text,
    e.category_id,
    c.name AS category_name,
    c.user_id AS category_user_id,
    c.icon AS category_icon,
    c.is_default AS category_is_default,
    e.summary,
    e.amount,
    e.currency,
    e."timestamp",
    e.occurred_at,
    e.tags,
    e.embedding_doc,
    COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', en.id,
          'user_id', en.user_id,
          'name', en.name,
          'type', en.type
        )
      )
      FROM entry_entities ee
      JOIN entities en ON en.id = ee.entity_id
      WHERE ee.entry_id = e.id
    ), '[]'::jsonb) AS entities,
    1 - (e.embedding <=> query_embedding) AS similarity
  FROM entries e
  LEFT JOIN categories c ON c.id = e.category_id
  WHERE e.user_id = p_user_id
    AND e.embedding IS NOT NULL
    AND 1 - (e.embedding <=> query_embedding) > match_threshold
    AND (p_category IS NULL OR c.name ILIKE '%' || p_category || '%')
    AND (p_from IS NULL OR e.occurred_at >= p_from)
    AND (p_to   IS NULL OR e.occurred_at <= p_to)
    AND (
      p_entity_name IS NULL OR EXISTS (
        SELECT 1
        FROM entry_entities ee
        JOIN entities en ON en.id = ee.entity_id
        WHERE ee.entry_id = e.id
          AND en.name ILIKE '%' || p_entity_name || '%'
      )
    )
  ORDER BY e.embedding <=> query_embedding
  LIMIT match_count;
$$;
