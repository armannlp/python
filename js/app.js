// js/app.js
const I18N = {
  en: {
    dashTitle: "Choose Your Stage",
    dashSub: "All levels are unlocked. Earn points by solving Python challenges!",
    back: "← Back to Dashboard",
    prevLevel: "← Previous Level",
    nextLevel: "Next Level →",
    hint: "Show Hint",
    run: "▶ Run & Check",
    toggle: "فارسی",
    completed: "Completed",
    start: "Open",
    levelLabel: (lvl) => `⭐ Level ${lvl}`,
    pointsBadge: (pts) => `+${pts} pts`,
    scoreLabel: (pts) => `🏆 ${pts} pts`,
    pass: "Awesome! Output matches. You earned points!",
    fail: "Not quite yet. Check your output and try again.",
    shortcutFail: "Output matches, but use the required variables/operations instead of hardcoding the answer.",
    victoryVoice: "Victory! Awesome job solving this Python challenge!"
  },
  fa: {
    dashTitle: "مرحله خود را انتخاب کنید",
    dashSub: "همه مراحل از ابتدا باز هستند. با حل چالش‌های پایتون امتیاز بگیرید!",
    back: "بازگشت به داشبورد →",
    prevLevel: "مرحله قبلی ←",
    nextLevel: "→ مرحله بعدی",
    hint: "نمایش راهنما",
    run: "▶ اجرا و بررسی",
    toggle: "English",
    completed: "تکمیل‌شده",
    start: "شروع",
    levelLabel: (lvl) => `⭐ سطح ${lvl}`,
    pointsBadge: (pts) => `${pts}+ امتیاز`,
    scoreLabel: (pts) => `🏆 ${pts} امتیاز`,
    pass: "آفرین! خروجی درست است و امتیاز گرفتید!",
    fail: "هنوز درست نیست. خروجی را بررسی کنید و دوباره تلاش کنید.",
    shortcutFail: "خروجی درست است، اما به جای نوشتن مستقیم جواب از متغیرها و عملیات خواسته‌شده استفاده کنید.",
    victoryVoice: "پیروزی! آفرین، این چالش پایتون را با موفقیت حل کردید!"
  }
};

let allLevels = [];
let activeLevel = null;

async function loadLevels() {
  const loaded = [];
  for (const world of MANIFEST.worlds) {
    for (const path of world.levels) {
      try {
        const res = await fetch(path);
        if (!res.ok) {
          console.warn(`Could not load level (${res.status}): ${path}`);
          continue;
        }
        const level = await res.json();
        level._world = world;
        loaded.push(level);
      } catch (err) {
        console.warn(`Invalid JSON or fetch error for ${path}:`, err);
      }
    }
  }
  allLevels = loaded;
}

function triggerConfetti() {
  const colors = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6", "#a855f7", "#ec4899"];
  const layer = document.createElement("div");
  layer.className = "confetti-layer";

  for (let i = 0; i < 70; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.setProperty("--drift-x", `${(Math.random() - 0.5) * 220}px`);
    piece.style.setProperty("--spin", `${(Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540)}deg`);
    piece.style.setProperty("--fall-duration", `${1.3 + Math.random() * 1.1}s`);
    piece.style.animationDelay = `${Math.random() * 0.25}s`;
    layer.appendChild(piece);
  }

  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2700);
}

function speakVictory(lang) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(I18N[lang].victoryVoice);
  utterance.lang = lang === "fa" ? "fa-IR" : "en-US";
  utterance.rate = 1.05;
  utterance.pitch = 1.15;
  window.speechSynthesis.speak(utterance);
}

function updateLevelNavState() {
  const prevBtn = document.getElementById("btn-prev-level");
  const nextBtn = document.getElementById("btn-next-level");
  if (!prevBtn || !nextBtn || !activeLevel) return;

  const idx = allLevels.findIndex((l) => l.id === activeLevel.id);
  prevBtn.disabled = idx <= 0;
  nextBtn.disabled = idx === -1 || idx >= allLevels.length - 1;
}

function updateLessonTexts() {
  if (!activeLevel) return;
  const { lang } = Storage.get();
  document.getElementById("lesson-points").textContent = I18N[lang].pointsBadge(activeLevel.points);
  document.getElementById("lesson-title").textContent = activeLevel.title?.[lang] || activeLevel.title?.en || "";
  document.getElementById("lesson-desc").textContent = activeLevel.description?.[lang] || activeLevel.description?.en || "";
  document.getElementById("lesson-hint").textContent = activeLevel.hints?.[lang] || activeLevel.hints?.en || "";
  updateLevelNavState();
}

function applyLang() {
  const { lang } = Storage.get();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  document.getElementById("lang-toggle").textContent = I18N[lang].toggle;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (typeof I18N[lang][key] === "string") {
      el.textContent = I18N[lang][key];
    }
  });
  renderDashboard();
  updateLessonTexts();
}

