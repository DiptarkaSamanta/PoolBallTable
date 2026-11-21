// Procedural Web Audio API Sound Synthesizer for 8 Ball Pool
class SoundSystem {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.volume = 0.8;
    }

    init() {
        if (!this.ctx && typeof window !== 'undefined') {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    // Cue stick hitting cue ball
    playCueShot(powerRatio = 0.5) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(0.01, now);
        gainNode.gain.linearRampToValueAtTime(0.6 * powerRatio * this.volume, now + 0.005);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        // Low body thud of wooden cue
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(260 + powerRatio * 100, now);
        osc.frequency.exponentialRampToValueAtTime(70, now + 0.1);

        // High leather tip impact noise
        const bufferSize = this.ctx.sampleRate * 0.05;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            output[i] = Math.random() * 2 - 1;
        }
        const noise = this.ctx.createBufferSource();
        noise.buffer = noiseBuffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(1400, now);
        noiseFilter.Q.setValueAtTime(3.0, now);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.4 * powerRatio * this.volume, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);

        osc.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        osc.start(now);
        noise.start(now);
        osc.stop(now + 0.12);
        noise.stop(now + 0.05);
    }

    // Ball-to-ball crisp billiard collision
    playBallHit(impactSpeed = 10) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const normSpeed = Math.min(1.0, Math.max(0.08, impactSpeed / 1200));
        const now = this.ctx.currentTime;

        // Primary high harmonic click (phenolic resin ball sound)
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'sine';
        const baseFreq = 2600 + (Math.random() * 200 - 100);
        osc1.frequency.setValueAtTime(baseFreq, now);
        osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.045);

        // Secondary ring
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(baseFreq * 1.5, now);
        osc2.frequency.exponentialRampToValueAtTime(baseFreq * 0.8, now + 0.035);

        const gainNode = this.ctx.createGain();
        const maxVol = Math.min(1.0, 0.15 + normSpeed * 0.7) * this.volume;
        gainNode.gain.setValueAtTime(maxVol, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.065);
        osc2.stop(now + 0.065);
    }

    // Ball hitting rubber cushion
    playCushionBounce(impactSpeed = 10) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const normSpeed = Math.min(1.0, Math.max(0.1, impactSpeed / 800));
        const now = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.08);

        const gainNode = this.ctx.createGain();
        gainNode.gain.setValueAtTime(0.35 * normSpeed * this.volume, now);
        gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        osc.connect(gainNode);
        gainNode.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.085);
    }

    // Ball dropping into pocket
    playPocketDrop() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        
        // Initial cup impact
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.18);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.5 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        // Sub rattle
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(180, now + 0.05);
        osc2.frequency.exponentialRampToValueAtTime(80, now + 0.2);

        const gain2 = this.ctx.createGain();
        gain2.gain.setValueAtTime(0.3 * this.volume, now + 0.05);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc2.connect(gain2);
        gain2.connect(this.ctx.destination);

        osc.start(now);
        osc2.start(now + 0.05);
        osc.stop(now + 0.23);
        osc2.stop(now + 0.25);
    }

    // Cue chalk sound
    playChalk() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const bufferSize = this.ctx.sampleRate * 0.15;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.sin(i / 15);
        }

        const source = this.ctx.createBufferSource();
        source.buffer = buffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(2400, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.2 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        source.start(now);
        source.stop(now + 0.15);
    }

    playEquip() {
        this.playChalk();
    }

    // Foul whistle / alert buzzer
    playFoul() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.setValueAtTime(140, now + 0.12);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.3);
    }

    // Victory fanfare
    playWin() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.12);

            gain.gain.setValueAtTime(0, now + idx * 0.12);
            gain.gain.linearRampToValueAtTime(0.4 * this.volume, now + idx * 0.12 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.45);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + idx * 0.12);
            osc.stop(now + idx * 0.12 + 0.5);
        });
    }
}

export const sounds = new SoundSystem();
