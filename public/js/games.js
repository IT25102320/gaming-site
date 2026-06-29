let currentCategory = 'ALL';
let currentSearch = '';
let gamesData = [];

// Load User Data
fetch('/api/me')
    .then(res => res.json())
    .then(data => {
        if (!data.user) return window.location.href = '/';
        document.getElementById('user-name').textContent = data.user.username;
        const av = document.getElementById('user-avatar');
        av.textContent = data.user.username.charAt(0).toUpperCase();
        av.style.backgroundColor = data.user.avatar_color;
    });

// Logout
document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/';
});

// Category Tabs
document.querySelectorAll('.cat-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        currentCategory = e.target.dataset.cat;
        fetchGames();
    });
});

// Search
let debounceTimer;
document.getElementById('search-input').addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
        currentSearch = e.target.value.trim();
        fetchGames();
    }, 300);
});

// Fetch Games
async function fetchGames() {
    const container = document.getElementById('games-container');
    container.innerHTML = '<div class="loading">SCANNING DATABASE...</div>';

    try {
        let url = `/api/games?category=${currentCategory}`;
        if (currentSearch) url += `&search=${encodeURIComponent(currentSearch)}`;

        const res = await fetch(url);
        const data = await res.json();

        if (!res.ok) throw new Error('Failed to load games');

        gamesData = data.games;
        renderGames();
    } catch (err) {
        container.innerHTML = `<div style="color:var(--neon-pink); padding: 20px;">Error: ${err.message}</div>`;
    }
}

// Render Game Cards
function renderGames() {
    const container = document.getElementById('games-container');
    container.innerHTML = '';

    if (gamesData.length === 0) {
        container.innerHTML = '<div style="color:var(--text-muted); padding: 20px; grid-column: 1/-1; text-align: center;">No games found matching criteria.</div>';
        return;
    }

    gamesData.forEach(game => {
        const card = document.createElement('div');
        card.className = 'game-card';

        const gradient = `linear-gradient(135deg, ${game.thumbnail_color}40, var(--bg-card))`;

        card.innerHTML = `
            <div class="card-thumb" style="background: ${gradient}">
                <span style="color: ${game.thumbnail_color}">🎮</span>
            </div>
            <div class="card-content">
                <h3 class="card-title" style="color: ${game.thumbnail_color}">${game.title}</h3>
                <div class="card-meta">
                    <span class="badge">${game.category}</span>
                    <span>▶ ${game.play_count} plays</span>
                </div>
                <a href="/game.html?id=${game.id}" class="glow-btn play-btn" style="text-align: center;">PLAY NOW</a>
            </div>
        `;
        container.appendChild(card);
    });
}

// Initial Load
fetchGames();
