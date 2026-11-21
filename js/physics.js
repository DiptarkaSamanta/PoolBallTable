// High-Precision Billiard Physics Engine with English Spin & Continuous Collision Detection
import { TABLE, BALL, POCKETS, PHYSICS } from './constants.js';
import { Vec2, distToSegment } from './math.js';
import { sounds } from './sound.js';

export class PhysicsEngine {
    constructor() {
        this.cushions = [];
        this.initCushions();
        this.collisionEvents = [];
    }

    // Define table cushions with realistic chamfered pocket jaws
    initCushions() {
        const left = TABLE.FELT_LEFT;
        const top = TABLE.FELT_TOP;
        const right = TABLE.FELT_RIGHT;
        const bottom = TABLE.FELT_BOTTOM;
        const midX = left + TABLE.PLAY_WIDTH * 0.5;

        const cornerJaw = 26; // Jaw bevel size for corner pockets
        const sideJaw = 15;   // Jaw bevel size for side pockets

        this.cushions = [
            // Top-Left Rail
            { p1: new Vec2(left + cornerJaw, top), p2: new Vec2(midX - sideJaw, top), normal: new Vec2(0, 1) },
            // Top-Right Rail
            { p1: new Vec2(midX + sideJaw, top), p2: new Vec2(right - cornerJaw, top), normal: new Vec2(0, 1) },
            // Bottom-Left Rail
            { p1: new Vec2(left + cornerJaw, bottom), p2: new Vec2(midX - sideJaw, bottom), normal: new Vec2(0, -1) },
            // Bottom-Right Rail
            { p1: new Vec2(midX + sideJaw, bottom), p2: new Vec2(right - cornerJaw, bottom), normal: new Vec2(0, -1) },
            // Left Rail
            { p1: new Vec2(left, top + cornerJaw), p2: new Vec2(left, bottom - cornerJaw), normal: new Vec2(1, 0) },
            // Right Rail
            { p1: new Vec2(right, top + cornerJaw), p2: new Vec2(right, bottom - cornerJaw), normal: new Vec2(-1, 0) },

            // Pocket Jaw Chamfers (to bounce balls entering off-angle)
            // Top-Left corner jaws
            { p1: new Vec2(left + cornerJaw, top), p2: new Vec2(left + 8, top - 8), normal: new Vec2(-0.707, 0.707) },
            { p1: new Vec2(left, top + cornerJaw), p2: new Vec2(left - 8, top + 8), normal: new Vec2(0.707, -0.707) },

            // Top-Right corner jaws
            { p1: new Vec2(right - cornerJaw, top), p2: new Vec2(right - 8, top - 8), normal: new Vec2(0.707, 0.707) },
            { p1: new Vec2(right, top + cornerJaw), p2: new Vec2(right + 8, top + 8), normal: new Vec2(-0.707, -0.707) },

            // Bottom-Left corner jaws
            { p1: new Vec2(left + cornerJaw, bottom), p2: new Vec2(left + 8, bottom + 8), normal: new Vec2(-0.707, -0.707) },
            { p1: new Vec2(left, bottom - cornerJaw), p2: new Vec2(left - 8, bottom - 8), normal: new Vec2(0.707, 0.707) },

            // Bottom-Right corner jaws
            { p1: new Vec2(right - cornerJaw, bottom), p2: new Vec2(right - 8, bottom + 8), normal: new Vec2(0.707, -0.707) },
            { p1: new Vec2(right, bottom - cornerJaw), p2: new Vec2(right + 8, bottom - 8), normal: new Vec2(-0.707, 0.707) },

            // Top-Center jaws
            { p1: new Vec2(midX - sideJaw, top), p2: new Vec2(midX - sideJaw - 6, top - 10), normal: new Vec2(0.6, 0.8) },
            { p1: new Vec2(midX + sideJaw, top), p2: new Vec2(midX + sideJaw + 6, top - 10), normal: new Vec2(-0.6, 0.8) },

            // Bottom-Center jaws
            { p1: new Vec2(midX - sideJaw, bottom), p2: new Vec2(midX - sideJaw - 6, bottom + 10), normal: new Vec2(0.6, -0.8) },
            { p1: new Vec2(midX + sideJaw, bottom), p2: new Vec2(midX + sideJaw + 6, bottom + 10), normal: new Vec2(-0.6, -0.8) }
        ];
    }

