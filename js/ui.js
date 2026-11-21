// User Interface Controller: Power Meter, Spin Controller, Fine Aim, Cue Shop, HUD, 9-Ball & Pool Club
import { CUES, getCueById } from './cues.js';
import { sounds } from './sound.js';
import { BALL } from './constants.js';

export class UIController {
    constructor(game) {
        this.game = game;
        this.spin = { top: 0, side: 0 };
        this.power = 0; // 0 to 1
        this.isDraggingPower = false;
        this.isDraggingSpin = false;
        this.cachedPowerTrackRect = null;
        this.powerRafId = null;
        this.pendingPowerClientY = null;
        
        this.initDOMElements();
        this.bindEvents();
        this.renderCueShop();
        this.renderCueArsenal();
    }

    initDOMElements() {
        // Standard Match HUD (8-Ball & 9-Ball)
        this.matchPlayersBar = document.getElementById('match-players-bar');
        this.p1Card = document.getElementById('p1-card');
        this.p2Card = document.getElementById('p2-card');
        this.p1Name = document.getElementById('p1-name');
        this.p2Name = document.getElementById('p2-name');
        this.p1Badge = document.getElementById('p1-badge');
        this.p2Badge = document.getElementById('p2-badge');
        this.p1Balls = document.getElementById('p1-balls');
        this.p2Balls = document.getElementById('p2-balls');
        this.p1Timer = document.getElementById('p1-timer-bar');
        this.p2Timer = document.getElementById('p2-timer-bar');
        this.vsBadge = document.getElementById('vs-badge');

        // 9-Ball Target Indicator
        this.nineBallTargetIndicator = document.getElementById('nine-ball-target-indicator');
        this.targetBallChip = document.getElementById('target-ball-chip');

        // Pool Club Arcade HUD
        this.poolClubHud = document.getElementById('pool-club-hud');
        this.pcTimerVal = document.getElementById('pc-timer-val');
        this.pcScoreVal = document.getElementById('pc-score-val');
        this.pcBestVal = document.getElementById('pc-best-val');
        this.pcComboBadge = document.getElementById('pc-combo-badge');

        // Notification toast
        this.bannerMsg = document.getElementById('banner-message');

        // Power Slider
        this.powerTrack = document.getElementById('power-track');
        this.powerFill = document.getElementById('power-fill');
        this.powerHandle = document.getElementById('power-handle');
        this.powerPercentBadge = document.getElementById('power-percent-badge');
        this.shootBtn = document.getElementById('shoot-btn');

        // Spin Widget
        this.spinWidget = document.getElementById('spin-widget');
        this.spinDot = document.getElementById('spin-dot');
        this.resetSpinBtn = document.getElementById('reset-spin-btn');

        // Unified Precision Aim Bar
        this.aimFastLeft = document.getElementById('aim-fast-left');
        this.aimMicroLeft = document.getElementById('aim-micro-left');
        this.aimMicroRight = document.getElementById('aim-micro-right');
        this.aimFastRight = document.getElementById('aim-fast-right');
        this.precisionScrollTrack = document.getElementById('precision-scroll-track');
        this.rulerCursor = document.getElementById('ruler-cursor');
        this.aimAngleReadout = document.getElementById('aim-angle-readout');

        // Highlight My Balls
        this.toggleHighlightBtn = document.getElementById('toggle-highlight-btn');
        this.highlightBtnLabel = document.getElementById('highlight-btn-label');

        // Attached Table Collection Tray (Pocketed Balls)
        this.collectedBallsList = document.getElementById('collected-balls-list');
        this.lastPottedHistoryCount = -1;

        // Cue Arsenal Quick Switching Panel (Replaces old drop order)
        this.cueArsenalList = document.getElementById('cue-arsenal-list');
        this.activeCueTierBadge = document.getElementById('active-cue-tier-badge');

        // Modals
        this.cueShopModal = document.getElementById('cue-shop-modal');
        this.openShopBtn = document.getElementById('open-shop-btn');
        this.closeShopBtn = document.getElementById('close-shop-btn');
        this.cueListContainer = document.getElementById('cue-list');

        this.modeModal = document.getElementById('mode-modal');
        this.openModeBtn = document.getElementById('open-mode-btn');
        this.closeModeBtn = document.getElementById('close-mode-btn');

        this.rulesModal = document.getElementById('rules-modal');
        this.openRulesBtn = document.getElementById('open-rules-btn');
        this.closeRulesBtn = document.getElementById('close-rules-btn');

        this.winModal = document.getElementById('win-modal');
        this.winTitle = document.getElementById('win-title');
        this.winReason = document.getElementById('win-reason');
        this.playAgainBtn = document.getElementById('play-again-btn');
        this.poolClubSummary = document.getElementById('pool-club-summary');
        this.summaryScore = document.getElementById('summary-score');
        this.summaryBest = document.getElementById('summary-best');
        this.summaryCombo = document.getElementById('summary-combo');

        // Sound Toggle
        this.soundBtn = document.getElementById('sound-toggle-btn');
    }

