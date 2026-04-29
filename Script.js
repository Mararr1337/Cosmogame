"use strict"

const cvs = document.querySelector('#canvas');
const ctx = cvs.getContext('2d');
let spawnTimer = 0;
let cometTimer = 0;

// ЗАГРУЗКА РЕСУРСОВ
const bgImg = new Image();
bgImg.src = 'image/335y-full.jpg';
const playerImg = new Image();
playerImg.src = 'image/images (1)-no-bg-preview (carve.photos).png';
const enemyImg = new Image();
enemyImg.src = 'image/png-transparent-circle-red-circle-orange-wikimedia-no-bg-preview (carve.photos).png';      
const bossImg1 = new Image();
bossImg1.src = 'image/png-klev-club-ne8q-p-zvezda-smerti-png-27.png'; 
const bossImg2 = new Image();
bossImg2.src = 'image/Beautiful_ISD-no-bg-preview (carve.photos).png'; 

const shotSound = new Audio('sound/thumping-sound.mp3');
const killSound = new Audio('sound/shot-with-vibration.mp3');
const deathSound = new Audio('sound/level-failed (3).mp3');

function playSound(sound) {
    sound.currentTime = 0;
    sound.play().catch(() => {});
}

let score = 0;             
let highScore = localStorage.getItem('space_highScore') || 0;
let isGameOver = false;
let timer = null;

let nextBossScore = 10;
let bossLevel = 1; 
let enemySpawnInterval = 180; 

const player = { x: 0, y: 0, angle: 0, size: 40 };

let bullets = [];
let enemies = [];
let comets = [];
let stars = [];

function resize() {
    cvs.width = window.innerWidth;
    cvs.height = window.innerHeight;
    player.x = cvs.width / 2;
    player.y = cvs.height / 2;
    createStars();
}

function createStars() {
    stars = [];
    for (let i = 0; i < 150; i++) {
        stars.push({
            x: Math.random() * cvs.width,
            y: Math.random() * cvs.height,
            size: Math.random() * 2,
            opacity: Math.random(),
            blinkSpeed: 0.01 + Math.random() * 0.02
        });
    }
}

window.onresize = resize;

