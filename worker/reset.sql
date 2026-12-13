-- Clears every scoreboard and every claimed name, then rebuilds the tables.
-- Run this in the D1 console (Storage & Databases -> D1 -> mambo-arcade-db -> Console). It cannot be undone.
DROP TABLE IF EXISTS scores;
DROP TABLE IF EXISTS names;
CREATE TABLE IF NOT EXISTS scores (
  game TEXT NOT NULL,
  board TEXT NOT NULL,
  name_key TEXT NOT NULL,
  name TEXT NOT NULL,
  score INTEGER NOT NULL,
  ms INTEGER NOT NULL,
  rounds INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL,
  who TEXT NOT NULL,
  PRIMARY KEY (game, board, name_key)
);
CREATE INDEX IF NOT EXISTS idx_scores_board ON scores (game, board, score DESC, at ASC);
CREATE INDEX IF NOT EXISTS idx_scores_who ON scores (who, at);
CREATE TABLE IF NOT EXISTS names (
  name_key TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  at INTEGER NOT NULL
);
