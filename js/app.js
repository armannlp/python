// js/app.js
const QUESTION_BONUS_POINTS = 20;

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
    bonusBadge: (pts) => `+${pts} bonus pts`,
    scoreLabel: (pts) => `🏆 ${pts} pts`,
    practiceTitle: "10-Question Practice",
    activeQuestionLabel: (num, total) => `Active Question ${num} of ${total}`,
    questionCounter: (idx, total, doneCount) => `${doneCount}/${total} done`,
    selectOptionFirst: "Please choose an answer option first.",
    pass: "Awesome! Output matches. You earned points!",
    questionPass: (pts) => `Great job! Question solved (+${pts} bonus pts)!`,
    alreadySolvedQuestion: "Correct! You already claimed the bonus points for this question.",
    fail: "Not quite yet. Check your output and try again.",
    shortcutFail: "Output matches, but don't hardcode the answer—use the variables, loops, or methods required by the prompt.",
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
    bonusBadge: (pts) => `${pts}+ امتیاز اضافه`,
    scoreLabel: (pts) => `🏆 ${pts} امتیاز`,
    practiceTitle: "تمرین ۱۰ سوالی",
    activeQuestionLabel: (num, total) => `سوال فعال ${num} از ${total}`,
    questionCounter: (idx, total, doneCount) => `${doneCount}/${total} انجام‌شده`,
    selectOptionFirst: "لطفاً ابتدا یکی از گزینه‌ها را انتخاب کنید.",
    pass: "آفرین! خروجی درست است و امتیاز گرفتید!",
    questionPass: (pts) => `عالی بود! سوال حل شد (${pts}+ امتیاز اضافه)!`,
    alreadySolvedQuestion: "درست است! امتیاز اضافه این سوال قبلاً ثبت شده است.",
    fail: "هنوز درست نیست. خروجی را بررسی کنید و دوباره تلاش کنید.",
    shortcutFail: "خروجی درست است، اما پاسخ را مستقیم و ثابت ننویسید؛ از متغیرها، حلقه‌ها یا متدهای خواسته‌شده استفاده کنید.",
    victoryVoice: "پیروزی! آفرین، این چالش پایتون را با موفقیت حل کردید!"
  }
};

let allLevels = [];
let activeLevel = null;
let activeQuestionIndex = 0;
let selectedQuizIndex = null;

function getState() {
  const base = Storage.get();
  return {
    lang: base.lang || "en",
    completed: base.completed || {},
    completedQuestions: base.completedQuestions || {},
    score: Number(base.score) || 0
  };
}

function awardQuestionPoints(questionId, pts) {
  const state = getState();
  if (state.completedQuestions[questionId]) {
    return { awarded: false, state };
  }
  state.completedQuestions[questionId] = true;
  state.score += pts;
  Storage.save(state);
  return { awarded: true, state };
}

function inferValidationRules(target, lang = "en") {
  if (!target) return null;
  if (target.validation) return target.validation;

  const starter = target.starterCode || "";
  const promptText = `${target.prompt?.en || ""} ${target.prompt?.fa || ""} ${target.description?.en || ""} ${target.description?.fa || ""}`.toLowerCase();
  const rules = {};

  // Extract variable names assigned on top-level lines of starterCode (e.g., "x = 7", "items = [...]")
  const assignedVars = [];
  starter.split("\n").forEach((line) => {
    const match = line.match(/^\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*=/);
    if (match && !["total", "count", "s"].includes(match[1])) {
      assignedVars.push(match[1]);
    }
  });

  if (assignedVars.length > 0 && !starter.includes("for ")) {
    rules.requiredNames = assignedVars;
    rules.forbidConstantPrint = true;
  }

  if (/\bfor\b/.test(starter) || promptText.includes("loop") || promptText.includes("حلقه") || promptText.includes("range(")) {
    rules.requiredLoop = true;
  }

  if (promptText.includes(".upper()") || promptText.includes("uppercase") || promptText.includes("حروف بزرگ")) {
    rules.requiredCallNames = [...(rules.requiredCallNames || []), "upper"];
  }
  if (promptText.includes(".lower()") || promptText.includes("lowercase") || promptText.includes("حروف کوچک")) {
    rules.requiredCallNames = [...(rules.requiredCallNames || []), "lower"];
  }
  if (promptText.includes(".strip()") || promptText.includes("strip")) {
    rules.requiredCallNames = [...(rules.requiredCallNames || []), "strip"];
  }
  if (promptText.includes(".capitalize()") || promptText.includes("capitalize")) {
    rules.requiredCallNames = [...(rules.requiredCallNames || []), "capitalize"];
  }
  if (promptText.includes(".replace(") || promptText.includes("replace")) {
    rules.requiredCallNames = [...(rules.requiredCallNames || []), "replace"];
  }
  if (promptText.includes("len(") || promptText.includes("length") || promptText.includes("طول") || promptText.includes("تعداد")) {
    rules.requiredCallNames = [...(rules.requiredCallNames || []), "len"];
  }

  // If starterCode defines variables or loops, block printing a raw literal/constant directly
  if (assignedVars.length > 0 || rules.requiredLoop || (rules.requiredCallNames && rules.requiredCallNames.length > 0)) {
    rules.forbidLiteralInPrint = true;
    rules.forbidConstantPrint = true;
  }

  return Object.keys(rules).length > 0 ? rules : null;
}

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

