/**
 * game.js — Main game logic (you can read this slowly; edit questions.js instead)
 */

const STORAGE_KEY = "cyberNexusProgress";
const POINTS_PER_CORRECT = 10;
const WIN_PERCENT = 60;

let levelIndex = 0;
let mathKey = false;
let cyberKey = false;
let score = 0;
let totalAnswered = 0;
let correctCount = 0;
let quizStep = null; // 'math' | 'cyber'

const hudTitle = document.getElementById("hud-title");
const hudStory = document.getElementById("hud-story");
const keysEl = document.getElementById("keys");
const scoreEl = document.getElementById("scoreBar");
const world = document.getElementById("world");
const scene = document.getElementById("scene");
const quizPanel = document.getElementById("quiz-panel");
const quizTitle = document.getElementById("quiz-title");
const quizQuestion = document.getElementById("quiz-question");
const quizChoices = document.getElementById("quiz-choices");
const quizFeedback = document.getElementById("quiz-feedback");
const winScreen = document.getElementById("win-screen");
const winScore = document.getElementById("win-score");

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.levelIndex === "number") levelIndex = data.levelIndex;
    if (typeof data.score === "number") score = data.score;
    if (typeof data.correctCount === "number") correctCount = data.correctCount;
    if (typeof data.totalAnswered === "number") totalAnswered = data.totalAnswered;
  } catch (e) {
    console.warn("Could not load save", e);
  }
}

function saveProgress() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ levelIndex, score, correctCount, totalAnswered })
  );
}

function updateHUD() {
  const level = LEVELS[levelIndex];
  const sectorIconEl = document.getElementById("hud-sector-icon");
  if (sectorIconEl) {
    sectorIconEl.src = emojiImageUrl(SECTOR_EMOJI[level.id] || "computer");
    sectorIconEl.alt = level.title;
  }
  hudTitle.textContent = `Sector ${level.id}: ${level.title}`;
  const tagline = level.tagline ? `✨ ${level.tagline}` : "";
  hudStory.textContent = tagline ? `${tagline} — ${level.story}` : level.story;
  keysEl.innerHTML = `
    <span class="${mathKey ? "key-on" : "key-off"}">
      <img class="inline-emoji" src="${emojiImageUrl("math")}" alt=""> Math Key
    </span>
    &nbsp;|&nbsp;
    <span class="${cyberKey ? "key-on" : "key-off"}">
      <img class="inline-emoji" src="${emojiImageUrl("shield")}" alt=""> Cyber Key
    </span>
  `;
  const pct =
    totalAnswered > 0
      ? Math.round((correctCount / totalAnswered) * 100)
      : 0;
  scoreEl.innerHTML = `<img class="inline-emoji" src="${emojiImageUrl("star")}" alt="" width="20" height="20" /> Score: ${score} | Accuracy: ${pct}%`;
}

function resetKeys() {
  mathKey = false;
  cyberKey = false;
  quizStep = null;
}

function clearWorld() {
  while (world.firstChild) {
    world.removeChild(world.firstChild);
  }
}

function addBox(parent, opts) {
  const el = document.createElement("a-box");
  el.setAttribute("position", opts.position);
  el.setAttribute("width", opts.width || 1);
  el.setAttribute("height", opts.height || 1);
  el.setAttribute("depth", opts.depth || 1);
  if (opts.glow) {
    el.setAttribute(
      "material",
      `color: ${opts.color}; emissive: ${opts.glow || opts.color}; emissiveIntensity: 0.85; metalness: 0.2; roughness: 0.3`
    );
  } else {
    el.setAttribute("color", opts.color);
  }
  if (opts.clickable) {
    el.classList.add("clickable");
    el.setAttribute("data-role", opts.role);
  }
  if (opts.animation) {
    el.setAttribute("animation", opts.animation);
  }
  parent.appendChild(el);
  return el;
}

function addCylinder(parent, opts) {
  const el = document.createElement("a-cylinder");
  el.setAttribute("position", opts.position);
  el.setAttribute("radius", opts.radius || 0.5);
  el.setAttribute("height", opts.height || 2);
  el.setAttribute(
    "material",
    `color: ${opts.color}; emissive: ${opts.glow || opts.color}; emissiveIntensity: 0.5`
  );
  if (opts.animation) el.setAttribute("animation", opts.animation);
  parent.appendChild(el);
  return el;
}

