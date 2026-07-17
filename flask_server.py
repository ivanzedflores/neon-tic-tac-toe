from flask import Flask, request, jsonify
import sqlite3
import os
from datetime import datetime

app = Flask(__name__)
DB_FILE = 'tictactoe.db'

def get_db_connection():
    conn = sqlite3.connect(DB_FILE)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initializes the SQLite database with matches and leaderboard tables."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    # Create matches table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS matches (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            player_x TEXT NOT NULL,
            player_o TEXT NOT NULL,
            winner TEXT NOT NULL,
            duration_secs INTEGER NOT NULL,
            turns_count INTEGER NOT NULL,
            mode TEXT NOT NULL,
            difficulty TEXT,
            created_at TEXT NOT NULL
        )
    ''')
    
    # Create leaderboard table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS leaderboard (
            name TEXT PRIMARY KEY,
            games INTEGER NOT NULL DEFAULT 0,
            wins INTEGER NOT NULL DEFAULT 0,
            streak INTEGER NOT NULL DEFAULT 0,
            win_rate INTEGER NOT NULL DEFAULT 0,
            last_updated TEXT NOT NULL
        )
    ''')
    
    # Create players table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS players (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL
        )
    ''')
    
    # Create scores table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS scores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            player_id INTEGER NOT NULL,
            points INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
        )
    ''')
    
    conn.commit()
    conn.close()

