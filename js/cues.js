// Cue Stick Catalog with Stats, Custom Skins, and Procedural Rendering

export const CUES = [
    {
        id: 'standard',
        name: 'Classic Oak',
        tier: 'Standard',
        price: 0,
        unlocked: true,
        stats: {
            force: 60,
            aim: 35,     // Short reach
            spin: 50,
            time: 0
        },
        bounces: 0,
        followLine: 'Short (120px)',
        whiteBallGuide: '50px Basic Roll',
        targetBallGuide: '120px Straight Follow',
        colors: {
            tip: '#222',
            ferrule: '#f5f5dc',
            shaft: '#d4a373',
            collar: '#8b5a2b',
            butt: '#5c4033',
            wrap: '#332211',
            accent: '#d4af37'
        },
        glow: null,
        description: 'Reliable, well-balanced handcrafted natural oak wood cue with short follow line.'
    },
    {
        id: 'midnight_dragon',
        name: 'Midnight Dragon',
        tier: 'Epic',
        price: 1500,
        unlocked: true,
        stats: {
            force: 80,
            aim: 50,     // Medium reach
            spin: 70,
            time: 3
        },
        bounces: 0,
        followLine: 'Medium (220px)',
        whiteBallGuide: '80px Clean Deflection',
        targetBallGuide: '220px Medium Follow',
        colors: {
            tip: '#ff1144',
            ferrule: '#333333',
            shaft: '#1e2022',
            collar: '#d4af37',
            butt: '#780016',
            wrap: '#111111',
            accent: '#ff2a55'
        },
        glow: 'rgba(255, 30, 70, 0.45)',
        description: 'Forged in black dragon scales with sharp crimson flames and medium follow reach.'
    },
    {
        id: 'cyber_neon',
        name: 'Cyberpunk 2077',
        tier: 'Epic',
        price: 2800,
        unlocked: true,
        stats: {
            force: 82,
            aim: 62,     // Long reach
            spin: 75,
            time: 4
        },
        bounces: 0,
        followLine: 'Long (320px)',
        whiteBallGuide: '130px Neon Trajectory',
        targetBallGuide: '320px Long Follow',
        colors: {
            tip: '#00f0ff',
            ferrule: '#0a0a14',
            shaft: '#16192b',
            collar: '#ff0055',
            butt: '#0f172a',
            wrap: '#05050d',
            accent: '#00f0ff'
        },
        glow: 'rgba(0, 240, 255, 0.6)',
        description: 'High-tech carbon composite with holographic neon laser calibration and extended reach.'
    },
    {
        id: 'glacier_frost',
        name: 'Glacier Frost',
        tier: 'Epic',
        price: 3000,
        unlocked: true,
        stats: {
            force: 75,
            aim: 72,     // Extended reach
            spin: 96,
            time: 5
        },
        bounces: 0,
        followLine: 'Extended (440px)',
        whiteBallGuide: '180px Spin English Guide',
        targetBallGuide: '440px Extended Follow',
        colors: {
            tip: '#38bdf8',
            ferrule: '#f0f9ff',
            shaft: '#bae6fd',
            collar: '#0284c7',
            butt: '#0369a1',
            wrap: '#0c4a6e',
            accent: '#7dd3fc'
        },
        glow: 'rgba(56, 189, 248, 0.55)',
        description: 'Unmatched cue ball english spin control with crisp diamond feedback and extended follow line.'
    },
    {
        id: 'royal_golden',
        name: 'Royal Sovereign',
        tier: 'Luxury',
        price: 5000,
        unlocked: true,
        stats: {
            force: 88,
            aim: 80,     // Very Long reach
            spin: 80,
            time: 6
        },
        bounces: 0,
        followLine: 'Very Long (560px)',
        whiteBallGuide: '240px Ivory Precision',
        targetBallGuide: '560px Precision Follow',
        colors: {
            tip: '#d4af37',
            ferrule: '#ffffff',
            shaft: '#fef3c7',
            collar: '#b45309',
            butt: '#78350f',
            wrap: '#1e293b',
            accent: '#fbbf24'
        },
        glow: 'rgba(251, 191, 36, 0.5)',
        description: 'Decorated with 24K gold inlay and polished ivory shaft for champions with very long follow line.'
    },
    {
        id: 'fire_phoenix',
        name: 'Fire Phoenix',
        tier: 'Legendary',
        price: 4200,
        unlocked: true,
        stats: {
            force: 95,
            aim: 88,     // 750px reach
            spin: 85,
            time: 5
        },
        bounces: 1,      // 1 Wall Bounce prediction!
        followLine: '750px + Wall Bounce Bank 💥',
        whiteBallGuide: '320px Flame Rebound 🔥',
        targetBallGuide: '750px + 1 Wall Bounce 💥',
        colors: {
            tip: '#ff4500',
            ferrule: '#451a03',
            shaft: '#9a3412',
            collar: '#f97316',
            butt: '#431407',
            wrap: '#18181b',
            accent: '#fbbf24'
        },
        glow: 'rgba(255, 69, 0, 0.65)',
        description: 'Crushes the rack with fire power and projects ball trajectory through cushion wall bounces!'
    },
    {
        id: 'galaxy_nebula',
        name: 'Galaxy Nebula',
        tier: 'Legendary',
        price: 5500,
        unlocked: true,
        stats: {
            force: 85,
            aim: 93,     // 1000px reach
            spin: 90,
            time: 6
        },
        bounces: 1,      // 1 Wall Bounce prediction!
        followLine: '1000px + Cosmic Wall Bank 🌌',
        whiteBallGuide: '420px Cosmic Rebound 🌌',
        targetBallGuide: '1000px + 1 Wall Bounce 🌌',
        colors: {
            tip: '#a855f7',
            ferrule: '#3b0764',
            shaft: '#1e1b4b',
            collar: '#ec4899',
            butt: '#2e1065',
            wrap: '#0f172a',
            accent: '#c084fc'
        },
        glow: 'rgba(168, 85, 247, 0.55)',
        description: 'Harnesses cosmic gravitational pull with 1000px reach and wall cushion bounce trajectory.'
    },
    {
        id: 'dark_matter',
        name: 'Dark Matter',
        tier: 'Mythic',
        price: 7500,
        unlocked: true,
        stats: {
            force: 94,
            aim: 97,     // 1350px reach
            spin: 92,
            time: 8
        },
        bounces: 2,      // 2 Wall Bounces prediction!
        followLine: '1350px + Double Wall Bank 🔮',
        whiteBallGuide: '550px + Cushion Bank 🔮',
        targetBallGuide: '1350px + 2 Wall Bounces + Carom 🔮',
        colors: {
            tip: '#9333ea',
            ferrule: '#18181b',
            shaft: '#09090b',
            collar: '#581c87',
            butt: '#020617',
            wrap: '#1e1b4b',
            accent: '#a855f7'
        },
        glow: 'rgba(147, 51, 234, 0.7)',
        description: 'Dark matter vortex energies predicting complex double cushion rebound trajectories.'
    },
    {
        id: 'antigravity_master',
        name: 'Antigravity Master',
        tier: 'Divine',
        price: 10000,
        unlocked: true,
        stats: {
            force: 100,
            aim: 100,    // Full Table reach (1800px)
            spin: 100,
            time: 10
        },
        bounces: 3,      // Multi-Wall Bounces prediction!
        followLine: 'MAX REACH (1800px) + Multi-Wall Bank ⚡️',
        whiteBallGuide: '750px Laser Full-Bank ⚡️',
        targetBallGuide: '1800px + 3 Wall Bounces Laser Carom ⚡️',
        colors: {
            tip: '#00ffcc',
            ferrule: '#ffffff',
            shaft: '#1e293b',
            collar: '#38bdf8',
            butt: '#0f172a',
            wrap: '#111827',
            accent: '#38ef7d'
        },
        glow: 'rgba(0, 255, 204, 0.8)',
        description: 'The ultimate master cue. Limitless full-table reach with multi-wall bank laser prediction.'
    }
];

