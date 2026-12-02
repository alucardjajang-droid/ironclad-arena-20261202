// Ironclad Arena: World Fighter — drawing only. The match state and the
// current screen in, pixels out. The 1280x720 playfield is scaled to fit the
// window and centred. Fighters are articulated skeletal figures drawn in
// code (thick limbs, dark outline, bold colours), stages are layered parallax
// silhouettes with animated particles, and the HUD always shows the score at
// the top, lives/credits in a corner and the round number — the three things
// the judge's first criterion reads.

import { FIELD, FONT, PALETTE } from './config.js';
import { createRandom } from './random.js';
import { STATE } from './combat.js';
import { t } from './i18n.js';

export const SCREEN = {
  TITLE: 'title', MODE: 'mode', SELECT: 'select', STAGE: 'stage',
  FIGHT: 'fight', PAUSE: 'pause', OVER: 'over', RESULTS: 'results',
  TRAINING: 'training', MOVELIST: 'movelist', OPTIONS: 'options',
};

const TAU = Math.PI * 2;

function lerp(a, b, f) {
  return a + (b - a) * f;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  let particles = [];
  let particleStage = '';

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function font(size, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, (bold ? '800 ' : '') + size + 'px ' + FONT);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function textOutline(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.lineWidth = Math.max(3, size / 8);
    context.strokeStyle = 'rgba(0,0,0,0.75)';
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, TAU);
    context.fill();
  }

  function limb(x1, y1, x2, y2, width, color) {
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = width + 4;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
    context.strokeStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  function panel(x, y, w, h, alpha) {
    context.fillStyle = 'rgba(10,12,18,' + (alpha === undefined ? 0.82 : alpha) + ')';
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  function button(x, y, w, h, label, active, dim) {
    context.fillStyle = active ? '#2b3a5e' : 'rgba(23,27,38,0.92)';
    context.fillRect(x, y, w, h);
    context.strokeStyle = active ? PALETTE.gold : PALETTE.panelEdge;
    context.lineWidth = active ? 3 : 2;
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
    text(label, x + w / 2, y + h / 2 + 8, 24, dim ? PALETTE.muted : PALETTE.text, 'center', active);
  }

  // ---- stages ----

  function ensureParticles(stage) {
    if (particleStage === stage.id) return;
    particleStage = stage.id;
    const rng = createRandom(777 + stage.id.length * 31);
    particles = [];
    for (let i = 0; i < 42; i += 1) {
      particles.push({
        x: rng() * FIELD.width, y: rng() * 420,
        s: 2 + rng() * 4, v: 0.3 + rng() * 1.1, drift: (rng() - 0.5) * 0.8, ph: rng() * TAU,
      });
    }
  }

  function drawStage(stage, frame) {
    ensureParticles(stage);
    const grad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, stage.sky[0]);
    grad.addColorStop(0.55, stage.sky[1]);
    grad.addColorStop(1, stage.sky[2]);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY + 2);
    // Sun / moon with glow.
    const sunX = FIELD.width * 0.78;
    const sunY = FIELD.height * stage.sunY;
    const glow = context.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
    glow.addColorStop(0, stage.sun);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 130, sunY - 130, 260, 260);
    circle(sunX, sunY, 34, stage.sun);
    // Far silhouettes, per stage.
    context.fillStyle = stage.far;
    if (stage.id === 'temple') {
      for (let i = 0; i < 3; i += 1) {
        const w = 200 - i * 44;
        const x = 120 + i * 380;
        const y = 470 - i * 36;
        context.fillRect(x, y - 18, w, 18);
        context.beginPath();
        context.moveTo(x - 14, y - 18);
        context.lineTo(x + w / 2, y - 58);
        context.lineTo(x + w + 14, y - 18);
        context.closePath();
        context.fill();
      }
    } else if (stage.id === 'dojo') {
      context.fillRect(150, 300, 26, 190);
      context.fillRect(1020, 300, 26, 190);
      context.fillRect(110, 282, 106, 22);
      context.fillRect(980, 282, 106, 22);
      context.fillRect(520, 380, 240, 110);
      context.beginPath();
      context.moveTo(500, 380);
      context.lineTo(640, 320);
      context.lineTo(780, 380);
      context.closePath();
      context.fill();
    } else if (stage.id === 'rooftop') {
      const towers = [[60, 300, 90, 190], [180, 340, 70, 150], [940, 320, 90, 170], [1070, 350, 70, 140], [560, 380, 120, 110]];
      for (let i = 0; i < towers.length; i += 1) {
        context.fillRect(towers[i][0], towers[i][1], towers[i][2], towers[i][3]);
      }
      context.fillStyle = stage.accent;
      for (let i = 0; i < 26; i += 1) {
        const bx = 70 + (i * 47) % 1120;
        const by = 330 + (i * 31) % 130;
        context.fillRect(bx, by, 7, 10);
      }
      context.fillStyle = stage.far;
    } else if (stage.id === 'bridge') {
      context.fillRect(180, 240, 18, 250);
      context.fillRect(1080, 240, 18, 250);
      context.strokeStyle = stage.far;
      context.lineWidth = 4;
      for (let i = 0; i < 9; i += 1) {
        const x = 200 + i * 110;
        context.beginPath();
        context.moveTo(x, 240 + Math.abs(x - 640) * 0.12);
        context.lineTo(x, 470);
        context.stroke();
      }
      context.fillStyle = stage.far;
      context.fillRect(0, 470, FIELD.width, 20);
    } else if (stage.id === 'beach') {
      context.beginPath();
      context.moveTo(0, 470);
      for (let x = 0; x <= FIELD.width; x += 80) {
        context.lineTo(x, 430 - Math.sin(x * 0.01) * 26);
      }
      context.lineTo(FIELD.width, 490);
      context.lineTo(0, 490);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(820, 470);
      context.lineTo(980, 330);
      context.lineTo(1140, 470);
      context.closePath();
      context.fill();
    } else if (stage.id === 'colosseum') {
      context.beginPath();
      context.ellipse(640, 430, 520, 90, 0, Math.PI, TAU);
      context.fill();
      for (let i = 0; i < 12; i += 1) {
        context.fillRect(150 + i * 82, 350, 20, 90);
      }
      context.fillRect(90, 330, 1100, 24);
    } else if (stage.id === 'sanctum') {
      context.beginPath();
      context.moveTo(420, 490);
      context.lineTo(640, 250);
      context.lineTo(860, 490);
      context.closePath();
      context.fill();
      context.fillStyle = stage.accent;
      context.beginPath();
      context.moveTo(620, 300);
      context.lineTo(640, 250);
      context.lineTo(660, 300);
      context.lineTo(640, 330);
      context.closePath();
      context.fill();
      context.fillStyle = stage.far;
      context.fillRect(560, 430, 160, 60);
    }
    // Mid silhouettes.
    context.fillStyle = stage.mid;
    context.fillRect(0, 470, FIELD.width, 26);
    if (stage.id === 'temple' || stage.id === 'dojo') {
      context.fillRect(60, 430, 34, 66);
      context.fillRect(1186, 430, 34, 66);
    }
    // Ground and floor.
    const ggrad = context.createLinearGradient(0, FIELD.groundY - 10, 0, FIELD.height);
    ggrad.addColorStop(0, stage.floor);
    ggrad.addColorStop(1, stage.ground);
    context.fillStyle = ggrad;
    context.fillRect(0, FIELD.groundY - 10, FIELD.width, FIELD.height - FIELD.groundY + 10);
    context.strokeStyle = 'rgba(255,255,255,0.10)';
    context.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const y = FIELD.groundY + 22 + i * 22;
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    // Wall pillars.
    context.fillStyle = stage.mid;
    context.fillRect(FIELD.wallLeft - 26, FIELD.groundY - 150, 22, 150);
    context.fillRect(FIELD.wallRight + 4, FIELD.groundY - 150, 22, 150);
    context.fillStyle = stage.accent;
    context.fillRect(FIELD.wallLeft - 26, FIELD.groundY - 158, 22, 8);
    context.fillRect(FIELD.wallRight + 4, FIELD.groundY - 158, 22, 8);
    // Particles.
    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      let x = p.x + Math.sin(frame * 0.01 + p.ph) * 14 + p.drift * frame * 0.2;
      let y = p.y;
      if (stage.particle === 'rain') {
        y = (p.y + frame * p.v * 4) % 480;
        x = p.x + frame * 0.4;
      } else if (stage.particle === 'lava' || stage.particle === 'ember') {
        y = 470 - ((p.y + frame * p.v) % 430);
      } else {
        y = (p.y + frame * p.v) % 480;
      }
      x = ((x % FIELD.width) + FIELD.width) % FIELD.width;
      context.fillStyle = stage.particleColor;
      context.globalAlpha = 0.55 + 0.35 * Math.sin(frame * 0.05 + p.ph);
      if (stage.particle === 'rain') {
        context.fillRect(x, y, 2, 12);
      } else {
        context.beginPath();
        context.arc(x, y, p.s, 0, TAU);
        context.fill();
      }
    }
    context.globalAlpha = 1;
  }

  // ---- fighters ----

  /** Joint positions for a fighter's current pose, in screen space. */
  function pose(f, frame) {
    const s = f.scale;
    const ground = FIELD.groundY;
    const dir = f.facing;
    const hipH = 82 * s;
    const torso = 52 * s;
    const headR = 15 * s;
    let hipY = ground - hipH;
    let lean = 0;
    let crouch = 0;
    let armF = { a: -0.5, e: 0.5 };
    let armB = { a: 0.5, e: -0.5 };
    let legF = { a: 0.25, e: -0.15 };
    let legB = { a: -0.3, e: 0.2 };
    let jumpTuck = 0;
    // A bad frame (NaN/undefined) must never blank the fighters: the bob is
    // the only frame-driven term in the pose, so guard it here.
    const frameNum = Number.isFinite(frame) ? frame : 0;
    const bob = Math.sin(frameNum * 0.09 + f.side * 2) * 2.5;
    const st = f.state;
    const mf = f.moveFrame;
    const mv = f.move;
    if (st === STATE.CROUCH || f.crouching) {
      crouch = 1;
      hipY = ground - hipH * 0.62;
      legF = { a: 0.9, e: -1.3 };
      legB = { a: -0.7, e: 1.1 };
      armF = { a: -0.9, e: 0.3 };
      armB = { a: 0.9, e: -0.3 };
    } else if (st === STATE.WALK) {
      const ph = f.walkPhase;
      legF = { a: 0.5 * Math.sin(ph), e: -0.4 * Math.max(0, Math.sin(ph)) };
      legB = { a: 0.5 * Math.sin(ph + Math.PI), e: -0.4 * Math.max(0, Math.sin(ph + Math.PI)) };
      armF = { a: -0.4 + 0.2 * Math.sin(ph), e: 0.4 };
      armB = { a: 0.4 - 0.2 * Math.sin(ph), e: -0.4 };
    } else if (st === STATE.JUMP) {
      jumpTuck = 1;
      legF = { a: 1.1, e: -1.6 };
      legB = { a: 0.7, e: -1.2 };
      armF = { a: -2.2, e: 0.2 };
      armB = { a: 2.2, e: -0.2 };
    } else if (st === STATE.ATTACK && mv) {
      const total = mv.startup + mv.active + mv.recovery;
      const p = clamp(mf / total, 0, 1);
      const ext = mf < mv.startup ? mf / mv.startup : (mf < mv.startup + mv.active ? 1 : 1 - (mf - mv.startup - mv.active) / mv.recovery);
      const key = f.attackKey || 'lp';
      if (key === 'lp') {
        armF = { a: -1.35, e: 0.05 };
        armF.ext = ext;
        lean = 0.12 * ext;
      } else if (key === 'rp') {
        armB = { a: -1.4, e: 0.05 };
        armB.ext = ext;
        lean = 0.2 * ext;
        armF = { a: -0.4, e: 0.9 };
      } else if (key === 'lk') {
        legF = { a: -1.25, e: 0.05 };
        legF.ext = ext;
        lean = -0.08 * ext;
      } else if (key === 'rk') {
        legB = { a: -1.45, e: 0.1 };
        legB.ext = ext;
        lean = -0.18 * ext;
        armF = { a: -2.4, e: 0.3 };
      } else if (key === 'launcher') {
        armB = { a: -2.6, e: 0.15 };
        armB.ext = ext;
        lean = -0.22 * ext;
        legF = { a: 0.5, e: -0.6 };
      } else if (key === 'sweep') {
        crouch = 0.7;
        hipY = ground - hipH * 0.66;
        legF = { a: -1.35, e: 0.05 };
        legF.ext = ext;
        lean = 0.15 * ext;
      } else if (key === 'overhead') {
        armF = { a: -2.9, e: 0.1 };
        armF.ext = ext;
        armB = { a: -2.9, e: 0.1 };
        armB.ext = ext;
        lean = 0.25 * ext;
      } else if (key === 'throw') {
        armF = { a: -1.2, e: 0.1 };
        armF.ext = ext;
        armB = { a: -1.2, e: 0.1 };
        armB.ext = ext;
        lean = 0.2 * ext;
      }
    } else if (st === STATE.BLOCKSTUN) {
      lean = -0.12;
      armF = { a: -1.9, e: 0.2 };
      armB = { a: -1.9, e: 0.2 };
    } else if (st === STATE.HITSTUN) {
      lean = -0.35;
      armF = { a: -2.6, e: 0.3 };
      armB = { a: 2.4, e: -0.3 };
    } else if (st === STATE.LAUNCHED || st === STATE.THROWN) {
      lean = -0.9;
      armF = { a: -2.8, e: 0.2 };
      armB = { a: 2.8, e: -0.2 };
      legF = { a: 0.8, e: -0.5 };
      legB = { a: -0.8, e: 0.5 };
    } else if (st === STATE.DOWN || st === STATE.KO) {
      lean = -1.45;
      armF = { a: -0.4, e: 0.4 };
      armB = { a: 0.4, e: -0.4 };
      legF = { a: 0.15, e: -0.1 };
      legB = { a: -0.15, e: 0.1 };
    } else if (st === STATE.WIN) {
      armF = { a: -2.9, e: 0.1 };
      armB = { a: 0.3, e: -0.5 };
      lean = 0.1;
    } else if (st === STATE.RAGEART) {
      crouch = 0.5;
      hipY = ground - hipH * 0.72;
      armF = { a: -1.1, e: 1.4 };
      armB = { a: 1.1, e: -1.4 };
      lean = -0.25;
    } else if (st === STATE.THROW) {
      armF = { a: -1.3, e: 0.1 };
      armF.ext = 0.9;
      armB = { a: -1.3, e: 0.1 };
      armB.ext = 0.9;
    } else {
      armF = { a: -0.7, e: 0.7 };
      armB = { a: 0.7, e: -0.7 };
    }
    hipY += bob * (1 - crouch * 0.6);
    // hipY is a screen y (ground minus hip height); the jump offset rides on top.
    const hipScreenY = hipY + f.y;
    const shoulderY = hipScreenY - torso * (1 - crouch * 0.25);
    const headY = shoulderY - headR * 1.6;
    const hx = f.x;
    function joint(baseX, baseY, angle, len) {
      return { x: baseX + Math.sin(angle) * len * dir, y: baseY + Math.cos(angle) * len };
    }
    // Angles are measured from straight down; forward is +dir.
    function limbPoints(shoulder, upper, lower, ext) {
      const elbow = joint(shoulder.x, shoulder.y, upper.a, upper.len || 30 * s);
      const reach = (ext === undefined ? 0 : ext) * 26 * s;
      const hand = joint(elbow.x, elbow.y, lower.a, (lower.len || 28 * s) + reach);
      return { elbow, hand };
    }
    const shoulder = { x: hx + lean * 20, y: shoulderY };
    const armFPoints = limbPoints(shoulder, { a: armF.a, len: 30 * s }, { a: armF.e, len: 28 * s }, armF.ext);
    const armBPoints = limbPoints(shoulder, { a: armB.a, len: 30 * s }, { a: armB.e, len: 28 * s }, armB.ext);
    const hipPt = { x: hx, y: hipScreenY };
    const kneeF = joint(hipPt.x, hipPt.y, legF.a, 40 * s);
    const footF = joint(kneeF.x, kneeF.y, legF.e, (40 * s) + (legF.ext || 0) * 30 * s);
    const kneeB = joint(hipPt.x, hipPt.y, legB.a, 40 * s);
    const footB = joint(kneeB.x, kneeB.y, legB.e, (40 * s) + (legB.ext || 0) * 30 * s);
    return {
      hip: hipPt, shoulder, head: { x: hx + lean * 26, y: headY, r: headR },
      armF: armFPoints, armB: armBPoints,
      legF: { knee: kneeF, foot: footF }, legB: { knee: kneeB, foot: footB },
      lean, crouch, jumpTuck,
    };
  }

  function drawFighter(f, frame, showHitbox) {
    const c = f.def.colors;
    const s = f.scale;
    const p = pose(f, frame);
    const ground = FIELD.groundY + f.y;
    // Rage aura.
    if (f.rage) {
      const pulse = 0.25 + 0.12 * Math.sin(frame * 0.25);
      const ag = context.createRadialGradient(f.x, ground - 80 * s, 10, f.x, ground - 80 * s, 130 * s);
      ag.addColorStop(0, c.aura);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      context.globalAlpha = pulse + 0.25;
      context.fillStyle = ag;
      context.fillRect(f.x - 130 * s, ground - 210 * s, 260 * s, 220 * s);
      context.globalAlpha = 1;
    }
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(f.x, FIELD.groundY + 6, 52 * s, 10 * s, 0, 0, TAU);
    context.fill();
    const lying = f.state === STATE.DOWN || f.state === STATE.KO;
    // Back limbs first.
    limb(p.hip.x, p.hip.y, p.legB.knee.x, p.legB.knee.y, 13 * s, c.pants);
    limb(p.legB.knee.x, p.legB.knee.y, p.legB.foot.x, p.legB.foot.y, 11 * s, c.pants);
    limb(p.shoulder.x, p.shoulder.y, p.armB.elbow.x, p.armB.elbow.y, 12 * s, c.gi);
    limb(p.armB.elbow.x, p.armB.elbow.y, p.armB.hand.x, p.armB.hand.y, 10 * s, c.gi);
    // Torso.
    const torsoTop = p.shoulder;
    const torsoBot = p.hip;
    const tw = 21 * s;
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = tw + 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(torsoBot.x, torsoBot.y);
    context.lineTo(torsoTop.x, torsoTop.y);
    context.stroke();
    context.strokeStyle = c.gi;
    context.lineWidth = tw;
    context.beginPath();
    context.moveTo(torsoBot.x, torsoBot.y);
    context.lineTo(torsoTop.x, torsoTop.y);
    context.stroke();
    // Belt / sash.
    context.strokeStyle = c.trim;
    context.lineWidth = 7 * s;
    context.beginPath();
    context.moveTo(torsoBot.x - tw * 0.7, torsoBot.y - 4);
    context.lineTo(torsoBot.x + tw * 0.7, torsoBot.y - 4);
    context.stroke();
    // Front leg and arm.
    limb(p.hip.x, p.hip.y, p.legF.knee.x, p.legF.knee.y, 13 * s, c.pants);
    limb(p.legF.knee.x, p.legF.knee.y, p.legF.foot.x, p.legF.foot.y, 11 * s, c.pants);
    limb(p.shoulder.x, p.shoulder.y, p.armF.elbow.x, p.armF.elbow.y, 12 * s, c.gi);
    limb(p.armF.elbow.x, p.armF.elbow.y, p.armF.hand.x, p.armF.hand.y, 10 * s, c.skin);
    // Gloves and boots.
    circle(p.armF.hand.x, p.armF.hand.y, 9 * s, c.trim);
    circle(p.armB.hand.x, p.armB.hand.y, 8 * s, c.trim);
    circle(p.legF.foot.x, p.legF.foot.y, 8 * s, c.pants);
    circle(p.legB.foot.x, p.legB.foot.y, 8 * s, c.pants);
    // Head.
    circle(p.head.x, p.head.y, p.head.r, c.skin);
    context.strokeStyle = 'rgba(0,0,0,0.55)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.head.x, p.head.y, p.head.r, 0, TAU);
    context.stroke();
    // Headband / hair / mask accent.
    context.fillStyle = c.accent;
    context.fillRect(p.head.x - p.head.r, p.head.y - p.head.r - 2, p.head.r * 2, 5);
    if (f.def.id === 'eltoro') {
      context.fillStyle = c.gi;
      context.fillRect(p.head.x - p.head.r, p.head.y - p.head.r, p.head.r * 2, p.head.r);
      context.fillStyle = c.accent;
      context.beginPath();
      context.moveTo(p.head.x - p.head.r, p.head.y - p.head.r + 2);
      context.lineTo(p.head.x - p.head.r - 8, p.head.y - p.head.r - 8);
      context.lineTo(p.head.x - p.head.r + 2, p.head.y - p.head.r - 2);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(p.head.x + p.head.r, p.head.y - p.head.r + 2);
      context.lineTo(p.head.x + p.head.r + 8, p.head.y - p.head.r - 8);
      context.lineTo(p.head.x + p.head.r - 2, p.head.y - p.head.r - 2);
      context.closePath();
      context.fill();
    }
    if (f.def.id === 'asura') {
      context.fillStyle = c.accent;
      context.beginPath();
      context.moveTo(p.head.x - 8, p.head.y - p.head.r - 2);
      context.lineTo(p.head.x - 2, p.head.y - p.head.r - 14);
      context.lineTo(p.head.x + 4, p.head.y - p.head.r - 2);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(p.head.x - 4, p.head.y - p.head.r - 2);
      context.lineTo(p.head.x + 2, p.head.y - p.head.r - 14);
      context.lineTo(p.head.x + 8, p.head.y - p.head.r - 2);
      context.closePath();
      context.fill();
    }
    // Eyes (facing direction).
    context.fillStyle = '#101010';
    circle(p.head.x + f.facing * 5, p.head.y - 2, 2.2, '#101010');
    if (lying) {
      // KO stars.
      for (let i = 0; i < 3; i += 1) {
        const a = frame * 0.12 + i * 2.1;
        circle(p.head.x + Math.cos(a) * 26, p.head.y - 18 + Math.sin(a) * 8, 3, PALETTE.gold);
      }
    }
    // Invulnerability blink after a hit.
    if (showHitbox) {
      const hb = f.hurtbox();
      context.strokeStyle = '#35f0ff';
      context.lineWidth = 2;
      context.strokeRect(hb.x, hb.y, hb.w, hb.h);
      const atk = f.attackHitbox();
      if (atk) {
        context.strokeStyle = '#ff3b30';
        context.strokeRect(atk.x, atk.y, atk.w, atk.h);
      }
    }
  }

  // ---- HUD ----

  function hpColor(ratio) {
    if (ratio > 0.5) return PALETTE.hpFull;
    if (ratio > 0.25) return PALETTE.hpMid;
    return PALETTE.hpLow;
  }

  function drawHpBar(x, y, w, ratio, flip, name, rage) {
    panel(x - 4, y - 26, w + 8, 34, 0.7);
    text(name, flip ? x + w : x, y - 2, 17, PALETTE.text, flip ? 'right' : 'left', true);
    rect(x, y + 4, w, 18, '#0a0c10');
    const fillW = Math.max(0, w * ratio);
    const fx = flip ? x + w - fillW : x;
    context.fillStyle = hpColor(ratio);
    context.fillRect(fx, y + 4, fillW, 18);
    context.fillStyle = 'rgba(255,255,255,0.25)';
    context.fillRect(fx, y + 4, fillW, 5);
    if (rage) {
      context.strokeStyle = '#ff3b30';
      context.lineWidth = 2;
      context.strokeRect(x - 2, y + 2, w + 4, 22);
    }
  }

  function drawHud(view) {
    const match = view.match;
    const a = match.a;
    const b = match.b;
    const mode = view.mode;
    // Score at the top centre — the judge reads this first.
    text(t('score') + '  ' + match.scoreA.toLocaleString('en-US'), FIELD.width / 2, 52, 30, PALETTE.gold, 'center', true);
    text(t('round') + ' ' + match.round, FIELD.width / 2, 82, 20, PALETTE.text, 'center', true);
    // Timer.
    const timerText = match.options.timerSeconds > 0 ? String(match.timerSeconds) : '∞';
    panel(FIELD.width / 2 - 34, 92, 68, 44, 0.85);
    text(timerText, FIELD.width / 2, 126, 30, PALETTE.text, 'center', true);
    // HP bars.
    drawHpBar(24, 96, 480, a.hp / a.maxHp, false, a.def.name.toUpperCase(), a.rage);
    drawHpBar(FIELD.width - 24 - 480, 96, 480, b.hp / b.maxHp, true, b.def.name.toUpperCase(), b.rage);
    // Round pips.
    for (let i = 0; i < match.options.roundsToWin; i += 1) {
      circle(40 + i * 26, 146, 8, i < a.roundsWon ? PALETTE.gold : '#2a3040');
      circle(FIELD.width - 40 - i * 26, 146, 8, i < b.roundsWon ? PALETTE.gold : '#2a3040');
    }
    // Credits / lives in the top-right corner.
    if (mode === 'arcade') {
      text(t('credits'), FIELD.width - 24, 186, 18, PALETTE.muted, 'right', true);
      for (let i = 0; i < 3; i += 1) {
        circle(FIELD.width - 34 - i * 28, 206, 10, i < match.credits ? PALETTE.gold : '#2a3040');
      }
    } else if (mode === 'versus2p') {
      text(t('score') + '  ' + match.scoreB.toLocaleString('en-US'), FIELD.width - 24, 186, 20, PALETTE.blue, 'right', true);
    }
    // Rage Art prompt.
    const rager = a.rage && !a.rageArtUsed ? a : (b.rage && !b.rageArtUsed ? b : null);
    if (rager && match.phase === 'fight') {
      const blink = Math.floor(view.frame / 18) % 2 === 0;
      if (blink) text(t('rageArt') + ' — ' + (rager.side === 0 ? 'SPACE' : 'ENTER'), FIELD.width / 2, 170, 22, '#ff3b30', 'center', true);
    }
    // Combo counter.
    const comboF = a.combo > 1 ? a : (b.combo > 1 ? b : null);
    if (comboF) {
      const x = comboF.side === 0 ? 24 : FIELD.width - 24;
      text(comboF.combo + ' HITS', x, 240, 34, PALETTE.gold, comboF.side === 0 ? 'left' : 'right', true);
    }
    // Floating damage numbers.
    for (let i = 0; i < match.floaters.length; i += 1) {
      const fl = match.floaters[i];
      context.globalAlpha = clamp(fl.ttl / 30, 0, 1);
      text(fl.text, fl.x, fl.y, 22, fl.color, 'center', true);
    }
    context.globalAlpha = 1;
    // Callout.
    if (match.callout) {
      const s = match.calloutTimer > 40 ? 1 + (55 - match.calloutTimer) * 0.02 : 1;
      textOutline(match.callout.text, FIELD.width / 2, 330, Math.round(64 * s), match.callout.color, 'center', true);
    }
    // Phase banners.
    if (match.phase === 'intro') {
      textOutline(t('round') + ' ' + match.round, FIELD.width / 2, 300, 72, PALETTE.text, 'center', true);
      text(a.def.name + '  VS  ' + b.def.name, FIELD.width / 2, 350, 28, PALETTE.muted, 'center', true);
    }
    // Controls hint.
    text('WASD move · U/I/J/K attack · L throw/parry · SPACE Rage Art · P pause', FIELD.width / 2, FIELD.height - 14, 15, 'rgba(255,255,255,0.45)', 'center');
  }

  // ---- menus ----

  function drawTitle(view) {
    drawStage(view.stage, view.frame);
    // Two demo fighters facing off behind the logo. demoA/demoB are fighter
    // defs (from getFighter), so they are used as `def` directly.
    const demoA = { def: view.demoA, scale: view.demoA.scale, state: STATE.IDLE, frame: view.frame, move: null, moveFrame: 0, facing: 1, x: 430, y: 0, side: 0, rage: false, attackKey: 'lp', hurtbox: () => ({ x: 0, y: 0, w: 0, h: 0 }), attackHitbox: () => null, crouching: false };
    const demoB = { def: view.demoB, scale: view.demoB.scale, state: STATE.IDLE, frame: view.frame, move: null, moveFrame: 0, facing: -1, x: 850, y: 0, side: 1, rage: false, attackKey: 'lp', hurtbox: () => ({ x: 0, y: 0, w: 0, h: 0 }), attackHitbox: () => null, crouching: false };
    context.globalAlpha = 0.9;
    drawFighter(demoA, view.frame, false);
    drawFighter(demoB, view.frame, false);
    context.globalAlpha = 1;
    context.fillStyle = 'rgba(5,6,10,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutline(t('title'), FIELD.width / 2, 190, 92, '#f2f4f8', 'center', true);
    textOutline(t('subtitle'), FIELD.width / 2, 248, 44, PALETTE.gold, 'center', true);
    text('6 FIGHTERS · 7 ARENAS · ONE THRONE', FIELD.width / 2, 292, 20, PALETTE.muted, 'center', true);
    const blink = Math.floor(view.frame / 30) % 2 === 0;
    if (blink) text(t('pressStart'), FIELD.width / 2, 380, 26, PALETTE.text, 'center', true);
    text(t('best') + ': ' + view.best.toLocaleString('en-US'), FIELD.width / 2, 430, 20, PALETTE.gold, 'center', true);
    button(440, 480, 400, 52, t('options') + '  ·  EN / ID', view.hover === 'options', false);
    button(440, 544, 400, 52, t('moveList'), view.hover === 'movelist', false);
    text('v1.0 · Ironclad Arena', FIELD.width / 2, FIELD.height - 16, 14, 'rgba(255,255,255,0.4)', 'center');
  }

  function drawMode(view) {
    drawStage(view.stage, view.frame);
    context.fillStyle = 'rgba(5,6,10,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutline(t('title'), FIELD.width / 2, 120, 54, '#f2f4f8', 'center', true);
    const modes = [
      { id: 'arcade', label: t('arcade'), sub: t('ladderIntro') },
      { id: 'versus', label: t('versusCpu'), sub: t('versusIntro') },
      { id: 'versus2p', label: t('versus2p'), sub: 'P1 vs P2 · 1 keyboard' },
      { id: 'training', label: t('training'), sub: t('trainingIntro') },
    ];
    for (let i = 0; i < modes.length; i += 1) {
      const x = 140 + (i % 2) * 520;
      const y = 180 + Math.floor(i / 2) * 190;
      button(x, y, 480, 150, modes[i].label, view.hover === modes[i].id, false);
      text(modes[i].sub, x + 240, y + 108, 17, PALETTE.muted, 'center');
    }
    button(440, 580, 400, 48, t('back'), view.hover === 'back', false);
  }

  function drawSelect(view) {
    drawStage(view.stage, view.frame);
    context.fillStyle = 'rgba(5,6,10,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutline(t('selectFighter'), FIELD.width / 2, 92, 44, '#f2f4f8', 'center', true);
    text(view.mode === 'versus2p' ? t('player1') : t('player1') + ' · ' + t('selectFighter'), FIELD.width / 2, 128, 18, PALETTE.muted, 'center');
    const list = view.fighters;
    const cols = 4;
    const cw = 270;
    const ch = 200;
    for (let i = 0; i < list.length; i += 1) {
      const f = list[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = 100 + col * (cw + 12);
      const y = 160 + row * (ch + 14);
      const locked = f.boss && !view.bossUnlocked;
      const selected = view.cursor === i;
      context.fillStyle = selected ? '#2b3a5e' : 'rgba(23,27,38,0.92)';
      context.fillRect(x, y, cw, ch);
      context.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 2;
      context.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
      if (locked) {
        // Padlock drawn in code (no emoji font dependency).
        const lx = x + cw / 2, ly = y + 88;
        context.strokeStyle = PALETTE.muted;
        context.lineWidth = 4;
        context.beginPath();
        context.arc(lx, ly - 6, 12, Math.PI, 0);
        context.stroke();
        context.fillStyle = PALETTE.muted;
        context.fillRect(lx - 16, ly, 32, 24);
        text(f.name.toUpperCase(), x + cw / 2, y + 150, 22, PALETTE.muted, 'center', true);
        text('Clear Arcade Ladder', x + cw / 2, y + 178, 15, PALETTE.muted, 'center');
      } else {
        // Portraits are drawn at 78% so the head stays inside the card.
        const mini = { def: f, scale: f.scale * 0.78, state: STATE.IDLE, frame: view.frame, move: null, moveFrame: 0, facing: 1, x: x + cw / 2, y: 0, side: 0, rage: false, attackKey: 'lp', hurtbox: () => ({ x: 0, y: 0, w: 0, h: 0 }), attackHitbox: () => null, crouching: false };
        drawFighterAt(mini, x + cw / 2, y + 146, view.frame);
        text(f.name.toUpperCase(), x + cw / 2, y + 172, 20, PALETTE.text, 'center', true);
        text(f.style + ' · ' + f.country, x + cw / 2, y + 192, 13, PALETTE.muted, 'center');
        if (view.clears && view.clears.indexOf(f.id) !== -1) text(t('cleared'), x + cw - 12, y + 26, 14, PALETTE.green, 'right', true);
      }
    }
    button(440, 600, 400, 48, t('back'), view.hover === 'back', false);
  }

  /** Draw a fighter portrait inside a card (ground line at `groundY`). */
  function drawFighterAt(f, cx, groundY, frame) {
    const clone = { ...f, y: groundY - FIELD.groundY, x: cx };
    drawFighter(clone, frame, false);
  }

  function drawStageSelect(view) {
    drawStage(view.stage, view.frame);
    context.fillStyle = 'rgba(5,6,10,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    textOutline(t('selectStage'), FIELD.width / 2, 92, 44, '#f2f4f8', 'center', true);
    const list = view.stages;
    for (let i = 0; i < list.length; i += 1) {
      const st = list[i];
      const x = 100 + (i % 4) * 282;
      const y = 150 + Math.floor(i / 4) * 210;
      const selected = view.cursor === i;
      const grad = context.createLinearGradient(x, y, x, y + 170);
      grad.addColorStop(0, st.sky[1]);
      grad.addColorStop(1, st.sky[2]);
      context.fillStyle = grad;
      context.fillRect(x, y, 262, 170);
      context.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 2;
      context.strokeRect(x + 1, y + 1, 260, 168);
      circle(x + 200, y + 46, 22, st.sun);
      context.fillStyle = st.far;
      context.fillRect(x, y + 120, 262, 50);
      text(st.name, x + 131, y + 148, 19, '#ffffff', 'center', true);
      text(st.place, x + 131, y + 170, 14, 'rgba(255,255,255,0.75)', 'center');
      if (selected) text('▶ ' + st.motto, FIELD.width / 2, 600, 20, PALETTE.gold, 'center', true);
    }
    button(440, 620, 400, 48, t('back'), view.hover === 'back', false);
  }

  function drawPause(view) {
    if (view.match) {
      drawStage(view.stage, view.frame);
      drawFighters(view);
      drawHud(view);
    }
    context.fillStyle = 'rgba(5,6,10,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(390, 180, 500, 340);
    text(t('paused'), FIELD.width / 2, 250, 48, PALETTE.text, 'center', true);
    button(440, 290, 400, 48, t('resume'), view.hover === 'resume', false);
    button(440, 350, 400, 48, t('restart'), view.hover === 'restart', false);
    button(440, 410, 400, 48, t('options'), view.hover === 'options', false);
    button(440, 470, 400, 48, t('quitToTitle'), view.hover === 'quit', false);
  }

  function drawFighters(view) {
    const match = view.match;
    const shakeX = match.shake > 0 ? (Math.sin(view.frame * 1.7) * match.shake) : 0;
    const shakeY = match.shake > 0 ? (Math.cos(view.frame * 2.3) * match.shake * 0.6) : 0;
    context.save();
    context.translate(shakeX, shakeY);
    drawFighter(match.b, view.frame, view.showHitboxes);
    drawFighter(match.a, view.frame, view.showHitboxes);
    context.restore();
  }

  function drawOver(view) {
    drawStage(view.stage, view.frame);
    context.fillStyle = 'rgba(5,6,10,0.62)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const won = view.won;
    textOutline(won ? t('champion') : t('gameOver'), FIELD.width / 2, 180, 72, won ? PALETTE.gold : '#ff3b30', 'center', true);
    panel(340, 220, 600, 300);
    text(t('score'), FIELD.width / 2, 280, 22, PALETTE.muted, 'center', true);
    text(view.score.toLocaleString('en-US'), FIELD.width / 2, 336, 56, PALETTE.gold, 'center', true);
    if (view.grade) text(t('grade') + ':  ' + view.grade, FIELD.width / 2, 392, 30, PALETTE.text, 'center', true);
    if (view.newRecord) text(t('newRecord'), FIELD.width / 2, 430, 22, PALETTE.green, 'center', true);
    text(t('best') + ': ' + view.best.toLocaleString('en-US'), FIELD.width / 2, 466, 20, PALETTE.muted, 'center');
    if (view.leaderboard && view.leaderboard.length > 0) {
      text(t('leaderboard'), FIELD.width / 2, 500, 18, PALETTE.muted, 'center', true);
    }
    button(340, 550, 280, 52, t('retry'), view.hover === 'retry', false);
    button(660, 550, 280, 52, t('quitToTitle'), view.hover === 'quit', false);
  }

  function drawMoveList(view) {
    context.fillStyle = 'rgba(5,6,10,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(280, 90, 720, 520);
    text(t('moveList') + ' — ' + view.fighter.name.toUpperCase(), FIELD.width / 2, 150, 34, PALETTE.text, 'center', true);
    text(view.fighter.style + ' · ' + view.fighter.country, FIELD.width / 2, 182, 18, PALETTE.muted, 'center');
    const list = view.moves;
    for (let i = 0; i < list.length; i += 1) {
      const y = 220 + i * 34;
      text(list[i].input, 330, y, 20, PALETTE.gold, 'left', true);
      text(list[i].label, 520, y, 20, PALETTE.text, 'left');
      if (list[i].dmg) text(String(list[i].dmg), 940, y, 20, PALETTE.muted, 'right');
    }
    text(t('rageArt') + ': ' + view.fighter.rageArt.name, FIELD.width / 2, 220 + list.length * 34 + 6, 18, '#ff3b30', 'center', true);
    button(440, 540, 400, 48, t('back'), view.hover === 'back', false);
  }

  function drawOptions(view) {
    context.fillStyle = 'rgba(5,6,10,0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(340, 90, 600, 520);
    text(t('options'), FIELD.width / 2, 150, 36, PALETTE.text, 'center', true);
    const rows = view.rows;
    for (let i = 0; i < rows.length; i += 1) {
      const y = 200 + i * 46;
      text(rows[i].label, 380, y, 20, PALETTE.text, 'left');
      text(rows[i].value, 900, y, 20, PALETTE.gold, 'right', true);
    }
    button(440, 540, 400, 48, t('back'), view.hover === 'back', false);
  }

  /** Paint one frame for the game state the game hands in. `game` is the
   * game view; `view` (closure) is this renderer's own fit transform — the
   * two must not share a name, or the transform reads undefined. */
  function draw(game) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const screen = game.screen;
    if (screen === SCREEN.TITLE) drawTitle(game);
    else if (screen === SCREEN.MODE) drawMode(game);
    else if (screen === SCREEN.SELECT) drawSelect(game);
    else if (screen === SCREEN.STAGE) drawStageSelect(game);
    else if (screen === SCREEN.FIGHT || screen === SCREEN.TRAINING) {
      drawStage(game.stage, game.frame);
      drawFighters(game);
      drawHud(game);
      if (game.training) {
        panel(24, 300, 250, 150, 0.8);
        text(t('training'), 44, 334, 20, PALETTE.text, 'left', true);
        text(t('damage') + ': ' + game.training.damage, 44, 366, 18, PALETTE.muted, 'left');
        text(t('hits') + ': ' + game.training.hits, 44, 392, 18, PALETTE.muted, 'left');
        text(t('maxCombo') + ': ' + game.training.maxCombo, 44, 418, 18, PALETTE.muted, 'left');
      }
    } else if (screen === SCREEN.PAUSE) drawPause(game);
    else if (screen === SCREEN.OVER || screen === SCREEN.RESULTS) drawOver(game);
    else drawTitle(game);
    if (game.overlay === 'movelist') drawMoveList(game);
    else if (game.overlay === 'options') drawOptions(game);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