    // Step physics forward with substepping
    step(balls, dt) {
        this.collisionEvents = [];
        const SUB_STEPS = 8;
        const subDt = dt / SUB_STEPS;

        for (let step = 0; step < SUB_STEPS; step++) {
            // 1. Integrate position and update sliding/rolling friction
            for (const ball of balls) {
                if (ball.potted) continue;

                if (ball.sinking) {
                    ball.sinkProgress += subDt * 3.5;
                    if (ball.sinkProgress >= 1.0) {
                        ball.sinking = false;
                        ball.potted = true;
                        ball.vel.set(0, 0);
                    }
                    continue;
                }

                // Check pocket attraction
                this.checkPockets(ball);
                if (ball.sinking) continue;

                // Position update
                ball.pos.x += ball.vel.x * subDt;
                ball.pos.y += ball.vel.y * subDt;

                // Friction & spin physics
                this.applyFrictionAndSpin(ball, subDt);

                // Update 3D orientation
                ball.updateRotation(subDt);
            }

            // 2. Ball-to-ball collisions
            for (let i = 0; i < balls.length; i++) {
                const b1 = balls[i];
                if (b1.potted || b1.sinking) continue;

                for (let j = i + 1; j < balls.length; j++) {
                    const b2 = balls[j];
                    if (b2.potted || b2.sinking) continue;

                    this.resolveBallBallCollision(b1, b2);
                }
            }

            // 3. Ball-to-cushion collisions
            for (const ball of balls) {
                if (ball.potted || ball.sinking) continue;
                this.resolveCushionCollisions(ball);
            }

            // 4. Absolute Table Felt Boundary Safeguard (Prevent balls from escaping the table)
            for (const ball of balls) {
                if (ball.potted || ball.sinking) continue;

                if (ball.pos.x < TABLE.FELT_LEFT || ball.pos.x > TABLE.FELT_RIGHT ||
                    ball.pos.y < TABLE.FELT_TOP || ball.pos.y > TABLE.FELT_BOTTOM) {

                    // Find closest pocket to see if ball flew into pocket jaw cavity
                    let closestPocket = null;
                    let minDist = Infinity;
                    for (const p of POCKETS) {
                        const d = Math.hypot(ball.pos.x - p.x, ball.pos.y - p.y);
                        if (d < minDist) {
                            minDist = d;
                            closestPocket = p;
                        }
                    }

                    // If near a pocket opening, drop it into the pocket cup
                    if (closestPocket && minDist < closestPocket.radius * 2.5) {
                        ball.sinking = true;
                        ball.sinkProgress = 0;
                        ball.sinkTarget = closestPocket;
                        ball.vel.scale(0.1);
                        sounds.playPocketDrop();
                        this.collisionEvents.push({
                            type: 'pocket',
                            ball: ball.number,
                            pocket: closestPocket.id
                        });
                    } else {
                        // Otherwise clamp securely inside felt cushions
                        ball.pos.x = Math.max(TABLE.FELT_LEFT + ball.radius, Math.min(TABLE.FELT_RIGHT - ball.radius, ball.pos.x));
                        ball.pos.y = Math.max(TABLE.FELT_TOP + ball.radius, Math.min(TABLE.FELT_BOTTOM - ball.radius, ball.pos.y));
                        ball.vel.scale(-0.5); // bounce back softly
                    }
                }
            }
        }

        return this.collisionEvents;
    }