function addRing(parent, opts) {
  const el = document.createElement("a-torus");
  el.setAttribute("position", opts.position);
  el.setAttribute("radius", opts.radius || 1.2);
  el.setAttribute("radius-tubular", opts.tube || 0.08);
  el.setAttribute("rotation", opts.rotation || "90 0 0");
  el.setAttribute(
    "material",
    `color: ${opts.color}; emissive: ${opts.glow || opts.color}; emissiveIntensity: 1; opacity: 0.9; transparent: true`
  );
  if (opts.animation) el.setAttribute("animation", opts.animation);
  parent.appendChild(el);
  return el;
}

/** Floating emoji picture from icons.js library (Twemoji CDN) */
function addEmojiBillboard(parent, emojiName, position, size = 0.85) {
  const parts = position.split(" ");
  const bobY = parseFloat(parts[1]) + 0.35;
  const img = document.createElement("a-image");
  img.setAttribute("src", emojiImageUrl(emojiName));
  img.setAttribute("position", position);
  img.setAttribute("width", size);
  img.setAttribute("height", size);
  img.setAttribute("look-at", "[camera]");
  img.setAttribute("material", "transparent: true; alphaTest: 0.4; shader: flat");
  img.setAttribute(
    "animation",
    `property: position; dir: alternate; dur: 1800; loop: true; to: ${parts[0]} ${bobY} ${parts[2]}`
  );
  parent.appendChild(img);
  return img;
}

/** Ring of floating emoji "aurora" around the room */
function sprinkleCreativeEmojis(level) {
  const cluster = SECTOR_EMOJI_CLUSTER[level.id] || ["star", "sparkles", "zap"];
  cluster.forEach((name, i) => {
    const angle = (i / cluster.length) * Math.PI * 2;
    const radius = 7 + (i % 3) * 2.5;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius - 5;
    const y = 2.2 + (i % 5) * 0.65;
    const size = 0.5 + (i % 4) * 0.12;
    addEmojiBillboard(world, name, `${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`, size);
  });
}

/** High floating emoji crown above the sector */
function addEmojiSkyArc(level) {
  const names = ["sparkles", "star", "moon", "comet", "rainbow"];
  names.forEach((name, i) => {
    const x = -8 + i * 4;
    addEmojiBillboard(world, name, `${x} 5.5 ${-6 - (i % 2)}`, 0.65);
  });
}

