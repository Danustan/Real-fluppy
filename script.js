const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

function resize() {
    const ratio = window.innerWidth / window.innerHeight;
    canvas.height = 512;
    canvas.width = 512 * ratio;
}
window.addEventListener('resize', resize);
resize();

// UI Elements
const uiLayer = document.getElementById('ui-layer');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const scoreDisplay = document.getElementById('score-display');
const finalScoreEl = document.getElementById('final-score');
const bestScoreEl = document.getElementById('best-score');
const restartBtn = document.getElementById('restart-btn');

// Game State
let frames = 0;
let score = 0;
let bestScore = localStorage.getItem('bestScore') || 0;
bestScoreEl.innerText = bestScore;

// Game states: 0 = Get Ready, 1 = Playing, 2 = Game Over
let gameState = 0;

// Load Images
const images = {};
const assetPaths = {
    bg: 'flappy-bird-assets/sprites/background-day.png',
    base: 'flappy-bird-assets/sprites/base.png',
    pipe: 'flappy-bird-assets/sprites/pipe-green.png',
    birdUp: 'flappy-bird-assets/sprites/yellowbird-upflap.png',
    birdMid: 'flappy-bird-assets/sprites/yellowbird-midflap.png',
    birdDown: 'flappy-bird-assets/sprites/yellowbird-downflap.png'
};

let imagesLoaded = 0;
const totalImages = Object.keys(assetPaths).length;

function checkAllImagesLoaded() {
    imagesLoaded++;
    if (imagesLoaded === totalImages) {
        loop();
    }
}

for (let key in assetPaths) {
    images[key] = new Image();
    images[key].src = assetPaths[key];
    images[key].onload = checkAllImagesLoaded;
}

// Background Object
const bg = {
    x: 0,
    y: 0,
    w: 288,
    h: 512,
    draw: function() {
        let drawX = this.x;
        while (drawX < canvas.width) {
            ctx.drawImage(images.bg, drawX, this.y, this.w, this.h);
            drawX += this.w;
        }
    }
}

// Base Object
const base = {
    x: 0,
    y: 512 - 112,
    w: 336,
    h: 112,
    dx: 2,
    draw: function() {
        let drawX = this.x;
        while (drawX < canvas.width + this.w) {
            ctx.drawImage(images.base, drawX, this.y, this.w, this.h);
            drawX += this.w;
        }
    },
    update: function() {
        if (gameState === 1 || gameState === 0) {
            this.x = (this.x - this.dx) % this.w;
            if (this.x > 0) this.x -= this.w; // Ensure negative for smooth tiling
        }
    }
}

// Bird Object
const bird = {
    animation: [],
    frame: 0,
    x: 100, // starting a little to the right for wider screens
    y: 150,
    w: 34,
    h: 24,
    speed: 0,
    gravity: 0.15, // slower falling
    jump: 3.6,    // minimized jumping height
    rotation: 0,
    
    draw: function() {
        if (!this.animation.length) {
            this.animation = [images.birdDown, images.birdMid, images.birdUp, images.birdMid];
        }
        let currentImage = this.animation[this.frame];
        
        ctx.save();
        ctx.translate(this.x + this.w/2, this.y + this.h/2);
        ctx.rotate(this.rotation);
        if (currentImage) {
            ctx.drawImage(currentImage, -this.w/2, -this.h/2, this.w, this.h);
        }
        ctx.restore();
    },
    flap: function() {
        this.speed = -this.jump;
    },
    update: function() {
        const period = gameState === 0 ? 10 : 5;
        this.frame += frames % period === 0 ? 1 : 0;
        this.frame = this.frame % this.animation.length;
        
        if (gameState === 0) {
            this.y = 150 + Math.cos(frames/10) * 5; 
            this.rotation = 0;
        } else if (gameState === 1 || gameState === 2) {
            this.speed += this.gravity;
            this.y += this.speed;
            
            if (this.y + this.h/2 >= canvas.height - base.h) {
                this.y = canvas.height - base.h - this.h/2;
                if (gameState === 1) {
                    gameState = 2; // Game Over
                    gameOver();
                }
            }
            
            if (this.y - this.h/2 <= 0) {
                this.y = this.h/2;
                this.speed = 0;
            }
            
            if (this.speed >= this.jump) {
                this.rotation = 90 * Math.PI / 180;
                this.frame = 1;
            } else {
                this.rotation = -25 * Math.PI / 180;
            }
        }
    },
    reset: function() {
        this.y = 150;
        this.speed = 0;
        this.rotation = 0;
        this.frame = 0;
    }
}