    // Uniform natural cloth friction model: ensures consistent shot power whether spinning or centered
    applyFrictionAndSpin(ball, dt) {
        const speed = ball.vel.length();

        if (speed > 5) {
            ball.travelDir.set(ball.vel.x, ball.vel.y).normalize();
        }

        // 1. Natural cloth friction (identical deceleration for center and spin shots)
        if (speed > 0) {
            const friction = PHYSICS.ROLLING_FRICTION;
            const decel = 1 - Math.pow(1 - friction, dt * 60);
            ball.vel.x -= ball.vel.x * decel;
            ball.vel.y -= ball.vel.y * decel;

            if (ball.vel.length() < PHYSICS.STOP_SPEED) {
                ball.vel.set(0, 0);
            }
        }

        // 2. Spin decay on cloth over time
        if (Math.abs(ball.spin.top) > 0.005) {
            ball.spin.top *= Math.pow(0.96, dt * 60);
            if (Math.abs(ball.spin.top) < 0.005) ball.spin.top = 0;
        }

        if (Math.abs(ball.spin.side) > 0.001) {
            ball.spin.side *= Math.pow(PHYSICS.SPIN_DECAY, dt * 60);
            if (Math.abs(ball.spin.side) < 0.001) ball.spin.side = 0;
        }
    }

    // Ball-to-Ball Collision with English Transfer (Throw)
    resolveBallBallCollision(b1, b2) {
        const dx = b2.pos.x - b1.pos.x;
        const dy = b2.pos.y - b1.pos.y;
        const distSq = dx * dx + dy * dy;
        const minDist = b1.radius + b2.radius;

        if (distSq < minDist * minDist && distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            // Normal pointing from b1 to b2
            const nx = dx / dist;
            const ny = dy / dist;

            // Separate overlapping balls
            const overlap = (minDist - dist) * 0.5;
            b1.pos.x -= nx * overlap;
            b1.pos.y -= ny * overlap;
            b2.pos.x += nx * overlap;
            b2.pos.y += ny * overlap;

            // Relative velocity
            const kx = b1.vel.x - b2.vel.x;
            const ky = b1.vel.y - b2.vel.y;
            const p = 2 * (nx * kx + ny * ky) / (b1.mass + b2.mass);

            // Only resolve if moving towards each other
            if (p > 0) {
                const impulse = p * PHYSICS.RESTITUTION_BALL;
                b1.vel.x -= impulse * b2.mass * nx;
                b1.vel.y -= impulse * b2.mass * ny;
                b2.vel.x += impulse * b1.mass * nx;
                b2.vel.y += impulse * b1.mass * ny;

                // Spin Transfer & Cut Throw
                // Tangent vector
                const tx = -ny;
                const ty = nx;
                const relTanVel = (b1.vel.x - b2.vel.x) * tx + (b1.vel.y - b2.vel.y) * ty;

                // Side spin transfers slightly in reverse (gearing effect)
                const spinGearing = 0.25;
                const b1OldSide = b1.spin.side;
                b2.spin.side -= b1OldSide * spinGearing;
                b1.spin.side *= (1 - spinGearing);

                // Cue Ball Draw (Backspin) & Follow (Topspin) Action upon collision
                const cueBall = (b1.number === 0) ? b1 : (b2.number === 0 ? b2 : null);
                if (cueBall && Math.abs(cueBall.spin.top) > 0.05) {
                    const incDir = (cueBall === b1) ? new Vec2(nx, ny) : new Vec2(-nx, -ny);
                    const approach = (cueBall.approachDir && cueBall.approachDir.dot(incDir) > 0.2)
                        ? cueBall.approachDir
                        : incDir;

                    const preImpactSpeed = Math.abs(p);
                    // Controlled, realistic follow & draw bounded by shot power
                    // Never injects excessive explosive speed
                    const maxSpinEffect = Math.min(preImpactSpeed * 0.22, 220);
                    const drawFollowForce = cueBall.spin.top * maxSpinEffect;
                    cueBall.vel.x += approach.x * drawFollowForce;
                    cueBall.vel.y += approach.y * drawFollowForce;

                    // Conserve kinetic energy: cue ball never exceeds its pre-impact speed
                    const postSpeed = cueBall.vel.length();
                    if (postSpeed > preImpactSpeed && postSpeed > 0.001) {
                        cueBall.vel.scale(preImpactSpeed / postSpeed);
                    }

                    cueBall.spin.top *= 0.1; // Energy transferred upon impact
                    cueBall.approachDir = null;
                }

                // Sound effect
                const impactSpeed = Math.abs(p);
                sounds.playBallHit(impactSpeed);

                this.collisionEvents.push({
                    type: 'ball_hit',
                    ballA: b1.number,
                    ballB: b2.number,
                    speed: impactSpeed
                });
            }
        }
    }

