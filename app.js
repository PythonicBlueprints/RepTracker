/* RepRage — all data is stored in localStorage on this device. */
(() => {
  "use strict";

  const STORE_KEY = "reptracker:v1";
  const DRAFT_KEY = "reptracker:draft";

  // ---------- Default splits ----------
  const DEFAULT_SPLITS = [
    {
      name: "Push Pull Legs",
      days: [
        ["Push", ["Bench Press", "Overhead Press", "Incline Dumbbell Press", "Lateral Raise", "Triceps Pushdown"]],
        ["Pull", ["Deadlift", "Pull-Up", "Barbell Row", "Face Pull", "Barbell Curl"]],
        ["Legs", ["Back Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Standing Calf Raise"]],
      ],
    },
    {
      name: "Bro Split",
      days: [
        ["Chest", ["Bench Press", "Incline Dumbbell Press", "Chest Fly", "Dips"]],
        ["Back", ["Deadlift", "Lat Pulldown", "Barbell Row", "Seated Cable Row"]],
        ["Shoulders", ["Overhead Press", "Lateral Raise", "Rear Delt Fly", "Shrugs"]],
        ["Arms", ["Barbell Curl", "Hammer Curl", "Skull Crusher", "Triceps Pushdown"]],
        ["Legs", ["Back Squat", "Leg Press", "Leg Extension", "Leg Curl", "Standing Calf Raise"]],
      ],
    },
    {
      name: "Upper / Lower",
      days: [
        ["Upper", ["Bench Press", "Barbell Row", "Overhead Press", "Pull-Up", "Barbell Curl", "Triceps Pushdown"]],
        ["Lower", ["Back Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Standing Calf Raise"]],
      ],
    },
    {
      name: "Full Body",
      days: [
        ["Full Body A", ["Back Squat", "Bench Press", "Barbell Row", "Overhead Press"]],
        ["Full Body B", ["Deadlift", "Incline Dumbbell Press", "Pull-Up", "Lunges"]],
      ],
    },
    {
      name: "Arnold Split",
      days: [
        ["Chest & Back", ["Bench Press", "Pull-Up", "Incline Dumbbell Press", "Barbell Row", "Chest Fly"]],
        ["Shoulders & Arms", ["Overhead Press", "Lateral Raise", "Barbell Curl", "Skull Crusher"]],
        ["Legs", ["Back Squat", "Leg Press", "Leg Curl", "Standing Calf Raise"]],
      ],
    },
  ];

  const COMMON_EXERCISES = [
    "Bench Press", "Incline Bench Press", "Incline Dumbbell Press", "Dumbbell Bench Press", "Chest Fly", "Cable Crossover", "Push-Up", "Dips",
    "Overhead Press", "Dumbbell Shoulder Press", "Arnold Press", "Lateral Raise", "Front Raise", "Rear Delt Fly", "Face Pull", "Shrugs",
    "Deadlift", "Pull-Up", "Chin-Up", "Lat Pulldown", "Barbell Row", "Dumbbell Row", "Seated Cable Row", "T-Bar Row",
    "Barbell Curl", "Dumbbell Curl", "Hammer Curl", "Preacher Curl", "Triceps Pushdown", "Skull Crusher", "Overhead Triceps Extension", "Close-Grip Bench Press",
    "Back Squat", "Front Squat", "Leg Press", "Romanian Deadlift", "Lunges", "Bulgarian Split Squat", "Leg Extension", "Leg Curl", "Hip Thrust", "Standing Calf Raise", "Seated Calf Raise",
    "Plank", "Hanging Leg Raise", "Cable Crunch", "Sit-Up", "Burpees", "Mountain Climbers",
    "Running", "Treadmill Run", "Incline Walk", "Walking", "Cycling", "Stationary Bike", "Rowing Machine", "Elliptical", "Stair Climber", "Jump Rope", "Swimming", "HIIT",
  ];

  // ---------- Exercise types ----------
  // weights: weight × reps · bodyweight: reps only · cardio: time / distance / speed
  const TYPES = { weights: "Weights", bodyweight: "Bodyweight", cardio: "Cardio" };
  const CARDIO_RE = /\b(run|running|jog|jogging|treadmill|cycling|cycle|bike|biking|spin|rowing machine|rower|erg|elliptical|cross ?trainer|stair ?climber|stairmaster|stepper|swim|swimming|walk|walking|hike|hiking|jump ?rope|skipping|hiit|cardio|sprints?)\b/i;
  const BODYWEIGHT_RE = /\b(pull[- ]?ups?|chin[- ]?ups?|push[- ]?ups?|dips?|sit[- ]?ups?|muscle[- ]?ups?|burpees?|hanging (leg|knee) raises?|inverted rows?|air squats?|pistol squats?|mountain climbers?|bodyweight)\b/i;
  function detectType(name) {
    if (/\b(weighted|farmer'?s walk|assisted|machine dip)\b/i.test(name)) return "weights";
    if (CARDIO_RE.test(name)) return "cardio";
    if (BODYWEIGHT_RE.test(name)) return "bodyweight";
    return "weights";
  }

  // ---------- Utils ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  // Attach a listener only if the element exists, so a mismatched page can't crash the whole app
  const on = (sel, ev, fn, opts) => {
    const el = $(sel);
    if (el) el.addEventListener(ev, fn, opts);
    else console.warn("RepRage: missing element", sel);
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const todayISO = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  };
  const fmtDate = (iso, opts = { weekday: "short", day: "numeric", month: "short", year: "numeric" }) =>
    new Date(iso + "T00:00:00").toLocaleDateString(undefined, opts);
  const num = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  };
  const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
  const e1rm = (w, r) => (r > 0 && w > 0 ? (r === 1 ? w : w * (1 + r / 30)) : 0); // Epley
  const norm = (s) => s.trim().toLowerCase();

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 1800);
  }

  // ---------- State ----------
  function buildDefaults() {
    return DEFAULT_SPLITS.map((s) => ({
      id: uid(),
      name: s.name,
      days: s.days.map(([name, exercises]) => ({ id: uid(), name, exercises: [...exercises] })),
    }));
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && Array.isArray(d.splits) && Array.isArray(d.workouts)) return { units: "kg", ...d };
      }
    } catch (e) { console.warn(e); }
    return { units: "kg", splits: buildDefaults(), workouts: [] };
  }

  let state = load();
  if (!state.exTypes) state.exTypes = {};
  if (!Array.isArray(state.bodyWeights)) state.bodyWeights = []; // [{ id, date, v, unit, createdAt }]
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));

  // Remembered choice for this exercise name, else a guess from the name
  const typeFor = (name) => state.exTypes[norm(name || "")] || detectType(name || "");
  const exType = (ex) => (TYPES[ex.type] ? ex.type : "weights"); // old saved data = weights
  const emptySet = () => ({ w: "", r: "", t: "", d: "", s: "" });
  const hasVal = (set, type) =>
    type === "cardio" ? [set.t, set.d, set.s].some((v) => v !== "" && v != null)
    : type === "bodyweight" ? set.r !== "" && set.r != null
    : [set.w, set.r].some((v) => v !== "" && v != null);
  const calcSpeed = (t, d) => (num(t) > 0 && num(d) > 0 ? round(num(d) / (num(t) / 60), 1) : "");
  function setType(ex, type) {
    const from = ex.type || "weights";
    if (from === type) return;
    const had = ex.sets.some((x) => hasVal(x, from));
    ex.type = type;
    if (!had) ex.sets = Array.from({ length: type === "cardio" ? 1 : 3 }, emptySet);
  }
  const firstKey = (type) => (type === "cardio" ? "t" : type === "bodyweight" ? "r" : "w");

  // Log draft (what you're currently entering)
  let draft = loadDraft();

  function emptyDraft() {
    return { editingId: null, date: todayISO(), splitId: state.splits[0]?.id || null, dayId: null, exercises: [], notes: "" };
  }
  function loadDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY));
      if (d && Array.isArray(d.exercises)) return d;
    } catch (_) {}
    return emptyDraft();
  }
  const saveDraft = () => localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

  const findSplit = (id) => state.splits.find((s) => s.id === id);
  const findDay = (split, id) => split?.days.find((d) => d.id === id);

  // ---------- Navigation ----------
  const TITLES = { log: "Log Workout", history: "History", progress: "Progress", settings: "Settings" };
  let current = "log";

  function go(screen) {
    current = screen;
    $$(".screen").forEach((s) => s.classList.toggle("active", s.id === "screen-" + screen));
    $$(".tabbar button").forEach((b) => b.classList.toggle("on", b.dataset.screen === screen));
    $("#screenTitle").textContent = TITLES[screen];
    $("#settingsBtn").classList.toggle("on", screen === "settings");
    if (screen === "log") renderLog();
    if (screen === "history") renderHistory();
    if (screen === "progress") renderProgress();
    if (screen === "settings") renderSettings();
    window.scrollTo(0, 0);
  }
  $$(".tabbar button").forEach((b) => b.addEventListener("click", () => go(b.dataset.screen)));

  // ---------- Exercise name suggestions ----------
  function allExerciseNames() {
    const set = new Map();
    const add = (n) => n && !set.has(norm(n)) && set.set(norm(n), n.trim());
    state.workouts.forEach((w) => w.exercises.forEach((e) => add(e.name)));
    state.splits.forEach((s) => s.days.forEach((d) => d.exercises.forEach(add)));
    COMMON_EXERCISES.forEach(add);
    return [...set.values()];
  }

  // Most recent previous session for an exercise (excluding the workout being edited)
  function lastSession(name, beforeDate, excludeId) {
    const key = norm(name);
    if (!key) return null;
    const ws = state.workouts
      .filter((w) => w.id !== excludeId && w.date <= beforeDate)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
    for (const w of ws) {
      const ex = w.exercises.find((e) => norm(e.name) === key);
      if (ex) return { date: w.date, sets: ex.sets, type: exType(ex) };
    }
    return null;
  }

  const setsSummary = (sets, units, type = "weights") => {
    if (type === "cardio") {
      const parts = sets
        .map((x) => {
          const sp = num(x.s) || calcSpeed(x.t, x.d);
          return [num(x.t) && `${num(x.t)} min`, num(x.d) && `${num(x.d)} km`, sp && `${sp} km/h`].filter(Boolean).join(" · ");
        })
        .filter(Boolean);
      return parts.join(", ") || "—";
    }
    if (type === "bodyweight") {
      const reps = sets.map((x) => num(x.r)).filter((r) => r > 0);
      if (!reps.length) return "—";
      return reps.every((r) => r === reps[0]) ? `${reps.length} × ${reps[0]} reps (BW)` : `${reps.join(", ")} reps (BW)`;
    }
    const valid = sets.filter((s) => num(s.r) > 0 || num(s.w) > 0);
    if (!valid.length) return "—";
    const sameAll = valid.every((s) => num(s.w) === num(valid[0].w) && num(s.r) === num(valid[0].r));
    if (sameAll) {
      const w = num(valid[0].w);
      return `${valid.length} × ${num(valid[0].r)}${w ? ` @ ${w} ${units}` : ""}`;
    }
    return valid.map((s) => (num(s.w) ? `${num(s.w)}×${num(s.r)}` : `${num(s.r)}`)).join(", ");
  };

  // ---------- LOG screen ----------
  function renderLog() {
    if (draft.splitId && !findSplit(draft.splitId)) draft.splitId = state.splits[0]?.id || null;
    const split = findSplit(draft.splitId);
    if (draft.dayId && !findDay(split, draft.dayId)) draft.dayId = null;

    $("#logDate").value = draft.date;
    $("#logDateText").textContent = fmtDate(draft.date);
    $("#logNotes").value = draft.notes || "";
    $("#editingBanner").classList.toggle("hidden", !draft.editingId);
    $("#saveWorkout").textContent = draft.editingId ? "Update workout" : "Save workout";

    $("#splitChips").innerHTML =
      state.splits.map((s) => `<button class="chip ${s.id === draft.splitId ? "on" : ""}" data-id="${s.id}">${esc(s.name)}</button>`).join("") +
      `<button class="chip add" data-new="1">+ Custom split</button>`;
    $("#editSplit").classList.toggle("hidden", !split);

    $("#dayChips").innerHTML = split
      ? split.days.map((d) => `<button class="chip ${d.id === draft.dayId ? "on" : ""}" data-id="${d.id}">${esc(d.name)}</button>`).join("") +
        `<button class="chip add" data-addday="1">+ Day</button>`
      : `<span class="empty">Pick a split, or make your own with + Custom split.</span>`;

    renderExercises();
    renderBuddy();
    renderWeighCard();
  }

  // Blur the focused field first: its blur/change handlers would otherwise
  // re-render in the middle of this render.
  let renderingExercises = false;
  function renderExercises() {
    if (renderingExercises) return;
    renderingExercises = true;
    try {
      const a = document.activeElement;
      if (a && $("#exerciseList").contains(a)) a.blur();
      $("#exerciseList .suggest")?.remove();
      renderExercisesNow();
    } finally {
      renderingExercises = false;
    }
  }
  function renderExercisesNow() {
    const list = $("#exerciseList");
    if (!draft.exercises.length) {
      list.innerHTML = `<div class="empty-state"><div class="big">🏋️</div>Pick a day to load its exercises,<br/>or add one below.</div>`;
      return;
    }
    const u = state.units;
    list.innerHTML = draft.exercises
      .map((ex, i) => {
        if (!TYPES[ex.type]) ex.type = ex.sets.some((x) => hasVal(x, "weights")) ? "weights" : typeFor(ex.name);
        const type = ex.type;
        const last = lastSession(ex.name, draft.date, draft.editingId);
        const lastHtml = last
          ? `<p class="ex-last">Last time (${fmtDate(last.date, { day: "numeric", month: "short" })}): <b>${esc(setsSummary(last.sets, u, last.type))}</b></p>`
          : "";
        const cell = (j, k, val, mode, step, ph = "0") =>
          `<td><input type="number" inputmode="${mode}" step="${step}" min="0" placeholder="${esc(ph)}" value="${esc(val ?? "")}" data-ex="${i}" data-set="${j}" data-k="${k}" /></td>`;
        const rows = ex.sets
          .map((s, j) => {
            let cells;
            if (type === "cardio") cells = cell(j, "t", s.t, "decimal", "any") + cell(j, "d", s.d, "decimal", "any") + cell(j, "s", s.s, "decimal", "any", calcSpeed(s.t, s.d) || "0");
            else if (type === "bodyweight") cells = cell(j, "r", s.r, "numeric", "1");
            else cells = cell(j, "w", s.w, "decimal", "any") + cell(j, "r", s.r, "numeric", "1");
            return `<tr>
              <td class="n">${j + 1}</td>${cells}
              <td class="x"><button class="icon-btn" data-act="delset" data-ex="${i}" data-set="${j}" aria-label="Remove">×</button></td>
            </tr>`;
          })
          .join("");
        const head =
          type === "cardio" ? `<th>#</th><th>Time<small>min</small></th><th>Distance<small>km</small></th><th>Speed<small>km/h</small></th>`
          : type === "bodyweight" ? `<th>Set</th><th>Reps</th>`
          : `<th>Set</th><th>Weight (${u})</th><th>Reps</th>`;
        const seg = Object.entries(TYPES)
          .map(([k, label]) => `<button type="button" class="${k === type ? "on" : ""}" data-act="type" data-type="${k}" data-ex="${i}">${label}</button>`)
          .join("");
        const guide = guideFor(ex.name);
        const thumb = guide
          ? `<button type="button" class="guide-thumb" data-act="guide" data-ex="${i}" aria-label="How to do ${esc(guide.name)}">${window.RepGuide.thumb(guide)}<span class="play">▶</span></button>`
          : "";
        return `<div class="card ex-card">
          <div class="ex-head">
            ${thumb}
            <input type="text" autocomplete="off" autocapitalize="words" placeholder="Tap to choose exercise" value="${esc(ex.name)}" data-ex="${i}" data-k="name" />
            <button class="icon-btn" data-act="up" data-ex="${i}" aria-label="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
            <button class="icon-btn" data-act="delex" data-ex="${i}" aria-label="Remove exercise">🗑</button>
          </div>
          <div class="seg type-seg">${seg}</div>
          ${lastHtml}
          <table class="sets ${type}">
            <thead><tr>${head}<th></th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
          ${type === "cardio" ? `<p class="ex-hint">Fill time and distance and speed is worked out for you — or type the speed yourself (e.g. treadmill).</p>` : ""}
          <div class="ex-foot">
            <button class="btn small ghost" data-act="addset" data-ex="${i}">${type === "cardio" ? "+ Add entry" : "+ Add set"}</button>
            ${last ? `<button class="btn small ghost" data-act="copylast" data-ex="${i}">Copy last time</button>` : ""}
          </div>
        </div>`;
      })
      .join("");
  }

  function loadDayTemplate(day) {
    // If anything has been logged (or a saved workout is being edited), switching
    // day only relabels the workout — the entered exercises are never wiped.
    const hasData = draft.exercises.some((e) => e.sets.some((s) => hasVal(s, e.type || "weights")));
    if (hasData || draft.editingId) {
      toast(`Moved to ${day.name} — your exercises are kept`);
      return true;
    }
    draft.exercises = day.exercises.map((name) => {
      const type = typeFor(name);
      const last = lastSession(name, draft.date, draft.editingId);
      const n = last ? last.sets.length : type === "cardio" ? 1 : 3;
      return { name, type, sets: Array.from({ length: Math.max(1, n) }, emptySet) };
    });
    return true;
  }

  on("#splitChips", "click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    if (b.dataset.new) return newCustomSplit();
    draft.splitId = b.dataset.id;
    draft.dayId = null;
    saveDraft();
    renderLog();
  });

  on("#dayChips", "click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    if (b.dataset.addday) {
      const split = findSplit(draft.splitId);
      split.days.push({ id: uid(), name: `Day ${split.days.length + 1}`, exercises: [] });
      save();
      openSplitSheet(split.id, true);
      return;
    }
    const day = findDay(findSplit(draft.splitId), b.dataset.id);
    if (!day) return;
    const prev = draft.dayId;
    draft.dayId = day.id;
    if (prev !== day.id && !loadDayTemplate(day)) draft.dayId = prev;
    saveDraft();
    renderLog();
  });

  on("#logDate", "change", (e) => {
    draft.date = e.target.value || todayISO();
    $("#logDateText").textContent = fmtDate(draft.date);
    saveDraft();
    renderExercises();
  });
  on("#logNotes", "input", (e) => {
    draft.notes = e.target.value;
    saveDraft();
  });

  // ---------- Exercise picker (custom dropdown; works on all phones) ----------
  const picker = document.createElement("div");
  picker.className = "suggest";
  let pickerInput = null;

  function showPicker(input) {
    pickerInput = input;
    const q = norm(input.value);
    let names = allExerciseNames();
    if (q) {
      names = names
        .filter((n) => norm(n).includes(q))
        .sort((a, b) => norm(b).startsWith(q) - norm(a).startsWith(q));
    } else names.sort((a, b) => a.localeCompare(b));
    const exact = names.some((n) => norm(n) === q);
    let html = names
      .slice(0, 60)
      .map((n) => `<button type="button" data-name="${esc(n)}">${esc(n)}</button>`)
      .join("");
    if (q && !exact) html = `<button type="button" class="new" data-name="${esc(input.value.trim())}">+ Use “${esc(input.value.trim())}”</button>` + html;
    if (!html) html = `<div class="none">Type a name to add a new exercise</div>`;
    picker.innerHTML = html;
    picker.scrollTop = 0;
    input.parentElement.appendChild(picker);
  }
  function hidePicker() {
    picker.remove();
    pickerInput = null;
  }
  // pointerdown + preventDefault keeps the input focused so the tap registers
  picker.addEventListener("pointerdown", (e) => e.preventDefault());
  picker.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-name]");
    if (!b || !pickerInput) return;
    const i = +pickerInput.dataset.ex;
    const ex = draft.exercises[i];
    ex.name = b.dataset.name;
    setType(ex, typeFor(ex.name));
    saveDraft();
    hidePicker();
    renderExercises();
    $(`#exerciseList input[data-ex="${i}"][data-k="${firstKey(ex.type)}"]`)?.focus();
  });
  on("#exerciseList", "focusin", (e) => {
    if (e.target.dataset.k === "name") showPicker(e.target);
  });
  on("#exerciseList", "focusout", (e) => {
    if (e.target.dataset.k === "name") setTimeout(() => document.activeElement !== pickerInput && hidePicker(), 0);
  });

  on("#exerciseList", "input", (e) => {
    const t = e.target;
    const i = +t.dataset.ex;
    if (Number.isNaN(i) || !draft.exercises[i]) return;
    if (t.dataset.k === "name") {
      draft.exercises[i].name = t.value;
      showPicker(t);
    }
    else {
      const set = draft.exercises[i].sets[+t.dataset.set];
      set[t.dataset.k] = t.value;
      if (t.dataset.k === "t" || t.dataset.k === "d") {
        const sp = t.closest("tr").querySelector('[data-k="s"]');
        if (sp) sp.placeholder = calcSpeed(set.t, set.d) || "0";
      }
    }
    saveDraft();
  });
  // After finishing a typed name: guess its type (if nothing entered yet) and refresh the "last time" hint
  on("#exerciseList", "change", (e) => {
    if (e.target.dataset.k !== "name") return;
    const ex = draft.exercises[+e.target.dataset.ex];
    if (ex) setType(ex, typeFor(ex.name));
    saveDraft();
    renderExercises();
  });

  on("#exerciseList", "click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const i = +b.dataset.ex;
    const ex = draft.exercises[i];
    switch (b.dataset.act) {
      case "guide":
        openGuide(ex.name);
        return;
      case "type":
        setType(ex, b.dataset.type);
        if (ex.name.trim()) {
          state.exTypes[norm(ex.name)] = ex.type; // remember for next time
          save();
        }
        break;
      case "addset": {
        const prev = ex.sets[ex.sets.length - 1];
        ex.sets.push(prev && ex.type !== "cardio" ? { ...prev } : emptySet());
        break;
      }
      case "delset":
        ex.sets.splice(+b.dataset.set, 1);
        if (!ex.sets.length) ex.sets.push(emptySet());
        break;
      case "delex":
        if (ex.sets.some((s) => hasVal(s, ex.type)) && !confirm(`Remove ${ex.name || "this exercise"}?`)) return;
        draft.exercises.splice(i, 1);
        break;
      case "up":
        if (i > 0) [draft.exercises[i - 1], draft.exercises[i]] = [draft.exercises[i], draft.exercises[i - 1]];
        break;
      case "copylast": {
        const last = lastSession(ex.name, draft.date, draft.editingId);
        if (last) {
          ex.type = last.type;
          ex.sets = last.sets.map((s) => ({ ...emptySet(), ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, String(v)])) }));
        }
        break;
      }
    }
    saveDraft();
    renderExercises();
    if (b.dataset.act === "addset") {
      const inputs = $$(`#exerciseList input[data-ex="${i}"][data-k="${firstKey(ex.type)}"]`);
      inputs[inputs.length - 1]?.focus();
    }
  });

  on("#addExercise", "click", () => {
    draft.exercises.push({ name: "", type: "weights", sets: [emptySet(), emptySet(), emptySet()] });
    saveDraft();
    renderExercises();
    const names = $$('#exerciseList input[data-k="name"]');
    names[names.length - 1]?.focus();
  });

  on("#clearLog", "click", () => {
    if (draft.exercises.length && !confirm("Clear everything you've entered?")) return;
    const keepSplit = draft.splitId;
    draft = emptyDraft();
    draft.splitId = keepSplit || draft.splitId;
    saveDraft();
    renderLog();
  });

  on("#cancelEdit", "click", () => {
    draft = emptyDraft();
    saveDraft();
    renderLog();
    go("history");
  });

  on("#saveWorkout", "click", () => {
    const exercises = draft.exercises
      .map((e) => {
        const type = e.type || "weights";
        const sets = e.sets
          .filter((s) => hasVal(s, type))
          .map((s) =>
            type === "cardio" ? { t: num(s.t), d: num(s.d), s: num(s.s) || num(calcSpeed(s.t, s.d)) }
            : type === "bodyweight" ? { r: Math.round(num(s.r)) }
            : { w: num(s.w), r: Math.round(num(s.r)) }
          );
        return { name: e.name.trim(), type, sets };
      })
      .filter((e) => e.name && e.sets.length);
    exercises.forEach((e) => (state.exTypes[norm(e.name)] = e.type));

    if (!exercises.length) {
      toast("Add at least one exercise with a set");
      return;
    }
    const split = findSplit(draft.splitId);
    const day = findDay(split, draft.dayId);
    const record = {
      id: draft.editingId || uid(),
      date: draft.date || todayISO(),
      splitId: split?.id || null,
      splitName: split?.name || "Custom",
      dayId: day?.id || null,
      dayName: day?.name || "Workout",
      exercises,
      notes: (draft.notes || "").trim(),
      createdAt: Date.now(),
    };
    const prs = findPRs(record);
    progressFocus = record.exercises[0]?.name || null;
    if (draft.editingId) {
      const idx = state.workouts.findIndex((w) => w.id === draft.editingId);
      if (idx >= 0) {
        record.createdAt = state.workouts[idx].createdAt;
        state.workouts[idx] = record;
      } else state.workouts.push(record);
    } else state.workouts.push(record);
    save();

    const wasEdit = !!draft.editingId;
    draft = emptyDraft();
    draft.splitId = record.splitId || draft.splitId;
    saveDraft();
    go("history");
    if (wasEdit) toast("Workout updated ✓");
    else if (cute().on) celebrate(record, prs);
    else toast("Workout saved 💪");
  });

  // ---------- HISTORY screen ----------
  function workoutVolume(w) {
    return w.exercises.reduce((t, e) => t + e.sets.reduce((s, x) => s + num(x.w) * num(x.r), 0), 0);
  }

  // Month view state
  let histMonth = null; // "YYYY-MM"
  const histOpen = new Set(); // expanded workout ids
  const monthKey = (iso) => iso.slice(0, 7);
  const monthLabel = (key, opts = { month: "long", year: "numeric" }) => fmtDate(key + "-01", opts);
  const shiftMonth = (key, n) => {
    const [y, m] = key.split("-").map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const sortDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt);

  // Personal bests per workout, checked against everything logged before it
  function prsByWorkout() {
    const best = new Map();
    const out = new Map();
    const asc = [...state.workouts].sort((a, b) => -sortDesc(a, b));
    for (const w of asc) {
      const list = [];
      for (const ex of w.exercises) {
        const type = exType(ex);
        const k = norm(ex.name) + "|" + type;
        const v =
          type === "cardio" ? ex.sets.reduce((t, s) => t + num(s.d), 0)
          : type === "bodyweight" ? Math.max(0, ...ex.sets.map((s) => num(s.r)))
          : Math.max(0, ...ex.sets.map((s) => num(s.w)));
        if (best.has(k) && v > best.get(k) && v > 0) {
          const unit = type === "cardio" ? "km" : type === "bodyweight" ? "reps" : state.units;
          list.push({ name: ex.name, v, date: w.date, text: `${ex.name} · ${round(v, 2)} ${unit}` });
        }
        if (!best.has(k) || v > best.get(k)) best.set(k, v);
      }
      out.set(w.id, list);
    }
    return out;
  }

  function monthStats(ws) {
    const days = new Set(ws.map((w) => w.date));
    let sets = 0, vol = 0, km = 0, mins = 0;
    const byDay = new Map(), byEx = new Map();
    for (const w of ws) {
      const dk = w.dayName || "Workout";
      byDay.set(dk, (byDay.get(dk) || 0) + 1);
      for (const e of w.exercises) {
        sets += e.sets.length;
        byEx.set(e.name, (byEx.get(e.name) || 0) + 1);
        if (exType(e) === "cardio") e.sets.forEach((x) => ((km += num(x.d)), (mins += num(x.t))));
        else if (exType(e) === "weights") e.sets.forEach((x) => (vol += num(x.w) * num(x.r)));
      }
    }
    return { count: ws.length, days: days.size, sets, vol, km, mins, byDay, byEx, dates: days };
  }

  function setLine(s, type, u) {
    if (type === "cardio") {
      const sp = num(s.s) || calcSpeed(s.t, s.d);
      return [num(s.t) && `${num(s.t)} min`, num(s.d) && `${num(s.d)} km`, sp && `${sp} km/h`].filter(Boolean).join(" · ") || "—";
    }
    if (type === "bodyweight") return `${num(s.r)} reps`;
    return num(s.w) ? `${num(s.w)} ${u} × ${num(s.r)}` : `${num(s.r)} reps`;
  }

  function renderHistory() {
    const sel = $("#historyFilter");
    const prevVal = sel.value || "all";
    sel.innerHTML =
      `<option value="all">All splits</option>` +
      state.splits.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
    sel.value = [...sel.options].some((o) => o.value === prevVal) ? prevVal : "all";

    const list = $("#historyList");
    let all = [...state.workouts];
    if (sel.value !== "all") all = all.filter((w) => w.splitId === sel.value);
    all.sort(sortDesc);

    // Months that have workouts or weigh-ins, newest first (today's month always included)
    const counts = new Map();
    all.forEach((w) => counts.set(monthKey(w.date), (counts.get(monthKey(w.date)) || 0) + 1));
    const monthSet = new Set([monthKey(todayISO()), ...counts.keys(), ...state.bodyWeights.map((b) => monthKey(b.date))]);
    const months = [...monthSet].sort().reverse();
    const newest = months[0] > monthKey(todayISO()) ? months[0] : monthKey(todayISO());
    const oldest = months[months.length - 1];
    if (!histMonth || histMonth > newest || histMonth < oldest) histMonth = counts.size ? [...counts.keys()][0] : months[0];

    const u = state.units;
    const ws = all.filter((w) => monthKey(w.date) === histMonth);
    const st = monthStats(ws);
    const prevSt = monthStats(all.filter((w) => monthKey(w.date) === shiftMonth(histMonth, -1)));
    const prs = prsByWorkout();
    // Best record per exercise this month
    const prMap = new Map();
    ws.flatMap((w) => prs.get(w.id) || []).forEach((p) => {
      const cur = prMap.get(p.name);
      if (!cur || p.v > cur.v) prMap.set(p.name, p);
    });
    const monthPRs = [...prMap.values()].map((p) => `${p.text} (${fmtDate(p.date, { day: "numeric", month: "short" })})`);

    // Month navigation
    $("#monthNav").innerHTML = `
      <button class="icon-btn nav" data-nav="-1" ${histMonth <= oldest ? "disabled" : ""} aria-label="Previous month">‹</button>
      <div class="center"><b>${esc(monthLabel(histMonth))}</b><div class="muted small">${st.count} workout${st.count === 1 ? "" : "s"}</div></div>
      <button class="icon-btn nav" data-nav="1" ${histMonth >= newest ? "disabled" : ""} aria-label="Next month">›</button>`;
    $("#monthChips").innerHTML = months
      .map((m) => `<button class="chip ${m === histMonth ? "on" : ""}" data-month="${m}">${esc(monthLabel(m, { month: "short", year: "2-digit" }))} <span>${counts.get(m) || "⚖️"}</span></button>`)
      .join("");

    // Summary
    const diff = st.count - prevSt.count;
    const diffTxt = prevSt.count || st.count ? (diff > 0 ? `▲ ${diff} vs last month` : diff < 0 ? `▼ ${-diff} vs last month` : "same as last month") : "";
    const tile = (v, l) => `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`;
    const maxDay = Math.max(1, ...st.byDay.values());
    const bars = [...st.byDay.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([n, c]) => `<div class="bar-row"><span>${esc(n)}</span><div class="bar"><i style="width:${(c / maxDay) * 100}%"></i></div><b>${c}×</b></div>`)
      .join("");
    const topEx = [...st.byEx.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([n, c]) => `<span class="tag">${esc(n)} · ${c}×</span>`).join(" ");

    // Mini calendar (Mon–Sun)
    const [yy, mm] = histMonth.split("-").map(Number);
    const first = new Date(yy, mm - 1, 1);
    const lead = (first.getDay() + 6) % 7;
    const nDays = new Date(yy, mm, 0).getDate();
    const today = todayISO();
    const bws = state.bodyWeights.filter((b) => monthKey(b.date) === histMonth).sort((a, b) => (a.date < b.date ? 1 : -1));
    const bwDates = new Set(bws.map((b) => b.date));
    let cal = ["M", "T", "W", "T", "F", "S", "S"].map((d) => `<div class="cal-h">${d}</div>`).join("");
    for (let i = 0; i < lead; i++) cal += `<div></div>`;
    for (let d = 1; d <= nDays; d++) {
      const iso = `${histMonth}-${String(d).padStart(2, "0")}`;
      const has = st.dates.has(iso);
      const wg = bwDates.has(iso);
      const attr = has ? `data-day="${iso}"` : wg ? `data-weigh="${iso}"` : "disabled";
      cal += `<button class="cal-d ${has ? "has" : ""} ${wg ? "weigh" : ""} ${iso === today ? "today" : ""}" ${attr}>${d}</button>`;
    }

    $("#monthSummary").innerHTML = (ws.length || bws.length
      ? `<div class="card month-card">
        <div class="row between"><h3>${esc(monthLabel(histMonth, { month: "long" }))} at a glance</h3><span class="muted small">${esc(diffTxt)}</span></div>
        ${ws.length ? `<div class="stats six">
          ${tile(st.count, "Workouts")}
          ${tile(st.days, "Days trained")}
          ${tile(st.sets, "Total sets")}
          ${tile(st.vol ? `${round(st.vol, 0).toLocaleString()}<small class="muted"> ${u}</small>` : "—", "Weight lifted")}
          ${tile(st.km ? `${round(st.km, 1)}<small class="muted"> km</small>` : "—", "Cardio distance")}
          ${tile(st.mins ? `${round(st.mins, 0)}<small class="muted"> min</small>` : "—", "Cardio time")}
        </div>` : ""}
        <div class="cal">${cal}</div>
        <div class="cal-legend"><span><i class="lg-w"></i>Workout</span><span><i class="lg-b"></i>Weigh-in</span></div>
        ${ws.length ? `<h4>Workout days</h4>
        <div class="bars">${bars}</div>
        <h4>Most done exercises</h4>
        <div class="tags">${topEx}</div>
        ${monthPRs.length ? `<h4>🏆 Personal bests this month (${monthPRs.length})</h4><ul class="pr-list">${monthPRs.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}` : ""}
      </div>`
      : "") + bwCardHTML(bws);

    if (!ws.length) {
      list.innerHTML = `<div class="empty-state"><div class="big">🌙</div>No workouts in ${esc(monthLabel(histMonth))}.</div>`;
      return;
    }

    // Workouts in this month
    list.innerHTML =
      `<h2 class="section-title">Workouts</h2>` +
      ws
        .map((w) => {
          const open = histOpen.has(w.id);
          const totalSets = w.exercises.reduce((t, e) => t + e.sets.length, 0);
          const vol = workoutVolume(w);
          const km = w.exercises.filter((e) => exType(e) === "cardio").reduce((t, e) => t + e.sets.reduce((a, x) => a + num(x.d), 0), 0);
          const wPRs = prs.get(w.id) || [];
          const meta = [`${w.exercises.length} exercise${w.exercises.length === 1 ? "" : "s"}`, `${totalSets} sets`, vol && `${round(vol, 0).toLocaleString()} ${u}`, km && `${round(km, 2)} km`]
            .filter(Boolean).join(" · ");
          const d = new Date(w.date + "T00:00:00");
          const body = open
            ? `<div class="w-detail">
                ${w.exercises
                  .map((e) => {
                    const type = exType(e);
                    const exVol = type === "weights" ? e.sets.reduce((t, x) => t + num(x.w) * num(x.r), 0) : 0;
                    return `<div class="ex-block">
                      <div class="row between"><b>${esc(e.name)}</b><span class="type-badge ${type}">${TYPES[type]}</span></div>
                      <ol>${e.sets.map((x) => `<li>${esc(setLine(x, type, u))}</li>`).join("")}</ol>
                      ${exVol ? `<div class="muted small">Volume ${round(exVol, 0).toLocaleString()} ${u}</div>` : ""}
                    </div>`;
                  })
                  .join("")}
                ${wPRs.length ? `<div class="pr-box"><b>🏆 Personal best${wPRs.length > 1 ? "s" : ""}</b>${wPRs.map((p) => `<div>${esc(p.text)}</div>`).join("")}</div>` : ""}
                ${w.notes ? `<div class="w-notes">“${esc(w.notes)}”</div>` : ""}
                <div class="w-actions">
                  <button class="btn small ghost" data-act="edit" data-id="${w.id}">Edit</button>
                  <button class="btn small ghost" data-act="repeat" data-id="${w.id}">Repeat today</button>
                  <button class="btn small danger" data-act="del" data-id="${w.id}">Delete</button>
                </div>
              </div>`
            : `<ul class="w-ex">${w.exercises.map((e) => `<li><span>${esc(e.name)}</span><span>${esc(setsSummary(e.sets, u, exType(e)))}</span></li>`).join("")}</ul>`;
          return `<div class="card w-card ${open ? "open" : ""}" id="w-${w.id}">
            <button class="w-head" data-toggle="${w.id}" aria-expanded="${open}">
              <div class="date-badge"><b>${d.getDate()}</b><span>${d.toLocaleDateString(undefined, { weekday: "short" })}</span></div>
              <div class="w-head-main">
                <div class="w-title"><h3>${esc(w.dayName)}</h3><span class="tag">${esc(w.splitName)}</span></div>
                <div class="muted small">${esc(meta)}${wPRs.length ? ` · <span class="pr-chip">🏆 ${wPRs.length}</span>` : ""}</div>
              </div>
              <span class="chev">›</span>
            </button>
            ${body}
          </div>`;
        })
        .join("") +
      `<p class="muted small center">Tap a workout to see every set</p>`;
  }

  on("#monthNav", "click", (e) => {
    const b = e.target.closest("[data-nav]");
    if (!b || b.disabled) return;
    histMonth = shiftMonth(histMonth, +b.dataset.nav);
    renderHistory();
  });
  on("#monthChips", "click", (e) => {
    const b = e.target.closest("[data-month]");
    if (!b) return;
    histMonth = b.dataset.month;
    renderHistory();
  });
  on("#monthSummary", "click", (e) => {
    if (e.target.closest("[data-weigh]")) {
      $("#bwCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const del = e.target.closest("[data-bwdel]");
    if (del) {
      const b = state.bodyWeights.find((x) => x.id === del.dataset.bwdel);
      if (b && confirm(`Delete weigh-in on ${fmtDate(b.date)}?`)) {
        state.bodyWeights = state.bodyWeights.filter((x) => x.id !== b.id);
        save();
        renderHistory();
      }
      return;
    }
    if (e.target.id === "bwSave") {
      if (saveWeight($("#bwDate").value || todayISO(), $("#bwVal").value)) renderHistory();
      return;
    }
    const b = e.target.closest("[data-day]");
    if (!b) return;
    const w = state.workouts.filter((x) => x.date === b.dataset.day).sort(sortDesc);
    w.forEach((x) => histOpen.add(x.id));
    renderHistory();
    $(`#w-${w[0]?.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  on("#monthSummary", "change", (e) => {
    if (e.target.id === "bwDate") $("#bwDateText").textContent = fmtDate(e.target.value || todayISO());
  });

  on("#historyFilter", "change", renderHistory);

  on("#historyList", "click", (e) => {
    const tg = e.target.closest("[data-toggle]");
    if (tg) {
      const id = tg.dataset.toggle;
      histOpen.has(id) ? histOpen.delete(id) : histOpen.add(id);
      renderHistory();
      return;
    }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const w = state.workouts.find((x) => x.id === b.dataset.id);
    if (!w) return;
    const str = (v) => (v == null ? "" : String(v));
    const toDraftEx = () =>
      w.exercises.map((ex) => ({ name: ex.name, type: exType(ex), sets: ex.sets.map((s) => ({ w: str(s.w), r: str(s.r), t: str(s.t), d: str(s.d), s: str(s.s) })) }));

    if (b.dataset.act === "del") {
      if (!confirm(`Delete ${w.dayName} on ${fmtDate(w.date)}?`)) return;
      state.workouts = state.workouts.filter((x) => x.id !== w.id);
      save();
      renderHistory();
      toast("Deleted");
    } else if (b.dataset.act === "edit") {
      draft = { editingId: w.id, date: w.date, splitId: w.splitId, dayId: w.dayId, exercises: toDraftEx(), notes: w.notes || "" };
      saveDraft();
      go("log");
    } else if (b.dataset.act === "repeat") {
      if (draft.exercises.length && !draft.editingId && !confirm("Replace your current unsaved log with this workout?")) return;
      draft = {
        editingId: null, date: todayISO(), splitId: w.splitId, dayId: w.dayId,
        exercises: w.exercises.map((ex) => ({ name: ex.name, type: exType(ex), sets: ex.sets.map(emptySet) })),
        notes: "",
      };
      saveDraft();
      go("log");
      toast("Loaded — fill in today's numbers");
    }
  });

  // ---------- PROGRESS screen ----------
  let metric = "weight";
  let progressFocus = null; // exercise from the latest save, shown first on Progress
  // Collapsible Progress sections (Sessions / All exercises); open state is remembered
  let dropOpen = {};
  try { dropOpen = JSON.parse(localStorage.getItem("reptracker:drops") || "{}") || {}; } catch (_) {}
  function dropSection(key, title, meta, body) {
    return `<details class="drop" data-drop="${key}" ${dropOpen[key] ? "open" : ""}>
      <summary class="drop-head"><span class="drop-title">${title}</span><span class="drop-meta">${meta}</span></summary>
      <div class="drop-body">${body}</div></details>`;
  }
  document.addEventListener("toggle", (e) => {
    const d = e.target;
    if (!d || !d.dataset || !d.dataset.drop) return;
    dropOpen[d.dataset.drop] = d.open;
    try { localStorage.setItem("reptracker:drops", JSON.stringify(dropOpen)); } catch (_) {}
  }, true);

  function exerciseHistory(name) {
    const key = norm(name);
    return state.workouts
      .map((w) => {
        const ex = w.exercises.find((e) => norm(e.name) === key);
        if (!ex) return null;
        const top = Math.max(0, ...ex.sets.map((s) => num(s.w)));
        const best1rm = Math.max(0, ...ex.sets.map((s) => e1rm(num(s.w), num(s.r))));
        const volume = ex.sets.reduce((t, s) => t + num(s.w) * num(s.r), 0);
        const reps = ex.sets.reduce((t, s) => t + num(s.r), 0);
        const maxReps = Math.max(0, ...ex.sets.map((s) => num(s.r)));
        const dist = round(ex.sets.reduce((t, s) => t + num(s.d), 0), 2);
        const time = round(ex.sets.reduce((t, s) => t + num(s.t), 0), 1);
        const speed = Math.max(0, ...ex.sets.map((s) => num(s.s) || num(calcSpeed(s.t, s.d))));
        return { date: w.date, createdAt: w.createdAt, type: exType(ex), sets: ex.sets, weight: top, e1rm: best1rm, volume, reps, maxReps, dist, time, speed };
      })
      .filter(Boolean)
      .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
  }

  function renderProgress() {
    const sel = $("#progressExercise");
    const counts = new Map();
    state.workouts.forEach((w) =>
      w.exercises.forEach((e) => {
        const k = norm(e.name);
        const c = counts.get(k) || { name: e.name, n: 0, last: "" };
        c.n++;
        if (w.date >= c.last) c.last = w.date;
        counts.set(k, c);
      })
    );
    // Most recently logged first
    const names = [...counts.values()].sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : b.n - a.n));
    const prev = sel.value;

    const nBW = state.bodyWeights.length;
    if (!names.length && !nBW) {
      $("#progressMetric").innerHTML = "";
      sel.innerHTML = `<option>No exercises logged yet</option>`;
      $("#progressStats").innerHTML = "";
      $("#progressChart").innerHTML = `<div class="empty-state"><div class="big">📈</div>Log some workouts and your progress will show up here.</div>`;
      $("#progressSessions").innerHTML = "";
      $("#progressAll").innerHTML = "";
      return;
    }
    sel.innerHTML =
      (nBW ? `<option value="__bw__">⚖️ Body weight (${nBW})</option>` : "") +
      names.map((c) => `<option value="${esc(c.name)}">${esc(c.name)} (${c.n})</option>`).join("");
    const focus = progressFocus && names.find((c) => norm(c.name) === norm(progressFocus));
    progressFocus = null;
    if (focus) sel.value = focus.name;
    else if (prev === "__bw__" && nBW) sel.value = "__bw__";
    else if (names.some((c) => c.name === prev)) sel.value = prev;
    else if (names.length) sel.value = names[0].name;
    renderAllExercises(names, sel.value);
    const howTo = $("#progressHowTo");
    const pg = sel.value !== "__bw__" && guideFor(sel.value);
    if (howTo) {
      howTo.classList.toggle("hidden", !pg);
      if (pg) howTo.innerHTML = `${window.RepGuide.thumb(pg)}<span><b>How to do it</b><small class="muted">Watch the movement &amp; tips</small></span>`;
    }
    if (sel.value === "__bw__") return renderBWProgress();

    const u = state.units;
    const all = exerciseHistory(sel.value);
    const loggedType = all[all.length - 1].type; // chart the exercise as it's logged now
    const hist = all.filter((h) => h.type === loggedType);
    // Weights exercise logged with reps only (no weight typed): track it by reps
    const type = loggedType === "weights" && hist.every((h) => h.weight === 0) ? "bodyweight" : loggedType;
    const METRICS = {
      weights: [["weight", "Top weight"], ["e1rm", "Est. 1RM"], ["volume", "Volume"]],
      bodyweight: [["maxReps", "Best set"], ["reps", "Total reps"]],
      cardio: [["dist", "Distance"], ["time", "Time"], ["speed", "Speed"]],
    }[type];
    if (!METRICS.some(([k]) => k === metric)) metric = METRICS[0][0];
    $("#progressMetric").innerHTML = METRICS.map(([k, l]) => `<button data-m="${k}" class="${k === metric ? "on" : ""}">${l}</button>`).join("");

    const best = (k) => round(Math.max(...hist.map((h) => h[k])), 2);
    const first = hist[0], last = hist[hist.length - 1];
    const change = hist.length > 1 && first[metric] ? ((last[metric] - first[metric]) / first[metric]) * 100 : null;
    const tile = (v, unit, label) => `<div class="stat"><div class="v">${v}<small class="muted"> ${unit}</small></div><div class="l">${label}</div></div>`;
    const tiles =
      type === "cardio" ? tile(best("dist"), "km", "Longest") + tile(best("time"), "min", "Longest time") + tile(best("speed"), "km/h", "Best speed")
      : type === "bodyweight" ? tile(best("maxReps"), "reps", "Best set") + tile(best("reps"), "reps", "Most in a day")
      : tile(round(best("weight")), u, "Best weight") + tile(round(best("e1rm")), u, "Best est. 1RM");

    $("#progressStats").innerHTML = `${tiles}${type === "cardio" ? "" : `
      <div class="stat"><div class="v" style="color:${change == null ? "inherit" : change >= 0 ? "var(--good)" : "var(--danger)"}">${
        change == null ? hist.length : (change >= 0 ? "+" : "") + round(change, 0) + "%"
      }</div><div class="l">${change == null ? "Sessions" : "Change"}</div></div>`}`;

    drawChart(hist, metric);

    const sessRows = [...hist]
      .reverse()
      .map(
        (h) => `<div class="card"><div class="row between"><b>${fmtDate(h.date)}</b><span class="muted small">${
          type === "cardio" ? `${h.dist} km` : type === "bodyweight" ? `${h.reps} reps` : `${round(h.volume, 0).toLocaleString()} ${u} vol`
        }</span></div>
          <div class="muted small" style="margin-top:4px">${esc(setsSummary(h.sets, u, h.type))}</div></div>`
      )
      .join("");
    $("#progressSessions").innerHTML = dropSection(
      "sessions",
      `Sessions · ${esc(sel.value)}`,
      `${hist.length} · last ${fmtDate(hist[hist.length - 1].date, { day: "numeric", month: "short" })}`,
      sessRows
    );
  }

  function drawChart(hist, key, opts = {}) {
    const showPR = opts.pr !== false;
    const el = $("#progressChart");
    const pts = hist.map((h) => ({ x: h.date, y: h[key] }));
    if (pts.length < 2) {
      el.innerHTML = `<div class="empty-state"><div class="big">🌱</div>1 session logged so far. Log it again and your progress line will appear here 📈</div>`;
      return;
    }
    const W = 600, H = 220, P = { l: 40, r: 14, t: 18, b: 26 };
    const ys = pts.map((p) => p.y);
    let min = Math.min(...ys), max = Math.max(...ys);
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.12;
    min = Math.max(0, min - pad); max += pad;
    const X = (i) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r);
    const Y = (v) => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);

    const ticks = 4;
    let grid = "";
    for (let i = 0; i <= ticks; i++) {
      const v = min + ((max - min) * i) / ticks;
      const y = Y(v);
      grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${y}" y2="${y}"/>`;
      grid += `<text x="${P.l - 6}" y="${y + 3}" text-anchor="end">${round(v, v >= 100 ? 0 : 1)}</text>`;
    }
    const step = Math.ceil(pts.length / 6);
    let xl = "";
    pts.forEach((p, i) => {
      if (i % step === 0 || i === pts.length - 1)
        xl += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${fmtDate(p.x, { day: "numeric", month: "short" })}</text>`;
    });

    const line = pts.map((p, i) => `${i ? "L" : "M"}${X(i)},${Y(p.y)}`).join("");
    const area = `${line}L${X(pts.length - 1)},${H - P.b}L${X(0)},${H - P.b}Z`;
    let best = -Infinity;
    const dots = pts
      .map((p, i) => {
        const pr = showPR && p.y > best;
        if (pr) best = p.y;
        return `<circle class="dot ${pr ? "pr" : ""}" cx="${X(i)}" cy="${Y(p.y)}" r="4"><title>${fmtDate(p.x)}: ${round(p.y)}</title></circle>`;
      })
      .join("");
    const lastP = pts[pts.length - 1];

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress chart">
      <defs><linearGradient id="grad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c5cff" stop-opacity=".35"/><stop offset="1" stop-color="#7c5cff" stop-opacity="0"/></linearGradient></defs>
      <g class="grid axis">${grid}</g>
      <g class="axis">${xl}</g>
      <path class="area" d="${area}"/>
      <path class="line" d="${line}"/>
      ${dots}
      <text class="lbl" x="${X(pts.length - 1)}" y="${Y(lastP.y) - 10}" text-anchor="end">${round(lastP.y)}</text>
    </svg>
    ${showPR ? `<div class="muted small center">Filled dots = new personal best</div>` : ""}`;
  }


  // Overview of every exercise: latest session, best, and trend vs the previous session
  function renderAllExercises(names, selected) {
    const u = state.units;
    const rows = names
      .map((c) => {
        const all = exerciseHistory(c.name);
        const lt = all[all.length - 1].type;
        const hist = all.filter((h) => h.type === lt);
        const type = lt === "weights" && hist.every((h) => h.weight === 0) ? "bodyweight" : lt;
        const key = type === "cardio" ? "dist" : type === "bodyweight" ? "maxReps" : "weight";
        const unit = type === "cardio" ? "km" : type === "bodyweight" ? "reps" : u;
        const last = hist[hist.length - 1], prev = hist[hist.length - 2];
        const best = Math.max(...hist.map((h) => h[key]));
        const d = prev ? round(last[key] - prev[key], 2) : null;
        const trend = d == null ? `<span class="trend new">New</span>` : d > 0 ? `<span class="trend up">▲ ${d}</span>` : d < 0 ? `<span class="trend down">▼ ${-d}</span>` : `<span class="trend same">＝</span>`;
        return `<button class="ex-row ${c.name === selected ? "on" : ""}" data-ex-name="${esc(c.name)}">
          <div class="ex-row-main"><b>${esc(c.name)}</b>
            <span class="muted small">${hist.length} session${hist.length === 1 ? "" : "s"} · last ${fmtDate(last.date, { day: "numeric", month: "short" })} · best ${round(best, 2)} ${unit}</span></div>
          <div class="ex-row-val"><b>${round(last[key], 2)}<small class="muted"> ${unit}</small></b>${trend}</div>
        </button>`;
      })
      .join("");
    $("#progressAll").innerHTML = dropSection("all", "All exercises", `${names.length}`, `<div class="card ex-rows">${rows}</div>`);
  }
  on("#progressAll", "click", (e) => {
    const b = e.target.closest("[data-ex-name]");
    if (!b) return;
    $("#progressExercise").value = b.dataset.exName;
    dropOpen.sessions = true; // show the chosen exercise's sessions
    renderProgress();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  on("#progressExercise", "change", renderProgress);
  on("#progressMetric", "click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    metric = b.dataset.m;
    renderProgress();
  });

  // ---------- EXERCISE GUIDE (animated how-to demos from guide.js) ----------
  // guide.js is optional: if it failed to load, the app simply shows no guides.
  const guideFor = (name) => {
    try { return window.RepGuide ? window.RepGuide.find(name) : null; } catch (_) { return null; }
  };
  let guidePlayer = null;
  function openGuide(name) {
    const g = guideFor(name);
    if (!g) return;
    $("#guideTitle").textContent = name && norm(name) !== norm(g.name) ? `${name.trim()}` : g.name;
    $("#guideAlso").textContent = name && norm(name) !== norm(g.name) ? `Shown as: ${g.name}` : "";
    $("#guideMuscles").innerHTML = g.muscles.map((m) => `<span class="pill">${esc(m)}</span>`).join("");
    $("#guideSteps").innerHTML = g.steps.map((s) => `<li>${esc(s)}</li>`).join("");
    $("#guideTip").textContent = g.tip;
    $("#guideMistake").textContent = g.mistake;
    $("#guidePlay").textContent = "⏸ Pause";
    $("#guideSlow").textContent = "🐢 Slow";
    $(".guide-legend").classList.toggle("hidden", !g.track || !!g.loop);
    guidePlayer?.stop();
    guidePlayer = window.RepGuide.play($("#guideStage"), g, (label) => ($("#guidePhase").textContent = label));
    $("#guideSheet").classList.remove("hidden");
    document.body.classList.add("no-scroll");
  }
  function closeGuide() {
    guidePlayer?.stop();
    guidePlayer = null;
    $("#guideSheet").classList.add("hidden");
    document.body.classList.remove("no-scroll");
  }
  on("#guideDone", "click", closeGuide);
  on("#guideSheet", "click", (e) => {
    if (e.target.id === "guideSheet") closeGuide();
  });
  on("#guideSlow", "click", () => {
    if (!guidePlayer) return;
    $("#guideSlow").textContent = guidePlayer.slow() ? "🐇 Normal" : "🐢 Slow";
  });
  on("#guidePlay", "click", () => {
    if (!guidePlayer) return;
    $("#guidePlay").textContent = guidePlayer.toggle() ? "⏸ Pause" : "▶️ Play";
  });
  on("#progressHowTo", "click", () => openGuide($("#progressExercise").value));

  // ---------- SPLIT EDITOR (sheet opened from the Log tab) ----------
  let sheetSplit = null;

  function openSplitSheet(id, focusLastDay = false) {
    sheetSplit = id;
    renderSplitEditor();
    $("#splitSheet").classList.remove("hidden");
    document.body.classList.add("no-scroll");
    if (focusLastDay) {
      const names = $$('#splitEditor [data-k="dayname"]');
      names[names.length - 1]?.select();
    }
  }
  function closeSplitSheet() {
    $("#splitSheet").classList.add("hidden");
    document.body.classList.remove("no-scroll");
    sheetSplit = null;
    renderLog();
  }

  function renderSplitEditor() {
    const s = findSplit(sheetSplit);
    if (!s) return;
    $("#splitEditor").innerHTML = `<div class="split-body" data-split="${s.id}">
      <label class="field"><span>Split name</span><input type="text" value="${esc(s.name)}" data-k="splitname" placeholder="e.g. My 4-Day Split" /></label>
      ${s.days
        .map(
          (d, i) => `<div class="day-box" data-day="${d.id}">
          <div class="row gap">
            <input type="text" value="${esc(d.name)}" data-k="dayname" placeholder="Day name (e.g. Chest & Triceps)" />
            <button class="icon-btn" data-act="dayup" ${i === 0 ? "disabled" : ""} aria-label="Move day up">↑</button>
            <button class="icon-btn" data-act="delday" aria-label="Delete day">🗑</button>
          </div>
          <textarea rows="${Math.max(3, d.exercises.length + 1)}" data-k="dayex" placeholder="One exercise per line, e.g.&#10;Bench Press&#10;Incline Dumbbell Press">${esc(d.exercises.join("\n"))}</textarea>
        </div>`
        )
        .join("") || `<p class="muted small">No days yet. Add your first day below.</p>`}
      <div class="row gap">
        <button class="btn small ghost" data-act="addday">+ Add day</button>
        <span class="grow"></span>
        <button class="btn small danger" data-act="delsplit">Delete split</button>
      </div>
    </div>`;
  }

  function newCustomSplit() {
    const name = prompt("Name your custom split (e.g. My 4-Day Split, PPL x2):", "My Split");
    if (name === null) return;
    const s = { id: uid(), name: name.trim() || "My Split", days: [{ id: uid(), name: "Day 1", exercises: [] }] };
    state.splits.push(s);
    save();
    draft.splitId = s.id;
    draft.dayId = null;
    saveDraft();
    renderLog();
    openSplitSheet(s.id, true);
  }

  on("#editSplit", "click", () => draft.splitId && openSplitSheet(draft.splitId));
  on("#sheetDone", "click", closeSplitSheet);
  on("#splitSheet", "click", (e) => {
    if (e.target.id === "splitSheet") closeSplitSheet();
  });

  on("#splitEditor", "input", (e) => {
    const t = e.target;
    const split = findSplit(t.closest("[data-split]")?.dataset.split);
    if (!split) return;
    const day = findDay(split, t.closest("[data-day]")?.dataset.day);
    if (t.dataset.k === "splitname") split.name = t.value.trim() || "My Split";
    else if (t.dataset.k === "dayname" && day) day.name = t.value.trim() || "Day";
    else if (t.dataset.k === "dayex" && day) day.exercises = t.value.split("\n").map((x) => x.trim()).filter(Boolean);
    save();
  });

  on("#splitEditor", "click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const split = findSplit(b.closest("[data-split]").dataset.split);
    const dayId = b.closest("[data-day]")?.dataset.day;
    if (b.dataset.act === "addday") {
      split.days.push({ id: uid(), name: `Day ${split.days.length + 1}`, exercises: [] });
      save();
      renderSplitEditor();
      const names = $$('#splitEditor [data-k="dayname"]');
      names[names.length - 1]?.select();
      return;
    } else if (b.dataset.act === "dayup") {
      const i = split.days.findIndex((d) => d.id === dayId);
      if (i > 0) [split.days[i - 1], split.days[i]] = [split.days[i], split.days[i - 1]];
    } else if (b.dataset.act === "delday") {
      const d = findDay(split, dayId);
      if (!confirm(`Delete day "${d.name}"? (Logged workouts are kept.)`)) return;
      split.days = split.days.filter((x) => x.id !== dayId);
    } else if (b.dataset.act === "delsplit") {
      if (!confirm(`Delete split "${split.name}"? (Logged workouts are kept.)`)) return;
      state.splits = state.splits.filter((x) => x.id !== split.id);
      save();
      draft.splitId = state.splits[0]?.id || null;
      draft.dayId = null;
      saveDraft();
      closeSplitSheet();
      toast("Split deleted");
      return;
    }
    save();
    renderSplitEditor();
  });

  // ---------- SETTINGS screen (gear button) ----------
  function renderSettings() {
    renderCuteSettings();
    $$("#unitSeg button").forEach((b) => b.classList.toggle("on", b.dataset.u === state.units));
  }
  on("#settingsBtn", "click", () => go(current === "settings" ? "log" : "settings"));

  on("#unitSeg", "click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    state.units = b.dataset.u;
    save();
    renderSettings();
    toast(`Units: ${state.units} (numbers are not converted)`);
  });

  on("#exportData", "click", () => {
    const blob = new Blob([JSON.stringify({ app: "RepRage", version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `reprage-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  on("#importData", "change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!Array.isArray(d.splits) || !Array.isArray(d.workouts)) throw new Error("bad file");
      if (!confirm(`Import ${d.workouts.length} workouts and ${d.splits.length} splits? This replaces your current data.`)) return;
      state = { units: d.units === "lb" ? "lb" : "kg", splits: d.splits, workouts: d.workouts, exTypes: d.exTypes || {}, cute: d.cute, bodyWeights: Array.isArray(d.bodyWeights) ? d.bodyWeights : [] };
      save();
      draft = emptyDraft();
      saveDraft();
      renderSettings();
      toast("Backup imported ✓");
    } catch (_) {
      alert("That file doesn't look like a RepRage backup.");
    }
  });

  on("#resetData", "click", () => {
    if (!confirm("Delete ALL workouts and splits from this device? This cannot be undone.")) return;
    if (!confirm("Are you sure? Consider exporting a backup first.")) return;
    state = { units: state.units, splits: buildDefaults(), workouts: [], exTypes: {}, cute: state.cute, bodyWeights: [] };
    save();
    draft = emptyDraft();
    saveDraft();
    renderSettings();
    toast("All data deleted");
  });

  // ---------- CUTE REMINDERS (Repsy the gym buddy) ----------
  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const ICS_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function cute() {
    if (!state.cute) state.cute = {};
    const c = state.cute;
    if (c.on === undefined) c.on = true;
    if (!c.goal) c.goal = 3;
    if (!Array.isArray(c.days)) c.days = [1, 3, 5]; // Mon, Wed, Fri
    if (!c.time) c.time = "18:00";
    return c;
  }

  // Repsy: an original little mochi-blob holding a dumbbell. Moods change the face.
  function repsySVG(mood = "happy") {
    const eyes = {
      happy: `<path d="M38 52q5-6 10 0M62 52q5-6 10 0" class="ln"/>`,
      excited: `<path d="M37 49l6 4-6 4M73 49l-6 4 6 4" class="ln"/>`,
      sad: `<circle cx="43" cy="53" r="3.6" class="fill"/><circle cx="67" cy="53" r="3.6" class="fill"/><path d="M37 45l9 2M73 45l-9 2" class="ln thin"/><path d="M41 59q-2 6 0 8q2-2 0-8z" class="tear"/>`,
      calm: `<circle cx="43" cy="53" r="3.6" class="fill"/><circle cx="67" cy="53" r="3.6" class="fill"/><circle cx="44.3" cy="51.8" r="1.2" fill="#fff"/><circle cx="68.3" cy="51.8" r="1.2" fill="#fff"/>`,
    }[mood] || "";
    const mouth = {
      happy: `<path d="M49 62q6 7 12 0" class="ln"/>`,
      excited: `<path d="M48 61q7 0 14 0q-1 9-7 9t-7-9z" class="mouth"/>`,
      sad: `<path d="M50 66q5-5 10 0" class="ln"/>`,
      calm: `<path d="M51 63q4 3 8 0" class="ln"/>`,
    }[mood];
    return `<svg viewBox="0 0 110 100" class="repsy ${mood}" aria-hidden="true">
      <g class="bar"><rect x="8" y="10" width="94" height="5" rx="2.5" fill="#c9c2ff"/>
        <rect x="4" y="3" width="10" height="19" rx="3" fill="#7c5cff"/><rect x="96" y="3" width="10" height="19" rx="3" fill="#7c5cff"/></g>
      <path d="M25 56Q11 40 13 18M85 56Q99 40 97 18" class="arm"/>
      <path d="M55 26c-22 0-36 16-36 38c0 20 16 30 36 30s36-10 36-30c0-22-14-38-36-38z" class="body"/>
      <ellipse cx="34" cy="65" rx="6" ry="3.6" class="blush"/><ellipse cx="76" cy="65" rx="6" ry="3.6" class="blush"/>
      ${eyes}${mouth}
      <path d="M50 27q3-8 9-6q-4 1-5 6" class="sprout"/>
    </svg>`;
  }

  const startOfWeek = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
    return x;
  };
  const isoOf = (d) => {
    const x = new Date(d);
    x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
    return x.toISOString().slice(0, 10);
  };
  function daysWithWorkouts() {
    return new Set(state.workouts.map((w) => w.date));
  }
  function weekCount(weekStart) {
    const from = isoOf(weekStart);
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 7);
    const to = isoOf(end);
    return [...daysWithWorkouts()].filter((d) => d >= from && d < to).length;
  }
  // Weeks in a row hitting the weekly goal (this week counts once it's reached)
  function weekStreak() {
    const goal = cute().goal;
    let wk = startOfWeek(new Date());
    let n = 0;
    if (weekCount(wk) >= goal) n++;
    for (let i = 0; i < 520; i++) {
      wk.setDate(wk.getDate() - 7);
      if (weekCount(wk) >= goal) n++;
      else break;
    }
    return n;
  }
  function daysSinceLast() {
    if (!state.workouts.length) return null;
    const last = state.workouts.reduce((m, w) => (w.date > m ? w.date : m), "");
    const diff = (new Date(todayISO() + "T00:00:00") - new Date(last + "T00:00:00")) / 86400000;
    return Math.max(0, Math.round(diff));
  }

  const LINES = {
    pep: [
      "Every rep is a tiny hug for your future self 🤗",
      "You + me + gains = besties forever 💜",
      "Small steps still count. Tiny reps, big heart! 🐣",
      "Drink water, lift heavy, be adorable 💧✨",
      "Your muscles are cheering for you. Can you hear them? 📣",
      "Progress, not perfection! You're doing amazing sweetie 🌸",
      "One more set? For me? Pleeease 🥺👉👈",
      "Strong is cute. You are very cute. 💪🎀",
      "Sore today, strong tomorrow (｡•̀ᴗ-)✧",
      "Showing up is the hardest part, and you're here! 🌈",
      "Let's make today a little bit stronger ☀️",
      "I believe in you more than I believe in snacks 🍪",
      "Breathe in confidence, breathe out excuses 🫧",
      "You're not just lifting weights, you're lifting your mood 🎈",
    ],
    first: ["Hi! I'm Repsy 🐣 Let's log your very first workout together!", "Hello new friend! 💜 Pick a split and a day below and let's start!"],
    doneToday: [
      "You already trained today! I'm sooo proud of you 🥹💜",
      "Workout done! Time to eat yummy protein and rest 🍳😴",
      "Muscles grow while you nap. Go be cozy now 🛌✨",
    ],
    gymTime: [
      "It's gym o'clock! ⏰ Let's goooo (ง •̀_•́)ง",
      "Psst… today is a gym day! I packed your motivation 🎒💜",
      "Gym time! I'll be right here counting your reps 🔢🐣",
    ],
    miss: [
      "I miss you… 🥺 It's been {n} days. Even a short session counts!",
      "Hiii, it's been {n} days! Your dumbbells are lonely 🥺🏋️",
      "{n} days without you… I've been practicing my cheers! Come back? 💜",
    ],
    goalMet: [
      "Weekly goal smashed! 🎉 You're a superstar ⭐",
      "{c} workouts this week! You're unstoppable 🚀💜",
    ],
    weigh: [
      "⚖️ It's Saturday weigh-in day! Hop on the scale and tell me 🐣",
      "Weigh-in time! ⚖️ Numbers don't define you, they just help us track 💜",
      "Psst… weekly weigh-in! Morning, before breakfast works best ☀️⚖️",
    ],
    rest: ["Rest days are part of the plan too. Stretch and smile 🧘", "No gym today? Take a walk and enjoy the sunshine 🌤️"],
    morning: ["Good morning, sunshine! ☀️", "Rise and shine, champ! 🌅"],
    afternoon: ["Good afternoon, strong bean! 🌱"],
    evening: ["Good evening, superstar! 🌙", "Hey night owl! 🦉"],
    celebrate: [
      "YAAAY! You did it! 🎉",
      "Workout complete! You're amazing! 💜",
      "Look at you go! So strong, so cute! 💪✨",
      "Another one in the books! I'm so proud 🥹",
    ],
  };
  const fill = (t, vars) => t.replace(/\{(\w+)\}/g, (_, k) => vars[k]);

  function buddyMessage(tapped) {
    const c = cute();
    const now = new Date();
    const doneToday = daysWithWorkouts().has(todayISO());
    const since = daysSinceLast();
    const thisWeek = weekCount(startOfWeek(now));
    const gymDay = c.days.includes(now.getDay());
    const [hh, mm] = c.time.split(":").map(Number);
    const pastTime = now.getHours() * 60 + now.getMinutes() >= hh * 60 + mm - 60; // within an hour before, or after
    const hour = now.getHours();
    const hello = pick(hour < 12 ? LINES.morning : hour < 17 ? LINES.afternoon : LINES.evening);
    const vars = { n: since, c: thisWeek };

    if (tapped) return { mood: pick(["happy", "excited", "calm"]), text: pick(LINES.pep) };
    if (weighDue()) return { mood: "excited", text: pick(LINES.weigh) };
    if (since === null) return { mood: "excited", text: pick(LINES.first) };
    if (doneToday) return { mood: "happy", text: fill(pick(thisWeek >= c.goal ? [...LINES.doneToday, ...LINES.goalMet] : LINES.doneToday), vars) };
    if (since >= 4) return { mood: "sad", text: fill(pick(LINES.miss), vars) };
    if (gymDay && pastTime) return { mood: "excited", text: pick(LINES.gymTime) };
    if (thisWeek >= c.goal) return { mood: "happy", text: fill(pick(LINES.goalMet), vars) };
    if (!gymDay) return { mood: "calm", text: `${hello} ${pick(LINES.rest)}` };
    return { mood: "happy", text: `${hello} ${pick(LINES.pep)}` };
  }

  function renderBuddy(tapped = false) {
    const el = $("#buddy");
    const c = cute();
    el.classList.toggle("hidden", !c.on);
    if (!c.on) return;
    const { mood, text } = buddyMessage(tapped);
    const thisWeek = weekCount(startOfWeek(new Date()));
    const streak = weekStreak();
    const hearts = Array.from({ length: c.goal }, (_, i) => `<span class="${i < thisWeek ? "on" : ""}">♥</span>`).join("");
    el.innerHTML = `
      <button class="buddy-face ${tapped ? "boing" : ""}" id="buddyTap" aria-label="Tap Repsy for motivation">${repsySVG(mood)}</button>
      <div class="buddy-main">
        <div class="bubble">${esc(text)}</div>
        <div class="buddy-stats">
          <span class="hearts" title="This week: ${thisWeek} of ${c.goal}">${hearts}</span>
          <span class="muted small">${thisWeek}/${c.goal} this week</span>
          ${streak ? `<span class="streak">🔥 ${streak} wk streak</span>` : ""}
        </div>
      </div>`;
  }
  on("#buddy", "click", (e) => {
    if (e.target.closest("#buddyTap")) renderBuddy(true);
  });

  // Personal bests in this workout vs. everything logged before it
  function findPRs(record) {
    const prev = state.workouts.filter((w) => w.id !== record.id);
    const out = [];
    for (const ex of record.exercises) {
      const key = norm(ex.name);
      const type = exType(ex);
      const past = prev.flatMap((w) => w.exercises.filter((e) => norm(e.name) === key && exType(e) === type));
      if (!past.length) continue;
      const val = (e) =>
        type === "cardio" ? e.sets.reduce((t, s) => t + num(s.d), 0)
        : type === "bodyweight" ? Math.max(0, ...e.sets.map((s) => num(s.r)))
        : Math.max(0, ...e.sets.map((s) => num(s.w)));
      const now = val(ex);
      const best = Math.max(...past.map(val));
      if (now > best && now > 0) {
        const unit = type === "cardio" ? "km" : type === "bodyweight" ? "reps" : state.units;
        out.push(`${ex.name}: ${round(now, 2)} ${unit}`);
      }
    }
    return out;
  }

  function celebrate(record, prs) {
    const el = $("#celebrate");
    const thisWeek = weekCount(startOfWeek(new Date()));
    const goal = cute().goal;
    const goalLine =
      record.date >= isoOf(startOfWeek(new Date()))
        ? thisWeek >= goal
          ? `🎯 Weekly goal reached: ${thisWeek}/${goal}!`
          : `${goal - thisWeek} more this week to hit your goal 💪`
        : "";
    const confetti = Array.from({ length: 22 }, (_, i) => {
      const ch = pick(["💜", "💖", "⭐", "✨", "🎀", "🌸", "💪"]);
      return `<span style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * 1.2).toFixed(2)}s;font-size:${16 + Math.random() * 16}px">${ch}</span>`;
    }).join("");
    el.innerHTML = `<div class="confetti">${confetti}</div>
      <div class="celebrate-card">
        <div class="buddy-face boing big">${repsySVG("excited")}</div>
        <h2>${esc(pick(LINES.celebrate))}</h2>
        <p class="muted">${esc(record.dayName)} · ${record.exercises.length} exercise${record.exercises.length === 1 ? "" : "s"}</p>
        ${prs.length ? `<div class="pr-box"><b>🏆 New personal best${prs.length > 1 ? "s" : ""}!</b>${prs.map((p) => `<div>${esc(p)}</div>`).join("")}</div>` : ""}
        ${goalLine ? `<p class="goal-line">${esc(goalLine)}</p>` : ""}
        <button class="btn primary full" id="celebrateClose">Yay! 💜</button>
      </div>`;
    el.classList.remove("hidden");
    if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
  }
  on("#celebrate", "click", (e) => {
    if (e.target.id === "celebrateClose" || e.target.id === "celebrate") $("#celebrate").classList.add("hidden");
  });

  // Settings UI
  function renderCuteSettings() {
    const c = cute();
    $("#cuteOn").checked = c.on;
    $("#goalVal").textContent = c.goal;
    $("#cuteTime").value = c.time;
    // Show Mon..Sun
    $("#cuteDays").innerHTML = [1, 2, 3, 4, 5, 6, 0]
      .map((d) => `<button type="button" class="chip ${c.days.includes(d) ? "on" : ""}" data-d="${d}">${DAY_NAMES[d]}</button>`)
      .join("");
  }
  on("#cuteOn", "change", (e) => {
    cute().on = e.target.checked;
    save();
    toast(e.target.checked ? "Repsy is back! 🐣💜" : "Repsy is taking a nap 😴");
  });
  on("#goalMinus", "click", () => {
    const c = cute();
    c.goal = Math.max(1, c.goal - 1);
    save();
    renderCuteSettings();
  });
  on("#goalPlus", "click", () => {
    const c = cute();
    c.goal = Math.min(7, c.goal + 1);
    save();
    renderCuteSettings();
  });
  on("#cuteDays", "click", (e) => {
    const b = e.target.closest("[data-d]");
    if (!b) return;
    const c = cute();
    const d = +b.dataset.d;
    c.days = c.days.includes(d) ? c.days.filter((x) => x !== d) : [...c.days, d].sort();
    save();
    renderCuteSettings();
  });
  on("#cuteTime", "change", (e) => {
    if (!e.target.value) return;
    cute().time = e.target.value;
    save();
  });

  // Calendar reminders (.ics): a weekly repeating event with an alarm on each gym day
  function buildICS() {
    const c = cute();
    const [hh, mm] = c.time.split(":").map(Number);
    const start = new Date();
    start.setHours(hh, mm, 0, 0);
    while (!c.days.includes(start.getDay()) || start < new Date()) start.setDate(start.getDate() + 1);
    const pad = (n) => String(n).padStart(2, "0");
    const local = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
    const link = location.href.split("#")[0].split("?")[0];
    const icsEsc = (t) => t.replace(/[\\;,]/g, (m) => "\\" + m).replace(/\n/g, "\\n");
    const desc = icsEsc(
      `${pick(LINES.gymTime)}\n${pick(LINES.pep)}\n\nLog your workout: ${link}`
    );
    const days = [...c.days].sort().map((d) => ICS_DAYS[d]).join(",");
    return [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//RepRage//Cute Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT",
      `UID:reptracker-${uid()}@reptracker`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${local(start)}`,
      "DURATION:PT1H",
      `RRULE:FREQ=WEEKLY;BYDAY=${days}`,
      "SUMMARY:💪 Gym time with Repsy! 🐣",
      `DESCRIPTION:${desc}`,
      `URL:${link}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Repsy says: it's gym o'clock! (ง •̀_•́)ง", "TRIGGER:-PT0M", "END:VALARM",
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Repsy: gym in 30 min, fill your water bottle! 💧", "TRIGGER:-PT30M", "END:VALARM",
      "END:VEVENT", ...weighInEvent(local, stamp, link), "END:VCALENDAR", "",
    ].join("\r\n");
  }
  on("#addCalendar", "click", () => {
    if (!cute().days.length) {
      toast("Pick at least one gym day first 🗓️");
      return;
    }
    const blob = new Blob([buildICS()], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "repsy-gym-reminders.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast("Open the file to add it to your calendar 📅");
  });

  // ---------- WEEKLY WEIGH-IN (every Saturday) ----------
  const WEIGH_DAY = 6; // Saturday
  const weekRange = (d = new Date()) => {
    const s = startOfWeek(d);
    const e = new Date(s);
    e.setDate(e.getDate() + 7);
    return [isoOf(s), isoOf(e)];
  };
  const bwSorted = () => [...state.bodyWeights].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt));
  function bwThisWeek() {
    const [from, to] = weekRange();
    return state.bodyWeights.find((b) => b.date >= from && b.date < to) || null;
  }
  // Due on Saturday, and still on Sunday if Saturday was missed
  const weighDue = () => [WEIGH_DAY, 0].includes(new Date().getDay()) && !bwThisWeek();
  const fmtBW = (b) => `${round(b.v, 1)} ${b.unit}`;
  function bwChange(b) {
    const list = bwSorted();
    const i = list.findIndex((x) => x.id === b.id);
    const prev = i > 0 ? list[i - 1] : null;
    if (!prev || prev.unit !== b.unit) return "";
    const d = round(b.v - prev.v, 1);
    return d > 0 ? `▲ ${d}` : d < 0 ? `▼ ${-d}` : "±0";
  }

  function saveWeight(date, value) {
    const v = parseFloat(value);
    if (!Number.isFinite(v) || v <= 0 || v > 700) {
      toast("Please enter your weight 🐣");
      return null;
    }
    let b = state.bodyWeights.find((x) => x.date === date);
    if (b) Object.assign(b, { v, unit: state.units });
    else {
      b = { id: uid(), date, v, unit: state.units, createdAt: Date.now() };
      state.bodyWeights.push(b);
    }
    save();
    const ch = bwChange(b);
    toast(`Weigh-in saved ⚖️💜${ch ? ` ${ch} ${b.unit}` : ""}`);
    return b;
  }

  function renderWeighCard() {
    const el = $("#weighCard");
    const due = weighDue();
    el.classList.toggle("hidden", !due);
    if (!due) return;
    const [from, to] = weekRange();
    const end = new Date(to + "T00:00:00");
    end.setDate(end.getDate() - 1);
    const last = bwSorted().pop();
    el.innerHTML = `
      <div class="row gap"><span class="weigh-ico">⚖️</span><div>
        <b>Weekly weigh-in</b>
        <div class="muted small">${new Date().getDay() === WEIGH_DAY ? "It's Saturday!" : "You missed Saturday, no worries!"} Log your weight for this week (${fmtDate(from, { day: "numeric", month: "short" })} – ${fmtDate(isoOf(end), { day: "numeric", month: "short" })}).</div>
      </div></div>
      <div class="row gap weigh-row">
        <input type="number" id="wcVal" inputmode="decimal" step="0.1" min="0" placeholder="${last ? round(last.v, 1) : "0.0"}" aria-label="Body weight" />
        <span class="muted">${state.units}</span>
        <button class="btn primary" id="wcSave">Save</button>
      </div>
      ${last ? `<div class="muted small">Last weigh-in: <b>${esc(fmtBW(last))}</b> on ${fmtDate(last.date, { day: "numeric", month: "short" })}</div>` : ""}`;
  }
  on("#weighCard", "click", (e) => {
    if (e.target.id !== "wcSave") return;
    if (saveWeight(todayISO(), $("#wcVal").value)) renderLog();
  });
  on("#weighCard", "keydown", (e) => {
    if (e.key === "Enter" && e.target.id === "wcVal") $("#wcSave").click();
  });

  function bwCardHTML(bws) {
    const monthDiff = bws.length > 1 && bws[0].unit === bws[bws.length - 1].unit ? round(bws[0].v - bws[bws.length - 1].v, 1) : null;
    const rows = bws
      .map((b) => {
        const ch = bwChange(b);
        return `<li><span>${fmtDate(b.date, { weekday: "short", day: "numeric", month: "short" })}</span><b>${esc(fmtBW(b))}</b>
          <span class="bw-ch ${ch.startsWith("▲") ? "up" : ch.startsWith("▼") ? "down" : ""}">${ch}</span>
          <button class="icon-btn" data-bwdel="${b.id}" aria-label="Delete weigh-in">×</button></li>`;
      })
      .join("");
    const today = todayISO();
    return `<div class="card bw-card" id="bwCard">
      <div class="row between"><h3>⚖️ Body weight</h3>${
        monthDiff != null ? `<span class="muted small">This month: ${monthDiff > 0 ? "▲ " + monthDiff : monthDiff < 0 ? "▼ " + -monthDiff : "±0"} ${bws[0].unit}</span>` : ""
      }</div>
      ${rows ? `<ul class="bw-list">${rows}</ul>` : `<p class="muted small">No weigh-ins in ${esc(monthLabel(histMonth, { month: "long" }))} yet. Repsy reminds you every Saturday ⚖️</p>`}
      <div class="bw-add">
        <div class="date-wrap"><span id="bwDateText">${fmtDate(today)}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
          <input type="date" id="bwDate" value="${today}" aria-label="Weigh-in date" /></div>
        <div class="row gap">
          <input type="number" id="bwVal" inputmode="decimal" step="0.1" min="0" placeholder="Weight (${state.units})" aria-label="Body weight" />
          <button class="btn primary" id="bwSave">Log weight</button>
        </div>
      </div>
    </div>`;
  }

  function renderBWProgress() {
    $("#progressMetric").innerHTML = "";
    const list = bwSorted();
    const unit = list[list.length - 1].unit;
    const same = list.filter((b) => b.unit === unit);
    const hist = same.map((b) => ({ date: b.date, createdAt: b.createdAt, bw: b.v }));
    const cur = same[same.length - 1].v;
    const change = round(cur - same[0].v, 1);
    const tile = (v, l) => `<div class="stat"><div class="v">${v}<small class="muted"> ${unit}</small></div><div class="l">${l}</div></div>`;
    $("#progressStats").innerHTML =
      tile(round(cur, 1), "Current") +
      tile(`${change > 0 ? "+" : ""}${change}`, "Since start") +
      tile(`${round(Math.min(...same.map((b) => b.v)), 1)}–${round(Math.max(...same.map((b) => b.v)), 1)}`, "Range");
    drawChart(hist, "bw", { pr: false });
    $("#progressSessions").innerHTML = dropSection(
      "weighins",
      "Weigh-ins",
      `${same.length}`,
      [...same].reverse()
        .map((b) => `<div class="card"><div class="row between"><b>${fmtDate(b.date)}</b><span>${esc(fmtBW(b))} <span class="muted small">${bwChange(b)}</span></span></div></div>`)
        .join("")
    );
  }

  function weighInEvent(local, stamp, link) {
    const d = new Date();
    d.setHours(8, 0, 0, 0);
    while (d.getDay() !== WEIGH_DAY || d < new Date()) d.setDate(d.getDate() + 1);
    return [
      "BEGIN:VEVENT",
      `UID:reptracker-weighin-${uid()}@reptracker`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${local(d)}`,
      "DURATION:PT15M",
      "RRULE:FREQ=WEEKLY;BYDAY=SA",
      "SUMMARY:⚖️ Weigh-in day with Repsy! 🐣",
      `DESCRIPTION:Hop on the scale before breakfast and log it for this week 💜\\n\\n${link}`,
      `URL:${link}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Repsy: it's Saturday weigh-in time! ⚖️", "TRIGGER:-PT0M", "END:VALARM",
      "END:VEVENT",
    ];
  }

  // ---------- Boot ----------
  go("log");
  window.__repOK = true;

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
