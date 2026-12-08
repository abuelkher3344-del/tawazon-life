/* ============================================================
   توازن الحياة بين الأكل الصحي والرياضة — Tawazon Life v1.1.0
   Full Bilingual AR/EN • Read & Listen Audio • 100% Offline PWA
   ============================================================ */
(function () {
  const DATA = window.TAWAZON_DATA;
  const I18N = window.TAWAZON_I18N;
  const AUDIO = window.TawazonAudio;
  const STORAGE = window.TawazonStorage;

  let state = STORAGE.getDefaultState();
  let currentView = 'home';
  let activeCalcTab = 'macros';
  let activeScanTab = 'fridge';
  let activeRecipeCat = 'الكل';
  let recipeSearch = '';
  let activeRecipeId = null;

  // Timers
  let cookTimer = { sec: 0, running: false, interval: null, label: '' };
  let workTimer = { workoutId: 'w1', stepIdx: 0, sec: 60, running: false, interval: null };
  let brushTimer = { sec: 120, running: false, interval: null };

  // Camera state
  let cameraStream = null;
  let capturedImageUrl = '';
  let scanEnhanced = false;
  let quickExpr = '';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function lang() { return state.settings.language === 'en' ? 'en' : 'ar'; }
  function isEn() { return lang() === 'en'; }
  function t(key) { return (I18N[lang()] && I18N[lang()][key]) || I18N.ar[key] || key; }

  function speechLangForText(forced) {
    if (forced) return forced;
    const pref = state.settings.speechLang || 'auto';
    return pref === 'auto' ? lang() : pref;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function persist() { STORAGE.save(state); }

  // ==================== Bilingual Data Helpers ====================
  function locRecipe(r) {
    if (!isEn()) return r;
    const en = I18N.enData.recipes[r.id];
    return en ? { ...r, title: en.title, catLabel: I18N.enData.recipeCats[r.cat] || r.cat, ingredients: en.ingredients, steps: en.steps } : { ...r, catLabel: r.cat };
  }
  function locFoodName(idx) {
    return isEn() && I18N.enData.foods[idx] ? I18N.enData.foods[idx] : DATA.foodsDB[idx].name;
  }
  function locFridge(ing) {
    return isEn() ? (I18N.enData.fridgeMap[ing] || ing) : ing;
  }
  function locMealPlan(key) {
    return isEn() ? I18N.enData.mealPlans[key] : DATA.mealPlans[key];
  }
  function locWorkout(w) {
    if (!isEn()) return w;
    const en = I18N.enData.workouts[w.id];
    if (!en) return w;
    return {
      ...w,
      title: en.title,
      level: en.level,
      cat: en.cat,
      exercises: w.exercises.map((ex, i) => ({ ...ex, name: en.exercises[i]?.name || ex.name, tip: en.exercises[i]?.tip || ex.tip }))
    };
  }
  function locCareItem(item) {
    if (!isEn()) return item;
    const en = I18N.enData.care.items[item.id];
    return en ? { ...item, title: en[0], desc: en[1] } : item;
  }
  function locSkinTypes() {
    return isEn() ? I18N.enData.care.skinTypes : DATA.careRoutines.skincare.types;
  }

  // ==================== Offline Web Audio Chime & Read/Listen ====================
  function playChime(freq = 660, duration = 0.18) {
    if (!state.settings.soundEnabled) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (_) {}
  }

  function listenContent(title, text, explicitLang) {
    const useLang = speechLangForText(explicitLang);
    const ok = AUDIO.speak({
      title,
      text,
      lang: useLang,
      speed: Number(state.settings.speechRate || 1.0)
    });
    if (!ok) {
      toast(isEn() ? 'Speech synthesis is not supported on this browser.' : 'النطق الصوتي غير مدعوم في هذا المتصفح.');
    }
  }

  function updateAudioBar(as) {
    const bar = $('#audioPlayerBar');
    if (!bar) return;
    bar.classList.toggle('active', as.isPlaying);
    if (!as.isPlaying) return;
    $('#audioBarTitle').textContent = as.title || t('playerTitle');
    const langTag = as.lang === 'en' ? 'EN' : 'AR';
    const prog = as.total > 1 ? ` • ${as.index + 1}/${as.total}` : '';
    $('#audioBarMeta').textContent = `${langTag} • ${as.rate.toFixed(1)}x${prog}`;
    $('#audioSpeedBtn').textContent = `${as.rate.toFixed(1)}x`;
    $('#audioPauseBtn').textContent = as.isPaused ? '▶️' : '⏸️';
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  // ==================== Apply Settings, Language & Theme ====================
  function applyI18nShell() {
    document.documentElement.setAttribute('lang', lang());
    document.documentElement.setAttribute('dir', isEn() ? 'ltr' : 'rtl');
    document.title = isEn()
      ? 'Tawazon Life — Healthy Eating, Recipes, Fitness & Daily Care'
      : 'توازن الحياة بين الأكل الصحي والرياضة — Tawazon Life';

    $$('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (t(k)) el.textContent = t(k);
    });

    const qLang = $('#quickLangBtn');
    if (qLang) qLang.textContent = isEn() ? 'عربي' : 'EN';
    const setLang = $('#setLangSelect');
    if (setLang) setLang.value = lang();
  }

  function applySettings() {
    const s = state.settings;
    applyI18nShell();
    document.documentElement.setAttribute('data-theme', s.theme === 'dark' ? 'dark' : 'light');
    document.documentElement.setAttribute('data-font', s.fontSize || 'normal');
    document.documentElement.setAttribute('data-contrast', s.highContrast ? 'high' : 'normal');

    const metaTheme = $('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', s.theme === 'dark' ? '#0a1412' : '#0f766e');

    const qBtn = $('#quickThemeBtn');
    if (qBtn) qBtn.textContent = s.theme === 'dark' ? '☀️' : '🌙';
    const setThemeBtn = $('#setThemeBtn');
    if (setThemeBtn) setThemeBtn.textContent = s.theme === 'dark' ? t('toLight') : t('toDark');

    if ($('#setFontSize')) $('#setFontSize').value = s.fontSize || 'normal';
    if ($('#setHighContrast')) $('#setHighContrast').checked = !!s.highContrast;
    if ($('#setSoundEnabled')) $('#setSoundEnabled').checked = !!s.soundEnabled;
    if ($('#setSpeechLang')) $('#setSpeechLang').value = s.speechLang || 'auto';
    if ($('#setSpeechRate')) $('#setSpeechRate').value = s.speechRate || 1.0;
    if ($('#speechRateVal')) $('#speechRateVal').textContent = Number(s.speechRate || 1.0).toFixed(1);
    if ($('#setWaterReminders')) $('#setWaterReminders').checked = !!s.waterReminders;
    updateNetworkBadge();
  }

  function setLanguage(newLang) {
    state.settings.language = newLang === 'en' ? 'en' : 'ar';
    AUDIO.stop();
    applySettings();
    persist();
    renderView(currentView);
    playChime(600, 0.1);
    toast(isEn() ? '🌐 Switched to English (LTR)' : '🌐 تم التبديل إلى اللغة العربية (RTL)');
  }

  function toggleTheme() {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applySettings();
    persist();
    playChime(520, 0.1);
    toast(state.settings.theme === 'dark'
      ? (isEn() ? '🌙 Night mode enabled' : '🌙 تم تفعيل الوضع الليلي المريح للعين')
      : (isEn() ? '☀️ Day mode enabled' : '☀️ تم تفعيل الوضع النهاري المشرق'));
  }

  function updateNetworkBadge() {
    const el = $('#netStatus');
    if (!el) return;
    const online = navigator.onLine;
    el.classList.toggle('offline', !online);
    el.innerHTML = online ? `<i></i><span>${t('online')}</span>` : `<i></i><span>${t('offline')}</span>`;
  }

  // ==================== Navigation & Dropdowns ====================
  const VALID_VIEWS = ['home', 'recipes', 'nutrition', 'calculator', 'scanner', 'fitness', 'skincare', 'bodycare', 'hygiene', 'dental'];

  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((tr) => tr.stop());
      cameraStream = null;
    }
  }

  function navigate(view, updateHash = true) {
    if (!VALID_VIEWS.includes(view)) view = 'home';
    if (currentView === 'scanner' && view !== 'scanner') stopCamera();
    currentView = view;

    $$('.view-panel').forEach((p) => p.classList.toggle('active', p.id === `view-${view}`));
    $$('[data-nav]').forEach((el) => {
      if (el.classList.contains('quick-pill') || el.classList.contains('bnav-btn')) {
        const target = el.getAttribute('data-nav');
        const isCare = ['skincare', 'bodycare', 'hygiene', 'dental'].includes(view);
        const match = target === view || (el.classList.contains('bnav-btn') && target === 'skincare' && isCare);
        el.classList.toggle('active', match);
      }
    });

    closeAllDropdowns();
    closeDrawer();
    renderView(view);

    if (updateHash && window.location.hash !== `#${view}`) {
      history.replaceState(null, '', `#${view}`);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function closeAllDropdowns() {
    $$('.dropdown.open').forEach((d) => {
      d.classList.remove('open');
      const btn = $('.dropdown-trigger', d);
      if (btn) btn.setAttribute('aria-expanded', 'false');
    });
  }
  function openDrawer() { $('#mobileDrawer').classList.add('open'); $('#drawerBackdrop').classList.add('open'); }
  function closeDrawer() { $('#mobileDrawer').classList.remove('open'); $('#drawerBackdrop').classList.remove('open'); }
  function openSettings() { applySettings(); $('#settingsModal').classList.add('open'); }
  function closeSettings() { $('#settingsModal').classList.remove('open'); }

  // ==================== Helpers ====================
  function getTodayTotals() {
    return state.dailyLog.meals.reduce(
      (acc, m) => ({
        cal: acc.cal + Number(m.cal || 0),
        p: acc.p + Number(m.p || 0),
        c: acc.c + Number(m.c || 0),
        f: acc.f + Number(m.f || 0)
      }),
      { cal: 0, p: 0, c: 0, f: 0 }
    );
  }

  function getCareCompletion() {
    const allIds = [];
    ['skincare', 'bodycare', 'hygiene', 'dental'].forEach((k) => {
      DATA.careRoutines[k].morning.forEach((i) => allIds.push(i.id));
      DATA.careRoutines[k].evening.forEach((i) => allIds.push(i.id));
    });
    const done = allIds.filter((id) => state.checklists[id]).length;
    return { done, total: allIds.length, pct: Math.round((done / Math.max(1, allIds.length)) * 100) };
  }

  function addMealToLog(meal) {
    state.dailyLog.meals.unshift({
      id: 'm_' + Date.now(),
      name: meal.name,
      cal: Math.round(meal.cal),
      p: Math.round(meal.p || 0),
      c: Math.round(meal.c || 0),
      f: Math.round(meal.f || 0),
      time: new Date().toLocaleTimeString(isEn() ? 'en-US' : 'ar-EG', { hour: '2-digit', minute: '2-digit' })
    });
    persist();
    playChime(740, 0.14);
    toast(isEn()
      ? `✅ Added "${meal.name}" (${Math.round(meal.cal)} kcal) to today's log`
      : `✅ تمت إضافة «${meal.name}» (${Math.round(meal.cal)} سعرة) لسجل اليوم`);
  }

  function formatMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  function renderView(view) {
    switch (view) {
      case 'home': return renderHome();
      case 'recipes': return renderRecipes();
      case 'nutrition': return renderNutrition();
      case 'calculator': return renderCalculator();
      case 'scanner': return renderScanner();
      case 'fitness': return renderFitness();
      case 'skincare': return renderCare('skincare', `🌿 ${t('navSkincare')}`, t('navSkincareSub'));
      case 'bodycare': return renderCare('bodycare', `🧴 ${t('navBodycare')}`, t('navBodycareSub'));
      case 'hygiene': return renderCare('hygiene', `🚿 ${t('navHygiene')}`, t('navHygieneSub'));
      case 'dental': return renderDental();
    }
  }

  // ==================== 1. HOME DASHBOARD ====================
  function renderHome() {
    const totals = getTodayTotals();
    const calTarget = state.settings.dailyCalorieTarget || 2000;
    const calPct = Math.min(100, Math.round((totals.cal / calTarget) * 100));
    const water = state.dailyLog.waterCups || 0;
    const waterTarget = state.settings.dailyWaterTarget || 8;
    const care = getCareCompletion();

    $('#view-home').innerHTML = `
      <div class="hero-banner">
        <div class="badge" style="background:rgba(255,255,255,0.18);color:#fef3c7;margin-bottom:10px;">${t('heroBadge')}</div>
        <h1>${t('heroTitle')}</h1>
        <p>${t('heroLead')}</p>
        <div class="hero-actions">
          <button class="btn btn-hero-white" type="button" data-nav="scanner">${t('heroBtnScanner')}</button>
          <button class="btn btn-hero-ghost" type="button" data-nav="calculator">${t('heroBtnCalc')}</button>
          <button class="btn btn-hero-ghost" type="button" data-nav="recipes">${t('heroBtnRecipes')}</button>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h2 class="card-title" style="margin:0;">📊 ${t('todaySummary')} (${esc(state.dailyLog.date)})</h2>
          <button class="btn btn-soft btn-sm" id="homeListenBtn" type="button">${t('listenSummary')}</button>
        </div>
        <div class="grid-4">
          <div class="stat-box">
            <div class="stat-val">${totals.cal} <small style="font-size:0.75rem">/ ${calTarget}</small></div>
            <div class="stat-lbl">${t('calToday')}</div>
            <div class="progress-track"><div class="progress-fill" style="width:${calPct}%"></div></div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${water} <small style="font-size:0.75rem">/ ${waterTarget}</small></div>
            <div class="stat-lbl">${t('waterCups')}</div>
            <div class="progress-track"><div class="progress-fill sky" style="width:${Math.min(100, Math.round((water / waterTarget) * 100))}%"></div></div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${state.dailyLog.workoutMinutes || 0} ${t('minUnit')}</div>
            <div class="stat-lbl">${t('activityToday')}</div>
            <div class="progress-track"><div class="progress-fill amber" style="width:${Math.min(100, Math.round(((state.dailyLog.workoutMinutes || 0) / 30) * 100))}%"></div></div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${care.pct}%</div>
            <div class="stat-lbl">${t('careRoutine')} (${care.done}/${care.total})</div>
            <div class="progress-track"><div class="progress-fill" style="width:${care.pct}%"></div></div>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
          <button class="btn btn-soft btn-sm" type="button" id="homeAddWaterBtn">${t('addWaterQuick')}</button>
          <button class="btn btn-outline btn-sm" type="button" data-nav="nutrition">${t('logMealQuick')}</button>
          <button class="btn btn-outline btn-sm" type="button" data-nav="fitness">${t('startWorkoutQuick')}</button>
        </div>
      </div>

      <h2 class="card-title" style="margin:6px 2px 12px;">${t('allSectionsTitle')}</h2>
      <div class="grid-4">
        <button class="feature-tile" type="button" data-nav="scanner"><div class="tile-ico amber">📷</div><h3>${t('navScanner')}</h3><p>${t('tileScannerDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="calculator"><div class="tile-ico">🧮</div><h3>${t('navCalculator')}</h3><p>${t('tileCalcDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="recipes"><div class="tile-ico emerald">🍲</div><h3>${t('navRecipes')}</h3><p>${t('tileRecipesDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="nutrition"><div class="tile-ico">🥗</div><h3>${t('navNutrition')}</h3><p>${t('tileNutritionDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="fitness"><div class="tile-ico amber">🏃‍♂️</div><h3>${t('navFitness')}</h3><p>${t('tileFitnessDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="skincare"><div class="tile-ico emerald">🌿</div><h3>${t('navSkincare')}</h3><p>${t('tileSkinDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="bodycare"><div class="tile-ico sky">🧴</div><h3>${t('navBodycare')}</h3><p>${t('tileBodyDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="hygiene"><div class="tile-ico">🚿</div><h3>${t('navHygiene')}</h3><p>${t('tileHygieneDesc')}</p></button>
        <button class="feature-tile" type="button" data-nav="dental"><div class="tile-ico sky">🦷</div><h3>${t('navDental')}</h3><p>${t('tileDentalDesc')}</p></button>
      </div>
    `;

    $('#homeAddWaterBtn').addEventListener('click', () => {
      state.dailyLog.waterCups = Math.min(20, (state.dailyLog.waterCups || 0) + 1);
      persist();
      playChime(820, 0.12);
      toast(isEn() ? `💧 Great! ${state.dailyLog.waterCups} cups of water today.` : `💧 أحسنت! شربت ${state.dailyLog.waterCups} أكواب ماء اليوم`);
      renderHome();
    });

    $('#homeListenBtn').addEventListener('click', () => {
      const summary = isEn()
        ? `Your daily balance summary in Tawazon Life. You consumed ${totals.cal} calories out of ${calTarget}. You drank ${water} out of ${waterTarget} cups of water. Your activity today is ${state.dailyLog.workoutMinutes || 0} minutes. Daily care completion is ${care.pct} percent.`
        : `ملخص توازنك اليوم في منصة توازن الحياة. تناولت ${totals.cal} سعرة حرارية من هدف ${calTarget} سعرة. شربت ${water} أكواب ماء من هدف ${waterTarget} أكواب. نشاطك الرياضي اليوم ${state.dailyLog.workoutMinutes || 0} دقيقة. ونسبة إنجاز روتين العناية اليومي ${care.pct} بالمئة.`;
      listenContent(t('todaySummary'), summary);
    });
  }

  // ==================== 2. RECIPES & COOKING ====================
  function renderRecipes() {
    const cats = ['الكل', 'فطور', 'غداء', 'عشاء', 'سناك', 'مشروبات', 'المفضلة'];
    const filtered = DATA.recipes.filter((r) => {
      const lr = locRecipe(r);
      const catOk = activeRecipeCat === 'الكل'
        || (activeRecipeCat === 'المفضلة' ? state.favorites.includes(r.id) : r.cat === activeRecipeCat);
      const q = recipeSearch.trim().toLowerCase();
      const searchOk = !q || lr.title.toLowerCase().includes(q) || r.title.toLowerCase().includes(q)
        || r.tags.some((tg) => tg.toLowerCase().includes(q) || locFridge(tg).toLowerCase().includes(q));
      return catOk && searchOk;
    });

    const selected = DATA.recipes.find((r) => r.id === activeRecipeId);

    $('#view-recipes').innerHTML = `
      <div class="card">
        <h2 class="card-title">🍲 ${t('navRecipes')}</h2>
        <p class="card-sub">${t('navRecipesSub')}</p>

        <div class="timer-box">
          <div style="font-weight:800;font-size:0.9rem;">⏱️ ${esc(cookTimer.label || t('cookTimer'))}</div>
          <div class="timer-clock" id="cookClock">${formatMMSS(cookTimer.sec)}</div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
            <button class="btn btn-soft btn-sm" type="button" data-cook-set="300">5 ${t('minUnit')}</button>
            <button class="btn btn-soft btn-sm" type="button" data-cook-set="600">10 ${t('minUnit')}</button>
            <button class="btn btn-soft btn-sm" type="button" data-cook-set="900">15 ${t('minUnit')}</button>
            <button class="btn btn-primary btn-sm" type="button" id="cookToggleBtn">${cookTimer.running ? t('pauseTimer') : t('startTimer')}</button>
            <button class="btn btn-outline btn-sm" type="button" id="cookResetBtn">${t('resetTimer')}</button>
          </div>
        </div>

        <div class="field" style="margin-bottom:10px;">
          <input class="input" id="recipeSearchInput" type="search" placeholder="${t('searchRecipePh')}" value="${esc(recipeSearch)}">
        </div>
        <div class="tabs-row">
          ${cats.map((c) => `<button class="tab-btn ${activeRecipeCat === c ? 'active' : ''}" type="button" data-rcat="${c}">${isEn() ? (I18N.enData.recipeCats[c] || c) : c}</button>`).join('')}
        </div>
      </div>

      ${selected ? renderRecipeDetail(locRecipe(selected)) : ''}

      <div class="grid-3">
        ${filtered.map((raw) => {
          const r = locRecipe(raw);
          const fav = state.favorites.includes(r.id);
          return `
            <article class="card" style="margin-bottom:0;display:flex;flex-direction:column;justify-content:space-between;">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span class="badge">${esc(r.catLabel || r.cat)} • ⏱️ ${r.time} ${t('minUnit')}</span>
                  <div style="display:flex;gap:4px;">
                    <button class="icon-btn" style="min-width:34px;height:34px;" type="button" data-speak-recipe="${r.id}" title="${t('listenRecipe')}">🔊</button>
                    <button class="icon-btn" style="min-width:34px;height:34px;" type="button" data-fav="${r.id}">${fav ? '❤️' : '🤍'}</button>
                  </div>
                </div>
                <h3 style="margin:0 0 8px;font-size:1.05rem;">${esc(r.title)}</h3>
                <div class="chip-list" style="margin-bottom:10px;">
                  <span class="badge amber">🔥 ${r.cal} ${t('kcalUnit')}</span>
                  <span class="badge green">${t('protein')} ${r.p}${t('gUnit')}</span>
                  <span class="badge sky">${t('carbs')} ${r.c}${t('gUnit')}</span>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" style="flex:1;" type="button" data-open-recipe="${r.id}">${t('openSteps')}</button>
                <button class="btn btn-soft btn-sm" type="button" data-log-recipe="${r.id}">${t('addToLog')}</button>
              </div>
            </article>
          `;
        }).join('') || `<div class="card"><p>${t('noRecipes')}</p></div>`}
      </div>
    `;

    $('#recipeSearchInput').addEventListener('input', (e) => { recipeSearch = e.target.value; renderRecipes(); });
    $$('[data-rcat]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => { activeRecipeCat = b.dataset.rcat; renderRecipes(); })
    );
    $$('[data-fav]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => {
        const id = b.dataset.fav;
        if (state.favorites.includes(id)) state.favorites = state.favorites.filter((x) => x !== id);
        else state.favorites.push(id);
        persist();
        renderRecipes();
      })
    );
    $$('[data-speak-recipe]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => {
        const raw = DATA.recipes.find((x) => x.id === b.dataset.speakRecipe);
        if (!raw) return;
        const r = locRecipe(raw);
        const txt = isEn()
          ? `${r.title}. ${r.cal} calories, ${r.p} grams protein. Ingredients: ${r.ingredients.join(', ')}. Preparation steps: ${r.steps.join(' ')}`
          : `${r.title}. ${r.cal} سعرة حرارية و ${r.p} جرام بروتين. المقادير: ${r.ingredients.join('، ')}. خطوات التحضير: ${r.steps.join('. ')}`;
        listenContent(r.title, txt);
      })
    );
    $$('[data-open-recipe]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => {
        activeRecipeId = b.dataset.openRecipe;
        renderRecipes();
        window.scrollTo({ top: 140, behavior: 'smooth' });
      })
    );
    $$('[data-log-recipe]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => {
        const raw = DATA.recipes.find((x) => x.id === b.dataset.logRecipe);
        if (raw) {
          const r = locRecipe(raw);
          addMealToLog({ name: r.title, cal: r.cal, p: r.p, c: r.c, f: r.f });
        }
      })
    );
    $$('[data-cook-set]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => { cookTimer.sec = Number(b.dataset.cookSet); cookTimer.label = t('cookTimer'); updateCookClock(); })
    );
    $('#cookToggleBtn').addEventListener('click', toggleCookTimer);
    $('#cookResetBtn').addEventListener('click', () => {
      clearInterval(cookTimer.interval); cookTimer.running = false; cookTimer.sec = 0; renderRecipes();
    });

    if (selected) {
      const lr = locRecipe(selected);
      const closeBtn = $('#closeRecipeDetailBtn');
      if (closeBtn) closeBtn.addEventListener('click', () => { activeRecipeId = null; renderRecipes(); });
      const timerBtn = $('#startRecipeTimerBtn');
      if (timerBtn) timerBtn.addEventListener('click', () => {
        cookTimer.sec = lr.time * 60;
        cookTimer.label = `${t('cookTimer')}: ${lr.title}`;
        if (!cookTimer.running) toggleCookTimer();
        else renderRecipes();
      });
    }
  }

  function renderRecipeDetail(r) {
    return `
      <div class="card" style="border:2px solid var(--primary);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
          <h3 style="margin:0;color:var(--primary);font-size:1.2rem;">📖 ${esc(r.title)}</h3>
          <button class="icon-btn" id="closeRecipeDetailBtn" type="button">✕</button>
        </div>
        <div class="chip-list" style="margin-bottom:12px;">
          <span class="badge">⏱️ ${r.time} ${t('minUnit')}</span>
          <span class="badge amber">🔥 ${r.cal} ${t('kcalUnit')}</span>
          <span class="badge green">${t('protein')} ${r.p}${t('gUnit')}</span>
          <span class="badge sky">${t('carbs')} ${r.c}${t('gUnit')}</span>
          <span class="badge">${t('fat')} ${r.f}${t('gUnit')} • ${t('fiber')} ${r.fib}${t('gUnit')}</span>
        </div>
        <div class="grid-2">
          <div>
            <h4 style="margin:0 0 8px;">${t('ingredients')} (${r.servings} ${t('servings')})</h4>
            <ul style="margin:0;padding-inline-start:20px;">${r.ingredients.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          </div>
          <div>
            <h4 style="margin:0 0 8px;">${t('steps')}</h4>
            <ol style="margin:0;padding-inline-start:20px;">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">
          <button class="btn btn-primary btn-sm" id="startRecipeTimerBtn" type="button">⏱️ ${t('cookTimer')} (${r.time} ${t('minUnit')})</button>
          <button class="btn btn-soft btn-sm" type="button" data-speak-recipe="${r.id}">${t('listenRecipe')}</button>
          <button class="btn btn-accent btn-sm" type="button" data-log-recipe="${r.id}">${t('addToLog')}</button>
        </div>
      </div>
    `;
  }

  function updateCookClock() { const el = $('#cookClock'); if (el) el.textContent = formatMMSS(cookTimer.sec); }
  function toggleCookTimer() {
    if (cookTimer.running) { clearInterval(cookTimer.interval); cookTimer.running = false; }
    else {
      if (cookTimer.sec <= 0) cookTimer.sec = 300;
      cookTimer.running = true;
      cookTimer.interval = setInterval(() => {
        cookTimer.sec--;
        updateCookClock();
        if (cookTimer.sec <= 0) {
          clearInterval(cookTimer.interval); cookTimer.running = false; playChime(880, 0.35);
          toast(isEn() ? '🔔 Cooking timer finished! Enjoy your meal.' : '🔔 انتهى مؤقت الطبخ! وجبتك جاهزة بالهناء والشفاء');
          if (currentView === 'recipes') renderRecipes();
        }
      }, 1000);
    }
    if (currentView === 'recipes') renderRecipes();
  }

  // ==================== 3. HEALTHY EATING, WATER & WEEKLY PLAN ====================
  function renderNutrition() {
    const totals = getTodayTotals();
    const target = state.settings.dailyCalorieTarget || 2000;
    const water = state.dailyLog.waterCups || 0;
    const waterTarget = state.settings.dailyWaterTarget || 8;
    const planKey = state.mealPlanGoal || 'balanced';
    const plan = locMealPlan(planKey);

    $('#view-nutrition').innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h2 class="card-title">${t('waterTitle')}</h2>
          <p class="card-sub">${isEn()
            ? `Daily target: <strong>${waterTarget} cups</strong> (${(waterTarget * 0.25).toFixed(1)} L) — completed <strong>${water}</strong> cups.`
            : `الهدف اليومي: <strong>${waterTarget} أكواب</strong> (${(waterTarget * 0.25).toFixed(1)} لتر) — شربت حتى الآن <strong>${water}</strong> أكواب.`}</p>
          <div class="progress-track"><div class="progress-fill sky" style="width:${Math.min(100, Math.round((water / waterTarget) * 100))}%"></div></div>
          <div class="water-cups">
            ${Array.from({ length: Math.max(8, waterTarget) }, (_, idx) => {
              const n = idx + 1;
              return `<button class="cup-btn ${n <= water ? 'filled' : ''}" type="button" data-cup="${n}">💧 ${n}</button>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <h2 class="card-title">${t('foodLogTitle')}</h2>
          <div class="grid-4" style="margin-bottom:10px;">
            <div class="stat-box"><div class="stat-val">${totals.cal}</div><div class="stat-lbl">${t('kcalUnit')} / ${target}</div></div>
            <div class="stat-box"><div class="stat-val">${totals.p}${t('gUnit')}</div><div class="stat-lbl">${t('protein')}</div></div>
            <div class="stat-box"><div class="stat-val">${totals.c}${t('gUnit')}</div><div class="stat-lbl">${t('carbs')}</div></div>
            <div class="stat-box"><div class="stat-val">${totals.f}${t('gUnit')}</div><div class="stat-lbl">${t('fat')}</div></div>
          </div>
          <div class="form-grid cols-2" style="margin-bottom:10px;">
            <input class="input" id="quickMealName" placeholder="${isEn() ? 'Meal name' : 'اسم الوجبة'}">
            <input class="input" id="quickMealCal" type="number" min="1" placeholder="${isEn() ? 'Calories (e.g. 320)' : 'السعرات (مثلاً 320)'}">
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <button class="btn btn-primary btn-sm" id="addCustomMealBtn" type="button">${t('addToLog')}</button>
            <button class="btn btn-soft btn-sm" type="button" data-nav="scanner">📷 ${t('scanFood')}</button>
          </div>
          <div>
            ${state.dailyLog.meals.length ? state.dailyLog.meals.map((m) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 11px;border:1px solid var(--border);border-radius:12px;margin-bottom:7px;background:var(--surface-2);">
                <div>
                  <strong>${esc(m.name)}</strong>
                  <div style="font-size:0.78rem;color:var(--text-muted);">🔥 ${m.cal} ${t('kcalUnit')} • ${t('protein')} ${m.p}${t('gUnit')} • ${t('carbs')} ${m.c}${t('gUnit')}</div>
                </div>
                <button class="btn btn-danger btn-sm" type="button" data-del-meal="${m.id}">${t('deleteBtn')}</button>
              </div>
            `).join('') : `<p style="color:var(--text-muted);font-size:0.9rem;">${isEn() ? 'No meals logged yet today.' : 'لم تسجّل وجبات اليوم بعد — أضف وجبتك الأولى أو اختر من الوصفات.'}</p>`}
          </div>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <h2 class="card-title" style="margin:0;">${t('weeklyPlanTitle')}</h2>
          <button class="btn btn-soft btn-sm" id="listenPlanBtn" type="button">${t('listenBtn')}</button>
        </div>
        <div class="tabs-row">
          <button class="tab-btn ${planKey === 'balanced' ? 'active' : ''}" type="button" data-plan="balanced">${t('planBalanced')}</button>
          <button class="tab-btn ${planKey === 'weightloss' ? 'active' : ''}" type="button" data-plan="weightloss">${t('planWeightloss')}</button>
          <button class="tab-btn ${planKey === 'muscle' ? 'active' : ''}" type="button" data-plan="muscle">${t('planMuscle')}</button>
        </div>
        <p class="card-sub" style="margin-top:0;">${esc(plan.name)}</p>
        <div class="grid-2">
          ${plan.days.map((d, idx) => `
            <div style="border:1px solid var(--border);border-radius:14px;padding:13px;background:var(--surface-2);">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:var(--primary);font-size:1.02rem;">📆 ${esc(d.day)}</strong>
                <button class="btn btn-soft btn-sm" type="button" data-speak-day="${idx}">🔊</button>
              </div>
              <div style="font-size:0.86rem;margin-top:6px;">
                <div><strong>${t('breakfast')}:</strong> ${esc(d.b)}</div>
                <div><strong>${t('lunch')}:</strong> ${esc(d.l)}</div>
                <div><strong>${t('snack')}:</strong> ${esc(d.s)}</div>
                <div><strong>${t('dinner')}:</strong> ${esc(d.d)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    $$('[data-cup]', $('#view-nutrition')).forEach((b) =>
      b.addEventListener('click', () => {
        const n = Number(b.dataset.cup);
        state.dailyLog.waterCups = state.dailyLog.waterCups === n ? n - 1 : n;
        persist(); playChime(780, 0.1); renderNutrition();
      })
    );
    $('#addCustomMealBtn').addEventListener('click', () => {
      const name = $('#quickMealName').value.trim();
      const cal = Number($('#quickMealCal').value);
      if (!name || !cal) return toast(isEn() ? 'Enter meal name and calories first.' : 'أدخل اسم الوجبة والسعرات أولاً');
      addMealToLog({ name, cal, p: Math.round((cal * 0.22) / 4), c: Math.round((cal * 0.48) / 4), f: Math.round((cal * 0.3) / 9) });
      renderNutrition();
    });
    $$('[data-del-meal]', $('#view-nutrition')).forEach((b) =>
      b.addEventListener('click', () => {
        state.dailyLog.meals = state.dailyLog.meals.filter((m) => m.id !== b.dataset.delMeal);
        persist(); renderNutrition();
      })
    );
    $$('[data-plan]', $('#view-nutrition')).forEach((b) =>
      b.addEventListener('click', () => { state.mealPlanGoal = b.dataset.plan; persist(); renderNutrition(); })
    );
    $('#listenPlanBtn').addEventListener('click', () => {
      const txt = `${plan.name}. ` + plan.days.map((d) =>
        `${d.day}: ${t('breakfast')} ${d.b}, ${t('lunch')} ${d.l}, ${t('snack')} ${d.s}, ${t('dinner')} ${d.d}.`
      ).join(' ');
      listenContent(plan.name, txt);
    });
    $$('[data-speak-day]', $('#view-nutrition')).forEach((b) =>
      b.addEventListener('click', () => {
        const d = plan.days[Number(b.dataset.speakDay)];
        if (!d) return;
        const txt = `${d.day}. ${t('breakfast')}: ${d.b}. ${t('lunch')}: ${d.l}. ${t('snack')}: ${d.s}. ${t('dinner')}: ${d.d}.`;
        listenContent(d.day, txt);
      })
    );
  }

  // ==================== 4. ADVANCED 4-MODE CALCULATOR ====================
  function renderCalculator() {
    const p = state.profile;
    $('#view-calculator').innerHTML = `
      <div class="card">
        <h2 class="card-title">${t('calcTitle')}</h2>
        <div class="tabs-row">
          <button class="tab-btn ${activeCalcTab === 'macros' ? 'active' : ''}" type="button" data-ctab="macros">${t('calcTabMacros')}</button>
          <button class="tab-btn ${activeCalcTab === 'bmi' ? 'active' : ''}" type="button" data-ctab="bmi">${t('calcTabBmi')}</button>
          <button class="tab-btn ${activeCalcTab === 'kitchen' ? 'active' : ''}" type="button" data-ctab="kitchen">${t('calcTabKitchen')}</button>
          <button class="tab-btn ${activeCalcTab === 'quick' ? 'active' : ''}" type="button" data-ctab="quick">${t('calcTabQuick')}</button>
        </div>
        <div id="calcBody"></div>
      </div>
    `;

    $$('[data-ctab]', $('#view-calculator')).forEach((b) =>
      b.addEventListener('click', () => { activeCalcTab = b.dataset.ctab; renderCalculator(); })
    );

    const body = $('#calcBody');
    if (activeCalcTab === 'macros' || activeCalcTab === 'bmi') {
      const bmr = p.gender === 'male'
        ? (10 * p.weight) + (6.25 * p.height) - (5 * p.age) + 5
        : (10 * p.weight) + (6.25 * p.height) - (5 * p.age) - 161;
      const tdee = Math.round(bmr * Number(p.activity));
      const goalDelta = p.goal === 'lose' ? -450 : p.goal === 'gain' ? 350 : 0;
      const targetCal = Math.max(1200, tdee + goalDelta);
      const protein = Math.round((targetCal * 0.28) / 4);
      const carbs = Math.round((targetCal * 0.44) / 4);
      const fat = Math.round((targetCal * 0.28) / 9);
      const fiber = Math.round((targetCal / 1000) * 14);
      const hm = p.height / 100;
      const bmi = +(p.weight / (hm * hm)).toFixed(1);
      const bmiLabel = isEn()
        ? (bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy Weight' : bmi < 30 ? 'Overweight' : 'Obese — gradual plan advised')
        : (bmi < 18.5 ? 'نحافة' : bmi < 25 ? 'وزن مثالي وصحي' : bmi < 30 ? 'زيادة وزن بسيطة' : 'سمنة — يُنصح بخطة متدرجة');
      const waterLiters = +(p.weight * 0.033).toFixed(2);
      const waterCups = Math.max(6, Math.round(waterLiters / 0.25));
      const idealMin = Math.round(18.5 * hm * hm);
      const idealMax = Math.round(24.9 * hm * hm);

      body.innerHTML = `
        <div class="form-grid cols-2" style="margin-bottom:14px;">
          <div class="field"><label>${t('gender')}</label>
            <select class="select" id="cGender"><option value="male" ${p.gender === 'male' ? 'selected' : ''}>${t('male')}</option><option value="female" ${p.gender === 'female' ? 'selected' : ''}>${t('female')}</option></select>
          </div>
          <div class="field"><label>${t('age')}</label><input class="input" id="cAge" type="number" min="12" max="95" value="${p.age}"></div>
          <div class="field"><label>${t('weight')}</label><input class="input" id="cWeight" type="number" min="30" max="250" value="${p.weight}"></div>
          <div class="field"><label>${t('height')}</label><input class="input" id="cHeight" type="number" min="120" max="230" value="${p.height}"></div>
          <div class="field"><label>${t('activity')}</label>
            <select class="select" id="cActivity">
              <option value="1.2" ${p.activity == 1.2 ? 'selected' : ''}>${isEn() ? 'Sedentary (Desk job)' : 'خامل (عمل مكتبي)'}</option>
              <option value="1.375" ${p.activity == 1.375 ? 'selected' : ''}>${isEn() ? 'Light (1-3 days/week)' : 'نشاط خفيف (1–3 أيام/أسبوع)'}</option>
              <option value="1.55" ${p.activity == 1.55 ? 'selected' : ''}>${isEn() ? 'Moderate (3-5 days/week)' : 'نشاط متوسط (3–5 أيام/أسبوع)'}</option>
              <option value="1.725" ${p.activity == 1.725 ? 'selected' : ''}>${isEn() ? 'High (6-7 days/week)' : 'نشاط عالٍ (6–7 أيام/أسبوع)'}</option>
            </select>
          </div>
          <div class="field"><label>${t('goal')}</label>
            <select class="select" id="cGoal">
              <option value="lose" ${p.goal === 'lose' ? 'selected' : ''}>${isEn() ? 'Healthy Weight Loss' : 'إنقاص الوزن الصحي'}</option>
              <option value="maintain" ${p.goal === 'maintain' ? 'selected' : ''}>${isEn() ? 'Maintain Balance' : 'الحفاظ على التوازن'}</option>
              <option value="gain" ${p.goal === 'gain' ? 'selected' : ''}>${isEn() ? 'Build Muscle & Gain' : 'بناء العضل وزيادة الوزن'}</option>
            </select>
          </div>
        </div>

        ${activeCalcTab === 'macros' ? `
          <div class="grid-4" style="margin-bottom:12px;">
            <div class="stat-box"><div class="stat-val">${targetCal}</div><div class="stat-lbl">🔥 ${t('kcalUnit')}/${isEn() ? 'day' : 'يوم'}</div></div>
            <div class="stat-box"><div class="stat-val">${protein} ${t('gUnit')}</div><div class="stat-lbl">🥩 ${t('protein')} (28%)</div></div>
            <div class="stat-box"><div class="stat-val">${carbs} ${t('gUnit')}</div><div class="stat-lbl">🌾 ${t('carbs')} (44%)</div></div>
            <div class="stat-box"><div class="stat-val">${fat} ${t('gUnit')}</div><div class="stat-lbl">🥑 ${t('fat')} (28%)</div></div>
          </div>
          <div class="badge green" style="margin-bottom:12px;">🌿 ${isEn() ? `Recommended daily fiber: ${fiber}g` : `احتياج الألياف المقترح: ${fiber} جم يومياً`}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="applyTargetsBtn" type="button">${t('applyTargets')}</button>
            <button class="btn btn-soft" id="listenCalcBtn" type="button">${t('listenSummary')}</button>
          </div>
        ` : `
          <div class="grid-4" style="margin-bottom:12px;">
            <div class="stat-box"><div class="stat-val">${bmi}</div><div class="stat-lbl">⚖️ BMI (${bmiLabel})</div></div>
            <div class="stat-box"><div class="stat-val">${Math.round(bmr)}</div><div class="stat-lbl">🔥 BMR</div></div>
            <div class="stat-box"><div class="stat-val">${tdee}</div><div class="stat-lbl">⚡ TDEE</div></div>
            <div class="stat-box"><div class="stat-val">${waterLiters} ${isEn() ? 'L' : 'لتر'}</div><div class="stat-lbl">💧 ${waterCups} ${isEn() ? 'cups' : 'أكواب'}</div></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <span class="badge sky">🎯 ${isEn() ? `Healthy weight range: ${idealMin}–${idealMax} kg` : `نطاق الوزن الصحي لطولك: ${idealMin} – ${idealMax} كجم`}</span>
            <button class="btn btn-soft btn-sm" id="listenCalcBtn" type="button">${t('listenSummary')}</button>
          </div>
        `}
      `;

      ['#cGender', '#cAge', '#cWeight', '#cHeight', '#cActivity', '#cGoal'].forEach((sel) => {
        $(sel).addEventListener('change', () => {
          state.profile.gender = $('#cGender').value;
          state.profile.age = Number($('#cAge').value) || 28;
          state.profile.weight = Number($('#cWeight').value) || 75;
          state.profile.height = Number($('#cHeight').value) || 175;
          state.profile.activity = Number($('#cActivity').value) || 1.55;
          state.profile.goal = $('#cGoal').value;
          persist();
          renderCalculator();
        });
      });

      const applyBtn = $('#applyTargetsBtn');
      if (applyBtn) {
        applyBtn.addEventListener('click', () => {
          state.settings.dailyCalorieTarget = targetCal;
          state.settings.dailyProteinTarget = protein;
          state.settings.dailyCarbsTarget = carbs;
          state.settings.dailyFatTarget = fat;
          state.settings.dailyWaterTarget = waterCups;
          persist(); playChime(760, 0.16);
          toast(isEn() ? '✅ Daily calorie, macro & water targets updated!' : '✅ تم تحديث أهدافك اليومية للسعرات والماكروز والماء بنجاح!');
        });
      }
      const listenCalc = $('#listenCalcBtn');
      if (listenCalc) {
        listenCalc.addEventListener('click', () => {
          const txt = isEn()
            ? `Your daily health results: Target calories ${targetCal} per day, protein ${protein} grams, carbs ${carbs} grams, healthy fats ${fat} grams, fiber ${fiber} grams. Your body mass index is ${bmi}, which is ${bmiLabel}. Daily water need is ${waterLiters} liters, about ${waterCups} cups.`
            : `نتائج حاسبتك الصحية: احتياجك اليومي ${targetCal} سعرة حرارية، منها ${protein} جرام بروتين، ${carbs} جرام كربوهيدرات، ${fat} جرام دهون صحية، و ${fiber} جرام ألياف. مؤشر كتلة الجسم هو ${bmi} وهو ${bmiLabel}. واحتياجك اليومي من الماء ${waterLiters} لتر أي نحو ${waterCups} أكواب.`;
          listenContent(t('calcTitle'), txt);
        });
      }
    } else if (activeCalcTab === 'kitchen') {
      body.innerHTML = `
        <div class="grid-2">
          <div style="border:1px solid var(--border);border-radius:14px;padding:14px;background:var(--surface-2);">
            <h3 style="margin:0 0 10px;">🥄 ${isEn() ? 'Kitchen Units & Oven Temp Converter' : 'محوّل وحدات المطبخ والحرارة'}</h3>
            <div class="form-grid">
              <div class="field"><label>${isEn() ? 'Value' : 'القيمة'}</label><input class="input" id="kVal" type="number" value="1"></div>
              <div class="field"><label>${isEn() ? 'Conversion' : 'التحويل'}</label>
                <select class="select" id="kConv">
                  <option value="cup_ml">${isEn() ? 'Cup → ml (240 ml)' : 'كوب قياسي ⇦ ملليلتر (240 مل)'}</option>
                  <option value="tbsp_ml">${isEn() ? 'Tablespoon → ml (15 ml)' : 'ملعقة كبيرة ⇦ ملليلتر (15 مل)'}</option>
                  <option value="tsp_ml">${isEn() ? 'Teaspoon → ml (5 ml)' : 'ملعقة صغيرة ⇦ ملليلتر (5 مل)'}</option>
                  <option value="oz_g">${isEn() ? 'Ounce (oz) → grams (28.35 g)' : 'أونصة (oz) ⇦ جرام (28.35 جم)'}</option>
                  <option value="lb_kg">${isEn() ? 'Pound (lb) → kg (0.453 kg)' : 'رطل (lb) ⇦ كيلوجرام (0.453 كجم)'}</option>
                  <option value="c_f">${isEn() ? 'Celsius °C → Fahrenheit °F' : 'درجة مئوية °C ⇦ فهرنهايت °F'}</option>
                  <option value="f_c">${isEn() ? 'Fahrenheit °F → Celsius °C' : 'فهرنهايت °F ⇦ درجة مئوية °C'}</option>
                </select>
              </div>
              <div class="stat-box"><div class="stat-val" id="kOut">240 ${isEn() ? 'ml' : 'مل'}</div><div class="stat-lbl">${isEn() ? 'Instant Result' : 'النتيجة الفورية'}</div></div>
            </div>
          </div>

          <div style="border:1px solid var(--border);border-radius:14px;padding:14px;background:var(--surface-2);">
            <h3 style="margin:0 0 10px;">👨‍👩‍👧‍👦 ${isEn() ? 'Recipe Servings Scaler' : 'تعديل مقادير الوصفة حسب عدد الأفراد'}</h3>
            <div class="form-grid cols-2">
              <div class="field"><label>${isEn() ? 'Original Servings' : 'الأفراد الأصلي'}</label><input class="input" id="sOrig" type="number" min="1" value="2"></div>
              <div class="field"><label>${isEn() ? 'Target Servings' : 'الأفراد المطلوب'}</label><input class="input" id="sNew" type="number" min="1" value="5"></div>
              <div class="field"><label>${isEn() ? 'Ingredient Qty' : 'كمية المكون الأصلية'}</label><input class="input" id="sQty" type="number" min="0.1" step="0.5" value="100"></div>
              <div class="field"><label>${isEn() ? 'Unit' : 'الوحدة'}</label><input class="input" id="sUnit" value="${isEn() ? 'grams' : 'جرام'}"></div>
            </div>
            <div class="stat-box" style="margin-top:10px;"><div class="stat-val" id="sOut">250 ${isEn() ? 'grams' : 'جرام'}</div><div class="stat-lbl">${isEn() ? 'Scaled Quantity' : 'الكمية المعدّلة بدقة'}</div></div>
          </div>
        </div>
      `;

      const calcKitchen = () => {
        const v = Number($('#kVal').value) || 0;
        const type = $('#kConv').value;
        const ml = isEn() ? 'ml' : 'مل', g = isEn() ? 'g' : 'جم', kg = isEn() ? 'kg' : 'كجم';
        let res = '';
        if (type === 'cup_ml') res = `${+(v * 240).toFixed(1)} ${ml}`;
        else if (type === 'tbsp_ml') res = `${+(v * 15).toFixed(1)} ${ml}`;
        else if (type === 'tsp_ml') res = `${+(v * 5).toFixed(1)} ${ml}`;
        else if (type === 'oz_g') res = `${+(v * 28.35).toFixed(1)} ${g}`;
        else if (type === 'lb_kg') res = `${+(v * 0.4536).toFixed(2)} ${kg}`;
        else if (type === 'c_f') res = `${+((v * 9) / 5 + 32).toFixed(1)} °F`;
        else if (type === 'f_c') res = `${+(((v - 32) * 5) / 9).toFixed(1)} °C`;
        $('#kOut').textContent = res;
      };
      const calcScale = () => {
        const o = Math.max(1, Number($('#sOrig').value) || 1);
        const n = Math.max(1, Number($('#sNew').value) || 1);
        const q = Number($('#sQty').value) || 0;
        $('#sOut').textContent = `${+((q * n) / o).toFixed(2)} ${$('#sUnit').value || ''}`;
      };
      $('#kVal').addEventListener('input', calcKitchen);
      $('#kConv').addEventListener('change', calcKitchen);
      ['#sOrig', '#sNew', '#sQty', '#sUnit'].forEach((s) => $(s).addEventListener('input', calcScale));
    } else {
      body.innerHTML = `
        <div style="max-width:360px;margin:0 auto;">
          <div class="calc-display" id="qDisplay">${esc(quickExpr || '0')}</div>
          <div class="calc-pad">
            ${['C', '⌫', '%', '/', '7', '8', '9', '*', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '00', '='].map((k) => {
              const cls = k === '=' ? 'eq' : ['C', '⌫', '%', '/', '*', '-', '+'].includes(k) ? 'op' : '';
              return `<button class="calc-key ${cls}" type="button" data-qkey="${k}">${k}</button>`;
            }).join('')}
          </div>
        </div>
      `;
      $$('[data-qkey]', body).forEach((b) =>
        b.addEventListener('click', () => {
          const k = b.dataset.qkey;
          if (k === 'C') quickExpr = '';
          else if (k === '⌫') quickExpr = quickExpr.slice(0, -1);
          else if (k === '=') {
            try {
              const safe = quickExpr.replace(/[^0-9+\-*/.%() ]/g, '');
              const val = Function(`"use strict"; return (${safe || 0})`)();
              quickExpr = Number.isFinite(val) ? String(+val.toFixed(4)) : 'Error';
            } catch (_) { quickExpr = 'Error'; }
          } else {
            if (quickExpr === 'Error') quickExpr = '';
            quickExpr += k;
          }
          $('#qDisplay').textContent = quickExpr || '0';
        })
      );
    }
  }

  // ==================== 5. CAMERA & COMPREHENSIVE SCANNER ====================
  function renderScanner() {
    $('#view-scanner').innerHTML = `
      <div class="card">
        <h2 class="card-title">${t('scannerTitle')}</h2>
        <p class="card-sub">${t('scannerSub')}</p>

        <div class="tabs-row">
          <button class="tab-btn ${activeScanTab === 'fridge' ? 'active' : ''}" type="button" data-stab="fridge">${t('scanFridge')}</button>
          <button class="tab-btn ${activeScanTab === 'food' ? 'active' : ''}" type="button" data-stab="food">${t('scanFood')}</button>
          <button class="tab-btn ${activeScanTab === 'notes' ? 'active' : ''}" type="button" data-stab="notes">${t('scanNotes')}</button>
        </div>

        <div class="camera-stage ${scanEnhanced ? 'scan-enhanced' : ''}" id="cameraStage">
          ${capturedImageUrl ? `<img src="${capturedImageUrl}" alt="Captured scan">` : `
            <div class="camera-placeholder">
              <div style="font-size:2.4rem;">📷</div>
              <strong>${isEn() ? 'Tap "Start Camera" or "Upload Image"' : 'اضغط «تشغيل الكاميرا» أو «رفع صورة من الجهاز»'}</strong>
              <div style="font-size:0.84rem;margin-top:4px;">${isEn() ? 'Works on mobile, tablet & desktop — with instant manual editing.' : 'يعمل على الموبايل والتابلت والكمبيوتر — ويدعم الإدخال اليدوي الفوري.'}</div>
            </div>
          `}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <button class="btn btn-primary btn-sm" id="startCamBtn" type="button">${t('startCam')}</button>
          <button class="btn btn-accent btn-sm" id="snapCamBtn" type="button" style="display:none;">${t('snapCam')}</button>
          <label class="btn btn-soft btn-sm" style="cursor:pointer;">
            ${t('uploadImg')}
            <input type="file" id="uploadScanImg" accept="image/*" hidden>
          </label>
          <button class="btn btn-outline btn-sm" id="toggleEnhanceBtn" type="button">${scanEnhanced ? t('enhanceOn') : t('enhanceOff')}</button>
          ${capturedImageUrl ? `<button class="btn btn-danger btn-sm" id="clearScanImgBtn" type="button">${t('clearImg')}</button>` : ''}
        </div>

        <div id="scannerModeBody"></div>
      </div>
    `;

    $$('[data-stab]', $('#view-scanner')).forEach((b) =>
      b.addEventListener('click', () => { activeScanTab = b.dataset.stab; renderScanner(); })
    );
    $('#startCamBtn').addEventListener('click', startLiveCamera);
    $('#snapCamBtn').addEventListener('click', captureFromCamera);
    $('#uploadScanImg').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      stopCamera();
      const reader = new FileReader();
      reader.onload = () => {
        capturedImageUrl = reader.result;
        toast(isEn() ? '✅ Image loaded — analyze or edit details below.' : '✅ تم تحميل الصورة — يمكنك تحليلها أو تعديل البيانات أدناه');
        renderScanner();
      };
      reader.readAsDataURL(file);
    });
    $('#toggleEnhanceBtn').addEventListener('click', () => { scanEnhanced = !scanEnhanced; renderScanner(); });
    const clearBtn = $('#clearScanImgBtn');
    if (clearBtn) clearBtn.addEventListener('click', () => { capturedImageUrl = ''; renderScanner(); });

    if (activeScanTab === 'fridge') renderFridgeScanner();
    else if (activeScanTab === 'food') renderFoodScanner();
    else renderNotesScanner();
  }

  async function startLiveCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast(isEn() ? 'Live camera unavailable here — use Upload Image.' : 'الكاميرا المباشرة غير متاحة هنا — استخدم زر «رفع صورة من الجهاز»');
      return;
    }
    try {
      stopCamera();
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      $('#cameraStage').innerHTML = '<video id="liveVideo" autoplay playsinline muted></video>';
      $('#liveVideo').srcObject = cameraStream;
      $('#snapCamBtn').style.display = 'inline-flex';
      toast(isEn() ? '📸 Camera live — tap Capture Photo.' : '📸 الكاميرا تعمل الآن — وجّهها ثم اضغط «التقاط صورة»');
    } catch (_) {
      toast(isEn() ? 'Camera permission denied — use Upload Image.' : 'تعذّر الوصول للكاميرا — تأكد من الإذن أو استخدم «رفع صورة من الجهاز»');
    }
  }

  function captureFromCamera() {
    const video = $('#liveVideo');
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    capturedImageUrl = canvas.toDataURL('image/jpeg', 0.86);
    stopCamera(); playChime(880, 0.12);
    toast(isEn() ? '⚡ Photo captured!' : '⚡ تم التقاط الصورة بنجاح!');
    renderScanner();
  }

  function renderFridgeScanner() {
    const selected = state.fridgeItems || [];
    const ranked = DATA.recipes
      .map((r) => {
        const matched = r.tags.filter((tg) => selected.includes(tg));
        return { recipe: locRecipe(r), matched, pct: Math.round((matched.length / r.tags.length) * 100) };
      })
      .filter((x) => x.matched.length > 0)
      .sort((a, b) => b.pct - a.pct);

    $('#scannerModeBody').innerHTML = `
      <h3 style="margin:0 0 8px;">🧊 ${isEn() ? 'Select or add available fridge ingredients' : 'حدّد أو أضف مكونات الثلاجة المتاحة لديك'}</h3>
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <input class="input" id="customFridgeInput" placeholder="${isEn() ? 'Add custom ingredient...' : 'أضف مكوناً يدوياً (مثل: كوسة، جزر)...'}">
        <button class="btn btn-primary btn-sm" id="addFridgeBtn" type="button">+ ${isEn() ? 'Add' : 'إضافة'}</button>
      </div>
      <div class="chip-list" style="margin-bottom:14px;">
        ${Array.from(new Set([...DATA.fridgeIngredients, ...selected])).map((ing) => `
          <button class="chip ${selected.includes(ing) ? 'selected' : ''}" type="button" data-fing="${esc(ing)}">${esc(locFridge(ing))}</button>
        `).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="margin:0;">✨ ${isEn() ? `Instant Recipe Matches (${ranked.length})` : `وصفات مقترحة فوراً من ثلاجتك (${ranked.length})`}</h3>
        ${ranked.length ? `<button class="btn btn-soft btn-sm" id="listenFridgeBtn" type="button">${t('listenBtn')}</button>` : ''}
      </div>
      <div class="grid-2">
        ${ranked.slice(0, 6).map(({ recipe, matched, pct }) => `
          <div style="border:1px solid var(--border);border-radius:14px;padding:13px;background:var(--surface-2);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong>${esc(recipe.title)}</strong>
              <span class="badge green">${isEn() ? `${pct}% match` : `تطابق ${pct}%`}</span>
            </div>
            <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:8px;">${matched.map(locFridge).join(isEn() ? ', ' : '، ')} • 🔥 ${recipe.cal} ${t('kcalUnit')}</div>
            <button class="btn btn-soft btn-sm" type="button" data-jump-recipe="${recipe.id}">${t('openSteps')}</button>
          </div>
        `).join('') || `<p style="color:var(--text-muted);">${isEn() ? 'Pick at least one ingredient to get recipe ideas.' : 'اختر مكوناً واحداً على الأقل لاقتراح وصفات مناسبة.'}</p>`}
      </div>
    `;

    $$('[data-fing]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        const ing = b.dataset.fing;
        if (state.fridgeItems.includes(ing)) state.fridgeItems = state.fridgeItems.filter((x) => x !== ing);
        else state.fridgeItems.push(ing);
        persist(); renderFridgeScanner();
      })
    );
    $('#addFridgeBtn').addEventListener('click', () => {
      const val = $('#customFridgeInput').value.trim();
      if (!val) return;
      if (!state.fridgeItems.includes(val)) state.fridgeItems.push(val);
      persist(); renderFridgeScanner();
    });
    $$('[data-jump-recipe]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => { activeRecipeId = b.dataset.jumpRecipe; navigate('recipes'); })
    );
    const lBtn = $('#listenFridgeBtn');
    if (lBtn) lBtn.addEventListener('click', () => {
      const txt = ranked.slice(0, 4).map((x) => `${x.recipe.title} (${x.pct}% , ${x.recipe.cal} ${t('kcalUnit')})`).join('. ');
      listenContent(t('scanFridge'), txt);
    });
  }

  function renderFoodScanner() {
    $('#scannerModeBody').innerHTML = `
      <h3 style="margin:0 0 10px;">🍽️ ${isEn() ? 'Estimate Meal Calories & Macros' : 'تقدير سعرات وماكروز الوجبة'}</h3>
      <div class="form-grid cols-2" style="margin-bottom:12px;">
        <div class="field">
          <label>${isEn() ? 'Select Food Item' : 'اختر الصنف الغذائي'}</label>
          <select class="select" id="scanFoodSelect">
            ${DATA.foodsDB.map((f, i) => `<option value="${i}">${esc(locFoodName(i))} (${f.cal} ${t('kcalUnit')}/100${t('gUnit')})</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>${isEn() ? 'Portion:' : 'الكمية المقدّرة:'} <strong id="scanGramsLbl">150 ${t('gUnit')}</strong></label>
          <input type="range" id="scanGrams" min="30" max="500" step="10" value="150" style="width:100%;accent-color:var(--primary);margin-top:10px;">
        </div>
      </div>
      <div class="grid-4" id="scanFoodMetrics" style="margin-bottom:12px;"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-primary" id="logScannedFoodBtn" type="button">✅ ${t('addToLog')}</button>
        <button class="btn btn-soft" id="listenFoodScanBtn" type="button">${t('listenBtn')}</button>
      </div>
    `;

    const updateMetrics = () => {
      const idx = Number($('#scanFoodSelect').value) || 0;
      const f = DATA.foodsDB[idx];
      const g = Number($('#scanGrams').value) || 150;
      const mult = g / 100;
      $('#scanGramsLbl').textContent = `${g} ${t('gUnit')}`;
      $('#scanFoodMetrics').innerHTML = `
        <div class="stat-box"><div class="stat-val">${Math.round(f.cal * mult)}</div><div class="stat-lbl">🔥 ${t('kcalUnit')}</div></div>
        <div class="stat-box"><div class="stat-val">${+(f.p * mult).toFixed(1)} ${t('gUnit')}</div><div class="stat-lbl">🥩 ${t('protein')}</div></div>
        <div class="stat-box"><div class="stat-val">${+(f.c * mult).toFixed(1)} ${t('gUnit')}</div><div class="stat-lbl">🌾 ${t('carbs')}</div></div>
        <div class="stat-box"><div class="stat-val">${+(f.f * mult).toFixed(1)} ${t('gUnit')}</div><div class="stat-lbl">🥑 ${t('fat')}</div></div>
      `;
    };
    updateMetrics();
    $('#scanFoodSelect').addEventListener('change', updateMetrics);
    $('#scanGrams').addEventListener('input', updateMetrics);
    $('#logScannedFoodBtn').addEventListener('click', () => {
      const idx = Number($('#scanFoodSelect').value) || 0;
      const f = DATA.foodsDB[idx];
      const g = Number($('#scanGrams').value) || 150;
      const mult = g / 100;
      addMealToLog({ name: `${locFoodName(idx)} (${g} ${t('gUnit')})`, cal: f.cal * mult, p: f.p * mult, c: f.c * mult, f: f.f * mult });
    });
    $('#listenFoodScanBtn').addEventListener('click', () => {
      const idx = Number($('#scanFoodSelect').value) || 0;
      const f = DATA.foodsDB[idx];
      const g = Number($('#scanGrams').value) || 150;
      const mult = g / 100;
      const name = locFoodName(idx);
      const txt = isEn()
        ? `${name}, ${g} grams: ${Math.round(f.cal * mult)} calories, ${+(f.p * mult).toFixed(1)} grams protein, ${+(f.c * mult).toFixed(1)} grams carbs, and ${+(f.f * mult).toFixed(1)} grams fat.`
        : `${name}، وزن ${g} جرام: يحتوي على ${Math.round(f.cal * mult)} سعرة حرارية، و ${+(f.p * mult).toFixed(1)} جرام بروتين، و ${+(f.c * mult).toFixed(1)} جرام كربوهيدرات، و ${+(f.f * mult).toFixed(1)} جرام دهون.`;
      listenContent(name, txt);
    });
  }

  function renderNotesScanner() {
    $('#scannerModeBody').innerHTML = `
      <h3 style="margin:0 0 10px;">📄 ${isEn() ? 'Save & Organize Scanned Products & Notes' : 'حفظ وتنظيم بيانات المنتجات والملصقات والملاحظات'}</h3>
      <div class="form-grid cols-2" style="margin-bottom:10px;">
        <div class="field"><label>${isEn() ? 'Product or Note Title' : 'اسم المنتج أو عنوان الملاحظة'}</label><input class="input" id="noteTitle" placeholder="${isEn() ? 'e.g. Greek Yogurt / Health Note' : 'مثلاً: زبادي يوناني / ملاحظة غذائية'}"></div>
        <div class="field"><label>${isEn() ? 'Category' : 'التصنيف'}</label>
          <select class="select" id="noteCat">
            <option>${isEn() ? 'Food Product' : 'منتج غذائي'}</option>
            <option>${isEn() ? 'Nutrition Label' : 'ملصق سعرات'}</option>
            <option>${isEn() ? 'Health Note' : 'ملاحظة صحية'}</option>
            <option>${isEn() ? 'Shopping List' : 'قائمة تسوق'}</option>
          </select>
        </div>
        <div class="field"><label>${isEn() ? 'Calories / 100g (Optional)' : 'السعرات / 100جم (اختياري)'}</label><input class="input" id="noteCal" type="number" placeholder="120"></div>
        <div class="field"><label>${isEn() ? 'Protein / Sugar (Optional)' : 'السكر أو البروتين (اختياري)'}</label><input class="input" id="noteMeta" placeholder="${isEn() ? 'Protein 10g • Sugar 3g' : 'بروتين 10جم • سكر 3جم'}"></div>
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label>${isEn() ? 'Extracted or Manual Details' : 'النص أو التفاصيل المستخرجة / اليدوية'}</label>
        <textarea class="textarea" id="noteText" placeholder="${isEn() ? 'Write or edit product label details or notes...' : 'اكتب أو عدّل بيانات العبوة أو الملاحظة لحفظها في أرشيفك المحلي...'}"></textarea>
      </div>
      <button class="btn btn-primary btn-sm" id="saveNoteBtn" type="button" style="margin-bottom:16px;">💾 ${isEn() ? 'Save to Local Archive' : 'حفظ في أرشيف المسح الضوئي'}</button>

      <h3 style="margin:0 0 10px;">🗂️ ${isEn() ? `Saved Archive (${state.scannedNotes.length})` : `الأرشيف المحفوظ (${state.scannedNotes.length})`}</h3>
      <div class="grid-2">
        ${state.scannedNotes.map((n) => `
          <div style="border:1px solid var(--border);border-radius:14px;padding:13px;background:var(--surface-2);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <strong>${esc(n.title)}</strong>
              <span class="badge">${esc(n.category)}</span>
            </div>
            ${n.calories ? `<div class="badge amber" style="margin-bottom:6px;">🔥 ${n.calories} ${t('kcalUnit')} ${n.meta ? '• ' + esc(n.meta) : ''}</div>` : ''}
            <p style="margin:4px 0 10px;font-size:0.86rem;color:var(--text-muted);">${esc(n.text)}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-soft btn-sm" type="button" data-speak-note="${n.id}">${t('listenBtn')}</button>
              <button class="btn btn-outline btn-sm" type="button" data-copy-note="${n.id}">${t('copyBtn')}</button>
              <button class="btn btn-danger btn-sm" type="button" data-del-note="${n.id}">${t('deleteBtn')}</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    $('#saveNoteBtn').addEventListener('click', () => {
      const title = $('#noteTitle').value.trim();
      if (!title) return toast(isEn() ? 'Enter a title first.' : 'أدخل عنوان المنتج أو الملاحظة');
      state.scannedNotes.unshift({
        id: 'n_' + Date.now(),
        title,
        category: $('#noteCat').value,
        calories: Number($('#noteCal').value) || 0,
        meta: $('#noteMeta').value.trim(),
        text: $('#noteText').value.trim() || (isEn() ? 'Saved via scanner.' : 'تم الحفظ عبر الماسح الضوئي.'),
        date: new Date().toISOString().slice(0, 10)
      });
      persist(); playChime(700, 0.12);
      toast(isEn() ? '✅ Saved to local archive!' : '✅ تم حفظ البيانات في الأرشيف المحلي بنجاح');
      renderNotesScanner();
    });
    $$('[data-speak-note]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        const n = state.scannedNotes.find((x) => x.id === b.dataset.speakNote);
        if (n) listenContent(n.title, `${n.title}. ${n.text}`);
      })
    );
    $$('[data-copy-note]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        const n = state.scannedNotes.find((x) => x.id === b.dataset.copyNote);
        if (n && navigator.clipboard) {
          navigator.clipboard.writeText(`${n.title}\n${n.text}`);
          toast(isEn() ? '📋 Copied!' : '📋 تم نسخ النص');
        }
      })
    );
    $$('[data-del-note]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        state.scannedNotes = state.scannedNotes.filter((x) => x.id !== b.dataset.delNote);
        persist(); renderNotesScanner();
      })
    );
  }

  // ==================== 6. FITNESS, HEALTH & SLEEP ====================
  function renderFitness() {
    const rawW = DATA.workouts.find((x) => x.id === workTimer.workoutId) || DATA.workouts[0];
    const w = locWorkout(rawW);
    const ex = w.exercises[workTimer.stepIdx] || w.exercises[0];

    $('#view-fitness').innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
          <h2 class="card-title" style="margin:0;">${t('fitnessTitle')}</h2>
          <button class="btn btn-soft btn-sm" id="listenWorkoutBtn" type="button">${t('listenWorkout')}</button>
        </div>
        <div class="tabs-row">
          ${DATA.workouts.map((item) => {
            const lw = locWorkout(item);
            return `<button class="tab-btn ${lw.id === w.id ? 'active' : ''}" type="button" data-wid="${lw.id}">${esc(lw.cat)}: ${esc(lw.title)}</button>`;
          }).join('')}
        </div>

        <div class="timer-box">
          <div class="badge green">${esc(w.level)} • ⏱️ ${w.minutes} ${t('minUnit')} • 🔥 ~${w.kcal} ${t('kcalUnit')}</div>
          <h3 style="margin:10px 0 4px;">${isEn() ? 'Current Exercise' : 'التمرين الحالي'} (${workTimer.stepIdx + 1}/${w.exercises.length}): ${esc(ex.name)}</h3>
          <div style="font-size:0.86rem;color:var(--text-muted);">${esc(ex.tip)}</div>
          <div class="timer-clock" id="workClock">${formatMMSS(workTimer.sec)}</div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
            <button class="btn btn-primary btn-sm" id="workToggleBtn" type="button">${workTimer.running ? t('pauseTimer') : (isEn() ? '▶️ Start Workout' : '▶️ ابدأ التمرين')}</button>
            <button class="btn btn-soft btn-sm" id="workNextBtn" type="button">⏭️ ${isEn() ? 'Next Exercise' : 'التمرين التالي'}</button>
            <button class="btn btn-outline btn-sm" id="workDoneBtn" type="button">✅ ${isEn() ? `Finish (+${w.minutes}m)` : `إنهاء وتسجيل (+${w.minutes} د)`}</button>
          </div>
        </div>

        <div class="grid-2">
          ${w.exercises.map((item, idx) => `
            <div style="padding:11px 13px;border-radius:12px;border:1px solid ${idx === workTimer.stepIdx ? 'var(--primary)' : 'var(--border)'};background:${idx === workTimer.stepIdx ? 'var(--primary-soft)' : 'var(--surface-2)'};">
              <strong>${idx + 1}. ${esc(item.name)} (${item.sec} ${isEn() ? 'sec' : 'ثانية'})</strong>
              <div style="font-size:0.82rem;color:var(--text-muted);">${esc(item.tip)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">${t('sleepTitle')}</h2>
        <div class="form-grid cols-2">
          <div class="field"><label>${isEn() ? 'Workout Minutes Today' : 'دقائق النشاط الرياضي اليوم'}</label><input class="input" id="logWorkMin" type="number" min="0" value="${state.dailyLog.workoutMinutes || 0}"></div>
          <div class="field"><label>${isEn() ? 'Daily Steps' : 'عدد الخطوات اليومية'}</label><input class="input" id="logSteps" type="number" min="0" step="500" value="${state.dailyLog.steps || 0}"></div>
          <div class="field"><label>${isEn() ? 'Sleep Hours Last Night' : 'ساعات النوم الليلة الماضية'}</label><input class="input" id="logSleepH" type="number" min="1" max="15" step="0.5" value="${state.dailyLog.sleepHours || 7.5}"></div>
          <div class="field"><label>${isEn() ? 'Sleep Quality' : 'جودة النوم والراحة'}</label>
            <select class="select" id="logSleepQ">
              ${(isEn() ? ['Excellent', 'Good', 'Interrupted', 'Needs Improvement'] : ['ممتاز ومريح', 'جيد', 'متقطع', 'يحتاج تحسين']).map((q) => `<option ${state.dailyLog.sleepQuality === q ? 'selected' : ''}>${q}</option>`).join('')}
            </select>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" id="saveActivityBtn" type="button" style="margin-top:12px;">${t('saveActivity')}</button>
      </div>
    `;

    $('#listenWorkoutBtn').addEventListener('click', () => {
      const txt = `${w.title}. ` + w.exercises.map((item, i) => `${i + 1}. ${item.name}, ${item.sec} ${isEn() ? 'seconds' : 'ثانية'}. ${item.tip}`).join(' ');
      listenContent(w.title, txt);
    });
    $$('[data-wid]', $('#view-fitness')).forEach((b) =>
      b.addEventListener('click', () => {
        clearInterval(workTimer.interval);
        const nw = DATA.workouts.find((x) => x.id === b.dataset.wid);
        workTimer = { workoutId: nw.id, stepIdx: 0, sec: nw.exercises[0].sec, running: false, interval: null };
        renderFitness();
      })
    );
    $('#workToggleBtn').addEventListener('click', () => {
      if (workTimer.running) { clearInterval(workTimer.interval); workTimer.running = false; }
      else {
        workTimer.running = true; playChime(620, 0.12);
        workTimer.interval = setInterval(() => {
          workTimer.sec--;
          const clk = $('#workClock'); if (clk) clk.textContent = formatMMSS(workTimer.sec);
          if (workTimer.sec <= 0) {
            playChime(880, 0.25);
            if (workTimer.stepIdx + 1 < w.exercises.length) {
              workTimer.stepIdx++; workTimer.sec = w.exercises[workTimer.stepIdx].sec;
              if (currentView === 'fitness') renderFitness();
            } else {
              clearInterval(workTimer.interval); workTimer.running = false;
              state.dailyLog.workoutMinutes = (state.dailyLog.workoutMinutes || 0) + w.minutes;
              persist();
              toast(isEn() ? `🏆 Great! Logged ${w.minutes} workout minutes.` : `🏆 رائع! أنهيت التمرين وتم تسجيل ${w.minutes} دقيقة نشاط`);
              if (currentView === 'fitness') renderFitness();
            }
          }
        }, 1000);
      }
      renderFitness();
    });
    $('#workNextBtn').addEventListener('click', () => {
      clearInterval(workTimer.interval); workTimer.running = false;
      workTimer.stepIdx = (workTimer.stepIdx + 1) % w.exercises.length;
      workTimer.sec = w.exercises[workTimer.stepIdx].sec;
      renderFitness();
    });
    $('#workDoneBtn').addEventListener('click', () => {
      clearInterval(workTimer.interval); workTimer.running = false;
      state.dailyLog.workoutMinutes = (state.dailyLog.workoutMinutes || 0) + w.minutes;
      persist(); playChime(880, 0.2);
      toast(isEn() ? `✅ Logged ${w.minutes} minutes!` : `✅ تم تسجيل ${w.minutes} دقيقة تمرين بنجاح!`);
      renderFitness();
    });
    $('#saveActivityBtn').addEventListener('click', () => {
      state.dailyLog.workoutMinutes = Number($('#logWorkMin').value) || 0;
      state.dailyLog.steps = Number($('#logSteps').value) || 0;
      state.dailyLog.sleepHours = Number($('#logSleepH').value) || 7.5;
      state.dailyLog.sleepQuality = $('#logSleepQ').value;
      persist();
      toast(isEn() ? '💾 Activity & sleep saved!' : '💾 تم حفظ سجل النشاط والنوم بنجاح');
    });
  }

  // ==================== 7-9. SKINCARE, BODYCARE, BODY HYGIENE ====================
  function renderCare(key, title, subtitle) {
    const data = DATA.careRoutines[key];
    const target = $(`#view-${key}`);
    const mItems = data.morning.map(locCareItem);
    const eItems = data.evening.map(locCareItem);
    const skinTypes = locSkinTypes();

    target.innerHTML = `
      <div class="card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <h2 class="card-title" style="margin:0;">${title}</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" id="listenCareAllBtn" type="button">${t('listenRoutine')}</button>
            <button class="btn btn-outline btn-sm" type="button" data-nav="skincare">🌿 ${t('quickSkin')}</button>
            <button class="btn btn-outline btn-sm" type="button" data-nav="bodycare">🧴 ${t('quickBody')}</button>
            <button class="btn btn-outline btn-sm" type="button" data-nav="hygiene">🚿 ${t('quickHygiene')}</button>
            <button class="btn btn-outline btn-sm" type="button" data-nav="dental">🦷 ${t('quickDental')}</button>
          </div>
        </div>
        <p class="card-sub">${subtitle}</p>
        ${key === 'skincare' ? `
          <div class="field" style="margin-bottom:8px;">
            <label>${t('skinTypeLabel')}</label>
            <select class="select" id="skinTypeSel">
              ${Object.entries(skinTypes).map(([k, label]) => `<option value="${k}" ${state.profile.skinType === k ? 'selected' : ''}>${esc(label)}</option>`).join('')}
            </select>
          </div>
        ` : ''}
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title">${t('morningRoutine')}</h3>
          ${mItems.map(renderCheckItem).join('')}
        </div>
        <div class="card">
          <h3 class="card-title">${t('eveningRoutine')}</h3>
          ${eItems.map(renderCheckItem).join('')}
        </div>
      </div>
    `;

    bindChecklist(target, () => renderCare(key, title, subtitle));
    $('#listenCareAllBtn', target).addEventListener('click', () => {
      const txt = `${title}. ${t('morningRoutine')}: ` + mItems.map((i) => `${i.title}. ${i.desc}`).join(' ')
        + ` ${t('eveningRoutine')}: ` + eItems.map((i) => `${i.title}. ${i.desc}`).join(' ');
      listenContent(title, txt);
    });
    if (key === 'skincare') {
      $('#skinTypeSel').addEventListener('change', (e) => {
        state.profile.skinType = e.target.value; persist();
        toast(isEn() ? '✅ Skin type updated.' : '✅ تم تحديث نوع البشرة');
      });
    }
  }

  function renderCheckItem(item) {
    const done = !!state.checklists[item.id];
    return `
      <label class="check-item ${done ? 'done' : ''}">
        <input type="checkbox" data-chk="${item.id}" ${done ? 'checked' : ''}>
        <div>
          <div class="check-title">${esc(item.title)}</div>
          <div class="check-desc">${esc(item.desc)}</div>
        </div>
      </label>
    `;
  }

  function bindChecklist(root, rerender) {
    $$('[data-chk]', root).forEach((chk) =>
      chk.addEventListener('change', () => {
        state.checklists[chk.dataset.chk] = chk.checked;
        persist();
        if (chk.checked) playChime(740, 0.1);
        rerender();
      })
    );
  }

  // ==================== 10. DENTAL CARE + 2-MINUTE BRUSHING TIMER ====================
  function renderDental() {
    const mItems = DATA.careRoutines.dental.morning.map(locCareItem);
    const eItems = DATA.careRoutines.dental.evening.map(locCareItem);
    const getQuad = (sec) => {
      const el = 120 - sec;
      if (isEn()) return el < 30 ? 'Upper Right Quadrant (30s)' : el < 60 ? 'Upper Left Quadrant (30s)' : el < 90 ? 'Lower Right Quadrant (30s)' : 'Lower Left Quadrant (30s)';
      return el < 30 ? 'الربع العلوي الأيمن (30 ث)' : el < 60 ? 'الربع العلوي الأيسر (30 ث)' : el < 90 ? 'الربع السفلي الأيمن (30 ث)' : 'الربع السفلي الأيسر (30 ث)';
    };
    const target = $('#view-dental');

    target.innerHTML = `
      <div class="card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <h2 class="card-title" style="margin:0;">${t('dentalTitle')}</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" id="listenDentalBtn" type="button">${t('listenRoutine')}</button>
            <button class="btn btn-outline btn-sm" type="button" data-nav="skincare">🌿 ${t('quickSkin')}</button>
            <button class="btn btn-outline btn-sm" type="button" data-nav="bodycare">🧴 ${t('quickBody')}</button>
            <button class="btn btn-outline btn-sm" type="button" data-nav="hygiene">🚿 ${t('quickHygiene')}</button>
          </div>
        </div>
        <p class="card-sub">${t('dentalSub')}</p>

        <div class="timer-box">
          <div class="badge sky">🦷 <span id="brushQuad">${getQuad(brushTimer.sec)}</span></div>
          <div class="timer-clock" id="brushClock">${formatMMSS(brushTimer.sec)}</div>
          <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" id="brushToggleBtn" type="button">${brushTimer.running ? t('pauseTimer') : t('startBrush')}</button>
            <button class="btn btn-outline btn-sm" id="brushResetBtn" type="button">${t('resetBrush')}</button>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card"><h3 class="card-title">${t('morningRoutine')}</h3>${mItems.map(renderCheckItem).join('')}</div>
        <div class="card"><h3 class="card-title">${t('eveningRoutine')}</h3>${eItems.map(renderCheckItem).join('')}</div>
      </div>
    `;

    bindChecklist(target, renderDental);
    $('#listenDentalBtn').addEventListener('click', () => {
      const txt = `${t('dentalTitle')}. ${t('morningRoutine')}: ` + mItems.map((i) => `${i.title}. ${i.desc}`).join(' ')
        + ` ${t('eveningRoutine')}: ` + eItems.map((i) => `${i.title}. ${i.desc}`).join(' ');
      listenContent(t('dentalTitle'), txt);
    });
    $('#brushToggleBtn').addEventListener('click', () => {
      if (brushTimer.running) { clearInterval(brushTimer.interval); brushTimer.running = false; }
      else {
        if (brushTimer.sec <= 0) brushTimer.sec = 120;
        brushTimer.running = true; playChime(660, 0.12);
        brushTimer.interval = setInterval(() => {
          brushTimer.sec--;
          if ([90, 60, 30].includes(brushTimer.sec)) playChime(780, 0.18);
          const clk = $('#brushClock'); if (clk) clk.textContent = formatMMSS(brushTimer.sec);
          const qEl = $('#brushQuad'); if (qEl) qEl.textContent = getQuad(brushTimer.sec);
          if (brushTimer.sec <= 0) {
            clearInterval(brushTimer.interval); brushTimer.running = false; playChime(920, 0.35);
            toast(isEn() ? '✨ Great! 2 minutes of brushing completed.' : '✨ ممتاز! أتممت دقيقتي تفريش الأسنان بنجاح');
            if (currentView === 'dental') renderDental();
          }
        }, 1000);
      }
      renderDental();
    });
    $('#brushResetBtn').addEventListener('click', () => {
      clearInterval(brushTimer.interval); brushTimer.running = false; brushTimer.sec = 120; renderDental();
    });
  }

  // ==================== Global Events & Init ====================
  function wireGlobalEvents() {
    document.addEventListener('click', (e) => {
      const navEl = e.target.closest('[data-nav]');
      if (navEl) { e.preventDefault(); navigate(navEl.getAttribute('data-nav')); return; }

      const ddTrigger = e.target.closest('.dropdown > .dropdown-trigger');
      if (ddTrigger) {
        const dd = ddTrigger.parentElement;
        const willOpen = !dd.classList.contains('open');
        closeAllDropdowns();
        if (willOpen) { dd.classList.add('open'); ddTrigger.setAttribute('aria-expanded', 'true'); }
        return;
      }
      if (!e.target.closest('.dropdown')) closeAllDropdowns();
    });

    $$('.acc-trigger').forEach((btn) => btn.addEventListener('click', () => btn.parentElement.classList.toggle('open')));

    $('#quickLangBtn').addEventListener('click', () => setLanguage(isEn() ? 'ar' : 'en'));
    $('#setLangSelect').addEventListener('change', (e) => setLanguage(e.target.value));
    $('#quickThemeBtn').addEventListener('click', toggleTheme);
    $('#openSettingsBtn').addEventListener('click', openSettings);
    $('#closeSettingsBtn').addEventListener('click', closeSettings);
    $('#settingsModal').addEventListener('click', (e) => { if (e.target === $('#settingsModal')) closeSettings(); });

    $('#openDrawerBtn').addEventListener('click', openDrawer);
    $('#closeDrawerBtn').addEventListener('click', closeDrawer);
    $('#drawerBackdrop').addEventListener('click', closeDrawer);
    $('#drawerSettingsBtn').addEventListener('click', () => { closeDrawer(); openSettings(); });

    // Audio player bar controls
    AUDIO.setListener(updateAudioBar);
    $('#audioPauseBtn').addEventListener('click', () => AUDIO.togglePause());
    $('#audioStopBtn').addEventListener('click', () => AUDIO.stop());
    $('#audioSpeedBtn').addEventListener('click', () => {
      const speeds = [0.8, 1.0, 1.2, 1.4];
      const curr = Number(state.settings.speechRate || 1.0);
      const next = speeds[(speeds.indexOf(curr) + 1) % speeds.length] || 1.0;
      state.settings.speechRate = next;
      applySettings(); persist(); AUDIO.setSpeed(next);
    });

    // Settings controls
    $('#setThemeBtn').addEventListener('click', toggleTheme);
    $('#setFontSize').addEventListener('change', (e) => { state.settings.fontSize = e.target.value; applySettings(); persist(); });
    $('#setHighContrast').addEventListener('change', (e) => { state.settings.highContrast = e.target.checked; applySettings(); persist(); });
    $('#setSoundEnabled').addEventListener('change', (e) => { state.settings.soundEnabled = e.target.checked; persist(); if (e.target.checked) playChime(660, 0.14); });
    $('#setSpeechLang').addEventListener('change', (e) => { state.settings.speechLang = e.target.value; persist(); });
    $('#setSpeechRate').addEventListener('input', (e) => { state.settings.speechRate = Number(e.target.value); applySettings(); persist(); AUDIO.setSpeed(state.settings.speechRate); });
    $('#setWaterReminders').addEventListener('change', (e) => { state.settings.waterReminders = e.target.checked; persist(); });

    $('#exportBackupBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `tawazon-life-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
      URL.revokeObjectURL(url);
      toast(isEn() ? '⬇️ Backup downloaded!' : '⬇️ تم تنزيل النسخة الاحتياطية بنجاح');
    });
    $('#importBackupInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !parsed.settings) throw new Error('Invalid');
          state = parsed; await STORAGE.save(state); applySettings(); renderView(currentView);
          toast(isEn() ? '✅ Backup imported!' : '✅ تم استيراد النسخة الاحتياطية بنجاح!');
        } catch (_) { toast(isEn() ? '❌ Invalid backup file.' : '❌ ملف النسخة الاحتياطية غير صالح'); }
      };
      reader.readAsText(file);
    });
    $('#resetDataBtn').addEventListener('click', async () => {
      if (!confirm(isEn() ? 'Reset all local data to defaults?' : 'هل تريد إعادة ضبط جميع بياناتك المحلية إلى الوضع الافتراضي؟')) return;
      state = await STORAGE.reset(); applySettings(); renderView(currentView);
      toast(isEn() ? '🗑️ Data reset.' : '🗑️ تمت إعادة ضبط البيانات');
    });

    window.addEventListener('online', updateNetworkBadge);
    window.addEventListener('offline', updateNetworkBadge);
    window.addEventListener('hashchange', () => {
      const hashView = window.location.hash.replace('#', '');
      if (VALID_VIEWS.includes(hashView) && hashView !== currentView) navigate(hashView, false);
    });
  }

  async function init() {
    state = await STORAGE.load();
    applySettings();
    wireGlobalEvents();
    const startHash = window.location.hash.replace('#', '');
    navigate(VALID_VIEWS.includes(startHash) ? startHash : 'home', false);
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