/** Pop-up message with emoji (2D overlay) */
function showToast(emojiName, message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.innerHTML = `<img src="${emojiImageUrl(emojiName)}" alt="" width="40" height="40" /><span>${message}</span>`;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

/** Neon grid lines on the floor — built from thin boxes */
function addGridFloor(level) {
  const gridColor = level.grid || "#1a2a40";
  const step = 4;
  for (let x = -16; x <= 16; x += step) {
    addBox(world, {
      position: `${x} 0.02 0`,
      width: 0.06,
      height: 0.02,
      depth: 32,
      color: gridColor,
      glow: level.glow,
    });
  }
  for (let z = -16; z <= 16; z += step) {
    addBox(world, {
      position: `0 0.02 ${z}`,
      width: 32,
      height: 0.02,
      depth: 0.06,
      color: gridColor,
      glow: level.glow,
    });
  }
}

/** Colored lights — each sector feels different */
function addSectorLights(level) {
  const accent = level.accent;
  const glow = level.glow || accent;

  const light1 = document.createElement("a-light");
  light1.setAttribute("type", "point");
  light1.setAttribute("position", "-8 5 -6");
  light1.setAttribute("color", glow);
  light1.setAttribute("intensity", "0.9");
  world.appendChild(light1);

  const light2 = document.createElement("a-light");
  light2.setAttribute("type", "point");
  light2.setAttribute("position", "8 4 -10");
  light2.setAttribute("color", accent);
  light2.setAttribute("intensity", "0.7");
  world.appendChild(light2);

  // Glowing strips on walls
  for (let i = -12; i <= 12; i += 6) {
    addBox(world, {
      position: `${i} 3.5 -17.7`,
      width: 3,
      height: 0.15,
      depth: 0.1,
      color: accent,
      glow: glow,
    });
  }
}

/** Extra shapes per sector — makes each level look unique */
function addSectorDecor(level) {
  const a = level.accent;
  const g = level.glow || a;

  if (level.id === 1) {
    for (let i = 0; i < 6; i++) {
      addBox(world, {
        position: `${-6 + i * 2.2} ${1.2 + (i % 2) * 0.5} ${-3 - (i % 3)}`,
        width: 0.9,
        height: 0.5,
        depth: 0.2,
        color: "#ff2244",
        glow: "#ff6688",
        animation: `property: position; dir: alternate; dur: ${2000 + i * 300}; loop: true; to: ${-6 + i * 2.2} ${1.8 + (i % 2) * 0.3} ${-4 - (i % 3)}`,
      });
    }
  }

  if (level.id === 2) {
    for (let i = 0; i < 4; i++) {
      addCylinder(world, {
        position: `${7 + i * 2} 1.5 ${-6 + i}`,
        radius: 0.4,
        height: 3,
        color: "#cc6600",
        glow: g,
      });
    }
  }

  if (level.id === 3) {
    for (let i = 0; i < 3; i++) {
      addCylinder(world, {
        position: `${-8 + i * 8} 1.2 -8`,
        radius: 0.6,
        height: 2.4,
        color: "#2266aa",
        glow: g,
      });
      addRing(world, {
        position: `${-8 + i * 8} 2.5 -8`,
        radius: 0.9,
        color: g,
        glow: g,
        animation: "property: rotation; to: 0 360 0; loop: true; dur: 4000",
      });
    }
  }

  if (level.id === 4) {
    for (let i = 0; i < 5; i++) {
      addBox(world, {
        position: `${10 + i * 0.3} ${0.3 + i * 0.25} ${-4 - i * 1.5}`,
        width: 2,
        height: 0.3,
        depth: 1.2,
        color: g,
        glow: g,
      });
    }
    const voidPlane = document.createElement("a-plane");
    voidPlane.setAttribute("position", "12 -0.5 -10");
    voidPlane.setAttribute("rotation", "-90 0 0");
    voidPlane.setAttribute("width", "12");
    voidPlane.setAttribute("height", "12");
    voidPlane.setAttribute("color", "#000510");
    voidPlane.setAttribute("opacity", "0.85");
    voidPlane.setAttribute("material", "transparent: true; opacity: 0.85");
    world.appendChild(voidPlane);
  }

  if (level.id === 5) {
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const x = Math.cos(angle) * 5;
      const z = Math.sin(angle) * 5 - 6;
      addBox(world, {
        position: `${x} 1.5 ${z}`,
        width: 0.4,
        height: 0.4,
        depth: 0.4,
        color: i % 2 === 0 ? "#ff00ff" : "#00ffff",
        glow: i % 2 === 0 ? "#ff88ff" : "#88ffff",
        animation: `property: rotation; to: 0 360 ${i * 45}; loop: true; dur: ${1500 + i * 200}`,
      });
    }
  }
}

function addText(parent, opts) {
  const el = document.createElement("a-text");
  el.setAttribute("value", opts.value);
  el.setAttribute("position", opts.position);
  el.setAttribute("align", "center");
  el.setAttribute("color", opts.color || "#7ef9ff");
  el.setAttribute("width", opts.width || 6);
  el.setAttribute("look-at", "[camera]");
  parent.appendChild(el);
  return el;
}

