// Full Rules Engine & Referee supporting 8-Ball, 9-Ball, and Pool Club
import { TABLE } from './constants.js';
import { sounds } from './sound.js';

export class RulesEngine {
    constructor(gameType = '8ball') {
        this.gameType = gameType; // '8ball' | '9ball' | 'pool_club'
        this.reset();
    }

    setGameType(type) {
        this.gameType = type;
        this.reset();
    }

    reset() {
        this.currentPlayer = 1; // 1 or 2
        this.player1 = {
            id: 1,
            name: this.gameType === 'pool_club' ? 'Solo Player' : 'Player 1',
            group: null, // 'solids' or 'stripes' (8-ball only)
            cueId: 'standard',
            avatar: '👤'
        };
        this.player2 = {
            id: 2,
            name: 'Player 2',
            group: null,
            cueId: 'midnight_dragon',
            avatar: '🤖'
        };

        this.isBreakShot = true;
        this.tableOpen = true;
        this.gameOver = false;
        this.winner = null;
        this.winReason = '';
        this.foulReason = '';
        this.ballInHand = false;
        this.inHandKitchenOnly = false;
        this.respot9Ball = false;
        this.needsReRack = false;

        // Shot tracking
        this.firstBallHit = null;
        this.cushionHitAfterContact = false;
        this.ballsPottedThisTurn = [];
        this.pottedHistory = [];

        // Pool Club Arcade specific stats
        this.poolClubTime = 90.0; // 90-second countdown clock
        this.score = 0;
        this.combo = 1;
        this.maxCombo = 1;
        this.totalPotted = 0;
        this.racksCleared = 0;
        let storedBest = '0';
        try {
            if (typeof localStorage !== 'undefined') {
                storedBest = localStorage.getItem('pool_club_highscore') || '0';
            }
        } catch (e) {}
        this.bestScore = parseInt(storedBest, 10);
    }

    onShotStarted() {
        this.firstBallHit = null;
        this.cushionHitAfterContact = false;
        this.ballsPottedThisTurn = [];
        this.foulReason = '';
        this.respot9Ball = false;
        this.needsReRack = false;
    }

    onBallHit(ballA, ballB) {
        // Track the first object ball hit by the cue ball (0)
        if (this.firstBallHit === null) {
            if (ballA === 0) {
                this.firstBallHit = ballB;
            } else if (ballB === 0) {
                this.firstBallHit = ballA;
            }
        }
    }

    onCushionHit(ballNum) {
        if (this.firstBallHit !== null) {
            this.cushionHitAfterContact = true;
        }
    }

    onBallPotted(ballNum) {
        this.ballsPottedThisTurn.push(ballNum);
        if (this.firstBallHit !== null) {
            this.cushionHitAfterContact = true;
        }

        const currentP = this.getActivePlayer();
        let type = 'solid';
        if (ballNum === 0) type = 'scratch';
        else if (ballNum === 8 && this.gameType === '8ball') type = '8ball';
        else if (ballNum === 9 && this.gameType === '9ball') type = '9ball';
        else if (ballNum >= 9 && ballNum <= 15) type = 'stripe';

        this.pottedHistory.push({
            order: this.pottedHistory.length + 1,
            ball: ballNum,
            type,
            playerId: currentP.id,
            playerName: currentP.name,
            timestamp: Date.now()
        });
    }

    // Get lowest numbered unpotted ball for 9-Ball rotation rule
    getLowestBall(balls) {
        let lowest = null;
        let minNum = Infinity;
        for (const b of balls) {
            if (b.isCueBall || b.potted || b.sinking) continue;
            if (b.number >= 1 && b.number <= 9 && b.number < minNum) {
                minNum = b.number;
                lowest = b;
            }
        }
        return lowest;
    }

    // Dispatch turn evaluation according to active game mode
    evaluateTurn(balls) {
        if (this.gameOver) return;

        if (this.gameType === 'pool_club') {
            this.evaluatePoolClubTurn(balls);
        } else if (this.gameType === '9ball') {
            this.evaluate9BallTurn(balls);
        } else {
            this.evaluate8BallTurn(balls);
        }
    }

