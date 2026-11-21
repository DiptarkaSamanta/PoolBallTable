// Table and Game Constants for 8 Ball Pool
export const TABLE = {
    // Inner felt dimensions (2:1 aspect ratio)
    PLAY_WIDTH: 1000,
    PLAY_HEIGHT: 500,
    
    // Cushion thickness & frame borders
    CUSHION_DEPTH: 28,
    FRAME_BORDER: 35,
    
    // Overall canvas virtual resolution
    get WIDTH() { return this.PLAY_WIDTH + 2 * (this.CUSHION_DEPTH + this.FRAME_BORDER); }, // 1126
    get HEIGHT() { return this.PLAY_HEIGHT + 2 * (this.CUSHION_DEPTH + this.FRAME_BORDER); }, // 626
    
    // Inner felt boundaries in virtual coordinates
    get FELT_LEFT() { return this.CUSHION_DEPTH + this.FRAME_BORDER; },
    get FELT_TOP() { return this.CUSHION_DEPTH + this.FRAME_BORDER; },
    get FELT_RIGHT() { return this.FELT_LEFT + this.PLAY_WIDTH; },
    get FELT_BOTTOM() { return this.FELT_TOP + this.PLAY_HEIGHT; },

    // Baulk / Head string (kitchen line)
    get KITCHEN_X() { return this.FELT_LEFT + this.PLAY_WIDTH * 0.25; },
    // Apex of rack
    get RACK_APEX_X() { return this.FELT_LEFT + this.PLAY_WIDTH * 0.73; },
    get CENTER_Y() { return this.FELT_TOP + this.PLAY_HEIGHT * 0.5; }
};

export const BALL = {
    RADIUS: 14,
    MASS: 1.0,
    // Colors for the 16 balls
    COLORS: {
        0: '#ffffff',       // Cue ball
        1: '#ffd100',       // 1: Solid Yellow
        2: '#0051ba',       // 2: Solid Blue
        3: '#d91e18',       // 3: Solid Red
        4: '#663399',       // 4: Solid Purple
        5: '#ff7700',       // 5: Solid Orange
        6: '#008542',       // 6: Solid Green
        7: '#7b1113',       // 7: Solid Maroon/Burgundy
        8: '#111111',       // 8: Solid Black (8-ball)
        9: '#ffd100',       // 9: Stripe Yellow
        10: '#0051ba',      // 10: Stripe Blue
        11: '#d91e18',      // 11: Stripe Red
        12: '#663399',      // 12: Stripe Purple
        13: '#ff7700',      // 13: Stripe Orange
        14: '#008542',      // 14: Stripe Green
        15: '#7b1113'       // 15: Stripe Maroon
    }
};

export const POCKETS = [
    // Corner pockets (slightly larger radius for playability, chamfered cushions)
    { id: 0, x: TABLE.FELT_LEFT + 2, y: TABLE.FELT_TOP + 2, radius: 26, name: 'Top-Left' },
    { id: 1, x: TABLE.FELT_LEFT + TABLE.PLAY_WIDTH * 0.5, y: TABLE.FELT_TOP - 4, radius: 23, name: 'Top-Center' },
    { id: 2, x: TABLE.FELT_RIGHT - 2, y: TABLE.FELT_TOP + 2, radius: 26, name: 'Top-Right' },
    { id: 3, x: TABLE.FELT_LEFT + 2, y: TABLE.FELT_BOTTOM - 2, radius: 26, name: 'Bottom-Left' },
    { id: 4, x: TABLE.FELT_LEFT + TABLE.PLAY_WIDTH * 0.5, y: TABLE.FELT_BOTTOM + 4, radius: 23, name: 'Bottom-Center' },
    { id: 5, x: TABLE.FELT_RIGHT - 2, y: TABLE.FELT_BOTTOM - 2, radius: 26, name: 'Bottom-Right' }
];

export const PHYSICS = {
    TIME_STEP: 1 / 120, // 120Hz substepping for high-precision CCD
    RESTITUTION_BALL: 0.94,
    RESTITUTION_CUSHION: 0.78,
    ROLLING_FRICTION: 0.009,  // Realistic smooth rolling deceleration
    SLIDING_FRICTION: 0.015,  // Kinetic friction when spinning/sliding (preserves shot power!)
    SPIN_DECAY: 0.985,        // Side spin dampening
    STOP_SPEED: 4.0,          // Below this speed, ball snaps to zero
    MAX_SHOT_POWER: 2200,     // Maximum cue impulse velocity (scaled for 1000px table)
    CUSHION_SPIN_FACTOR: 0.35 // Running/check english deflection multiplier
};
