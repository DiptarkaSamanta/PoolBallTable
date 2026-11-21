// Intelligent Strategic AI Player for 8-Ball, 9-Ball, and Pool Club
import { BALL, POCKETS, TABLE } from './constants.js';
import { Vec2, rayCircleIntersection } from './math.js';

export class PoolAI {
    constructor(difficulty = 'pro') {
        this.difficulty = difficulty; // 'easy', 'pro', 'master'
    }

    setDifficulty(diff) {
        this.difficulty = diff;
    }

    // Plan the best shot for AI turn
    planShot(cueBall, balls, rules, cue) {
        const gameType = rules ? rules.gameType : '8ball';

        // 1. Determine candidate target balls based on game rules
        let targetBalls = [];

        if (gameType === '9ball') {
            // In 9-Ball, MUST strike the lowest-numbered ball currently on the table
            const lowestBall = rules.getLowestBall(balls);
            if (lowestBall) {
                targetBalls = [lowestBall];
            } else {
                targetBalls = balls.filter(b => !b.isCueBall && !b.potted && !b.sinking);
            }
        } else if (gameType === 'pool_club') {
            // In Pool Club, all object balls (1-15) are valid targets
            targetBalls = balls.filter(b => !b.isCueBall && !b.potted && !b.sinking);
        } else {
            // 8-Ball mode
            const activePlayer = rules.getActivePlayer();
            const remaining = rules.getRemainingBallsForPlayer(activePlayer, balls);

            if (rules.tableOpen) {
                targetBalls = balls.filter(b => !b.isCueBall && !b.is8Ball && !b.potted && !b.sinking);
            } else if (remaining.length === 0) {
                // Must shoot 8-ball
                const eightBall = balls.find(b => b.is8Ball && !b.potted && !b.sinking);
                if (eightBall) targetBalls = [eightBall];
            } else {
                targetBalls = remaining;
            }

            if (targetBalls.length === 0) {
                targetBalls = balls.filter(b => !b.isCueBall && !b.potted && !b.sinking);
            }
        }

        // 2. In 9-Ball, also evaluate 9-ball combination/carom pot (instant win opportunity!)
        if (gameType === '9ball' && targetBalls.length > 0) {
            const lowestBall = targetBalls[0];
            const nineBall = balls.find(b => b.number === 9 && !b.potted && !b.sinking);
            if (nineBall && nineBall !== lowestBall) {
                for (const pocket of POCKETS) {
                    const combo = this.evaluateCombo(cueBall, lowestBall, nineBall, pocket, balls);
                    if (combo && combo.score > 70) {
                        return {
                            aimAngle: combo.aimAngle,
                            power: combo.recommendedPower,
                            spin: { top: 0.1, side: 0 }
                        };
                    }
                }
            }
        }

        // 3. Evaluate all direct pot combinations (targetBall, pocket)
        let bestCandidate = null;
        let highestScore = -Infinity;

        for (const targetBall of targetBalls) {
            for (const pocket of POCKETS) {
                const evalResult = this.evaluatePot(cueBall, targetBall, pocket, balls);
                if (evalResult && evalResult.score > highestScore) {
                    highestScore = evalResult.score;
                    bestCandidate = evalResult;
                }
            }
        }

        // 4. If a pot is found
        if (bestCandidate) {
            let jitter = 0;
            if (this.difficulty === 'easy') {
                jitter = (Math.random() - 0.5) * 0.055; // ~3 degrees
            } else if (this.difficulty === 'pro') {
                jitter = (Math.random() - 0.5) * 0.012; // ~0.7 degrees
            } else {
                jitter = (Math.random() - 0.5) * 0.002; // Master precision
            }

            const finalAngle = bestCandidate.aimAngle + jitter;
            const powerRatio = Math.min(1.0, Math.max(0.25, bestCandidate.recommendedPower));

            const spin = { top: 0, side: 0 };
            if (this.difficulty === 'master' || this.difficulty === 'pro') {
                if (bestCandidate.cutAngle < 0.3) {
                    spin.top = -0.4; // Draw shot
                } else {
                    spin.top = 0.2; // Follow
                }
            }

            return {
                aimAngle: finalAngle,
                power: powerRatio,
                spin
            };
        }

        // 5. Safety fallback: hit the closest legal ball
        let closestBall = null;
        let minDist = Infinity;
        for (const b of targetBalls) {
            const d = cueBall.pos.distance(b.pos);
            if (d < minDist) {
                minDist = d;
                closestBall = b;
            }
        }

        if (closestBall) {
            const angle = Math.atan2(closestBall.pos.y - cueBall.pos.y, closestBall.pos.x - cueBall.pos.x);
            return {
                aimAngle: angle,
                power: 0.45,
                spin: { top: 0, side: 0 }
            };
        }

        // Default forward break
        return {
            aimAngle: 0,
            power: 0.85,
            spin: { top: 0.5, side: 0 }
        };
    }