function ensureQuestionStripUI() {
  if (document.getElementById("question-strip-wrap")) return;

  const lessonInfo = document.querySelector(".lesson-info");
  const editorCard = document.querySelector(".lesson-editor");
  const codeEditor = document.getElementById("code-editor");
  const lessonTitle = document.getElementById("lesson-title");
  const lessonPoints = document.getElementById("lesson-points");
  const lessonDesc = document.getElementById("lesson-desc");
  const hintBox = document.querySelector(".hint-box");
  if (!lessonInfo || !editorCard || !codeEditor || !lessonTitle || !lessonPoints) return;

  // Hide legacy #lesson-desc so prompts never appear after the title
  if (lessonDesc) {
    lessonDesc.classList.add("hidden");
  }

  // Group points badge + title into a clean card header
  const headerRow = document.createElement("div");
  headerRow.className = "lesson-info-header";
  lessonInfo.insertBefore(headerRow, lessonTitle);
  headerRow.appendChild(lessonTitle);
  headerRow.appendChild(lessonPoints);

  // Place Active Question Spotlight right below the header
  const spotlight = document.createElement("div");
  spotlight.id = "active-question-spotlight";
  spotlight.className = "active-question-card";
  spotlight.innerHTML = `
    <div class="active-question-top">
      <span id="q-active-label" class="active-question-label"></span>
      <span class="badge" id="q-bonus-badge"></span>
    </div>
    <p id="q-prompt-text" class="active-question-prompt"></p>
  `;
  headerRow.insertAdjacentElement("afterend", spotlight);

  // Place 10-Question Tab Strip below the spotlight (and above hints)
  const stripWrap = document.createElement("div");
  stripWrap.id = "question-strip-wrap";
  stripWrap.className = "question-strip-wrap hidden";
  stripWrap.innerHTML = `
    <div class="question-strip-header">
      <span id="q-strip-title"></span>
      <span id="q-strip-counter"></span>
    </div>
    <div id="question-tabs" class="question-tabs"></div>
  `;
  if (hintBox) {
    lessonInfo.insertBefore(stripWrap, hintBox);
  } else {
    lessonInfo.appendChild(stripWrap);
  }

  const quizBox = document.createElement("div");
  quizBox.id = "quiz-options";
  quizBox.className = "quiz-options hidden";
  editorCard.insertBefore(quizBox, codeEditor);
}