export function getCueById(id) {
    return CUES.find(c => c.id === id) || CUES[0];
}

// Procedural rendering of the cue stick in canvas
export function drawCueStick(ctx, cue, cueBallPos, aimAngle, pullDistance = 0) {
    ctx.save();
    ctx.translate(cueBallPos.x, cueBallPos.y);
    ctx.rotate(aimAngle);

    const tipOffset = 18 + pullDistance;
    const shaftLength = 260;
    const buttLength = 110;
    const totalLength = shaftLength + buttLength;

    if (cue.glow) {
        ctx.shadowColor = cue.glow;
        ctx.shadowBlur = 14;
    }

    // Draw Shaft (tapered cylinder: from 3px tip to 6.5px joint)
    const shaftGrad = ctx.createLinearGradient(-tipOffset, 0, -tipOffset - shaftLength, 0);
    shaftGrad.addColorStop(0, cue.colors.ferrule);
    shaftGrad.addColorStop(0.04, cue.colors.shaft);
    shaftGrad.addColorStop(0.9, cue.colors.shaft);
    shaftGrad.addColorStop(1, cue.colors.collar);

    ctx.fillStyle = shaftGrad;
    ctx.beginPath();
    ctx.moveTo(-tipOffset - 4, -1.8);
    ctx.lineTo(-tipOffset - shaftLength, -3.2);
    ctx.lineTo(-tipOffset - shaftLength, 3.2);
    ctx.lineTo(-tipOffset - 4, 1.8);
    ctx.closePath();
    ctx.fill();

    // Cue Tip
    ctx.fillStyle = cue.colors.tip;
    ctx.beginPath();
    ctx.moveTo(-tipOffset, -1.5);
    ctx.lineTo(-tipOffset - 4, -1.8);
    ctx.lineTo(-tipOffset - 4, 1.8);
    ctx.lineTo(-tipOffset, 1.5);
    ctx.closePath();
    ctx.fill();

    // Joint / Collar Ring
    ctx.fillStyle = cue.colors.accent;
    ctx.fillRect(-tipOffset - shaftLength - 3, -3.4, 6, 6.8);

    // Butt Section (tapered from 6.5px to 8.5px)
    const buttGrad = ctx.createLinearGradient(-tipOffset - shaftLength, 0, -tipOffset - totalLength, 0);
    buttGrad.addColorStop(0, cue.colors.collar);
    buttGrad.addColorStop(0.3, cue.colors.butt);
    buttGrad.addColorStop(0.6, cue.colors.wrap);
    buttGrad.addColorStop(1, cue.colors.butt);

    ctx.fillStyle = buttGrad;
    ctx.beginPath();
    ctx.moveTo(-tipOffset - shaftLength, -3.2);
    ctx.lineTo(-tipOffset - totalLength, -4.6);
    ctx.lineTo(-tipOffset - totalLength, 4.6);
    ctx.lineTo(-tipOffset - shaftLength, 3.2);
    ctx.closePath();
    ctx.fill();

    // Grip Wrap Texture Bands
    ctx.fillStyle = cue.colors.accent;
    for (let i = 0; i < 4; i++) {
        const xPos = -tipOffset - shaftLength - 35 - i * 18;
        ctx.fillRect(xPos, -4.0, 2.5, 8.0);
    }

    // Bumper at end of butt
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(-tipOffset - totalLength - 2, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}