// Pipes
const pipes = {
    position: [],
    w: 52,
    h: 320,
    dx: 2,
    gap: 120, // larger gap since jump is lower
    
    draw: function() {
        for (let i = 0; i < this.position.length; i++) {
            let p = this.position[i];
            
            let topYPos = p.yPos - this.h;
            let bottomYPos = p.yPos + this.gap;
            
            ctx.save();
            ctx.translate(p.x + this.w/2, topYPos + this.h/2);
            ctx.scale(1, -1);
            ctx.drawImage(images.pipe, -this.w/2, -this.h/2, this.w, this.h);
            ctx.restore();
            
            ctx.drawImage(images.pipe, p.x, bottomYPos, this.w, this.h);
        }
    },
    
    update: function() {
        if (gameState !== 1) return;
        
        // Spawn pipes based on distance rather than frames for better spacing across widths
        // Actually, frame-based is fine because dx is constant
        if (frames % 120 === 0) {
            let yPos = Math.random() * 190 + 70; // 70 to 260
            this.position.push({
                x: canvas.width,
                yPos: yPos,
                passed: false
            });
        }
        
        for (let i = 0; i < this.position.length; i++) {
            let p = this.position[i];
            
            p.x -= this.dx;
            
            let topYPos = p.yPos - this.h;
            let bottomYPos = p.yPos + this.gap;
            
            let bLeft = bird.x + 4;
            let bRight = bird.x + bird.w - 4;
            let bTop = bird.y + 4;
            let bBottom = bird.y + bird.h - 4;
            
            let pLeft = p.x;
            let pRight = p.x + this.w;
            
            let ptpBottom = topYPos + this.h;
            let ptmTop = bottomYPos;
            
            if (bRight > pLeft && bLeft < pRight && bTop < ptpBottom) {
                gameState = 2; // Game Over
                gameOver();
            }
            if (bRight > pLeft && bLeft < pRight && bBottom > ptmTop) {
                gameState = 2; // Game Over
                gameOver();
            }
            
            if (p.x + this.w < bird.x && !p.passed) {
                score += 1;
                scoreDisplay.innerText = score;
                bestScore = Math.max(score, bestScore);
                localStorage.setItem('bestScore', bestScore);
                p.passed = true;
            }
            
            if (p.x + this.w <= 0) {
                this.position.shift();
                i--;
            }
        }
    },
    reset: function() {
        this.position = [];
    }
}

// Draw Everything
function draw() {
    ctx.fillStyle = "#4ec0ca";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    bg.draw();
    pipes.draw();
    base.draw();
    bird.draw();
}

// Update Everything
function update() {
    bird.update();
    base.update();
    pipes.update();
}

// The Game Loop
function loop() {
    update();
    draw();
    frames++;
    requestAnimationFrame(loop);
}

// Interaction
function handleAction() {
    if (gameState === 0) {
        gameState = 1;
        startScreen.classList.add('hidden');
        scoreDisplay.classList.remove('hidden');
        scoreDisplay.innerText = score;
        bird.flap();
    } else if (gameState === 1) {
        bird.flap();
    }
}

function gameOver() {
    scoreDisplay.classList.add('hidden');
    gameOverScreen.classList.remove('hidden');
    finalScoreEl.innerText = score;
    bestScoreEl.innerText = bestScore;
}

function resetGame() {
    bird.reset();
    pipes.reset();
    score = 0;
    scoreDisplay.innerText = score;
    scoreDisplay.classList.remove('hidden');
    frames = 0;
    gameState = 0;
    
    startScreen.classList.remove('hidden');
    gameOverScreen.classList.add('hidden');
}

// Event Listeners
canvas.addEventListener('mousedown', handleAction);
window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        if (gameState !== 2) {
            handleAction();
        }
    }
});
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (e.touches.length > 0 && gameState !== 2) {
        handleAction();
    }
}, { passive: false });

startScreen.addEventListener('mousedown', handleAction);
startScreen.addEventListener('touchstart', (e) => {
    e.preventDefault();
    handleAction();
}, { passive: false });

restartBtn.addEventListener('click', resetGame);
restartBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    resetGame();
}, { passive: false });