function renderQuestionStrip() {
  ensureQuestionStripUI();
  const stripWrap = document.getElementById("question-strip-wrap");
  const spotlight = document.getElementById("active-question-spotlight");
  if (!stripWrap || !spotlight || !activeLevel) return;

  const state = getState();
  const lang = state.lang;
  const questions = activeLevel.questions;
  const activeQ = getActiveQuestion();

  if (Array.isArray(questions) && questions.length > 0) {
    const doneCount = questions.filter((q) => !!state.completedQuestions[q.id]).length;
    stripWrap.classList.remove("hidden");
    document.getElementById("q-strip-title").textContent = I18N[lang].practiceTitle;
    document.getElementById("q-strip-counter").textContent =
      I18N[lang].questionCounter(activeQuestionIndex + 1, questions.length, doneCount);

    const tabsEl = document.getElementById("question-tabs");
    tabsEl.innerHTML = "";

    questions.forEach((q, idx) => {
      const isDone = !!state.completedQuestions[q.id];
      const isActive = activeQuestionIndex === idx;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `q-tab ${isActive ? "active" : ""} ${isDone ? "q-done" : ""}`;
      btn.textContent = `${idx + 1}${isDone ? " ✓" : ""}`;
      btn.addEventListener("click", () => selectQuestionTab(idx));
      tabsEl.appendChild(btn);
    });
  } else {
    stripWrap.classList.add("hidden");
  }

  spotlight.classList.remove("hidden");
  if (activeQ) {
    const bonusPts = activeQ.points || QUESTION_BONUS_POINTS;
    document.getElementById("q-active-label").textContent =
      I18N[lang].activeQuestionLabel(activeQuestionIndex + 1, questions.length);
    document.getElementById("q-bonus-badge").textContent = I18N[lang].bonusBadge(bonusPts);
    document.getElementById("q-prompt-text").textContent = activeQ.prompt?.[lang] || activeQ.prompt?.en || "";
  } else {
    document.getElementById("q-active-label").textContent = "";
    document.getElementById("q-bonus-badge").textContent = I18N[lang].pointsBadge(activeLevel.points);
    document.getElementById("q-prompt-text").textContent =
      activeLevel.description?.[lang] || activeLevel.description?.en || "";
  }
}

function selectQuestionTab(index) {
  if (!activeLevel || !Array.isArray(activeLevel.questions)) return;
  activeQuestionIndex = index;
  selectedQuizIndex = null;

  const q = getActiveQuestion();
  const { lang } = getState();

  document.getElementById("console-output").textContent = "";
  document.getElementById("result-banner").className = "hidden";

  if (q) {
    document.getElementById("lesson-hint").textContent = q.hint?.[lang] || q.hints?.[lang] || q.hint?.en || "";
    if (q.type === "code") {
      document.getElementById("code-editor").value = q.starterCode || "";
    }
    renderQuizOptions(q, lang);
  } else {
    document.getElementById("lesson-hint").textContent = activeLevel.hints?.[lang] || activeLevel.hints?.en || "";
    document.getElementById("code-editor").value = activeLevel.starterCode || "";
    renderQuizOptions(null, lang);
  }

  updateLessonTexts();
}

function renderQuestionStrip() {
  ensureQuestionStripUI();
  const stripWrap = document.getElementById("question-strip-wrap");
  const spotlight = document.getElementById("active-question-spotlight");
  if (!stripWrap || !spotlight) return;

  const questions = activeLevel?.questions;
  if (!activeLevel || !Array.isArray(questions) || questions.length === 0) {
    stripWrap.classList.add("hidden");
    spotlight.classList.add("hidden");
    renderQuizOptions(null, getState().lang);
    return;
  }

  const state = getState();
  const lang = state.lang;
  const doneCount = questions.filter((q) => !!state.completedQuestions[q.id]).length;

  stripWrap.classList.remove("hidden");
  document.getElementById("q-strip-title").textContent = I18N[lang].practiceTitle;

  const currentDisplayNum = activeQuestionIndex >= 0 ? activeQuestionIndex + 1 : 0;
  document.getElementById("q-strip-counter").textContent =
    I18N[lang].questionCounter(currentDisplayNum, questions.length, doneCount);

  const tabsEl = document.getElementById("question-tabs");
  tabsEl.innerHTML = "";

  questions.forEach((q, idx) => {
    const isDone = !!state.completedQuestions[q.id];
    const isActive = activeQuestionIndex === idx;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `q-tab ${isActive ? "active" : ""} ${isDone ? "q-done" : ""}`;
    btn.textContent = `${idx + 1}${isDone ? " ✓" : ""}`;
    btn.addEventListener("click", () => selectQuestionTab(idx));
    tabsEl.appendChild(btn);
  });

  const activeQ = getActiveQuestion();
  if (activeQ) {
    const bonusPts = activeQ.points || QUESTION_BONUS_POINTS;
    spotlight.classList.remove("hidden");
    document.getElementById("q-active-label").textContent =
      I18N[lang].activeQuestionLabel(activeQuestionIndex + 1, questions.length);
    document.getElementById("q-bonus-badge").textContent = I18N[lang].bonusBadge(bonusPts);
    document.getElementById("q-prompt-text").textContent = activeQ.prompt?.[lang] || activeQ.prompt?.en || "";
  } else {
    spotlight.classList.add("hidden");
  }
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
  const { lang } = getState();
  const activeQ = getActiveQuestion();

  document.getElementById("lesson-points").textContent = I18N[lang].pointsBadge(activeLevel.points);
  document.getElementById("lesson-title").textContent = activeLevel.title?.[lang] || activeLevel.title?.en || "";
  document.getElementById("lesson-hint").textContent = activeQ
    ? (activeQ.hint?.[lang] || activeQ.hints?.[lang] || activeQ.hint?.en || "")
    : (activeLevel.hints?.[lang] || activeLevel.hints?.en || "");

  updateLevelNavState();
  renderQuestionStrip();
  renderQuizOptions(activeQ, lang);
}

