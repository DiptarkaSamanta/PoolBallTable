// Trajectory Aiming Guide Engine with Multi-Segment Wall Bounces & Secondary Ball Carom Predictions
import { BALL, TABLE, POCKETS } from './constants.js';
import { Vec2, rayCircleIntersection } from './math.js';

export class AimingSystem {
    constructor() {
        this.targetedPocket = null;
    }

    // Dynamic follow line length computation strictly increasing cue by cue
    getFollowLineLength(cue) {
        if (!cue) return 120;
        const id = cue.id;
        if (id === 'antigravity_master') return 1800; // Full table multi-bank reach
        if (id === 'dark_matter') return 1350;        // Double wall bank reach
        if (id === 'galaxy_nebula') return 1000;      // Cosmic wall bank reach
        if (id === 'fire_phoenix') return 750;        // Wall bounce bank reach
        if (id === 'royal_golden') return 560;
        if (id === 'glacier_frost') return 440;
        if (id === 'cyber_neon') return 320;
        if (id === 'midnight_dragon') return 220;
        return 120; // Standard cue
    }

    // Number of cushion wall bounces predicted by this cue
    getMaxBounces(cue) {
        if (!cue) return 0;
        const id = cue.id;
        if (id === 'antigravity_master') return 3; // Triple wall bank
        if (id === 'dark_matter') return 2;        // Double wall bank
        if (id === 'galaxy_nebula') return 1;      // 1 wall bounce
        if (id === 'fire_phoenix') return 1;       // 1 wall bounce
        return 0;                                  // Lower cues stop at wall
    }

    // Dynamic cue ball (white ball) deflection follow marker length strictly increasing by cue rarity
    getCueBallDeflectionLength(cue) {
        if (!cue) return 60;
        const id = cue.id;
        if (id === 'antigravity_master') return 750; // Full table laser deflection
        if (id === 'dark_matter') return 550;        // Void deflection + bank
        if (id === 'galaxy_nebula') return 420;      // Cosmic deflection
        if (id === 'fire_phoenix') return 320;       // Flame deflection
        if (id === 'royal_golden') return 240;       // Ivory precision
        if (id === 'glacier_frost') return 180;      // Spin english guide
        if (id === 'cyber_neon') return 130;        // Neon trajectory
        if (id === 'midnight_dragon') return 80;     // Clean deflection
        return 50;                                  // Classic Oak
    }

    // Calculate ray intersection with the 4 cushion wall planes for ball center
    intersectCushion(origin, dir) {
        const left = TABLE.FELT_LEFT + BALL.RADIUS;
        const right = TABLE.FELT_RIGHT - BALL.RADIUS;
        const top = TABLE.FELT_TOP + BALL.RADIUS;
        const bottom = TABLE.FELT_BOTTOM - BALL.RADIUS;

        let closestT = Infinity;
        let bestNormal = null;

        // Top cushion (y = top, normal (0, 1))
        if (dir.y < -0.0001) {
            const t = (top - origin.y) / dir.y;
            if (t > 0.5 && t < closestT) {
                const hx = origin.x + dir.x * t;
                if (hx >= left - 15 && hx <= right + 15) {
                    closestT = t;
                    bestNormal = new Vec2(0, 1);
                }
            }
        }
        // Bottom cushion (y = bottom, normal (0, -1))
        if (dir.y > 0.0001) {
            const t = (bottom - origin.y) / dir.y;
            if (t > 0.5 && t < closestT) {
                const hx = origin.x + dir.x * t;
                if (hx >= left - 15 && hx <= right + 15) {
                    closestT = t;
                    bestNormal = new Vec2(0, -1);
                }
            }
        }
        // Left cushion (x = left, normal (1, 0))
        if (dir.x < -0.0001) {
            const t = (left - origin.x) / dir.x;
            if (t > 0.5 && t < closestT) {
                const hy = origin.y + dir.y * t;
                if (hy >= top - 15 && hy <= bottom + 15) {
                    closestT = t;
                    bestNormal = new Vec2(1, 0);
                }
            }
        }
        // Right cushion (x = right, normal (-1, 0))
        if (dir.x > 0.0001) {
            const t = (right - origin.x) / dir.x;
            if (t > 0.5 && t < closestT) {
                const hy = origin.y + dir.y * t;
                if (hy >= top - 15 && hy <= bottom + 15) {
                    closestT = t;
                    bestNormal = new Vec2(-1, 0);
                }
            }
        }

        if (closestT < Infinity && bestNormal) {
            const hitPoint = origin.clone().add(dir.clone().scale(closestT));
            hitPoint.x = Math.max(left, Math.min(right, hitPoint.x));
            hitPoint.y = Math.max(top, Math.min(bottom, hitPoint.y));
            return { t: closestT, hitPoint, normal: bestNormal };
        }
        return null;
    }

