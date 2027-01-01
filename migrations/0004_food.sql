CREATE TABLE IF NOT EXISTS food_items (
 id TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 quantity REAL NOT NULL DEFAULT 1,
 unit TEXT NOT NULL DEFAULT 'Stk.',
 location TEXT NOT NULL DEFAULT 'Vorratsschrank',
 expiry TEXT,
 min_quantity REAL NOT NULL DEFAULT 0,
 note TEXT NOT NULL DEFAULT '',
 created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_food_expiry ON food_items(expiry);
CREATE INDEX IF NOT EXISTS idx_food_location ON food_items(location);