@app.route('/api/matches', methods=['GET'])
def get_matches():
    """Fetches the 50 most recent matches."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM matches ORDER BY created_at DESC LIMIT 50')
        rows = cursor.fetchall()
        conn.close()
        
        matches = []
        for r in rows:
            matches.append({
                'id': r['id'],
                'playerX': r['player_x'],
                'playerO': r['player_o'],
                'winner': r['winner'],
                'durationSecs': r['duration_secs'],
                'turnsCount': r['turns_count'],
                'mode': r['mode'],
                'difficulty': r['difficulty'],
                'date': r['created_at']
            })
        return jsonify(matches)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/matches', methods=['POST'])
def save_match():
    """Saves a new match and updates the leaderboard stats using SQL transactions."""
    data = request.json or {}
    
    player_x = data.get('playerX', '').strip()
    player_o = data.get('playerO', '').strip()
    winner = data.get('winner', 'DRAW')
    duration_secs = int(data.get('durationSecs', 0))
    turns_count = int(data.get('turnsCount', 0))
    mode = data.get('mode', 'PVP')
    difficulty = data.get('difficulty')
    created_at = datetime.utcnow().isoformat()
    
    if not player_x:
        return jsonify({'error': 'playerX is required'}), 400
        
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Start transaction
        cursor.execute('BEGIN TRANSACTION')
        
        # 1. Insert match log
        cursor.execute('''
            INSERT INTO matches (player_x, player_o, winner, duration_secs, turns_count, mode, difficulty, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', (player_x, player_o, winner, duration_secs, turns_count, mode, difficulty, created_at))
        
        # 2. Update stats for Player X
        update_leaderboard_stats(cursor, player_x, is_win=(winner == 'X'), is_loss=(winner == 'O'))
        
        # 3. Update stats for Player O (in PVP mode only)
        if mode == 'PVP' and player_o:
            update_leaderboard_stats(cursor, player_o, is_win=(winner == 'O'), is_loss=(winner == 'X'))
            
        conn.commit()
        conn.close()
        return jsonify({'status': 'success', 'message': 'Match stored successfully in SQL'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

def update_leaderboard_stats(cursor, name, is_win, is_loss):
    """Helper method to update or insert a player's record inside an SQL transaction."""
    name_key = name.lower()
    
    cursor.execute('SELECT * FROM leaderboard WHERE LOWER(name) = ?', (name_key,))
    row = cursor.fetchone()
    
    now = datetime.utcnow().isoformat()
    
    if row:
        games = row['games'] + 1
        wins = row['wins'] + 1 if is_win else row['wins']
        
        if is_win:
            streak = row['streak'] + 1
        elif is_loss:
            streak = 0
        else: # Draw leaves streak unchanged
            streak = row['streak']
            
        win_rate = int(round((wins / games) * 100))
        
        cursor.execute('''
            UPDATE leaderboard
            SET games = ?, wins = ?, streak = ?, win_rate = ?, last_updated = ?
            WHERE LOWER(name) = ?
        ''', (games, wins, streak, win_rate, now, name_key))
    else:
        games = 1
        wins = 1 if is_win else 0
        streak = 1 if is_win else 0
        win_rate = 100 if is_win else 0
        
        cursor.execute('''
            INSERT INTO leaderboard (name, games, wins, streak, win_rate, last_updated)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', (name, games, wins, streak, win_rate, now))

@app.route('/api/leaderboard', methods=['GET'])
def get_leaderboard():
    """Gets the top 50 leaderboard entries sorted by wins and win rate."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('''
            SELECT name, games, wins, streak, win_rate
            FROM leaderboard
            ORDER BY wins DESC, win_rate DESC
            LIMIT 50
        ''')
        rows = cursor.fetchall()
        conn.close()
        
        leaderboard = []
        for i, r in enumerate(rows):
            leaderboard.append({
                'rank': i + 1,
                'name': r['name'],
                'games': r['games'],
                'wins': r['wins'],
                'streak': r['streak'],
                'winRate': r['win_rate']
            })
        return jsonify(leaderboard)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/players', methods=['GET'])
def get_players():
    """Fetches all players sorted by name."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM players ORDER BY name')
        rows = cursor.fetchall()
        conn.close()
        
        players = [{'id': r['id'], 'name': r['name']} for r in rows]
        return jsonify(players)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/players', methods=['POST'])
def create_player():
    """Creates a new player. Returns existing player if name matches."""
    data = request.json or {}
    name = data.get('name', '').strip()
    if not name:
        return jsonify({'error': 'name is required'}), 400
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('INSERT INTO players (name) VALUES (?)', (name,))
        player_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return jsonify({'id': player_id, 'name': name}), 201
    except sqlite3.IntegrityError:
        try:
            conn = get_db_connection()
            cursor = conn.cursor()
            cursor.execute('SELECT id FROM players WHERE name = ?', (name,))
            row = cursor.fetchone()
            conn.close()
            if row:
                return jsonify({'id': row['id'], 'name': name}), 200
        except Exception:
            pass
        return jsonify({'error': 'Player already exists'}), 409
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/scores', methods=['GET'])
def get_scores():
    """Fetches all scores sorted by points descending, including player name."""
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('''
            SELECT scores.id, scores.player_id, players.name as player_name, scores.points, scores.created_at
            FROM scores
            JOIN players ON scores.player_id = players.id
            ORDER BY scores.points DESC, scores.created_at DESC
        ''')
        rows = cursor.fetchall()
        conn.close()
        
        scores = []
        for r in rows:
            scores.append({
                'id': r['id'],
                'playerId': r['player_id'],
                'playerName': r['player_name'],
                'points': r['points'],
                'createdAt': r['created_at']
            })
        return jsonify(scores)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/scores', methods=['POST'])
def save_score():
    """Saves a score. Supports either playerId directly or resolving via playerName."""
    data = request.json or {}
    player_id = data.get('playerId')
    player_name = data.get('playerName', '').strip()
    points = data.get('points')
    created_at = data.get('createdAt', datetime.utcnow().isoformat())
    
    if points is None:
        return jsonify({'error': 'points is required'}), 400
        
    try:
        points = int(points)
    except ValueError:
        return jsonify({'error': 'points must be an integer'}), 400
        
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Resolve or create player if playerName is provided
        if player_id is None and player_name:
            cursor.execute('SELECT id FROM players WHERE name = ?', (player_name,))
            row = cursor.fetchone()
            if row:
                player_id = row['id']
            else:
                cursor.execute('INSERT INTO players (name) VALUES (?)', (player_name,))
                player_id = cursor.lastrowid
                
        if player_id is None:
            conn.close()
            return jsonify({'error': 'playerId or playerName is required'}), 400
            
        # Verify player_id exists
        cursor.execute('SELECT name FROM players WHERE id = ?', (player_id,))
        player_row = cursor.fetchone()
        if not player_row:
            conn.close()
            return jsonify({'error': 'player not found'}), 404
            
        resolved_name = player_row['name']
        
        cursor.execute('''
            INSERT INTO scores (player_id, points, created_at)
            VALUES (?, ?, ?)
        ''', (player_id, points, created_at))
        score_id = cursor.lastrowid
        
        conn.commit()
        conn.close()
        
        return jsonify({
            'status': 'success',
            'score': {
                'id': score_id,
                'playerId': player_id,
                'playerName': resolved_name,
                'points': points,
                'createdAt': created_at
            }
        }), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    init_db()
    # Runs on Port 3000 as requested by the platform configuration
    print("Starting Flask server on port 3000...")
    app.run(host='0.0.0.0', port=3000, debug=True)
