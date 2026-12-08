/* ============================================================
   Tawazon Life — Offline-First Hybrid Storage (IndexedDB + LocalStorage)
   ============================================================ */
(function (global) {
  const DB_NAME = 'TawazonLifeDB';
  const DB_VERSION = 1;
  const STORE_NAME = 'appState';
  const LS_KEY = 'tawazon_life_state_v1';

  const DEFAULT_STATE = {
    settings: {
      language: 'ar',
      speechLang: 'auto',
      theme: 'light',
      fontSize: 'normal',
      highContrast: false,
      soundEnabled: true,
      speechRate: 1.0,
      waterReminders: true,
      dailyCalorieTarget: 2000,
      dailyProteinTarget: 120,
      dailyCarbsTarget: 220,
      dailyFatTarget: 65,
      dailyWaterTarget: 8
    },
    profile: {
      gender: 'male',
      age: 28,
      weight: 75,
      height: 175,
      activity: 1.55,
      goal: 'maintain',
      skinType: 'combination'
    },
    dailyLog: {
      date: new Date().toISOString().slice(0, 10),
      meals: [],
      waterCups: 3,
      workoutMinutes: 20,
      steps: 4500,
      sleepHours: 7.5,
      sleepQuality: 'جيد'
    },
    favorites: ['r1', 'r4'],
    fridgeItems: ['بيض', 'شوفان', 'طماطم', 'سبانخ', 'دجاج'],
    scannedNotes: [
      {
        id: 'n1',
        title: 'ملصق شوفان كامل الحبة',
        category: 'منتج غذائي',
        calories: 370,
        protein: 13,
        sugar: 1,
        text: 'شوفان طبيعي 100% غني بالألياف — مناسب للفطور الصحي.',
        date: new Date().toISOString().slice(0, 10)
      }
    ],
    checklists: {},
    mealPlanGoal: 'balanced',
    workoutHistory: []
  };

  function deepMerge(target, source) {
    const out = Object.assign({}, target);
    if (!source || typeof source !== 'object') return out;
    for (const k of Object.keys(source)) {
      if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k]) && target[k] && typeof target[k] === 'object' && !Array.isArray(target[k])) {
        out[k] = deepMerge(target[k], source[k]);
      } else {
        out[k] = source[k];
      }
    }
    return out;
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!('indexedDB' in global)) return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  const TawazonStorage = {
    getDefaultState() {
      return JSON.parse(JSON.stringify(DEFAULT_STATE));
    },

    loadSync() {
      let state = null;
      try {
        const raw = localStorage.getItem(LS_KEY);
        if (raw) state = JSON.parse(raw);
      } catch (_) {}
      const merged = deepMerge(this.getDefaultState(), state || {});
      const today = new Date().toISOString().slice(0, 10);
      if (merged.dailyLog.date !== today) {
        merged.dailyLog = { date: today, meals: [], waterCups: 0, workoutMinutes: 0, steps: 0, sleepHours: 7.5, sleepQuality: 'جيد' };
      }
      return merged;
    },

    async load() {
      let state = null;
      try {
        const db = await openDB();
        state = await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).get('root');
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        });
      } catch (_) {}

      if (!state) {
        try {
          const raw = localStorage.getItem(LS_KEY);
          if (raw) state = JSON.parse(raw);
        } catch (_) {}
      }

      const merged = deepMerge(this.getDefaultState(), state || {});
      const today = new Date().toISOString().slice(0, 10);
      if (merged.dailyLog.date !== today) {
        merged.dailyLog = {
          date: today,
          meals: [],
          waterCups: 0,
          workoutMinutes: 0,
          steps: 0,
          sleepHours: 7.5,
          sleepQuality: 'جيد'
        };
      }
      return merged;
    },

    async save(state) {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify(state));
      } catch (_) {}
      try {
        const db = await openDB();
        await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(state, 'root');
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } catch (_) {}
    },

    async reset() {
      const fresh = this.getDefaultState();
      await this.save(fresh);
      return fresh;
    }
  };

  global.TawazonStorage = TawazonStorage;
})(window);
