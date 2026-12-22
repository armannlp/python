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
      const res = await fetch(path);
      const level = await res.json();
      level._world = world;
      loaded.push(level);
    }
  }
  allLevels = loaded;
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
  if (activeLevel) openLesson(activeLevel);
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
    section.innerHTML = `<h2 class="world-header">${world.title[lang]}</h2>`;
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
          <h3>${level.title[lang]}</h3>
          <small>${I18N[lang].start} →</small>
        `;
        card.onclick = () => openLesson(level);
        grid.appendChild(card);
      });

    section.appendChild(grid);
    container.appendChild(section);
  });
}

function openLesson(level) {
  activeLevel = level;
  const { lang } = Storage.get();
  document.getElementById("world-theme").href = level._world.theme;
  document.getElementById("dashboard-view").classList.add("hidden");
  document.getElementById("lesson-view").classList.remove("hidden");

  document.getElementById("lesson-points").textContent = `+${level.points} pts`;
  document.getElementById("lesson-title").textContent = level.title[lang];
  document.getElementById("lesson-desc").textContent = level.description[lang];
  document.getElementById("lesson-hint").textContent = level.hints[lang];
  document.getElementById("code-editor").value = level.starterCode;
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
  await loadLevels();
  applyLang();
  initPyodide();

  document.getElementById("lang-toggle").onclick = () => {
    const current = Storage.get().lang;
    Storage.setLang(current === "en" ? "fa" : "en");
    applyLang();
  };
  document.getElementById("btn-back").onclick = goHome;
  document.getElementById("nav-home").onclick = goHome;

  document.getElementById("btn-run").onclick = async () => {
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
  };
});