    // Check if a ray segment lines up with any pocket
    checkPocketTarget(start, dir, maxDist, result) {
        for (const p of POCKETS) {
            const toPocket = new Vec2(p.x - start.x, p.y - start.y);
            const dist = toPocket.length();
            if (dist > 5 && dist <= maxDist + 40) {
                const dot = toPocket.normalize().dot(dir);
                if (dot > 0.996) {
                    result.pocketTarget = p;
                    this.targetedPocket = p;
                    break;
                }
            }
        }
    }

    calculateAim(cueBall, aimAngle, balls, cue, spin = { top: 0, side: 0 }) {
        this.targetedPocket = null;
        if (!cueBall || cueBall.potted) return null;

        const aimDir = new Vec2(Math.cos(aimAngle), Math.sin(aimAngle));
        const cueStat = cue ? (cue.stats.aim || 50) : 50;
        const maxPrimaryDistance = cueStat >= 100 ? 1800 : 1200;

        // Find nearest object ball along aim line
        let closestDist = Infinity;
        let hitBall = null;

        for (const ball of balls) {
            if (ball.isCueBall || ball.potted || ball.sinking) continue;

            const t = rayCircleIntersection(cueBall.pos, aimDir, ball.pos, BALL.RADIUS * 2);
            if (t !== null && t > 0.1 && t < closestDist) {
                closestDist = t;
                hitBall = ball;
            }
        }

        const isAntigravity = cue && cue.id === 'antigravity_master';
        const isDarkMatter = cue && cue.id === 'dark_matter';
        const isWallPredictor = cue && (cue.id === 'fire_phoenix' || cue.id === 'galaxy_nebula' || isDarkMatter || isAntigravity);

        const result = {
            cueBallStart: cueBall.pos.clone(),
            hitPoint: null,
            primaryPath: null,
            ghostBallPos: null,
            hitBall: null,
            objectBallPath: null,
            secondaryBallPath: null,
            cueBallDeflection: null,
            pocketTarget: null,
            isMaxTier: isAntigravity,
            isDarkMatter: isDarkMatter,
            cue: cue
        };

        if (hitBall && closestDist < maxPrimaryDistance) {
            // ==========================================
            // CASE 1: CUE BALL STRIKES AN OBJECT BALL
            // ==========================================
            const ghostPos = cueBall.pos.clone().add(aimDir.clone().scale(closestDist));
            result.ghostBallPos = ghostPos;
            result.hitPoint = ghostPos.clone();
            result.hitBall = hitBall;

            // Collision normal from ghost ball center to object ball center
            const collisionNormal = hitBall.pos.clone().sub(ghostPos).normalize();
            
            const followLineLen = this.getFollowLineLength(cue);
            const maxBounces = this.getMaxBounces(cue);

            // Trace primary object ball path (with wall bounces!)
            const segments = [];
            const bouncePoints = [];
            let currOrigin = hitBall.pos.clone();
            let currDir = collisionNormal.clone();
            let remainingLen = followLineLen;
            let bouncesLeft = maxBounces;

            let secondaryHit = null;

            while (remainingLen > 10) {
                // Check cushion intersection for target ball
                const cushionHit = this.intersectCushion(currOrigin, currDir);

                // Check if target ball hits another object ball before cushion (ALL CUES - NO BALLS IGNORED!)
                let secBall = null;
                let closestSecT = Infinity;
                if (!secondaryHit) {
                    for (const b of balls) {
                        if (b.isCueBall || b === hitBall || b.potted || b.sinking) continue;
                        const tSec = rayCircleIntersection(currOrigin, currDir, b.pos, BALL.RADIUS * 2);
                        if (tSec !== null && tSec > 1.0 && tSec < remainingLen && tSec < closestSecT) {
                            closestSecT = tSec;
                            secBall = b;
                        }
                    }
                }

                if (secBall && closestSecT < (cushionHit ? cushionHit.t : Infinity)) {
                    // Target ball collides with secondary ball!
                    const ghost2Pos = currOrigin.clone().add(currDir.clone().scale(closestSecT));
                    segments.push({
                        start: currOrigin.clone(),
                        end: ghost2Pos.clone(),
                        dir: currDir.clone(),
                        length: closestSecT,
                        isBounce: segments.length > 0
                    });

                    // Secondary collision normal
                    const normal2 = secBall.pos.clone().sub(ghost2Pos).normalize();
                    let secReach = Math.min(remainingLen - closestSecT, followLineLen * 0.75);
                    if (isAntigravity) secReach = Math.max(secReach, 1000);
                    else if (isDarkMatter) secReach = Math.max(secReach, 650);
                    else if (cue && (cue.id === 'galaxy_nebula' || cue.id === 'fire_phoenix')) secReach = Math.max(secReach, 450);
                    else secReach = Math.max(secReach, 140);

                    // Secondary ball path segments (also bounces on higher rarity cues!)
                    const secSegments = [];
                    const secBounces = [];
                    let secOrigin = secBall.pos.clone();
                    let secDir = normal2.clone();
                    let secRemaining = secReach;
                    let secBouncesLeft = isAntigravity ? 2 : (isDarkMatter ? 1 : (isWallPredictor ? 1 : 0));

                    while (secRemaining > 10) {
                        const cushionHit2 = this.intersectCushion(secOrigin, secDir);
                        if (cushionHit2 && cushionHit2.t < secRemaining && secBouncesLeft > 0) {
                            secSegments.push({
                                start: secOrigin.clone(),
                                end: cushionHit2.hitPoint.clone(),
                                dir: secDir.clone(),
                                length: cushionHit2.t,
                                isBounce: secSegments.length > 0
                            });
                            secBounces.push(cushionHit2.hitPoint.clone());
                            this.checkPocketTarget(secOrigin, secDir, cushionHit2.t, result);

                            const dot = secDir.dot(cushionHit2.normal);
                            secDir = secDir.clone().sub(cushionHit2.normal.clone().scale(2 * dot)).normalize();
                            secRemaining -= cushionHit2.t;
                            secOrigin = cushionHit2.hitPoint.clone();
                            secBouncesLeft--;
                        } else {
                            const segLen2 = cushionHit2 ? Math.min(secRemaining, cushionHit2.t) : secRemaining;
                            const secEnd = secOrigin.clone().add(secDir.clone().scale(segLen2));
                            secSegments.push({
                                start: secOrigin.clone(),
                                end: secEnd,
                                dir: secDir.clone(),
                                length: segLen2,
                                isBounce: secSegments.length > 0
                            });
                            this.checkPocketTarget(secOrigin, secDir, segLen2, result);
                            break;
                        }
                    }

                    // Target ball deflection off secondary ball
                    const tangent2 = normal2.perpendicular();
                    if (tangent2.dot(currDir) < 0) tangent2.scale(-1);
                    const deflectEnd = ghost2Pos.clone().add(tangent2.scale(80));

                    secondaryHit = {
                        hitBall: secBall,
                        ghostPos: ghost2Pos,
                        segments: secSegments,
                        bouncePoints: secBounces,
                        deflection: {
                            start: ghost2Pos.clone(),
                            end: deflectEnd
                        }
                    };
                    result.secondaryBallPath = secondaryHit;
                    break; // Target ball path completes at secondary collision
                } else if (cushionHit && cushionHit.t < remainingLen && bouncesLeft > 0) {
                    segments.push({
                        start: currOrigin.clone(),
                        end: cushionHit.hitPoint.clone(),
                        dir: currDir.clone(),
                        length: cushionHit.t,
                        isBounce: segments.length > 0
                    });
                    bouncePoints.push(cushionHit.hitPoint.clone());
                    this.checkPocketTarget(currOrigin, currDir, cushionHit.t, result);

                    const dot = currDir.dot(cushionHit.normal);
                    currDir = currDir.clone().sub(cushionHit.normal.clone().scale(2 * dot)).normalize();
                    remainingLen -= cushionHit.t;
                    currOrigin = cushionHit.hitPoint.clone();
                    bouncesLeft--;
                } else {
                    const segLen = cushionHit ? Math.min(remainingLen, cushionHit.t) : remainingLen;
                    const endPoint = currOrigin.clone().add(currDir.clone().scale(segLen));
                    segments.push({
                        start: currOrigin.clone(),
                        end: endPoint,
                        dir: currDir.clone(),
                        length: segLen,
                        isBounce: segments.length > 0
                    });
                    this.checkPocketTarget(currOrigin, currDir, segLen, result);
                    break;
                }
            }

            const lastSeg = segments[segments.length - 1];
            result.objectBallPath = {
                segments,
                bouncePoints,
                start: hitBall.pos.clone(),
                end: lastSeg ? lastSeg.end : hitBall.pos.clone(),
                dir: lastSeg ? lastSeg.dir : collisionNormal.clone(),
                totalLength: followLineLen,
                hasBounce: bouncePoints.length > 0
            };

            // ==========================================
            // FEATURE 1: WHITE BALL (CUE BALL) DIRECTION MARKER - SCALES WITH CUE RARITY
            // ==========================================
            const tangent = collisionNormal.perpendicular();
            if (tangent.dot(aimDir) < 0) {
                tangent.scale(-1);
            }

            const spinStat = cue ? (cue.stats.spin || 50) : 50;
            const spinEffect = (spin.top || 0) * (spinStat / 100);
            const cueDeflectDir = tangent.clone().add(aimDir.clone().scale(spinEffect * 0.75)).normalize();

            const cueDeflectLen = this.getCueBallDeflectionLength(cue);

            // Cue ball deflection path with cushion rebounds for high-tier cues
            const cueDeflectSegments = [];
            let currDeflectOrigin = ghostPos.clone();
            let currDeflectDir = cueDeflectDir.clone();
            let deflectRemaining = cueDeflectLen;
            let deflectBounces = (isAntigravity || isDarkMatter || (cue && (cue.id === 'galaxy_nebula' || cue.id === 'fire_phoenix'))) ? 1 : 0;

            while (deflectRemaining > 10) {
                const deflCushion = this.intersectCushion(currDeflectOrigin, currDeflectDir);
                if (deflCushion && deflCushion.t < deflectRemaining && deflectBounces > 0) {
                    cueDeflectSegments.push({
                        start: currDeflectOrigin.clone(),
                        end: deflCushion.hitPoint.clone(),
                        dir: currDeflectDir.clone(),
                        length: deflCushion.t,
                        isBounce: cueDeflectSegments.length > 0
                    });
                    const dot = currDeflectDir.dot(deflCushion.normal);
                    currDeflectDir = currDeflectDir.clone().sub(deflCushion.normal.clone().scale(2 * dot)).normalize();
                    deflectRemaining -= deflCushion.t;
                    currDeflectOrigin = deflCushion.hitPoint.clone();
                    deflectBounces--;
                } else {
                    const segL = deflCushion ? Math.min(deflectRemaining, deflCushion.t) : deflectRemaining;
                    const endP = currDeflectOrigin.clone().add(currDeflectDir.clone().scale(segL));
                    cueDeflectSegments.push({
                        start: currDeflectOrigin.clone(),
                        end: endP,
                        dir: currDeflectDir.clone(),
                        length: segL,
                        isBounce: cueDeflectSegments.length > 0
                    });
                    break;
                }
            }

            result.cueBallDeflection = {
                start: ghostPos.clone(),
                end: cueDeflectSegments[cueDeflectSegments.length - 1] ? cueDeflectSegments[cueDeflectSegments.length - 1].end : ghostPos.clone(),
                segments: cueDeflectSegments,
                length: cueDeflectLen
            };

        } else {
            // ==========================================
            // CASE 2: DIRECT CUSHION WALL AIM (NO OBJECT BALL HIT DIRECTLY)
            // User requested: "all of the cues must show the marking path if i dont hit the ball only hit the wall according to their range"
            // ==========================================
            const followLineLen = this.getFollowLineLength(cue);
            const maxBounces = this.getMaxBounces(cue);

            const primarySegments = [];
            const primaryBounces = [];
            
            // First cushion intersection for cue ball
            const firstCushion = this.intersectCushion(cueBall.pos, aimDir);
            
            if (firstCushion) {
                // Segment 1: from cue ball to first cushion hit
                primarySegments.push({
                    start: cueBall.pos.clone(),
                    end: firstCushion.hitPoint.clone(),
                    dir: aimDir.clone(),
                    length: firstCushion.t,
                    isBounce: false
                });
                primaryBounces.push(firstCushion.hitPoint.clone());
                this.checkPocketTarget(cueBall.pos, aimDir, firstCushion.t, result);

                // Reflection off first cushion
                const dot = aimDir.dot(firstCushion.normal);
                let currDir = aimDir.clone().sub(firstCushion.normal.clone().scale(2 * dot)).normalize();
                let currOrigin = firstCushion.hitPoint.clone();
                let remainingLen = followLineLen;
                let bouncesLeft = maxBounces;

                while (remainingLen > 10) {
                    const cushionHit = this.intersectCushion(currOrigin, currDir);

                    // Check if kick shot hits an object ball on this rebound
                    let kickBall = null;
                    let closestKickT = Infinity;
                    for (const b of balls) {
                        if (b.isCueBall || b.potted || b.sinking) continue;
                        const tKick = rayCircleIntersection(currOrigin, currDir, b.pos, BALL.RADIUS * 2);
                        if (tKick !== null && tKick > 1.0 && tKick < remainingLen && tKick < closestKickT) {
                            closestKickT = tKick;
                            kickBall = b;
                        }
                    }

                    if (kickBall && closestKickT < (cushionHit ? cushionHit.t : Infinity)) {
                        // Cue ball strikes kickBall on rebound!
                        const ghostKickPos = currOrigin.clone().add(currDir.clone().scale(closestKickT));
                        primarySegments.push({
                            start: currOrigin.clone(),
                            end: ghostKickPos.clone(),
                            dir: currDir.clone(),
                            length: closestKickT,
                            isBounce: true
                        });

                        result.ghostBallPos = ghostKickPos.clone();
                        result.hitBall = kickBall;
                        result.hitPoint = ghostKickPos.clone();

                        // Trace kick target ball path
                        const collisionNormal = kickBall.pos.clone().sub(ghostKickPos).normalize();
                        const kickObjLen = Math.min(remainingLen - closestKickT + 200, followLineLen);
                        const kickBouncesAllowed = bouncesLeft;

                        const objSegments = [];
                        const objBounces = [];
                        let objOrigin = kickBall.pos.clone();
                        let objDir = collisionNormal.clone();
                        let objRemaining = kickObjLen;
                        let objBouncesLeft = kickBouncesAllowed;

                        while (objRemaining > 10) {
                            const objCushion = this.intersectCushion(objOrigin, objDir);
                            if (objCushion && objCushion.t < objRemaining && objBouncesLeft > 0) {
                                objSegments.push({
                                    start: objOrigin.clone(),
                                    end: objCushion.hitPoint.clone(),
                                    dir: objDir.clone(),
                                    length: objCushion.t,
                                    isBounce: objSegments.length > 0
                                });
                                objBounces.push(objCushion.hitPoint.clone());
                                this.checkPocketTarget(objOrigin, objDir, objCushion.t, result);

                                const d = objDir.dot(objCushion.normal);
                                objDir = objDir.clone().sub(objCushion.normal.clone().scale(2 * d)).normalize();
                                objRemaining -= objCushion.t;
                                objOrigin = objCushion.hitPoint.clone();
                                objBouncesLeft--;
                            } else {
                                const segLen = objCushion ? Math.min(objRemaining, objCushion.t) : objRemaining;
                                const endP = objOrigin.clone().add(objDir.clone().scale(segLen));
                                objSegments.push({
                                    start: objOrigin.clone(),
                                    end: endP,
                                    dir: objDir.clone(),
                                    length: segLen,
                                    isBounce: objSegments.length > 0
                                });
                                this.checkPocketTarget(objOrigin, objDir, segLen, result);
                                break;
                            }
                        }

                        result.objectBallPath = {
                            segments: objSegments,
                            bouncePoints: objBounces,
                            start: kickBall.pos.clone(),
                            end: objSegments[objSegments.length - 1] ? objSegments[objSegments.length - 1].end : kickBall.pos.clone(),
                            dir: collisionNormal.clone(),
                            totalLength: kickObjLen,
                            hasBounce: objBounces.length > 0
                        };

                        // Cue ball deflection off kickBall
                        const tangent = collisionNormal.perpendicular();
                        if (tangent.dot(currDir) < 0) tangent.scale(-1);
                        result.cueBallDeflection = {
                            start: ghostKickPos.clone(),
                            end: ghostKickPos.clone().add(tangent.scale(70))
                        };

                        break; // Kick shot hit resolved
                    } else if (cushionHit && cushionHit.t < remainingLen && bouncesLeft > 0) {
                        // Bounces off another cushion!
                        primarySegments.push({
                            start: currOrigin.clone(),
                            end: cushionHit.hitPoint.clone(),
                            dir: currDir.clone(),
                            length: cushionHit.t,
                            isBounce: true
                        });
                        primaryBounces.push(cushionHit.hitPoint.clone());
                        this.checkPocketTarget(currOrigin, currDir, cushionHit.t, result);

                        const d = currDir.dot(cushionHit.normal);
                        currDir = currDir.clone().sub(cushionHit.normal.clone().scale(2 * d)).normalize();
                        remainingLen -= cushionHit.t;
                        currOrigin = cushionHit.hitPoint.clone();
                        bouncesLeft--;
                    } else {
                        // Traverses remaining length
                        const segLen = cushionHit ? Math.min(remainingLen, cushionHit.t) : remainingLen;
                        const endP = currOrigin.clone().add(currDir.clone().scale(segLen));
                        primarySegments.push({
                            start: currOrigin.clone(),
                            end: endP,
                            dir: currDir.clone(),
                            length: segLen,
                            isBounce: true
                        });
                        this.checkPocketTarget(currOrigin, currDir, segLen, result);
                        break;
                    }
                }

                result.primaryPath = {
                    segments: primarySegments,
                    bouncePoints: primaryBounces
                };
                const firstSeg = primarySegments[0];
                result.hitPoint = firstSeg ? firstSeg.end : cueBall.pos.clone().add(aimDir.clone().scale(400));
            } else {
                // Failsafe straight line
                const endP = cueBall.pos.clone().add(aimDir.clone().scale(followLineLen));
                result.primaryPath = {
                    segments: [{ start: cueBall.pos.clone(), end: endP, dir: aimDir.clone(), length: followLineLen, isBounce: false }],
                    bouncePoints: []
                };
                result.hitPoint = endP;
            }
        }

        return result;
    }

