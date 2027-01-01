-- MOBUWI Shopping v3: additive migration; existing users/items remain intact.
CREATE TABLE IF NOT EXISTS shopping_assignments (
 item_id TEXT PRIMARY KEY REFERENCES items(id) ON DELETE CASCADE,
 user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
 assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS shopping_events (
 id TEXT PRIMARY KEY,
 actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
 item_id TEXT,
 message TEXT NOT NULL,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shopping_events_created ON shopping_events(created_at DESC);
CREATE TABLE IF NOT EXISTS shopping_prices (
 id TEXT PRIMARY KEY,
 item_name TEXT NOT NULL,
 shop TEXT NOT NULL,
 unit TEXT NOT NULL,
 price REAL NOT NULL,
 image TEXT NOT NULL DEFAULT '',
 url TEXT NOT NULL DEFAULT '',
 recorded_at INTEGER NOT NULL,
 recorded_by TEXT REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_shopping_prices_lookup ON shopping_prices(item_name,shop,recorded_at DESC);
