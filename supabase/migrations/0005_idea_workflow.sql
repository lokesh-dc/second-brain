-- Optional workflow details for entries classified as ideas.
CREATE TABLE IF NOT EXISTS idea_details (
  entry_id uuid PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'raw' CHECK (status IN ('raw', 'exploring', 'planned', 'building', 'archived')),
  pinned boolean NOT NULL DEFAULT false,
  project text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS idea_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  body text NOT NULL CHECK (length(trim(body)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idea_notes_entry_created_idx ON idea_notes (entry_id, created_at DESC);

ALTER TABLE idea_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE idea_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own idea details" ON idea_details FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND EXISTS (
    SELECT 1 FROM entries WHERE entries.id = entry_id AND entries.user_id = auth.uid()
  ));

CREATE POLICY "Users manage their own idea notes" ON idea_notes FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND EXISTS (
    SELECT 1 FROM entries WHERE entries.id = entry_id AND entries.user_id = auth.uid()
  ));