    bindEvents() {
        const ensureAimingState = () => {
            if (this.game.state === 'ball_in_hand') {
                if (this.game.mode === 'vs_ai' && this.game.rules.currentPlayer === 2) return false;
                this.game.state = 'aiming';
                this.game.rules.ballInHand = false;
                this.game.cueBall.inHand = false;
                if (this.bannerMsg) this.bannerMsg.textContent = 'Cue ball placed. Aim and shoot!';
                return true;
            }
            return this.game.state === 'aiming' && !(this.game.mode === 'vs_ai' && this.game.rules.currentPlayer === 2);
        };

        // --- Power Drag & Release Logic (Ultra-Smooth Hardware-Accelerated Tracking) ---
        const handlePowerStart = (e) => {
            if (!ensureAimingState()) return;
            this.isDraggingPower = true;
            if (this.powerTrack) {
                this.powerTrack.classList.add('dragging');
                this.cachedPowerTrackRect = this.powerTrack.getBoundingClientRect();
            }
            const clientY = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
            this.updatePowerFromClientY(clientY);
            e.preventDefault();
        };

        const handlePowerMove = (e) => {
            if (!this.isDraggingPower) return;
            const clientY = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
            this.pendingPowerClientY = clientY;
            if (!this.powerRafId) {
                this.powerRafId = requestAnimationFrame(() => {
                    this.powerRafId = null;
                    if (this.isDraggingPower && this.pendingPowerClientY !== null) {
                        this.updatePowerFromClientY(this.pendingPowerClientY);
                    }
                });
            }
            e.preventDefault();
        };

        const handlePowerEnd = () => {
            if (!this.isDraggingPower) return;
            this.isDraggingPower = false;
            if (this.powerRafId) {
                cancelAnimationFrame(this.powerRafId);
                this.powerRafId = null;
            }
            if (this.power >= 0.05) {
                this.game.executeShot(this.power, this.spin);
            } else {
                this.resetPower();
            }
        };

        this.powerTrack.addEventListener('mousedown', handlePowerStart);
        window.addEventListener('mousemove', handlePowerMove);
        window.addEventListener('mouseup', handlePowerEnd);

        this.powerTrack.addEventListener('touchstart', handlePowerStart, { passive: false });
        window.addEventListener('touchmove', handlePowerMove, { passive: false });
        window.addEventListener('touchend', handlePowerEnd);

        this.shootBtn.addEventListener('click', () => {
            if (!ensureAimingState()) return;
            const shotPower = this.power > 0.05 ? this.power : 0.65;
            this.game.executeShot(shotPower, this.spin);
        });

        // --- English Spin Widget ---
        const handleSpinStart = (e) => {
            this.isDraggingSpin = true;
            this.updateSpinFromCoords(e.clientX || (e.touches && e.touches[0].clientX),
                                     e.clientY || (e.touches && e.touches[0].clientY));
            e.preventDefault();
        };

        const handleSpinMove = (e) => {
            if (!this.isDraggingSpin) return;
            this.updateSpinFromCoords(e.clientX || (e.touches && e.touches[0].clientX),
                                     e.clientY || (e.touches && e.touches[0].clientY));
            e.preventDefault();
        };

        const handleSpinEnd = () => {
            this.isDraggingSpin = false;
        };

        this.spinWidget.addEventListener('mousedown', handleSpinStart);
        window.addEventListener('mousemove', handleSpinMove);
        window.addEventListener('mouseup', handleSpinEnd);

        this.spinWidget.addEventListener('touchstart', handleSpinStart, { passive: false });
        window.addEventListener('touchmove', handleSpinMove, { passive: false });
        window.addEventListener('touchend', handleSpinEnd);

        this.resetSpinBtn.addEventListener('click', () => {
            this.resetSpin();
            this.showBanner('Ball spin reset to center');
        });

        // --- Precision Aim Micro-Step Buttons ---
        const addRepeatListener = (elem, delta) => {
            let interval = null;
            let timeout = null;

            const start = (e) => {
                e.preventDefault();
                this.game.adjustAim(delta);
                timeout = setTimeout(() => {
                    interval = setInterval(() => this.game.adjustAim(delta), 45);
                }, 220);
            };

            const stop = () => {
                if (timeout) clearTimeout(timeout);
                if (interval) clearInterval(interval);
            };

            elem.addEventListener('mousedown', start);
            window.addEventListener('mouseup', stop);
            elem.addEventListener('touchstart', start, { passive: false });
            window.addEventListener('touchend', stop);
        };

        if (this.aimMicroLeft) addRepeatListener(this.aimMicroLeft, -0.0035);
        if (this.aimMicroRight) addRepeatListener(this.aimMicroRight, 0.0035);
        if (this.aimFastLeft) addRepeatListener(this.aimFastLeft, -0.02);
        if (this.aimFastRight) addRepeatListener(this.aimFastRight, 0.02);

        // Precision Dragging & Wheel Scrolling on Ruler Track
        if (this.precisionScrollTrack) {
            let isDraggingPrecision = false;
            let lastPrecisionX = 0;

            this.precisionScrollTrack.addEventListener('mousedown', (e) => {
                isDraggingPrecision = true;
                lastPrecisionX = e.clientX;
                e.preventDefault();
            });

            window.addEventListener('mousemove', (e) => {
                if (isDraggingPrecision) {
                    const dx = e.clientX - lastPrecisionX;
                    if (Math.abs(dx) > 0) {
                        this.game.adjustAim(dx * 0.0025);
                        lastPrecisionX = e.clientX;
                    }
                }
            });

            window.addEventListener('mouseup', () => {
                isDraggingPrecision = false;
            });

            this.precisionScrollTrack.addEventListener('touchstart', (e) => {
                if (e.touches && e.touches[0]) {
                    isDraggingPrecision = true;
                    lastPrecisionX = e.touches[0].clientX;
                }
                e.preventDefault();
            }, { passive: false });

            window.addEventListener('touchmove', (e) => {
                if (isDraggingPrecision && e.touches && e.touches[0]) {
                    const dx = e.touches[0].clientX - lastPrecisionX;
                    if (Math.abs(dx) > 0) {
                        this.game.adjustAim(dx * 0.0025);
                        lastPrecisionX = e.touches[0].clientX;
                    }
                }
            });

            window.addEventListener('touchend', () => {
                isDraggingPrecision = false;
            });

            this.precisionScrollTrack.addEventListener('wheel', (e) => {
                e.preventDefault();
                const delta = e.deltaY > 0 ? 0.004 : -0.004;
                this.game.adjustAim(delta);
            });
        }

        // Highlight My Balls Toggle
        if (this.toggleHighlightBtn) {
            this.toggleHighlightBtn.addEventListener('click', () => {
                this.game.highlightMyBalls = !this.game.highlightMyBalls;
                this.updateHighlightBtnUI();
                this.showBanner(this.game.highlightMyBalls ? 'Target Ball Highlighting: ON' : 'Target Ball Highlighting: OFF', 1500);
            });
        }

        // Modals
        this.openShopBtn.addEventListener('click', () => this.showModal(this.cueShopModal));
        this.closeShopBtn.addEventListener('click', () => this.hideModal(this.cueShopModal));

        this.openModeBtn.addEventListener('click', () => this.showModal(this.modeModal));
        this.closeModeBtn.addEventListener('click', () => this.hideModal(this.modeModal));

        this.openRulesBtn.addEventListener('click', () => this.showModal(this.rulesModal));
        this.closeRulesBtn.addEventListener('click', () => this.hideModal(this.rulesModal));

        this.playAgainBtn.addEventListener('click', () => {
            this.hideModal(this.winModal);
            this.game.restart();
        });

        // Mode Selection Options
        document.querySelectorAll('.mode-option-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const mode = e.currentTarget.dataset.mode;
                const diff = e.currentTarget.dataset.diff;
                this.game.setGameMode(mode, diff);
                this.hideModal(this.modeModal);
            });
        });

        // Sound Toggle
        this.soundBtn.addEventListener('click', () => {
            const muted = sounds.toggleMute();
            this.soundBtn.textContent = muted ? '🔇' : '🔊';
            this.soundBtn.title = muted ? 'Unmute Sound' : 'Mute Sound';
        });

        // Quick chat
        document.querySelectorAll('.quick-chat-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const phrase = e.target.textContent;
                this.showBanner(`${this.game.rules.getActivePlayer().name}: "${phrase}"`);
            });
        });
    }

    updatePowerFromClientY(clientY) {
        if (!this.powerTrack) return;
        const rect = this.cachedPowerTrackRect || this.powerTrack.getBoundingClientRect();
        const offsetY = clientY - rect.top;
        const ratio = Math.max(0, Math.min(1.0, offsetY / rect.height));
        this.power = ratio;
        this.updatePowerUI();
    }

    updateSpinFromCoords(clientX, clientY) {
        const rect = this.spinWidget.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const maxRadius = (rect.width / 2) - 10;

        let dx = clientX - centerX;
        let dy = clientY - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > maxRadius) {
            dx = (dx / dist) * maxRadius;
            dy = (dy / dist) * maxRadius;
        }

        this.spinDot.style.transform = `translate(${dx}px, ${dy}px)`;
        this.spin.side = dx / maxRadius;
        this.spin.top = -dy / maxRadius;
    }

    updatePowerUI() {
        const percent = Math.round(this.power * 100);
        if (this.powerFill) {
            this.powerFill.style.height = `${percent}%`;
        }
        if (this.powerHandle) {
            // Power handle top ranges from 8px (0% power) to 278px (100% power)
            // Uses translate3d for GPU hardware acceleration with ZERO layout reflows!
            const handleY = 8 + this.power * 270;
            this.powerHandle.style.transform = `translate3d(-50%, ${handleY}px, 0)`;
        }

        if (this.powerPercentBadge) {
            this.powerPercentBadge.textContent = `${percent}%`;
            if (percent < 35) {
                this.powerPercentBadge.style.color = '#10b981';
                this.powerPercentBadge.style.borderColor = 'rgba(16, 185, 129, 0.4)';
                this.powerPercentBadge.style.background = 'rgba(16, 185, 129, 0.12)';
                this.powerPercentBadge.style.boxShadow = '0 0 8px rgba(16, 185, 129, 0.25)';
            } else if (percent < 70) {
                this.powerPercentBadge.style.color = '#facc15';
                this.powerPercentBadge.style.borderColor = 'rgba(250, 204, 21, 0.4)';
                this.powerPercentBadge.style.background = 'rgba(250, 204, 21, 0.12)';
                this.powerPercentBadge.style.boxShadow = '0 0 8px rgba(250, 204, 21, 0.25)';
            } else {
                this.powerPercentBadge.style.color = '#f43f5e';
                this.powerPercentBadge.style.borderColor = 'rgba(244, 63, 94, 0.5)';
                this.powerPercentBadge.style.background = 'rgba(244, 63, 94, 0.15)';
                this.powerPercentBadge.style.boxShadow = '0 0 10px rgba(244, 63, 94, 0.35)';
            }
        }
    }

    resetPower() {
        this.power = 0;
        this.isDraggingPower = false;
        if (this.powerTrack) {
            this.powerTrack.classList.remove('dragging');
        }
        if (this.powerRafId) {
            cancelAnimationFrame(this.powerRafId);
            this.powerRafId = null;
        }
        this.updatePowerUI();
    }

    resetSpin() {
        this.spin = { top: 0, side: 0 };
        this.isDraggingSpin = false;
        if (this.spinDot) {
            this.spinDot.style.transform = 'translate(0px, 0px)';
        }
    }

    showBanner(text, duration = 3000) {
        if (!this.bannerMsg) return;
        this.bannerMsg.textContent = text;
        this.bannerMsg.classList.add('visible');

        if (this.bannerTimeout) clearTimeout(this.bannerTimeout);
        this.bannerTimeout = setTimeout(() => {
            this.bannerMsg.classList.remove('visible');
        }, duration);
    }

    showModal(modal) {
        if (modal) modal.classList.add('active');
    }

    hideModal(modal) {
        if (modal) modal.classList.remove('active');
    }

    updateModeUI(gameType) {
        if (gameType === 'pool_club') {
            if (this.matchPlayersBar) this.matchPlayersBar.style.display = 'none';
            if (this.poolClubHud) this.poolClubHud.style.display = 'flex';
        } else if (gameType === '9ball') {
            if (this.matchPlayersBar) this.matchPlayersBar.style.display = 'flex';
            if (this.poolClubHud) this.poolClubHud.style.display = 'none';
            if (this.vsBadge) this.vsBadge.style.display = 'none';
            if (this.nineBallTargetIndicator) this.nineBallTargetIndicator.style.display = 'flex';
        } else {
            // 8-Ball
            if (this.matchPlayersBar) this.matchPlayersBar.style.display = 'flex';
            if (this.poolClubHud) this.poolClubHud.style.display = 'none';
            if (this.vsBadge) this.vsBadge.style.display = 'block';
            if (this.nineBallTargetIndicator) this.nineBallTargetIndicator.style.display = 'none';
        }
    }

    updateHUD(rules, balls, turnTimerRatio) {
        const gameType = rules.gameType;

        // --- 1. POOL CLUB HUD UPDATES ---
        if (gameType === 'pool_club') {
            if (this.pcTimerVal) {
                const timeSec = Math.max(0, rules.poolClubTime);
                this.pcTimerVal.textContent = `${timeSec.toFixed(1)}s`;
                if (timeSec <= 15) {
                    this.pcTimerVal.classList.add('urgent');
                } else {
                    this.pcTimerVal.classList.remove('urgent');
                }
            }

            if (this.pcScoreVal) {
                this.pcScoreVal.textContent = rules.score.toLocaleString();
            }

            if (this.pcBestVal) {
                this.pcBestVal.textContent = rules.bestScore.toLocaleString();
            }

            if (this.pcComboBadge) {
                this.pcComboBadge.textContent = `COMBO x${rules.combo}`;
                if (rules.combo > 1) {
                    this.pcComboBadge.classList.add('active-combo');
                } else {
                    this.pcComboBadge.classList.remove('active-combo');
                }
            }
        } 
        // --- 2. 9-BALL & 8-BALL HUD UPDATES ---
        else {
            const p1 = rules.player1;
            const p2 = rules.player2;
            const currentId = rules.currentPlayer;

            if (currentId === 1) {
                this.p1Card.classList.add('active-turn');
                this.p2Card.classList.remove('active-turn');
                this.p1Timer.style.width = `${Math.max(0, turnTimerRatio * 100)}%`;
                this.p2Timer.style.width = '0%';
            } else {
                this.p2Card.classList.add('active-turn');
                this.p1Card.classList.remove('active-turn');
                this.p2Timer.style.width = `${Math.max(0, turnTimerRatio * 100)}%`;
                this.p1Timer.style.width = '0%';
            }

            const activeTimer = currentId === 1 ? this.p1Timer : this.p2Timer;
            if (turnTimerRatio < 0.25) {
                activeTimer.style.backgroundColor = '#f44336';
            } else {
                activeTimer.style.backgroundColor = '#00ffcc';
            }

            if (gameType === '9ball') {
                // Update 9-Ball Target Ball Chip
                const lowest = rules.getLowestBall(balls);
                if (lowest && this.targetBallChip) {
                    this.targetBallChip.textContent = lowest.number;
                    this.targetBallChip.style.backgroundColor = BALL.COLORS[lowest.number] || '#ffd100';
                    this.targetBallChip.style.color = (lowest.number === 1 || lowest.number === 9) ? '#111' : '#fff';
                }

                this.p1Badge.textContent = '9-BALL ROTATION';
                this.p1Badge.className = 'player-group-badge wpa-badge';
                this.p2Badge.textContent = '9-BALL ROTATION';
                this.p2Badge.className = 'player-group-badge wpa-badge';

                this.render9BallStatus(this.p1Balls, balls);
                this.render9BallStatus(this.p2Balls, balls);

            } else {
                // 8-Ball
                this.updatePlayerBadge(this.p1Badge, p1.group, rules.tableOpen);
                this.updatePlayerBadge(this.p2Badge, p2.group, rules.tableOpen);
                this.renderRemainingBalls(this.p1Balls, p1.group, balls);
                this.renderRemainingBalls(this.p2Balls, p2.group, balls);
            }
        }

        // Shoot button state
        if (this.game.isPhysicsRunning || (this.game.mode === 'vs_ai' && rules.currentPlayer === 2)) {
            this.shootBtn.disabled = true;
            this.shootBtn.style.opacity = '0.5';
        } else {
            this.shootBtn.disabled = false;
            this.shootBtn.style.opacity = '1.0';
        }

        // Update Drop Sequence Strip
        const historyCount = rules.pottedHistory ? rules.pottedHistory.length : 0;
        if (this.lastPottedHistoryCount !== historyCount) {
            this.lastPottedHistoryCount = historyCount;
            this.renderDropSequence(rules.pottedHistory);
        }

        this.updateAimAngleDisplay(this.game.aimAngle);
    }

    render9BallStatus(container, balls) {
        container.innerHTML = '';
        for (let num = 1; num <= 9; num++) {
            const ball = balls.find(b => b.number === num);
            const isPotted = !ball || ball.potted;

            const chip = document.createElement('span');
            chip.className = `mini-ball-chip ${isPotted ? 'potted' : ''} ${num === 9 ? 'nine-ball-gold' : ''}`;
            chip.textContent = num;
            chip.style.backgroundColor = isPotted ? '#333' : BALL.COLORS[num];
            chip.style.color = (num === 1 || num === 9) ? '#111' : '#fff';
            container.appendChild(chip);
        }
    }

    updateAimAngleDisplay(angleRad) {
        if (!this.aimAngleReadout) return;
        const deg = ((angleRad * 180 / Math.PI) % 360 + 360) % 360;
        this.aimAngleReadout.textContent = `${deg.toFixed(1)}°`;
        if (this.rulerCursor) {
            const pct = (deg / 360) * 100;
            this.rulerCursor.style.left = `${pct}%`;
        }
    }

    updateHighlightBtnUI() {
        if (!this.toggleHighlightBtn || !this.highlightBtnLabel) return;
        if (this.game.highlightMyBalls) {
            this.toggleHighlightBtn.classList.add('active');
            this.highlightBtnLabel.textContent = 'My Balls: ON';
        } else {
            this.toggleHighlightBtn.classList.remove('active');
            this.highlightBtnLabel.textContent = 'My Balls: OFF';
        }
    }

    renderDropSequence(history) {
        const maxTotal = this.game.rules.gameType === '9ball' ? 9 : 15;
        const validObjectBalls = (history || []).filter(h => h.ball !== 0);

        // 1. Render Attached Table Collection Tray (Right side of the pool table)
        if (this.collectedBallsList) {
            this.collectedBallsList.innerHTML = '';
            validObjectBalls.forEach(item => {
                const isStripe = item.ball >= 9 && item.ball <= 15;
                const ballColor = BALL.COLORS[item.ball] || '#ffffff';
                const pId = item.playerId === 2 ? 2 : 1;
                const playerClass = `p${pId}`;
                const playerTag = `P${pId}`;

                const itemWrapper = document.createElement('div');
                itemWrapper.className = 'tray-ball-item';

                // Inner sphere (has overflow:hidden for stripe clipping without clipping the P1/P2 tag!)
                const sphere = document.createElement('div');
                sphere.className = `tray-ball-sphere ${isStripe ? 'stripe' : 'solid'}`;
                if (isStripe) {
                    sphere.style.setProperty('--stripe-color', ballColor);
                } else {
                    sphere.style.backgroundColor = ballColor;
                }

                // Center white circle with bold, dark number
                sphere.innerHTML = `
                    <div class="tray-ball-body">
                        <span class="tray-ball-num">${item.ball}</span>
                    </div>
                `;

                // Player badge tag (Green for P1, Red for P2)
                const tagElem = document.createElement('span');
                tagElem.className = `tray-player-tag ${playerClass}`;
                tagElem.textContent = playerTag;

                itemWrapper.appendChild(sphere);
                itemWrapper.appendChild(tagElem);
                this.collectedBallsList.appendChild(itemWrapper);
            });
            this.collectedBallsList.scrollTop = this.collectedBallsList.scrollHeight;
        }
    }

    // Render Cue Arsenal Quick Switching Panel (Replaces old drop order)
    renderCueArsenal() {
        if (!this.cueArsenalList) return;
        const currentCue = this.game.equippedCue;

        if (this.activeCueTierBadge) {
            this.activeCueTierBadge.textContent = currentCue.tier.toUpperCase();
            this.activeCueTierBadge.className = `active-cue-tier-badge tier-${currentCue.tier.toLowerCase()}`;
        }

        this.cueArsenalList.innerHTML = '';
        CUES.forEach(cue => {
            const card = document.createElement('div');
            const isEquipped = cue.id === currentCue.id;
            card.className = `cue-arsenal-card ${isEquipped ? 'equipped' : ''}`;
            card.title = `Click to switch to ${cue.name}`;

            card.innerHTML = `
                <div class="cue-card-top-row">
                    <span class="cue-card-name" style="color: ${cue.colors.accent || '#ffffff'}">${cue.name}</span>
                    <span class="active-cue-tier-badge tier-${cue.tier.toLowerCase()}">${cue.tier}</span>
                </div>
                <div class="cue-feature-row">
                    <span class="cue-feature-icon">⚪️</span>
                    <span class="cue-feature-label">White Ball:</span>
                    <span class="cue-feature-val highlight-white">${cue.whiteBallGuide || 'Standard'}</span>
                </div>
                <div class="cue-feature-row">
                    <span class="cue-feature-icon">🎯</span>
                    <span class="cue-feature-label">Target Ball:</span>
                    <span class="cue-feature-val highlight-target">${cue.targetBallGuide || cue.followLine}</span>
                </div>
            `;

            card.addEventListener('click', () => {
                this.game.equipCue(cue.id);
                sounds.playEquip();
                this.renderCueArsenal();
                this.showBanner(`Switched to ${cue.name}!`);
            });

            this.cueArsenalList.appendChild(card);
        });
    }

    updatePlayerBadge(badgeElem, group, tableOpen) {
        if (tableOpen || !group) {
            badgeElem.textContent = 'OPEN';
            badgeElem.className = 'player-group-badge open';
        } else if (group === 'solids') {
            badgeElem.textContent = 'SOLIDS (1-7)';
            badgeElem.className = 'player-group-badge solids';
        } else {
            badgeElem.textContent = 'STRIPES (9-15)';
            badgeElem.className = 'player-group-badge stripes';
        }
    }

    renderRemainingBalls(container, group, balls) {
        container.innerHTML = '';
        if (!group) return;

        let required = [];
        if (group === 'solids') {
            required = [1, 2, 3, 4, 5, 6, 7];
        } else {
            required = [9, 10, 11, 12, 13, 14, 15];
        }

        let allCleared = true;
        for (const num of required) {
            const ball = balls.find(b => b.number === num);
            const isPotted = !ball || ball.potted;
            if (!isPotted) allCleared = false;

            const chip = document.createElement('span');
            chip.className = `mini-ball-chip ${isPotted ? 'potted' : ''}`;
            chip.textContent = num;
            chip.style.backgroundColor = isPotted ? '#333' : BALL.COLORS[num];
            chip.style.color = (num === 1 || num === 9) ? '#111' : '#fff';
            container.appendChild(chip);
        }

        if (allCleared) {
            const eightChip = document.createElement('span');
            eightChip.className = 'mini-ball-chip target-8ball';
            eightChip.textContent = '8';
            eightChip.style.backgroundColor = '#111';
            eightChip.style.color = '#fff';
            eightChip.style.boxShadow = '0 0 8px #ffeb3b';
            container.appendChild(eightChip);
        }
    }

    // Render Pro Cue Shop with Follow Line reach indicator on each card
    renderCueShop() {
        this.cueListContainer.innerHTML = '';
        const currentCue = this.game.equippedCue;

        CUES.forEach(cue => {
            const card = document.createElement('div');
            const isMaxTier = cue.stats.aim >= 100;
            card.className = `cue-shop-card ${cue.id === currentCue.id ? 'equipped' : ''} ${isMaxTier ? 'max-tier-card' : ''}`;

            card.innerHTML = `
                <div class="cue-card-header">
                    <h4>${cue.name}</h4>
                    <span class="cue-tier-pill tier-${cue.tier.toLowerCase()}">${cue.tier}</span>
                </div>
                <div class="cue-preview-strip" style="background: linear-gradient(90deg, ${cue.colors.butt}, ${cue.colors.shaft}, ${cue.colors.tip});"></div>
                <p class="cue-desc">${cue.description}</p>
                
                <!-- FOLLOW LINE REACH BADGE (User requested cue-dependent follow lines) -->
                <div class="cue-followline-badge ${isMaxTier ? 'max-reach' : ''}">
                    <span class="fl-icon">📏</span>
                    <span class="fl-title">Follow Line Reach:</span>
                    <b class="fl-value">${cue.followLine || 'Standard'}</b>
                </div>

                <div class="cue-stats-grid">
                    <div class="stat-row">
                        <span>Force:</span>
                        <div class="stat-bar"><div class="stat-fill" style="width: ${cue.stats.force}%"></div></div>
                        <b>${cue.stats.force}</b>
                    </div>
                    <div class="stat-row">
                        <span>Aim:</span>
                        <div class="stat-bar"><div class="stat-fill" style="width: ${cue.stats.aim}%"></div></div>
                        <b>${cue.stats.aim}</b>
                    </div>
                    <div class="stat-row">
                        <span>Spin:</span>
                        <div class="stat-bar"><div class="stat-fill" style="width: ${cue.stats.spin}%"></div></div>
                        <b>${cue.stats.spin}</b>
                    </div>
                    <div class="stat-row">
                        <span>Time:</span>
                        <div class="stat-bar"><div class="stat-fill" style="width: ${cue.stats.time * 10}%"></div></div>
                        <b>+${cue.stats.time}s</b>
                    </div>
                </div>
                <button class="equip-cue-btn ${cue.id === currentCue.id ? 'active' : ''}" data-cue-id="${cue.id}">
                    ${cue.id === currentCue.id ? 'EQUIPPED' : 'SELECT CUE'}
                </button>
            `;

            card.querySelector('.equip-cue-btn').addEventListener('click', () => {
                this.game.equipCue(cue.id);
                this.renderCueShop();
                this.showBanner(`Equipped ${cue.name}! Follow Line: ${cue.followLine}`);
            });

            this.cueListContainer.appendChild(card);
        });
    }

    showGameOver(winner, reason) {
        if (this.game.rules.gameType === 'pool_club') {
            this.winTitle.textContent = 'GAME OVER';
            this.winReason.textContent = reason || 'Time Expired!';
            if (this.poolClubSummary) {
                this.poolClubSummary.style.display = 'grid';
                if (this.summaryScore) this.summaryScore.textContent = this.game.rules.score.toLocaleString();
                if (this.summaryBest) this.summaryBest.textContent = this.game.rules.bestScore.toLocaleString();
                if (this.summaryCombo) this.summaryCombo.textContent = `x${this.game.rules.maxCombo}`;
            }
        } else {
            if (this.poolClubSummary) this.poolClubSummary.style.display = 'none';
            this.winTitle.textContent = winner ? `${winner.name.toUpperCase()} WINS!` : 'GAME OVER';
            this.winReason.textContent = reason;
        }

        this.showModal(this.winModal);
    }
}
