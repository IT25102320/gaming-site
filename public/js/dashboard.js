// Logout
document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/';
});

// Format time
function formatDuration(seconds) {
    if (!seconds) return '0h 0m';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h > 0 ? h + 'h ' : ''}${m}m`;
}

// Time ago
function timeAgo(dateString) {
    const date = new Date(dateString);
    const seconds = Math.floor((new Date() - date) / 1000);

    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + "y ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + "mo ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + "d ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + "h ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + "m ago";
    return Math.floor(seconds) + "s ago";
}

async function loadDashboard() {
    try {
        // Get user ID
        const meRes = await fetch('/api/me');
        const meData = await meRes.json();
        if (!meData.user) return window.location.href = '/';

        const userId = meData.user.id;

        // Get Dashboard data
        const res = await fetch(`/api/dashboard/${userId}`);
        const data = await res.json();

        if (!res.ok) throw new Error(data.error);

        // Hide loading, show content
        document.getElementById('loading').style.display = 'none';
        document.getElementById('dashboard-content').style.display = 'grid';

        // 1. Profile Data
        const user = data.user;
        document.getElementById('d-username').textContent = user.username;
        document.getElementById('d-email').textContent = user.email;
        document.getElementById('d-member-since').textContent += new Date(user.created_at).toLocaleDateString();

        const avatar = document.getElementById('d-avatar');
        avatar.textContent = user.username.charAt(0).toUpperCase();
        avatar.style.backgroundColor = meData.user.avatar_color;

        // 2. Stats
        const stats = data.stats || { total_games_played: 0, total_duration: 0 };
        document.getElementById('d-total-played').textContent = stats.total_games_played || 0;
        document.getElementById('d-total-time').textContent = formatDuration(stats.total_duration);

        // 3. Completion
        const uniquePlayed = data.myPlayedGames.length;
        document.getElementById('d-completion-ratio').textContent = `${uniquePlayed}/${data.totalGamesOnSite}`;

        // 4. Most Played
        if (data.mostPlayedGame) {
            document.getElementById('d-favorite-game').textContent = data.mostPlayedGame.title;
            document.getElementById('d-favorite-game').style.color = data.mostPlayedGame.thumbnail_color;
            document.getElementById('d-favorite-count').textContent = `${data.mostPlayedGame.play_count} Plays`;
        }

        // 5. Achievements
        data.achievements.forEach(ach => {
            const el = document.getElementById(`badge-${ach.achievement_type}`);
            if (el) {
                el.classList.add('earned');
                el.title = `Earned: ${new Date(ach.earned_at).toLocaleString()}`;
            }
        });

        // 6. Best Scores Table
        const scoresTable = document.getElementById('d-best-scores');
        if (data.highestScores.length === 0) {
            scoresTable.innerHTML = '<tr><td colspan="3" style="text-align:center; color:var(--text-muted)">No games played yet.</td></tr>';
        } else {
            data.highestScores.forEach(score => {
                scoresTable.innerHTML += `
                    <tr>
                        <td style="font-weight: bold">${score.title}</td>
                        <td style="color: var(--neon-cyan); font-family: var(--font-heading)">${score.best_score}</td>
                        <td style="color: var(--text-muted)">${score.played_count}</td>
                    </tr>
                `;
            });
        }

        // 7. Recent Activity
        const activityList = document.getElementById('d-recent-activity');
        if (data.recentActivity.length === 0) {
            activityList.innerHTML = '<li style="text-align:center; color:var(--text-muted); padding:20px 0;">No recent activity.</li>';
        } else {
            data.recentActivity.forEach(act => {
                activityList.innerHTML += `
                    <li class="activity-item">
                        <div>
                            <div style="font-weight: bold">${act.title}</div>
                            <div class="activity-meta">Duration: ${formatDuration(act.play_duration_seconds)} • ${timeAgo(act.played_at)}</div>
                        </div>
                        <div class="activity-score">${act.score}</div>
                    </li>
                `;
            });
        }

    } catch (err) {
        document.getElementById('loading').textContent = 'Error loading dashboard: ' + err.message;
        document.getElementById('loading').style.color = 'var(--neon-pink)';
    }
}

loadDashboard();