CREATE TABLE quotation_board_trash (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category_id TEXT REFERENCES quotation_board_categories(id),
  revision INTEGER NOT NULL CHECK (revision BETWEEN 1 AND 9007199254740991),
  updated_at TEXT NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  pending INTEGER NOT NULL CHECK (pending IN (0, 1)),
  deleted_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_operation_id TEXT NOT NULL UNIQUE,
  last_operation_hash TEXT NOT NULL,
  entry_json TEXT NOT NULL CHECK (json_valid(entry_json)),
  json_bytes INTEGER NOT NULL CHECK (json_bytes BETWEEN 1 AND 262144),
  CHECK (length(CAST(entry_json AS BLOB)) = json_bytes)
);

CREATE INDEX quotation_board_trash_expiry ON quotation_board_trash(expires_at, id);

-- Retain identity only after snapshot expiry so an old create retry cannot resurrect it.
CREATE TABLE quotation_board_deleted_ids (id TEXT PRIMARY KEY);
