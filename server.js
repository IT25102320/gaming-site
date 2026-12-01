const express = require('express');
const session = require('express-session');
const SQLiteStore = require('connect-sqlite3')(session);
const sqlite = require('better-sqlite3');
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Setup Session
app.use(session({
    store: new SQLiteStore({
        dir: './db',
        db: 'sessions.db'
    }),
    secret: 'super-secret-neon-key-12345',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000 // 1 week
    }
}));

// Setup Database
const db = sqlite('./db/games.db');

// Create tables
function initDb() {
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            avatar_color TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS games (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT,
            thumbnail_color TEXT NOT NULL,
            folder_path TEXT UNIQUE NOT NULL,
            play_count INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS game_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            game_id INTEGER NOT NULL,
            score INTEGER NOT NULL,
            play_duration_seconds INTEGER NOT NULL,
            played_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (game_id) REFERENCES games(id)
        );

        CREATE TABLE IF NOT EXISTS achievements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            game_id INTEGER,
            achievement_type TEXT NOT NULL,
            earned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (game_id) REFERENCES games(id)
        );
    `);
}

initDb();

// Game Scanner
function scanGames() {
    const gamesDir = path.join(__dirname, 'games');
    if (!fs.existsSync(gamesDir)) {
        console.warn('Games directory not found at', gamesDir);
        return;
    }

    const categories = ['ACTION', 'PUZZLE', 'ARCADE', 'STRATEGY', 'SPORTS', 'CARD'];

    function detectCategory(folderName) {
        const nameLower = folderName.toLowerCase();
        if (nameLower.includes('puzzle') || nameLower.includes('sudoku') || nameLower.includes('sokoban')) return 'PUZZLE';
        if (nameLower.includes('shooter') || nameLower.includes('asteroids') || nameLower.includes('galaga') || nameLower.includes('missile')) return 'ACTION';
        if (nameLower.includes('strategy') || nameLower.includes('chess') || nameLower.includes('battleship') || nameLower.includes('ludo')) return 'STRATEGY';
        if (nameLower.includes('sports')) return 'SPORTS';
        if (nameLower.includes('card') || nameLower.includes('solitaire') || nameLower.includes('memory')) return 'CARD';
        return 'ARCADE'; // Default
    }

    function getRandomColor() {
        const colors = ['#7c3aed', '#00ffff', '#ff006e', '#ffaa00', '#00ffaa'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    function formatTitle(folderName) {
        return folderName.split('-').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    }

    let loadedCount = 0;
    const folders = fs.readdirSync(gamesDir);

    const insertGame = db.prepare(`
        INSERT INTO games (title, category, description, thumbnail_color, folder_path)
        VALUES (?, ?, ?, ?, ?)
    `);

    db.transaction(() => {
        for (const folder of folders) {
            const folderPath = path.join(gamesDir, folder);
            if (fs.statSync(folderPath).isDirectory()) {
                const indexPath = path.join(folderPath, 'index.html');
                if (fs.existsSync(indexPath)) {
                    // Check if already in DB
                    const existing = db.prepare('SELECT id FROM games WHERE folder_path = ?').get(folder);
                    if (!existing) {
                        const title = formatTitle(folder);
                        const category = detectCategory(folder);
                        const color = getRandomColor();

                        try {
                            insertGame.run(title, category, 'A cool game.', color, folder);
                            loadedCount++;
                        } catch (err) {
                            console.error('Error inserting game', folder, err);
                        }
                    }
                }
            }
        }
    })();
    return loadedCount;
}

// Auth API Endpoints
app.post('/api/register', async (req, res) => {
    const { username, email, password } = req.body;

    if (!username || !email || !password || password.length < 6) {
        return res.status(400).json({ error: 'Invalid input. Password must be at least 6 characters.' });
    }

    try {
        const hash = await bcrypt.hash(password, 10);
        const color = ['#7c3aed', '#00ffff', '#ff006e', '#ffaa00'][Math.floor(Math.random() * 4)];

        const stmt = db.prepare('INSERT INTO users (username, email, password_hash, avatar_color) VALUES (?, ?, ?, ?)');
        const result = stmt.run(username, email, hash, color);

        req.session.userId = result.lastInsertRowid;
        res.json({ success: true, user: { id: result.lastInsertRowid, username, email, avatar_color: color } });
    } catch (err) {
        if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
            return res.status(400).json({ error: 'Username or email already exists.' });
        }
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password required.' });
    }

    try {
        const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);

        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ error: 'Invalid credentials.' });
        }

        req.session.userId = user.id;
        res.json({ success: true, user: { id: user.id, username: user.username, email: user.email, avatar_color: user.avatar_color } });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return res.status(500).json({ error: 'Could not log out.' });
        }
        res.json({ success: true });
    });
});

app.get('/api/me', (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Not authenticated' });
    }
    const user = db.prepare('SELECT id, username, email, avatar_color, created_at FROM users WHERE id = ?').get(req.session.userId);
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
});

// Data API Endpoints

function requireAuth(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    next();
}

app.get('/api/games', requireAuth, (req, res) => {
    const { category, search } = req.query;
    let query = 'SELECT * FROM games WHERE 1=1';
    const params = [];

    if (category && category !== 'ALL') {
        query += ' AND category = ?';
        params.push(category);
    }

    if (search) {
        query += ' AND title LIKE ?';
        params.push(`%${search}%`);
    }

    query += ' ORDER BY created_at DESC';

    try {
        const games = db.prepare(query).all(...params);
        res.json({ games });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch games' });
    }
});

app.get('/api/game/:id', requireAuth, (req, res) => {
    try {
        const game = db.prepare('SELECT * FROM games WHERE id = ?').get(req.params.id);
        if (!game) return res.status(404).json({ error: 'Game not found' });
        res.json({ game });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/score', requireAuth, (req, res) => {
    const { game_id, score, duration } = req.body;
    const user_id = req.session.userId;

    if (!game_id || score === undefined || !duration) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        // Start transaction
        const insertSession = db.prepare('INSERT INTO game_sessions (user_id, game_id, score, play_duration_seconds) VALUES (?, ?, ?, ?)');
        const updateGameCount = db.prepare('UPDATE games SET play_count = play_count + 1 WHERE id = ?');

        db.transaction(() => {
            insertSession.run(user_id, game_id, score, duration);
            updateGameCount.run(game_id);

            // Achievement checking logic
            const totalGamesPlayed = db.prepare('SELECT COUNT(DISTINCT game_id) as count FROM game_sessions WHERE user_id = ?').get(user_id).count;
            const insertAchievement = db.prepare('INSERT INTO achievements (user_id, game_id, achievement_type) VALUES (?, ?, ?)');
            const checkAchievement = db.prepare('SELECT 1 FROM achievements WHERE user_id = ? AND achievement_type = ?');

            if (totalGamesPlayed === 1 && !checkAchievement.get(user_id, 'First Game')) {
                insertAchievement.run(user_id, null, 'First Game');
            }
            if (totalGamesPlayed >= 5 && !checkAchievement.get(user_id, 'Explorer')) {
                insertAchievement.run(user_id, null, 'Explorer');
            }
            if (score > 1000 && !checkAchievement.get(user_id, 'Score Master')) { // Simple rule
                insertAchievement.run(user_id, game_id, 'Score Master');
            }
        })();

        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to save score' });
    }
});

app.get('/api/dashboard/:userId', requireAuth, (req, res) => {
    const userId = req.params.userId;
    // ensure users can only see their own dashboard data
    if (parseInt(userId) !== req.session.userId) {
        return res.status(403).json({ error: 'Forbidden' });
    }

    try {
        const user = db.prepare('SELECT username, email, created_at FROM users WHERE id = ?').get(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        const stats = db.prepare(`
            SELECT
                COUNT(id) as total_games_played,
                SUM(play_duration_seconds) as total_duration
            FROM game_sessions
            WHERE user_id = ?
        `).get(userId);

        const totalGamesOnSite = db.prepare('SELECT COUNT(id) as count FROM games').get().count;

        const myPlayedGames = db.prepare(`
            SELECT g.id, g.title, g.thumbnail_color, MAX(gs.played_at) as last_played
            FROM game_sessions gs
            JOIN games g ON gs.game_id = g.id
            WHERE gs.user_id = ?
            GROUP BY g.id
            ORDER BY last_played DESC
        `).all(userId);

        const mostPlayedGame = db.prepare(`
            SELECT g.title, g.thumbnail_color, COUNT(gs.id) as play_count
            FROM game_sessions gs
            JOIN games g ON gs.game_id = g.id
            WHERE gs.user_id = ?
            GROUP BY g.id
            ORDER BY play_count DESC
            LIMIT 1
        `).get(userId);

        const highestScores = db.prepare(`
            SELECT g.title, MAX(gs.score) as best_score, COUNT(gs.id) as played_count, MAX(gs.played_at) as last_played
            FROM game_sessions gs
            JOIN games g ON gs.game_id = g.id
            WHERE gs.user_id = ?
            GROUP BY g.id
            ORDER BY best_score DESC
        `).all(userId);

        const recentActivity = db.prepare(`
            SELECT g.title, gs.score, gs.play_duration_seconds, gs.played_at
            FROM game_sessions gs
            JOIN games g ON gs.game_id = g.id
            WHERE gs.user_id = ?
            ORDER BY gs.played_at DESC
            LIMIT 10
        `).all(userId);

        const achievements = db.prepare('SELECT achievement_type, earned_at, game_id FROM achievements WHERE user_id = ?').all(userId);

        res.json({
            user,
            stats,
            totalGamesOnSite,
            myPlayedGames,
            mostPlayedGame,
            highestScores,
            recentActivity,
            achievements
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error fetching dashboard' });
    }
});

app.get('/api/leaderboard/:gameId', requireAuth, (req, res) => {
    try {
        const scores = db.prepare(`
            SELECT u.username, gs.score, gs.played_at
            FROM game_sessions gs
            JOIN users u ON gs.user_id = u.id
            WHERE gs.game_id = ?
            ORDER BY gs.score DESC, gs.played_at DESC
            LIMIT 10
        `).all(req.params.gameId);
        res.json({ scores });
    } catch(err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

// Serve game files
app.use('/games-files', express.static(path.join(__dirname, 'games')));

// Middleware to protect frontend routes BEFORE static file serving
app.get(['/games.html', '/game.html', '/dashboard.html', '/games', '/dashboard'], (req, res, next) => {
    if (!req.session.userId) {
        return res.redirect('/');
    }
    next();
});

// Optional clean URL mappings
app.get('/games', (req, res) => res.sendFile(path.join(__dirname, 'public/games.html')));
app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, 'public/dashboard.html')));
app.get('/game/:id', (req, res) => res.sendFile(path.join(__dirname, 'public/game.html')));

// Serve static files
app.use(express.static('public'));

// Start Server
app.listen(PORT, () => {
    const newGamesCount = scanGames();
    const totalGames = db.prepare('SELECT COUNT(*) as count FROM games').get().count;
    console.log(`🎮 Game Hub running at http://localhost:${PORT} | ${totalGames} games loaded (${newGamesCount} new)`);
});
