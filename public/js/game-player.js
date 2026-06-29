const urlParams = new URLSearchParams(window.location.search);
const gameId = urlParams.get('id');

if (!gameId) {
    window.location.href = '/games.html';
}

let startTime = Date.now();
let timerInterval;

// Toast System
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${message}</span>
        <span style="cursor:pointer" onclick="this.parentElement.remove()">✕</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Fetch Game Data
async function initGame() {
    try {
        const res = await fetch(`/api/game/${gameId}`);
        const data = await res.json();

        if (!res.ok) throw new Error(data.error);

        const game = data.game;
        document.getElementById('game-title').textContent = game.title;
        document.getElementById('game-title').style.color = game.thumbnail_color;

        const iframe = document.createElement('iframe');
        iframe.src = `/games-files/${game.folder_path}/index.html`;
        iframe.allowFullscreen = true;
        document.getElementById('iframe-container').appendChild(iframe);

        startTimer();

    } catch (err) {
        document.getElementById('iframe-container').innerHTML = `<div style="color:var(--neon-pink); padding: 50px; text-align: center;">Error loading game: ${err.message}</div>`;
    }
}

// Timer
function startTimer() {
    const display = document.getElementById('timer-display');
    timerInterval = setInterval(() => {
        const diff = Math.floor((Date.now() - startTime) / 1000);
        const m = String(Math.floor(diff / 60)).padStart(2, '0');
        const s = String(diff % 60).padStart(2, '0');
        display.textContent = `${m}:${s}`;
    }, 1000);
}

// End Game Logic
document.getElementById('end-game-btn').addEventListener('click', () => {
    clearInterval(timerInterval);
    document.getElementById('score-modal-overlay').style.display = 'flex';
});

// Skip Score
document.getElementById('skip-score-btn').addEventListener('click', () => {
    window.location.href = '/games.html';
});

// Submit Score
document.getElementById('submit-score-btn').addEventListener('click', async () => {
    const scoreInput = document.getElementById('manual-score-input').value;
    const score = parseInt(scoreInput);

    if (isNaN(score) || score < 0) {
        showToast('Please enter a valid score', 'error');
        return;
    }

    const duration = Math.floor((Date.now() - startTime) / 1000);

    const btn = document.getElementById('submit-score-btn');
    btn.textContent = 'SAVING...';
    btn.disabled = true;

    try {
        const res = await fetch('/api/score', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                game_id: parseInt(gameId),
                score: score,
                duration: duration
            })
        });

        const data = await res.json();
        if (res.ok) {
            showToast('Score saved successfully!');
            setTimeout(() => window.location.href = '/games.html', 1500);
        } else {
            throw new Error(data.error);
        }
    } catch (err) {
        showToast(err.message, 'error');
        btn.textContent = 'SAVE SCORE';
        btn.disabled = false;
    }
});

// Escape key listener
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        clearInterval(timerInterval);
        document.getElementById('score-modal-overlay').style.display = 'flex';
    }
});

initGame();
