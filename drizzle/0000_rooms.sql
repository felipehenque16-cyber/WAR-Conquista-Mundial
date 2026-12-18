CREATE TABLE rooms (code TEXT PRIMARY KEY, version INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL, state TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX rooms_updated_idx ON rooms (updated);
