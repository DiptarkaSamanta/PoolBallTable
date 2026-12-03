# 8 Ball Pool Master

A high-fidelity 8 Ball Pool web game inspired by Miniclip's authentic 8 Ball Pool, built with native HTML5 Canvas, Web Audio API, and custom mathematical physics.

🔗 **Play Live:** [https://diptarkasamanta.github.io/PoolBallTable/](https://diptarkasamanta.github.io/PoolBallTable/)

<p align="center">
  <img src="assets/preview.jpg" alt="8 Ball Pool Master Gameplay" width="100%" />
</p>

## 🌟 Key Features

1. **Realistic 3D Sphere Rolling & Ball Rendering:**
   - 3D orientation tracking using unit quaternions.
   - Dynamic rotating stripes, solid colors, and ball numbers that rotate in full 3D as balls roll across the felt.
   - Aramith Pro Cup style red measle dots on the cue ball so topspin, backspin, and sidespin are visibly clear.
   - Photorealistic specular gloss highlights, ambient occlusion, and dynamic contact drop shadows.

2. **Real English & Spin Physics:**
   - **Topspin (Follow):** Speeds forward through the object ball after impact.
   - **Backspin (Draw / Screw):** Momentum transfers to the object ball while sliding friction violently draws the cue ball backwards!
   - **English Sidespin (Left / Right):** Modifies rebound angles off cushions (running english widens angle, reverse/check english tightens angle) and imparts cut throw.
   - Sliding vs. rolling friction transition model.
   - Continuous Collision Detection (CCD) with 8 sub-steps per frame (~600Hz) preventing tunneling at high break speeds.

3. **Trajectory Aiming Guide & Target System:**
   - Primary aim ray from cue ball to ghost ball.
   - Ghost ball indicator showing the exact contact point.
   - Object ball projected line with pocket highlight ring when targeted!
   - Cue ball deflection guideline showing stun tangent modified by topspin/backspin.

4. **10 Distinct Cue Sticks in Pro Shop:**
   - Each cue features custom stats: **Force (Power)**, **Aim (Guideline length)**, **Spin (English multiplier)**, and **Time (Shot clock bonus)**:
     - *Classic Oak* (Standard balanced cue)
     - *Midnight Dragon* (Crimson dragon scale & gold trim)
     - *Galaxy Nebula* (Ultra-long aim guide and cosmic spin)
     - *Royal Sovereign* (24K gold luxury champion cue)
     - *Cyberpunk 2077* (Neon laser calibrated carbon fiber)
     - *Fire Phoenix* (Explosive break power)
     - *Glacier Frost* (Supreme spin control)
     - *Dark Matter* (Void matter energy)
     - *Antigravity Master* (Divine 100/100 stats)

5. **Challenging Game Modes:**
   - **2 Players (Pass & Play):** Local 2-player multiplayer on the same screen.
   - **Player vs AI:** 3 strategic AI difficulties:
     - *Amateur AI:* Casual with human aim jitter.
     - *Pro AI:* Computes cut angles, obstacles, and optimal potting pocket.
     - *Master AI:* Advanced potting, cue deflection planning, and spin position play.

6. **Official 8-Ball Rules Referee:**
   - Break shot (open table).
   - Group assignment (Solids 1-7 vs Stripes 9-15).
   - Ball-in-hand foul mechanics (scratch, wrong ball hit first, no cushion hit).
   - 8-ball endgame rules (early pot = loss, scratch on 8 = loss, clean pot = win).

7. **Zero-Dependency Procedural Audio:**
   - Real-time synthesized cue strikes, phenolic ball collisions, rubber cushion thuds, pocket rattles, foul buzzers, and victory chimes using Web Audio API.

---

## 🚀 How to Play

### Option 1: One-Click Launch (Windows)
Double-click **`play.bat`** in the project folder. It will automatically start the server and open the game in your default browser!

### Option 2: Run via Terminal
```bash
npm start
```
Then visit `http://localhost:3000` in your browser.

### Option 3: Direct Browser Launch
Open [index.html](file:///d:/projects/8ballpool/index.html) directly in any modern browser.

---

## 🎮 Controls

- **Aim:** Drag mouse or touch anywhere on the table felt to rotate cue stick angle.
- **Fine Aim:** Click `◀` / `▶` buttons or use mouse scroll wheel / Left & Right Arrow keys.
- **Power:** Click and drag the vertical power slider on the left downwards to set shot force.
- **Shoot:** Release or click the red **SHOOT** button (or press `Spacebar`).
- **English / Spin:** Drag the red dot inside the cue ball widget in the top right.
- **Ball in Hand:** When a foul occurs, click and drag the cue ball to any legal position on the table.