    // Ball-to-Cushion Collision with English Reflection Modification
    resolveCushionCollisions(ball) {
        for (const c of this.cushions) {
            const hit = distToSegment(ball.pos, c.p1, c.p2);
            if (hit.dist < ball.radius) {
                // Positional correction
                const penetration = ball.radius - hit.dist;
                ball.pos.x += hit.normal.x * penetration;
                ball.pos.y += hit.normal.y * penetration;

                // Decompose velocity into normal and tangent components
                const vDotN = ball.vel.dot(hit.normal);
                if (vDotN < 0) { // Moving into cushion
                    const vNorm = hit.normal.clone().scale(vDotN);
                    const vTang = ball.vel.clone().sub(vNorm);

                    // Cushion normal restitution
                    const newNorm = vNorm.scale(-PHYSICS.RESTITUTION_CUSHION);

                    // Running English / Side Spin Deflection Effect:
                    // Determine which way the cushion runs relative to ball side spin
                    const tangentDir = new Vec2(-hit.normal.y, hit.normal.x);
                    const tangSpeed = vTang.dot(tangentDir);

                    // Side spin alters the rebound angle naturally without adding free kinetic energy
                    const spinAngleImpulse = ball.spin.side * 0.25 * Math.abs(tangSpeed);
                    const adjustedTangSpeed = (tangSpeed + spinAngleImpulse) * PHYSICS.RESTITUTION_CUSHION;
                    const newTang = tangentDir.scale(adjustedTangSpeed);

                    const incomingSpeed = ball.vel.length();
                    ball.vel = newNorm.add(newTang);

                    // Rebound speed strictly limited by cushion restitution
                    const maxRebound = incomingSpeed * PHYSICS.RESTITUTION_CUSHION;
                    if (ball.vel.length() > maxRebound && ball.vel.length() > 0.001) {
                        ball.vel.normalize().scale(maxRebound);
                    }

                    if (ball.number === 0 && ball.vel.length() > 5) {
                        ball.approachDir = ball.vel.clone().normalize();
                    }

                    // Cushion dampens spin and slightly reverses side spin
                    ball.spin.side *= -0.3;

                    sounds.playCushionBounce(Math.abs(vDotN));

                    this.collisionEvents.push({
                        type: 'cushion_hit',
                        ball: ball.number,
                        speed: Math.abs(vDotN)
                    });
                }
            }
        }
    }

    // Pocket gravitation & drop detection
    checkPockets(ball) {
        for (const p of POCKETS) {
            const dx = ball.pos.x - p.x;
            const dy = ball.pos.y - p.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            // Attractive pull when entering pocket opening
            if (dist < p.radius) {
                // Inward gravity pull
                const pull = (1 - dist / p.radius) * 16;
                ball.vel.x -= (dx / (dist + 0.001)) * pull;
                ball.vel.y -= (dy / (dist + 0.001)) * pull;

                // Threshold for complete drop into pocket cup (expanded to ensure fast balls are captured)
                if (dist < p.radius * 0.95) {
                    ball.sinking = true;
                    ball.sinkProgress = 0;
                    ball.sinkTarget = p;
                    ball.vel.scale(0.15); // Slow down as it drops

                    sounds.playPocketDrop();

                    this.collisionEvents.push({
                        type: 'pocket',
                        ball: ball.number,
                        pocket: p.id
                    });
                    return;
                }
            }
        }
    }

    // Check if all balls on table have come to a complete rest
    allBallsStopped(balls) {
        for (const ball of balls) {
            if (ball.potted) continue;
            if (ball.sinking || ball.vel.lengthSq() > 0.001) {
                return false;
            }
        }
        return true;
    }
}