function buildLevel() {
  clearWorld();
  resetKeys();

  const level = LEVELS[levelIndex];
  const glow = level.glow || level.accent;

  scene.setAttribute("background", "color: " + level.skyColor);
  scene.setAttribute(
    "fog",
    `type: exponential; color: ${level.skyColor}; density: 0.038`
  );

  const sky = document.createElement("a-sky");
  sky.setAttribute("color", level.skyColor);
  world.appendChild(sky);

  const floor = document.createElement("a-plane");
  floor.setAttribute("rotation", "-90 0 0");
  floor.setAttribute("width", "40");
  floor.setAttribute("height", "40");
  floor.setAttribute(
    "material",
    `color: ${level.floorColor}; emissive: ${glow}; emissiveIntensity: 0.15; metalness: 0.4; roughness: 0.6`
  );
  world.appendChild(floor);

  addGridFloor(level);
  addSectorLights(level);
  addSectorDecor(level);
  sprinkleCreativeEmojis(level);
  addEmojiSkyArc(level);

  // Walls (darker with neon trim)
  const wallColor = "#0d1520";
  addBox(world, {
    position: "0 2 -18",
    width: 40,
    height: 4,
    depth: 0.5,
    color: wallColor,
  });
  addBox(world, {
    position: "-18 2 0",
    width: 0.5,
    height: 4,
    depth: 40,
    color: wallColor,
  });
  addBox(world, {
    position: "18 2 0",
    width: 0.5,
    height: 4,
    depth: 40,
    color: wallColor,
  });

  // Terminal — glowing, pulsing
  addBox(world, {
    position: "-5 1.2 -5",
    width: 1.2,
    height: 1.8,
    depth: 0.8,
    color: "#00ffff",
    glow: "#00ffff",
    clickable: true,
    role: "terminal",
    animation:
      "property: scale; dir: alternate; dur: 1200; loop: true; to: 1.05 1.08 1.05",
  });
  addRing(world, {
    position: "-5 0.15 -5",
    radius: 1.4,
    color: "#00ffff",
    glow: "#00ffff",
    animation: "property: rotation; to: 0 360 0; loop: true; dur: 6000",
  });
  addText(world, {
    value: "TERMINAL\n(click)",
    position: "-5 2.8 -5",
    color: "#00ffff",
  });
  addEmojiBillboard(
    world,
    SECTOR_EMOJI[level.id] || "computer",
    "-5 3.35 -5",
    1.15
  );
  addEmojiBillboard(world, "computer", "-6.2 2.2 -4.2", 0.55);
  addEmojiBillboard(world, "alien", "6 3.2 -6", 1.1);

  // Door + portal ring
  addBox(world, {
    position: "0 1.5 -14",
    width: 3,
    height: 3,
    depth: 0.6,
    color: level.accent,
    glow: glow,
    clickable: true,
    role: "door",
  });
  addRing(world, {
    position: "0 1.5 -13.5",
    radius: 2.2,
    tube: 0.12,
    color: level.accent,
    glow: glow,
    rotation: "0 0 0",
    animation: "property: rotation; to: 0 360 0; loop: true; dur: 5000",
  });
  addText(world, {
    value: "SECTOR DOOR\n(need 2 keys)",
    position: "0 3.4 -14",
    color: level.accent,
  });
  addEmojiBillboard(world, "door", "0 3.6 -13.8", 1);
  addEmojiBillboard(world, "lock", "1.8 2.8 -13.5", 0.65);
  addEmojiBillboard(world, "key", "-1.8 2.8 -13.5", 0.65);

  // Boss core in sector 5
  if (level.id === 5) {
    addBox(world, {
      position: "5 2 -8",
      width: 1.8,
      height: 1.8,
      depth: 1.8,
      color: "#ff00ff",
      glow: "#ff88ff",
      animation: "property: rotation; to: 0 360 0; loop: true; dur: 2500",
    });
  }

  // Spawn player
  const rig = document.getElementById("rig");
  rig.setAttribute("position", "0 0 10");

  attachClickHandlers();
  updateHUD();
  showToast(SECTOR_EMOJI[level.id] || "rocket", `Sector ${level.id}: ${level.tagline || level.title}`);
}

function attachClickHandlers() {
  const clickables = world.querySelectorAll(".clickable");
  clickables.forEach((el) => {
    el.addEventListener("click", onWorldClick);
  });
}

function onWorldClick(evt) {
  const role = evt.target.getAttribute("data-role");
  if (role === "terminal") {
    handleTerminal();
  } else if (role === "door") {
    handleDoor();
  }
}

function handleTerminal() {
  const level = LEVELS[levelIndex];
  if (!mathKey) {
    openQuiz("math", level.math);
    return;
  }
  if (!cyberKey) {
    openQuiz("cyber", level.cyber);
    return;
  }
  quizFeedback.textContent =
    "You have both keys! Walk to the sector door and click it.";
  quizPanel.classList.add("open");
  quizTitle.textContent = "Terminal";
  quizQuestion.textContent = "Keys ready.";
  quizChoices.innerHTML = "";
}

function handleDoor() {
  if (mathKey && cyberKey) {
    showToast("unlock", "Sector secured! Warping to next zone...");
    levelIndex += 1;
    if (levelIndex >= LEVELS.length) {
      showVictory();
      return;
    }
    saveProgress();
    setTimeout(() => buildLevel(), 600);
    return;
  }
  quizFeedback.textContent =
    "Door locked! Get Math Key AND Cyber Key from the terminal first.";
  quizPanel.classList.add("open");
  quizTitle.textContent = "Sector Door";
  quizQuestion.textContent = "Dual Key Protocol: you need BOTH keys.";
  quizChoices.innerHTML = "";
}

