// Main Pool Game Engine supporting 8-Ball, 9-Ball, and Pool Club
import { TABLE, BALL, POCKETS, PHYSICS } from './constants.js';
import { Vec2 } from './math.js';
import { Ball } from './ball.js';
import { PhysicsEngine } from './physics.js';
import { AimingSystem } from './aiming.js';
import { RulesEngine } from './rules.js';
import { PoolAI } from './ai.js';
import { UIController } from './ui.js';
import { CUES, getCueById, drawCueStick } from './cues.js';
import { sounds } from './sound.js';

export const GAME_STATE = {
    AIMING: 'aiming',
    SHOOTING_ANIM: 'shooting_anim',
    PHYSICS: 'physics',
    BALL_IN_HAND: 'ball_in_hand',
    AI_THINKING: 'ai_thinking',
    GAME_OVER: 'game_over'
};

export class Game {
    constructor() {
        this.canvas = document.getElementById('pool-canvas');
        this.ctx = this.canvas.getContext('2d');

        this.physics = new PhysicsEngine();
        this.aiming = new AimingSystem();
        this.rules = new RulesEngine('8ball');
        this.ai = new PoolAI('pro');

        this.balls = [];
        this.cueBall = null;

        // Player & Cue setup
        this.equippedCue = CUES[0];
        this.mode = 'vs_player'; // 'vs_player', 'vs_ai', 'pool_club'

        // Shot aiming state
        this.aimAngle = 0; // Radians
        this.state = GAME_STATE.AIMING;
        this.cuePullDistance = 0;
        this.isAimDragging = false;
        this.isCueBallDragging = false;
        this.highlightMyBalls = true;

        // Turn timer for standard 8/9 ball
        this.turnDuration = 30; // base 30s
        this.turnTimer = this.turnDuration;

        // AI execution helper
        this.aiTargetAngle = 0;
        this.aiTargetPower = 0;
        this.aiTargetSpin = { top: 0, side: 0 };
        this.aiState = 'idle';

        this.initCanvasResolution();
        this.initBalls();
        this.ui = new UIController(this);
        this.bindCanvasInputs();

        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.gameLoop(t));
    }

    initCanvasResolution() {
        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = TABLE.WIDTH * dpr;
        this.canvas.height = TABLE.HEIGHT * dpr;
        this.ctx.scale(dpr, dpr);
    }

    // Convert mouse/touch canvas event to virtual table coordinates
    getVirtualCoords(event) {
        const rect = this.canvas.getBoundingClientRect();
        const clientX = event.clientX || (event.touches && event.touches[0] ? event.touches[0].clientX : 0);
        const clientY = event.clientY || (event.touches && event.touches[0] ? event.touches[0].clientY : 0);
        const scaleX = TABLE.WIDTH / rect.width;
        const scaleY = TABLE.HEIGHT / rect.height;

        return new Vec2(
            (clientX - rect.left) * scaleX,
            (clientY - rect.top) * scaleY
        );
    }

    // Initialize balls according to active game mode
    initBalls() {
        this.balls = [];

        // 1. Cue Ball
        this.cueBall = new Ball(0, TABLE.KITCHEN_X, TABLE.CENTER_Y);
        this.balls.push(this.cueBall);

        const spacing = BALL.RADIUS * 2 + 0.5;
        const apexX = TABLE.RACK_APEX_X;
        const apexY = TABLE.CENTER_Y;
        const cos30 = Math.cos(Math.PI / 6);

        if (this.rules.gameType === '9ball') {
            // ==========================================
            // 9-BALL DIAMOND RACK (Regulation WPA)
            // Row 0 (Apex): 1-Ball
            // Row 1: 2, 3
            // Row 2: 4, 9 (Center!), 5
            // Row 3: 6, 7
            // Row 4: 8
            // ==========================================
            const diamondRows = [
                [1],
                [2, 3],
                [4, 9, 5],
                [6, 7],
                [8]
            ];

            for (let r = 0; r < diamondRows.length; r++) {
                const rowBalls = diamondRows[r];
                const rowX = apexX + r * (spacing * cos30);
                const startY = apexY - (rowBalls.length - 1) * spacing * 0.5;

                for (let c = 0; c < rowBalls.length; c++) {
                    const rowY = startY + c * spacing;
                    const jx = (Math.random() - 0.5) * 0.3;
                    const jy = (Math.random() - 0.5) * 0.3;
                    const ball = new Ball(rowBalls[c], rowX + jx, rowY + jy);
                    this.balls.push(ball);
                }
            }

        } else {
            // ==========================================
            // 8-BALL / POOL CLUB 15-BALL TRIANGLE RACK
            // 8-ball in center (row 3, ball 2).
            // Bottom corners: 6 solid, 15 stripe.
            // ==========================================
            const order = [
                1,            // Row 1 (Apex)
                9, 2,         // Row 2
                3, 8, 10,     // Row 3 (8-Ball in center)
                11, 4, 12, 5, // Row 4
                6, 13, 7, 14, 15 // Row 5
            ];

            let idx = 0;
            for (let row = 0; row < 5; row++) {
                const rowX = apexX + row * (spacing * cos30);
                const startY = apexY - (row * spacing * 0.5);

                for (let col = 0; col <= row; col++) {
                    const rowY = startY + col * spacing;
                    const ballNum = order[idx++];
                    const jx = (Math.random() - 0.5) * 0.4;
                    const jy = (Math.random() - 0.5) * 0.4;

                    const ball = new Ball(ballNum, rowX + jx, rowY + jy);
                    this.balls.push(ball);
                }
            }
        }
    }

    // Re-rack all 15 object balls for Pool Club mode when rack is cleared
    reRackPoolClub() {
        const cueBallOutOfBounds = this.cueBall.pos.x < TABLE.FELT_LEFT || this.cueBall.pos.x > TABLE.FELT_RIGHT ||
                                   this.cueBall.pos.y < TABLE.FELT_TOP || this.cueBall.pos.y > TABLE.FELT_BOTTOM;
        if (this.cueBall.potted || this.cueBall.sinking || cueBallOutOfBounds) {
            this.cueBall.reset(TABLE.KITCHEN_X, TABLE.CENTER_Y);
        }

        const order = [
            1,
            9, 2,
            3, 8, 10,
            11, 4, 12, 5,
            6, 13, 7, 14, 15
        ];
        const spacing = BALL.RADIUS * 2 + 0.5;
        const apexX = TABLE.RACK_APEX_X;
        const apexY = TABLE.CENTER_Y;
        const cos30 = Math.cos(Math.PI / 6);

        this.balls = [this.cueBall];
        let idx = 0;
        for (let row = 0; row < 5; row++) {
            const rowX = apexX + row * (spacing * cos30);
            const startY = apexY - (row * spacing * 0.5);
            for (let col = 0; col <= row; col++) {
                const rowY = startY + col * spacing;
                const ballNum = order[idx++];
                const jx = (Math.random() - 0.5) * 0.4;
                const jy = (Math.random() - 0.5) * 0.4;
                const ball = new Ball(ballNum, rowX + jx, rowY + jy);
                this.balls.push(ball);
            }
        }

        sounds.playRack();
        this.ui.showBanner('🔥 RACK CLEARED! +1500 PTS & +30s BONUS! Auto-Reracked!');
    }

    // Respot 9-Ball on foot spot when pocketed on foul
    respot9Ball() {
        let nineBall = this.balls.find(b => b.number === 9);
        if (!nineBall) {
            nineBall = new Ball(9, TABLE.RACK_APEX_X, TABLE.CENTER_Y);
            this.balls.push(nineBall);
        } else {
            nineBall.reset(TABLE.RACK_APEX_X, TABLE.CENTER_Y);
        }

        // Avoid overlap on foot spot
        for (const b of this.balls) {
            if (b === nineBall || b.potted || b.sinking) continue;
            if (nineBall.pos.distance(b.pos) < BALL.RADIUS * 2) {
                nineBall.pos.x += BALL.RADIUS * 2.2;
            }
        }
    }

    restart() {
        this.rules.reset();
        this.initBalls();
        this.aimAngle = 0;
        this.state = GAME_STATE.AIMING;
        this.turnTimer = this.turnDuration + this.equippedCue.stats.time;
        if (this.ui) {
            this.ui.resetSpin();
            this.ui.renderDropSequence(this.rules.pottedHistory);
            this.ui.updateModeUI(this.rules.gameType);
        }

        if (this.rules.gameType === 'pool_club') {
            this.ui.showBanner('Pool Club Arcade! 90s on the clock. Pot balls for combos & time!');
        } else if (this.rules.gameType === '9ball') {
            this.ui.showBanner('9-Ball Pool! Hit lowest ball first. Pocket 9 to win!');
        } else {
            this.ui.showBanner('8-Ball Pool! Player 1 breaks.');
        }
    }

    setGameMode(modeKey, difficulty = 'pro') {
        if (modeKey === 'pool_club') {
            this.rules.setGameType('pool_club');
            this.mode = 'pool_club';
        } else if (modeKey === '9ball_ai') {
            this.rules.setGameType('9ball');
            this.mode = 'vs_ai';
            this.ai.setDifficulty(difficulty);
        } else if (modeKey === '9ball_player') {
            this.rules.setGameType('9ball');
            this.mode = 'vs_player';
        } else if (modeKey === 'vs_ai' || modeKey === '8ball_ai') {
            this.rules.setGameType('8ball');
            this.mode = 'vs_ai';
            this.ai.setDifficulty(difficulty);
        } else {
            // 'vs_player' / '8ball_player'
            this.rules.setGameType('8ball');
            this.mode = 'vs_player';
        }

        this.restart();
    }

    equipCue(cueId) {
        this.equippedCue = getCueById(cueId);
        const activeP = this.rules.getActivePlayer();
        if (activeP) activeP.cueId = cueId;
        if (this.ui) {
            this.ui.renderCueArsenal();
            if (this.ui.cueListContainer) this.ui.renderCueShop();
        }
    }

    adjustAim(delta) {
        if (this.state === GAME_STATE.AIMING) {
            this.aimAngle += delta;
            if (this.ui) this.ui.updateAimAngleDisplay(this.aimAngle);
        }
    }

    bindCanvasInputs() {
        const handleDown = (coords) => {
            if (this.state === GAME_STATE.BALL_IN_HAND) {
                if (this.mode === 'vs_ai' && this.rules.currentPlayer === 2) return;
                this.isCueBallDragging = true;
                this.cueBall.inHand = true;
                this.handleCueBallDrag(coords);
            } else if (this.state === GAME_STATE.AIMING) {
                if (this.mode === 'vs_ai' && this.rules.currentPlayer === 2) return;
                this.isAimDragging = true;
                this.updateAimTowards(coords);
            }
        };

        const handleMove = (coords) => {
            if (this.isCueBallDragging && this.state === GAME_STATE.BALL_IN_HAND) {
                this.handleCueBallDrag(coords);
            } else if (this.isAimDragging && this.state === GAME_STATE.AIMING) {
                this.updateAimTowards(coords);
            }
        };

        const handleUp = () => {
            if (this.isCueBallDragging) {
                this.isCueBallDragging = false;
                this.cueBall.inHand = false;
                if (this.isValidCueBallPlacement(this.cueBall.pos)) {
                    this.state = GAME_STATE.AIMING;
                    this.rules.ballInHand = false;
                    this.ui.showBanner('Cue ball placed. Aim and shoot!');
                }
            }
            this.isAimDragging = false;
        };

        this.canvas.addEventListener('mousedown', (e) => {
            handleDown(this.getVirtualCoords(e));
        });

        window.addEventListener('mousemove', (e) => {
            handleMove(this.getVirtualCoords(e));
        });

        window.addEventListener('mouseup', () => {
            handleUp();
        });

        this.canvas.addEventListener('touchstart', (e) => {
            handleDown(this.getVirtualCoords(e));
            e.preventDefault();
        }, { passive: false });

        window.addEventListener('touchmove', (e) => {
            handleMove(this.getVirtualCoords(e));
        });

        window.addEventListener('touchend', () => {
            handleUp();
        });

        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.015 : -0.015;
            this.adjustAim(delta);
        });

        window.addEventListener('keydown', (e) => {
            if (e.code === 'Space') {
                if (this.state === GAME_STATE.AIMING) {
                    const shotPower = this.ui.power > 0.05 ? this.ui.power : 0.65;
                    this.executeShot(shotPower, this.ui.spin);
                }
            } else if (e.code === 'ArrowLeft') {
                this.adjustAim(-0.015);
            } else if (e.code === 'ArrowRight') {
                this.adjustAim(0.015);
            }
        });
    }

    updateAimTowards(coords) {
        if (!this.cueBall || this.cueBall.potted) return;
        const dx = coords.x - this.cueBall.pos.x;
        const dy = coords.y - this.cueBall.pos.y;
        this.aimAngle = Math.atan2(dy, dx);
        if (this.ui) this.ui.updateAimAngleDisplay(this.aimAngle);
    }

    handleCueBallDrag(coords) {
        let minX = TABLE.FELT_LEFT + BALL.RADIUS;
        let maxX = TABLE.FELT_RIGHT - BALL.RADIUS;
        const minY = TABLE.FELT_TOP + BALL.RADIUS;
        const maxY = TABLE.FELT_BOTTOM - BALL.RADIUS;

        if (this.rules.inHandKitchenOnly) {
            maxX = TABLE.KITCHEN_X;
        }

        const clampedX = Math.max(minX, Math.min(maxX, coords.x));
        const clampedY = Math.max(minY, Math.min(maxY, coords.y));

        this.cueBall.pos.set(clampedX, clampedY);
    }

    isValidCueBallPlacement(pos) {
        for (const b of this.balls) {
            if (b.isCueBall || b.potted || b.sinking) continue;
            if (pos.distance(b.pos) < BALL.RADIUS * 2.05) {
                return false;
            }
        }
        return true;
    }

    executeShot(powerRatio, spin) {
        if (this.state !== GAME_STATE.AIMING) return;

        if (this.cueBall.potted) {
            this.cueBall.reset(TABLE.KITCHEN_X, TABLE.CENTER_Y);
        }

        const forceStat = (this.equippedCue && this.equippedCue.stats) ? this.equippedCue.stats.force : 60;
        const forceMultiplier = 0.85 + (forceStat / 100) * 0.25;
        const impulseSpeed = powerRatio * PHYSICS.MAX_SHOT_POWER * forceMultiplier;

        const dir = new Vec2(Math.cos(this.aimAngle), Math.sin(this.aimAngle));

        this.state = GAME_STATE.SHOOTING_ANIM;
        this.shotAnimStartTime = performance.now();
        this.shotPowerRatio = powerRatio;
        this.shotImpulseSpeed = impulseSpeed;
        this.shotDir = dir;
        this.shotSpin = { ...(spin || { top: 0, side: 0 }) };
        this.cuePullDistance = powerRatio * 110;

        if (this.ui) {
            this.ui.resetSpin();
            if (this.ui.powerTrack) {
                this.ui.powerTrack.classList.add('dragging');
            }
        }

        sounds.playCueShot(powerRatio);
        this.rules.onShotStarted();
    }

    gameLoop(timestamp) {
        const dt = Math.min(0.033, (timestamp - this.lastTime) / 1000);
        this.lastTime = timestamp;

        this.update(dt);
        this.render();

        requestAnimationFrame((t) => this.gameLoop(t));
    }

    update(dt) {
        // --- 0. SHOOTING ANIMATION (Natural Smooth Cue Strike) ---
        if (this.state === GAME_STATE.SHOOTING_ANIM) {
            const elapsed = performance.now() - this.shotAnimStartTime;
            const animDuration = 120; // Silky smooth 120ms cue strike stroke
            const progress = Math.min(1.0, elapsed / animDuration);
            // Natural quadratic forward acceleration into the cue ball
            const strokeRemaining = 1.0 - (progress * progress);

            this.cuePullDistance = this.shotPowerRatio * 110 * strokeRemaining;
            if (this.ui) {
                this.ui.power = this.shotPowerRatio * strokeRemaining;
                this.ui.updatePowerUI();
            }

            if (progress >= 1.0) {
                this.cuePullDistance = 0;
                if (this.ui) {
                    this.ui.resetPower();
                }

                this.cueBall.vel = this.shotDir.scale(this.shotImpulseSpeed);
                this.cueBall.approachDir = this.shotDir.clone();

                const spinStat = this.equippedCue.stats.spin / 100;
                this.cueBall.spin.top = (this.shotSpin.top || 0) * spinStat;
                this.cueBall.spin.side = (this.shotSpin.side || 0) * spinStat;

                this.state = GAME_STATE.PHYSICS;
            }
            return;
        }

        // --- 1. GAME OVER STATE ---
        if (this.rules.gameOver) {
            if (this.state !== GAME_STATE.GAME_OVER) {
                this.state = GAME_STATE.GAME_OVER;
                this.ui.showGameOver(this.rules.winner, this.rules.winReason);
            }
            return;
        }

        // --- 2. POOL CLUB TIMED CLOCK LOOP ---
        if (this.rules.gameType === 'pool_club') {
            this.rules.poolClubTime -= dt;
            if (this.rules.poolClubTime <= 0) {
                this.rules.poolClubTime = 0;
                this.rules.gameOver = true;
                this.state = GAME_STATE.GAME_OVER;
                sounds.playWin();
                this.ui.showGameOver(null, `Time's Up! Final Score: ${this.rules.score} PTS (Max Combo: x${this.rules.maxCombo})`);
                return;
            }
        }

        // --- 3. PHYSICS RUNNING STATE ---
        if (this.state === GAME_STATE.PHYSICS) {
            const events = this.physics.step(this.balls, dt);

            for (const ev of events) {
                if (ev.type === 'ball_hit') {
                    this.rules.onBallHit(ev.ballA, ev.ballB);
                } else if (ev.type === 'cushion_hit') {
                    this.rules.onCushionHit(ev.ball);
                } else if (ev.type === 'pocket') {
                    this.rules.onBallPotted(ev.ball);
                }
            }

            if (this.physics.allBallsStopped(this.balls)) {
                this.onTurnFinished();
            }
        }

        // --- 4. AIMING & BALL IN HAND ---
        if (this.state === GAME_STATE.AIMING || this.state === GAME_STATE.BALL_IN_HAND) {
            if (this.mode === 'vs_ai' && this.rules.currentPlayer === 2) {
                if (this.state !== GAME_STATE.AI_THINKING) {
                    this.state = GAME_STATE.AI_THINKING;
                    this.triggerAITurn();
                }
            } else if (this.state === GAME_STATE.AIMING && this.rules.gameType !== 'pool_club') {
                // Human Turn Timer for standard matches
                const maxTurnTime = this.turnDuration + this.equippedCue.stats.time;
                this.turnTimer -= dt;
                if (this.turnTimer <= 0) {
                    this.rules.foulReason = 'Shot clock expired!';
                    this.rules.ballInHand = true;
                    this.rules.currentPlayer = this.rules.currentPlayer === 1 ? 2 : 1;
                    sounds.playFoul();
                    this.ui.showBanner('Time Out Foul! Opponent gets Ball-in-Hand.');
                    this.turnTimer = maxTurnTime;
                    this.setupNextTurn();
                }
            }
        }

        // --- 5. UPDATE HUD ---
        const maxTime = this.turnDuration + this.equippedCue.stats.time;
        const timeRatio = this.rules.gameType === 'pool_club' 
            ? Math.min(1.0, this.rules.poolClubTime / 90.0) 
            : Math.max(0, this.turnTimer / maxTime);
        this.ui.updateHUD(this.rules, this.balls, timeRatio);
    }

    onTurnFinished() {
        this.rules.evaluateTurn(this.balls);

        if (this.rules.gameOver) {
            this.state = GAME_STATE.GAME_OVER;
            this.ui.showGameOver(this.rules.winner, this.rules.winReason);
            return;
        }

        // 9-Ball Respot on foul
        if (this.rules.respot9Ball) {
            this.respot9Ball();
            this.rules.respot9Ball = false;
        }

        // Pool Club auto re-rack when rack cleared
        if (this.rules.needsReRack) {
            this.reRackPoolClub();
            this.rules.needsReRack = false;
        }

        // Guarantee cue ball is respotted if potted or out-of-bounds
        const cueBallOutOfBounds = this.cueBall.pos.x < TABLE.FELT_LEFT || this.cueBall.pos.x > TABLE.FELT_RIGHT ||
                                   this.cueBall.pos.y < TABLE.FELT_TOP || this.cueBall.pos.y > TABLE.FELT_BOTTOM;
        if (this.cueBall.potted || this.cueBall.sinking || cueBallOutOfBounds || this.rules.ballsPottedThisTurn.includes(0)) {
            this.cueBall.reset(TABLE.KITCHEN_X, TABLE.CENTER_Y);
            this.cueBall.inHand = true;
            this.rules.ballInHand = true;
        }

        this.setupNextTurn();
    }

    setupNextTurn() {
        const activeP = this.rules.getActivePlayer();
        this.turnTimer = this.turnDuration + this.equippedCue.stats.time;

        if (this.ui) {
            this.ui.resetSpin();
            this.ui.resetPower();
        }

        if (this.rules.ballInHand) {
            if (this.mode === 'vs_ai' && this.rules.currentPlayer === 2) {
                this.state = GAME_STATE.AI_THINKING;
                this.cueBall.inHand = false;
                const foulText = this.rules.foulReason ? `${this.rules.foulReason} ` : '';
                this.ui.showBanner(`${foulText}AI has Ball-in-Hand! Placing cue ball...`);
                setTimeout(() => {
                    if (this.state === GAME_STATE.AI_THINKING) {
                        this.triggerAITurn();
                    }
                }, 700);
            } else {
                this.state = GAME_STATE.BALL_IN_HAND;
                this.cueBall.inHand = true;
                const foulText = this.rules.foulReason ? `${this.rules.foulReason} ` : '';
                this.ui.showBanner(`${foulText}${activeP.name} has Ball-in-Hand! Drag cue ball to place.`);
            }
        } else {
            this.state = GAME_STATE.AIMING;
            if (this.rules.gameType === '9ball') {
                const lowest = this.rules.getLowestBall(this.balls);
                const lowestText = lowest ? ` Target: #${lowest.number} Ball.` : '';
                this.ui.showBanner(`${activeP.name}'s Turn.${lowestText}`);
            } else if (this.rules.gameType === 'pool_club') {
                this.ui.showBanner(`Combo x${this.rules.combo}! Keep shooting!`);
            } else {
                this.ui.showBanner(`${activeP.name}'s Turn`);
            }
        }
    }

    triggerAITurn() {
        if (this.rules.ballInHand || this.cueBall.inHand) {
            const placement = this.ai.findBallInHandPosition(this.balls, this.rules);
            this.cueBall.reset(placement.x, placement.y);
            this.rules.ballInHand = false;
            this.cueBall.inHand = false;
        }

        const shotPlan = this.ai.planShot(this.cueBall, this.balls, this.rules, this.equippedCue);
        this.aiTargetAngle = shotPlan.aimAngle;
        this.aiTargetPower = shotPlan.power;
        this.aiTargetSpin = shotPlan.spin;

        const startAngle = this.aimAngle;
        const angleDiff = this.aiTargetAngle - startAngle;
        const aimDuration = 900;
        const startTime = performance.now();

        const animateAIAim = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(1.0, elapsed / aimDuration);
            this.aimAngle = startAngle + angleDiff * progress;

            if (progress < 1.0) {
                requestAnimationFrame(animateAIAim);
            } else {
                this.animateAIPower();
            }
        };

        requestAnimationFrame(animateAIAim);
    }

    animateAIPower() {
        const powerDuration = 600;
        const startTime = performance.now();

        const animatePower = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(1.0, elapsed / powerDuration);
            this.ui.power = this.aiTargetPower * progress;
            this.ui.updatePowerUI();

            if (progress < 1.0) {
                requestAnimationFrame(animatePower);
            } else {
                setTimeout(() => {
                    this.state = GAME_STATE.AIMING;
                    this.executeShot(this.aiTargetPower, this.aiTargetSpin);
                    this.ui.power = 0;
                    this.ui.updatePowerUI();
                }, 150);
            }
        };

        requestAnimationFrame(animatePower);
    }

    render() {
        this.ctx.clearRect(0, 0, TABLE.WIDTH, TABLE.HEIGHT);

        // Safeguard: Ensure cue ball is always on-table
        if (this.state !== GAME_STATE.PHYSICS && this.state !== GAME_STATE.SHOOTING_ANIM) {
            const cueOutOfBounds = !this.cueBall ||
                this.cueBall.pos.x < TABLE.FELT_LEFT - 5 || this.cueBall.pos.x > TABLE.FELT_RIGHT + 5 ||
                this.cueBall.pos.y < TABLE.FELT_TOP - 5 || this.cueBall.pos.y > TABLE.FELT_BOTTOM + 5;
            if (this.cueBall && (this.cueBall.potted || this.cueBall.sinking || cueOutOfBounds)) {
                this.cueBall.reset(TABLE.KITCHEN_X, TABLE.CENTER_Y);
                if (this.state === GAME_STATE.BALL_IN_HAND) {
                    this.cueBall.inHand = true;
                }
            }
        }

        // 1. Render Table Frame, Felt, Diamond Sights, Drop Pockets & Right Return Tray
        this.renderTable(this.ctx);

        // 2. Render Aiming Guideline and Ghost Ball
        if (this.state === GAME_STATE.AIMING || this.state === GAME_STATE.AI_THINKING) {
            const aimData = this.aiming.calculateAim(this.cueBall, this.aimAngle, this.balls, this.equippedCue, this.ui.spin);
            this.aiming.render(this.ctx, aimData, this.equippedCue);
        }

        // 3. Render Balls with dynamic 3D rolling texture & mode-specific highlighting
        const activeP = this.rules.getActivePlayer();
        const activeGroup = activeP ? activeP.group : null;
        const isTableOpen = this.rules.tableOpen;
        const lowest9Ball = this.rules.gameType === '9ball' ? this.rules.getLowestBall(this.balls) : null;
        const remainingGroupBalls = this.rules.getRemainingBallsForPlayer(activeP, this.balls);
        const onEightBall = !isTableOpen && activeGroup && remainingGroupBalls.length === 0;

        for (const ball of this.balls) {
            let isMyBall = false;

            if (this.highlightMyBalls) {
                if (ball.isCueBall) {
                    isMyBall = false;
                } else if (this.rules.gameType === '9ball') {
                    // In 9-Ball, highlight the lowest ball on the table (mandatory target) and the 9-Ball
                    isMyBall = (lowest9Ball && ball.number === lowest9Ball.number) || ball.number === 9;
                } else if (this.rules.gameType === 'pool_club') {
                    // In Pool Club, all object balls are valid
                    isMyBall = !ball.isCueBall;
                } else {
                    // Standard 8-Ball
                    if (onEightBall) {
                        isMyBall = ball.is8Ball;
                    } else if (isTableOpen) {
                        isMyBall = !ball.is8Ball;
                    } else if (activeGroup === 'solids') {
                        isMyBall = ball.isSolid;
                    } else if (activeGroup === 'stripes') {
                        isMyBall = ball.isStripe;
                    }
                }
            }

            ball.render(this.ctx, {
                highlight: this.highlightMyBalls && isMyBall,
                dimmed: this.highlightMyBalls && !isMyBall && !ball.isCueBall && (this.rules.gameType === '9ball' ? (lowest9Ball && ball.number !== lowest9Ball.number) : !isTableOpen)
            });
        }

        // 4. Render Cue Stick
        if (this.state === GAME_STATE.AIMING || this.state === GAME_STATE.AI_THINKING || this.state === GAME_STATE.SHOOTING_ANIM) {
            if (this.cueBall && !this.cueBall.potted && !this.cueBall.sinking) {
                const pullDist = (this.state === GAME_STATE.SHOOTING_ANIM)
                    ? this.cuePullDistance
                    : (this.ui.power || 0) * 110;
                drawCueStick(this.ctx, this.equippedCue, this.cueBall.pos, this.aimAngle, pullDist);
            }
        }
    }

    // Render realistic pool table matching Poki Pool Club screenshot:
    // Warm chestnut/caramel wood rails, golden diamond inlays, vibrant tournament green felt,
    // and smooth dark drop pockets
    renderTable(ctx) {
        ctx.save();

        // --- 1. Outer Wooden Rails (Warm Chestnut / Caramel Wood) ---
        const woodGrad = ctx.createLinearGradient(0, 0, TABLE.WIDTH, TABLE.HEIGHT);
        woodGrad.addColorStop(0, '#753e20');
        woodGrad.addColorStop(0.2, '#9a552e');
        woodGrad.addColorStop(0.5, '#8c4c28');
        woodGrad.addColorStop(0.8, '#9a552e');
        woodGrad.addColorStop(1, '#6b361a');
        ctx.fillStyle = woodGrad;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(0, 0, TABLE.WIDTH, TABLE.HEIGHT, 20);
        } else {
            ctx.rect(0, 0, TABLE.WIDTH, TABLE.HEIGHT);
        }
        ctx.fill();

        // Outer rail dark wood edge
        ctx.strokeStyle = '#4e2511';
        ctx.lineWidth = 3.0;
        ctx.stroke();

        // Inner lighter caramel wood accent border
        ctx.strokeStyle = '#a45f36';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(TABLE.FRAME_BORDER * 0.45, TABLE.FRAME_BORDER * 0.45, 
                          TABLE.WIDTH - TABLE.FRAME_BORDER * 0.9, TABLE.HEIGHT - TABLE.FRAME_BORDER * 0.9, 14);
        }
        ctx.stroke();

        // --- 2. Golden Diamond Sights (◇ on all rails: exactly 3 markers per side segment) ---
        const halfWidth = TABLE.PLAY_WIDTH * 0.5;
        const centerX = TABLE.FELT_LEFT + halfWidth;

        // Long top and bottom rails: 3 sights on left half, 3 sights on right half
        for (let i = 1; i <= 3; i++) {
            const xLeft = TABLE.FELT_LEFT + (halfWidth * i) / 4;
            this.drawGoldenDiamondSight(ctx, xLeft, TABLE.FRAME_BORDER * 0.48);
            this.drawGoldenDiamondSight(ctx, xLeft, TABLE.HEIGHT - TABLE.FRAME_BORDER * 0.48);

            const xRight = centerX + (halfWidth * i) / 4;
            this.drawGoldenDiamondSight(ctx, xRight, TABLE.FRAME_BORDER * 0.48);
            this.drawGoldenDiamondSight(ctx, xRight, TABLE.HEIGHT - TABLE.FRAME_BORDER * 0.48);
        }

        // Short left and right rails (exactly 3 sights each side)
        for (let i = 1; i <= 3; i++) {
            const y = TABLE.FELT_TOP + (TABLE.PLAY_HEIGHT * i) / 4;
            this.drawGoldenDiamondSight(ctx, TABLE.FRAME_BORDER * 0.48, y);
            this.drawGoldenDiamondSight(ctx, TABLE.WIDTH - TABLE.FRAME_BORDER * 0.48, y);
        }

        // --- 3. Vibrant Light Tournament Green Felt Surface ---
        const feltGrad = ctx.createRadialGradient(
            TABLE.FELT_LEFT + TABLE.PLAY_WIDTH * 0.5,
            TABLE.FELT_TOP + TABLE.PLAY_HEIGHT * 0.5,
            60,
            TABLE.FELT_LEFT + TABLE.PLAY_WIDTH * 0.5,
            TABLE.FELT_TOP + TABLE.PLAY_HEIGHT * 0.5,
            TABLE.PLAY_WIDTH * 0.65
        );
        feltGrad.addColorStop(0, '#42bf7a');   // Luminous light emerald center (matches screenshot!)
        feltGrad.addColorStop(0.65, '#35a566'); // Smooth vibrant green
        feltGrad.addColorStop(1, '#289154');   // Deep cushion shade

        ctx.fillStyle = feltGrad;
        ctx.fillRect(TABLE.FELT_LEFT, TABLE.FELT_TOP, TABLE.PLAY_WIDTH, TABLE.PLAY_HEIGHT);

        // --- 4. Baulk / Kitchen Line & Spots ---
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(TABLE.KITCHEN_X, TABLE.FELT_TOP);
        ctx.lineTo(TABLE.KITCHEN_X, TABLE.FELT_BOTTOM);
        ctx.stroke();
        ctx.setLineDash([]);

        // Head string spot
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.arc(TABLE.KITCHEN_X, TABLE.CENTER_Y, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Foot / Rack spot
        ctx.beginPath();
        ctx.arc(TABLE.RACK_APEX_X, TABLE.CENTER_Y, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // --- 5. Cushions & Bevel Facets (Emerald Green 3D Bumpers) ---
        ctx.fillStyle = '#1e7040';
        ctx.strokeStyle = '#155630';
        ctx.lineWidth = 2.0;

        for (const c of this.physics.cushions) {
            ctx.beginPath();
            ctx.moveTo(c.p1.x, c.p1.y);
            ctx.lineTo(c.p2.x, c.p2.y);
            ctx.stroke();
        }

        // Top cushion bevel gradient
        const bevelTop = ctx.createLinearGradient(0, TABLE.FELT_TOP, 0, TABLE.FELT_TOP + 10);
        bevelTop.addColorStop(0, 'rgba(15, 60, 32, 0.55)');
        bevelTop.addColorStop(0.3, 'rgba(66, 191, 122, 0.3)');
        bevelTop.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bevelTop;
        ctx.fillRect(TABLE.FELT_LEFT, TABLE.FELT_TOP, TABLE.PLAY_WIDTH, 10);

        // Bottom cushion bevel gradient
        const bevelBottom = ctx.createLinearGradient(0, TABLE.FELT_BOTTOM, 0, TABLE.FELT_BOTTOM - 10);
        bevelBottom.addColorStop(0, 'rgba(15, 60, 32, 0.55)');
        bevelBottom.addColorStop(0.3, 'rgba(66, 191, 122, 0.3)');
        bevelBottom.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bevelBottom;
        ctx.fillRect(TABLE.FELT_LEFT, TABLE.FELT_BOTTOM - 10, TABLE.PLAY_WIDTH, 10);

        // --- 6. Sleek Dark Drop Pocket Cups (Circular Flush Drop Pockets) ---
        for (const p of POCKETS) {
            // Dark leather pocket rim
            const rimGrad = ctx.createRadialGradient(p.x, p.y, p.radius * 0.75, p.x, p.y, p.radius + 3);
            rimGrad.addColorStop(0, '#222222');
            rimGrad.addColorStop(0.7, '#151515');
            rimGrad.addColorStop(1, '#080808');

            ctx.fillStyle = rimGrad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius + 2.5, 0, Math.PI * 2);
            ctx.fill();

            // Pitch black interior drop cup
            const holeGrad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius);
            holeGrad.addColorStop(0, '#040404');
            holeGrad.addColorStop(0.85, '#0e0e0e');
            holeGrad.addColorStop(1, '#1a1a1a');

            ctx.fillStyle = holeGrad;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    // Draw ornate golden diamond sights (rhombus markers) with beveled brass gradient and dark core inlay
    drawGoldenDiamondSight(ctx, x, y) {
        ctx.save();
        ctx.translate(x, y);

        // Soft drop shadow under the rhombus marker
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1;

        // Outer Metallic Gold Rhombus
        const size = 5.8;
        const goldGrad = ctx.createLinearGradient(-size, -size, size, size);
        goldGrad.addColorStop(0, '#fff4b8'); // Specular gold highlight
        goldGrad.addColorStop(0.35, '#f5c842'); // Polished brass
        goldGrad.addColorStop(0.75, '#d49b28'); // Warm golden amber
        goldGrad.addColorStop(1, '#8f5c0a');   // Antique bronze shadow

        ctx.fillStyle = goldGrad;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size, 0);
        ctx.lineTo(0, size);
        ctx.lineTo(-size, 0);
        ctx.closePath();
        ctx.fill();

        // Crisp specular highlight bevel edge
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = '#fff9cf';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Inner Dark Ebony / Rosewood Inlay Rhombus
        const innerSize = 2.8;
        ctx.fillStyle = '#1c0b04';
        ctx.beginPath();
        ctx.moveTo(0, -innerSize);
        ctx.lineTo(innerSize, 0);
        ctx.lineTo(0, innerSize);
        ctx.lineTo(-innerSize, 0);
        ctx.closePath();
        ctx.fill();

        // Micro Golden Center Dot / Pip (authentic depth)
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(0, 0, 0.85, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    get isPhysicsRunning() {
        return this.state === GAME_STATE.PHYSICS;
    }
}
