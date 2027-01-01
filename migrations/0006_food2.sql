CREATE TABLE IF NOT EXISTS food_batches(id TEXT PRIMARY KEY,food_id TEXT NOT NULL REFERENCES food_items(id) ON DELETE CASCADE,quantity REAL NOT NULL CHECK(quantity>=0),expiry TEXT,created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_food_batches_food ON food_batches(food_id,expiry);
CREATE TABLE IF NOT EXISTS food_activity(id TEXT PRIMARY KEY,actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,food_id TEXT,action TEXT NOT NULL,delta REAL NOT NULL DEFAULT 0,created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_food_activity_date ON food_activity(created_at DESC);
CREATE TABLE IF NOT EXISTS food_meals(id TEXT PRIMARY KEY,meal_date TEXT NOT NULL,meal_type TEXT NOT NULL DEFAULT 'Abendessen',recipe_id TEXT NOT NULL,portions INTEGER NOT NULL DEFAULT 2,created_by TEXT REFERENCES users(id) ON DELETE SET NULL);
CREATE INDEX IF NOT EXISTS idx_food_meals_date ON food_meals(meal_date);
CREATE TABLE IF NOT EXISTS food_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
INSERT OR IGNORE INTO food_settings(key,value) VALUES('expiry_days','7');
-- Existing inventory becomes one batch per item, preserving its current quantity and expiry.
INSERT INTO food_batches(id,food_id,quantity,expiry,created_at)
 SELECT lower(hex(randomblob(16))),f.id,f.quantity,f.expiry,f.created_at FROM food_items f
 WHERE NOT EXISTS (SELECT 1 FROM food_batches b WHERE b.food_id=f.id);