function applyLang() {
  const { lang } = getState();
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
  const state = getState();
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
  activeQuestionIndex = Array.isArray(level.questions) && level.questions.length > 0 ? 0 : -1;
  selectedQuizIndex = null;

  document.getElementById("world-theme").href = level._world?.theme || "";
  document.getElementById("dashboard-view").classList.add("hidden");
  document.getElementById("lesson-view").classList.remove("hidden");

  const firstQ = getActiveQuestion();
  document.getElementById("code-editor").value = firstQ?.type === "code"
    ? (firstQ.starterCode || "")
    : (level.starterCode || "");
  document.getElementById("console-output").textContent = "";
  document.getElementById("result-banner").className = "hidden";
  updateLessonTexts();
}

function goHome() {
  activeLevel = null;
  activeQuestionIndex = -1;
  selectedQuizIndex = null;
  document.getElementById("world-theme").href = "";
  document.getElementById("lesson-view").classList.add("hidden");
  document.getElementById("dashboard-view").classList.remove("hidden");
  renderDashboard();
}

document.addEventListener("DOMContentLoaded", async () => {
  ensureQuestionStripUI();

  document.getElementById("lang-toggle").addEventListener("click", () => {
    const current = getState().lang;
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
    const consoleEl = document.getElementById("console-output");
    const banner = document.getElementById("result-banner");
    const { lang } = getState();
    const activeQ = getActiveQuestion();

    if (activeQ) {
      if (activeQ.type === "quiz") {
        if (selectedQuizIndex === null) {
          banner.textContent = I18N[lang].selectOptionFirst;
          banner.className = "fail";
          return;
        }
        const opts = activeQ.options?.[lang] || activeQ.options?.en || [];
        consoleEl.textContent = opts[selectedQuizIndex] || "";

        if (selectedQuizIndex === activeQ.answerIndex) {
          const pts = activeQ.points || QUESTION_BONUS_POINTS;
          const { awarded } = awardQuestionPoints(activeQ.id, pts);
          banner.textContent = awarded ? I18N[lang].questionPass(pts) : I18N[lang].alreadySolvedQuestion;
          banner.className = "pass";
          renderDashboard();
          renderQuestionStrip();
          triggerConfetti();
          speakVictory(lang);
        } else {
          banner.textContent = I18N[lang].fail;
          banner.className = "fail";
        }
        return;
      }

      const code = document.getElementById("code-editor").value;
      const { output, error } = await runPythonCode(code);
      consoleEl.textContent = error ? `Error:\n${error}` : output || "(no output)";

      if (error || output !== activeQ.expectedOutput) {
        banner.textContent = I18N[lang].fail;
        banner.className = "fail";
        return;
      }

      const qRules = inferValidationRules(activeQ, lang);
      if (qRules && typeof checkCodeStructure === "function") {
        const check = await checkCodeStructure(code, qRules);
        if (!check.ok) {
          banner.textContent = I18N[lang].shortcutFail;
          banner.className = "fail";
          return;
        }
      }

      const pts = activeQ.points || QUESTION_BONUS_POINTS;
      const { awarded } = awardQuestionPoints(activeQ.id, pts);
      banner.textContent = awarded ? I18N[lang].questionPass(pts) : I18N[lang].alreadySolvedQuestion;
      banner.className = "pass";
      renderDashboard();
      renderQuestionStrip();
      triggerConfetti();
      speakVictory(lang);
      return;
    }

    const code = document.getElementById("code-editor").value;
    if (Array.isArray(activeLevel.testCases) && activeLevel.testCases.length > 0) {
      const levelRules = inferValidationRules(activeLevel, lang);
      if (levelRules && typeof checkCodeStructure === "function") {
        const structCheck = await checkCodeStructure(code, levelRules);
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

      const levelRules = inferValidationRules(activeLevel, lang);
      if (levelRules && typeof checkCodeStructure === "function") {
        const check = await checkCodeStructure(code, levelRules);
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
