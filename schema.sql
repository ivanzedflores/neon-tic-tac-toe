-- Schema definition for Tic-Tac-Toe SQL database (SQLite / PostgreSQL compatible)

-- 1. Matches Log Table
CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_x TEXT NOT NULL,
    player_o TEXT NOT NULL,
    winner TEXT NOT NULL, -- 'X', 'O', or 'DRAW'
    duration_secs INTEGER NOT NULL,
    turns_count INTEGER NOT NULL,
    mode TEXT NOT NULL, -- 'PVP' or 'AI'
    difficulty TEXT, -- 'EASY', 'MEDIUM', 'IMPOSSIBLE'
    created_at TEXT NOT NULL -- ISO 8601 Timestamp
);

-- Index for retrieving fast matches history
CREATE INDEX IF NOT EXISTS idx_matches_created_at ON matches(created_at DESC);

-- 2. Leaderboard Stats Table
CREATE TABLE IF NOT EXISTS leaderboard (
    name TEXT PRIMARY KEY, -- Player Username/Alias (Case-insensitive unique key)
    games INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    win_rate INTEGER NOT NULL DEFAULT 0, -- Percentage out of total games played
    last_updated TEXT NOT NULL -- ISO 8601 Timestamp
);

-- Index for retrieving top leaders quickly
CREATE INDEX IF NOT EXISTS idx_leaderboard_rank ON leaderboard(wins DESC, win_rate DESC);

-- 3. Players Table
CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
);

-- 4. Scores Table
CREATE TABLE IF NOT EXISTS scores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    points INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
);

-- Index for sorting high scores quickly
CREATE INDEX IF NOT EXISTS idx_scores_points ON scores(points DESC);

