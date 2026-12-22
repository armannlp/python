// js/storage.js
const STORAGE_KEY = "pyquest_progress_v1";

const Storage = {
  get() {
    const fallback = { lang: "en", completed: {}, score: 0 };
    try {
      return { ...fallback, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
    } catch {
      return fallback;
    }
  },
  save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  },
  markCompleted(levelId, points) {
    const data = this.get();
    if (!data.completed[levelId]) {
      data.completed[levelId] = true;
      data.score += points;
      this.save(data);
    }
    return data;
  },
  setLang(lang) {
    const data = this.get();
    data.lang = lang;
    this.save(data);
  }
};