class Comet {
    constructor() {
        this.x = Math.random() * cvs.width * 1.2;
        this.y = -50;
        this.speed = 3 + Math.random() * 6;
        this.length = 20 + Math.random() * 40;
        this.angle = Math.PI / 3.5; 
        this.opacity = 0.2 + Math.random() * 0.6;
    }
    update() {
        this.x -= Math.cos(this.angle) * this.speed;
        this.y += Math.sin(this.angle) * this.speed;
    }
    draw() {
        ctx.strokeStyle = `rgba(255, 255, 255, ${this.opacity})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);
        ctx.lineTo(this.x + Math.cos(this.angle) * this.length, this.y - Math.sin(this.angle) * this.length);
        ctx.stroke();
    }
}

class Bullet {
    constructor(x, y, angle) {
        this.x = x; this.y = y; this.speed = 9; this.radius = 3;
        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
    }
    update() { this.x += this.vx; this.y += this.vy; }
}

class Enemy {
    constructor(isBoss = false) {
        let side = Math.floor(Math.random() * 4);
        if (side === 0) { this.x = Math.random() * cvs.width; this.y = -100; }
        else if (side === 1) { this.x = cvs.width + 100; this.y = Math.random() * cvs.height; }
        else if (side === 2) { this.x = Math.random() * cvs.width; this.y = cvs.height + 100; }
        else { this.x = -100; this.y = Math.random() * cvs.height; }
        this.isBoss = isBoss;
        if (isBoss) {
            this.level = bossLevel;
            this.maxHp = 10 + (bossLevel - 1) * 5; 
            this.hp = this.maxHp;
            this.radius = 80;
            this.speed = 0.6 + (bossLevel - 1) * 0.1;
        } else {
            this.hp = 1; this.radius = 20;
            this.speed = 1.5 + Math.random() * 2;
        }
    }
    update() {
        let dx = player.x - this.x;
        let dy = player.y - this.y;
        let dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > 1) {
            this.x += (dx / dist) * this.speed;
            this.y += (dy / dist) * this.speed;
        }
    }
}

function start() {
    score = 0; nextBossScore = 10; bossLevel = 1; enemySpawnInterval = 180;
    bullets = []; enemies = []; comets = [];
    spawnTimer = 0; cometTimer = 0;
    isGameOver = false;
    document.getElementById('popup').style.display = 'none';
    if (timer) clearInterval(timer);
    timer = setInterval(update, 1000 / 60);
}

function update() {
    spawnTimer++;
    cometTimer++;
    
    if (cometTimer > 40) {
        comets.push(new Comet());
        cometTimer = 0;
    }

    // ИСПРАВЛЕНО: Рядовые враги теперь спавнятся корректно
    if (spawnTimer >= enemySpawnInterval) { 
        enemies.push(new Enemy(false));
        spawnTimer = 0; 
    }

    // ИСПРАВЛЕНО: Босс появляется только один раз за порог
    if (score >= nextBossScore) {
        enemies.push(new Enemy(true));
        bossLevel++; 
        nextBossScore += 15; 
        
        // ПРЕДОХРАНИТЕЛЬ: Не даем спавну стать быстрее 40 кадров
        if (enemySpawnInterval > 40) {
            enemySpawnInterval -= 20;
        }
    }

    // Очистка массивов (фильтрация вместо сплайса в цикле для стабильности)
    comets = comets.filter(c => {
        c.update();
        return (c.y <= cvs.height + 100 && c.x >= -100);
    });

    bullets = bullets.filter(b => {
        b.update();
        return (b.x >= 0 && b.x <= cvs.width && b.y >= 0 && b.y <= cvs.height);
    });

    for (let i = enemies.length - 1; i >= 0; i--) {
        let e = enemies[i];
        e.update();
        
        if (Math.sqrt((e.x - player.x)**2 + (e.y - player.y)**2) < e.radius + 15) {
            gameOver(); return;
        }

        for (let j = bullets.length - 1; j >= 0; j--) {
            let b = bullets[j];
            if (Math.sqrt((e.x - b.x)**2 + (e.y - b.y)**2) < e.radius) {
                bullets.splice(j, 1); e.hp--;
                if (e.hp <= 0) {
                    score += e.isBoss ? 5 : 1;
                    enemies.splice(i, 1);
                    playSound(killSound);
                }
                break;
            }
        }
    }
    draw();
}

function gameOver() {
    isGameOver = true;
    clearInterval(timer);
    playSound(deathSound);
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('space_highScore', highScore);
    }
    document.getElementById('popup').style.display = 'block';
    document.getElementById('cur').innerText = score;
    document.getElementById('max').innerText = highScore;
}

function draw() {
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    if (bgImg.complete) ctx.drawImage(bgImg, 0, 0, cvs.width, cvs.height);

    stars.forEach(s => {
        s.opacity += s.blinkSpeed;
        if (s.opacity > 1 || s.opacity < 0.2) s.blinkSpeed *= -1;
        ctx.fillStyle = `rgba(255, 255, 255, ${s.opacity})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
    });

    comets.forEach(c => c.draw());

    ctx.fillStyle = "#00ff00";
    bullets.forEach(b => {
        ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    });

    enemies.forEach(e => {
        if (e.isBoss) {
            let img = (e.level >= 3) ? bossImg2 : bossImg1;
            if (img.complete) ctx.drawImage(img, e.x - e.radius, e.y - e.radius, e.radius * 2, e.radius * 2);
            ctx.fillStyle = "rgba(255, 0, 0, 0.3)";
            ctx.fillRect(e.x - 40, e.y - e.radius - 20, 80, 8);
            ctx.fillStyle = "#00ff00";
            ctx.fillRect(e.x - 40, e.y - e.radius - 20, (e.hp / e.maxHp) * 80, 8);
        } else {
            if (enemyImg.complete) ctx.drawImage(enemyImg, e.x - e.radius, e.y - e.radius, e.radius * 2, e.radius * 2);
        }
    });

    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    if (playerImg.complete) ctx.drawImage(playerImg, -20, -20, 40, 40);
    ctx.restore();

    ctx.fillStyle = "white";
    ctx.font = "bold 20px Arial";
    ctx.fillText("Счет: " + score, 20, 40);
    ctx.font = "14px Arial";
    ctx.fillText("Уровень босса: " + (bossLevel-1), 20, 65);
}

window.addEventListener('mousemove', (e) => {
    if (!isGameOver) player.angle = Math.atan2(e.clientY - player.y, e.clientX - player.x);
});
window.addEventListener('mousedown', (e) => {
    if (!isGameOver && e.button === 0) {
        bullets.push(new Bullet(player.x, player.y, player.angle));
        playSound(shotSound);
    } else if (isGameOver) start();
});
window.addEventListener('keydown', (e) => {
    if (isGameOver && e.code === 'Space') start();
    if (!isGameOver && e.code === 'Space') {
        bullets.push(new Bullet(player.x, player.y, player.angle));
        playSound(shotSound);
    }
});

resize();
start();