function openQuiz(type, data) {
  quizStep = type;
  quizPanel.classList.add("open");
  const iconName = type === "math" ? "math" : "shield";
  const label =
    type === "math" ? "Math Key Challenge" : "Cyber Key Challenge";
  quizTitle.innerHTML = `<img class="quiz-emoji" src="${emojiImageUrl(iconName)}" alt=""> ${label}`;
  quizQuestion.textContent = data.question;
  quizFeedback.textContent = "";
  quizChoices.innerHTML = "";
  data.choices.forEach((choice, i) => {
    const btn = document.createElement("button");
    const icon = CHOICE_EMOJIS[i] || "star";
    btn.innerHTML = `<img class="choice-emoji" src="${emojiImageUrl(icon)}" alt=""> ${choice}`;
    btn.addEventListener("click", () => submitAnswer(i, data));
    quizChoices.appendChild(btn);
  });
}

function submitAnswer(index, data) {
  totalAnswered += 1;
  const correct = index === data.correct;
  if (correct) {
    correctCount += 1;
    score += POINTS_PER_CORRECT;
    if (quizStep === "math") {
      mathKey = true;
      quizFeedback.innerHTML =
        `<img class="inline-emoji" src="${emojiImageUrl("check")}" alt=""> Correct! ` +
        (data.explain || "") +
        " — Math Key obtained!";
      showToast("math", "Math Key unlocked! Go get your Cyber Key.");
    } else {
      cyberKey = true;
      quizFeedback.innerHTML =
        `<img class="inline-emoji" src="${emojiImageUrl("check")}" alt=""> Correct! ` +
        (data.tip || "") +
        " — Cyber Key obtained!";
      showToast("shield", "Cyber Key unlocked! Race to the sector door!");
    }
    quizChoices.innerHTML = "";
    saveProgress();
    updateHUD();
  } else {
    const msg =
      quizStep === "math"
        ? data.explain || "Try again!"
        : data.tip || "Try again!";
    quizFeedback.innerHTML =
      `<img class="inline-emoji" src="${emojiImageUrl("cross")}" alt=""> Not quite. Tip: ` +
      msg;
  }
}

function closeQuiz() {
  quizPanel.classList.remove("open");
  quizFeedback.textContent = "";
}

function showVictory() {
  const pct =
    totalAnswered > 0
      ? Math.round((correctCount / totalAnswered) * 100)
      : 0;
  winScore.textContent = `Final score: ${score} | Accuracy: ${pct}%`;
  const parade = document.getElementById("win-emoji-parade");
  if (parade) {
    parade.innerHTML = VICTORY_EMOJIS.map(
      (name) =>
        `<img src="${emojiImageUrl(name)}" alt="${name}" width="48" height="48" class="parade-emoji" />`
    ).join("");
  }
  winScreen.classList.add("open");
  scene.style.display = "none";
  document.getElementById("hud").style.display = "none";
  document.getElementById("scoreBar").style.display = "none";
  document.getElementById("help").style.display = "none";
  document.getElementById("crosshair").style.display = "none";
  saveProgress();
}

function resetGame() {
  levelIndex = 0;
  score = 0;
  correctCount = 0;
  totalAnswered = 0;
  localStorage.removeItem(STORAGE_KEY);
  winScreen.classList.remove("open");
  scene.style.display = "";
  document.getElementById("hud").style.display = "";
  document.getElementById("scoreBar").style.display = "";
  document.getElementById("help").style.display = "";
  document.getElementById("crosshair").style.display = "";
  buildLevel();
}

// Init when A-Frame is ready
document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("quiz-close").addEventListener("click", closeQuiz);
  document.getElementById("btn-reset").addEventListener("click", resetGame);

  scene.addEventListener("loaded", () => {
    const starEl = document.getElementById("score-star");
    const trophyEl = document.getElementById("win-trophy");
    if (starEl) starEl.src = emojiImageUrl("star");
    if (trophyEl) trophyEl.src = emojiImageUrl("trophy");

    loadProgress();
    if (levelIndex >= LEVELS.length) levelIndex = 0;
    hudTitle.textContent = HUB.title;
    hudStory.textContent = HUB.story;
    const hubIcon = document.getElementById("hud-sector-icon");
    if (hubIcon) hubIcon.src = emojiImageUrl("computer");

    setTimeout(() => {
      buildLevel();
    }, 300);
  });
});
