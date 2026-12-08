/* ============================================================
   Tawazon Life v2.0 — Ultra-Fast Offline-First Bilingual SPA
   All 11 Views • 62+ Recipes • Food & Drinks Analysis • Scanner
   4-Mode Calculator • Meal Plans • Fitness • 4 Care & Hygiene Views
   ============================================================ */
(function () {
  const Ico = window.TawazonIcons;
  const I18n = window.TawazonI18n;
  const Audio = window.TawazonAudio;
  const Store = window.TawazonStorage;
  const Data = window.TawazonData;
  const RECIPES = window.TAWAZON_RECIPES || [];
  const ANALYSIS = window.TAWAZON_ANALYSIS || [];

  let state = null;
  let currentView = 'home';

  // View-local UI states
  const ui = {
    recipeSearch: '',
    recipeCuisine: 'all',
    recipeMeal: 'all',
    recipePop: 'all',
    openRecipes: new Set(),
    analysisSearch: '',
    analysisVerdict: 'all',
    analysisCat: 'all',
    calcMode: 'macros',
    quickExpr: '',
    scannerMode: 'fridge',
    scannerImageData: null,
    scannerEnhanced: false,
    cameraStream: null,
    editingNoteId: null,
    activeTimer: null,
    timerInterval: null,
    dentalSec: 120,
    dentalInterval: null,
    workoutTimerSec: 0,
    workoutInterval: null,
    workoutActiveId: null
  };

  function lang() { return (state && state.settings && state.settings.language) || 'ar'; }
  function isEn() { return lang() === 'en'; }
  function L(obj) { return obj ? (obj[lang()] || obj.ar || '') : ''; }
  function t(key) { return I18n.t(key, lang()); }

  function beep(freq = 660, dur = 120) {
    if (!state || !state.settings.soundEnabled) return;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      setTimeout(() => { osc.stop(); ctx.close(); }, dur);
    } catch (_) {}
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function speakText(title, text) {
    const sLang = state.settings.speechLang === 'auto' ? lang() : state.settings.speechLang;
    const ok = Audio.speak({
      title,
      text,
      lang: sLang,
      speed: state.settings.speechRate || 1.0
    });
    if (!ok) {
      showToast(isEn() ? 'Speech synthesis is not supported in this browser.' : 'القراءة الصوتية غير مدعومة في هذا المتصفح.');
    }
  }

  function hydrateStaticIcons() {
    document.querySelectorAll('[data-ico]').forEach((el) => {
      const name = el.getAttribute('data-ico');
      const sz = el.classList.contains('sz-lg') ? 26 : el.classList.contains('sz-md') ? 22 : el.classList.contains('ico-wrap') ? 20 : 18;
      el.innerHTML = Ico.icon(name, sz);
    });
    const setBtn = document.getElementById('openSettingsBtn');
    if (setBtn) setBtn.innerHTML = Ico.icon('settings', 20);
    const drwBtn = document.getElementById('openDrawerBtn');
    if (drwBtn) drwBtn.innerHTML = Ico.icon('menu', 22);
    updateThemeIcon();
  }

  function updateThemeIcon() {
    const btn = document.getElementById('quickThemeBtn');
    if (!btn) return;
    const isDark = state && state.settings.theme === 'dark';
    btn.innerHTML = Ico.icon(isDark ? 'sun' : 'moon', 20);
  }

  function applySettingsToDOM() {
    const s = state.settings;
    document.documentElement.setAttribute('data-theme', s.theme || 'light');
    document.documentElement.setAttribute('data-font', s.fontSize || 'normal');
    document.documentElement.setAttribute('data-contrast', s.highContrast ? 'high' : 'normal');
    I18n.applyDOM(s.language || 'ar');

    const langBtn = document.getElementById('quickLangBtn');
    if (langBtn) langBtn.textContent = s.language === 'en' ? 'عربي' : 'EN';
    updateThemeIcon();

    const setLang = document.getElementById('setLangSelect');
    if (setLang) setLang.value = s.language;
    const setFont = document.getElementById('setFontSize');
    if (setFont) setFont.value = s.fontSize;
    const setCon = document.getElementById('setHighContrast');
    if (setCon) setCon.checked = !!s.highContrast;
    const setSnd = document.getElementById('setSoundEnabled');
    if (setSnd) setSnd.checked = !!s.soundEnabled;
    const setSpLang = document.getElementById('setSpeechLang');
    if (setSpLang) setSpLang.value = s.speechLang || 'auto';
    const setSpRate = document.getElementById('setSpeechRate');
    if (setSpRate) setSpRate.value = s.speechRate || 1.0;
    const rateVal = document.getElementById('speechRateVal');
    if (rateVal) rateVal.textContent = Number(s.speechRate || 1.0).toFixed(1);
    const setWater = document.getElementById('setWaterReminders');
    if (setWater) setWater.checked = !!s.waterReminders;
    const themeBtn = document.getElementById('setThemeBtn');
    if (themeBtn) {
      themeBtn.textContent = s.theme === 'dark'
        ? (isEn() ? '☀️ Switch to Light' : '☀️ التبديل للنهاري')
        : (isEn() ? '🌙 Switch to Dark' : '🌙 التبديل لليلي');
    }
  }

  function saveState() {
    Store.save(state);
  }

  function getTodayCalories() {
    return (state.dailyLog.meals || []).reduce((sum, m) => sum + (Number(m.calories) || 0), 0);
  }

  function addMealToLog(name, calories, protein = 0, carbs = 0, fat = 0) {
    state.dailyLog.meals.push({
      id: 'm_' + Date.now(),
      name,
      calories: Math.round(Number(calories) || 0),
      protein: Math.round(Number(protein) || 0),
      carbs: Math.round(Number(carbs) || 0),
      fat: Math.round(Number(fat) || 0),
      time: new Date().toLocaleTimeString(isEn() ? 'en-US' : 'ar-EG', { hour: '2-digit', minute: '2-digit' })
    });
    saveState();
    beep(740, 110);
    showToast(isEn() ? `Added "${name}" (${calories} kcal) to daily log!` : `تمت إضافة «${name}» (${calories} سعرة) لسجل اليوم!`);
  }

  // ==================== NAVIGATION ====================
  function navigate(viewId) {
    const valid = ['home', 'recipes', 'analysis', 'nutrition', 'calculator', 'scanner', 'fitness', 'skincare', 'bodycare', 'hygiene', 'dental'];
    if (!valid.includes(viewId)) viewId = 'home';
    currentView = viewId;

    document.querySelectorAll('.view-panel').forEach((p) => p.classList.toggle('active', p.id === 'view-' + viewId));
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      if (btn.classList.contains('quick-pill') || btn.classList.contains('bnav-btn') || btn.classList.contains('dropdown-trigger')) {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === viewId);
      }
    });

    closeAllDropdowns();
    closeDrawer();
    if (window.location.hash !== '#' + viewId) {
      history.replaceState(null, '', '#' + viewId);
    }
    renderCurrentView();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown.open').forEach((d) => {
      d.classList.remove('open');
      const tr = d.querySelector('.dropdown-trigger');
      if (tr) tr.setAttribute('aria-expanded', 'false');
    });
  }

  function openDrawer() {
    document.getElementById('mobileDrawer').classList.add('open');
    document.getElementById('drawerBackdrop').classList.add('open');
  }
  function closeDrawer() {
    document.getElementById('mobileDrawer').classList.remove('open');
    document.getElementById('drawerBackdrop').classList.remove('open');
  }

  function renderCurrentView() {
    switch (currentView) {
      case 'home': renderHome(); break;
      case 'recipes': renderRecipes(); break;
      case 'analysis': renderAnalysis(); break;
      case 'nutrition': renderNutrition(); break;
      case 'calculator': renderCalculator(); break;
      case 'scanner': renderScanner(); break;
      case 'fitness': renderFitness(); break;
      case 'skincare': renderSkincare(); break;
      case 'bodycare': renderCareChecklist('bodycare', Data.BODYCARE_ITEMS, 'bodycare', 'violet', isEn() ? 'Body Care Routines' : 'العناية بالجسم', isEn() ? 'Daily hydration, weekly exfoliation & nourishment.' : 'روتين متكامل للترطيب، التقشير، ونعومة الجسم يومياً وأسبوعياً.'); break;
      case 'hygiene': renderCareChecklist('hygiene', Data.HYGIENE_ITEMS, 'hygiene', 'sky', isEn() ? 'Daily Body Hygiene' : 'نظافة الجسم اليومية', isEn() ? 'Morning & evening freshness habits for daily comfort.' : 'جدول منظم للانتعاش والنظافة الشخصية الصباحية والمسائية.'); break;
      case 'dental': renderDental(); break;
    }
  }

  // ==================== 1. HOME DASHBOARD ====================
  function renderHome() {
    const el = document.getElementById('view-home');
    const cals = getTodayCalories();
    const calTarget = state.settings.dailyCalorieTarget || 2000;
    const calPct = Math.min(100, Math.round((cals / calTarget) * 100));
    const water = state.dailyLog.waterCups || 0;
    const waterTarget = state.settings.dailyWaterTarget || 8;
    const totalAnalyzed = ANALYSIS.length + RECIPES.length;

    const tiles = [
      { nav: 'recipes', ico: 'recipes', tone: 'emerald', ar: 'مكتبة الوصفات والسعرات', en: 'Recipes & Calories', subAr: `${RECIPES.length} وصفة: سعودي، مصري، بيتزا، عصائر وحلويات`, subEn: `${RECIPES.length} recipes: Saudi, Egyptian, Pizza & Juices` },
      { nav: 'analysis', ico: 'analysis', tone: 'rose', ar: 'تحليل النافع والضار', en: 'Good vs Bad Analysis', subAr: `تحليل ${totalAnalyzed}+ صنف ومشروب بوضوح`, subEn: `${totalAnalyzed}+ foods & drinks analyzed clearly` },
      { nav: 'scanner', ico: 'scanner', tone: 'sky', ar: 'الكاميرا والماسح الشامل', en: 'Camera & Scanner', subAr: 'مسح الثلاجة، الأكل والسعرات، والمنتجات', subEn: 'Fridge, meal calories & product notes' },
      { nav: 'calculator', ico: 'calculator', tone: 'amber', ar: 'الحاسبة المتطورة', en: 'Advanced Calculator', subAr: 'السعرات، الماكروز، BMI/BMR، والمطبخ', subEn: 'Calories, Macros, BMI/BMR & Kitchen' },
      { nav: 'nutrition', ico: 'nutrition', tone: 'teal', ar: 'نظام الأكل والماء', en: 'Meal Plan & Water', subAr: 'جدول 7 أيام + سجل يومي للوجبات والماء', subEn: '7-day plan + daily calorie & water log' },
      { nav: 'fitness', ico: 'fitness', tone: 'orange', ar: 'الرياضة والصحة', en: 'Fitness & Sleep', subAr: 'تمارين منزلية بمؤقت + النشاط والنوم', subEn: 'Home timer workouts + activity & sleep' },
      { nav: 'skincare', ico: 'skincare', tone: 'emerald', ar: 'العناية بالبشرة', en: 'Skincare Routines', subAr: 'روتين صباحي ومسائي حسب نوع البشرة', subEn: 'AM/PM routines by skin type' },
      { nav: 'bodycare', ico: 'bodycare', tone: 'violet', ar: 'العناية بالجسم', en: 'Body Care', subAr: 'ترطيب، تقشير، وروتين أسبوعي', subEn: 'Hydration, exfoliation & weekly care' },
      { nav: 'hygiene', ico: 'hygiene', tone: 'sky', ar: 'نظافة الجسم اليومية', en: 'Body Hygiene', subAr: 'عادات الانتعاش والنظافة المنظمة', subEn: 'Organized daily freshness checklist' },
      { nav: 'dental', ico: 'dental', tone: 'teal', ar: 'نظافة الأسنان والفم', en: 'Dental & Oral Care', subAr: 'مؤقت تفريش دقيقتين ذكي + روتين كامل', subEn: 'Smart 2-min brushing timer + routine' }
    ];

    el.innerHTML = `
      <div class="hero-card">
        <div class="hero-badges">
          <span class="hero-badge">✨ ${isEn() ? 'v2.0 • 100% Offline-First PWA' : 'الإصدار 2.0 • 100% أونلاين وأوفلاين'}</span>
          <span class="hero-badge">🍲 ${RECIPES.length} ${isEn() ? 'Recipes' : 'وصفة بالسعرات'}</span>
          <span class="hero-badge">⚖️ ${totalAnalyzed}+ ${isEn() ? 'Analyzed Items' : 'تحليل نافع وضار'}</span>
        </div>
        <h1>${isEn() ? 'Tawazon Life — Healthy Food, Fitness & Daily Care' : 'توازن الحياة بين الأكل الصحي والرياضة'}</h1>
        <p>${isEn()
          ? 'Your ultra-fast bilingual (AR/EN) & Read-and-Listen platform: complete Saudi & Egyptian recipes, pizza, pastries, juices & desserts with calories, Good vs Bad food analysis, camera scanner, 4-mode calculator, home workouts, and full daily care.'
          : 'منصتك العربية والإنجليزية فائقة السرعة (مقروءة ومسموعة): مكتبة وصفات هائلة (سعودي ومصري وبيتزا وفطائر وحواوشي وعصائر وحلويات بالسعرات)، تحليل شامل للنافع والضار، كاميرا وماسح ضوئي، حاسبة متطورة، رياضة منزلية، وعناية كاملة بالبشرة والجسم والأسنان.'}</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button class="btn btn-amber btn-sm" type="button" id="homeListenBtn">${Ico.icon('audio', 18)} ${t('listen')}</button>
          <button class="btn btn-soft btn-sm" type="button" data-nav="recipes" style="background:rgba(255,255,255,0.18);color:#fff;border-color:rgba(255,255,255,0.3);">${Ico.icon('recipes', 18)} ${isEn() ? 'Browse Recipes' : 'تصفح الوصفات'}</button>
          <button class="btn btn-soft btn-sm" type="button" data-nav="analysis" style="background:rgba(255,255,255,0.18);color:#fff;border-color:rgba(255,255,255,0.3);">${Ico.icon('analysis', 18)} ${isEn() ? 'Good vs Bad' : 'النافع والضار'}</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge('heart', 'teal', 'sm')} ${isEn() ? 'Today’s Wellness Summary' : 'ملخص توازنك اليومي'}</h2>
          <button class="btn btn-soft btn-sm" type="button" id="homeAddWaterBtn">+1 💧 ${isEn() ? 'Cup' : 'كوب ماء'}</button>
        </div>
        <div class="grid-4" style="margin-bottom:12px;">
          <div class="stat-box"><span class="val">${cals} / ${calTarget}</span><span class="lbl">🔥 ${isEn() ? 'Calories' : 'السعرات اليومية'}</span></div>
          <div class="stat-box"><span class="val">${water} / ${waterTarget}</span><span class="lbl">💧 ${isEn() ? 'Water Cups' : 'أكواب الماء'}</span></div>
          <div class="stat-box"><span class="val">${state.dailyLog.workoutMinutes || 0} ${t('mins')}</span><span class="lbl">🏃‍♂️ ${isEn() ? 'Workout' : 'الرياضة'}</span></div>
          <div class="stat-box"><span class="val">${state.dailyLog.sleepHours || 7.5}h</span><span class="lbl">🌙 ${isEn() ? 'Sleep' : 'النوم'}</span></div>
        </div>
        <div class="progress-bar"><div class="progress-fill" style="width:${calPct}%"></div></div>
      </div>

      <h2 class="card-title" style="margin:0 0 12px;">${Ico.badge('home', 'emerald', 'sm')} ${isEn() ? 'All Platform Sections (Quick Touch Access)' : 'جميع أقسام المنصة (وصول فوري مرتّب)'}</h2>
      <div class="hub-grid">
        ${tiles.map((x) => `
          <button class="hub-tile" type="button" data-nav="${x.nav}">
            ${Ico.badge(x.ico, x.tone, 'md')}
            <strong>${isEn() ? x.en : x.ar}</strong>
            <small>${isEn() ? x.subEn : x.subAr}</small>
          </button>
        `).join('')}
      </div>
    `;

    document.getElementById('homeListenBtn').onclick = () => {
      speakText(
        isEn() ? 'Welcome to Tawazon Life' : 'مرحباً بك في توازن الحياة',
        isEn()
          ? `Welcome to Tawazon Life. Today you logged ${cals} of ${calTarget} calories and ${water} cups of water. Explore ${RECIPES.length} recipes with full calories, our Beneficial versus Harmful food analysis, camera scanner, 4-mode calculator, home workouts, and daily care routines.`
          : `أهلاً بك في منصة توازن الحياة بين الأكل الصحي والرياضة. سجّلت اليوم ${cals} سعرة حرارية من هدف ${calTarget} سعرة، وشربت ${water} أكواب من الماء. استكشف ${RECIPES.length} وصفة متكاملة بالسعرات الحرارية تشمل الأكل السعودي والمصري والبيتزا والفطائر والحواوشي والعصائر والحلويات، وقسم تحليل المأكولات والمشروبات لمعرفة النافع والضار.`
      );
    };
    document.getElementById('homeAddWaterBtn').onclick = () => {
      state.dailyLog.waterCups = (state.dailyLog.waterCups || 0) + 1;
      saveState();
      beep(820, 90);
      renderHome();
      showToast(isEn() ? 'Great! +1 cup of water logged 💧' : 'أحسنت! تمت إضافة كوب ماء 💧');
    };
  }

  // ==================== 2. HUGE ORGANIZED RECIPE LIBRARY ====================
  function renderRecipes() {
    const el = document.getElementById('view-recipes');
    const q = ui.recipeSearch.trim().toLowerCase();

    const filtered = RECIPES.filter((r) => {
      if (ui.recipeCuisine !== 'all' && r.cuisine !== ui.recipeCuisine) return false;
      if (ui.recipeMeal !== 'all' && r.meal !== ui.recipeMeal) return false;
      if (ui.recipePop !== 'all' && r.popular !== ui.recipePop) return false;
      if (q) {
        const hay = `${r.title.ar} ${r.title.en} ${r.ingredients.ar.join(' ')} ${r.ingredients.en.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cuisineChips = [
      { id: 'all', ar: `الكل (${RECIPES.length})`, en: `All (${RECIPES.length})` },
      { id: 'saudi', ar: '🇸🇦 الأكل السعودي بالكامل', en: '🇸🇦 Complete Saudi Cuisine' },
      { id: 'egyptian', ar: '🇪🇬 الأكل المصري (شعبي وغير شعبي)', en: '🇪🇬 Complete Egyptian Cuisine' },
      { id: 'pizza_pies', ar: '🍕 البيتزا والفطائر والحواوشي', en: '🍕 Pizza, Pies & Hawawshi' },
      { id: 'juices_desserts', ar: '🥤 العصائر والحلويات بالسعرات', en: '🥤 Juices & Desserts' },
      { id: 'healthy', ar: '🥗 أكل صحي متوازن', en: '🥗 Balanced Healthy' }
    ];

    const mealChips = [
      { id: 'all', ar: 'كل الوجبات', en: 'All Meals' },
      { id: 'breakfast', ar: '☀️ الفطار', en: '☀️ Breakfast' },
      { id: 'lunch', ar: '🍽️ الغداء', en: '🍽️ Lunch' },
      { id: 'dinner', ar: '🌙 العشاء', en: '🌙 Dinner' },
      { id: 'snack', ar: '🥜 سناك', en: '🥜 Snacks' },
      { id: 'juice', ar: '🥤 عصائر', en: '🥤 Juices' },
      { id: 'dessert', ar: '🍮 حلويات', en: '🍮 Desserts' }
    ];

    const popChips = [
      { id: 'all', ar: 'شعبي وغير شعبي', en: 'Popular & Classic' },
      { id: 'popular', ar: '⭐ أكل شعبي', en: '⭐ Popular / Traditional' },
      { id: 'non_popular', ar: '✨ غير شعبي / عصري', en: '✨ Modern / Classic' }
    ];

    const mealLabel = (m) => ({
      breakfast: isEn() ? 'Breakfast' : 'فطار',
      lunch: isEn() ? 'Lunch' : 'غداء',
      dinner: isEn() ? 'Dinner' : 'عشاء',
      snack: isEn() ? 'Snack' : 'سناك',
      juice: isEn() ? 'Juice' : 'عصير',
      dessert: isEn() ? 'Dessert' : 'حلوى'
    }[m] || m);

    const cuisineLabel = (c) => ({
      saudi: isEn() ? 'Saudi' : 'سعودي',
      egyptian: isEn() ? 'Egyptian' : 'مصري',
      pizza_pies: isEn() ? 'Pizza & Pies' : 'بيتزا وفطائر وحواوشي',
      juices_desserts: isEn() ? 'Juices & Sweets' : 'عصائر وحلويات',
      healthy: isEn() ? 'Healthy' : 'صحي'
    }[c] || c);

    el.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge('recipes', 'emerald', 'sm')} ${isEn() ? 'Complete Recipe Library & Calories' : 'مكتبة الوصفات الشاملة بالسعرات الحرارية'}</h2>
          <span class="tag tag-pro">${filtered.length} / ${RECIPES.length}</span>
        </div>
        <input class="input" id="recipeSearchInput" type="search" value="${ui.recipeSearch}" placeholder="${isEn() ? 'Search recipes, ingredients, Kabsa, Koshary, Pizza, Hawawshi, Mango...' : 'ابحث عن وصفة أو مكون: كبسة، جريش، كشري، ملوخية، بيتزا، فطير، حواوشي، مانجو، كنافة...'}" style="margin-bottom:12px;">

        <div class="chip-row">
          ${cuisineChips.map((c) => `<button class="chip ${ui.recipeCuisine === c.id ? 'active' : ''}" data-rc="${c.id}" type="button">${isEn() ? c.en : c.ar}</button>`).join('')}
        </div>
        <div class="chip-row">
          ${mealChips.map((m) => `<button class="chip ${ui.recipeMeal === m.id ? 'active' : ''}" data-rm="${m.id}" type="button">${isEn() ? m.en : m.ar}</button>`).join('')}
        </div>
        <div class="chip-row" style="margin-bottom:0;">
          ${popChips.map((p) => `<button class="chip ${ui.recipePop === p.id ? 'active' : ''}" data-rp="${p.id}" type="button">${isEn() ? p.en : p.ar}</button>`).join('')}
        </div>
      </div>

      ${ui.activeTimer ? `
        <div class="card" style="border-color:var(--primary);">
          <div class="card-head">
            <strong>⏱️ ${isEn() ? 'Cooking Timer' : 'مؤقت الطبخ النشط'}: ${ui.activeTimer.title}</strong>
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="timer-digits" style="font-size:1.5rem;" id="cookTimerDisp">${formatSec(ui.activeTimer.sec)}</span>
              <button class="btn btn-danger btn-sm" id="stopCookTimerBtn" type="button">⏹️</button>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="grid-2">
        ${filtered.length ? filtered.map((r) => {
          const isOpen = ui.openRecipes.has(r.id);
          const vCls = r.verdict === 'beneficial' ? 'tag-beneficial' : r.verdict === 'harmful' ? 'tag-harmful' : 'tag-moderate';
          return `
            <article class="recipe-card">
              <div class="recipe-top">
                <h3 class="recipe-title">${L(r.title)}</h3>
                <span class="tag tag-cal">🔥 ${r.calories} ${t('kcal')}</span>
              </div>
              <div class="tag-row">
                <span class="tag ${r.cuisine === 'saudi' ? 'tag-saudi' : r.cuisine === 'egyptian' ? 'tag-egypt' : ''}">${cuisineLabel(r.cuisine)}</span>
                <span class="tag">${mealLabel(r.meal)}</span>
                <span class="tag">⏱️ ${r.time} ${t('mins')} • 👥 ${r.servings}</span>
                <span class="tag ${vCls}">${t(r.verdict)}</span>
              </div>
              <div class="macros-strip">
                <div><strong>${r.calories}</strong><span>${t('kcal')}</span></div>
                <div><strong>${r.protein}g</strong><span>${t('protein')}</span></div>
                <div><strong>${r.carbs}g</strong><span>${t('carbs')}</span></div>
                <div><strong>${r.fat}g</strong><span>${t('fat')}</span></div>
              </div>
              <div class="muted-sm">💡 ${L(r.healthNote)}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                <button class="btn btn-primary btn-sm" data-rtoggle="${r.id}" type="button">${isOpen ? (isEn() ? '▲ Hide Steps' : '▲ إخفاء الطريقة') : (isEn() ? '📖 Ingredients & Steps' : '📖 المقادير والطريقة')}</button>
                <button class="btn btn-soft btn-sm" data-rlisten="${r.id}" type="button">${Ico.icon('audio', 16)} ${isEn() ? 'Listen' : 'استمع'}</button>
                <button class="btn btn-emerald btn-sm" data-rlog="${r.id}" type="button">➕ ${isEn() ? 'Log kcal' : 'أضف لليوم'}</button>
                <button class="btn btn-outline btn-sm" data-rtimer="${r.id}" type="button">⏱️ ${r.time}${isEn() ? 'm' : 'د'}</button>
              </div>
              <div class="recipe-details ${isOpen ? 'open' : ''}">
                <div>
                  <strong>🧺 ${isEn() ? 'Ingredients' : 'المقادير'}:</strong>
                  <ul class="recipe-list">${(r.ingredients[lang()] || r.ingredients.ar).map((i) => `<li>${i}</li>`).join('')}</ul>
                </div>
                <div>
                  <strong>👨‍🍳 ${isEn() ? 'Preparation Steps' : 'خطوات التحضير'}:</strong>
                  <ol class="recipe-list">${(r.steps[lang()] || r.steps.ar).map((s) => `<li>${s}</li>`).join('')}</ol>
                </div>
              </div>
            </article>
          `;
        }).join('') : `<div class="card"><p class="muted-sm">${isEn() ? 'No matching recipes found. Try another filter.' : 'لا توجد وصفات مطابقة لهذا البحث. جرّب تصفية أخرى.'}</p></div>`}
      </div>
    `;

    const searchInp = document.getElementById('recipeSearchInput');
    searchInp.oninput = (e) => {
      ui.recipeSearch = e.target.value;
      renderRecipes();
      const again = document.getElementById('recipeSearchInput');
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    };

    el.querySelectorAll('[data-rc]').forEach((b) => (b.onclick = () => { ui.recipeCuisine = b.dataset.rc; renderRecipes(); }));
    el.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { ui.recipeMeal = b.dataset.rm; renderRecipes(); }));
    el.querySelectorAll('[data-rp]').forEach((b) => (b.onclick = () => { ui.recipePop = b.dataset.rp; renderRecipes(); }));
    el.querySelectorAll('[data-rtoggle]').forEach((b) => (b.onclick = () => {
      const id = b.dataset.rtoggle;
      if (ui.openRecipes.has(id)) ui.openRecipes.delete(id); else ui.openRecipes.add(id);
      renderRecipes();
    }));
    el.querySelectorAll('[data-rlisten]').forEach((b) => (b.onclick = () => {
      const r = RECIPES.find((x) => x.id === b.dataset.rlisten);
      if (!r) return;
      const title = L(r.title);
      const ing = (r.ingredients[lang()] || r.ingredients.ar).join('، ');
      const stp = (r.steps[lang()] || r.steps.ar).join('. ');
      const txt = isEn()
        ? `${title}. ${r.calories} calories, ${r.protein} grams protein, ${r.carbs} grams carbs, ${r.fat} grams fat. Health note: ${L(r.healthNote)}. Ingredients: ${ing}. Steps: ${stp}.`
        : `وصفة ${title}. تحتوي الحصة على ${r.calories} سعرة حرارية، و${r.protein} جرام بروتين، و${r.carbs} جرام كربوهيدرات، و${r.fat} جرام دهون. ملاحظة غذائية: ${L(r.healthNote)}. المقادير: ${ing}. خطوات التحضير: ${stp}.`;
      speakText(title, txt);
    }));
    el.querySelectorAll('[data-rlog]').forEach((b) => (b.onclick = () => {
      const r = RECIPES.find((x) => x.id === b.dataset.rlog);
      if (r) addMealToLog(L(r.title), r.calories, r.protein, r.carbs, r.fat);
    }));
    el.querySelectorAll('[data-rtimer]').forEach((b) => (b.onclick = () => {
      const r = RECIPES.find((x) => x.id === b.dataset.rtimer);
      if (!r) return;
      startCookTimer(L(r.title), r.time * 60);
    }));
    const stopBtn = document.getElementById('stopCookTimerBtn');
    if (stopBtn) stopBtn.onclick = stopCookTimer;
  }

  function formatSec(s) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function startCookTimer(title, sec) {
    clearInterval(ui.timerInterval);
    ui.activeTimer = { title, sec };
    renderRecipes();
    ui.timerInterval = setInterval(() => {
      if (!ui.activeTimer) return clearInterval(ui.timerInterval);
      ui.activeTimer.sec--;
      const d = document.getElementById('cookTimerDisp');
      if (d) d.textContent = formatSec(Math.max(0, ui.activeTimer.sec));
      if (ui.activeTimer.sec <= 0) {
        clearInterval(ui.timerInterval);
        beep(880, 350);
        showToast(isEn() ? `Timer finished for ${title}!` : `انتهى مؤقت الطبخ لوصفة ${title}!`);
        ui.activeTimer = null;
        if (currentView === 'recipes') renderRecipes();
      }
    }, 1000);
  }
  function stopCookTimer() {
    clearInterval(ui.timerInterval);
    ui.activeTimer = null;
    if (currentView === 'recipes') renderRecipes();
  }

  // ==================== 3. NEW DEDICATED FOOD & DRINKS ANALYSIS (النافع والضار) ====================
  function getAllAnalysisItems() {
    const recipeItems = RECIPES.map((r) => ({
      id: 'rec_' + r.id,
      name: r.title,
      category: 'app_recipes',
      verdict: r.verdict,
      calories: `${r.calories} ${t('kcal')} (${r.protein}g P • ${r.carbs}g C • ${r.fat}g F)`,
      benefits: {
        ar: r.verdict === 'beneficial'
          ? `وجبة نافعة متوازنة تحتوي على ${r.protein} جم بروتين و${r.fiber} جم ألياف.`
          : `تمدّ الجسم بالطاقة (${r.calories} سعرة) و${r.protein} جم بروتين.`,
        en: r.verdict === 'beneficial'
          ? `Balanced healthy dish providing ${r.protein}g protein and ${r.fiber}g fiber.`
          : `Provides ${r.calories} kcal energy and ${r.protein}g protein.`
      },
      risks: {
        ar: r.verdict === 'harmful'
          ? `مرتفعة السعرات أو السكر/الدهون المشبعة؛ يُنصح بتقليلها أو اختيار البديل الصحي.`
          : r.verdict === 'moderate'
            ? `تُؤكل بحصة معتدلة دون إفراط في الزيت أو الخبز أو السكر.`
            : `لا يوجد ضرر ضمن الاحتياج اليومي المتوازن.`,
        en: r.verdict === 'harmful'
          ? `High in calories, added sugar, or saturated fat; best limited.`
          : r.verdict === 'moderate'
            ? `Enjoy in moderate portions without excess oil or sugar.`
            : `No downside within a balanced daily calorie budget.`
      },
      reason: r.healthNote,
      alternative: {
        ar: r.verdict === 'harmful'
          ? 'جرّب البدائل الصحية في قسم الوصفات مثل بيتزا الشوفان أو تشيز كيك الزبادي اليوناني أو العصائر بدون سكر.'
          : 'قدّمها مع طبق سلطة خضراء طازجة وكوب ماء لتعزيز الفائدة.',
        en: r.verdict === 'harmful'
          ? 'Try healthier swaps in Recipes like oat-crust pizza, Greek yogurt cheesecake, or sugar-free juices.'
          : 'Pair with a fresh green salad and water for maximum benefit.'
      }
    }));
    return [...ANALYSIS, ...recipeItems];
  }

  function renderAnalysis() {
    const el = document.getElementById('view-analysis');
    const allItems = getAllAnalysisItems();
    const q = ui.analysisSearch.trim().toLowerCase();

    const cntBeneficial = allItems.filter((x) => x.verdict === 'beneficial').length;
    const cntModerate = allItems.filter((x) => x.verdict === 'moderate').length;
    const cntHarmful = allItems.filter((x) => x.verdict === 'harmful').length;

    const filtered = allItems.filter((item) => {
      if (ui.analysisVerdict !== 'all' && item.verdict !== ui.analysisVerdict) return false;
      if (ui.analysisCat !== 'all' && item.category !== ui.analysisCat) return false;
      if (q) {
        const hay = `${item.name.ar} ${item.name.en} ${item.reason.ar} ${item.reason.en}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cats = [
      { id: 'all', ar: 'الكل', en: 'All' },
      { id: 'drinks', ar: '🥤 المشروبات', en: '🥤 Drinks' },
      { id: 'saudi', ar: '🇸🇦 الأكل السعودي', en: '🇸🇦 Saudi Foods' },
      { id: 'egyptian', ar: '🇪🇬 الأكل المصري', en: '🇪🇬 Egyptian Foods' },
      { id: 'pizza_pies', ar: '🍕 البيتزا والفطائر والحواوشي', en: '🍕 Pizza & Pies' },
      { id: 'desserts', ar: '🍰 الحلويات والسكريات', en: '🍰 Desserts & Sugars' },
      { id: 'proteins', ar: '🥩 البروتينات', en: '🥩 Proteins' },
      { id: 'carbs_fats', ar: '🌾 النشويات والدهون', en: '🌾 Carbs & Fats' },
      { id: 'fruits_veg', ar: '🥬 الخضار والفاكهة', en: '🥬 Greens & Fruits' },
      { id: 'fast_food', ar: '🍔 المصنّعات', en: '🍔 Processed' },
      { id: 'app_recipes', ar: `🍲 تحليل وصفات التطبيق (${RECIPES.length})`, en: `🍲 App Recipes (${RECIPES.length})` }
    ];

    el.innerHTML = `
      <div class="hero-card" style="background:linear-gradient(135deg,#0f766e 0%,#0d9488 55%,#be123c 135%);">
        <div class="hero-badges">
          <span class="hero-badge">✅ ${cntBeneficial} ${t('beneficial')}</span>
          <span class="hero-badge">⚖️ ${cntModerate} ${t('moderate')}</span>
          <span class="hero-badge">⛔ ${cntHarmful} ${t('harmful')}</span>
        </div>
        <h2>${isEn() ? 'Complete Food & Drinks Analysis (Beneficial vs Harmful)' : 'قسم تحليل كل المأكولات والمشروبات (إبراز الضار والنافع)'}</h2>
        <p>${isEn()
          ? 'Clear, science-backed nutrition breakdown of every food, drink, Saudi/Egyptian dish, pizza, juice, and dessert—explaining what helps your body, what harms it, and the best healthy swap.'
          : 'دليل غذائي واضح ومبسّط يحلّل جميع المأكولات والمشروبات ووصفات التطبيق ليُبرز لك فوراً النافع والمفيد، والضار أو ما يُنصح بتقليله، مع السبب الغذائي والبديل الصحي الأفضل.'}</p>
      </div>

      <div class="card">
        <input class="input" id="analysisSearchInput" type="search" value="${ui.analysisSearch}" placeholder="${isEn() ? 'Search any food or drink (soda, coffee, Kabsa, Koshary, Basbousa, olive oil)...' : 'ابحث عن أي طعام أو مشروب (غازيات، قهوة، كبسة، كشري، فطير، كنافة، زيت زيتون)...'}" style="margin-bottom:12px;">
        <div class="chip-row">
          <button class="chip ${ui.analysisVerdict === 'all' ? 'active' : ''}" data-av="all" type="button">${isEn() ? `All (${allItems.length})` : `الكل (${allItems.length})`}</button>
          <button class="chip chip-beneficial ${ui.analysisVerdict === 'beneficial' ? 'active' : ''}" data-av="beneficial" type="button">✅ ${t('beneficial')} (${cntBeneficial})</button>
          <button class="chip chip-moderate ${ui.analysisVerdict === 'moderate' ? 'active' : ''}" data-av="moderate" type="button">⚖️ ${t('moderate')} (${cntModerate})</button>
          <button class="chip chip-harmful ${ui.analysisVerdict === 'harmful' ? 'active' : ''}" data-av="harmful" type="button">⛔ ${t('harmful')} (${cntHarmful})</button>
        </div>
        <div class="chip-row" style="margin-bottom:0;">
          ${cats.map((c) => `<button class="chip ${ui.analysisCat === c.id ? 'active' : ''}" data-ac="${c.id}" type="button">${isEn() ? c.en : c.ar}</button>`).join('')}
        </div>
      </div>

      <div class="grid-2">
        ${filtered.map((item) => `
          <article class="analysis-card verdict-${item.verdict}">
            <div class="card-head" style="margin-bottom:4px;">
              <h3 style="margin:0;font-size:1.02rem;font-weight:900;">${L(item.name)}</h3>
              <span class="verdict-pill ${item.verdict}">
                ${item.verdict === 'beneficial' ? '✅' : item.verdict === 'harmful' ? '⛔' : '⚖️'} ${t(item.verdict)}
              </span>
            </div>
            <div class="muted-sm" style="font-weight:800;">🔥 ${item.calories}</div>
            <div class="analysis-box good"><strong>✅ ${isEn() ? 'Beneficial:' : 'النافع والمفيد:'}</strong> ${L(item.benefits)}</div>
            <div class="analysis-box bad"><strong>⛔ ${isEn() ? 'Watch Out / Harmful:' : 'الضار / يُنصح بتقليله:'}</strong> ${L(item.risks)}</div>
            <div class="analysis-box tip">
              <div><strong>🔬 ${isEn() ? 'Why (Nutrition Reason):' : 'السبب الغذائي المبسط:'}</strong> ${L(item.reason)}</div>
              <div style="margin-top:4px;"><strong>🔄 ${isEn() ? 'Better Swap:' : 'البديل الصحي الأفضل:'}</strong> ${L(item.alternative)}</div>
            </div>
            <div>
              <button class="btn btn-soft btn-sm" data-alisten="${item.id}" type="button">${Ico.icon('audio', 16)} ${t('listen')}</button>
            </div>
          </article>
        `).join('')}
      </div>
    `;

    const inp = document.getElementById('analysisSearchInput');
    inp.oninput = (e) => {
      ui.analysisSearch = e.target.value;
      renderAnalysis();
      const again = document.getElementById('analysisSearchInput');
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    };
    el.querySelectorAll('[data-av]').forEach((b) => (b.onclick = () => { ui.analysisVerdict = b.dataset.av; renderAnalysis(); }));
    el.querySelectorAll('[data-ac]').forEach((b) => (b.onclick = () => { ui.analysisCat = b.dataset.ac; renderAnalysis(); }));
    el.querySelectorAll('[data-alisten]').forEach((b) => (b.onclick = () => {
      const item = allItems.find((x) => x.id === b.dataset.alisten);
      if (!item) return;
      const title = L(item.name);
      const txt = isEn()
        ? `${title}. Verdict: ${t(item.verdict)}. Beneficial: ${L(item.benefits)}. Risks: ${L(item.risks)}. Reason: ${L(item.reason)}. Better swap: ${L(item.alternative)}.`
        : `تحليل ${title}. التقييم: ${t(item.verdict)}. النافع والمفيد: ${L(item.benefits)}. الضار أو ما ينصح بتقليله: ${L(item.risks)}. السبب الغذائي: ${L(item.reason)}. البديل الصحي الأفضل: ${L(item.alternative)}.`;
      speakText(title, txt);
    }));
  }

  // ==================== 4. HEALTHY EATING PLAN & DAILY LOG ====================
  function renderNutrition() {
    const el = document.getElementById('view-nutrition');
    const goal = state.mealPlanGoal || 'balanced';
    const plan = Data.MEAL_PLANS[goal] || Data.MEAL_PLANS.balanced;
    const cals = getTodayCalories();
    const calTarget = state.settings.dailyCalorieTarget || 2000;
    const water = state.dailyLog.waterCups || 0;
    const waterTarget = state.settings.dailyWaterTarget || 8;

    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <h2 class="card-title">${Ico.badge('fire', 'amber', 'sm')} ${isEn() ? 'Daily Calorie Log' : 'سجل السعرات اليومي'}</h2>
            <strong>${cals} / ${calTarget} ${t('kcal')}</strong>
          </div>
          <div class="progress-bar" style="margin-bottom:12px;"><div class="progress-fill" style="width:${Math.min(100, Math.round((cals / calTarget) * 100))}%"></div></div>
          <form id="addMealForm" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <input class="input" id="mealNameIn" placeholder="${isEn() ? 'Meal name' : 'اسم الوجبة'}" required style="flex:2;min-width:140px;">
            <input class="input" id="mealCalIn" type="number" min="1" placeholder="${t('kcal')}" required style="flex:1;min-width:90px;">
            <button class="btn btn-primary btn-sm" type="submit">➕ ${isEn() ? 'Add' : 'إضافة'}</button>
          </form>
          ${(state.dailyLog.meals || []).length ? state.dailyLog.meals.map((m) => `
            <div class="check-item" style="justify-content:space-between;">
              <div><strong>${m.name}</strong> <span class="muted-sm">(${m.calories} ${t('kcal')} • ${m.time})</span></div>
              <button class="btn btn-danger btn-sm" data-delmeal="${m.id}" type="button">✕</button>
            </div>
          `).join('') : `<p class="muted-sm">${isEn() ? 'No meals logged yet today. Add one above or from Recipes!' : 'لم تسجّل وجبات اليوم بعد. أضف وجبة من هنا أو من مكتبة الوصفات!'}</p>`}
        </div>

        <div class="card">
          <div class="card-head">
            <h2 class="card-title">${Ico.badge('water', 'sky', 'sm')} ${isEn() ? 'Daily Water Tracker' : 'متابعة شرب الماء اليومي'}</h2>
            <strong>${water} / ${waterTarget} ${isEn() ? 'cups' : 'أكواب'}</strong>
          </div>
          <div class="progress-bar" style="margin-bottom:14px;"><div class="progress-fill" style="width:${Math.min(100, Math.round((water / waterTarget) * 100))}%;background:linear-gradient(90deg,#0284c7,#14b8a6);"></div></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary" id="wPlusBtn" type="button">+1 💧 ${isEn() ? 'Add Cup (250ml)' : 'إضافة كوب (250 مل)'}</button>
            <button class="btn btn-soft" id="wMinusBtn" type="button">-1</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge('nutrition', 'emerald', 'sm')} ${isEn() ? '7-Day Healthy Meal Plan' : 'جدول الأكل الصحي الأسبوعي (7 أيام)'}</h2>
          <div class="chip-row" style="margin:0;">
            ${Object.keys(Data.MEAL_PLANS).map((k) => `<button class="chip ${goal === k ? 'active' : ''}" data-goal="${k}" type="button">${L(Data.MEAL_PLANS[k].name)}</button>`).join('')}
          </div>
        </div>
        <div class="grid-2">
          ${plan.days.map((d, idx) => `
            <div class="stat-box" style="gap:6px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:var(--primary);font-size:1rem;">📅 ${L(d.day)}</strong>
                <button class="btn btn-soft btn-sm" data-planlisten="${idx}" type="button">${Ico.icon('audio', 15)}</button>
              </div>
              <div class="muted-sm"><strong>☀️ ${isEn() ? 'Breakfast:' : 'الفطار:'}</strong> ${L(d.b)}</div>
              <div class="muted-sm"><strong>🍽️ ${isEn() ? 'Lunch:' : 'الغداء:'}</strong> ${L(d.l)}</div>
              <div class="muted-sm"><strong>🌙 ${isEn() ? 'Dinner:' : 'العشاء:'}</strong> ${L(d.d)}</div>
              <div class="muted-sm"><strong>🥜 ${isEn() ? 'Snack:' : 'سناك:'}</strong> ${L(d.s)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    document.getElementById('addMealForm').onsubmit = (e) => {
      e.preventDefault();
      const n = document.getElementById('mealNameIn').value.trim();
      const c = Number(document.getElementById('mealCalIn').value);
      if (n && c > 0) { addMealToLog(n, c); renderNutrition(); }
    };
    el.querySelectorAll('[data-delmeal]').forEach((b) => (b.onclick = () => {
      state.dailyLog.meals = state.dailyLog.meals.filter((m) => m.id !== b.dataset.delmeal);
      saveState();
      renderNutrition();
    }));
    document.getElementById('wPlusBtn').onclick = () => { state.dailyLog.waterCups = water + 1; saveState(); beep(780, 90); renderNutrition(); };
    document.getElementById('wMinusBtn').onclick = () => { state.dailyLog.waterCups = Math.max(0, water - 1); saveState(); renderNutrition(); };
    el.querySelectorAll('[data-goal]').forEach((b) => (b.onclick = () => { state.mealPlanGoal = b.dataset.goal; saveState(); renderNutrition(); }));
    el.querySelectorAll('[data-planlisten]').forEach((b) => (b.onclick = () => {
      const d = plan.days[Number(b.dataset.planlisten)];
      if (!d) return;
      const txt = isEn()
        ? `${L(d.day)} meal plan. Breakfast: ${L(d.b)}. Lunch: ${L(d.l)}. Dinner: ${L(d.d)}. Snack: ${L(d.s)}.`
        : `جدول يوم ${L(d.day)}. الفطار: ${L(d.b)}. الغداء: ${L(d.l)}. العشاء: ${L(d.d)}. السناك: ${L(d.s)}.`;
      speakText(L(d.day), txt);
    }));
  }

  // ==================== 5. CAMERA & UNIVERSAL SCANNER ====================
  function renderScanner() {
    const el = document.getElementById('view-scanner');
    const mode = ui.scannerMode;

    // Match fridge ingredients against the full 62-recipe library!
    const fridgeList = state.fridgeItems || [];
    const matchedRecipes = RECIPES.map((r) => {
      const hay = `${r.title.ar} ${r.ingredients.ar.join(' ')} ${r.title.en} ${r.ingredients.en.join(' ')}`.toLowerCase();
      const hits = fridgeList.filter((ing) => hay.includes(ing.toLowerCase()));
      return { r, hits };
    }).filter((x) => x.hits.length > 0).sort((a, b) => b.hits.length - a.hits.length).slice(0, 8);

    el.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge('scanner', 'sky', 'sm')} ${isEn() ? 'Camera & Universal Scanner' : 'الكاميرا والماسح الضوئي الشامل'}</h2>
        </div>
        <div class="chip-row">
          <button class="chip ${mode === 'fridge' ? 'active' : ''}" data-sm="fridge" type="button">🧊 ${isEn() ? 'Fridge & Ingredients' : 'مسح الثلاجة والمكونات'}</button>
          <button class="chip ${mode === 'food' ? 'active' : ''}" data-sm="food" type="button">🍽️ ${isEn() ? 'Meal & Calories' : 'مسح الأكل والسعرات'}</button>
          <button class="chip ${mode === 'notes' ? 'active' : ''}" data-sm="notes" type="button">📄 ${isEn() ? 'Products & Notes' : 'مسح المنتجات والملاحظات'}</button>
        </div>

        <div class="camera-stage" id="cameraStage">
          ${ui.scannerImageData
            ? `<img src="${ui.scannerImageData}" alt="Captured" style="${ui.scannerEnhanced ? 'filter:contrast(1.35) brightness(1.06) saturate(1.1);' : ''}">`
            : `<video id="liveCamVideo" autoplay playsinline muted style="display:none;"></video>
               <div id="camPlaceholder" style="padding:28px;text-align:center;color:#cbd5e1;">
                 <div style="font-size:2.2rem;margin-bottom:6px;">📷</div>
                 <div>${isEn() ? 'Start Live Camera or Upload a Photo from your device' : 'شغّل الكاميرا المباشرة أو ارفع صورة من جهازك للمسح الفوري'}</div>
               </div>`}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
          <button class="btn btn-primary btn-sm" id="startCamBtn" type="button">📷 ${isEn() ? 'Live Camera' : 'تشغيل الكاميرا'}</button>
          <button class="btn btn-emerald btn-sm" id="snapCamBtn" type="button" style="display:none;">📸 ${isEn() ? 'Capture' : 'التقاط صورة'}</button>
          <label class="btn btn-soft btn-sm" style="cursor:pointer;">
            🖼️ ${isEn() ? 'Upload Image' : 'رفع صورة من الجهاز'}
            <input type="file" id="uploadScanImg" accept="image/*" hidden>
          </label>
          ${ui.scannerImageData ? `
            <button class="btn btn-outline btn-sm" id="toggleEnhanceBtn" type="button">✨ ${isEn() ? 'Clarity Filter' : 'فلتر توضيح المسح'}</button>
            <button class="btn btn-danger btn-sm" id="clearScanImgBtn" type="button">✕ ${isEn() ? 'Clear' : 'مسح الصورة'}</button>
          ` : ''}
        </div>
      </div>

      ${mode === 'fridge' ? `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">🧊 ${isEn() ? 'Your Fridge Ingredients' : 'مكونات ثلاجتك المتاحة'}</h3>
          <div style="display:flex;gap:8px;margin-bottom:10px;">
            <input class="input" id="addFridgeIn" placeholder="${isEn() ? 'Type an ingredient (e.g., chicken, eggs, oats)...' : 'أضف مكوناً يدوياً (مثلاً: دجاج، بيض، شوفان، طماطم)...'}">
            <button class="btn btn-primary btn-sm" id="addFridgeBtn" type="button">➕</button>
          </div>
          <div class="chip-row">
            ${Data.FRIDGE_QUICK_ITEMS.map((item) => {
              const txt = L(item);
              const active = fridgeList.includes(txt);
              return `<button class="chip ${active ? 'active' : ''}" data-ftog="${txt}" type="button">${active ? '✓ ' : '+ '}${txt}</button>`;
            }).join('')}
          </div>
          <h4 style="margin:12px 0 8px;">🍲 ${isEn() ? 'Instant Recipe Matches' : 'الوصفات المقترحة فوراً من ثلاجتك'} (${matchedRecipes.length}):</h4>
          <div class="grid-2">
            ${matchedRecipes.map(({ r, hits }) => `
              <div class="stat-box" style="gap:6px;">
                <strong>${L(r.title)}</strong>
                <div class="muted-sm">🔥 ${r.calories} ${t('kcal')} • ✅ ${isEn() ? 'Matches:' : 'المكونات المتوفرة:'} ${hits.join('، ')}</div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-primary btn-sm" data-openrec="${r.id}" type="button">${isEn() ? 'Open Recipe' : 'عرض الوصفة'}</button>
                  <button class="btn btn-emerald btn-sm" data-rlog="${r.id}" type="button">➕ ${t('kcal')}</button>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : mode === 'food' ? `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">🍽️ ${isEn() ? 'Meal Calorie & Macro Estimator' : 'تقدير سعرات وماكروز الوجبة وإضافتها لليوم'}</h3>
          <p class="muted-sm">${isEn() ? 'Select the closest dish after scanning or enter custom values below:' : 'اختر الصنف الأقرب بعد التصوير أو عدّل القيم يدوياً وأضفها مباشرة لسجل اليوم:'}</p>
          <div class="grid-2" style="margin-bottom:12px;">
            ${Data.SCANNER_FOOD_PRESETS.map((p) => `
              <div class="stat-box" style="gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                  <strong>${L(p)}</strong>
                  <span class="verdict-pill ${p.verdict}">${t(p.verdict)}</span>
                </div>
                <div class="muted-sm">🔥 ${p.cal} ${t('kcal')} • P ${p.pro}g • C ${p.carb}g • F ${p.fat}g</div>
                <button class="btn btn-emerald btn-sm" data-logpreset="${p.id}" type="button">➕ ${isEn() ? 'Add to Daily Log' : 'أضف لسجل الأكل اليومي'}</button>
              </div>
            `).join('')}
          </div>
        </div>
      ` : `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">📄 ${isEn() ? 'Save Scanned Product Labels & Notes' : 'تنظيم وحفظ بيانات المنتجات والملصقات والملاحظات'}</h3>
          <form id="scanNoteForm" class="grid-2" style="margin-bottom:14px;">
            <input class="input" id="noteTitleIn" placeholder="${isEn() ? 'Product or Note Title' : 'اسم المنتج أو عنوان الملاحظة'}" required>
            <input class="input" id="noteCatIn" placeholder="${isEn() ? 'Category (Food, Care, Note)' : 'التصنيف (منتج غذائي، عناية، ملاحظة)'}" value="${isEn() ? 'Food Product' : 'منتج غذائي'}">
            <input class="input" id="noteCalIn" type="number" placeholder="${isEn() ? 'Calories (optional)' : 'السعرات الحرارية (اختياري)'}">
            <input class="input" id="noteProIn" type="number" placeholder="${isEn() ? 'Protein g (optional)' : 'البروتين جم (اختياري)'}">
            <textarea class="textarea" id="noteTextIn" style="grid-column:1/-1;" placeholder="${isEn() ? 'Extracted label details, ingredients, or personal notes...' : 'البيانات المستخرجة من الملصق أو الملاحظات القابلة للتعديل...'}" required></textarea>
            <button class="btn btn-primary" type="submit" style="grid-column:1/-1;">💾 ${isEn() ? 'Save Locally (Offline)' : 'حفظ محلياً (أوفلاين)'}</button>
          </form>
          ${(state.scannedNotes || []).map((n) => `
            <div class="stat-box" style="margin-bottom:8px;gap:5px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <strong>📄 ${n.title} <span class="tag">${n.category || ''}</span></strong>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-soft btn-sm" data-nlisten="${n.id}" type="button">${Ico.icon('audio', 15)}</button>
                  <button class="btn btn-danger btn-sm" data-ndel="${n.id}" type="button">✕</button>
                </div>
              </div>
              <div class="muted-sm">${n.text}</div>
              ${n.calories ? `<div class="muted-sm">🔥 ${n.calories} ${t('kcal')} • P ${n.protein || 0}g • ${n.date || ''}</div>` : ''}
            </div>
          `).join('')}
        </div>
      `}
    `;

    el.querySelectorAll('[data-sm]').forEach((b) => (b.onclick = () => { ui.scannerMode = b.dataset.sm; renderScanner(); }));
    document.getElementById('startCamBtn').onclick = async () => {
      try {
        if (ui.cameraStream) ui.cameraStream.getTracks().forEach((tr) => tr.stop());
        ui.scannerImageData = null;
        renderScanner();
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        ui.cameraStream = stream;
        const vid = document.getElementById('liveCamVideo');
        const ph = document.getElementById('camPlaceholder');
        const snap = document.getElementById('snapCamBtn');
        if (vid) { vid.srcObject = stream; vid.style.display = 'block'; }
        if (ph) ph.style.display = 'none';
        if (snap) snap.style.display = 'inline-flex';
      } catch (_) {
        showToast(isEn() ? 'Camera permission unavailable — use Upload Image instead.' : 'الكاميرا غير متاحة حالياً — يمكنك رفع صورة من الجهاز مباشرة.');
      }
    };
    const snapBtn = document.getElementById('snapCamBtn');
    if (snapBtn) snapBtn.onclick = () => {
      const vid = document.getElementById('liveCamVideo');
      if (!vid || !vid.videoWidth) return;
      const c = document.createElement('canvas');
      c.width = vid.videoWidth;
      c.height = vid.videoHeight;
      c.getContext('2d').drawImage(vid, 0, 0);
      ui.scannerImageData = c.toDataURL('image/jpeg', 0.85);
      if (ui.cameraStream) { ui.cameraStream.getTracks().forEach((tr) => tr.stop()); ui.cameraStream = null; }
      beep(800, 100);
      renderScanner();
    };
    document.getElementById('uploadScanImg').onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { ui.scannerImageData = reader.result; renderScanner(); };
      reader.readAsDataURL(file);
    };
    const enhBtn = document.getElementById('toggleEnhanceBtn');
    if (enhBtn) enhBtn.onclick = () => { ui.scannerEnhanced = !ui.scannerEnhanced; renderScanner(); };
    const clrBtn = document.getElementById('clearScanImgBtn');
    if (clrBtn) clrBtn.onclick = () => { ui.scannerImageData = null; ui.scannerEnhanced = false; renderScanner(); };

    // Fridge events
    const addFridgeBtn = document.getElementById('addFridgeBtn');
    if (addFridgeBtn) addFridgeBtn.onclick = () => {
      const val = document.getElementById('addFridgeIn').value.trim();
      if (val && !state.fridgeItems.includes(val)) { state.fridgeItems.push(val); saveState(); renderScanner(); }
    };
    el.querySelectorAll('[data-ftog]').forEach((b) => (b.onclick = () => {
      const txt = b.dataset.ftog;
      const idx = state.fridgeItems.indexOf(txt);
      if (idx >= 0) state.fridgeItems.splice(idx, 1); else state.fridgeItems.push(txt);
      saveState();
      renderScanner();
    }));
    el.querySelectorAll('[data-openrec]').forEach((b) => (b.onclick = () => {
      ui.openRecipes.add(b.dataset.openrec);
      ui.recipeCuisine = 'all';
      ui.recipeMeal = 'all';
      ui.recipePop = 'all';
      ui.recipeSearch = '';
      navigate('recipes');
    }));
    el.querySelectorAll('[data-rlog]').forEach((b) => (b.onclick = () => {
      const r = RECIPES.find((x) => x.id === b.dataset.rlog);
      if (r) addMealToLog(L(r.title), r.calories, r.protein, r.carbs, r.fat);
    }));

    // Food preset events
    el.querySelectorAll('[data-logpreset]').forEach((b) => (b.onclick = () => {
      const p = Data.SCANNER_FOOD_PRESETS.find((x) => x.id === b.dataset.logpreset);
      if (p) addMealToLog(L(p), p.cal, p.pro, p.carb, p.fat);
    }));

    // Notes events
    const noteForm = document.getElementById('scanNoteForm');
    if (noteForm) noteForm.onsubmit = (e) => {
      e.preventDefault();
      state.scannedNotes.unshift({
        id: 'n_' + Date.now(),
        title: document.getElementById('noteTitleIn').value.trim(),
        category: document.getElementById('noteCatIn').value.trim(),
        calories: Number(document.getElementById('noteCalIn').value) || 0,
        protein: Number(document.getElementById('noteProIn').value) || 0,
        text: document.getElementById('noteTextIn').value.trim(),
        date: new Date().toISOString().slice(0, 10)
      });
      saveState();
      showToast(isEn() ? 'Saved offline!' : 'تم الحفظ محلياً بنجاح!');
      renderScanner();
    };
    el.querySelectorAll('[data-ndel]').forEach((b) => (b.onclick = () => {
      state.scannedNotes = state.scannedNotes.filter((n) => n.id !== b.dataset.ndel);
      saveState();
      renderScanner();
    }));
    el.querySelectorAll('[data-nlisten]').forEach((b) => (b.onclick = () => {
      const n = state.scannedNotes.find((x) => x.id === b.dataset.nlisten);
      if (n) speakText(n.title, `${n.title}. ${n.text}`);
    }));
  }

  // ==================== 6. ADVANCED 4-MODE CALCULATOR ====================
  function renderCalculator() {
    const el = document.getElementById('view-calculator');
    const p = state.profile;
    const bmr = p.gender === 'female'
      ? Math.round(10 * p.weight + 6.25 * p.height - 5 * p.age - 161)
      : Math.round(10 * p.weight + 6.25 * p.height - 5 * p.age + 5);
    const tdee = Math.round(bmr * (Number(p.activity) || 1.55));
    const targetCal = p.goal === 'lose' ? Math.max(1200, tdee - 400) : p.goal === 'gain' ? tdee + 350 : tdee;
    const proteinG = Math.round(p.weight * (p.goal === 'gain' ? 2.0 : 1.7));
    const fatG = Math.round((targetCal * 0.25) / 9);
    const carbsG = Math.max(50, Math.round((targetCal - proteinG * 4 - fatG * 9) / 4));
    const fiberG = Math.round((targetCal / 1000) * 14);
    const bmi = Number((p.weight / Math.pow(p.height / 100, 2)).toFixed(1));
    const waterL = Number((p.weight * 0.035).toFixed(1));
    const waterCups = Math.max(6, Math.round(waterL * 4));
    const bmiStatus = bmi < 18.5
      ? (isEn() ? 'Underweight' : 'نحافة')
      : bmi < 25 ? (isEn() ? 'Healthy Weight' : 'وزن مثالي وصحي')
      : bmi < 30 ? (isEn() ? 'Overweight' : 'زيادة وزن بسيطة')
      : (isEn() ? 'Obese — Healthy Deficit Advised' : 'سمنة — يُنصح بنظام متدرج');

    el.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge('calculator', 'amber', 'sm')} ${isEn() ? 'Advanced 4-Mode Calculator' : 'الحاسبة المتطورة (4 أوضاع ذكية)'}</h2>
        </div>
        <div class="chip-row" style="margin-bottom:0;">
          <button class="chip ${ui.calcMode === 'macros' ? 'active' : ''}" data-cm="macros" type="button">🔥 ${isEn() ? 'Calories & Macros' : 'السعرات والماكروز'}</button>
          <button class="chip ${ui.calcMode === 'bmi' ? 'active' : ''}" data-cm="bmi" type="button">⚖️ ${isEn() ? 'BMI, BMR & Water' : 'BMI و BMR والماء'}</button>
          <button class="chip ${ui.calcMode === 'kitchen' ? 'active' : ''}" data-cm="kitchen" type="button">🥄 ${isEn() ? 'Kitchen & Servings' : 'المطبخ والمقادير'}</button>
          <button class="chip ${ui.calcMode === 'quick' ? 'active' : ''}" data-cm="quick" type="button">🧮 ${isEn() ? 'Quick Calc' : 'حاسبة سريعة'}</button>
        </div>
      </div>

      ${(ui.calcMode === 'macros' || ui.calcMode === 'bmi') ? `
        <div class="card">
          <div class="grid-3" style="margin-bottom:14px;">
            <div><label class="muted-sm">${isEn() ? 'Gender' : 'النوع'}</label><select class="select" id="cGender"><option value="male" ${p.gender === 'male' ? 'selected' : ''}>${isEn() ? 'Male' : 'ذكر'}</option><option value="female" ${p.gender === 'female' ? 'selected' : ''}>${isEn() ? 'Female' : 'أنثى'}</option></select></div>
            <div><label class="muted-sm">${isEn() ? 'Age' : 'العمر'}</label><input class="input" id="cAge" type="number" value="${p.age}" min="12" max="95"></div>
            <div><label class="muted-sm">${isEn() ? 'Weight (kg)' : 'الوزن (كجم)'}</label><input class="input" id="cWeight" type="number" value="${p.weight}" min="30" max="220"></div>
            <div><label class="muted-sm">${isEn() ? 'Height (cm)' : 'الطول (سم)'}</label><input class="input" id="cHeight" type="number" value="${p.height}" min="120" max="230"></div>
            <div><label class="muted-sm">${isEn() ? 'Activity' : 'النشاط'}</label><select class="select" id="cAct"><option value="1.2" ${p.activity == 1.2 ? 'selected' : ''}>${isEn() ? 'Sedentary' : 'خامل'}</option><option value="1.375" ${p.activity == 1.375 ? 'selected' : ''}>${isEn() ? 'Light (1-3d)' : 'خفيف'}</option><option value="1.55" ${p.activity == 1.55 ? 'selected' : ''}>${isEn() ? 'Moderate (3-5d)' : 'متوسط'}</option><option value="1.725" ${p.activity == 1.725 ? 'selected' : ''}>${isEn() ? 'Active (6-7d)' : 'نشيط'}</option></select></div>
            <div><label class="muted-sm">${isEn() ? 'Goal' : 'الهدف'}</label><select class="select" id="cGoal"><option value="lose" ${p.goal === 'lose' ? 'selected' : ''}>${isEn() ? 'Fat Loss' : 'إنقاص الوزن'}</option><option value="maintain" ${p.goal === 'maintain' ? 'selected' : ''}>${isEn() ? 'Maintain' : 'تثبيت الوزن'}</option><option value="gain" ${p.goal === 'gain' ? 'selected' : ''}>${isEn() ? 'Muscle Gain' : 'بناء العضل'}</option></select></div>
          </div>

          ${ui.calcMode === 'macros' ? `
            <div class="grid-4" style="margin-bottom:12px;">
              <div class="stat-box"><span class="val">${targetCal}</span><span class="lbl">🔥 ${t('kcal')}/${isEn() ? 'day' : 'يوم'}</span></div>
              <div class="stat-box"><span class="val">${proteinG}g</span><span class="lbl">🥩 ${t('protein')}</span></div>
              <div class="stat-box"><span class="val">${carbsG}g</span><span class="lbl">🌾 ${t('carbs')}</span></div>
              <div class="stat-box"><span class="val">${fatG}g • ${fiberG}g</span><span class="lbl">🥑 ${t('fat')} • ${t('fiber')}</span></div>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <button class="btn btn-primary btn-sm" id="applyTargetsBtn" type="button">✅ ${isEn() ? 'Save as My Daily Goal' : 'اعتماد كهدفي اليومي'}</button>
              <button class="btn btn-soft btn-sm" id="calcListenBtn" type="button">${Ico.icon('audio', 16)} ${t('listen')}</button>
            </div>
          ` : `
            <div class="grid-4" style="margin-bottom:12px;">
              <div class="stat-box"><span class="val">${bmi}</span><span class="lbl">⚖️ BMI (${bmiStatus})</span></div>
              <div class="stat-box"><span class="val">${bmr}</span><span class="lbl">🔥 BMR (${isEn() ? 'Base' : 'أساسي'})</span></div>
              <div class="stat-box"><span class="val">${tdee}</span><span class="lbl">⚡ TDEE (${isEn() ? 'Daily' : 'يومي'})</span></div>
              <div class="stat-box"><span class="val">${waterL}L (${waterCups})</span><span class="lbl">💧 ${isEn() ? 'Daily Water' : 'احتياج الماء'}</span></div>
            </div>
            <button class="btn btn-soft btn-sm" id="bmiListenBtn" type="button">${Ico.icon('audio', 16)} ${t('listen')}</button>
          `}
        </div>
      ` : ui.calcMode === 'kitchen' ? `
        <div class="grid-2">
          <div class="card">
            <h3 class="card-title" style="margin-bottom:10px;">🥄 ${isEn() ? 'Kitchen Unit Converter' : 'تحويل وحدات المطبخ'}</h3>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <input class="input" id="kVal" type="number" value="1" step="0.5">
              <select class="select" id="kUnit">
                <option value="cup_ml">${isEn() ? 'Cups → Milliliters (ml)' : 'كوب → ملليلتر (مل)'}</option>
                <option value="cup_g">${isEn() ? 'Cups Flour → Grams (g)' : 'كوب دقيق → جرام (جم)'}</option>
                <option value="tbsp_ml">${isEn() ? 'Tablespoons → Milliliters (ml)' : 'ملعقة كبيرة → ملليلتر'}</option>
                <option value="oz_g">${isEn() ? 'Ounces → Grams (g)' : 'أونصة → جرام'}</option>
              </select>
              <div class="stat-box"><span class="val" id="kRes">240 ml</span><span class="lbl">${isEn() ? 'Converted Value' : 'النتيجة المحوّلة'}</span></div>
            </div>
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:10px;">👥 ${isEn() ? 'Recipe Servings Scaler' : 'تعديل كميات الوصفة حسب عدد الأفراد'}</h3>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <input class="input" id="sQty" type="number" value="200" placeholder="${isEn() ? 'Original amount' : 'الكمية الأصلية'}">
              <div style="display:flex;gap:8px;">
                <input class="input" id="sFrom" type="number" value="2" placeholder="${isEn() ? 'Original servings' : 'أفراد الوصفة'}">
                <input class="input" id="sTo" type="number" value="5" placeholder="${isEn() ? 'Desired servings' : 'العدد المطلوب'}">
              </div>
              <div class="stat-box"><span class="val" id="sRes">500</span><span class="lbl">${isEn() ? 'Adjusted Quantity' : 'الكمية المطلوبة الجديدة'}</span></div>
            </div>
          </div>
        </div>
      ` : `
        <div class="card" style="max-width:360px;margin:0 auto;">
          <input class="input" id="qDisp" value="${ui.quickExpr || '0'}" readonly style="text-align:end;font-size:1.45rem;font-weight:900;margin-bottom:10px;">
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;">
            ${['7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+','C','⌫'].map((k) => `<button class="btn ${k === '=' ? 'btn-primary' : k === 'C' ? 'btn-danger' : 'btn-soft'}" data-qk="${k}" type="button">${k}</button>`).join('')}
          </div>
        </div>
      `}
    `;

    el.querySelectorAll('[data-cm]').forEach((b) => (b.onclick = () => { ui.calcMode = b.dataset.cm; renderCalculator(); }));
    const syncProfile = () => {
      state.profile.gender = document.getElementById('cGender').value;
      state.profile.age = Number(document.getElementById('cAge').value) || 28;
      state.profile.weight = Number(document.getElementById('cWeight').value) || 75;
      state.profile.height = Number(document.getElementById('cHeight').value) || 175;
      state.profile.activity = Number(document.getElementById('cAct').value) || 1.55;
      state.profile.goal = document.getElementById('cGoal').value;
      saveState();
      renderCalculator();
    };
    ['cGender', 'cAge', 'cWeight', 'cHeight', 'cAct', 'cGoal'].forEach((id) => {
      const node = document.getElementById(id);
      if (node) node.onchange = syncProfile;
    });
    const applyBtn = document.getElementById('applyTargetsBtn');
    if (applyBtn) applyBtn.onclick = () => {
      state.settings.dailyCalorieTarget = targetCal;
      state.settings.dailyWaterTarget = waterCups;
      saveState();
      showToast(isEn() ? `Daily goal updated to ${targetCal} kcal!` : `تم اعتماد هدفك اليومي: ${targetCal} سعرة و${waterCups} أكواب ماء!`);
    };
    const cLis = document.getElementById('calcListenBtn');
    if (cLis) cLis.onclick = () => speakText(isEn() ? 'Calories & Macros' : 'ملخص السعرات والماكروز', isEn()
      ? `Your daily target is ${targetCal} calories: ${proteinG} grams protein, ${carbsG} grams carbs, ${fatG} grams fat, and ${fiberG} grams fiber.`
      : `احتياجك اليومي هو ${targetCal} سعرة حرارية، تشمل ${proteinG} جرام بروتين، و${carbsG} جرام كربوهيدرات، و${fatG} جرام دهون، و${fiberG} جرام ألياف.`);
    const bLis = document.getElementById('bmiListenBtn');
    if (bLis) bLis.onclick = () => speakText('BMI & BMR', isEn()
      ? `Your BMI is ${bmi}, which is ${bmiStatus}. Basal burn is ${bmr} calories, daily burn is ${tdee} calories, and recommended water is ${waterL} liters.`
      : `مؤشر كتلة الجسم لديك هو ${bmi}، التصنيف ${bmiStatus}. معدل الحرق الأساسي ${bmr} سعرة، والحرق اليومي ${tdee} سعرة، واحتياج الماء ${waterL} لتر يومياً.`);

    // Kitchen converters
    const updKitchen = () => {
      const v = Number(document.getElementById('kVal').value) || 0;
      const u = document.getElementById('kUnit').value;
      const map = { cup_ml: [240, 'ml'], cup_g: [125, 'g'], tbsp_ml: [15, 'ml'], oz_g: [28.35, 'g'] };
      const [mul, suf] = map[u];
      document.getElementById('kRes').textContent = `${Number((v * mul).toFixed(1))} ${suf}`;
    };
    const updScale = () => {
      const q = Number(document.getElementById('sQty').value) || 0;
      const f = Math.max(1, Number(document.getElementById('sFrom').value) || 1);
      const t2 = Math.max(1, Number(document.getElementById('sTo').value) || 1);
      document.getElementById('sRes').textContent = Number(((q / f) * t2).toFixed(1));
    };
    if (document.getElementById('kVal')) { document.getElementById('kVal').oninput = updKitchen; document.getElementById('kUnit').onchange = updKitchen; }
    if (document.getElementById('sQty')) { ['sQty', 'sFrom', 'sTo'].forEach((id) => (document.getElementById(id).oninput = updScale)); }

    // Quick calc
    el.querySelectorAll('[data-qk]').forEach((b) => (b.onclick = () => {
      const k = b.dataset.qk;
      if (k === 'C') ui.quickExpr = '';
      else if (k === '⌫') ui.quickExpr = ui.quickExpr.slice(0, -1);
      else if (k === '=') {
        try {
          if (/^[0-9+\-*/.() ]+$/.test(ui.quickExpr)) {
            ui.quickExpr = String(Number(Function('"use strict";return (' + ui.quickExpr + ')')().toFixed(4)));
          }
        } catch (_) { ui.quickExpr = 'Error'; }
      } else {
        if (ui.quickExpr === 'Error') ui.quickExpr = '';
        ui.quickExpr += k;
      }
      const disp = document.getElementById('qDisp');
      if (disp) disp.value = ui.quickExpr || '0';
    }));
  }

  // ==================== 7. FITNESS, HEALTH, ACTIVITY & SLEEP ====================
  function renderFitness() {
    const el = document.getElementById('view-fitness');
    el.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge('fitness', 'orange', 'sm')} ${isEn() ? 'Home Workouts, Stretching & Sleep' : 'الرياضة والصحة والجسم (تمارين منزلية بدون معدات)'}</h2>
        </div>
        <div class="grid-3">
          <div><label class="muted-sm">🏃‍♂️ ${isEn() ? 'Workout Minutes Today' : 'دقائق الرياضة اليوم'}</label><input class="input" id="fitMinIn" type="number" value="${state.dailyLog.workoutMinutes || 0}"></div>
          <div><label class="muted-sm">👟 ${isEn() ? 'Daily Steps' : 'الخطوات اليومية'}</label><input class="input" id="fitStepsIn" type="number" value="${state.dailyLog.steps || 0}"></div>
          <div><label class="muted-sm">🌙 ${isEn() ? 'Sleep Hours' : 'ساعات النوم'}</label><input class="input" id="fitSleepIn" type="number" step="0.5" value="${state.dailyLog.sleepHours || 7.5}"></div>
        </div>
        <button class="btn btn-primary btn-sm" id="saveFitBtn" type="button" style="margin-top:10px;">💾 ${isEn() ? 'Save Activity & Sleep' : 'حفظ النشاط والنوم'}</button>
      </div>

      ${ui.workoutActiveId ? `
        <div class="timer-box" style="margin-bottom:16px;">
          <div style="font-weight:800;margin-bottom:4px;">⏱️ ${L(Data.WORKOUTS.find((w) => w.id === ui.workoutActiveId).name)}</div>
          <div class="timer-digits" id="workoutTimerDisp">${formatSec(ui.workoutTimerSec)}</div>
          <div style="display:flex;justify-content:center;gap:8px;margin-top:10px;">
            <button class="btn btn-danger btn-sm" id="stopWorkoutBtn" type="button">⏹️ ${isEn() ? 'Finish & Log' : 'إنهاء وتسجيل'}</button>
          </div>
        </div>
      ` : ''}

      <div class="grid-2">
        ${Data.WORKOUTS.map((w) => `
          <article class="card" style="margin:0;">
            <div class="card-head">
              <h3 style="margin:0;font-size:1.02rem;font-weight:900;">${L(w.name)}</h3>
              <span class="tag tag-cal">🔥 ${w.caloriesBurn} ${t('kcal')}</span>
            </div>
            <div class="muted-sm" style="margin-bottom:8px;">🎯 ${L(w.level)} • ⏱️ ${Math.round(w.durationSec / 60)} ${t('mins')}</div>
            <ol class="recipe-list" style="margin-bottom:12px;">
              ${w.exercises.map((ex) => `<li>${L(ex)}</li>`).join('')}
            </ol>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              <button class="btn btn-primary btn-sm" data-wstart="${w.id}" type="button">▶️ ${isEn() ? 'Start Timer' : 'ابدأ المؤقت'}</button>
              <button class="btn btn-soft btn-sm" data-wlisten="${w.id}" type="button">${Ico.icon('audio', 16)} ${t('listen')}</button>
            </div>
          </article>
        `).join('')}
      </div>
    `;

    document.getElementById('saveFitBtn').onclick = () => {
      state.dailyLog.workoutMinutes = Number(document.getElementById('fitMinIn').value) || 0;
      state.dailyLog.steps = Number(document.getElementById('fitStepsIn').value) || 0;
      state.dailyLog.sleepHours = Number(document.getElementById('fitSleepIn').value) || 7.5;
      saveState();
      showToast(isEn() ? 'Activity & sleep saved!' : 'تم حفظ سجل النشاط والنوم بنجاح!');
    };
    el.querySelectorAll('[data-wstart]').forEach((b) => (b.onclick = () => {
      const w = Data.WORKOUTS.find((x) => x.id === b.dataset.wstart);
      if (!w) return;
      clearInterval(ui.workoutInterval);
      ui.workoutActiveId = w.id;
      ui.workoutTimerSec = w.durationSec;
      beep(720, 120);
      renderFitness();
      ui.workoutInterval = setInterval(() => {
        ui.workoutTimerSec--;
        const d = document.getElementById('workoutTimerDisp');
        if (d) d.textContent = formatSec(Math.max(0, ui.workoutTimerSec));
        if (ui.workoutTimerSec <= 0) finishWorkout(w);
      }, 1000);
    }));
    const stopW = document.getElementById('stopWorkoutBtn');
    if (stopW) stopW.onclick = () => {
      const w = Data.WORKOUTS.find((x) => x.id === ui.workoutActiveId);
      finishWorkout(w);
    };
    el.querySelectorAll('[data-wlisten]').forEach((b) => (b.onclick = () => {
      const w = Data.WORKOUTS.find((x) => x.id === b.dataset.wlisten);
      if (!w) return;
      speakText(L(w.name), `${L(w.name)}. ${w.exercises.map((e) => L(e)).join('. ')}`);
    }));
  }

  function finishWorkout(w) {
    clearInterval(ui.workoutInterval);
    if (w) {
      const mins = Math.max(1, Math.round((w.durationSec - Math.max(0, ui.workoutTimerSec)) / 60));
      state.dailyLog.workoutMinutes = (state.dailyLog.workoutMinutes || 0) + mins;
      saveState();
      beep(880, 260);
      showToast(isEn() ? `Great job! +${mins} min logged!` : `أحسنت! تمت إضافة ${mins} دقيقة لسجل الرياضة!`);
    }
    ui.workoutActiveId = null;
    if (currentView === 'fitness') renderFitness();
  }

  // ==================== 8. SKINCARE, BODY CARE, HYGIENE & DENTAL ====================
  function renderSkincare() {
    const el = document.getElementById('view-skincare');
    const st = state.profile.skinType || 'combination';
    const routine = Data.SKINCARE_ROUTINES[st] || Data.SKINCARE_ROUTINES.combination;
    const allSteps = [...routine.am, ...routine.pm];
    const doneCount = allSteps.filter((x) => state.checklists[x.id]).length;

    el.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge('skincare', 'emerald', 'sm')} ${isEn() ? 'Skincare Routines (AM & PM)' : 'العناية بالبشرة (روتين صباحي ومسائي)'}</h2>
          <span class="tag tag-pro">${doneCount} / ${allSteps.length}</span>
        </div>
        <div class="chip-row">
          ${Object.keys(Data.SKINCARE_ROUTINES).map((k) => `<button class="chip ${st === k ? 'active' : ''}" data-skin="${k}" type="button">${L(Data.SKINCARE_ROUTINES[k].label)}</button>`).join('')}
        </div>
        <button class="btn btn-soft btn-sm" id="skinListenBtn" type="button">${Ico.icon('audio', 16)} ${t('listen')}</button>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">☀️ ${isEn() ? 'Morning Routine' : 'الروتين الصباحي'}</h3>
          ${routine.am.map((item) => renderCheckRow(item)).join('')}
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">🌙 ${isEn() ? 'Evening Routine' : 'الروتين المسائي'}</h3>
          ${routine.pm.map((item) => renderCheckRow(item)).join('')}
        </div>
      </div>
    `;

    el.querySelectorAll('[data-skin]').forEach((b) => (b.onclick = () => { state.profile.skinType = b.dataset.skin; saveState(); renderSkincare(); }));
    bindChecklistEvents(el, renderSkincare);
    document.getElementById('skinListenBtn').onclick = () => {
      const txt = isEn()
        ? `Skincare routine for ${L(routine.label)}. Morning: ${routine.am.map((x) => x.en).join('. ')}. Evening: ${routine.pm.map((x) => x.en).join('. ')}.`
        : `روتين العناية بـ${L(routine.label)}. صباحاً: ${routine.am.map((x) => x.ar).join('. ')}. مساءً: ${routine.pm.map((x) => x.ar).join('. ')}.`;
      speakText(L(routine.label), txt);
    };
  }

  function renderCheckRow(item) {
    const checked = !!state.checklists[item.id];
    return `
      <label class="check-item ${checked ? 'done' : ''}">
        <input type="checkbox" class="chk-lg" data-chk="${item.id}" ${checked ? 'checked' : ''}>
        <span>${L(item)}</span>
      </label>
    `;
  }

  function bindChecklistEvents(root, rerender) {
    root.querySelectorAll('[data-chk]').forEach((inp) => (inp.onchange = () => {
      state.checklists[inp.dataset.chk] = inp.checked;
      saveState();
      if (inp.checked) beep(760, 80);
      rerender();
    }));
  }

  function renderCareChecklist(viewKey, items, icoName, tone, title, sub) {
    const el = document.getElementById('view-' + viewKey);
    const done = items.filter((i) => state.checklists[i.id]).length;
    const am = items.filter((i) => i.period === 'am');
    const pm = items.filter((i) => i.period === 'pm');
    const wk = items.filter((i) => i.period === 'weekly');

    el.innerHTML = `
      <div class="card">
        <div class="card-head">
          <h2 class="card-title">${Ico.badge(icoName, tone, 'sm')} ${title}</h2>
          <span class="tag tag-pro">${done} / ${items.length}</span>
        </div>
        <p class="muted-sm" style="margin:0 0 10px;">${sub}</p>
        <div class="progress-bar" style="margin-bottom:10px;"><div class="progress-fill" style="width:${Math.round((done / items.length) * 100)}%"></div></div>
        <button class="btn btn-soft btn-sm" id="careListenBtn_${viewKey}" type="button">${Ico.icon('audio', 16)} ${t('listen')}</button>
      </div>
      <div class="grid-3">
        <div class="card"><h3 class="card-title" style="margin-bottom:10px;">☀️ ${isEn() ? 'Morning' : 'صباحاً'}</h3>${am.map(renderCheckRow).join('')}</div>
        <div class="card"><h3 class="card-title" style="margin-bottom:10px;">🌙 ${isEn() ? 'Evening' : 'مساءً'}</h3>${pm.map(renderCheckRow).join('')}</div>
        <div class="card"><h3 class="card-title" style="margin-bottom:10px;">📅 ${isEn() ? 'Weekly' : 'أسبوعياً'}</h3>${wk.map(renderCheckRow).join('')}</div>
      </div>
    `;
    bindChecklistEvents(el, () => renderCareChecklist(viewKey, items, icoName, tone, title, sub));
    document.getElementById('careListenBtn_' + viewKey).onclick = () => {
      speakText(title, items.map((x) => L(x)).join('. '));
    };
  }

  function renderDental() {
    const el = document.getElementById('view-dental');
    const items = Data.DENTAL_ITEMS;
    const done = items.filter((i) => state.checklists[i.id]).length;
    const quad = ui.dentalSec > 90 ? (isEn() ? '1/4 Upper Right' : 'الربع 1: الفك العلوي يمين')
      : ui.dentalSec > 60 ? (isEn() ? '2/4 Upper Left' : 'الربع 2: الفك العلوي يسار')
      : ui.dentalSec > 30 ? (isEn() ? '3/4 Lower Left' : 'الربع 3: الفك السفلي يسار')
      : (isEn() ? '4/4 Lower Right' : 'الربع 4: الفك السفلي يمين');

    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-head">
            <h2 class="card-title">${Ico.badge('dental', 'teal', 'sm')} ${isEn() ? 'Smart 2-Minute Brushing Timer' : 'مؤقت تفريش الأسنان الذكي (دقيقتان)'}</h2>
          </div>
          <div class="timer-box">
            <div class="timer-digits" id="dentalDigits">${formatSec(ui.dentalSec)}</div>
            <div class="muted-sm" id="dentalQuad" style="font-weight:800;margin:6px 0 12px;">🦷 ${quad}</div>
            <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="dentalStartBtn" type="button">▶️ ${isEn() ? 'Start' : 'ابدأ التفريش'}</button>
              <button class="btn btn-soft btn-sm" id="dentalResetBtn" type="button">↺ ${isEn() ? 'Reset' : 'إعادة'}</button>
              <button class="btn btn-outline btn-sm" id="dentalListenBtn" type="button">${Ico.icon('audio', 16)} ${t('listen')}</button>
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">🦷 ${isEn() ? 'Daily Oral Care Routine' : 'روتين نظافة الأسنان والفم'}</h3>
            <span class="tag tag-pro">${done} / ${items.length}</span>
          </div>
          ${items.map(renderCheckRow).join('')}
        </div>
      </div>
    `;

    bindChecklistEvents(el, renderDental);
    document.getElementById('dentalStartBtn').onclick = () => {
      if (ui.dentalInterval) { clearInterval(ui.dentalInterval); ui.dentalInterval = null; return; }
      beep(700, 100);
      ui.dentalInterval = setInterval(() => {
        ui.dentalSec--;
        if (ui.dentalSec === 90 || ui.dentalSec === 60 || ui.dentalSec === 30) beep(840, 140);
        const dig = document.getElementById('dentalDigits');
        if (dig) dig.textContent = formatSec(Math.max(0, ui.dentalSec));
        if (ui.dentalSec <= 0) {
          clearInterval(ui.dentalInterval);
          ui.dentalInterval = null;
          ui.dentalSec = 120;
          beep(920, 320);
          showToast(isEn() ? '2 minutes complete! Great smile 🦷✨' : 'اكتملت الدقيقتان! ابتسامة صحية رائعة 🦷✨');
          if (currentView === 'dental') renderDental();
        }
      }, 1000);
    };
    document.getElementById('dentalResetBtn').onclick = () => {
      clearInterval(ui.dentalInterval);
      ui.dentalInterval = null;
      ui.dentalSec = 120;
      renderDental();
    };
    document.getElementById('dentalListenBtn').onclick = () => {
      speakText(isEn() ? 'Dental Care Routine' : 'روتين نظافة الأسنان', items.map((x) => L(x)).join('. '));
    };
  }

  // ==================== GLOBAL EVENTS & BOOTSTRAP ====================
  function bindGlobalEvents() {
    // Navigation delegation
    document.addEventListener('click', (e) => {
      const navEl = e.target.closest('[data-nav]');
      if (navEl) {
        navigate(navEl.getAttribute('data-nav'));
        return;
      }
      const dropTrigger = e.target.closest('.dropdown > .dropdown-trigger');
      if (dropTrigger) {
        const drop = dropTrigger.parentElement;
        const wasOpen = drop.classList.contains('open');
        closeAllDropdowns();
        if (!wasOpen) {
          drop.classList.add('open');
          dropTrigger.setAttribute('aria-expanded', 'true');
        }
        return;
      }
      if (!e.target.closest('.dropdown')) closeAllDropdowns();
    });

    // Accordion drawer groups
    document.querySelectorAll('.acc-trigger').forEach((btn) => {
      btn.onclick = () => btn.parentElement.classList.toggle('open');
    });

    // Drawer open/close
    document.getElementById('openDrawerBtn').onclick = openDrawer;
    document.getElementById('closeDrawerBtn').onclick = closeDrawer;
    document.getElementById('drawerBackdrop').onclick = closeDrawer;

    // Settings Modal
    const modal = document.getElementById('settingsModal');
    const openSettings = () => { closeDrawer(); modal.classList.add('open'); };
    const closeSettings = () => modal.classList.remove('open');
    document.getElementById('openSettingsBtn').onclick = openSettings;
    document.getElementById('drawerSettingsBtn').onclick = openSettings;
    document.getElementById('closeSettingsBtn').onclick = closeSettings;
    modal.onclick = (e) => { if (e.target === modal) closeSettings(); };

    // Quick Lang & Theme
    document.getElementById('quickLangBtn').onclick = () => {
      state.settings.language = state.settings.language === 'en' ? 'ar' : 'en';
      saveState();
      applySettingsToDOM();
      renderCurrentView();
    };
    const toggleTheme = () => {
      state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applySettingsToDOM();
    };
    document.getElementById('quickThemeBtn').onclick = toggleTheme;
    document.getElementById('setThemeBtn').onclick = toggleTheme;

    // Settings controls
    document.getElementById('setLangSelect').onchange = (e) => { state.settings.language = e.target.value; saveState(); applySettingsToDOM(); renderCurrentView(); };
    document.getElementById('setFontSize').onchange = (e) => { state.settings.fontSize = e.target.value; saveState(); applySettingsToDOM(); };
    document.getElementById('setHighContrast').onchange = (e) => { state.settings.highContrast = e.target.checked; saveState(); applySettingsToDOM(); };
    document.getElementById('setSoundEnabled').onchange = (e) => { state.settings.soundEnabled = e.target.checked; saveState(); };
    document.getElementById('setSpeechLang').onchange = (e) => { state.settings.speechLang = e.target.value; saveState(); };
    document.getElementById('setSpeechRate').oninput = (e) => {
      state.settings.speechRate = Number(e.target.value);
      document.getElementById('speechRateVal').textContent = state.settings.speechRate.toFixed(1);
      Audio.setSpeed(state.settings.speechRate);
      saveState();
    };
    document.getElementById('setWaterReminders').onchange = (e) => { state.settings.waterReminders = e.target.checked; saveState(); };

    // Backup / Restore / Reset
    document.getElementById('exportBackupBtn').onclick = () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `tawazon-life-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      showToast(isEn() ? 'Backup exported!' : 'تم تصدير النسخة الاحتياطية بنجاح!');
    };
    document.getElementById('importBackupInput').onchange = (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const parsed = JSON.parse(r.result);
          state = Object.assign(Store.getDefaultState(), parsed);
          saveState();
          applySettingsToDOM();
          renderCurrentView();
          showToast(isEn() ? 'Backup restored!' : 'تم استيراد النسخة الاحتياطية بنجاح!');
        } catch (_) {
          showToast(isEn() ? 'Invalid backup file.' : 'ملف النسخة غير صالح.');
        }
      };
      r.readAsText(f);
    };
    document.getElementById('resetDataBtn').onclick = async () => {
      if (!confirm(isEn() ? 'Reset all local data?' : 'هل تريد إعادة ضبط جميع البيانات المحلية؟')) return;
      state = await Store.reset();
      applySettingsToDOM();
      renderCurrentView();
      showToast(isEn() ? 'Data reset.' : 'تمت إعادة ضبط البيانات.');
    };

    // Audio player bar controls
    Audio.setListener((st) => {
      const bar = document.getElementById('audioPlayerBar');
      bar.classList.toggle('active', st.isPlaying);
      document.getElementById('audioBarTitle').textContent = st.title || '';
      document.getElementById('audioBarMeta').textContent = `${st.lang.toUpperCase()} • ${Number(st.rate).toFixed(1)}x`;
      document.getElementById('audioSpeedBtn').textContent = `${Number(st.rate).toFixed(1)}x`;
      document.getElementById('audioPauseBtn').textContent = st.isPaused ? '▶️' : '⏸️';
    });
    document.getElementById('audioPauseBtn').onclick = () => Audio.togglePause();
    document.getElementById('audioStopBtn').onclick = () => Audio.stop();
    document.getElementById('audioSpeedBtn').onclick = () => {
      const speeds = [0.8, 1.0, 1.2, 1.4];
      const cur = Audio.getState().rate;
      const next = speeds[(speeds.findIndex((s) => Math.abs(s - cur) < 0.05) + 1) % speeds.length];
      state.settings.speechRate = next;
      Audio.setSpeed(next);
      saveState();
      applySettingsToDOM();
    };

    // Network online/offline indicator
    const updateNet = () => {
      const el = document.getElementById('netStatus');
      if (!el) return;
      const on = navigator.onLine;
      el.classList.toggle('offline', !on);
      const sp = el.querySelector('span');
      if (sp) sp.textContent = on ? t('online') : t('offline');
    };
    window.addEventListener('online', updateNet);
    window.addEventListener('offline', updateNet);
    updateNet();
  }

  async function init() {
    state = Store.loadSync ? Store.loadSync() : Store.getDefaultState();
    hydrateStaticIcons();
    applySettingsToDOM();
    bindGlobalEvents();

    const hash = (window.location.hash || '').replace('#', '');
    navigate(hash || 'home');

    // Hydrate IndexedDB asynchronously if newer data exists
    Store.load().then((idbState) => {
      if (idbState) {
        state = idbState;
        applySettingsToDOM();
        renderCurrentView();
      }
    }).catch(() => {});

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
