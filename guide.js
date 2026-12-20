/* RepRage exercise guide — original animated stick-figure demos + beginner tips.
   Everything is drawn in code (no image files), so it works offline.

   How a demo is described
   - Angles are degrees: 0 = up, 90 = forward (the way the figure faces), 180 = down, 270 = back.
   - A pose places the hips (hip:[x,y]) or uses an anchor, sets the torso angle (t), and moves each
     limb either by angles (ua/fa arm, th/sh leg) or by a target point the hand/ankle must reach
     (hand, hand2, foot, foot2; handS = relative to the shoulder, handH = relative to the hip).
     Targets keep things fixed in space: feet stay planted, hands stay on the bar, the bar moves
     in a straight line.
   - view:"front" mirrors both sides for raises and flyes; the side view is the default.
   - track names the point whose path is drawn as a dotted line (bar path, hip path, ...). */
(function () {
  "use strict";

  // ---------- Figure engine ----------
  const GROUND = 186;
  const L = { t: 46, ua: 30, fa: 27, th: 36, sh: 34, ft: 11 };
  const D = Math.PI / 180;
  const vec = (a, len) => [Math.sin(a * D) * len, -Math.cos(a * D) * len];
  const angOf = (dx, dy) => Math.atan2(dx, -dy) / D;
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

  // Two-bone IK: from base B reach target T; dir picks the joint side (f/b = forward/back, u/d = up/down)
  function ik(B, T, a, b, dir) {
    const dx = T[0] - B[0], dy = T[1] - B[1];
    const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(a - b) + 0.01), a + b - 0.01);
    const base = angOf(dx, dy);
    const th = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d)))) / D;
    const c1 = add(B, vec(base + th, a)), c2 = add(B, vec(base - th, a));
    const pick = { f: c1[0] >= c2[0], b: c1[0] <= c2[0], u: c1[1] <= c2[1], d: c1[1] >= c2[1] }[dir || "f"];
    const J = pick ? c1 : c2;
    const E = add(J, vec(angOf(T[0] - J[0], T[1] - J[1]), b));
    return [B, J, E];
  }
  const mirrorDir = (d) => ({ f: "b", b: "f" }[d] || d);

  function solve(p, ex) {
    const front = ex.view === "front";
    const m = front ? -1 : 1;
    const tLen = L.t * (p.tl ?? 1);
    // 1) forward kinematics in a local frame (hip at 0,0)
    const H = [0, 0];
    const S = add(vec(p.t, tLen), [0, -(p.sy || 0)]);
    const head = add(S, vec(p.t + (p.hd || 0), p.hl ?? 15));
    const sOff = front ? 13 : 0, hOff = front ? 7 : 0;
    // al = arm length scale, to draw an arm pointing toward the viewer shorter (foreshortened)
    const arm = (base, ua, fa, al = 1) => { const E = add(base, vec(ua, L.ua * al)); return [base, E, add(E, vec(fa, L.fa * al))]; };
    const leg = (base, th, sh, ft) => { const K = add(base, vec(th, L.th)); const A = add(K, vec(sh, L.sh)); return [base, K, A, add(A, vec(ft, L.ft))]; };
    const ua = p.ua ?? 180, fa = p.fa ?? 180, th = p.th ?? 180, sh = p.sh ?? 180;
    const j = {
      S, H, head,
      arm: arm(add(S, [sOff, 0]), ua, fa, p.al ?? 1),
      arm2: arm(add(S, [-sOff, 0]), m * (p.ua2 ?? ua), m * (p.fa2 ?? fa), p.al2 ?? p.al ?? 1),
      leg: leg(add(H, [hOff, 0]), th, sh, p.ft ?? 90),
      leg2: leg(add(H, [-hOff, 0]), m * (p.th2 ?? th), m * (p.sh2 ?? sh), m * (p.ft2 ?? p.ft ?? 90)),
    };
    // 2) place it: absolute hip, or an anchor on a limb that isn't target-driven
    let shift;
    const an = p.anchor || ex.anchor;
    if (p.hip) shift = p.hip;
    else if (an && an.hand) shift = sub(an.hand, j.arm[2]);
    else if (an && an.foot) shift = sub(an.foot, j.leg[2]);
    else if (an && an.toe) shift = sub(an.toe, j.leg[3]);
    else if (an && an.knee) shift = sub(an.knee, j.leg[1]);
    else if (an && an.hip) shift = an.hip;
    else {
      const pts = [j.head, j.arm[2], j.arm2[2], j.leg[1], j.leg[2], j.leg[3], j.leg2[1], j.leg2[2], j.leg2[3], H, S];
      let low = -Infinity;
      pts.forEach((q, i) => { low = Math.max(low, q[1] + (i === 0 ? 9 : 3)); });
      shift = [(an && an.ground) ?? 100, GROUND - low];
    }
    shift = add(shift, [0, -(p.dy || 0)]);
    const mv = (q) => add(q, shift);
    const o = { S: mv(j.S), H: mv(j.H), head: mv(j.head), arm: j.arm.map(mv), arm2: j.arm2.map(mv), leg: j.leg.map(mv), leg2: j.leg2.map(mv) };
    // 3) target-driven limbs (absolute coordinates)
    const eb = p.eb || ex.eb || "b", kb = p.kb || ex.kb || "f";
    const handT = p.hand || (p.handS && add(o.S, p.handS)) || (p.handH && add(o.H, p.handH));
    let hand2T = p.hand2 || (p.hand2S && add(o.S, p.hand2S)) || (p.hand2H && add(o.H, p.hand2H));
    if (handT && !hand2T) hand2T = front ? [2 * o.S[0] - handT[0], handT[1]] : handT;
    if (handT) o.arm = ik(o.arm[0], handT, L.ua, L.fa, eb);
    if (hand2T) o.arm2 = ik(o.arm2[0], hand2T, L.ua, L.fa, p.eb2 || ex.eb2 || (front ? mirrorDir(eb) : eb));
    const legIK = (base, T, dir, ftA) => { const r = ik(base, T, L.th, L.sh, dir); return [...r, add(r[2], vec(ftA, L.ft))]; };
    let foot2T = p.foot2;
    if (p.foot && !foot2T && !p.th2 && !p.sh2) foot2T = front ? [2 * o.H[0] - p.foot[0], p.foot[1]] : p.foot;
    if (p.foot) o.leg = legIK(o.leg[0], p.foot, kb, p.ft ?? 90);
    if (foot2T) o.leg2 = legIK(o.leg2[0], foot2T, p.kb2 || ex.kb2 || (front ? mirrorDir(kb) : kb), m * (p.ft2 ?? p.ft ?? 90));
    o.faceAng = p.t + (p.hd || 0) + 90 * (ex.facing || 1);
    o.rot = p.rot; // wrist turn in degrees: 0 = palm toward the body, 180 = palm facing forward
    return o;
  }

  // ---------- Interpolation ----------
  const DEFAULTS = { ft: 90, hd: 0, sy: 0, dy: 0, tl: 1, al: 1 };
  const KEYS = ["t", "hd", "hl", "tl", "al", "al2", "sy", "ua", "fa", "ua2", "fa2", "th", "sh", "ft", "th2", "sh2", "ft2", "dy", "rot"];
  const PTS = ["hip", "hand", "handS", "handH", "hand2", "hand2S", "hand2H", "foot", "foot2"];
  function lerpPose(a, b, k) {
    const o = { anchor: a.anchor || b.anchor, label: b.label, eb: b.eb || a.eb, kb: b.kb || a.kb, eb2: b.eb2 || a.eb2, kb2: b.kb2 || a.kb2 };
    KEYS.forEach((key) => {
      const base = key.endsWith("2") ? key.slice(0, -1) : null;
      const pick = (p) => p[key] ?? (base && !p.foot2 && !p.hand2 ? p[base] : undefined) ?? DEFAULTS[base || key];
      const x = pick(a), y = pick(b);
      if (x == null && y == null) return;
      o[key] = (x ?? y) + ((y ?? x) - (x ?? y)) * k;
    });
    PTS.forEach((key) => {
      const x = a[key], y = b[key];
      if (!x && !y) return;
      const p = x && y ? [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k] : (x || y).slice();
      // a foot that travels is lifted off the floor on the way (a step, not a slide)
      if ((key === "foot" || key === "foot2") && x && y && Math.abs(y[0] - x[0]) > 8) p[1] -= Math.sin(Math.PI * k) * 14;
      o[key] = p;
    });
    return o;
  }

  // ---------- Drawing ----------
  const f = (n) => Math.round(n * 10) / 10;
  const line = (p, q, cls) => `<line class="${cls}" x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}"/>`;
  const poly = (pts, cls) => `<polyline class="${cls}" points="${pts.map((q) => f(q[0]) + "," + f(q[1])).join(" ")}"/>`;
  const trackPoint = (j, tr) => (tr === "hip" ? j.H : tr === "shoulder" ? j.S : tr === "ankle" ? j.leg[2] : tr === "hand2" ? j.arm2[2] : j.arm[2]);

  // A dumbbell held in hand h: the handle crosses the forearm, one heavy head on each side of the fist
  function dbSVG(h, E, size = 1) {
    const ax = angOf(h[0] - E[0], h[1] - E[1]) + 90;
    const Q = (x, y) => add(add(h, vec(ax, x * size)), vec(ax + 90, y * size));
    const head = (sg) => `<polygon class="db-head" points="${[Q(5.6 * sg, -4.4), Q(10.6 * sg, -4.4), Q(10.6 * sg, 4.4), Q(5.6 * sg, 4.4)].map((q) => f(q[0]) + "," + f(q[1])).join(" ")}"/>`;
    return line(Q(-6, 0), Q(6, 0), "db-handle") + head(1) + head(-1);
  }

  // A dumbbell seen end-on (its handle points at you): one round head behind the fist
  const dbEndSVG = (h) => `<circle class="db-head" cx="${f(h[0])}" cy="${f(h[1])}" r="6.4"/><circle class="db-hub" cx="${f(h[0])}" cy="${f(h[1])}" r="2"/>`;
  // One dumbbell held upright by its top head (goblet squat, overhead triceps): it hangs straight down
  function dbHangSVG(h) {
    const r = (cx, cy) => `<rect class="db-head" x="${f(cx - 5.4)}" y="${f(cy - 2.6)}" width="10.8" height="5.2" rx="1.6"/>`;
    return line([h[0], h[1] - 2], [h[0], h[1] + 10], "db-handle") + r(h[0], h[1] - 4.6) + r(h[0], h[1] + 12.6);
  }
  // A dumbbell that turns with the wrist (front view): across the body, then end-on, then across again
  function dbTurnSVG(h, E, rot) {
    const ax = angOf(h[0] - E[0], h[1] - E[1]) + 90, c = Math.cos(((rot || 0) * D));
    const a = Math.abs(c);
    const head = (sg) => {
      const q = add(h, vec(ax, 9.6 * a * sg));
      return `<ellipse class="db-head" cx="${f(q[0])}" cy="${f(q[1])}" rx="${f(3.1 * a + 5.4 * (1 - a))}" ry="5.4" transform="rotate(${f(ax - 90)} ${f(q[0])} ${f(q[1])})"/>`;
    };
    return (a > 0.15 ? line(add(h, vec(ax, 7 * a)), add(h, vec(ax, -7 * a)), "db-handle") : "") + head(-1) + head(1);
  }

  function drawProps(list, j, k) {
    const out = [];
    list.forEach((pr) => {
      const P = typeof pr === "string" ? { kind: pr } : pr;
      const at = P.at === "hand2" ? j.arm2[2] : P.at === "foot" ? j.leg[3] : P.at === "ankle" ? j.leg[2] : P.at === "hip" ? j.H : P.at === "shoulder" ? j.S : j.arm[2];
      switch (P.kind) {
        case "barbell":
          out.push(`<circle class="plate" cx="${f(at[0])}" cy="${f(at[1])}" r="${P.r || 14}"/><circle class="hub" cx="${f(at[0])}" cy="${f(at[1])}" r="3"/>`);
          break;
        case "dumbbell":
          if (P.end) out.push(dbEndSVG(j.arm2[2]), dbEndSVG(j.arm[2]));
          else out.push(dbSVG(j.arm2[2], j.arm2[1]), dbSVG(j.arm[2], j.arm[1]));
          break;
        case "dbTurn":
          out.push(dbTurnSVG(j.arm2[2], j.arm2[1], j.rot), dbTurnSVG(j.arm[2], j.arm[1], j.rot));
          break;
        case "frontbar": {
          const a = j.arm2[2], b = j.arm[2];
          out.push(line([a[0] - 26, a[1]], [b[0] + 26, b[1]], "bar"), `<rect class="plate-side" x="${f(a[0] - 34)}" y="${f(a[1] - 13)}" width="7" height="26" rx="2"/><rect class="plate-side" x="${f(b[0] + 27)}" y="${f(b[1] - 13)}" width="7" height="26" rx="2"/>`);
          break;
        }
        case "dbEnd":
          // palms-up grip seen from the side: the dumbbell points at you, so you see its round end
          out.push(`<circle class="db-head" cx="${f(at[0])}" cy="${f(at[1])}" r="7.5"/><circle class="db-hub" cx="${f(at[0])}" cy="${f(at[1])}" r="2.5"/>`);
          break;
        case "dbHammer": {
          // thumbs-up grip seen from the side: the whole dumbbell shows, crossing the forearm like a hammer
          out.push(dbSVG(at, j.arm[1]));
          break;
        }
        case "dumbbell1":
          out.push(P.hang ? dbHangSVG(at) : P.end ? dbEndSVG(at) : dbSVG(at, j.arm[1]));
          break;
        case "handle": {
          const ax = angOf(at[0] - j.arm[1][0], at[1] - j.arm[1][1]) + 90;
          out.push(line(add(at, vec(ax, 7)), add(at, vec(ax, -7)), "db-handle"));
          break;
        }
        case "cable":
          out.push(line(P.from, at, "cable"), `<circle class="pulley" cx="${P.from[0]}" cy="${P.from[1]}" r="5"/>`);
          break;
        case "rect":
          out.push(`<rect class="${P.cls || "gear"}" x="${P.x}" y="${P.y}" width="${P.w}" height="${P.h}" rx="${P.rx ?? 3}"/>`);
          break;
        case "line":
          out.push(line(P.a, P.b, P.cls || "gear-line"));
          break;
        case "pad":
          out.push(`<circle class="pad" cx="${f(at[0] + (P.dx || 0))}" cy="${f(at[1] + (P.dy || 0))}" r="${P.r || 6}"/>`);
          break;
        case "footplate": {
          const A = j.leg[2], T = j.leg[3];
          const c = [(A[0] + T[0]) / 2 + (P.dx || 3), (A[1] + T[1]) / 2 + (P.dy || -3)], a = (P.angle || 0) * D, h = 17;
          const d = [Math.cos(a) * h, Math.sin(a) * h];
          out.push(line([c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]], "gear-line thick"));
          break;
        }
        case "rope": {
          const a = j.arm[2], b = j.arm2[2];
          const low = GROUND + 2, high = j.head[1] - 22;
          const cy = low + (high - low) * k;
          const my = (a[1] + cy) / 2, cx = (a[0] + b[0]) / 2;
          out.push(`<path class="cable" d="M${f(a[0])},${f(a[1])} Q${f(cx + 70)},${f(my)} ${f(cx)},${f(cy)} Q${f(cx - 70)},${f(my)} ${f(b[0])},${f(b[1])}"/>`);
          break;
        }
        case "water":
          out.push(`<path class="water" d="M-60,${P.y} q12,-5 25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0"/>`);
          break;
        case "steps":
          out.push(`<path class="gear" d="M58,186 V156 H98 V140 H132 V124 H168 V186 Z"/>`);
          break;
      }
    });
    return out.join("");
  }

  // ---------- Realistic figure ----------
  const dirOf = (a, b) => angOf(b[0] - a[0], b[1] - a[1]);
  const pt = (q) => f(q[0]) + "," + f(q[1]);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  // A rounded, tapered body segment from a (radius ra) to b (radius rb)
  function capsule(a, b, ra, rb, cls) {
    const n = vec(dirOf(a, b) + 90, 1);
    const p1 = [a[0] + n[0] * ra, a[1] + n[1] * ra], p2 = [b[0] + n[0] * rb, b[1] + n[1] * rb];
    const p3 = [b[0] - n[0] * rb, b[1] - n[1] * rb], p4 = [a[0] - n[0] * ra, a[1] - n[1] * ra];
    return `<path class="${cls}" d="M${pt(p1)} L${pt(p2)} A${f(rb)} ${f(rb)} 0 0 0 ${pt(p3)} L${pt(p4)} A${f(ra)} ${f(ra)} 0 0 0 ${pt(p1)} Z"/>`;
  }
  const polySVG = (pts, cls) => `<polygon class="${cls}" points="${pts.map(pt).join(" ")}"/>`;

  // Which hands hold something (a fist), and where hands press flat on the floor, a bench or bars
  const GRIP = { dumbbell: 2, dbTurn: 2, dumbbell1: 1, dbEnd: 1, dbHammer: 1, frontbar: 2, handle: 1, rope: 2 };
  function gripsOf(ex) {
    if (ex.grip) return 2;
    let g = 0;
    (ex.props || []).forEach((pr) => {
      const P = typeof pr === "string" ? { kind: pr } : pr;
      if (P.kind === "barbell" && (!P.at || P.at === "hand")) g = Math.max(g, 2);
      else if (GRIP[P.kind]) g = Math.max(g, GRIP[P.kind]);
    });
    return g;
  }

  // Hand: a fist around a handle, flat on a surface, or open with four fingers and a thumb
  function handSVG(arm, far, side, ex, grip, rot) {
    const E = arm[1], c = far ? " far" : "";
    let W = arm[2], d = dirOf(E, W);
    const surf = [GROUND].concat(ex && ex.view !== "front" ? ex.surfaces || [] : []).find((y) => Math.abs(W[1] - y) < 7 || (y === GROUND && W[1] > GROUND - 7));
    let flat = false;
    if (surf != null && Math.abs(((d % 360) + 360) % 360 - 180) < 60) {
      d = side > 0 ? 90 : 270;
      W = [W[0] - 2 * side, Math.min(W[1], surf) - 2.4];
      flat = true;
    }
    const P = (x, y) => add(add(W, vec(d, x)), vec(d + 90, y)); // x along the hand, y across it
    if (grip && !flat) {
      // fist: the fingers curl around the handle, which passes through the middle of the hand
      const fist = capsule(P(-3, 0), P(3.2, 0), 3.9, 3.7, "skin" + c);
      if (rot != null) {
        if (Math.cos(rot * D) > 0.2) {
          // back of the hand toward you: a row of knuckles along the top
          return fist + [-2.6, -0.9, 0.9, 2.6].map((y) => `<circle class="skin knuckle${c}" cx="${f(P(3.4, y)[0])}" cy="${f(P(3.4, y)[1])}" r="1.05"/>`).join("") +
            line(P(-1.5, -2.4), P(-1.5, 2.4), "crease");
        }
        if (Math.cos(rot * D) < -0.2) {
          // palm toward you: curled fingers across the handle and the thumb over them
          return fist + [1, 2.4].map((x) => line(P(x, -3.3), P(x, 3.3), "crease")).join("") +
            [-1.2, 1.2].map((y) => line(P(0.4, y * 2), P(3.6, y * 2), "crease")).join("") +
            capsule(P(-1.6, 3 * side), P(1.6, -0.6 * side), 1.3, 1.1, "skin" + c);
        }
        // halfway: thumb on top, side of the fist toward you
        return fist + capsule(P(2.4, -2.6), P(4.6, 0), 1.3, 1.1, "skin" + c);
      }
      return fist +
        [-1.6, 0.2, 2].map((x) => line(P(x, -3.3 * side), P(x + 0.4, -1.2 * side), "crease")).join("") +
        capsule(P(-1.8, 2.6 * side), P(2.2, 0.4 * side), 1.3, 1.1, "skin" + c);
    }
    let out = polySVG([P(-0.5, -3.1), P(-0.5, 3.1), P(6.2, 3.6), P(6.2, -3.6)], "skin" + c);
    [-2.7, -0.9, 0.9, 2.7].forEach((y, i) => {
      const len = [4.2, 5.2, 5.5, 4.8][i];
      out += capsule(P(5.4, y), P(5.4 + len, y * 1.08), 0.95, 0.85, "skin" + c);
    });
    out += capsule(P(1.2, 3.1 * side), P(4.8, 6 * side), 1.15, 1, "skin" + c);
    return out;
  }
  // Foot: heel, arch and toes
  function footSVG(leg, far, front) {
    const A = leg[2], T = leg[3], c = far ? " far" : "";
    if (front) {
      const o = T[0] >= A[0] ? 1 : -1;
      return capsule([A[0] - 2 * o, A[1] - 0.2], [A[0] + 4 * o, A[1] - 0.2], 2.8, 2.8, "skin" + c) +
        [1.2, 2.6, 4].map((x) => line([A[0] + x * o, A[1] + 0.4], [A[0] + x * o, A[1] + 2.4], "crease")).join("");
    }
    const d = dirOf(A, T);
    const P = (x, y) => add(add(A, vec(d, x)), vec(d + 90, y));
    return capsule(P(-2.2, -0.6), P(9.2, -0.2), 3, 2.2, "skin" + c) +
      [7.4, 8.9].map((x) => line(P(x, -2.4), P(x, 0.6), "crease")).join("");
  }
  // Arm: shoulder and upper arm in a T-shirt sleeve, bare forearm
  function armSVG(arm, far) {
    const c = far ? " far" : "", [S, E, W] = arm;
    return capsule(E, W, 3.5, 2.6, "skin" + c) + capsule(S, E, 4.6, 3.6, "skin" + c) + capsule(S, mix(S, E, 0.5), 5.6, 4.9, "shirt" + c);
  }
  // Leg: shorts over the hips and upper thigh, bare knee and calf
  function legSVG(leg, far) {
    const c = far ? " far" : "", [H, K, A] = leg;
    const calf = add(mix(K, A, 0.3), vec(dirOf(K, A) + 90, 0));
    return capsule(K, A, 4.3, 2.7, "skin" + c) + capsule(K, calf, 4.4, 4.6, "skin" + c) +
      capsule(H, K, 6.3, 4.5, "skin" + c) + capsule(H, mix(H, K, 0.55), 7, 5.9, "shorts" + c);
  }
  // Torso: chest, waist and hips in a T-shirt, with shorts at the hips
  function torsoSVG(j, front) {
    const H = j.H, S = j.S, len = Math.hypot(S[0] - H[0], S[1] - H[1]) || 1;
    const u = [(S[0] - H[0]) / len, (S[1] - H[1]) / len];
    let n = [-u[1], u[0]];
    const fv = vec(j.faceAng, 1);
    if (!front && n[0] * fv[0] + n[1] * fv[1] < 0) n = [-n[0], -n[1]];
    const prof = front
      ? [[-0.05, 9.5, 9.5], [0.45, 8, 8], [0.78, 11.5, 11.5], [1, 12.5, 12.5]]
      : [[-0.05, 7, 8], [0.45, 6, 5.5], [0.78, 8.5, 6.5], [1, 6.5, 6.5]];
    const at = (p, w) => [H[0] + u[0] * len * p + n[0] * w, H[1] + u[1] * len * p + n[1] * w];
    const shape = (pr) => pr.map(([p, a]) => at(p, a)).concat(pr.slice().reverse().map(([p, , b]) => at(p, -b)));
    const wAt = (p, i) => { for (let q = 0; q < prof.length - 1; q++) { const [p0, ...a] = prof[q], [p1, ...b] = prof[q + 1]; if (p <= p1) return a[i] + (b[i] - a[i]) * ((p - p0) / (p1 - p0)); } return prof[prof.length - 1][i + 1]; };
    const shorts = [[-0.08, wAt(-0.05, 0) + 0.6, wAt(-0.05, 1) + 0.6], [0.24, wAt(0.24, 0) + 0.6, wAt(0.24, 1) + 0.6]];
    return polySVG(shape(prof), "shirt") + polySVG(shape(shorts), "shorts") +
      (front ? line(at(0.24, -wAt(0.24, 1)), at(0.24, wAt(0.24, 0)), "waistband") : line(at(0.24, -wAt(0.24, 1) - 0.6), at(0.24, wAt(0.24, 0) + 0.6), "waistband"));
  }
  // Head with hair, ear and face
  function headSVG(ex, j) {
    const front = ex.view === "front", C = j.head, r = 9;
    const s = front ? 1 : (Math.sin(j.faceAng * D) >= 0 ? 1 : -1);
    const fa = j.faceAng, upA = front ? fa - 90 : fa - 90 * s;
    const at = (fw, up) => add(add(C, front ? vec(upA + 90, fw) : vec(fa, fw)), vec(upA, up));
    let out = `<circle class="skin" cx="${f(C[0])}" cy="${f(C[1])}" r="${r}"/>`;
    if (front) {
      const a = add(C, vec(upA - 78, r + 0.4)), b = add(C, vec(upA + 78, r + 0.4)), q = add(C, vec(upA, 3.4));
      out += `<path class="hair" d="M${pt(a)} A${r + 0.4} ${r + 0.4} 0 0 1 ${pt(b)} Q${pt(q)} ${pt(a)} Z"/>`;
      [-1, 1].forEach((x) => {
        const e = at(3.3 * x, 0.6);
        out += `<circle class="eye" cx="${f(e[0])}" cy="${f(e[1])}" r="1.25"/>` + line(at(2 * x, 3.1), at(4.6 * x, 3.3), "brow");
        const ear = at(9.2 * x, 0);
        out += `<ellipse class="skin" cx="${f(ear[0])}" cy="${f(ear[1])}" rx="1.6" ry="2.6"/>`;
      });
      out += line(at(-2, -4.4), at(2, -4.4), "mouth");
      return out;
    }
    const a = add(C, vec(fa - 40 * s, r + 0.5)), b = add(C, vec(fa - 205 * s, r + 0.3)), q = add(C, vec(fa - 120 * s, 1.5));
    out += `<path class="hair" d="M${pt(a)} A${r + 0.4} ${r + 0.4} 0 0 ${s > 0 ? 0 : 1} ${pt(b)} Q${pt(q)} ${pt(a)} Z"/>`;
    const ear = at(-1.2, -0.6);
    out += `<ellipse class="skin" cx="${f(ear[0])}" cy="${f(ear[1])}" rx="1.9" ry="2.6" transform="rotate(${f(upA)} ${f(ear[0])} ${f(ear[1])})"/>`;
    const e = at(5.4, 1);
    out += `<circle class="eye" cx="${f(e[0])}" cy="${f(e[1])}" r="1.3"/>` + line(at(3.9, 3.6), at(7.1, 3.3), "brow");
    out += polySVG([at(8.4, 0.6), at(10.6, -2.2), at(8.3, -2.9)], "skin");
    out += line(at(5.6, -4.6), at(7.6, -4.3), "mouth");
    return out;
  }

  function figureSVG(ex, pose, k = 0, path) {
    const j = solve(pose, ex);
    const props = ex.props || [];
    const front = ex.view === "front";
    const farSide = !front;
    const side = front ? 1 : (Math.sin(j.faceAng * D) >= 0 ? 1 : -1);
    const grips = gripsOf(ex);
    const legs2 = ex.noLegs ? "" : legSVG(j.leg2, farSide) + footSVG(j.leg2, farSide, front);
    const legs = ex.noLegs ? "" : legSVG(j.leg, false) + footSVG(j.leg, false, front);
    const neck = capsule(j.S, mix(j.S, j.head, 0.7), 3.4, 3.2, "skin");
    return (
      (ex.noGround ? "" : `<line class="ground" x1="-200" y1="${GROUND + 1}" x2="400" y2="${GROUND + 1}"/>`) +
      drawProps(props.filter((p) => p.back), j, k) +
      (path || "") +
      (front ? "" : armSVG(j.arm2, true) + handSVG(j.arm2, true, side, ex, grips >= 1)) +
      legs2 + legs +
      (front && !ex.noLegs ? capsule(j.leg2[0], j.leg[0], 6.4, 6.4, "shorts") : "") +
      neck + torsoSVG(j, front) +
      (front ? capsule(j.arm2[0], j.arm[0], 5.8, 5.8, "shirt") : "") +
      headSVG(ex, j) +
      (front ? armSVG(j.arm2, false) : "") + armSVG(j.arm, false) +
      drawProps(props.filter((p) => !p.back && p.kind !== "shadow"), j, k) +
      // hands go on top of what they hold, so the fingers wrap the handle
      (front ? handSVG(j.arm2, false, -1, ex, grips >= 1, j.rot) : "") + handSVG(j.arm, false, side, ex, grips >= 1, j.rot)
    );
  }

  // Dotted path of the tracked point (e.g. the bar) with arrows at both ends
  function pathSVG(ex) {
    if (!ex.track || ex.loop) return "";
    const pts = [];
    for (let i = 0; i < ex.frames.length - 1; i++)
      for (let s = 0; s <= 24; s++) pts.push(trackPoint(solve(lerpPose(ex.frames[i], ex.frames[i + 1], ease(s / 24)), ex), ex.track));
    const arrow = (tip, from) => {
      const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
      const p1 = [tip[0] - 7 * Math.cos(a - 0.5), tip[1] - 7 * Math.sin(a - 0.5)], p2 = [tip[0] - 7 * Math.cos(a + 0.5), tip[1] - 7 * Math.sin(a + 0.5)];
      return `<polygon class="path-arrow" points="${f(tip[0])},${f(tip[1])} ${f(p1[0])},${f(p1[1])} ${f(p2[0])},${f(p2[1])}"/>`;
    };
    const n = pts.length;
    if (n < 2 || Math.hypot(pts[n - 1][0] - pts[0][0], pts[n - 1][1] - pts[0][1]) < 10) return "";
    return poly(pts, "path") + arrow(pts[n - 1], pts[n - 4]) + arrow(pts[0], pts[3]);
  }

  // ---------- Animation ----------
  const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2;
  function poseAt(ex, ms) {
    const fr = ex.frames;
    const step = ex.dur || 1300, hold = ex.loop ? 0 : ex.hold ?? 450;
    const seg = step + hold;
    const n = ex.loop ? fr.length : (fr.length - 1) * 2; // ping-pong for reps
    const t = ms % (n * seg);
    const i = Math.floor(t / seg);
    const local = Math.min(1, (t - i * seg) / step);
    let a, b;
    if (ex.loop) { a = fr[i]; b = fr[(i + 1) % fr.length]; }
    else if (i < fr.length - 1) { a = fr[i]; b = fr[i + 1]; }
    else { const r = n - i; a = fr[r]; b = fr[r - 1]; }
    const k = ex.loop ? local : ease(local);
    return { pose: lerpPose(a, b, k), k, label: b.label || "" };
  }

  // ---------- Library ----------
  const STAND = { t: 0, ua: 180, fa: 180, th: 180, sh: 180 };
  const FEET = { foot: [100, 181] }; // both feet planted under the hips
  const BENCH = [
    { kind: "rect", x: 16, y: 128, w: 108, h: 8, back: true },
    { kind: "line", a: [28, 136], b: [28, 186], back: true },
    { kind: "line", a: [112, 136], b: [112, 186], back: true },
  ];
  const SEAT = (x, y, w = 40) => [{ kind: "rect", x, y, w, h: 7, back: true }, { kind: "line", a: [x + w / 2, y + 7], b: [x + w / 2, 186], back: true }];
  const G = [];
  const def = (o) => G.push(o);

  // ---- Legs ----
  def({
    id: "squat", name: "Barbell Back Squat", match: /^(?!.*(front|split|bulgarian|goblet|air|bodyweight|jump|pistol)).*\bsquats?\b/i,
    muscles: ["Quads", "Glutes", "Core"], track: "hand", eb: "d",
    props: [{ kind: "barbell", back: true }],
    frames: [
      { ...FEET, hip: [100, 111], t: 2, handS: [-6, 1], label: "Stand tall, bar on upper back" },
      { ...FEET, hip: [76, 148], t: 37, handS: [-6, 1], label: "Hips back, thighs to parallel" },
    ],
    steps: ["Bar on your upper back, feet shoulder-width, toes slightly out.", "Brace your belly, push hips back and bend knees together.", "Go down until thighs are about parallel to the floor.", "Drive through your whole foot to stand back up."],
    tip: "The dotted line is the bar: it should go straight up and down over the middle of your foot.",
    mistake: "Heels lifting or knees caving in.",
  });
  def({
    id: "goblet", name: "Goblet Squat", match: /goblet/i, muscles: ["Quads", "Glutes", "Core"], track: "hip", eb: "d",
    props: [{ kind: "dumbbell1", hang: true }],
    frames: [
      { ...FEET, hip: [100, 111], t: 0, handS: [13, 13], label: "Hold the weight at your chest" },
      { ...FEET, hip: [80, 150], t: 24, handS: [13, 13], label: "Sit down between your knees" },
    ],
    steps: ["Hold one dumbbell upright against your chest with both hands.", "Feet a bit wider than shoulders, toes slightly out.", "Sit down between your knees, chest tall, elbows inside the knees.", "Push through your heels to stand."],
    tip: "The best squat to learn with — the weight in front keeps you upright.", mistake: "Letting the dumbbell drift away from your chest.",
  });
  def({
    id: "airsquat", name: "Bodyweight Squat", match: /\b(air|bodyweight|jump) squats?\b|\bsquat jumps?\b/i,
    muscles: ["Quads", "Glutes"], track: "hip",
    frames: [
      { ...FEET, hip: [100, 111], t: 0, ua: 180, fa: 180, label: "Stand tall" },
      { ...FEET, hip: [77, 149], t: 34, ua: 92, fa: 92, label: "Sit back, arms forward" },
    ],
    steps: ["Feet shoulder-width, toes slightly out.", "Push hips back and bend knees, arms reach forward for balance.", "Go as low as you can with a flat back.", "Stand up by pushing the floor away."],
    tip: "Pretend you're sitting onto a chair behind you.", mistake: "Rounding the lower back at the bottom.",
  });
  def({
    id: "frontsquat", name: "Front Squat", match: /\bfront squat/i, muscles: ["Quads", "Glutes", "Upper back"], track: "hand", eb: "f",
    props: [{ kind: "barbell", back: true }],
    frames: [
      { ...FEET, hip: [100, 111], t: 0, handS: [8, -3], label: "Bar on front of shoulders" },
      { ...FEET, hip: [82, 148], t: 18, handS: [8, -3], label: "Squat down, elbows high" },
    ],
    steps: ["Rest the bar on the front of your shoulders, elbows pointing forward.", "Keep your torso tall and squat straight down.", "Reach thighs parallel, elbows stay high.", "Stand up through your mid-foot."],
    tip: "Think 'elbows up' the whole time.", mistake: "Elbows dropping so the bar rolls forward.",
  });
  def({
    id: "bulgarian", name: "Bulgarian Split Squat", match: /bulgarian|rear[- ]foot elevated|rfess/i, muscles: ["Quads", "Glutes", "Balance"], track: "hip",
    kb2: "d", props: [{ kind: "rect", x: 14, y: 146, w: 46, h: 9, back: true }, { kind: "line", a: [24, 155], b: [24, 186], back: true }, { kind: "line", a: [50, 155], b: [50, 186], back: true }, "dumbbell"],
    frames: [
      { hip: [100, 113], t: 6, foot: [120, 181], foot2: [48, 139], ft2: 262, label: "Back foot laces-down on the bench" },
      { hip: [93, 147], t: 16, foot: [120, 181], foot2: [48, 139], ft2: 262, label: "Drop straight down on the front leg" },
    ],
    steps: ["Stand about two steps in front of a bench, facing away.", "Put the top of your back foot on the bench.", "Lower straight down until your front thigh is about parallel and the back knee nearly touches the floor.", "Push through your front heel to stand back up. Do all reps, then switch legs."],
    tip: "Front foot far enough forward that your front knee stays over your ankle-to-toes.", mistake: "Pushing off the back foot — it's only for balance.",
  });
  def({
    id: "splitsquat", name: "Split Squat", match: /^(?!.*bulgarian).*split squat|static lunge/i, muscles: ["Quads", "Glutes", "Balance"], track: "hip",
    kb2: "d", props: ["dumbbell"],
    frames: [
      { hip: [104, 117], t: 3, foot: [136, 181], foot2: [70, 177], ft2: 125, label: "Long stance, back heel up" },
      { hip: [104, 149], t: 6, foot: [136, 181], foot2: [70, 177], ft2: 125, label: "Drop the back knee toward the floor" },
    ],
    steps: ["Take a long step forward and stay there, back heel lifted.", "Keep your torso tall.", "Lower straight down until both knees are bent about 90°.", "Push up through the front foot. Switch legs after your set."],
    tip: "Move like an elevator — straight down and up.", mistake: "Short stance, so the front knee shoots forward.",
  });
  def({
    id: "lunge", name: "Forward Lunge", match: /^(?!.*(split|bulgarian|static)).*\blunges?\b/i, muscles: ["Quads", "Glutes", "Balance"], track: "hip",
    kb2: "d", dur: 1400,
    frames: [
      { hip: [76, 112], t: 0, foot: [76, 181], foot2: [74, 181], ft2: 90, label: "Stand tall, feet together" },
      { hip: [106, 149], t: 5, foot: [138, 181], foot2: [74, 177], ft2: 125, label: "Step forward & drop the back knee" },
    ],
    steps: ["Stand tall with feet hip-width.", "Take a big step forward.", "Lower until both knees bend to about 90°, back knee just above the floor.", "Push through the front heel to step back to the start."],
    tip: "Keep your torso upright and your front knee over your foot.", mistake: "A short step that pushes the front knee far past the toes.",
  });
  def({
    id: "deadlift", name: "Deadlift", match: /^(?!.*(romanian|rdl|stiff)).*\bdeadlifts?\b|\btrap bar\b/i, muscles: ["Glutes", "Hamstrings", "Back"],
    track: "hand", thumbFrame: 0, props: [{ kind: "barbell", r: 20, back: true }],
    frames: [
      { foot: [100, 181], hip: [70, 126], t: 64, hand: [110, 166], eb: "b", label: "Bar over mid-foot, flat back" },
      { foot: [100, 181], hip: [101, 112], t: 0, hand: [107, 124], eb: "b", label: "Stand up tall, bar close" },
    ],
    steps: ["Bar over mid-foot, grip just outside your legs.", "Hips back, chest up, back flat, arms straight.", "Push the floor away and stand up, keeping the bar close to your legs.", "Lower it the same way: hips back first, then knees."],
    tip: "The dotted line is the bar: straight up and down, brushing your legs.", mistake: "Rounding the back or yanking the bar off the floor.",
  });
  def({
    id: "rdl", name: "Romanian Deadlift", match: /romanian|\brdl\b|stiff[- ]?leg|good ?mornings?/i, muscles: ["Hamstrings", "Glutes", "Lower back"],
    track: "hand", props: [{ kind: "barbell", back: true }],
    frames: [
      { ...FEET, hip: [108, 112], t: 0, label: "Stand tall, soft knees" },
      { ...FEET, hip: [80, 118], t: 76, hand: [111, 158], eb: "b", label: "Push hips back, bar slides down legs" },
    ],
    steps: ["Hold the bar at your hips, knees slightly bent.", "Push your hips back like closing a door with your butt.", "Slide the bar down your thighs until you feel a hamstring stretch.", "Squeeze your glutes to stand back up."],
    tip: "Hips go back, knees barely move — it's a hinge, not a squat.", mistake: "Rounding the back to reach lower.",
  });
  def({
    id: "legpress", name: "Leg Press", match: /leg press|hack squat/i, muscles: ["Quads", "Glutes"], track: "ankle", kb: "u",
    props: [
      { kind: "line", a: [57, 157], b: [22, 122], cls: "gear-line thick", back: true },
      { kind: "line", a: [42, 160], b: [76, 160], cls: "gear-line thick", back: true },
      { kind: "line", a: [58, 162], b: [58, 186], cls: "gear-line", back: true },
      { kind: "line", a: [100, 132], b: [172, 72], cls: "gear-line", back: true },
      { kind: "footplate", angle: 50, dx: 5, dy: -4 },
    ],
    frames: [
      { hip: [62, 150], t: 315, ua: 140, fa: 100, foot: [97, 120], ft: 320, label: "Knees bend toward your chest" },
      { hip: [62, 150], t: 315, ua: 140, fa: 100, foot: [113, 107], ft: 320, label: "Press the platform away" },
    ],
    steps: ["Sit with your back flat on the pad, feet shoulder-width on the platform.", "Release the safety and lower the platform until knees are about 90°.", "Press through your heels to push it back up.", "Stop just short of locking your knees."],
    tip: "Keep your lower back pressed into the seat.", mistake: "Locking the knees hard at the top.",
  });
  def({
    id: "legext", name: "Leg Extension", match: /leg extensions?/i, muscles: ["Quads"], track: "ankle",
    anchor: { hip: [80, 126] }, props: [...SEAT(58, 129, 44), { kind: "rect", x: 52, y: 70, w: 7, h: 60, back: true }, { kind: "pad", at: "ankle", r: 6, dy: 2 }],
    frames: [
      { t: 355, ua: 175, fa: 120, th: 90, sh: 180, ft: 90, label: "Knees bent, pad on shins" },
      { t: 355, ua: 175, fa: 120, th: 90, sh: 98, ft: 10, label: "Straighten & squeeze" },
    ],
    steps: ["Sit back, knees at the edge of the seat, pad on your lower shins.", "Straighten your legs to lift the pad.", "Squeeze your thighs for a second at the top.", "Lower slowly."],
    tip: "Go slow on the way down — that's where the work is.", mistake: "Swinging the weight with momentum.",
  });
  def({
    id: "legcurl", name: "Leg Curl", match: /leg curls?|hamstring curls?/i, muscles: ["Hamstrings"], track: "ankle", facing: -1,
    anchor: { hip: [92, 133] }, props: [{ kind: "rect", x: 20, y: 138, w: 116, h: 8, back: true }, { kind: "line", a: [40, 146], b: [40, 186], back: true }, { kind: "line", a: [120, 146], b: [120, 186], back: true }, { kind: "pad", at: "ankle", r: 6, dy: -6 }],
    frames: [
      { t: 270, hd: 10, ua: 185, fa: 100, th: 90, sh: 90, ft: 180, label: "Lie face down, legs long" },
      { t: 270, hd: 10, ua: 185, fa: 100, th: 92, sh: -15, ft: 75, label: "Curl heels toward your butt" },
    ],
    steps: ["Lie face down, pad just above your heels.", "Curl your heels toward your butt.", "Squeeze the back of your legs at the top.", "Lower slowly to almost straight."],
    tip: "Keep your hips pressed into the bench.", mistake: "Hips lifting off the pad.",
  });
  def({
    id: "hipthrust", name: "Hip Thrust", match: /hip thrusts?|glute bridges?/i, muscles: ["Glutes", "Hamstrings"], track: "hip", kb: "u", eb: "d",
    props: [{ kind: "rect", x: 8, y: 131, w: 48, h: 10, back: true }, { kind: "line", a: [32, 141], b: [32, 186], back: true }, { kind: "barbell", at: "hip", r: 13 }],
    frames: [
      { hip: [92, 152], t: 301, foot: [132, 181], handH: [2, -9], label: "Hips down, upper back on bench" },
      { hip: [98, 126], t: 272, foot: [132, 181], handH: [2, -9], label: "Drive hips up, squeeze glutes" },
    ],
    steps: ["Upper back on a bench, feet flat, bar over your hips.", "Tuck your chin and drive your hips up.", "At the top your body is a straight line from shoulders to knees.", "Squeeze your glutes, then lower with control."],
    tip: "Shins vertical at the top.", mistake: "Arching the lower back instead of using the glutes.",
  });
  def({
    id: "seatedcalf", name: "Seated Calf Raise", match: /seated calf/i, muscles: ["Calves"], track: "ankle",
    kb: "u", props: [...SEAT(64, 153, 36), { kind: "rect", x: 112, y: 184, w: 30, h: 4, back: true }, { kind: "pad", at: "hip", r: 6, dx: 32, dy: -9 }],
    frames: [
      { hip: [84, 148], t: 6, ua: 160, fa: 120, foot: [120, 180], ft: 90, label: "Heels down, pad on thighs" },
      { hip: [84, 148], t: 6, ua: 160, fa: 120, foot: [123, 172], ft: 135, label: "Push up onto your toes" },
    ],
    steps: ["Sit with the pad on your lower thighs, balls of your feet on the step.", "Let your heels drop for a stretch.", "Push up onto your toes as high as you can.", "Pause, then lower slowly."],
    tip: "Pause at the bottom — no bouncing.", mistake: "Tiny reps that skip the stretch.",
  });
  def({
    id: "calf", name: "Calf Raise", match: /^(?!.*seated).*(calf raises?|calves)/i, muscles: ["Calves"], track: "hip",
    anchor: { ground: 100 }, props: ["dumbbell"],
    frames: [
      { ...STAND, label: "Heels down" },
      { ...STAND, ft: 145, label: "Rise up onto your toes" },
    ],
    steps: ["Stand with the balls of your feet on a step or the floor.", "Push up onto your toes as high as you can.", "Pause and squeeze.", "Lower your heels slowly, all the way down."],
    tip: "Full range — big stretch at the bottom.", mistake: "Bouncing quickly through tiny reps.",
  });

  // ---- Chest ----
  const benchFrames = (dumb) => [
    { hip: [96, 121], t: 270, foot: [124, 181], kb: "u", hand: [52, 66], eb: "d", label: dumb ? "Dumbbells up over your chest" : "Arms straight over your chest" },
    { hip: [96, 121], t: 270, foot: [124, 181], kb: "u", hand: [dumb ? 56 : 62, dumb ? 108 : 102], eb: "d", label: dumb ? "Lower to the sides of your chest" : "Lower the bar to mid-chest" },
  ];
  def({
    id: "cgbench", name: "Close-Grip Bench Press", match: /close[- ]?grip (bench|press)|\bcgbp\b/i, muscles: ["Triceps", "Chest", "Front shoulders"], track: "hand",
    props: [...BENCH, "barbell"], viewNote: "Grip: hands shoulder-width, elbows tucked in",
    frames: [
      { hip: [96, 121], t: 270, foot: [124, 181], kb: "u", hand: [56, 66], eb: "d", label: "Arms straight, hands shoulder-width" },
      { hip: [96, 121], t: 270, foot: [124, 181], kb: "u", hand: [77, 104], eb: "d", label: "Lower to your lower chest, elbows close" },
    ],
    steps: ["Lie on the bench and grip the bar at shoulder-width (narrower than normal).", "Keep your elbows tucked close to your sides.", "Lower the bar to your lower chest.", "Press back up by straightening your arms."],
    tip: "Shoulder-width is close enough — a very narrow grip hurts the wrists.", mistake: "Letting the elbows flare out wide.",
  });
  def({
    id: "bench", name: "Bench Press", match: /^(?!.*(incline|dumbbell|\bdb\b)).*(bench press|chest press|floor press)/i, muscles: ["Chest", "Triceps", "Front shoulders"], track: "hand",
    props: [...BENCH, "barbell"], frames: benchFrames(false),
    steps: ["Lie on the bench, eyes under the bar, feet flat on the floor.", "Grip a bit wider than shoulders, squeeze shoulder blades together.", "Lower the bar to your mid-chest, elbows about 45° from your body.", "Press it back up over your shoulders."],
    tip: "Always use a spotter or safety arms when going heavy.", mistake: "Bouncing the bar off the chest or flaring elbows wide.",
  });
  def({
    id: "dbbench", name: "Dumbbell Bench Press", match: /^(?!.*incline).*(dumbbell (bench|chest) press|\bdb (bench|press)\b)/i, muscles: ["Chest", "Triceps", "Front shoulders"], track: "hand",
    props: [...BENCH, { kind: "dumbbell", end: true }], frames: benchFrames(true),
    steps: ["Sit with dumbbells on your knees, lie back and bring them over your chest.", "Lower them to the sides of your chest.", "Press them back up and slightly together.", "Keep your feet planted and back flat."],
    tip: "Start light — dumbbells need more balance than a bar.", mistake: "Letting the dumbbells drift too low and wide.",
  });
  const INCLINE = [
    { kind: "line", a: [34, 102], b: [97, 148], cls: "gear-line thick", back: true },
    { kind: "line", a: [96, 149], b: [124, 149], cls: "gear-line thick", back: true },
    { kind: "line", a: [100, 150], b: [100, 186], back: true },
  ];
  const inclineFrames = (dumb) => [
    { hip: [101, 141], t: 305, foot: [134, 181], kb: "u", hand: [66, 58], eb: "d", label: "Arms straight above your shoulders" },
    { hip: [101, 141], t: 305, foot: [134, 181], kb: "u", hand: [76, 100], eb: "d", label: dumb ? "Lower to your upper chest" : "Bar to your upper chest" },
  ];
  def({
    id: "inclinedb", name: "Incline Dumbbell Press", match: /incline (dumbbell|db)/i, muscles: ["Upper chest", "Front shoulders", "Triceps"], track: "hand",
    props: [...INCLINE, { kind: "dumbbell", end: true }], frames: inclineFrames(true),
    steps: ["Set the bench to about 30° and sit back with a dumbbell on each knee.", "Lie back and press them over your shoulders.", "Lower them to the sides of your upper chest.", "Press back up, slightly together."],
    tip: "A low incline (30°) hits the chest better than a steep one.", mistake: "Bench too steep — it turns into a shoulder press.",
  });
  def({
    id: "incline", name: "Incline Bench Press", match: /^(?!.*(walk|treadmill|dumbbell|\bdb\b)).*incline/i, muscles: ["Upper chest", "Front shoulders", "Triceps"], track: "hand",
    props: [...INCLINE, "barbell"], frames: inclineFrames(false),
    steps: ["Set the bench to about 30°.", "Lie back, grip a bit wider than shoulders.", "Lower to your upper chest.", "Press straight up over your shoulders."],
    tip: "A low incline (30°) hits the chest better than a steep one.", mistake: "Bench too steep — it turns into a shoulder press.",
  });
  def({
    id: "dbfly", name: "Dumbbell Fly", match: /^(?!.*(rear|reverse|cable|machine|pec deck)).*(\bfly\b|\bflyes?\b|\bflies\b)/i, muscles: ["Chest"],
    view: "front", noLegs: true, viewNote: "Lying on your back, seen from your feet",
    props: [{ kind: "rect", x: 80, y: 150, w: 40, h: 9, back: true }, { kind: "line", a: [100, 159], b: [100, 186], back: true }, { kind: "dumbbell", end: true }],
    frames: [
      { hip: [100, 152], t: 0, tl: 0.35, hl: 11, ua: -12, fa: -8, label: "Lying on the bench, weights together above chest" },
      { hip: [100, 152], t: 0, tl: 0.35, hl: 11, ua: 98, fa: 72, label: "Open wide in an arc, soft elbows" },
    ],
    steps: ["Lie on a flat bench with dumbbells pressed up over your chest, palms facing.", "Keep a small bend in your elbows.", "Open your arms out wide in a big arc until you feel a chest stretch.", "Hug them back up together over your chest."],
    tip: "Light weights — this is a stretch move, not a press.", mistake: "Dropping the arms too low or straightening the elbows.",
  });
  def({
    id: "fly", name: "Cable Crossover / Pec Deck", match: /^(?!.*(rear|reverse)).*(cable fly|crossover|cable cross|pec deck|machine fly|chest fly)/i, muscles: ["Chest"],
    view: "front", anchor: { ground: 100 }, viewNote: "Front view",
    props: [{ kind: "cable", from: [182, 34] }, { kind: "cable", at: "hand2", from: [18, 34] }],
    frames: [
      { ...STAND, ua: 58, fa: 72, label: "Arms open wide, slight elbow bend" },
      { ...STAND, ua: 188, fa: 202, label: "Hug the hands together in front" },
    ],
    steps: ["Hold the handles with a slight bend in your elbows.", "Open your arms wide until you feel a chest stretch.", "Bring your hands together in a big hugging arc.", "Squeeze your chest, then open slowly."],
    tip: "Keep the same small elbow bend the whole time.", mistake: "Turning it into a press by bending the elbows a lot.",
  });
  def({
    id: "pushup", name: "Push-Up", match: /push[- ]?ups?|press[- ]?ups?/i, muscles: ["Chest", "Triceps", "Core"], track: "shoulder",
    anchor: { toe: [31, 184] }, eb: "u",
    frames: [
      { t: 66, hd: 8, th: 246, sh: 246, ft: 196, hand: [140, 183], label: "Hands under shoulders, body straight" },
      { t: 83, hd: 8, th: 263, sh: 263, ft: 213, hand: [140, 183], label: "Lower your chest, body stays straight" },
    ],
    steps: ["Hands just wider than shoulders, body straight from head to heels.", "Brace your core and glutes.", "Lower until your chest is a fist above the floor, elbows at 45°.", "Push the floor away to the top."],
    tip: "Too hard? Do them with knees down or hands on a bench.", mistake: "Hips sagging or sticking up.",
  });
  def({
    id: "dips", name: "Dips", match: /\bdips?\b/i, muscles: ["Triceps", "Chest", "Front shoulders"], track: "shoulder", eb: "b", surfaces: [92], viewNote: "Feet stay off the floor — your arms hold you up",
    noGround: false, props: [{ kind: "line", a: [82, 92], b: [142, 92], cls: "gear-line thick", back: true }, { kind: "line", a: [136, 92], b: [136, 186], back: true }],
    frames: [
      { hip: [96, 84], t: 14, hand: [114, 92], th: 190, sh: 262, ft: 180, label: "Arms locked out on the bars" },
      { hip: [84, 108], t: 28, hand: [114, 92], th: 196, sh: 266, ft: 186, label: "Lower until elbows reach 90°" },
    ],
    steps: ["Grip the bars and lift yourself up with straight arms.", "Lean slightly forward and bend your elbows to lower down.", "Stop when your upper arms are about parallel to the floor.", "Press back up to straight arms."],
    tip: "Use an assisted dip machine or a band until you're strong enough.", mistake: "Dropping too deep and straining the shoulders.",
  });

  // ---- Shoulders ----
  const ohpFrames = [
    { ...FEET, hip: [100, 112], t: 0, handS: [9, -2], eb: "f", label: "Weight at your shoulders" },
    { ...FEET, hip: [100, 112], t: 0, handS: [3, -55], eb: "f", label: "Press straight overhead" },
  ];
  def({
    id: "arnold", name: "Arnold Press", match: /arnold press/i, muscles: ["Shoulders", "Triceps"], track: "hand",
    view: "front", anchor: { ground: 100 }, props: ["dbTurn"], viewNote: "Front view — watch the palms turn",
    frames: [
      { ...STAND, ua: 183, fa: 1, al: 0.82, rot: 0, label: "Weights at chin, palms facing you" },
      { ...STAND, ua: 132, fa: 4, al: 0.95, rot: 90, label: "Elbows open out, palms turning" },
      { ...STAND, ua: 100, fa: 4, rot: 180, label: "Palms now face forward" },
      { ...STAND, ua: 14, fa: 6, rot: 180, label: "Press straight overhead" },
    ],
    steps: ["Hold the dumbbells in front of your chin, palms facing you, elbows in front.", "Open your elbows out to the sides so your palms turn to face forward.", "Keep turning as you press straight up overhead.", "Reverse it on the way down: lower, then turn your palms back to face you."],
    tip: "One smooth move — turn and press together.", mistake: "Going too heavy and arching the lower back.",
  });
  def({
    id: "dbpress", name: "Dumbbell Shoulder Press", match: /dumbbell (shoulder|overhead) press|seated (shoulder|dumbbell) press/i, muscles: ["Shoulders", "Triceps"], track: "hand",
    props: [{ kind: "dumbbell", end: true }], frames: ohpFrames,
    steps: ["Hold the dumbbells at shoulder height, palms forward.", "Brace your belly and squeeze your glutes.", "Press straight up until your arms are straight.", "Lower back to your shoulders with control."],
    tip: "Seated with back support is easiest to learn.", mistake: "Arching the lower back to push the weight up.",
  });
  def({
    id: "ohp", name: "Overhead Press", match: /overhead press|shoulder press|military press|\bohp\b|push press/i, muscles: ["Shoulders", "Triceps", "Core"], track: "hand",
    props: [{ kind: "barbell", back: true }], frames: ohpFrames,
    steps: ["Stand tall, bar resting on the front of your shoulders.", "Squeeze glutes and brace your belly.", "Press straight up, moving your head back out of the way.", "Finish with arms locked over your head, then lower to shoulders."],
    tip: "The dotted line is the bar: straight up over the middle of your foot.", mistake: "Leaning back to push the weight up.",
  });
  def({
    id: "lateral", name: "Lateral Raise", match: /lateral raises?|side raises?/i, muscles: ["Side shoulders"], track: "hand",
    view: "front", anchor: { ground: 100 }, props: [{ kind: "dumbbell", end: true }], viewNote: "Front view",
    frames: [
      { ...STAND, ua: 172, fa: 174, label: "Arms by your sides" },
      { ...STAND, ua: 90, fa: 96, label: "Raise out to shoulder height" },
    ],
    steps: ["Hold light dumbbells at your sides, small bend in the elbows.", "Raise your arms out to the sides.", "Stop at shoulder height, like pouring water from a jug.", "Lower slowly."],
    tip: "Go light — this muscle is small.", mistake: "Shrugging or swinging the body to lift.",
  });
  def({
    id: "uprow", name: "Upright Row", match: /upright rows?/i, muscles: ["Side shoulders", "Traps"], track: "hand", eb: "f",
    view: "front", props: ["frontbar"], viewNote: "Front view",
    frames: [
      { ...STAND, hip: [100, 111], hand: [108, 124], label: "Bar at your thighs" },
      { ...STAND, hip: [100, 111], hand: [108, 86], eb: "f", label: "Pull to chest, elbows lead up & out" },
    ],
    steps: ["Hold a bar or dumbbells in front of your thighs, hands shoulder-width.", "Pull straight up along your body.", "Lead with your elbows — they go up and out.", "Stop at chest height and lower slowly."],
    tip: "Stopping at chest height is kinder to your shoulders.", mistake: "Hands too close together or pulling up to the chin.",
  });
  def({
    id: "frontraise", name: "Front Raise", match: /front raises?/i, muscles: ["Front shoulders"], track: "hand",
    anchor: { foot: [100, 181] }, props: [{ kind: "dumbbell", end: true }],
    frames: [
      { ...STAND, ua: 176, fa: 176, label: "Weights at your thighs" },
      { ...STAND, ua: 88, fa: 88, label: "Raise to shoulder height" },
    ],
    steps: ["Stand tall, dumbbells in front of your thighs.", "Lift with straight arms to shoulder height.", "Pause briefly.", "Lower with control."],
    tip: "Keep your torso still.", mistake: "Leaning back to swing the weight.",
  });
  def({
    id: "reardelt", name: "Rear Delt Fly", match: /rear delt|reverse fly|reverse pec/i, muscles: ["Rear shoulders", "Upper back"], track: "hand",
    view: "front", anchor: { ground: 100 }, props: [{ kind: "dumbbell", end: true }], viewNote: "Front view, bent forward",
    frames: [
      { t: 0, tl: 0.28, hd: 180, hl: 8, ua: 180, fa: 180, th: 172, sh: 190, label: "Bent forward, arms hanging" },
      { t: 0, tl: 0.28, hd: 180, hl: 8, ua: 94, fa: 98, th: 172, sh: 190, label: "Raise arms out to the sides" },
    ],
    steps: ["Hinge forward with a flat back until your chest faces the floor.", "Let light dumbbells hang under your shoulders.", "Raise your arms out to the sides with soft elbows.", "Squeeze your shoulder blades, then lower slowly."],
    tip: "Think 'arms out wide', not 'arms back'.", mistake: "Using heavy weights and jerking.",
  });
  def({
    id: "facepull", name: "Face Pull", match: /face pulls?/i, muscles: ["Rear shoulders", "Upper back"], track: "hand",
    props: [{ kind: "cable", from: [194, 60] }, "handle"],
    frames: [
      { hip: [100, 111], t: 356, foot: [106, 181], foot2: [86, 181], ua: 86, fa: 86, label: "Arms reaching forward" },
      { hip: [100, 111], t: 356, foot: [106, 181], foot2: [86, 181], ua: 268, fa: 20, al: 0.5, label: "Pull to your face, elbows high & wide" },
    ],
    steps: ["Set the cable at face height with a rope.", "Pull the rope toward your face, elbows high and wide.", "Pull the ends apart beside your ears.", "Return slowly."],
    tip: "Great for posture — go light and controlled.", mistake: "Pulling low to the chest like a row.",
  });
  def({
    id: "shrug", name: "Shrugs", match: /shrugs?/i, muscles: ["Traps"], track: "hand",
    view: "front", anchor: { ground: 100 }, props: [{ kind: "dumbbell", end: true }], viewNote: "Front view",
    frames: [
      { ...STAND, ua: 176, fa: 180, label: "Arms long, shoulders down" },
      { ...STAND, ua: 176, fa: 180, sy: 9, label: "Shoulders up to your ears" },
    ],
    steps: ["Stand tall holding the weights at your sides.", "Lift your shoulders straight up toward your ears.", "Hold for a second.", "Lower all the way down."],
    tip: "Straight up and down — no rolling.", mistake: "Bending the elbows to help.",
  });

  // ---- Back ----
  def({
    id: "chinup", name: "Chin-Up", grip: true, match: /chin[- ]?ups?|underhand pull[- ]?ups?/i, muscles: ["Lats", "Biceps", "Upper back"], track: "shoulder",
    anchor: { hand: [110, 18] }, noGround: true, viewNote: "Grip: palms face you, hands shoulder-width",
    props: [{ kind: "line", a: [60, 18], b: [160, 18], cls: "gear-line thick", back: true }],
    frames: [
      { t: 0, ua: 2, fa: 2, th: 165, sh: 235, ft: 160, label: "Hang, palms facing you" },
      { t: 2, ua: 160, fa: 12, th: 160, sh: 235, ft: 160, label: "Pull your chin over the bar" },
    ],
    steps: ["Grab the bar with palms facing you, hands about shoulder-width.", "Hang with straight arms, shoulders pulled down.", "Pull until your chin is over the bar, elbows driving down.", "Lower all the way to straight arms."],
    tip: "Chin-ups use more biceps — usually a bit easier than pull-ups.", mistake: "Kicking the legs or only doing half reps.",
  });
  def({
    id: "pullup", name: "Pull-Up", grip: true, match: /pull[- ]?ups?|muscle[- ]?ups?/i, muscles: ["Lats", "Upper back", "Biceps"], track: "shoulder",
    view: "front", noGround: true, eb: "d", viewNote: "Front view — wide grip, palms face away",
    props: [{ kind: "line", a: [42, 18], b: [158, 18], cls: "gear-line thick", back: true }],
    frames: [
      { hip: [100, 112], t: 0, hand: [140, 18], th: 180, sh: 182, ft: 180, label: "Hang, hands wider than shoulders" },
      { hip: [100, 80], t: 0, hand: [140, 18], th: 180, sh: 182, ft: 180, label: "Pull your chin over the bar, elbows down" },
    ],
    steps: ["Grab the bar with palms facing away, hands wider than your shoulders.", "Hang with straight arms, shoulders pulled down.", "Pull your elbows down to your sides until your chin is over the bar.", "Lower all the way to straight arms."],
    tip: "Can't do one yet? Use a band, the assisted machine, or slow lowering only.", mistake: "Kipping or only doing half reps.",
  });
  def({
    id: "pulldown", name: "Lat Pulldown", match: /pull[- ]?downs?|lat pull/i, muscles: ["Lats", "Biceps"], track: "hand", eb: "d",
    props: [...SEAT(72, 141, 44), { kind: "line", a: [110, 120], b: [124, 120], cls: "gear-line", back: true }, { kind: "cable", from: [98, 6] }, "handle"],
    frames: [
      { hip: [94, 138], t: 352, th: 90, sh: 180, hand: [96, 37], label: "Arms straight up, grip the bar" },
      { hip: [94, 138], t: 346, th: 90, sh: 180, hand: [99, 92], label: "Pull the bar to your upper chest" },
    ],
    steps: ["Sit with knees under the pads, grip wide.", "Lean back slightly and pull the bar to your upper chest.", "Drive your elbows down to your sides.", "Let the bar rise slowly until arms are straight."],
    tip: "Pull with your elbows, not your hands.", mistake: "Pulling the bar behind the neck or swinging back.",
  });
  def({
    id: "row", name: "Barbell Row", match: /barbell rows?|bent[- ]over rows?|t[- ]?bar|pendlay/i, muscles: ["Upper back", "Lats", "Biceps"], track: "hand", eb: "u",
    props: [{ kind: "barbell", back: true }],
    frames: [
      { ...FEET, hip: [75, 113], t: 70, hand: [118, 154], label: "Hinge forward, bar hanging" },
      { ...FEET, hip: [75, 113], t: 70, hand: [97, 118], label: "Pull to your belly, elbows back" },
    ],
    steps: ["Hinge forward with a flat back, knees soft.", "Let the bar hang under your shoulders.", "Pull it to your belly button, elbows back.", "Lower it slowly to straight arms."],
    tip: "Keep your back angle the same every rep.", mistake: "Standing up as you pull.",
  });
  def({
    id: "dbrow", name: "Dumbbell Row", match: /dumbbell rows?|one[- ]arm rows?|single[- ]arm rows?/i, muscles: ["Lats", "Upper back", "Biceps"], track: "hand",
    facing: -1, eb: "u", eb2: "b", surfaces: [151],
    props: [{ kind: "rect", x: 24, y: 151, w: 120, h: 8, back: true }, { kind: "line", a: [36, 159], b: [36, 186], back: true }, { kind: "line", a: [132, 159], b: [132, 186], back: true }, { kind: "dumbbell1" }],
    frames: [
      { hip: [100, 115], t: 282, hd: -6, th: 174, sh: 182, th2: 180, sh2: 90, ft2: 180, hand: [58, 168], hand2: [34, 151], label: "Knee & hand on the bench, arm hanging" },
      { hip: [100, 115], t: 282, hd: -6, th: 174, sh: 182, th2: 180, sh2: 90, ft2: 180, hand: [90, 130], hand2: [34, 151], label: "Pull the dumbbell to your hip" },
    ],
    steps: ["One knee and hand on a bench, back flat like a table.", "Let the dumbbell hang straight down.", "Pull it to your hip, elbow close to your body.", "Lower until your arm is straight."],
    tip: "Imagine starting a lawnmower — slowly.", mistake: "Twisting the torso to lift the weight.",
  });
  def({
    id: "cablerow", name: "Seated Cable Row", match: /cable rows?|seated rows?|machine rows?/i, muscles: ["Upper back", "Lats", "Biceps"], track: "hand", kb: "u",
    props: [{ kind: "rect", x: 40, y: 160, w: 70, h: 7, back: true }, { kind: "line", a: [146, 148], b: [150, 186], cls: "gear-line thick", back: true }, { kind: "cable", from: [188, 130] }, "handle"],
    frames: [
      { hip: [74, 155], t: 16, foot: [138, 166], ft: 15, hand: [143, 118], label: "Arms long, chest up" },
      { hip: [74, 155], t: -8, foot: [138, 166], ft: 15, hand: [84, 129], label: "Pull to your belly, squeeze back" },
    ],
    steps: ["Sit tall, feet on the platform, knees slightly bent.", "Pull the handle to your belly.", "Squeeze your shoulder blades together.", "Reach forward slowly to straight arms."],
    tip: "Chest proud, no rounding forward.", mistake: "Rocking the whole body back and forth.",
  });

  // ---- Arms ----
  def({
    id: "preacher", name: "Preacher Curl", match: /preacher|scott curl/i, muscles: ["Biceps"], track: "hand",
    anchor: { hip: [80, 140] }, props: [...SEAT(62, 143, 34), { kind: "line", a: [92, 101], b: [117, 128], cls: "gear-line thick", back: true }, { kind: "line", a: [114, 128], b: [114, 186], back: true }, { kind: "dumbbell1", end: true }],
    frames: [
      { t: 10, th: 90, sh: 180, ua: 140, fa: 140, label: "Upper arm flat on the pad" },
      { t: 10, th: 90, sh: 180, ua: 140, fa: 8, label: "Curl up, upper arm stays on pad" },
    ],
    steps: ["Sit so your armpit is snug at the top of the pad.", "Upper arm stays flat on the pad.", "Curl the weight up toward your shoulder.", "Lower slowly until your arm is almost straight."],
    tip: "Don't fully lock out at the bottom — keep tension.", mistake: "Lifting the elbow off the pad.",
  });
  def({
    id: "bbcurl", name: "Barbell Curl", match: /^(?!.*(preacher|reverse)).*(barbell|ez[- ]?bar|\bbb\b).*\bcurls?\b/i, muscles: ["Biceps", "Forearms"], track: "hand",
    anchor: { foot: [100, 181] }, props: [{ kind: "barbell", r: 11 }], viewNote: "Grip: palms face up, hands shoulder-width",
    frames: [
      { ...STAND, ua: 182, fa: 182, label: "Bar at your thighs, elbows at sides" },
      { ...STAND, ua: 176, fa: 20, label: "Curl up, elbows stay put" },
    ],
    steps: ["Stand tall, bar at your thighs, palms facing forward, hands shoulder-width.", "Keep elbows pinned to your sides.", "Curl the bar up toward your shoulders.", "Lower slowly to straight arms."],
    tip: "Only your forearms move.", mistake: "Leaning back and swinging the bar up.",
  });
  def({
    id: "curl", name: "Biceps Curl", match: /^(?!.*(leg|hamstring|wrist|preacher|hammer|cross[- ]?body|neutral)).*\bcurls?\b/i, muscles: ["Biceps", "Forearms"], track: "hand",
    anchor: { foot: [100, 181] }, props: ["dbEnd"], viewNote: "Grip: palms face up ✋ (weight seen end-on)",
    frames: [
      { ...STAND, ua: 182, fa: 182, label: "Arms straight, elbows at sides" },
      { ...STAND, ua: 176, fa: 20, label: "Curl up, elbows stay put" },
    ],
    steps: ["Stand tall, weights at your sides, palms facing forward.", "Keep elbows pinned to your sides.", "Curl the weight up toward your shoulders, palms facing up.", "Lower slowly to straight arms."],
    tip: "Only your forearms move.", mistake: "Swinging the back or letting elbows drift forward.",
  });
  def({
    id: "hammer", name: "Hammer Curl", match: /hammer[- ]?curls?|cross[- ]?body curls?|neutral[- ]grip curls?/i, muscles: ["Biceps", "Brachialis", "Forearms"], track: "hand",
    anchor: { foot: [100, 181] }, props: ["dbHammer"], viewNote: "Grip: thumbs up 👍, palms face each other",
    frames: [
      { ...STAND, ua: 182, fa: 182, label: "Thumbs up, palms facing your legs" },
      { ...STAND, ua: 176, fa: 20, label: "Curl up, thumbs stay on top" },
    ],
    steps: ["Stand tall, weights at your sides, palms facing your thighs.", "Keep elbows pinned and thumbs pointing up the whole time.", "Curl the weight up like lifting a hammer.", "Lower slowly to straight arms — don't twist your wrists."],
    tip: "Your palms never turn up — that's what makes it a hammer curl.", mistake: "Turning the wrists or swinging the weight up.",
  });
  def({
    id: "pushdown", name: "Triceps Pushdown", match: /^(?!.*overhead).*(push[- ]?downs?|tricep(s)? (extension|pushdown))/i, muscles: ["Triceps"], track: "hand",
    anchor: { foot: [94, 181] }, props: [{ kind: "cable", from: [128, 6] }, "handle"],
    frames: [
      { t: 8, ua: 186, fa: 62, th: 180, sh: 180, label: "Elbows tucked, hands at chest" },
      { t: 8, ua: 186, fa: 176, th: 180, sh: 180, label: "Push down to straight arms" },
    ],
    steps: ["Stand facing the cable, elbows tucked at your sides.", "Push the handle down until your arms are straight.", "Squeeze the back of your arms.", "Let it rise slowly to about chest height."],
    tip: "Elbows stay glued to your ribs.", mistake: "Leaning over the bar and using bodyweight.",
  });
  def({
    id: "skull", name: "Skull Crusher", match: /skull ?crushers?|lying triceps/i, muscles: ["Triceps"], track: "hand", kb: "u",
    props: [...BENCH, "barbell"],
    frames: [
      { hip: [96, 121], t: 270, foot: [124, 181], ua: 345, fa: 345, label: "Arms straight up" },
      { hip: [96, 121], t: 270, foot: [124, 181], ua: 345, fa: 238, label: "Bend elbows, bar toward forehead" },
    ],
    steps: ["Lie on a bench holding the bar over your chest.", "Keep upper arms still and bend at the elbows.", "Lower the bar toward your forehead.", "Straighten your arms back up."],
    tip: "Use an EZ bar if your wrists hurt.", mistake: "Elbows flaring out wide.",
  });
  def({
    id: "ohtri", name: "Overhead Triceps Extension", match: /overhead (triceps|tricep) extension|french press/i, muscles: ["Triceps"], track: "hand",
    anchor: { foot: [100, 181] }, props: [{ kind: "dumbbell1", hang: true }],
    frames: [
      { ...STAND, ua: 2, fa: 2, label: "Weight straight overhead" },
      { ...STAND, ua: 2, fa: -168, label: "Lower behind your head" },
    ],
    steps: ["Hold one dumbbell with both hands over your head.", "Keep elbows pointing up, close to your head.", "Lower the weight behind your head.", "Straighten your arms to lift it back up."],
    tip: "Brace your core so your back doesn't arch.", mistake: "Elbows flaring wide.",
  });

  // ---- Core ----
  def({
    id: "plank", name: "Plank", match: /planks?\b|hollow hold/i, muscles: ["Core", "Shoulders"],
    anchor: { hand: [176, 184] }, dur: 1600, hold: 600,
    frames: [
      { t: 80, hd: 8, ua: 180, fa: 90, th: 260, sh: 260, ft: 210, label: "Straight line, breathe" },
      { t: 79, hd: 10, ua: 180, fa: 90, th: 259, sh: 259, ft: 209, label: "Squeeze glutes & belly" },
    ],
    steps: ["Forearms on the floor, elbows under shoulders.", "Step your feet back so your body is a straight line.", "Squeeze your glutes and pull your belly in.", "Hold and keep breathing."],
    tip: "Start with 20–30 seconds and build up.", mistake: "Hips too high or sagging down.",
  });
  def({
    grip: true, id: "legraise", name: "Hanging Leg Raise", match: /leg raises?|knee raises?|toes to bar/i, muscles: ["Abs", "Hip flexors"], track: "ankle",
    anchor: { hand: [110, 18] }, noGround: true, props: [{ kind: "line", a: [60, 18], b: [160, 18], cls: "gear-line thick", back: true }],
    frames: [
      { t: 0, ua: 0, fa: 0, th: 180, sh: 180, ft: 120, label: "Hang still" },
      { t: -8, ua: 0, fa: 0, th: 88, sh: 92, ft: 30, label: "Lift legs to hip height" },
    ],
    steps: ["Hang from a bar with straight arms.", "Brace your abs so you don't swing.", "Lift your legs to hip height (bend knees to make it easier).", "Lower slowly."],
    tip: "Knee raises first, straight legs later.", mistake: "Swinging to get the legs up.",
  });
  def({
    id: "crunch", name: "Crunch / Sit-Up", match: /sit[- ]?ups?|^(?!.*cable).*crunch(es)?|ab ?wheel|v[- ]?ups?/i, muscles: ["Abs"], track: "shoulder",
    anchor: { ground: 110 },
    frames: [
      { t: 270, ua: 30, fa: 160, th: 50, sh: 150, label: "Lie back, knees bent" },
      { t: 335, hd: 15, ua: 95, fa: 225, th: 50, sh: 150, label: "Curl up toward your knees" },
    ],
    steps: ["Lie on your back, knees bent, feet flat.", "Hands crossed on your chest (or lightly by your head).", "Curl your shoulders off the floor toward your knees.", "Lower back down slowly."],
    tip: "Breathe out as you come up.", mistake: "Pulling on your neck with your hands.",
  });
  def({
    id: "cablecrunch", name: "Cable Crunch", match: /cable crunch/i, muscles: ["Abs"], track: "shoulder",
    anchor: { knee: [92, 182] }, props: [{ kind: "cable", from: [116, 8] }, "handle"],
    frames: [
      { t: 10, ua: 160, fa: -30, th: 180, sh: 270, ft: 180, label: "Kneel tall, rope by your head" },
      { t: 80, hd: 20, ua: 230, fa: 40, th: 165, sh: 270, ft: 180, label: "Curl elbows down to your thighs" },
    ],
    steps: ["Kneel facing the cable, hold the rope beside your head.", "Keep hips still and curl your chest down toward your thighs.", "Squeeze your abs at the bottom.", "Uncurl slowly."],
    tip: "Round your spine — don't just bow at the hips.", mistake: "Sitting back and pulling with the arms.",
  });
  def({
    id: "climber", name: "Mountain Climbers", match: /mountain climbers?/i, muscles: ["Core", "Cardio"],
    anchor: { hand: [148, 183] }, loop: true, dur: 420,
    frames: [
      { t: 66, hd: 8, ua: 180, fa: 180, th: 115, sh: 245, ft: 225, th2: 246, sh2: 246, ft2: 196, label: "Drive one knee in" },
      { t: 66, hd: 8, ua: 180, fa: 180, th: 246, sh: 246, ft: 196, th2: 115, sh2: 245, ft2: 225, label: "Switch legs" },
    ],
    steps: ["Start in a high plank, hands under shoulders.", "Drive one knee toward your chest.", "Switch legs quickly, like running in place.", "Keep hips low and steady."],
    tip: "Go slower with good form before going fast.", mistake: "Hips bouncing high in the air.",
  });
  def({
    id: "burpee", name: "Burpees", match: /burpees?|\bhiit\b|circuit/i, muscles: ["Full body", "Cardio"],
    anchor: { ground: 100 }, loop: true, dur: 560,
    frames: [
      { ...STAND, label: "Stand" },
      { t: 60, ua: 160, fa: 180, th: 60, sh: 200, label: "Squat, hands on the floor" },
      { t: 66, hd: 8, ua: 180, fa: 180, th: 246, sh: 246, ft: 196, label: "Feet back to a plank" },
      { t: 60, ua: 160, fa: 180, th: 60, sh: 200, label: "Feet back in" },
      { t: 0, ua: 22, fa: 14, th: 180, sh: 180, ft: 130, dy: 18, label: "Jump up, arms high" },
    ],
    steps: ["Squat down and put your hands on the floor.", "Jump or step your feet back into a plank.", "Jump your feet back in by your hands.", "Explode up with a jump and reach high."],
    tip: "Step back instead of jumping to make it easier.", mistake: "Letting the hips sag in the plank.",
  });
  def({
    id: "jacks", name: "Jumping Jacks", match: /jumping jacks?|star jumps?/i, muscles: ["Cardio", "Full body"],
    view: "front", anchor: { ground: 100 }, dur: 380, hold: 40,
    frames: [
      { ...STAND, ua: 172, fa: 172, th: 178, sh: 178, label: "Feet together" },
      { ...STAND, ua: 20, fa: 10, th: 160, sh: 160, dy: 6, label: "Jump out, arms up" },
    ],
    steps: ["Stand with feet together, arms by your sides.", "Jump your feet out while raising your arms overhead.", "Jump back to the start.", "Keep a steady rhythm."],
    tip: "Land softly on the balls of your feet.", mistake: "Landing flat and heavy.",
  });

  // ---- Cardio ----
  const RUN = [
    { t: 12, ua: 150, fa: 70, ua2: 215, fa2: 140, th: 125, sh: 200, ft: 100, th2: 205, sh2: 250, ft2: 160, label: "Run tall" },
    { t: 12, ua: 185, fa: 110, ua2: 185, fa2: 110, th: 175, sh: 190, ft: 95, th2: 165, sh2: 230, ft2: 130, dy: 4 },
    { t: 12, ua: 215, fa: 140, ua2: 150, fa2: 70, th: 205, sh: 250, ft: 160, th2: 125, sh2: 200, ft2: 100, label: "Quick, light steps" },
    { t: 12, ua: 185, fa: 110, ua2: 185, fa2: 110, th: 165, sh: 230, ft: 130, th2: 175, sh2: 190, ft2: 95, dy: 4 },
  ];
  const WALK = [
    { t: 3, ua: 160, fa: 140, ua2: 200, fa2: 190, th: 160, sh: 185, ft: 90, th2: 200, sh2: 210, ft2: 130, label: "Walk tall" },
    { t: 3, ua: 180, fa: 170, ua2: 180, fa2: 170, th: 180, sh: 180, th2: 175, sh2: 200, ft2: 105 },
    { t: 3, ua: 200, fa: 190, ua2: 160, fa2: 140, th: 200, sh: 210, ft: 130, th2: 160, sh2: 185, ft2: 90, label: "Swing arms naturally" },
    { t: 3, ua: 180, fa: 170, ua2: 180, fa2: 170, th: 175, sh: 200, ft: 105, th2: 180, sh2: 180 },
  ];
  const TREAD = [{ kind: "rect", x: 30, y: 184, w: 150, h: 6, back: true }, { kind: "line", a: [168, 184], b: [176, 112], cls: "gear-line thick", back: true }, { kind: "line", a: [176, 112], b: [150, 106], cls: "gear-line", back: true }];
  def({
    id: "inclinewalk", grip: true, name: "Incline Walk", match: /incline (walk|treadmill)|hill walk/i, muscles: ["Heart", "Glutes", "Calves"],
    anchor: { ground: 98 }, loop: true, dur: 640, noGround: true,
    props: [{ kind: "line", a: [24, 196], b: [182, 176], cls: "gear-line thick", back: true }, { kind: "line", a: [170, 178], b: [178, 106], cls: "gear-line thick", back: true }, { kind: "line", a: [178, 106], b: [152, 100], cls: "gear-line", back: true }],
    frames: WALK.map((p) => ({ ...p, t: 10 })),
    steps: ["Set the treadmill to an incline (start around 5–8%).", "Walk at a brisk pace, standing tall.", "Swing your arms; let go of the rails.", "Take normal-length steps uphill."],
    tip: "Holding the rails makes it much easier than it looks — let go!", mistake: "Leaning back while gripping the handles.",
  });
  def({
    id: "treadmill", grip: true, name: "Treadmill Run", match: /treadmill/i, muscles: ["Heart", "Legs"],
    anchor: { ground: 96 }, loop: true, dur: 430, props: TREAD, frames: RUN,
    steps: ["Start slow to warm up for 3–5 minutes.", "Stand tall, look ahead, not down.", "Land under your hips with short quick steps.", "Hold the rails only to get on and off."],
    tip: "Use the safety clip so the belt stops if you slip.", mistake: "Holding the rails and leaning back.",
  });
  def({
    id: "run", grip: true, name: "Running", match: /\b(run|running|jog|jogging|sprints?)\b/i, muscles: ["Heart", "Legs"],
    anchor: { ground: 100 }, loop: true, dur: 430, frames: RUN,
    steps: ["Warm up with a few minutes of walking.", "Run tall with relaxed shoulders.", "Short, light steps landing under your hips.", "Breathe steadily — you should be able to talk in short sentences."],
    tip: "New to running? Try run 1 min / walk 1 min.", mistake: "Big over-striding steps landing on the heels.",
  });
  def({
    id: "stairs", grip: true, name: "Stair Climber", match: /stair ?climber|stairmaster|stepper|step[- ]?ups?|stairs?/i, muscles: ["Glutes", "Quads", "Heart"],
    loop: true, dur: 650, props: ["steps"], kb: "f", kb2: "f",
    frames: [
      { hip: [100, 102], t: 8, ua: 160, fa: 120, ua2: 200, fa2: 160, foot: [114, 137], foot2: [82, 153], ft2: 90, label: "Step up with your whole foot" },
      { hip: [100, 102], t: 8, ua: 200, fa: 160, ua2: 160, fa2: 120, foot: [82, 153], foot2: [114, 137], ft2: 90, label: "Push through your heel" },
    ],
    steps: ["Stand tall and step with your whole foot on each step.", "Push through the heel to lift yourself.", "Keep a steady pace you can hold.", "Hold the rails lightly only for balance."],
    tip: "Slower and upright beats fast and hunched.", mistake: "Leaning on the rails so your legs do less work.",
  });
  const ELLIPSE = (a) => [100 + 22 * Math.cos(a * D), 170 + 7 * Math.sin(a * D)];
  def({
    id: "elliptical", grip: true, name: "Elliptical", match: /elliptical|cross ?trainer/i, muscles: ["Heart", "Legs", "Arms"],
    loop: true, dur: 380, eb: "d",
    props: [{ kind: "rect", x: 64, y: 178, w: 90, h: 6, back: true }, { kind: "line", a: [140, 182], b: [140, 60], cls: "gear-line thick", back: true }],
    frames: [0, 90, 180, 270].map((a, i) => ({
      hip: [96, 104], t: 4, foot: ELLIPSE(a), foot2: ELLIPSE(a + 180),
      hand: [126 + 8 * Math.cos(a * D), 86], hand2: [126 - 8 * Math.cos(a * D), 86],
      label: i === 0 ? "Smooth ovals with your feet" : i === 2 ? "Push & pull the handles" : undefined,
    })),
    steps: ["Step on the pedals and hold the moving handles.", "Push the pedals in smooth ovals.", "Push and pull the handles to use your arms too.", "Stand tall, heels down."],
    tip: "Pedal backwards sometimes to work the legs differently.", mistake: "Leaning on the handles and only moving the legs.",
  });
  def({
    id: "walk", grip: true, name: "Walking", match: /\b(walk|walking|hike|hiking)\b/i, muscles: ["Heart", "Legs"],
    anchor: { ground: 100 }, loop: true, dur: 620, frames: WALK,
    steps: ["Stand tall, shoulders relaxed.", "Step heel to toe at a brisk pace.", "Swing your arms naturally.", "Keep a pace where you're slightly out of breath."],
    tip: "Aim for 20–30 minutes; brisk is better than long and slow.", mistake: "Hunching over or looking at your phone.",
  });
  const BIKE = [
    { kind: "line", a: [64, 120], b: [76, 186], cls: "gear-line thick", back: true },
    { kind: "line", a: [56, 120], b: [76, 120], cls: "gear-line thick", back: true },
    { kind: "line", a: [76, 160], b: [140, 110], cls: "gear-line thick", back: true },
    { kind: "line", a: [140, 110], b: [146, 92], cls: "gear-line thick", back: true },
    { kind: "line", a: [140, 110], b: [130, 186], cls: "gear-line thick", back: true },
    { kind: "rect", x: 56, y: 182, w: 96, h: 5, back: true },
  ];
  const PEDAL = (a) => [92 + 14 * Math.cos(a * D), 166 + 14 * Math.sin(a * D)];
  def({
    id: "bike", grip: true, name: "Cycling", match: /\b(cycling|cycle|bike|biking|spin)\b|stationary bike/i, muscles: ["Heart", "Quads", "Glutes"],
    loop: true, dur: 300, props: BIKE, eb: "d",
    frames: [0, 90, 180, 270].map((a, i) => ({
      hip: [66, 114], t: 38, foot: PEDAL(a), foot2: PEDAL(a + 180), hand: [143, 94],
      label: i === 0 ? "Pedal in smooth circles" : i === 2 ? "Keep your hips still" : undefined,
    })),
    steps: ["Set the seat so your knee is slightly bent at the bottom.", "Hold the bars lightly, back flat.", "Pedal in smooth circles.", "Add resistance to make it harder, not just faster."],
    tip: "Seat height at your hip bone when standing next to the bike.", mistake: "Seat too low, so knees stay very bent.",
  });
  def({
    id: "rower", grip: true, name: "Rowing Machine", match: /rowing machine|\brower\b|\berg\b|\browing\b/i, muscles: ["Back", "Legs", "Heart"],
    dur: 800, hold: 150, kb: "u", eb: "d", track: "hip",
    props: [{ kind: "rect", x: 20, y: 172, w: 160, h: 6, back: true }, { kind: "line", a: [150, 174], b: [158, 148], cls: "gear-line thick", back: true }, { kind: "cable", from: [176, 150] }, "handle"],
    frames: [
      { hip: [110, 164], t: 30, foot: [150, 166], ft: 40, hand: [150, 140], label: "Catch: knees bent, arms long" },
      { hip: [80, 164], t: -16, foot: [150, 166], ft: 40, hand: [100, 138], label: "Legs push, lean back, pull" },
    ],
    steps: ["Strap your feet in, sit tall holding the handle.", "Push with your legs first.", "Then lean back slightly and pull the handle to your ribs.", "Return: arms, then body, then knees."],
    tip: "Order: legs → body → arms, then reverse.", mistake: "Pulling with arms before the legs push.",
  });
  def({
    id: "rope", name: "Jump Rope", match: /jump ?rope|skipping/i, muscles: ["Heart", "Calves"],
    anchor: { ground: 100 }, dur: 300, hold: 30, props: [{ kind: "rope" }],
    frames: [
      { t: 0, ua: 170, fa: 130, ua2: 170, fa2: 130, th: 180, sh: 180, ft: 110, label: "Small hops" },
      { t: 0, ua: 170, fa: 130, ua2: 170, fa2: 130, th: 178, sh: 182, ft: 125, dy: 12, label: "Turn with your wrists" },
    ],
    steps: ["Elbows close to your sides, rope behind your heels.", "Turn the rope with your wrists, not your arms.", "Hop just a couple of centimetres off the floor.", "Land softly on the balls of your feet."],
    tip: "Rope length: stand on it, handles reach your armpits.", mistake: "Jumping too high and tiring out fast.",
  });
  def({
    id: "swim", name: "Swimming", match: /swim|swimming/i, muscles: ["Full body", "Heart"],
    anchor: { hip: [66, 118] }, loop: true, dur: 600, props: [{ kind: "water", y: 108 }], noGround: true,
    frames: [
      { t: 90, ua: 85, fa: 85, ua2: 180, fa2: 220, th: 265, sh: 270, ft: 270, th2: 275, sh2: 268, ft2: 270, label: "Reach long" },
      { t: 90, ua: 180, fa: 190, ua2: 300, fa2: 30, th: 275, sh: 268, ft: 270, th2: 265, sh2: 270, ft2: 270 },
      { t: 90, ua: 260, fa: 260, ua2: 85, fa2: 85, th: 265, sh: 270, ft: 270, th2: 275, sh2: 268, ft2: 270, label: "Pull & kick" },
      { t: 90, ua: 20, fa: 60, ua2: 180, fa2: 190, th: 275, sh: 268, ft: 270, th2: 265, sh2: 270, ft2: 270 },
    ],
    steps: ["Float flat with your face in the water.", "Reach one arm forward while the other pulls back.", "Kick small and fast from your hips.", "Turn your head to the side to breathe."],
    tip: "Breathe out under water so you're ready to breathe in.", mistake: "Lifting the head forward, which sinks the legs.",
  });

  // ---------- Public API ----------
  const cache = new Map();
  function find(name) {
    const key = String(name || "").trim().toLowerCase();
    if (!key) return null;
    if (cache.has(key)) return cache.get(key);
    const g = G.find((x) => x.match.test(key)) || null;
    cache.set(key, g);
    return g;
  }

  // Square viewBox around the figure (and its gear) so it fills the frame
  function bbox(ex, poses, withGear) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (q, r = 0) => { x0 = Math.min(x0, q[0] - r); y0 = Math.min(y0, q[1] - r); x1 = Math.max(x1, q[0] + r); y1 = Math.max(y1, q[1] + r); };
    poses.forEach((p) => {
      const j = solve(p, ex);
      grow(j.head, 11);
      [j.S, j.H, ...j.arm, ...j.arm2, ...(ex.noLegs ? [] : [...j.leg, ...j.leg2])].forEach((q) => grow(q, 5));
      [j.arm[2], j.arm2[2]].forEach((q) => grow(q, 10)); // fingers and dumbbell heads reach past the wrist
      (ex.props || []).forEach((pr) => {
        if (pr === "barbell" || pr.kind === "barbell") grow(pr.at === "hip" ? j.H : j.arm[2], (pr.r || 14) + 2);
        if (!withGear) return;
        if (pr.kind === "rect") { grow([pr.x, pr.y]); grow([pr.x + pr.w, pr.y + pr.h]); }
        if (pr.kind === "line") { grow(pr.a); grow(pr.b); }
      });
    });
    if (withGear && !ex.noGround) y1 = Math.max(y1, GROUND + 3);
    // leave room above the head for the caption pill
    if (withGear && ex.viewNote) y0 -= Math.max(x1 - x0, y1 - y0) * 0.1 + 6;
    const pad = withGear ? 10 : 4;
    const side = Math.max(x1 - x0, y1 - y0) + pad * 2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return `${f(cx - side / 2)} ${f(cy - side / 2)} ${f(side)} ${f(side)}`;
  }

  function svg(ex, pose, k, cls, vb, path) {
    return `<svg class="${cls}" viewBox="${vb || "0 0 200 200"}" aria-hidden="true">${figureSVG(ex, pose, k, path)}</svg>`;
  }

  // Small still picture for the exercise card (the "working" position)
  const thumbCache = new Map();
  function thumb(g) {
    if (!thumbCache.has(g.id)) {
      const p = g.frames[g.thumbFrame ?? (g.loop ? 0 : g.frames.length - 1)];
      thumbCache.set(g.id, svg(g, p, 0.5, "fig thumb", bbox(g, [p], false)));
    }
    return thumbCache.get(g.id);
  }

  // Animated demo inside el; returns { toggle, stop }
  function play(el, g, onLabel) {
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, paused = false, lastLabel = null, speed = reduce ? 0.5 : 1, clock = 0, last = performance.now();
    const samples = [];
    g.frames.forEach((fr, i) => { samples.push(fr); const nx = g.frames[i + 1] || (g.loop && g.frames[0]); if (nx) samples.push(lerpPose(fr, nx, 0.5)); });
    const vb = bbox(g, samples, true);
    const path = pathSVG(g);
    const box = document.createElement("div");
    box.className = "fig-stage";
    el.innerHTML = "";
    el.appendChild(box);
    if (g.viewNote) {
      const n = document.createElement("div");
      n.className = "fig-note";
      n.textContent = g.viewNote;
      el.appendChild(n);
    }
    const draw = (ms) => {
      const { pose, k, label } = poseAt(g, ms);
      box.innerHTML = svg(g, pose, k, "fig big", vb, path);
      if (label && label !== lastLabel) { lastLabel = label; onLabel && onLabel(label); }
    };
    const tick = (now) => {
      clock += (now - last) * speed;
      last = now;
      draw(clock);
      raf = requestAnimationFrame(tick);
    };
    draw(0);
    raf = requestAnimationFrame(tick);
    return {
      toggle() {
        if (paused) { paused = false; last = performance.now(); raf = requestAnimationFrame(tick); }
        else { paused = true; cancelAnimationFrame(raf); }
        return !paused;
      },
      // slow motion for beginners: returns true when slow
      slow() { speed = speed < 1 ? 1 : 0.4; return speed < 1; },
      stop() { cancelAnimationFrame(raf); },
    };
  }

  window.RepGuide = { find, thumb, play, all: G };
  // Dev hook used by the visual checks
  window.RepGuide._frame = (g, i, size) => svg(g, g.frames[i], i ? 1 : 0, "fig big", bbox(g, g.frames, true), pathSVG(g));
})();
