/* RepRage exercise guide — original animated stick-figure demos + beginner tips.
   Everything is drawn in code (no image files), so it works offline. */
(function () {
  "use strict";

  // ---------- Figure engine ----------
  // Angles in degrees: 0 = up, 90 = forward (the way the figure faces), 180 = down, 270 = back.
  // Side view by default; view:"front" mirrors both arms and legs for raises and jacks.
  const GROUND = 186;
  const L = { t: 46, ua: 30, fa: 27, th: 36, sh: 34, ft: 11 };
  const D = Math.PI / 180;
  const vec = (a, len) => [Math.sin(a * D) * len, -Math.cos(a * D) * len];
  const add = (p, q) => [p[0] + q[0], p[1] + q[1]];

  function solve(p, ex) {
    const front = ex.view === "front";
    const H = [0, 0];
    const S = add(add(H, vec(p.t, L.t)), [0, -(p.sy || 0)]);
    const head = add(S, vec(p.t + (p.hd || 0), 15));
    const arm = (base, ua, fa) => {
      const E = add(base, vec(ua, L.ua));
      return [base, E, add(E, vec(fa, L.fa))];
    };
    const leg = (base, th, sh, ft) => {
      const K = add(base, vec(th, L.th));
      const A = add(K, vec(sh, L.sh));
      return [base, K, A, add(A, vec(ft, L.ft))];
    };
    const m = front ? -1 : 1;
    const sOff = front ? 13 : 0, hOff = front ? 7 : 0;
    const j = {
      S, H, head,
      arm: arm(add(S, [sOff, 0]), p.ua, p.fa),
      arm2: arm(add(S, [-sOff, 0]), m * (p.ua2 ?? p.ua), m * (p.fa2 ?? p.fa)),
      leg: leg(add(H, [hOff, 0]), p.th, p.sh, p.ft ?? 90),
      leg2: leg(add(H, [-hOff, 0]), m * (p.th2 ?? p.th), m * (p.sh2 ?? p.sh), m * (p.ft2 ?? p.ft ?? 90)),
    };
    // Place the figure using the exercise's anchor
    const an = p.anchor || ex.anchor || { ground: 100 };
    let shift;
    if (an.hand) shift = sub(an.hand, j.arm[2]);
    else if (an.foot) shift = sub(an.foot, j.leg[2]);
    else if (an.toe) shift = sub(an.toe, j.leg[3]);
    else if (an.knee) shift = sub(an.knee, j.leg[1]);
    else if (an.hip) shift = sub(an.hip, H);
    else {
      const pts = [j.head, j.arm[2], j.arm2[2], j.leg[1], j.leg[2], j.leg[3], j.leg2[1], j.leg2[2], j.leg2[3], H, S];
      let low = -Infinity;
      pts.forEach((q, i) => { low = Math.max(low, q[1] + (i === 0 ? 9 : 3)); });
      shift = [an.ground - H[0], GROUND - low];
    }
    shift = add(shift, [0, -(p.dy || 0)]);
    const mv = (q) => add(q, shift);
    return {
      S: mv(j.S), H: mv(j.H), head: mv(j.head),
      arm: j.arm.map(mv), arm2: j.arm2.map(mv), leg: j.leg.map(mv), leg2: j.leg2.map(mv),
    };
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }

  const DEFAULTS = { ft: 90, hd: 0, sy: 0, dy: 0 };
  const KEYS = ["t", "hd", "sy", "ua", "fa", "ua2", "fa2", "th", "sh", "ft", "th2", "sh2", "ft2", "dy"];
  function lerpPose(a, b, k) {
    const o = { anchor: a.anchor || b.anchor, label: b.label };
    KEYS.forEach((key) => {
      const base = key.endsWith("2") ? key.slice(0, -1) : null;
      const pick = (p) => p[key] ?? (base ? p[base] : undefined) ?? DEFAULTS[base || key];
      const x = pick(a), y = pick(b);
      if (x == null && y == null) return;
      o[key] = (x ?? y) + ((y ?? x) - (x ?? y)) * k;
    });
    return o;
  }

  const f = (n) => Math.round(n * 10) / 10;
  const line = (p, q, cls) => `<line class="${cls}" x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(q[0])}" y2="${f(q[1])}"/>`;
  const poly = (pts, cls) => `<polyline class="${cls}" points="${pts.map((q) => f(q[0]) + "," + f(q[1])).join(" ")}"/>`;

  function drawProps(ex, j, k) {
    const out = [];
    (ex.props || []).forEach((pr) => {
      const P = typeof pr === "string" ? { kind: pr } : pr;
      const at = P.at === "hand2" ? j.arm2[2] : P.at === "foot" ? j.leg[3] : P.at === "ankle" ? j.leg[2] : P.at === "hip" ? j.H : P.at === "shoulder" ? j.S : j.arm[2];
      switch (P.kind) {
        case "barbell":
          out.push(`<circle class="plate" cx="${f(at[0])}" cy="${f(at[1])}" r="${P.r || 14}"/><circle class="hub" cx="${f(at[0])}" cy="${f(at[1])}" r="3"/>`);
          break;
        case "dumbbell":
          [j.arm2[2], j.arm[2]].forEach((h) => out.push(`<rect class="db" x="${f(h[0] - 7)}" y="${f(h[1] - 4)}" width="14" height="8" rx="3"/>`));
          break;
        case "dumbbell1":
          out.push(`<rect class="db" x="${f(at[0] - 7)}" y="${f(at[1] - 4)}" width="14" height="8" rx="3"/>`);
          break;
        case "handle":
          out.push(`<circle class="hub big" cx="${f(at[0])}" cy="${f(at[1])}" r="4"/>`);
          break;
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
          const c = [(j.leg[2][0] + j.leg[3][0]) / 2 + 3, (j.leg[2][1] + j.leg[3][1]) / 2 - 3], a = (P.angle || 0) * D, h = 16;
          const d = [Math.cos(a) * h, Math.sin(a) * h];
          out.push(line([c[0] - d[0], c[1] - d[1]], [c[0] + d[0], c[1] + d[1]], "gear-line thick"));
          break;
        }
        case "rope": {
          const a = j.arm[2], b = j.arm2[2];
          const low = GROUND + 2, high = j.head[1] - 22;
          const cy = low + (high - low) * k;
          out.push(`<path class="cable" d="M${f(a[0])},${f(a[1])} C${f(a[0] + 40)},${f(cy)} ${f(b[0] - 40)},${f(cy)} ${f(b[0])},${f(b[1])}"/>`);
          break;
        }
        case "water":
          out.push(`<path class="water" d="M0,${P.y} q12,-5 25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0 t25,0"/>`);
          break;
      }
    });
    return out.join("");
  }

  function figureSVG(ex, pose, k = 0) {
    const j = solve(pose, ex);
    const back = (ex.props || []).filter((p) => p.back);
    const front = (ex.props || []).filter((p) => !p.back);
    const head = `<circle class="head" cx="${f(j.head[0])}" cy="${f(j.head[1])}" r="9"/>`;
    return (
      (ex.noGround ? "" : `<line class="ground" x1="-100" y1="${GROUND + 1}" x2="300" y2="${GROUND + 1}"/>`) +
      drawProps({ props: back }, j, k) +
      poly(j.arm2, ex.view === "front" ? "limb" : "limb far") + poly(j.leg2, ex.view === "front" ? "limb" : "limb far") +
      line(j.H, j.S, "torso") + head +
      poly(j.leg, "limb") + poly(j.arm, "limb") +
      drawProps({ props: front }, j, k)
    );
  }

  // ---------- Animation ----------
  const ease = (x) => (1 - Math.cos(Math.PI * x)) / 2;
  function poseAt(ex, ms) {
    const fr = ex.frames;
    const step = ex.dur || 1100, hold = ex.loop ? 0 : ex.hold ?? 380;
    const seg = step + hold;
    const n = ex.loop ? fr.length : (fr.length - 1) * 2; // ping-pong for reps
    const total = n * seg;
    const t = ms % total;
    const i = Math.floor(t / seg);
    const local = Math.min(1, (t - i * seg) / step);
    let a, b;
    if (ex.loop) { a = fr[i]; b = fr[(i + 1) % fr.length]; }
    else if (i < fr.length - 1) { a = fr[i]; b = fr[i + 1]; }
    else { const r = n - i; a = fr[r]; b = fr[r - 1]; }
    const k = ex.loop ? local : ease(local);
    return { pose: lerpPose(a, b, k), k: ex.propK ? ex.propK(i, local) : k, label: b.label || "" };
  }

  // ---------- Library ----------
  // Shared props
  const BENCH = { kind: "rect", x: 18, y: 131, w: 104, h: 8, back: true };
  const BENCH_LEGS = [{ kind: "line", a: [30, 139], b: [30, 186], back: true }, { kind: "line", a: [110, 139], b: [110, 186], back: true }];
  const SEAT = (x, y, w = 40) => [{ kind: "rect", x, y, w, h: 7, back: true }, { kind: "line", a: [x + w / 2, y + 7], b: [x + w / 2, 186], back: true }];
  const STAND = { t: 0, ua: 180, fa: 180, th: 180, sh: 180 };

  const G = [];
  const def = (o) => G.push(o);

  // ---- Legs ----
  def({
    id: "squat", name: "Barbell Squat", match: /^(?!.*(front|split|bulgarian|goblet|air|bodyweight|jump|pistol|hack)).*\bsquats?\b/i,
    muscles: ["Quads", "Glutes", "Core"],
    anchor: { foot: [96, 181] }, props: [{ kind: "barbell", back: true }],
    frames: [
      { ...STAND, ua: 215, fa: 20, label: "Stand tall" },
      { t: 38, ua: 253, fa: 58, th: 95, sh: 200, label: "Sit down & back" },
    ],
    steps: ["Bar on your upper back, feet shoulder-width, toes slightly out.", "Brace your belly, push hips back and bend knees together.", "Go down until thighs are about parallel to the floor.", "Drive through your whole foot to stand back up."],
    tip: "Keep your chest up and knees tracking over your toes.",
    mistake: "Heels lifting or knees caving in.",
  });
  def({
    id: "airsquat", name: "Bodyweight Squat", match: /\b(air|bodyweight|goblet|jump) squats?\b|\bsquat jumps?\b/i,
    muscles: ["Quads", "Glutes"], anchor: { foot: [96, 181] },
    frames: [
      { ...STAND, label: "Stand tall" },
      { t: 30, ua: 95, fa: 95, th: 95, sh: 200, label: "Sit down, arms forward" },
    ],
    steps: ["Feet shoulder-width, toes slightly out.", "Push hips back and bend knees, arms reach forward for balance.", "Go as low as you can with a flat back.", "Stand up by pushing the floor away."],
    tip: "Pretend you're sitting onto a chair behind you.", mistake: "Rounding the lower back at the bottom.",
  });
  def({
    id: "frontsquat", name: "Front Squat", match: /\bfront squat/i, muscles: ["Quads", "Glutes", "Upper back"],
    anchor: { foot: [96, 181] }, props: [{ kind: "barbell", back: true }],
    frames: [
      { ...STAND, ua: 95, fa: 300, label: "Bar on front of shoulders" },
      { t: 18, ua: 113, fa: 318, th: 95, sh: 205, label: "Squat down, elbows high" },
    ],
    steps: ["Rest the bar on the front of your shoulders, elbows pointing forward.", "Keep your torso tall and squat straight down.", "Reach thighs parallel, elbows stay high.", "Stand up through your mid-foot."],
    tip: "Think 'elbows up' the whole time.", mistake: "Elbows dropping so the bar rolls forward.",
  });
  def({
    id: "lunge", name: "Lunge", match: /\blunges?\b|split squat|bulgarian/i, muscles: ["Quads", "Glutes", "Balance"],
    anchor: { ground: 100 },
    frames: [
      { ...STAND, th: 175, th2: 185, label: "Stand tall" },
      { t: 0, ua: 180, fa: 180, th: 95, sh: 180, th2: 200, sh2: 280, ft2: 170, label: "Step & drop the back knee" },
    ],
    steps: ["Stand tall with feet hip-width.", "Take a big step forward.", "Lower until both knees bend to about 90°, back knee just above the floor.", "Push through the front heel to come back up."],
    tip: "Keep your torso upright and front knee over your ankle.", mistake: "Front knee shooting far past the toes.",
  });
  def({
    id: "deadlift", name: "Deadlift", match: /^(?!.*(romanian|rdl|stiff)).*\bdeadlifts?\b|\btrap bar\b/i, muscles: ["Glutes", "Hamstrings", "Back"],
    anchor: { foot: [96, 181] }, thumbFrame: 0, props: [{ kind: "barbell", r: 16, back: true }],
    frames: [
      { t: 64, ua: 182, fa: 182, th: 120, sh: 198, label: "Grip, flat back" },
      { ...STAND, label: "Stand up tall" },
    ],
    steps: ["Bar over mid-foot, grip just outside your legs.", "Hips back, chest up, back flat, arms straight.", "Push the floor away and stand up, keeping the bar close to your legs.", "Lower it the same way: hips back first, then knees."],
    tip: "The bar should almost brush your shins and thighs.", mistake: "Rounding the back or yanking the bar off the floor.",
  });
  def({
    id: "rdl", name: "Romanian Deadlift", match: /romanian|\brdl\b|stiff[- ]?leg|good ?mornings?/i, muscles: ["Hamstrings", "Glutes", "Lower back"],
    anchor: { foot: [96, 181] }, props: ["barbell"],
    frames: [
      { ...STAND, label: "Stand tall" },
      { t: 80, ua: 182, fa: 182, th: 165, sh: 186, label: "Hips back, soft knees" },
    ],
    steps: ["Hold the bar at your hips, knees slightly bent.", "Push your hips back like closing a door with your butt.", "Slide the bar down your thighs until you feel a hamstring stretch.", "Squeeze your glutes to stand back up."],
    tip: "Your knees barely move — it's a hip hinge, not a squat.", mistake: "Rounding the back to reach lower.",
  });
  def({
    id: "legpress", name: "Leg Press", match: /leg press|hack squat/i, muscles: ["Quads", "Glutes"],
    anchor: { hip: [62, 150] },
    props: [
      { kind: "line", a: [56, 156], b: [22, 122], cls: "gear-line thick", back: true },
      { kind: "line", a: [40, 160], b: [74, 160], cls: "gear-line thick", back: true },
      { kind: "line", a: [56, 162], b: [56, 186], cls: "gear-line", back: true },
      { kind: "line", a: [62, 150], b: [170, 59], cls: "gear-line", back: true },
      { kind: "footplate", angle: 50 },
    ],
    frames: [
      { t: 315, ua: 140, fa: 100, th: 10, sh: 93, ft: 320, label: "Knees bent toward chest" },
      { t: 315, ua: 140, fa: 100, th: 50, sh: 50, ft: 320, label: "Press the platform away" },
    ],
    steps: ["Sit with your back flat on the pad, feet shoulder-width on the platform.", "Release the safety and lower the platform until knees are about 90°.", "Press through your heels to push it back up.", "Stop just short of locking your knees."],
    tip: "Keep your lower back pressed into the seat.", mistake: "Locking the knees hard at the top.",
  });
  def({
    id: "legext", name: "Leg Extension", match: /leg extensions?/i, muscles: ["Quads"],
    anchor: { hip: [80, 126] }, props: [...SEAT(58, 129, 44), { kind: "rect", x: 52, y: 70, w: 7, h: 60, back: true }, { kind: "pad", at: "ankle", r: 6, dy: 2 }],
    frames: [
      { t: 355, ua: 175, fa: 120, th: 90, sh: 180, ft: 90, label: "Knees bent" },
      { t: 355, ua: 175, fa: 120, th: 90, sh: 98, ft: 10, label: "Kick up & squeeze" },
    ],
    steps: ["Sit back, knees at the edge of the seat, pad on your lower shins.", "Straighten your legs to lift the pad.", "Squeeze your thighs for a second at the top.", "Lower slowly."],
    tip: "Go slow on the way down — that's where the work is.", mistake: "Swinging the weight with momentum.",
  });
  def({
    id: "legcurl", name: "Leg Curl", match: /leg curls?|hamstring curls?/i, muscles: ["Hamstrings"],
    anchor: { hip: [92, 133] }, props: [{ kind: "rect", x: 20, y: 138, w: 116, h: 8, back: true }, { kind: "line", a: [40, 146], b: [40, 186], back: true }, { kind: "line", a: [120, 146], b: [120, 186], back: true }, { kind: "pad", at: "ankle", r: 6, dy: -6 }],
    frames: [
      { t: 270, hd: 10, ua: 185, fa: 100, th: 90, sh: 90, ft: 180, label: "Lie face down, legs long" },
      { t: 270, hd: 10, ua: 185, fa: 100, th: 92, sh: 345, ft: 75, label: "Curl heels to butt" },
    ],
    steps: ["Lie face down, pad just above your heels.", "Curl your heels toward your butt.", "Squeeze the back of your legs at the top.", "Lower slowly to almost straight."],
    tip: "Keep your hips pressed into the bench.", mistake: "Hips lifting off the pad.",
  });
  def({
    id: "hipthrust", name: "Hip Thrust", match: /hip thrusts?|glute bridges?/i, muscles: ["Glutes", "Hamstrings"],
    anchor: { foot: [132, 181] }, props: [{ kind: "rect", x: 8, y: 132, w: 48, h: 10, back: true }, { kind: "line", a: [32, 142], b: [32, 186], back: true }, { kind: "barbell", at: "hip", r: 13 }],
    frames: [
      { t: 302, ua: 120, fa: 90, th: 55, sh: 162, label: "Hips down" },
      { t: 278, ua: 100, fa: 90, th: 90, sh: 180, label: "Drive hips up & squeeze" },
    ],
    steps: ["Upper back on a bench, feet flat, bar over your hips.", "Tuck your chin and drive your hips up.", "At the top your body is a straight line from shoulders to knees.", "Squeeze your glutes, then lower with control."],
    tip: "Shins vertical at the top.", mistake: "Arching the lower back instead of using the glutes.",
  });
  def({
    id: "calf", name: "Calf Raise", match: /calf raises?|calves/i, muscles: ["Calves"],
    anchor: { ground: 100 },
    frames: [
      { ...STAND, label: "Heels down" },
      { ...STAND, ft: 145, label: "Rise up onto toes" },
    ],
    steps: ["Stand with the balls of your feet on a step or the floor.", "Push up onto your toes as high as you can.", "Pause and squeeze.", "Lower your heels slowly, all the way down."],
    tip: "Full range — big stretch at the bottom.", mistake: "Bouncing quickly through tiny reps.",
  });

  // ---- Chest ----
  const benchArms = { top: { ua: 0, fa: 0 }, bottom: { ua: 132, fa: 2 } };
  const benchBody = { t: 270, hd: 6, th: 122, sh: 180, anchor: { hip: [96, 124] } };
  def({
    id: "bench", name: "Bench Press", match: /^(?!.*(incline|dumbbell|\bdb\b)).*(bench press|chest press|floor press)/i, muscles: ["Chest", "Triceps", "Front shoulders"],
    props: [BENCH, ...BENCH_LEGS, "barbell"],
    frames: [
      { ...benchBody, ...benchArms.top, label: "Arms straight over chest" },
      { ...benchBody, ...benchArms.bottom, label: "Lower to mid-chest" },
    ],
    steps: ["Lie on the bench, eyes under the bar, feet flat on the floor.", "Grip a bit wider than shoulders, squeeze shoulder blades together.", "Lower the bar to your mid-chest, elbows about 45° from your body.", "Press it back up over your shoulders."],
    tip: "Always use a spotter or safety arms when going heavy.", mistake: "Bouncing the bar off the chest or flaring elbows wide.",
  });
  def({
    id: "dbbench", name: "Dumbbell Bench Press", match: /^(?!.*incline).*(dumbbell (bench|chest) press|\bdb (bench|press)\b)/i, muscles: ["Chest", "Triceps", "Front shoulders"],
    props: [BENCH, ...BENCH_LEGS, "dumbbell"],
    frames: [
      { ...benchBody, ...benchArms.top, label: "Dumbbells up over chest" },
      { ...benchBody, ...benchArms.bottom, label: "Lower to chest level" },
    ],
    steps: ["Sit with dumbbells on your knees, lie back and bring them over your chest.", "Lower them to the sides of your chest.", "Press them back up and slightly together.", "Keep your feet planted and back flat."],
    tip: "Start light — dumbbells need more balance than a bar.", mistake: "Letting the dumbbells drift too low and wide.",
  });
  const inclineBody = { t: 305, hd: 6, th: 108, sh: 175, anchor: { hip: [100, 140] } };
  const INCLINE = [{ kind: "line", a: [42, 100], b: [104, 146], cls: "gear-line thick", back: true }, { kind: "line", a: [80, 146], b: [80, 186], back: true }];
  def({
    id: "incline", name: "Incline Press", match: /^(?!.*(walk|treadmill)).*incline/i, muscles: ["Upper chest", "Front shoulders", "Triceps"],
    props: [...INCLINE, "barbell"],
    frames: [
      { ...inclineBody, ua: 355, fa: 355, label: "Arms straight up" },
      { ...inclineBody, ua: 150, fa: 5, label: "Lower to upper chest" },
    ],
    steps: ["Set the bench to about 30°.", "Lie back, grip a bit wider than shoulders.", "Lower to your upper chest.", "Press straight up over your shoulders."],
    tip: "A low incline (30°) hits the chest better than a steep one.", mistake: "Bench too steep — it turns into a shoulder press.",
  });
  def({
    id: "fly", name: "Chest Fly", match: /^(?!.*(rear|reverse)).*(\bfly\b|\bflyes?\b|\bflies\b|pec deck|crossover|cable cross)/i, muscles: ["Chest"],
    view: "front", anchor: { ground: 100 },
    props: [{ kind: "cable", from: [182, 34] }, { kind: "cable", at: "hand2", from: [18, 34] }],
    frames: [
      { ...STAND, ua: 60, fa: 75, label: "Arms open wide" },
      { ...STAND, ua: 172, fa: 200, label: "Hug the hands together" },
    ],
    steps: ["Hold the handles with a slight bend in your elbows.", "Open your arms wide until you feel a chest stretch.", "Bring your hands together in a big hugging arc.", "Squeeze your chest, then open slowly."],
    tip: "Keep the same small elbow bend the whole time.", mistake: "Turning it into a press by bending the elbows a lot.",
  });
  def({
    id: "pushup", name: "Push-Up", match: /push[- ]?ups?|press[- ]?ups?/i, muscles: ["Chest", "Triceps", "Core"],
    frames: [
      { t: 66, hd: 8, ua: 180, fa: 180, th: 246, sh: 246, ft: 196, anchor: { hand: [148, 183] }, label: "Straight arms, body in a line" },
      { t: 84, hd: 8, ua: 282, fa: 178, th: 264, sh: 264, ft: 214, anchor: { hand: [132, 183] }, label: "Chest to the floor" },
    ],
    steps: ["Hands just wider than shoulders, body straight from head to heels.", "Brace your core and glutes.", "Lower until your chest is a fist above the floor, elbows at 45°.", "Push the floor away to the top."],
    tip: "Too hard? Do them with knees down or hands on a bench.", mistake: "Hips sagging or sticking up.",
  });
  def({
    id: "dips", name: "Dips", match: /\bdips?\b/i, muscles: ["Triceps", "Chest", "Front shoulders"],
    anchor: { hand: [108, 104] }, props: [{ kind: "line", a: [80, 104], b: [140, 104], cls: "gear-line thick", back: true }, { kind: "line", a: [134, 104], b: [134, 186], back: true }],
    frames: [
      { t: 6, ua: 182, fa: 182, th: 175, sh: 215, label: "Arms locked out" },
      { t: 22, ua: 262, fa: 165, th: 185, sh: 225, label: "Lower until elbows ~90°" },
    ],
    steps: ["Grip the bars and lift yourself up with straight arms.", "Lean slightly forward and bend your elbows to lower down.", "Stop when your upper arms are about parallel to the floor.", "Press back up to straight arms."],
    tip: "Use an assisted dip machine or a band until you're strong enough.", mistake: "Dropping too deep and straining the shoulders.",
  });

  // ---- Shoulders ----
  def({
    id: "ohp", name: "Overhead Press", match: /overhead press|shoulder press|military press|arnold|\bohp\b|push press/i, muscles: ["Shoulders", "Triceps", "Core"],
    anchor: { foot: [96, 181] }, props: [{ kind: "barbell", back: true }],
    frames: [
      { ...STAND, ua: 152, fa: 352, label: "Weight at shoulders" },
      { ...STAND, ua: 358, fa: 358, label: "Press straight overhead" },
    ],
    steps: ["Stand tall, weight resting at shoulder height.", "Squeeze glutes and brace your belly.", "Press straight up, moving your head back out of the way.", "Finish with arms locked over your head, then lower to shoulders."],
    tip: "Don't lean back — keep ribs down.", mistake: "Arching the lower back to push the weight up.",
  });
  def({
    id: "lateral", name: "Lateral Raise", match: /lateral raises?|side raises?|upright rows?/i, muscles: ["Side shoulders"],
    view: "front", anchor: { ground: 100 }, props: ["dumbbell"],
    frames: [
      { ...STAND, ua: 174, fa: 174, label: "Arms by your sides" },
      { ...STAND, ua: 92, fa: 98, label: "Raise to shoulder height" },
    ],
    steps: ["Hold light dumbbells at your sides, small bend in the elbows.", "Raise your arms out to the sides.", "Stop at shoulder height, like pouring water from a jug.", "Lower slowly."],
    tip: "Go light — this muscle is small.", mistake: "Shrugging or swinging the body to lift.",
  });
  def({
    id: "frontraise", name: "Front Raise", match: /front raises?/i, muscles: ["Front shoulders"],
    anchor: { foot: [96, 181] }, props: ["dumbbell"],
    frames: [
      { ...STAND, ua: 176, fa: 176, label: "Weights at thighs" },
      { ...STAND, ua: 88, fa: 88, label: "Raise to eye level" },
    ],
    steps: ["Stand tall, dumbbells in front of your thighs.", "Lift with straight arms to shoulder or eye height.", "Pause briefly.", "Lower with control."],
    tip: "Keep your torso still.", mistake: "Leaning back to swing the weight.",
  });
  def({
    id: "reardelt", name: "Rear Delt Fly", match: /rear delt|reverse fly|reverse pec/i, muscles: ["Rear shoulders", "Upper back"],
    anchor: { foot: [96, 181] }, props: ["dumbbell"],
    frames: [
      { t: 72, ua: 178, fa: 170, th: 190, sh: 185, label: "Bent over, arms hanging" },
      { t: 72, ua: 258, fa: 250, th: 190, sh: 185, label: "Open arms out & back" },
    ],
    steps: ["Hinge forward with a flat back, light dumbbells hanging.", "Raise your arms out to the sides with soft elbows.", "Squeeze your shoulder blades at the top.", "Lower slowly."],
    tip: "Think 'arms out wide', not 'arms back'.", mistake: "Using heavy weights and jerking.",
  });
  def({
    id: "facepull", name: "Face Pull", match: /face pulls?/i, muscles: ["Rear shoulders", "Upper back"],
    anchor: { foot: [90, 181] }, props: [{ kind: "cable", from: [192, 58] }, "handle"],
    frames: [
      { t: 355, ua: 84, fa: 84, th: 180, sh: 180, th2: 165, sh2: 185, label: "Arms reaching forward" },
      { t: 355, ua: 272, fa: 30, th: 180, sh: 180, th2: 165, sh2: 185, label: "Pull to your face, elbows high" },
    ],
    steps: ["Set the cable at face height with a rope.", "Pull the rope toward your face, elbows high and wide.", "Pull the ends apart beside your ears.", "Return slowly."],
    tip: "Great for posture — go light and controlled.", mistake: "Pulling low to the chest like a row.",
  });
  def({
    id: "shrug", name: "Shrugs", match: /shrugs?/i, muscles: ["Traps"],
    view: "front", anchor: { ground: 100 }, props: ["dumbbell"],
    frames: [
      { ...STAND, ua: 176, fa: 180, label: "Arms long" },
      { ...STAND, ua: 176, fa: 180, sy: 8, label: "Shoulders up to ears" },
    ],
    steps: ["Stand tall holding the weights at your sides.", "Lift your shoulders straight up toward your ears.", "Hold for a second.", "Lower all the way down."],
    tip: "Straight up and down — no rolling.", mistake: "Bending the elbows to help.",
  });

  // ---- Back ----
  def({
    id: "pullup", name: "Pull-Up", match: /pull[- ]?ups?|chin[- ]?ups?|muscle[- ]?ups?/i, muscles: ["Lats", "Biceps", "Upper back"],
    anchor: { hand: [110, 18] }, noGround: true, props: [{ kind: "line", a: [60, 18], b: [160, 18], cls: "gear-line thick", back: true }],
    frames: [
      { t: 0, ua: 2, fa: 2, th: 165, sh: 235, ft: 160, label: "Hang with straight arms" },
      { t: 2, ua: 160, fa: 12, th: 160, sh: 235, ft: 160, label: "Pull chin over the bar" },
    ],
    steps: ["Hang from the bar, hands a bit wider than shoulders.", "Pull your shoulder blades down and back.", "Pull until your chin is over the bar.", "Lower all the way to straight arms."],
    tip: "Can't do one yet? Use a band, the assisted machine, or slow lowering only.", mistake: "Kipping or only doing half reps.",
  });
  def({
    id: "pulldown", name: "Lat Pulldown", match: /pull[- ]?downs?|lat pull/i, muscles: ["Lats", "Biceps"],
    anchor: { hip: [94, 138] }, props: [...SEAT(72, 141, 44), { kind: "cable", from: [116, 8] }, { kind: "line", a: [96, 120], b: [128, 120], cls: "gear-line", back: true }, "handle"],
    frames: [
      { t: 350, ua: 8, fa: 8, th: 90, sh: 180, label: "Arms straight up" },
      { t: 345, ua: 165, fa: 18, th: 90, sh: 180, label: "Pull bar to upper chest" },
    ],
    steps: ["Sit with knees under the pads, grip wide.", "Lean back slightly and pull the bar to your upper chest.", "Drive your elbows down to your sides.", "Let the bar rise slowly until arms are straight."],
    tip: "Pull with your elbows, not your hands.", mistake: "Pulling the bar behind the neck or swinging back.",
  });
  def({
    id: "row", name: "Barbell Row", match: /barbell rows?|bent[- ]over rows?|t[- ]?bar|pendlay/i, muscles: ["Upper back", "Lats", "Biceps"],
    anchor: { foot: [96, 181] }, props: ["barbell"],
    frames: [
      { t: 70, ua: 180, fa: 180, th: 160, sh: 195, label: "Hinge, arms hanging" },
      { t: 70, ua: 255, fa: 165, th: 160, sh: 195, label: "Pull to your belly" },
    ],
    steps: ["Hinge forward with a flat back, knees soft.", "Let the bar hang under your shoulders.", "Pull it to your belly button, elbows back.", "Lower it slowly to straight arms."],
    tip: "Keep your back angle the same every rep.", mistake: "Standing up as you pull.",
  });
  def({
    id: "dbrow", name: "Dumbbell Row", match: /dumbbell rows?|one[- ]arm rows?|single[- ]arm rows?/i, muscles: ["Lats", "Upper back", "Biceps"],
    anchor: { hip: [100, 112] }, props: [{ kind: "rect", x: 40, y: 148, w: 104, h: 8, back: true }, { kind: "line", a: [52, 156], b: [52, 186], back: true }, { kind: "line", a: [132, 156], b: [132, 186], back: true }, { kind: "dumbbell1" }],
    frames: [
      { t: 297, hd: -10, ua: 180, fa: 180, ua2: 180, fa2: 180, th: 172, sh: 186, th2: 180, sh2: 90, ft2: 180, label: "Arm hanging straight" },
      { t: 297, hd: -10, ua: 55, fa: 182, ua2: 180, fa2: 180, th: 172, sh: 186, th2: 180, sh2: 90, ft2: 180, label: "Pull dumbbell to your hip" },
    ],
    steps: ["One knee and hand on a bench, back flat like a table.", "Let the dumbbell hang straight down.", "Pull it to your hip, elbow close to your body.", "Lower until your arm is straight."],
    tip: "Imagine starting a lawnmower — slowly.", mistake: "Twisting the torso to lift the weight.",
  });
  def({
    id: "cablerow", name: "Seated Cable Row", match: /cable rows?|seated rows?|machine rows?/i, muscles: ["Upper back", "Lats", "Biceps"],
    anchor: { hip: [74, 156] }, props: [{ kind: "rect", x: 40, y: 160, w: 70, h: 7, back: true }, { kind: "line", a: [148, 150], b: [150, 186], cls: "gear-line thick", back: true }, { kind: "cable", from: [186, 150] }, "handle"],
    frames: [
      { t: 18, ua: 98, fa: 98, th: 88, sh: 110, ft: 15, label: "Arms long, chest up" },
      { t: 352, ua: 200, fa: 96, th: 88, sh: 110, ft: 15, label: "Pull handle to your belly" },
    ],
    steps: ["Sit tall, feet on the platform, knees slightly bent.", "Pull the handle to your belly.", "Squeeze your shoulder blades together.", "Reach forward slowly to straight arms."],
    tip: "Chest proud, no rounding forward.", mistake: "Rocking the whole body back and forth.",
  });

  // ---- Arms ----
  def({
    id: "curl", name: "Biceps Curl", match: /^(?!.*(leg|hamstring|wrist)).*\bcurls?\b/i, muscles: ["Biceps", "Forearms"],
    anchor: { foot: [96, 181] }, props: ["dumbbell"],
    frames: [
      { ...STAND, ua: 182, fa: 182, label: "Arms straight down" },
      { ...STAND, ua: 175, fa: 22, label: "Curl up to shoulders" },
    ],
    steps: ["Stand tall, weights at your sides, palms forward.", "Keep elbows pinned to your sides.", "Curl the weight up toward your shoulders.", "Lower slowly to straight arms."],
    tip: "Only your forearms move.", mistake: "Swinging the back or letting elbows drift forward.",
  });
  def({
    id: "pushdown", name: "Triceps Pushdown", match: /^(?!.*overhead).*(push[- ]?downs?|tricep(s)? (extension|pushdown))/i, muscles: ["Triceps"],
    anchor: { foot: [92, 181] }, props: [{ kind: "cable", from: [126, 8] }, "handle"],
    frames: [
      { t: 8, ua: 188, fa: 60, th: 180, sh: 180, label: "Elbows bent at sides" },
      { t: 8, ua: 188, fa: 178, th: 180, sh: 180, label: "Push down to straight arms" },
    ],
    steps: ["Stand facing the cable, elbows tucked at your sides.", "Push the handle down until your arms are straight.", "Squeeze the back of your arms.", "Let it rise slowly to about chest height."],
    tip: "Elbows stay glued to your ribs.", mistake: "Leaning over the bar and using bodyweight.",
  });
  def({
    id: "skull", name: "Skull Crusher", match: /skull ?crushers?|lying triceps/i, muscles: ["Triceps"],
    props: [BENCH, ...BENCH_LEGS, "barbell"],
    frames: [
      { ...benchBody, ua: 345, fa: 345, label: "Arms straight up" },
      { ...benchBody, ua: 345, fa: 238, label: "Bend elbows, bar to forehead" },
    ],
    steps: ["Lie on a bench holding the bar over your chest.", "Keep upper arms still and bend at the elbows.", "Lower the bar toward your forehead.", "Straighten your arms back up."],
    tip: "Use an EZ bar if your wrists hurt.", mistake: "Elbows flaring out wide.",
  });
  def({
    id: "ohtri", name: "Overhead Triceps Extension", match: /overhead (triceps|tricep) extension|french press/i, muscles: ["Triceps"],
    anchor: { foot: [96, 181] }, props: ["dumbbell1"],
    frames: [
      { ...STAND, ua: 2, fa: 2, label: "Weight straight overhead" },
      { ...STAND, ua: 2, fa: 192, label: "Lower behind your head" },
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
    id: "legraise", name: "Hanging Leg Raise", match: /leg raises?|knee raises?|toes to bar/i, muscles: ["Abs", "Hip flexors"],
    anchor: { hand: [110, 18] }, noGround: true, props: [{ kind: "line", a: [60, 18], b: [160, 18], cls: "gear-line thick", back: true }],
    frames: [
      { t: 0, ua: 0, fa: 0, th: 180, sh: 180, ft: 120, label: "Hang still" },
      { t: 352, ua: 0, fa: 0, th: 88, sh: 92, ft: 30, label: "Lift legs to hip height" },
    ],
    steps: ["Hang from a bar with straight arms.", "Brace your abs so you don't swing.", "Lift your legs to hip height (bend knees to make it easier).", "Lower slowly."],
    tip: "Knee raises first, straight legs later.", mistake: "Swinging to get the legs up.",
  });
  def({
    id: "crunch", name: "Crunch / Sit-Up", match: /sit[- ]?ups?|^(?!.*cable).*crunch(es)?|ab ?wheel|v[- ]?ups?/i, muscles: ["Abs"],
    anchor: { ground: 110 },
    frames: [
      { t: 270, hd: 0, ua: 30, fa: 160, th: 50, sh: 150, label: "Lie back, knees bent" },
      { t: 335, hd: 15, ua: 95, fa: 225, th: 50, sh: 150, label: "Curl up toward knees" },
    ],
    steps: ["Lie on your back, knees bent, feet flat.", "Hands lightly by your head or crossed on your chest.", "Curl your shoulders off the floor toward your knees.", "Lower back down slowly."],
    tip: "Breathe out as you come up.", mistake: "Pulling on your neck with your hands.",
  });
  def({
    id: "cablecrunch", name: "Cable Crunch", match: /cable crunch/i, muscles: ["Abs"],
    anchor: { knee: [92, 182] }, props: [{ kind: "cable", from: [116, 8] }, "handle"],
    frames: [
      { t: 10, ua: 160, fa: 330, th: 180, sh: 270, ft: 180, label: "Kneel tall, rope by your head" },
      { t: 80, hd: 20, ua: 230, fa: 40, th: 165, sh: 270, ft: 180, label: "Crunch elbows to thighs" },
    ],
    steps: ["Kneel facing the cable, hold the rope beside your head.", "Keep hips still and curl your chest down toward your thighs.", "Squeeze your abs at the bottom.", "Uncurl slowly."],
    tip: "Round your spine — don't just bow at the hips.", mistake: "Sitting back and pulling with the arms.",
  });
  def({
    id: "climber", name: "Mountain Climbers", match: /mountain climbers?/i, muscles: ["Core", "Cardio"],
    anchor: { hand: [148, 183] }, loop: true, dur: 380,
    frames: [
      { t: 66, hd: 8, ua: 180, fa: 180, th: 115, sh: 245, ft: 225, th2: 246, sh2: 246, ft2: 196, label: "Drive knees in" },
      { t: 66, hd: 8, ua: 180, fa: 180, th: 246, sh: 246, ft: 196, th2: 115, sh2: 245, ft2: 225, label: "Switch legs fast" },
    ],
    steps: ["Start in a high plank, hands under shoulders.", "Drive one knee toward your chest.", "Switch legs quickly, like running in place.", "Keep hips low and steady."],
    tip: "Go slower with good form before going fast.", mistake: "Hips bouncing high in the air.",
  });
  def({
    id: "burpee", name: "Burpees", match: /burpees?|\bhiit\b|circuit/i, muscles: ["Full body", "Cardio"],
    anchor: { ground: 100 }, loop: true, dur: 520,
    frames: [
      { ...STAND, label: "Stand" },
      { t: 60, ua: 160, fa: 180, th: 60, sh: 200, label: "Squat, hands down" },
      { t: 66, hd: 8, ua: 180, fa: 180, th: 246, sh: 246, ft: 196, label: "Jump feet back to plank" },
      { t: 60, ua: 160, fa: 180, th: 60, sh: 200, label: "Jump feet in" },
      { t: 0, ua: 0, fa: 0, th: 180, sh: 180, ft: 130, dy: 18, label: "Jump up, arms high" },
    ],
    steps: ["Squat down and put your hands on the floor.", "Jump or step your feet back into a plank.", "Jump your feet back in by your hands.", "Explode up with a jump and reach high."],
    tip: "Step back instead of jumping to make it easier.", mistake: "Letting the hips sag in the plank.",
  });
  def({
    id: "jacks", name: "Jumping Jacks", match: /jumping jacks?|star jumps?/i, muscles: ["Cardio", "Full body"],
    view: "front", anchor: { ground: 100 }, dur: 360, hold: 40,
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
  const TREAD = [{ kind: "rect", x: 30, y: 184, w: 150, h: 6, cls: "gear", back: true }, { kind: "line", a: [168, 184], b: [176, 112], cls: "gear-line thick", back: true }, { kind: "line", a: [176, 112], b: [150, 106], cls: "gear-line", back: true }];
  def({
    id: "treadmill", name: "Treadmill", match: /treadmill|incline walk/i, muscles: ["Heart", "Legs"],
    anchor: { ground: 96 }, loop: true, dur: 430, props: TREAD, frames: RUN,
    steps: ["Start slow to warm up for 3–5 minutes.", "Stand tall, look ahead, not down.", "Land under your hips with short quick steps.", "Hold the rails only to get on and off."],
    tip: "For incline walking, try 8–12% incline at a brisk pace.", mistake: "Holding the rails and leaning back.",
  });
  def({
    id: "run", name: "Running", match: /\b(run|running|jog|jogging|sprints?)\b/i, muscles: ["Heart", "Legs"],
    anchor: { ground: 100 }, loop: true, dur: 430, frames: RUN,
    steps: ["Warm up with a few minutes of walking.", "Run tall with relaxed shoulders.", "Short, light steps landing under your hips.", "Breathe steadily — you should be able to talk in short sentences."],
    tip: "New to running? Try run 1 min / walk 1 min.", mistake: "Big over-striding steps landing on the heels.",
  });
  def({
    id: "walk", name: "Walking", match: /\b(walk|walking|hike|hiking|elliptical|cross ?trainer|stair ?climber|stairmaster|stepper)\b/i, muscles: ["Heart", "Legs"],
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
  def({
    id: "bike", name: "Cycling", match: /\b(cycling|cycle|bike|biking|spin)\b|stationary bike/i, muscles: ["Heart", "Quads", "Glutes"],
    anchor: { hip: [66, 114] }, loop: true, dur: 380, props: BIKE,
    frames: [
      { t: 35, ua: 120, fa: 115, th: 120, sh: 175, ft: 100, th2: 150, sh2: 210, ft2: 110, label: "Pedal in smooth circles" },
      { t: 35, ua: 120, fa: 115, th: 145, sh: 160, ft: 105, th2: 120, sh2: 195, ft2: 100 },
      { t: 35, ua: 120, fa: 115, th: 150, sh: 210, ft: 110, th2: 120, sh2: 175, ft2: 100, label: "Keep your hips still" },
      { t: 35, ua: 120, fa: 115, th: 120, sh: 195, ft: 100, th2: 145, sh2: 160, ft2: 105 },
    ],
    steps: ["Set the seat so your knee is slightly bent at the bottom.", "Hold the bars lightly, back flat.", "Pedal in smooth circles.", "Add resistance to make it harder, not just faster."],
    tip: "Seat height at your hip bone when standing next to the bike.", mistake: "Seat too low, so knees stay very bent.",
  });
  def({
    id: "rower", name: "Rowing Machine", match: /rowing machine|\brower\b|\berg\b|\browing\b/i, muscles: ["Back", "Legs", "Heart"],
    anchor: { foot: [150, 172] }, dur: 700, hold: 120,
    props: [{ kind: "rect", x: 20, y: 172, w: 160, h: 6, back: true }, { kind: "line", a: [150, 174], b: [158, 150], cls: "gear-line thick", back: true }, { kind: "cable", from: [176, 150] }],
    frames: [
      { t: 30, ua: 95, fa: 95, th: 50, sh: 150, ft: 50, label: "Catch: knees bent, arms long" },
      { t: 345, ua: 185, fa: 75, th: 88, sh: 95, ft: 0, label: "Push legs, lean back, pull" },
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
    anchor: { hip: [66, 118] }, loop: true, dur: 600, props: [{ kind: "water", y: 108 }],
    frames: [
      { t: 90, hd: 0, ua: 85, fa: 85, ua2: 180, fa2: 220, th: 265, sh: 270, ft: 270, th2: 275, sh2: 268, ft2: 270, label: "Reach long" },
      { t: 90, hd: 0, ua: 180, fa: 190, ua2: 300, fa2: 30, th: 275, sh: 268, ft: 270, th2: 265, sh2: 270, ft2: 270 },
      { t: 90, hd: 0, ua: 260, fa: 260, ua2: 85, fa2: 85, th: 265, sh: 270, ft: 270, th2: 275, sh2: 268, ft2: 270, label: "Pull & kick" },
      { t: 90, hd: 0, ua: 20, fa: 60, ua2: 180, fa2: 190, th: 275, sh: 268, ft: 270, th2: 265, sh2: 270, ft2: 270 },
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
      grow(j.head, 10);
      [j.S, j.H, ...j.arm, ...j.arm2, ...j.leg, ...j.leg2].forEach((q) => grow(q, 5));
      (ex.props || []).forEach((pr) => {
        if (pr === "barbell" || pr.kind === "barbell") grow(pr.at === "hip" ? j.H : j.arm[2], (pr.r || 14) + 2);
        if (!withGear) return;
        if (pr.kind === "rect") { grow([pr.x, pr.y]); grow([pr.x + pr.w, pr.y + pr.h]); }
        if (pr.kind === "line") { grow(pr.a); grow(pr.b); }
      });
    });
    if (withGear && !ex.noGround) y1 = Math.max(y1, GROUND + 3);
    const pad = withGear ? 10 : 4;
    const side = Math.max(x1 - x0, y1 - y0) + pad * 2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    return `${f(cx - side / 2)} ${f(cy - side / 2)} ${f(side)} ${f(side)}`;
  }

  function svg(ex, pose, k, cls, vb = "0 0 200 200") {
    return `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${figureSVG(ex, pose, k)}</svg>`;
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

  // Animated demo inside el; returns a stop() function
  function play(el, g, onLabel) {
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, start = performance.now(), paused = false, pausedAt = 0, lastLabel = null;
    const samples = [];
    g.frames.forEach((fr, i) => { samples.push(fr); const nx = g.frames[i + 1] || (g.loop && g.frames[0]); if (nx) samples.push(lerpPose(fr, nx, 0.5)); });
    const vb = bbox(g, samples, true);
    const box = document.createElement("div");
    box.className = "fig-stage";
    el.innerHTML = "";
    el.appendChild(box);
    const draw = (ms) => {
      const { pose, k, label } = poseAt(g, ms);
      box.innerHTML = svg(g, pose, k, "fig big", vb);
      if (label && label !== lastLabel) { lastLabel = label; onLabel && onLabel(label); }
    };
    const tick = (now) => {
      draw((now - start) * (reduce ? 0.5 : 1));
      raf = requestAnimationFrame(tick);
    };
    draw(0);
    raf = requestAnimationFrame(tick);
    return {
      toggle() {
        if (paused) { start += performance.now() - pausedAt; paused = false; raf = requestAnimationFrame(tick); }
        else { paused = true; pausedAt = performance.now(); cancelAnimationFrame(raf); }
        return !paused;
      },
      stop() { cancelAnimationFrame(raf); },
    };
  }

  window.RepGuide = { find, thumb, play, all: G };
})();
