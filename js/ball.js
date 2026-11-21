// Realistic 3D-Look Billiard Ball with 3D Rolling Physics & Dynamic Lighting
import { BALL, TABLE } from './constants.js';
import { Vec2, Quaternion } from './math.js';

export class Ball {
    constructor(number, x = 0, y = 0) {
        this.number = number;
        this.pos = new Vec2(x, y);
        this.vel = new Vec2(0, 0);
        this.radius = BALL.RADIUS;
        this.mass = BALL.MASS;

        // Ball classification
        this.isCueBall = (number === 0);
        this.is8Ball = (number === 8);
        this.isSolid = (number >= 1 && number <= 7);
        this.isStripe = (number >= 9 && number <= 15);
        this.color = BALL.COLORS[number] || '#ffffff';

        // Spin parameters
        this.spin = {
            top: 0,      // Forward / Draw spin (+1 follow, -1 draw)
            side: 0      // English / Side spin (+1 right, -1 left)
        };
        this.travelDir = new Vec2(1, 0);

        // 3D orientation quaternion for realistic tumbling / rolling
        this.quat = new Quaternion();
        // Give each object ball an initial random 3D orientation
        if (!this.isCueBall) {
            const rx = (Math.random() - 0.5) * Math.PI;
            const ry = (Math.random() - 0.5) * Math.PI;
            const rz = (Math.random() - 0.5) * Math.PI;
            const qx = new Quaternion().setFromAxisAngle(1, 0, 0, rx);
            const qy = new Quaternion().setFromAxisAngle(0, 1, 0, ry);
            const qz = new Quaternion().setFromAxisAngle(0, 0, 1, rz);
            this.quat.multiply(qx).multiply(qy).multiply(qz);
        }

        // State flags
        this.potted = false;
        this.sinking = false;
        this.sinkProgress = 0;
        this.sinkTarget = null;
        this.inHand = false;
    }

    reset(x, y) {
        this.pos.set(x, y);
        this.vel.set(0, 0);
        this.spin.top = 0;
        this.spin.side = 0;
        this.potted = false;
        this.sinking = false;
        this.sinkProgress = 0;
        this.sinkTarget = null;
        this.inHand = false;
    }

    // Update 3D orientation based on 2D velocity and side spin
    updateRotation(dt) {
        const speed = this.vel.length();
        if (speed < 0.01 && Math.abs(this.spin.side) < 0.01) return;

        // Linear rolling generates rotation perpendicular to movement vector
        if (speed > 0.01) {
            const axisX = -this.vel.y / speed;
            const axisY = this.vel.x / speed;
            const angle = (speed * dt) / this.radius;
            const rollQuat = new Quaternion().setFromAxisAngle(axisX, axisY, 0, angle);
            this.quat = rollQuat.multiply(this.quat);
        }

        // Side spin creates rotation around vertical Z axis (towards camera)
        if (Math.abs(this.spin.side) > 0.01) {
            const zAngle = this.spin.side * 14 * dt;
            const spinQuat = new Quaternion().setFromAxisAngle(0, 0, 1, zAngle);
            this.quat = spinQuat.multiply(this.quat);
        }

        this.quat.normalize();
    }

