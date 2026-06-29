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

// Check if already logged in
fetch('/api/me')
    .then(res => res.json())
    .then(data => {
        if (data.user) window.location.href = '/games.html';
    });

// Form Toggles
const loginSec = document.getElementById('login-section');
const regSec = document.getElementById('register-section');

document.getElementById('to-register').addEventListener('click', () => {
    loginSec.classList.remove('active');
    regSec.classList.add('active');
});

document.getElementById('to-login').addEventListener('click', () => {
    regSec.classList.remove('active');
    loginSec.classList.add('active');
});

// Login Submit
document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    const err = document.getElementById('login-error');
    btn.textContent = 'CONNECTING...';
    err.style.display = 'none';

    const payload = {
        username: document.getElementById('login-username').value,
        password: document.getElementById('login-password').value
    };

    try {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (res.ok) {
            window.location.href = '/games.html';
        } else {
            err.textContent = data.error;
            err.style.display = 'block';
            btn.textContent = 'ENTER';
        }
    } catch (error) {
        err.textContent = 'Connection failed';
        err.style.display = 'block';
        btn.textContent = 'ENTER';
    }
});

// Register Submit
document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    const err = document.getElementById('reg-error');
    btn.textContent = 'PROCESSING...';
    err.style.display = 'none';

    const payload = {
        username: document.getElementById('reg-username').value,
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value
    };

    try {
        const res = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (res.ok) {
            showToast('Registration successful! Redirecting...');
            setTimeout(() => window.location.href = '/games.html', 1000);
        } else {
            err.textContent = data.error;
            err.style.display = 'block';
            btn.textContent = 'REGISTER';
        }
    } catch (error) {
        err.textContent = 'Registration failed';
        err.style.display = 'block';
        btn.textContent = 'REGISTER';
    }
});

// Canvas Particles
const canvas = document.getElementById('particles');
const ctx = canvas.getContext('2d');
let particles = [];

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

class Particle {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2;
        this.speedY = Math.random() * 0.5 + 0.1;
        this.color = ['#7c3aed', '#00ffff', '#ff006e'][Math.floor(Math.random() * 3)];
    }
    update() {
        this.y -= this.speedY;
        if (this.y < 0) {
            this.y = canvas.height;
            this.x = Math.random() * canvas.width;
        }
    }
    draw() {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

for (let i = 0; i < 100; i++) particles.push(new Particle());

function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => {
        p.update();
        p.draw();
    });
    requestAnimationFrame(animate);
}
animate();