    // ==========================================
    // 1. POOL CLUB (SOLO ARCADE TIMED MODE)
    // ==========================================
    evaluatePoolClubTurn(balls) {
        const cueBallPotted = this.ballsPottedThisTurn.includes(0);
        const objectBallsPotted = this.ballsPottedThisTurn.filter(n => n !== 0);

        if (cueBallPotted) {
            // Scratch Penalty: -10 seconds, -50 points, combo reset
            this.poolClubTime = Math.max(0, this.poolClubTime - 10.0);
            this.score = Math.max(0, this.score - 50);
            this.combo = 1;
            this.foulReason = 'Scratch! -10s & -50 pts!';
            sounds.playFoul();
            this.ballInHand = true;
            this.inHandKitchenOnly = true;
        } else if (objectBallsPotted.length > 0) {
            // Success: +100 * combo per ball, +5s bonus per ball
            for (let i = 0; i < objectBallsPotted.length; i++) {
                const points = 100 * this.combo;
                this.score += points;
                this.poolClubTime = Math.min(180, this.poolClubTime + 5.0);
                this.totalPotted += 1;
                this.combo += 1;
                if (this.combo > this.maxCombo) {
                    this.maxCombo = this.combo;
                }
            }

            if (this.score > this.bestScore) {
                this.bestScore = this.score;
                try {
                    localStorage.setItem('pool_club_highscore', this.bestScore.toString());
                } catch (e) {}
            }
            this.ballInHand = false;
        } else {
            // Miss: Combo streak resets to 1
            this.combo = 1;
            this.ballInHand = false;
        }

        // Check for Rack Cleared (all 15 object balls potted)
        const unpottedObjectBalls = balls.filter(b => !b.isCueBall && !b.potted && !b.sinking);
        if (unpottedObjectBalls.length === 0) {
            // Rack Clear Bonus: +1500 points, +30 seconds bonus, auto re-rack!
            this.score += 1500;
            this.poolClubTime = Math.min(180, this.poolClubTime + 30.0);
            this.racksCleared += 1;
            this.needsReRack = true;
            if (this.score > this.bestScore) {
                this.bestScore = this.score;
                try {
                    localStorage.setItem('pool_club_highscore', this.bestScore.toString());
                } catch (e) {}
            }
        }
    }

    // ==========================================
    // 2. 9-BALL POOL (WPA REGULATION ROTATION)
    // ==========================================
    evaluate9BallTurn(balls) {
        const currentP = this.getActivePlayer();
        const opponentP = this.currentPlayer === 1 ? this.player2 : this.player1;

        let foul = false;
        let switchTurn = true;
        let foulMsg = '';

        const cueBallPotted = this.ballsPottedThisTurn.includes(0);
        const nineBallPotted = this.ballsPottedThisTurn.includes(9);
        const lowestBall = this.getLowestBall(balls);

        // --- FOUL CHECKS ---
        if (cueBallPotted) {
            foul = true;
            foulMsg = 'Scratch: Cue ball pocketed!';
        } else if (this.firstBallHit === null) {
            foul = true;
            foulMsg = 'Foul: No ball struck!';
        } else if (lowestBall && this.firstBallHit !== lowestBall.number) {
            foul = true;
            foulMsg = `Foul: Must strike lowest ball (#${lowestBall.number}) first!`;
        } else if (!this.cushionHitAfterContact && this.ballsPottedThisTurn.length === 0) {
            foul = true;
            foulMsg = 'Foul: No ball reached cushion or pocket after hit!';
        }

        // --- 9-BALL POTTED EVALUATION ---
        if (nineBallPotted) {
            if (foul) {
                // Foul on 9-ball shot: 9-Ball is RESPTOTTED on foot spot!
                this.respot9Ball = true;
                foulMsg += ' (9-Ball respotted on table)';
            } else {
                // LEGAL 9-BALL POT: WINNER! (Even on break or combo carom)
                this.gameOver = true;
                this.winner = currentP;
                this.winReason = this.isBreakShot 
                    ? `${currentP.name} made a Golden Break (9-Ball pocketed)! VICTORY!` 
                    : `${currentP.name} legally pocketed the 9-Ball! VICTORY!`;
                sounds.playWin();
                return;
            }
        }

        if (this.isBreakShot) {
            this.isBreakShot = false;
        }

        // --- TURN OUTCOME ---
        if (foul) {
            sounds.playFoul();
            this.foulReason = foulMsg;
            this.ballInHand = true;
            this.inHandKitchenOnly = false; // Full table ball-in-hand in 9-ball
            this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        } else {
            // If any object ball was potted legally, continue turn!
            const objectBallsPotted = this.ballsPottedThisTurn.filter(n => n !== 0);
            if (objectBallsPotted.length > 0) {
                switchTurn = false; // Shooter continues
            } else {
                switchTurn = true;
            }

            if (switchTurn) {
                this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
            }
            this.ballInHand = false;
        }
    }