    render(ctx, aimData, cue) {
        if (!aimData) return;

        ctx.save();
        const isMaxTier = aimData.isMaxTier;
        const isDarkMatter = aimData.isDarkMatter;
        const cueGlow = cue && cue.glow ? cue.glow : null;
        const cueAccent = cue && cue.colors ? cue.colors.accent : '#00ffcc';
        const isWallPredictor = cue && (cue.id === 'fire_phoenix' || cue.id === 'galaxy_nebula' || isDarkMatter || isMaxTier);

        // ==========================================
        // 1. PRIMARY AIM LINE (OR DIRECT CUSHION WALL BOUNCE PATH)
        // ==========================================
        if (aimData.primaryPath && aimData.primaryPath.segments) {
            // Direct cushion kick shot!
            aimData.primaryPath.segments.forEach((seg, sIdx) => {
                ctx.save();
                ctx.setLineDash(seg.isBounce ? [8, 4] : [7, 4]);
                ctx.strokeStyle = isMaxTier ? (seg.isBounce ? '#ff00aa' : '#00ffcc') : (seg.isBounce ? '#ffe600' : 'rgba(255, 255, 255, 0.9)');
                ctx.lineWidth = seg.isBounce ? 2.2 : 2.0;

                if (isMaxTier || isWallPredictor) {
                    ctx.shadowColor = cueGlow || '#00ffcc';
                    ctx.shadowBlur = 8;
                }

                ctx.beginPath();
                ctx.moveTo(seg.start.x, seg.start.y);
                ctx.lineTo(seg.end.x, seg.end.y);
                ctx.stroke();
                ctx.restore();
            });

            // Sparkle on cushion wall hit points
            if (aimData.primaryPath.bouncePoints) {
                aimData.primaryPath.bouncePoints.forEach(bp => {
                    ctx.save();
                    ctx.fillStyle = '#ffffff';
                    ctx.shadowColor = cueAccent;
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    ctx.arc(bp.x, bp.y, 4.0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                });
            }

        } else if (aimData.hitPoint) {
            // Straight aim from cue ball to ghost ball
            ctx.save();
            if (isMaxTier) {
                ctx.shadowColor = '#00ffcc';
                ctx.shadowBlur = 10;
                ctx.setLineDash([8, 4]);
                ctx.strokeStyle = '#00ffcc';
                ctx.lineWidth = 2.4;
            } else if (isWallPredictor) {
                ctx.shadowColor = cueGlow || 'rgba(255, 235, 59, 0.4)';
                ctx.shadowBlur = 6;
                ctx.setLineDash([7, 4]);
                ctx.strokeStyle = cueAccent || 'rgba(255, 255, 255, 0.9)';
                ctx.lineWidth = 2.0;
            } else {
                ctx.setLineDash([6, 5]);
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
                ctx.lineWidth = 1.8;
            }

            ctx.beginPath();
            ctx.moveTo(aimData.cueBallStart.x, aimData.cueBallStart.y);
            ctx.lineTo(aimData.hitPoint.x, aimData.hitPoint.y);
            ctx.stroke();
            ctx.restore();
        }

        // ==========================================
        // 2. GHOST BALL INDICATOR
        // ==========================================
        if (aimData.ghostBallPos) {
            ctx.save();
            ctx.setLineDash([]);
            if (isMaxTier) {
                ctx.strokeStyle = '#00ffcc';
                ctx.fillStyle = 'rgba(0, 255, 204, 0.2)';
                ctx.shadowColor = '#00ffcc';
                ctx.shadowBlur = 12;
            } else if (isWallPredictor) {
                ctx.strokeStyle = cueAccent;
                ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
                ctx.shadowColor = cueGlow || cueAccent;
                ctx.shadowBlur = 8;
            } else {
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
                ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
            }
            ctx.lineWidth = 1.8;

            ctx.beginPath();
            ctx.arc(aimData.ghostBallPos.x, aimData.ghostBallPos.y, BALL.RADIUS, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Center target pip
            ctx.fillStyle = isMaxTier ? '#00ffcc' : '#ffffff';
            ctx.beginPath();
            ctx.arc(aimData.ghostBallPos.x, aimData.ghostBallPos.y, 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // ==========================================
            // 3. TARGET BALL PATH (WITH WALL BOUNCES)
            // ==========================================
            if (aimData.objectBallPath && aimData.objectBallPath.segments) {
                const isTargeted = !!aimData.pocketTarget;
                const segments = aimData.objectBallPath.segments;

                segments.forEach((seg, sIdx) => {
                    ctx.save();
                    if (isMaxTier) {
                        ctx.shadowColor = isTargeted ? '#38ef7d' : '#00ffcc';
                        ctx.shadowBlur = 12;
                        ctx.setLineDash(isTargeted ? [] : [10, 5]);
                        ctx.strokeStyle = isTargeted ? '#38ef7d' : (seg.isBounce ? '#ff00aa' : '#00ffcc');
                        ctx.lineWidth = isTargeted ? 3.0 : 2.4;
                    } else if (isWallPredictor) {
                        ctx.shadowColor = cueGlow || '#ffaa00';
                        ctx.shadowBlur = 8;
                        ctx.setLineDash(isTargeted ? [] : [8, 4]);
                        ctx.strokeStyle = isTargeted ? '#00ffcc' : (seg.isBounce ? '#ffea00' : cueAccent);
                        ctx.lineWidth = isTargeted ? 2.6 : 2.1;
                    } else {
                        ctx.setLineDash(isTargeted ? [] : [5, 4]);
                        ctx.strokeStyle = isTargeted ? '#00ffcc' : 'rgba(255, 235, 59, 0.85)';
                        ctx.lineWidth = isTargeted ? 2.2 : 1.8;
                    }

                    ctx.beginPath();
                    ctx.moveTo(seg.start.x, seg.start.y);
                    ctx.lineTo(seg.end.x, seg.end.y);
                    ctx.stroke();

                    // Laser Pulse Dots
                    if (isWallPredictor || isMaxTier) {
                        const segDist = seg.start.distance(seg.end);
                        const step = 80;
                        const pulseOffset = (Date.now() * 0.08) % step;
                        ctx.fillStyle = '#ffffff';
                        for (let d = pulseOffset; d < segDist; d += step) {
                            const px = seg.start.x + seg.dir.x * d;
                            const py = seg.start.y + seg.dir.y * d;
                            ctx.beginPath();
                            ctx.arc(px, py, 2.0, 0, Math.PI * 2);
                            ctx.fill();
                        }
                    }
                    ctx.restore();
                });

                // Cushion wall bounce points
                if (aimData.objectBallPath.bouncePoints) {
                    aimData.objectBallPath.bouncePoints.forEach(bp => {
                        ctx.save();
                        ctx.shadowColor = cueAccent || '#ffeb3b';
                        ctx.shadowBlur = 12;
                        ctx.fillStyle = '#ffffff';
                        ctx.strokeStyle = cueAccent || '#ffeb3b';
                        ctx.lineWidth = 2.0;

                        ctx.beginPath();
                        ctx.arc(bp.x, bp.y, 4.5, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                        ctx.restore();
                    });
                }

                // Target end pip
                const finalEnd = aimData.objectBallPath.end;
                ctx.save();
                ctx.beginPath();
                ctx.arc(finalEnd.x, finalEnd.y, isMaxTier ? 5.0 : 3.8, 0, Math.PI * 2);
                ctx.fillStyle = isTargeted ? '#00ffcc' : (isMaxTier ? '#38ef7d' : (cueAccent || '#ffe600'));
                if (isMaxTier || isWallPredictor) {
                    ctx.shadowColor = isTargeted ? '#00ffcc' : '#38ef7d';
                    ctx.shadowBlur = 10;
                }
                ctx.fill();
                ctx.restore();
            }

            // ==========================================
            // 4. SECONDARY BALL PATH (ANTIGRAVITY MASTER & DARK MATTER CAROM PREDICTION!)
            // ==========================================
            if (aimData.secondaryBallPath) {
                const sec = aimData.secondaryBallPath;

                // Secondary Ghost Ball on impact with ball 2
                ctx.save();
                ctx.setLineDash([]);
                ctx.strokeStyle = isMaxTier ? '#ff00aa' : '#ff9900';
                ctx.fillStyle = 'rgba(255, 0, 170, 0.2)';
                ctx.lineWidth = 1.8;
                ctx.shadowColor = isMaxTier ? '#ff00aa' : '#ff9900';
                ctx.shadowBlur = 10;
                ctx.beginPath();
                ctx.arc(sec.ghostPos.x, sec.ghostPos.y, BALL.RADIUS, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();

                // Secondary Ball Travel Segments
                sec.segments.forEach((seg, sIdx) => {
                    ctx.save();
                    ctx.shadowColor = isMaxTier ? '#ff00aa' : '#ff9900';
                    ctx.shadowBlur = 10;
                    ctx.setLineDash([8, 4]);
                    ctx.strokeStyle = isMaxTier ? (seg.isBounce ? '#00ffcc' : '#ff00aa') : '#ff9900';
                    ctx.lineWidth = 2.4;

                    ctx.beginPath();
                    ctx.moveTo(seg.start.x, seg.start.y);
                    ctx.lineTo(seg.end.x, seg.end.y);
                    ctx.stroke();
                    ctx.restore();
                });

                // Secondary Ball Wall Bounces
                if (sec.bouncePoints) {
                    sec.bouncePoints.forEach(bp => {
                        ctx.save();
                        ctx.fillStyle = '#ffffff';
                        ctx.strokeStyle = '#ff00aa';
                        ctx.lineWidth = 2.0;
                        ctx.shadowColor = '#ff00aa';
                        ctx.shadowBlur = 10;
                        ctx.beginPath();
                        ctx.arc(bp.x, bp.y, 4.0, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                        ctx.restore();
                    });
                }

                // First Ball Deflection after hitting second ball
                if (sec.deflection) {
                    ctx.save();
                    ctx.setLineDash([4, 4]);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
                    ctx.lineWidth = 1.6;
                    ctx.beginPath();
                    ctx.moveTo(sec.deflection.start.x, sec.deflection.start.y);
                    ctx.lineTo(sec.deflection.end.x, sec.deflection.end.y);
                    ctx.stroke();
                    ctx.restore();
                }
            }

            // ==========================================
            // 5. CUE BALL (WHITE BALL) DIRECTION MARKER
            // ==========================================
            if (aimData.cueBallDeflection) {
                const defl = aimData.cueBallDeflection;
                const segments = defl.segments || [{ start: defl.start, end: defl.end, isBounce: false }];

                segments.forEach(seg => {
                    ctx.save();
                    ctx.setLineDash(seg.isBounce ? [6, 4] : [5, 4]);
                    ctx.strokeStyle = isMaxTier ? 'rgba(0, 255, 204, 0.95)' : (isDarkMatter ? 'rgba(192, 132, 252, 0.9)' : (isWallPredictor ? 'rgba(255, 235, 59, 0.9)' : 'rgba(255, 255, 255, 0.85)'));
                    ctx.lineWidth = isMaxTier ? 2.4 : 1.9;
                    if (isMaxTier || isDarkMatter || isWallPredictor) {
                        ctx.shadowColor = cueGlow || '#00ffcc';
                        ctx.shadowBlur = 8;
                    }

                    ctx.beginPath();
                    ctx.moveTo(seg.start.x, seg.start.y);
                    ctx.lineTo(seg.end.x, seg.end.y);
                    ctx.stroke();
                    ctx.restore();
                });

                // Ghost white ball pip at the end of the cue ball deflection
                const lastDefl = segments[segments.length - 1];
                if (lastDefl) {
                    ctx.save();
                    ctx.fillStyle = '#ffffff';
                    ctx.strokeStyle = isMaxTier ? '#00ffcc' : (cueAccent || '#ffffff');
                    ctx.lineWidth = 1.6;
                    ctx.shadowColor = cueGlow || '#ffffff';
                    ctx.shadowBlur = 6;
                    ctx.beginPath();
                    ctx.arc(lastDefl.end.x, lastDefl.end.y, 3.8, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                }
            }
        }

        // ==========================================
        // 6. POCKET HIGHLIGHT RING IF ON TARGET (WORKS ON BANK & COMBOS!)
        // ==========================================
        if (aimData.pocketTarget) {
            const p = aimData.pocketTarget;
            const pulse = (Math.sin(Date.now() * 0.008) + 1) * 0.5;
            
            ctx.save();
            ctx.shadowColor = '#00ffcc';
            ctx.shadowBlur = isMaxTier ? 22 : 15;
            ctx.strokeStyle = '#00ffcc';
            ctx.lineWidth = isMaxTier ? 4 : 3;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius + 3 + pulse * (isMaxTier ? 6 : 4), 0, Math.PI * 2);
            ctx.stroke();

            if (isMaxTier) {
                ctx.beginPath();
                ctx.moveTo(p.x - 10, p.y);
                ctx.lineTo(p.x + 10, p.y);
                ctx.moveTo(p.x, p.y - 10);
                ctx.lineTo(p.x, p.y + 10);
                ctx.stroke();
            }
            ctx.restore();
        }

        ctx.restore();
    }
}