function renderDashboard() {
  const state = Storage.get();
  const lang = state.lang;
  const completedCount = Object.keys(state.completed).length;
  const totalCount = allLevels.length;
  const playerLevel = Math.floor(state.score / 200) + 1;

  document.getElementById("stat-score").textContent = I18N[lang].scoreLabel(state.score);
  document.getElementById("stat-level").textContent = I18N[lang].levelLabel(playerLevel);
  document.getElementById("progress-label").textContent = `${completedCount} / ${totalCount}`;
  document.getElementById("overall-progress").style.width =
    totalCount ? `${(completedCount / totalCount) * 100}%` : "0%";

  const container = document.getElementById("worlds-container");
  container.innerHTML = "";

  MANIFEST.worlds.forEach((world) => {
    const section = document.createElement("div");
    section.className = "world-section";
    section.innerHTML = `<h2 class="world-header">${world.title?.[lang] || world.title?.en || world.id}</h2>`;
    const grid = document.createElement("div");
    grid.className = "levels-grid";

    allLevels
      .filter((l) => l.worldId === world.id)
      .forEach((level) => {
        const isDone = !!state.completed[level.id];
        const card = document.createElement("div");
        card.className = `card level-card ${isDone ? "completed" : ""}`;
        card.innerHTML = `
          <div class="badge">${isDone ? "✅ " + I18N[lang].completed : I18N[lang].pointsBadge(level.points)}</div>
          <h3>${level.title?.[lang] || level.title?.en || level.id}</h3>
          <small>${I18N[lang].start} →</small>
        `;
        card.addEventListener("click", () => openLesson(level));
        grid.appendChild(card);
      });

    section.appendChild(grid);
    container.appendChild(section);
  });
}

function openLesson(level) {
  activeLevel = level;
  document.getElementById("world-theme").href = level._world?.theme || "";
  document.getElementById("dashboard-view").classList.add("hidden");
  document.getElementById("lesson-view").classList.remove("hidden");

  updateLessonTexts();
  document.getElementById("code-editor").value = level.starterCode || "";
  document.getElementById("console-output").textContent = "";
  document.getElementById("result-banner").className = "hidden";
}

function goHome() {
  activeLevel = null;
  document.getElementById("world-theme").href = "";
  document.getElementById("lesson-view").classList.add("hidden");
  document.getElementById("dashboard-view").classList.remove("hidden");
  renderDashboard();
}

document.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("lang-toggle").addEventListener("click", () => {
    const current = Storage.get().lang;
    Storage.setLang(current === "en" ? "fa" : "en");
    applyLang();
  });

  document.getElementById("btn-back").addEventListener("click", goHome);
  document.getElementById("nav-home").addEventListener("click", goHome);

  document.getElementById("btn-next-level").addEventListener("click", () => {
    const idx = allLevels.findIndex((l) => l.id === activeLevel?.id);
    if (idx !== -1 && idx < allLevels.length - 1) {
      openLesson(allLevels[idx + 1]);
    }
  });

  document.getElementById("btn-prev-level").addEventListener("click", () => {
    const idx = allLevels.findIndex((l) => l.id === activeLevel?.id);
    if (idx > 0) {
      openLesson(allLevels[idx - 1]);
    }
  });

  document.getElementById("btn-run").addEventListener("click", async () => {
    if (!activeLevel) return;
    const code = document.getElementById("code-editor").value;
    const consoleEl = document.getElementById("console-output");
    const banner = document.getElementById("result-banner");
    const { lang } = Storage.get();

    if (Array.isArray(activeLevel.testCases) && activeLevel.testCases.length > 0) {
      if (activeLevel.validation && typeof checkCodeStructure === "function") {
        const structCheck = await checkCodeStructure(code, activeLevel.validation);
        if (!structCheck.ok) {
          banner.textContent = I18N[lang].shortcutFail;
          banner.className = "fail";
          return;
        }
      }

      if (typeof runTestCases === "function") {
        const testResult = await runTestCases(code, activeLevel.testCases);
        if (testResult.error) {
          consoleEl.textContent = `Error:\n${testResult.error}`;
          banner.textContent = I18N[lang].fail;
          banner.className = "fail";
          return;
        }

        const summaryLines = testResult.results.map((r, i) => {
          const tag = r.label?.[lang] || r.label?.en || `Test ${i + 1}`;
          return `${r.matched ? "✅" : "❌"} ${tag} (${r.call})`;
        });
        consoleEl.textContent = summaryLines.join("\n");

        if (!testResult.passed) {
          banner.textContent = I18N[lang].shortcutFail;
          banner.className = "fail";
          return;
        }
      }
    } else {
      const { output, error } = await runPythonCode(code);
      consoleEl.textContent = error ? `Error:\n${error}` : output || "(no output)";

      if (error || output !== activeLevel.expectedOutput) {
        banner.textContent = I18N[lang].fail;
        banner.className = "fail";
        return;
      }

      if (activeLevel.validation && typeof checkCodeStructure === "function") {
        const check = await checkCodeStructure(code, activeLevel.validation);
        if (!check.ok) {
          banner.textContent = I18N[lang].shortcutFail;
          banner.className = "fail";
          return;
        }
      }
    }

    Storage.markCompleted(activeLevel.id, activeLevel.points);
    banner.textContent = I18N[lang].pass;
    banner.className = "pass";
    renderDashboard();
    triggerConfetti();
    speakVictory(lang);
  });

  applyLang();
  await loadLevels();
  renderDashboard();
  initPyodide();
});
