// js/app.js
const I18N = {
  en: {
    dashTitle: "Choose Your Stage",
    dashSub: "All levels are unlocked. Earn points by solving Python challenges!",
    back: "← Back to Dashboard",
    hint: "Show Hint",
    run: "▶ Run & Check",
    toggle: "فارسی",
    completed: "Completed",
    start: "Open",
    pass: "Awesome! Output matches. You earned points!",
    fail: "Not quite yet. Check your output and try again."
  },
  fa: {
    dashTitle: "مرحله خود را انتخاب کنید",
    dashSub: "همه مراحل از ابتدا باز هستند. با حل چالش‌های پایتون امتیاز بگیرید!",
    back: "بازگشت به داشبورد →",
    hint: "نمایش راهنما",
    run: "▶ اجرا و بررسی",
    toggle: "English",
    completed: "تکمیل‌شده",
    start: "شروع",
    pass: "آفرین! خروجی درست است و امتیاز گرفتید!",
    fail: "هنوز درست نیست. خروجی را بررسی کنید و دوباره تلاش کنید."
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

function updateLessonTexts() {
  if (!activeLevel) return;
  const { lang } = Storage.get();
  document.getElementById("lesson-points").textContent = `+${activeLevel.points} pts`;
  document.getElementById("lesson-title").textContent = activeLevel.title?.[lang] || activeLevel.title?.en || "";
  document.getElementById("lesson-desc").textContent = activeLevel.description?.[lang] || activeLevel.description?.en || "";
  document.getElementById("lesson-hint").textContent = activeLevel.hints?.[lang] || activeLevel.hints?.en || "";
}

function applyLang() {
  const { lang } = Storage.get();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  document.getElementById("lang-toggle").textContent = I18N[lang].toggle;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (I18N[lang][key]) el.textContent = I18N[lang][key];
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

  document.getElementById("stat-score").textContent = `${state.score} pts`;
  document.getElementById("stat-level").textContent = `Level ${playerLevel}`;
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
          <div class="badge">${isDone ? "✅ " + I18N[lang].completed : "+" + level.points + " pts"}</div>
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
  document.getElementById("world-theme").href = level._world?.theme || "css/themes/forest.css";
  document.getElementById("dashboard-view").classList.add("hidden");
  document.getElementById("lesson-view").classList.remove("hidden");

  updateLessonTexts();
  document.getElementById("code-editor").value = level.starterCode || "";
  document.getElementById("console-output").textContent = "";
  document.getElementById("result-banner").className = "hidden";
}

function goHome() {
  activeLevel = null;
  document.getElementById("world-theme").href = "css/themes/forest.css";
  document.getElementById("lesson-view").classList.add("hidden");
  document.getElementById("dashboard-view").classList.remove("hidden");
  renderDashboard();
}

document.addEventListener("DOMContentLoaded", async () => {
  // Bind controls first so UI interactions always work
  document.getElementById("lang-toggle").addEventListener("click", () => {
    const current = Storage.get().lang;
    Storage.setLang(current === "en" ? "fa" : "en");
    applyLang();
  });
  document.getElementById("btn-back").addEventListener("click", goHome);
  document.getElementById("nav-home").addEventListener("click", goHome);

  document.getElementById("btn-run").addEventListener("click", async () => {
    if (!activeLevel) return;
    const code = document.getElementById("code-editor").value;
    const { output, error } = await runPythonCode(code);
    const consoleEl = document.getElementById("console-output");
    const banner = document.getElementById("result-banner");
    const { lang } = Storage.get();

    consoleEl.textContent = error ? `Error:\n${error}` : output || "(no output)";
    if (!error && output === activeLevel.expectedOutput) {
      Storage.markCompleted(activeLevel.id, activeLevel.points);
      banner.textContent = I18N[lang].pass;
      banner.className = "pass";
      renderDashboard();
    } else {
      banner.textContent = I18N[lang].fail;
      banner.className = "fail";
    }
  });

  applyLang();
  await loadLevels();
  renderDashboard();
  initPyodide();
});