    // Evaluate pot feasibility and score
    evaluatePot(cueBall, targetBall, pocket, balls) {
        const pocketPos = new Vec2(pocket.x, pocket.y);
        const toPocket = pocketPos.clone().sub(targetBall.pos);
        const distTargetToPocket = toPocket.length();

        const pocketDir = toPocket.clone().normalize();

        // Check if path from target ball to pocket is clear
        for (const other of balls) {
            if (other === targetBall || other === cueBall || other.potted || other.sinking) continue;
            const t = rayCircleIntersection(targetBall.pos, pocketDir, other.pos, BALL.RADIUS * 2.1);
            if (t !== null && t > 0.5 && t < distTargetToPocket) {
                return null;
            }
        }

        // Ghost ball location: cue ball must hit target ball on opposite side of pocket
        const ghostBallPos = targetBall.pos.clone().sub(pocketDir.clone().scale(BALL.RADIUS * 2));

        // Check if cue ball can reach the ghost ball without colliding
        const cueToGhost = ghostBallPos.clone().sub(cueBall.pos);
        const distCueToGhost = cueToGhost.length();
        const aimDir = cueToGhost.clone().normalize();

        for (const other of balls) {
            if (other === targetBall || other === cueBall || other.potted || other.sinking) continue;
            const t = rayCircleIntersection(cueBall.pos, aimDir, other.pos, BALL.RADIUS * 2.05);
            if (t !== null && t > 0.5 && t < distCueToGhost) {
                return null;
            }
        }

        const dot = aimDir.dot(pocketDir);
        if (dot < 0.25) return null; // Cut angles > 75 deg unmakeable

        const cutAngle = Math.acos(Math.max(-1, Math.min(1, dot)));
        const angleFactor = Math.pow(Math.cos(cutAngle), 2.5);
        const distFactor = 1 / (1 + distTargetToPocket * 0.002 + distCueToGhost * 0.001);

        const score = angleFactor * 100 + distFactor * 40;
        const totalDist = distCueToGhost + distTargetToPocket;
        const recPower = Math.min(0.9, Math.max(0.35, totalDist / 850));

        return {
            targetBall,
            pocket,
            ghostBallPos,
            aimAngle: Math.atan2(aimDir.y, aimDir.x),
            cutAngle,
            score,
            recommendedPower: recPower
        };
    }

    // Evaluate combo shot (Cue -> Ball1 -> Ball2 into Pocket)
    evaluateCombo(cueBall, firstBall, secondBall, pocket, balls) {
        const pocketPos = new Vec2(pocket.x, pocket.y);
        const toPocket = pocketPos.clone().sub(secondBall.pos);
        const dist2ToPocket = toPocket.length();
        const pocketDir = toPocket.clone().normalize();

        // 1. Path from Ball 2 to pocket
        for (const other of balls) {
            if (other === secondBall || other === firstBall || other === cueBall || other.potted || other.sinking) continue;
            const t = rayCircleIntersection(secondBall.pos, pocketDir, other.pos, BALL.RADIUS * 2.1);
            if (t !== null && t > 0.5 && t < dist2ToPocket) return null;
        }

        // 2. Ghost position where Ball 1 strikes Ball 2
        const ghost2Pos = secondBall.pos.clone().sub(pocketDir.clone().scale(BALL.RADIUS * 2));
        const ball1ToGhost2 = ghost2Pos.clone().sub(firstBall.pos);
        const dist1To2 = ball1ToGhost2.length();
        if (dist1To2 > 400) return null; // Combo too far apart

        const dir1To2 = ball1ToGhost2.clone().normalize();

        // 3. Ghost position where Cue strikes Ball 1
        const ghost1Pos = firstBall.pos.clone().sub(dir1To2.clone().scale(BALL.RADIUS * 2));
        const cueToGhost1 = ghost1Pos.clone().sub(cueBall.pos);
        const distCueTo1 = cueToGhost1.length();
        const aimDir = cueToGhost1.clone().normalize();

        // Check path from cue to ball 1
        for (const other of balls) {
            if (other === firstBall || other === secondBall || other === cueBall || other.potted || other.sinking) continue;
            const t = rayCircleIntersection(cueBall.pos, aimDir, other.pos, BALL.RADIUS * 2.05);
            if (t !== null && t > 0.5 && t < distCueTo1) return null;
        }

        const dot = aimDir.dot(dir1To2);
        if (dot < 0.4) return null;

        return {
            aimAngle: Math.atan2(aimDir.y, aimDir.x),
            score: 150, // High priority winning combo!
            recommendedPower: 0.75
        };
    }

