/* RepTracker — all data is stored in localStorage on this device. */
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
  const TITLES = { log: "Log Workout", history: "History", progress: "Progress", settings: "Splits & Settings" };
  let current = "log";

  function go(screen) {
    current = screen;
    $$(".screen").forEach((s) => s.classList.toggle("active", s.id === "screen-" + screen));
    $$(".tabbar button").forEach((b) => b.classList.toggle("on", b.dataset.screen === screen));
    $("#screenTitle").textContent = TITLES[screen];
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

    $("#splitChips").innerHTML = state.splits.length
      ? state.splits.map((s) => `<button class="chip ${s.id === draft.splitId ? "on" : ""}" data-id="${s.id}">${esc(s.name)}</button>`).join("")
      : `<span class="empty">No splits yet — add one in the Splits tab.</span>`;

    $("#dayChips").innerHTML = split
      ? split.days.map((d) => `<button class="chip ${d.id === draft.dayId ? "on" : ""}" data-id="${d.id}">${esc(d.name)}</button>`).join("") ||
        `<span class="empty">This split has no days yet.</span>`
      : `<span class="empty">Pick a split first.</span>`;

    renderExercises();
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
        return `<div class="card ex-card">
          <div class="ex-head">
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
    const hasData = draft.exercises.some((e) => e.sets.some((s) => hasVal(s, e.type || "weights")));
    if (hasData && !confirm("Replace the exercises you've entered with this day's template?")) return false;
    draft.exercises = day.exercises.map((name) => {
      const type = typeFor(name);
      const last = lastSession(name, draft.date, draft.editingId);
      const n = last ? last.sets.length : type === "cardio" ? 1 : 3;
      return { name, type, sets: Array.from({ length: Math.max(1, n) }, emptySet) };
    });
    return true;
  }

  $("#splitChips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    draft.splitId = b.dataset.id;
    draft.dayId = null;
    saveDraft();
    renderLog();
  });

  $("#dayChips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    const day = findDay(findSplit(draft.splitId), b.dataset.id);
    if (!day) return;
    const prev = draft.dayId;
    draft.dayId = day.id;
    if (prev !== day.id && !loadDayTemplate(day)) draft.dayId = prev;
    saveDraft();
    renderLog();
  });

  $("#logDate").addEventListener("change", (e) => {
    draft.date = e.target.value || todayISO();
    $("#logDateText").textContent = fmtDate(draft.date);
    saveDraft();
    renderExercises();
  });
  $("#logNotes").addEventListener("input", (e) => {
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
  $("#exerciseList").addEventListener("focusin", (e) => {
    if (e.target.dataset.k === "name") showPicker(e.target);
  });
  $("#exerciseList").addEventListener("focusout", (e) => {
    if (e.target.dataset.k === "name") setTimeout(() => document.activeElement !== pickerInput && hidePicker(), 0);
  });

  $("#exerciseList").addEventListener("input", (e) => {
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
  $("#exerciseList").addEventListener("change", (e) => {
    if (e.target.dataset.k !== "name") return;
    const ex = draft.exercises[+e.target.dataset.ex];
    if (ex) setType(ex, typeFor(ex.name));
    saveDraft();
    renderExercises();
  });

  $("#exerciseList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const i = +b.dataset.ex;
    const ex = draft.exercises[i];
    switch (b.dataset.act) {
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

  $("#addExercise").addEventListener("click", () => {
    draft.exercises.push({ name: "", type: "weights", sets: [emptySet(), emptySet(), emptySet()] });
    saveDraft();
    renderExercises();
    const names = $$('#exerciseList input[data-k="name"]');
    names[names.length - 1]?.focus();
  });

  $("#clearLog").addEventListener("click", () => {
    if (draft.exercises.length && !confirm("Clear everything you've entered?")) return;
    const keepSplit = draft.splitId;
    draft = emptyDraft();
    draft.splitId = keepSplit || draft.splitId;
    saveDraft();
    renderLog();
  });

  $("#cancelEdit").addEventListener("click", () => {
    draft = emptyDraft();
    saveDraft();
    renderLog();
    go("history");
  });

  $("#saveWorkout").addEventListener("click", () => {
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
    toast(wasEdit ? "Workout updated ✓" : "Workout saved 💪");
    go("history");
  });

  // ---------- HISTORY screen ----------
  function workoutVolume(w) {
    return w.exercises.reduce((t, e) => t + e.sets.reduce((s, x) => s + num(x.w) * num(x.r), 0), 0);
  }

  function renderHistory() {
    const sel = $("#historyFilter");
    const prevVal = sel.value || "all";
    sel.innerHTML =
      `<option value="all">All splits</option>` +
      state.splits.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
    sel.value = [...sel.options].some((o) => o.value === prevVal) ? prevVal : "all";

    const list = $("#historyList");
    let ws = [...state.workouts];
    if (sel.value !== "all") ws = ws.filter((w) => w.splitId === sel.value);
    ws.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));

    if (!ws.length) {
      list.innerHTML = `<div class="empty-state"><div class="big">📅</div>No workouts logged yet.<br/>Head to the Log tab to add your first one.</div>`;
      return;
    }

    const u = state.units;
    let html = "";
    let lastMonth = "";
    for (const w of ws) {
      const month = fmtDate(w.date, { month: "long", year: "numeric" });
      if (month !== lastMonth) {
        html += `<div class="date-head">${esc(month)}</div>`;
        lastMonth = month;
      }
      const totalSets = w.exercises.reduce((t, e) => t + e.sets.length, 0);
      const vol = workoutVolume(w);
      const km = w.exercises.filter((e) => exType(e) === "cardio").reduce((t, e) => t + e.sets.reduce((a, x) => a + num(x.d), 0), 0);
      html += `<div class="card w-card">
        <div class="w-title">
          <h3>${esc(w.dayName)}</h3>
          <span class="tag">${esc(w.splitName)}</span>
        </div>
        <div class="muted small">${fmtDate(w.date)} · ${w.exercises.length} exercises · ${totalSets} sets${vol ? ` · ${round(vol, 0).toLocaleString()} ${u} volume` : ""}${km ? ` · ${round(km, 2)} km cardio` : ""}</div>
        <ul class="w-ex">
          ${w.exercises.map((e) => `<li><span>${esc(e.name)}</span><span>${esc(setsSummary(e.sets, u, exType(e)))}</span></li>`).join("")}
        </ul>
        ${w.notes ? `<div class="w-notes">“${esc(w.notes)}”</div>` : ""}
        <div class="w-actions">
          <button class="btn small ghost" data-act="edit" data-id="${w.id}">Edit</button>
          <button class="btn small ghost" data-act="repeat" data-id="${w.id}">Repeat today</button>
          <button class="btn small danger" data-act="del" data-id="${w.id}">Delete</button>
        </div>
      </div>`;
    }
    list.innerHTML = html;
  }

  $("#historyFilter").addEventListener("change", renderHistory);

  $("#historyList").addEventListener("click", (e) => {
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
        const c = counts.get(k) || { name: e.name, n: 0 };
        c.n++;
        counts.set(k, c);
      })
    );
    const names = [...counts.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    const prev = sel.value;

    if (!names.length) {
      sel.innerHTML = `<option>No exercises logged yet</option>`;
      $("#progressStats").innerHTML = "";
      $("#progressChart").innerHTML = `<div class="empty-state"><div class="big">📈</div>Log some workouts and your progress will show up here.</div>`;
      $("#progressSessions").innerHTML = "";
      return;
    }
    sel.innerHTML = names.map((c) => `<option value="${esc(c.name)}">${esc(c.name)} (${c.n})</option>`).join("");
    if (names.some((c) => c.name === prev)) sel.value = prev;

    const u = state.units;
    const all = exerciseHistory(sel.value);
    const type = all[all.length - 1].type; // chart the exercise as it's logged now
    const hist = all.filter((h) => h.type === type);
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

    $("#progressSessions").innerHTML =
      `<h2 class="section-title">Sessions</h2>` +
      [...hist]
        .reverse()
        .map(
          (h) => `<div class="card"><div class="row between"><b>${fmtDate(h.date)}</b><span class="muted small">${
            type === "cardio" ? `${h.dist} km` : type === "bodyweight" ? `${h.reps} reps` : `${round(h.volume, 0).toLocaleString()} ${u} vol`
          }</span></div>
            <div class="muted small" style="margin-top:4px">${esc(setsSummary(h.sets, u, h.type))}</div></div>`
        )
        .join("");
  }

  function drawChart(hist, key) {
    const el = $("#progressChart");
    const pts = hist.map((h) => ({ x: h.date, y: h[key] }));
    if (pts.length < 2) {
      el.innerHTML = `<div class="empty-state">Log this exercise at least twice to see a chart.</div>`;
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
        const pr = p.y > best;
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
    <div class="muted small center">Filled dots = new personal best</div>`;
  }

  $("#progressExercise").addEventListener("change", renderProgress);
  $("#progressMetric").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    metric = b.dataset.m;
    renderProgress();
  });

  // ---------- SETTINGS / SPLITS screen ----------
  const openSplits = new Set();

  function renderSettings() {
    $$("#unitSeg button").forEach((b) => b.classList.toggle("on", b.dataset.u === state.units));
    const el = $("#splitEditor");
    if (!state.splits.length) {
      el.innerHTML = `<div class="card muted">No splits. Create one below.</div>`;
      return;
    }
    el.innerHTML = state.splits
      .map(
        (s) => `<details class="card split-card" data-split="${s.id}" ${openSplits.has(s.id) ? "open" : ""}>
        <summary><span>${esc(s.name)} <span class="muted small">· ${s.days.length} days</span></span></summary>
        <div class="split-body">
          <label class="field"><span>Split name</span><input type="text" value="${esc(s.name)}" data-k="splitname" /></label>
          ${s.days
            .map(
              (d) => `<div class="day-box" data-day="${d.id}">
              <div class="row gap">
                <input type="text" value="${esc(d.name)}" data-k="dayname" placeholder="Day name" />
                <button class="icon-btn" data-act="delday" aria-label="Delete day">🗑</button>
              </div>
              <textarea rows="${Math.max(3, d.exercises.length + 1)}" data-k="dayex" placeholder="One exercise per line">${esc(d.exercises.join("\n"))}</textarea>
            </div>`
            )
            .join("")}
          <div class="row gap">
            <button class="btn small ghost" data-act="addday">+ Add day</button>
            <span class="grow"></span>
            <button class="btn small danger" data-act="delsplit">Delete split</button>
          </div>
        </div>
      </details>`
      )
      .join("");
  }

  $("#splitEditor").addEventListener("toggle", (e) => {
    const d = e.target.closest("details");
    if (!d) return;
    d.open ? openSplits.add(d.dataset.split) : openSplits.delete(d.dataset.split);
  }, true);

  $("#splitEditor").addEventListener("input", (e) => {
    const t = e.target;
    const split = findSplit(t.closest("[data-split]")?.dataset.split);
    if (!split) return;
    const day = findDay(split, t.closest("[data-day]")?.dataset.day);
    if (t.dataset.k === "splitname") {
      split.name = t.value;
      t.closest("details").querySelector("summary > span").firstChild.textContent = t.value + " ";
    } else if (t.dataset.k === "dayname" && day) day.name = t.value;
    else if (t.dataset.k === "dayex" && day) day.exercises = t.value.split("\n").map((x) => x.trim()).filter(Boolean);
    save();
  });

  $("#splitEditor").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const split = findSplit(b.closest("[data-split]").dataset.split);
    if (b.dataset.act === "addday") {
      split.days.push({ id: uid(), name: `Day ${split.days.length + 1}`, exercises: [] });
    } else if (b.dataset.act === "delday") {
      const id = b.closest("[data-day]").dataset.day;
      const d = findDay(split, id);
      if (!confirm(`Delete day "${d.name}"? (Logged workouts are kept.)`)) return;
      split.days = split.days.filter((x) => x.id !== id);
    } else if (b.dataset.act === "delsplit") {
      if (!confirm(`Delete split "${split.name}"? (Logged workouts are kept.)`)) return;
      state.splits = state.splits.filter((x) => x.id !== split.id);
    }
    save();
    renderSettings();
  });

  $("#addSplit").addEventListener("click", () => {
    const name = prompt("Name your split (e.g. PPL x2, Push/Pull, 5-Day):");
    if (!name || !name.trim()) return;
    const s = { id: uid(), name: name.trim(), days: [{ id: uid(), name: "Day 1", exercises: [] }] };
    state.splits.push(s);
    openSplits.add(s.id);
    save();
    renderSettings();
  });

  $("#unitSeg").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    state.units = b.dataset.u;
    save();
    renderSettings();
    toast(`Units: ${state.units} (numbers are not converted)`);
  });

  $("#exportData").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ app: "RepTracker", version: 1, exportedAt: new Date().toISOString(), ...state }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `reptracker-backup-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $("#importData").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      if (!Array.isArray(d.splits) || !Array.isArray(d.workouts)) throw new Error("bad file");
      if (!confirm(`Import ${d.workouts.length} workouts and ${d.splits.length} splits? This replaces your current data.`)) return;
      state = { units: d.units === "lb" ? "lb" : "kg", splits: d.splits, workouts: d.workouts, exTypes: d.exTypes || {} };
      save();
      draft = emptyDraft();
      saveDraft();
      renderSettings();
      toast("Backup imported ✓");
    } catch (_) {
      alert("That file doesn't look like a RepTracker backup.");
    }
  });

  $("#resetData").addEventListener("click", () => {
    if (!confirm("Delete ALL workouts and splits from this device? This cannot be undone.")) return;
    if (!confirm("Are you sure? Consider exporting a backup first.")) return;
    state = { units: state.units, splits: buildDefaults(), workouts: [], exTypes: {} };
    save();
    draft = emptyDraft();
    saveDraft();
    renderSettings();
    toast("All data deleted");
  });

  // ---------- Boot ----------
  go("log");

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