    // ==========================================
    // 3. 8-BALL POOL (STANDARD REGULATION)
    // ==========================================
    evaluate8BallTurn(balls) {
        const currentP = this.getActivePlayer();
        const opponentP = this.currentPlayer === 1 ? this.player2 : this.player1;

        let foul = false;
        let switchTurn = true;
        let foulMsg = '';

        const cueBallPotted = this.ballsPottedThisTurn.includes(0);
        const eightBallPotted = this.ballsPottedThisTurn.includes(8);
        const playerRemainingBalls = this.getRemainingBallsForPlayer(currentP, balls);

        // --- EVALUATE 8-BALL POTTED ---
        if (eightBallPotted) {
            if (this.isBreakShot) {
                this.gameOver = true;
                this.winner = currentP;
                this.winReason = `${currentP.name} potted the 8-Ball on the break! Golden Break!`;
                sounds.playWin();
                return;
            }

            // Early 8-ball -> LOSS
            if (playerRemainingBalls.length > 0) {
                this.gameOver = true;
                this.winner = opponentP;
                this.winReason = `${currentP.name} potted the 8-Ball early! ${opponentP.name} wins!`;
                sounds.playWin();
                return;
            }

            // Scratch or illegal contact on 8-ball -> LOSS
            if (cueBallPotted || this.firstBallHit !== 8) {
                this.gameOver = true;
                this.winner = opponentP;
                this.winReason = `${currentP.name} scratched while pocketing the 8-Ball! ${opponentP.name} wins!`;
                sounds.playWin();
                return;
            }

            // Clean 8-ball pot -> WIN!
            this.gameOver = true;
            this.winner = currentP;
            this.winReason = `${currentP.name} pocketed the 8-Ball cleanly! VICTORY!`;
            sounds.playWin();
            return;
        }

        // --- EVALUATE BREAK SHOT ---
        if (this.isBreakShot) {
            this.isBreakShot = false;
            if (cueBallPotted) {
                foul = true;
                foulMsg = 'Scratch on the break!';
                this.inHandKitchenOnly = true;
            } else if (this.ballsPottedThisTurn.length > 0) {
                switchTurn = false;
            } else {
                switchTurn = true;
            }
        } else {
            // --- REGULAR SHOT FOUL CHECKS ---
            if (cueBallPotted) {
                foul = true;
                foulMsg = 'Cue ball scratched into pocket!';
                this.inHandKitchenOnly = false;
            } else if (this.firstBallHit === null) {
                foul = true;
                foulMsg = 'Foul: No ball hit!';
            } else if (!this.tableOpen) {
                const firstHitBall = balls.find(b => b.number === this.firstBallHit);
                const isMyBall = firstHitBall && (
                    (currentP.group === 'solids' && firstHitBall.isSolid) ||
                    (currentP.group === 'stripes' && firstHitBall.isStripe)
                );

                // Check how many of the active player's balls remained BEFORE this shot:
                const myBallsPottedThisTurn = this.ballsPottedThisTurn.filter(n => {
                    if (currentP.group === 'solids') return n >= 1 && n <= 7;
                    if (currentP.group === 'stripes') return n >= 9 && n <= 15;
                    return false;
                });
                const ballsRemainingBeforeShot = playerRemainingBalls.length + myBallsPottedThisTurn.length;

                if (ballsRemainingBeforeShot === 0) {
                    // Player had ALREADY cleared all their balls before shooting this turn!
                    // Must hit the 8-Ball first:
                    if (this.firstBallHit !== 8) {
                        foul = true;
                        foulMsg = 'Foul: Must hit the 8-Ball first!';
                    }
                } else if (!isMyBall) {
                    // Still had balls on the table when taking this shot: must hit own ball first:
                    foul = true;
                    foulMsg = `Foul: Did not hit your ${currentP.group} first!`;
                }
            } else {
                if (this.firstBallHit === 8) {
                    foul = true;
                    foulMsg = 'Foul: Cannot hit 8-Ball first on open table!';
                }
            }

            if (!foul && !this.cushionHitAfterContact && this.ballsPottedThisTurn.length === 0) {
                foul = true;
                foulMsg = 'Foul: No ball hit a rail or pocket after contact!';
            }
        }

        // --- ASSIGN GROUPS (SOLIDS vs STRIPES) ---
        if (!foul && this.tableOpen && this.ballsPottedThisTurn.length > 0) {
            const validPotted = this.ballsPottedThisTurn.filter(n => n !== 0 && n !== 8);
            if (validPotted.length > 0) {
                const firstPotted = validPotted[0];
                if (firstPotted >= 1 && firstPotted <= 7) {
                    currentP.group = 'solids';
                    opponentP.group = 'stripes';
                    this.tableOpen = false;
                } else if (firstPotted >= 9 && firstPotted <= 15) {
                    currentP.group = 'stripes';
                    opponentP.group = 'solids';
                    this.tableOpen = false;
                }
            }
        }

        // --- DETERMINE TURN OUTCOME ---
        if (foul) {
            sounds.playFoul();
            this.foulReason = foulMsg;
            this.ballInHand = true;
            this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        } else {
            let legallyPottedOwn = false;
            if (this.tableOpen) {
                legallyPottedOwn = this.ballsPottedThisTurn.some(n => n !== 0 && n !== 8);
            } else {
                legallyPottedOwn = this.ballsPottedThisTurn.some(n => {
                    if (currentP.group === 'solids') return n >= 1 && n <= 7;
                    if (currentP.group === 'stripes') return n >= 9 && n <= 15;
                    return false;
                });
            }

            if (legallyPottedOwn) {
                switchTurn = false;
            } else {
                switchTurn = true;
            }

            if (switchTurn) {
                this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
            }
            this.ballInHand = false;
        }
    }

    getRemainingBallsForPlayer(player, balls) {
        if (!player || !player.group) return [];
        return balls.filter(b => {
            if (b.potted || b.sinking) return false;
            if (player.group === 'solids') return b.isSolid;
            if (player.group === 'stripes') return b.isStripe;
            return false;
        });
    }

    getActivePlayer() {
        return this.currentPlayer === 1 ? this.player1 : this.player2;
    }
}