    // Render ball with 3D sphere shading, rotating stripe/numbers, and dynamic shadow
    render(ctx, options = {}) {
        if (this.potted && !this.sinking) return;

        ctx.save();

        let renderRadius = this.radius;
        let alpha = options.dimmed ? 0.38 : 1.0;
        let renderX = this.pos.x;
        let renderY = this.pos.y;
        const highlight = options.highlight || false;

        // Sinking animation into pocket
        if (this.sinking && this.sinkTarget) {
            renderRadius *= Math.max(0.01, 1 - this.sinkProgress * 0.7);
            alpha *= Math.max(0, 1 - this.sinkProgress);
            renderX = this.pos.x + (this.sinkTarget.x - this.pos.x) * this.sinkProgress * 0.5;
            renderY = this.pos.y + (this.sinkTarget.y - this.pos.y) * this.sinkProgress * 0.5;
        }

        ctx.globalAlpha = alpha;

        // 0. Highlight Beacon Halo on Felt (for "Highlight My Balls")
        if (highlight && !this.sinking && !this.potted) {
            const pulse = (Math.sin(Date.now() * 0.007) + 1) * 0.5;
            ctx.save();
            ctx.strokeStyle = this.is8Ball ? '#ffeb3b' : '#00ffcc';
            ctx.shadowColor = this.is8Ball ? '#ffeb3b' : '#00ffcc';
            ctx.shadowBlur = 12 + pulse * 6;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(renderX, renderY, renderRadius + 4 + pulse * 2.5, 0, Math.PI * 2);
            ctx.stroke();

            // Floating target chevron marker above the ball
            ctx.fillStyle = this.is8Ball ? '#ffeb3b' : '#00ffcc';
            const markerY = renderY - renderRadius - 8 - pulse * 3;
            ctx.beginPath();
            ctx.moveTo(renderX, markerY + 4);
            ctx.lineTo(renderX - 4.5, markerY - 2);
            ctx.lineTo(renderX - 2, markerY - 2);
            ctx.lineTo(renderX, markerY);
            ctx.lineTo(renderX + 2, markerY - 2);
            ctx.lineTo(renderX + 4.5, markerY - 2);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // 1. Realistic Drop Shadow
        if (!this.sinking) {
            const shadowOffset = 4;
            const shadowGrad = ctx.createRadialGradient(
                renderX + shadowOffset * 0.5, renderY + shadowOffset * 0.7, renderRadius * 0.4,
                renderX + shadowOffset * 0.5, renderY + shadowOffset * 0.7, renderRadius * 1.25
            );
            shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
            shadowGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.2)');
            shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

            ctx.fillStyle = shadowGrad;
            ctx.beginPath();
            ctx.ellipse(renderX + shadowOffset * 0.5, renderY + shadowOffset * 0.7, renderRadius * 1.15, renderRadius * 0.95, 0.3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Clip to ball circle for 3D sphere texture rendering
        ctx.beginPath();
        ctx.arc(renderX, renderY, renderRadius, 0, Math.PI * 2);
        ctx.save();
        ctx.clip();

        // 2. Base Ball Surface
        if (this.isCueBall) {
            ctx.fillStyle = '#fdfdfd';
            ctx.fill();
        } else if (this.isSolid || this.is8Ball) {
            ctx.fillStyle = this.color;
            ctx.fill();
        } else if (this.isStripe) {
            // White base for striped ball
            ctx.fillStyle = '#f8f8f8';
            ctx.fill();

            // Render 3D rotating stripe band
            this.renderStripeBand(ctx, renderX, renderY, renderRadius);
        }

        // 3. Render 3D Number Badges / Cue Ball Measle Dots
        if (this.isCueBall) {
            this.renderMeasleDots(ctx, renderX, renderY, renderRadius);
        } else {
            this.renderNumberBadges(ctx, renderX, renderY, renderRadius);
        }

        // 4. Photorealistic 3D Sphere Shading Overlay
        // Diffuse & ambient depth
        const sphereGrad = ctx.createRadialGradient(
            renderX - renderRadius * 0.3, renderY - renderRadius * 0.35, renderRadius * 0.1,
            renderX, renderY, renderRadius
        );
        sphereGrad.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
        sphereGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
        sphereGrad.addColorStop(0.85, 'rgba(0, 0, 0, 0.2)');
        sphereGrad.addColorStop(1, 'rgba(0, 0, 0, 0.75)');

        ctx.fillStyle = sphereGrad;
        ctx.beginPath();
        ctx.arc(renderX, renderY, renderRadius, 0, Math.PI * 2);
        ctx.fill();

        // High gloss specular highlight
        const glossGrad = ctx.createRadialGradient(
            renderX - renderRadius * 0.35, renderY - renderRadius * 0.4, 0,
            renderX - renderRadius * 0.35, renderY - renderRadius * 0.4, renderRadius * 0.45
        );
        glossGrad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        glossGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.4)');
        glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.fillStyle = glossGrad;
        ctx.beginPath();
        ctx.arc(renderX - renderRadius * 0.35, renderY - renderRadius * 0.4, renderRadius * 0.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore(); // Restore clip

        // Subtle dark rim outline
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(renderX, renderY, renderRadius, 0, Math.PI * 2);
        ctx.stroke();

        // In-hand pulsing indicator
        if (this.inHand) {
            ctx.strokeStyle = '#00ffcc';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(renderX, renderY, renderRadius + 4, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.restore();
    }

    // Render 3D rotating stripe band for balls 9-15
    renderStripeBand(ctx, cx, cy, r) {
        // Normal vector of the stripe equator in 3D
        const normal = this.quat.rotateVector(0, 0, 1);
        
        ctx.fillStyle = this.color;

        // Draw multiple parallel discs across the sphere equator for seamless 3D stripe band
        const stripeWidth = 0.55; // fraction of sphere
        const steps = 14;
        ctx.beginPath();

        for (let i = -steps; i <= steps; i++) {
            const h = (i / steps) * stripeWidth;
            // Cross-section circle at distance h along normal
            const sliceRadius = Math.sqrt(Math.max(0, 1 - h * h)) * r;
            const sliceCenterDist = h * r;
            const sliceX = cx + normal.x * sliceCenterDist;
            const sliceY = cy + normal.y * sliceCenterDist;

            // Project 3D circle perpendicular to normal onto 2D
            const tilt = Math.acos(Math.max(-1, Math.min(1, normal.z)));
            const angle = Math.atan2(normal.y, normal.x);

            ctx.save();
            ctx.translate(sliceX, sliceY);
            ctx.rotate(angle);
            ctx.beginPath();
            const rx = Math.max(0.1, sliceRadius * Math.abs(Math.cos(tilt)));
            const ry = Math.max(0.1, sliceRadius);
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    // Render 3D number badges (front facing)
    renderNumberBadges(ctx, cx, cy, r) {
        // Two badges at opposite poles (X-axis: (1,0,0) and (-1,0,0))
        const poles = [
            this.quat.rotateVector(1, 0, 0),
            this.quat.rotateVector(-1, 0, 0)
        ];

        for (const p of poles) {
            if (p.z > 0.05) { // Visible on front facing hemisphere
                const badgeR = r * 0.44;
                const badgeX = cx + p.x * r * 0.85;
                const badgeY = cy + p.y * r * 0.85;

                // Perspective flattening
                const zScale = Math.max(0.15, p.z);
                const rotAngle = Math.atan2(p.y, p.x);

                ctx.save();
                ctx.translate(badgeX, badgeY);
                ctx.rotate(rotAngle);
                ctx.scale(zScale, 1.0);

                // White circle background
                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
                ctx.fill();

                // Number text
                ctx.fillStyle = '#111111';
                ctx.font = `bold ${Math.round(badgeR * 1.15)}px "Trebuchet MS", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(this.number.toString(), 0, 0.5);

                // Underline for 6 and 9 to distinguish
                if (this.number === 6 || this.number === 9) {
                    ctx.fillRect(-badgeR * 0.4, badgeR * 0.45, badgeR * 0.8, badgeR * 0.15);
                }

                ctx.restore();
            }
        }
    }

    // Cue ball measle dots (Aramith Pro Cup style red dots)
    renderMeasleDots(ctx, cx, cy, r) {
        // 6 dots along 3 primary coordinate axes
        const dotDirs = [
            [1, 0, 0], [-1, 0, 0],
            [0, 1, 0], [0, -1, 0],
            [0, 0, 1], [0, 0, -1]
        ];

        for (const dir of dotDirs) {
            const p = this.quat.rotateVector(dir[0], dir[1], dir[2]);
            if (p.z > 0.05) {
                const dotX = cx + p.x * r * 0.9;
                const dotY = cy + p.y * r * 0.9;
                const dotR = r * 0.14 * (0.6 + p.z * 0.4);

                ctx.fillStyle = '#d91e18';
                ctx.beginPath();
                ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
}