    // Best spot for AI ball-in-hand placement
    findBallInHandPosition(balls, rules) {
        let candidates = [];
        if (rules && rules.gameType === '9ball') {
            const lowest = rules.getLowestBall(balls);
            if (lowest) candidates = [lowest];
        } else if (rules && rules.gameType === 'pool_club') {
            candidates = balls.filter(b => !b.isCueBall && !b.potted && !b.sinking);
        } else {
            const activePlayer = rules ? rules.getActivePlayer() : null;
            const targets = (activePlayer && rules) ? rules.getRemainingBallsForPlayer(activePlayer, balls) : [];
            candidates = targets.length > 0 ? targets : balls.filter(b => !b.isCueBall && !b.potted && !b.sinking);
        }

        let bestPos = new Vec2(TABLE.KITCHEN_X, TABLE.CENTER_Y);

        const isKitchenOnly = rules && rules.inHandKitchenOnly;
        const maxPlaceX = isKitchenOnly ? (TABLE.KITCHEN_X - BALL.RADIUS * 1.5) : (TABLE.FELT_RIGHT - BALL.RADIUS * 2.5);
        const minPlaceX = TABLE.FELT_LEFT + BALL.RADIUS * 2.5;
        const minPlaceY = TABLE.FELT_TOP + BALL.RADIUS * 2.5;
        const maxPlaceY = TABLE.FELT_BOTTOM - BALL.RADIUS * 2.5;

        for (const t of candidates) {
            for (const p of POCKETS) {
                const toPocket = new Vec2(p.x - t.pos.x, p.y - t.pos.y).normalize();
                const candidatePos = t.pos.clone().sub(toPocket.scale(85));

                if (candidatePos.x >= minPlaceX && candidatePos.x <= maxPlaceX &&
                    candidatePos.y >= minPlaceY && candidatePos.y <= maxPlaceY) {

                    let overlaps = false;
                    for (const b of balls) {
                        if (b.potted || b.sinking) continue;
                        if (candidatePos.distance(b.pos) < BALL.RADIUS * 2.5) {
                            overlaps = true;
                            break;
                        }
                    }

                    if (!overlaps) {
                        return candidatePos;
                    }
                }
            }
        }

        // Overlap fallback
        let defaultOverlaps = false;
        for (const b of balls) {
            if (b.potted || b.sinking) continue;
            if (bestPos.distance(b.pos) < BALL.RADIUS * 2.5) {
                defaultOverlaps = true;
                break;
            }
        }

        if (defaultOverlaps) {
            for (let offset = -120; offset <= 120; offset += 20) {
                const testY = Math.max(minPlaceY, Math.min(maxPlaceY, TABLE.CENTER_Y + offset));
                const testPos = new Vec2(TABLE.KITCHEN_X, testY);
                let hit = false;
                for (const b of balls) {
                    if (b.potted || b.sinking) continue;
                    if (testPos.distance(b.pos) < BALL.RADIUS * 2.5) {
                        hit = true;
                        break;
                    }
                }
                if (!hit) return testPos;
            }
        }

        return bestPos;
    }
}
