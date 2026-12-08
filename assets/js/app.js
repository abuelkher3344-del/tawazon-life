/* ============================================================
   توازن الحياة بين الأكل الصحي والرياضة — Tawazon Life
   Complete Offline-First SPA Engine (Zero Dependencies)
   ============================================================ */
(function () {
  const DATA = window.TAWAZON_DATA;
  const STORAGE = window.TawazonStorage;

  let state = STORAGE.getDefaultState();
  let currentView = 'home';
  let activeCalcTab = 'macros';
  let activeScanTab = 'fridge';
  let activeRecipeCat = 'الكل';
  let recipeSearch = '';
  let activeRecipeId = null;

  // Timers
  let cookTimer = { sec: 0, running: false, interval: null, label: 'مؤقت الطبخ' };
  let workTimer = { workoutId: 'w1', stepIdx: 0, sec: 60, running: false, interval: null };
  let brushTimer = { sec: 120, running: false, interval: null };

  // Camera state
  let cameraStream = null;
  let capturedImageUrl = '';
  let scanEnhanced = false;

  // Quick calculator state
  let quickExpr = '';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function persist() {
    STORAGE.save(state);
  }

  // ==================== Offline Web Audio Chime & Speech ====================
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

  function speakArabic(text) {
    if (!('speechSynthesis' in window)) {
      toast('النطق الصوتي غير مدعوم في هذا المتصفح');
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ar-SA';
    u.rate = Number(state.settings.speechRate || 1.0);
    window.speechSynthesis.speak(u);
    toast('🔊 جارٍ القراءة الصوتية...');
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

  // ==================== Theme, Font & Settings Application ====================
  function applySettings() {
    const s = state.settings;
    document.documentElement.setAttribute('data-theme', s.theme === 'dark' ? 'dark' : 'light');
    document.documentElement.setAttribute('data-font', s.fontSize || 'normal');
    document.documentElement.setAttribute('data-contrast', s.highContrast ? 'high' : 'normal');

    const metaTheme = $('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', s.theme === 'dark' ? '#0a1412' : '#0f766e');

    const qBtn = $('#quickThemeBtn');
    if (qBtn) qBtn.textContent = s.theme === 'dark' ? '☀️' : '🌙';

    const setThemeBtn = $('#setThemeBtn');
    if (setThemeBtn) setThemeBtn.textContent = s.theme === 'dark' ? '☀️ التبديل للنهاري' : '🌙 التبديل لليلي';

    const setFont = $('#setFontSize');
    if (setFont) setFont.value = s.fontSize || 'normal';
    const setHC = $('#setHighContrast');
    if (setHC) setHC.checked = !!s.highContrast;
    const setSnd = $('#setSoundEnabled');
    if (setSnd) setSnd.checked = !!s.soundEnabled;
    const setSp = $('#setSpeechRate');
    if (setSp) setSp.value = s.speechRate || 1.0;
    const setSpVal = $('#speechRateVal');
    if (setSpVal) setSpVal.textContent = Number(s.speechRate || 1.0).toFixed(1);
    const setWR = $('#setWaterReminders');
    if (setWR) setWR.checked = !!s.waterReminders;
  }

  function toggleTheme() {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applySettings();
    persist();
    playChime(520, 0.1);
    toast(state.settings.theme === 'dark' ? '🌙 تم تفعيل الوضع الليلي المريح للعين' : '☀️ تم تفعيل الوضع النهاري المشرق');
  }

  function updateNetworkBadge() {
    const el = $('#netStatus');
    if (!el) return;
    const online = navigator.onLine;
    el.classList.toggle('offline', !online);
    el.innerHTML = online ? '<i></i><span>أونلاين</span>' : '<i></i><span>أوفلاين جاهز</span>';
  }

  // ==================== Navigation & Dropdowns ====================
  const VALID_VIEWS = ['home', 'recipes', 'nutrition', 'calculator', 'scanner', 'fitness', 'skincare', 'bodycare', 'hygiene', 'dental'];

  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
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

  function openDrawer() {
    $('#mobileDrawer').classList.add('open');
    $('#drawerBackdrop').classList.add('open');
  }
  function closeDrawer() {
    $('#mobileDrawer').classList.remove('open');
    $('#drawerBackdrop').classList.remove('open');
  }

  function openSettings() {
    applySettings();
    $('#settingsModal').classList.add('open');
  }
  function closeSettings() {
    $('#settingsModal').classList.remove('open');
  }

  // ==================== Helpers for Daily Totals ====================
  function getTodayTotals() {
    return state.dailyLog.meals.reduce(
      (acc, m) => {
        acc.cal += Number(m.cal || 0);
        acc.p += Number(m.p || 0);
        acc.c += Number(m.c || 0);
        acc.f += Number(m.f || 0);
        return acc;
      },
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
      time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    });
    persist();
    playChime(740, 0.14);
    toast(`✅ تمت إضافة «${meal.name}» (${Math.round(meal.cal)} سعرة) لسجل اليوم`);
  }

  // ==================== View Dispatcher ====================
  function renderView(view) {
    switch (view) {
      case 'home': return renderHome();
      case 'recipes': return renderRecipes();
      case 'nutrition': return renderNutrition();
      case 'calculator': return renderCalculator();
      case 'scanner': return renderScanner();
      case 'fitness': return renderFitness();
      case 'skincare': return renderCare('skincare', '🌿 العناية بالبشرة', 'روتين صباحي ومسائي متوازن حسب نوع بشرتك مع متابعة يومية.');
      case 'bodycare': return renderCare('bodycare', '🧴 العناية بالجسم', 'جدول ترطيب وتقشير وحماية وعناية متكاملة بالجسم واليدين والقدمين.');
      case 'hygiene': return renderCare('hygiene', '🚿 نظافة الجسم اليومية', 'عادات النظافة الشخصية والانتعاش الصباحي والمسائي وبعد التمرين.');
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
        <div class="badge" style="background:rgba(255,255,255,0.18);color:#fef3c7;margin-bottom:10px;">🌿 توازن يومك في مكان واحد • 100% أوفلاين</div>
        <h1>توازن الحياة بين الأكل الصحي والرياضة</h1>
        <p>تغذية متوازنة، طبخ ووصفات صحية، كاميرا وماسح ضوئي للثلاجة والسعرات، حاسبة متطورة، تمارين منزلية، وعناية شاملة بالبشرة والجسم والأسنان.</p>
        <div class="hero-actions">
          <button class="btn btn-hero-white" type="button" data-nav="scanner">📷 افتح الكاميرا والماسح</button>
          <button class="btn btn-hero-ghost" type="button" data-nav="calculator">🧮 حاسبة السعرات والماكروز</button>
          <button class="btn btn-hero-ghost" type="button" data-nav="recipes">🍲 الطبخ والوصفات</button>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">📊 ملخص توازنك اليوم (${esc(state.dailyLog.date)})</h2>
        <div class="grid-4">
          <div class="stat-box">
            <div class="stat-val">${totals.cal} <small style="font-size:0.75rem">/ ${calTarget}</small></div>
            <div class="stat-lbl">🔥 سعرات اليوم</div>
            <div class="progress-track"><div class="progress-fill" style="width:${calPct}%"></div></div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${water} <small style="font-size:0.75rem">/ ${waterTarget}</small></div>
            <div class="stat-lbl">💧 أكواب الماء</div>
            <div class="progress-track"><div class="progress-fill sky" style="width:${Math.min(100, Math.round((water / waterTarget) * 100))}%"></div></div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${state.dailyLog.workoutMinutes || 0} د</div>
            <div class="stat-lbl">🏃‍♂️ نشاط اليوم</div>
            <div class="progress-track"><div class="progress-fill amber" style="width:${Math.min(100, Math.round(((state.dailyLog.workoutMinutes || 0) / 30) * 100))}%"></div></div>
          </div>
          <div class="stat-box">
            <div class="stat-val">${care.pct}%</div>
            <div class="stat-lbl">✨ روتين العناية (${care.done}/${care.total})</div>
            <div class="progress-track"><div class="progress-fill" style="width:${care.pct}%"></div></div>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
          <button class="btn btn-soft btn-sm" type="button" id="homeAddWaterBtn">💧 +1 كوب ماء سريع</button>
          <button class="btn btn-outline btn-sm" type="button" data-nav="nutrition">🥗 تسجيل وجبة اليوم</button>
          <button class="btn btn-outline btn-sm" type="button" data-nav="fitness">💪 بدء تمرين 10 دقائق</button>
        </div>
      </div>

      <h2 class="card-title" style="margin:6px 2px 12px;">🧭 جميع أقسام وأدوات توازن الحياة</h2>
      <div class="grid-4">
        <button class="feature-tile" type="button" data-nav="scanner">
          <div class="tile-ico amber">📷</div>
          <h3>الكاميرا والماسح الضوئي</h3>
          <p>مسح الثلاجة للوصفات، مسح الأكل والسعرات، ومسح المنتجات والملاحظات.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="calculator">
          <div class="tile-ico">🧮</div>
          <h3>الحاسبة المتطورة</h3>
          <p>السعرات والماكروز، BMI و BMR والماء، حاسبة المطبخ والمقادير، وحاسبة سريعة.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="recipes">
          <div class="tile-ico emerald">🍲</div>
          <h3>الطبخ والوصفات الصحية</h3>
          <p>وصفات منزلية بالخطوات والمقادير ومؤقت طبخ ذكي وقراءة صوتية.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="nutrition">
          <div class="tile-ico">🥗</div>
          <h3>نظام الأكل الصحي</h3>
          <p>جدول وجبات أسبوعي (7 أيام) + متابعة السعرات وشرب الماء اليومي.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="fitness">
          <div class="tile-ico amber">🏃‍♂️</div>
          <h3>الرياضة والصحة والجسم</h3>
          <p>تمارين منزلية بدون معدات وإطالة بمؤقت + متابعة النشاط والنوم.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="skincare">
          <div class="tile-ico emerald">🌿</div>
          <h3>العناية بالبشرة</h3>
          <p>روتين صباحي ومسائي مخصص لنوع بشرتك بمتابعة يومية سهلة.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="bodycare">
          <div class="tile-ico sky">🧴</div>
          <h3>العناية بالجسم</h3>
          <p>ترطيب وتقشير وحماية وعناية متكاملة بالجسم واليدين والقدمين.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="hygiene">
          <div class="tile-ico">🚿</div>
          <h3>نظافة الجسم</h3>
          <p>جداول الانتعاش والنظافة الصباحية والمسائية وبعد التمرين.</p>
        </button>
        <button class="feature-tile" type="button" data-nav="dental">
          <div class="tile-ico sky">🦷</div>
          <h3>نظافة الأسنان والفم</h3>
          <p>مؤقت تفريش ذكي لمدة دقيقتين (30 ثانية لكل ربع) + روتين العناية.</p>
        </button>
      </div>
    `;

    $('#homeAddWaterBtn').addEventListener('click', () => {
      state.dailyLog.waterCups = Math.min(20, (state.dailyLog.waterCups || 0) + 1);
      persist();
      playChime(820, 0.12);
      toast(`💧 أحسنت! شربت ${state.dailyLog.waterCups} أكواب ماء اليوم`);
      renderHome();
    });
  }

  // ==================== 2. RECIPES & COOKING ====================
  function renderRecipes() {
    const cats = ['الكل', 'فطور', 'غداء', 'عشاء', 'سناك', 'مشروبات', 'المفضلة'];
    const filtered = DATA.recipes.filter((r) => {
      const catOk = activeRecipeCat === 'الكل'
        || (activeRecipeCat === 'المفضلة' ? state.favorites.includes(r.id) : r.cat === activeRecipeCat);
      const q = recipeSearch.trim().toLowerCase();
      const searchOk = !q || r.title.toLowerCase().includes(q) || r.tags.some((t) => t.toLowerCase().includes(q));
      return catOk && searchOk;
    });

    const selected = DATA.recipes.find((r) => r.id === activeRecipeId);

    $('#view-recipes').innerHTML = `
      <div class="card">
        <h2 class="card-title">🍲 الطبخ والوصفات الصحية المنزلية</h2>
        <p class="card-sub">وصفات عربية وصحية متوازنة بالسعرات والماكروز والخطوات ومؤقت طبخ مدمج.</p>

        <div class="timer-box">
          <div style="font-weight:800;font-size:0.9rem;">⏱️ ${esc(cookTimer.label)}</div>
          <div class="timer-clock" id="cookClock">${formatMMSS(cookTimer.sec)}</div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
            <button class="btn btn-soft btn-sm" type="button" data-cook-set="300">5 د</button>
            <button class="btn btn-soft btn-sm" type="button" data-cook-set="600">10 د</button>
            <button class="btn btn-soft btn-sm" type="button" data-cook-set="900">15 د</button>
            <button class="btn btn-primary btn-sm" type="button" id="cookToggleBtn">${cookTimer.running ? '⏸️ إيقاف مؤقت' : '▶️ تشغيل المؤقت'}</button>
            <button class="btn btn-outline btn-sm" type="button" id="cookResetBtn">↺ تصفير</button>
          </div>
        </div>

        <div class="field" style="margin-bottom:10px;">
          <input class="input" id="recipeSearchInput" type="search" placeholder="ابحث عن وصفة أو مكون (مثل: شوفان، دجاج، تونة، عدس)..." value="${esc(recipeSearch)}">
        </div>
        <div class="tabs-row">
          ${cats.map((c) => `<button class="tab-btn ${activeRecipeCat === c ? 'active' : ''}" type="button" data-rcat="${c}">${c}</button>`).join('')}
        </div>
      </div>

      ${selected ? renderRecipeDetail(selected) : ''}

      <div class="grid-3">
        ${filtered.map((r) => {
          const fav = state.favorites.includes(r.id);
          return `
            <article class="card" style="margin-bottom:0;display:flex;flex-direction:column;justify-content:space-between;">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
                  <span class="badge">${esc(r.cat)} • ⏱️ ${r.time} د</span>
                  <button class="icon-btn" style="min-width:36px;height:36px;" type="button" data-fav="${r.id}" aria-label="تفضيل الوصفة">${fav ? '❤️' : '🤍'}</button>
                </div>
                <h3 style="margin:0 0 8px;font-size:1.05rem;">${esc(r.title)}</h3>
                <div class="chip-list" style="margin-bottom:10px;">
                  <span class="badge amber">🔥 ${r.cal} سعرة</span>
                  <span class="badge green">بروتين ${r.p}جم</span>
                  <span class="badge sky">كارب ${r.c}جم</span>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" style="flex:1;" type="button" data-open-recipe="${r.id}">📖 الخطوات والمقادير</button>
                <button class="btn btn-soft btn-sm" type="button" data-log-recipe="${r.id}">+ لسجل اليوم</button>
              </div>
            </article>
          `;
        }).join('') || '<div class="card"><p>لا توجد وصفات مطابقة لبحثك حالياً.</p></div>'}
      </div>
    `;

    $('#recipeSearchInput').addEventListener('input', (e) => {
      recipeSearch = e.target.value;
      renderRecipes();
    });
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
    $$('[data-open-recipe]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => {
        activeRecipeId = b.dataset.openRecipe;
        renderRecipes();
        window.scrollTo({ top: 140, behavior: 'smooth' });
      })
    );
    $$('[data-log-recipe]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => {
        const r = DATA.recipes.find((x) => x.id === b.dataset.logRecipe);
        if (r) addMealToLog({ name: r.title, cal: r.cal, p: r.p, c: r.c, f: r.f });
      })
    );
    $$('[data-cook-set]', $('#view-recipes')).forEach((b) =>
      b.addEventListener('click', () => {
        cookTimer.sec = Number(b.dataset.cookSet);
        cookTimer.label = 'مؤقت الطبخ';
        updateCookClock();
      })
    );
    $('#cookToggleBtn').addEventListener('click', toggleCookTimer);
    $('#cookResetBtn').addEventListener('click', () => {
      clearInterval(cookTimer.interval);
      cookTimer.running = false;
      cookTimer.sec = 0;
      renderRecipes();
    });

    if (selected) {
      const closeBtn = $('#closeRecipeDetailBtn');
      if (closeBtn) closeBtn.addEventListener('click', () => { activeRecipeId = null; renderRecipes(); });
      const timerBtn = $('#startRecipeTimerBtn');
      if (timerBtn) timerBtn.addEventListener('click', () => {
        cookTimer.sec = selected.time * 60;
        cookTimer.label = `مؤقت: ${selected.title}`;
        if (!cookTimer.running) toggleCookTimer();
        else renderRecipes();
      });
      const speakBtn = $('#speakRecipeBtn');
      if (speakBtn) speakBtn.addEventListener('click', () => {
        speakArabic(`${selected.title}. المقادير: ${selected.ingredients.join('، ')}. طريقة التحضير: ${selected.steps.join('. ')}`);
      });
    }
  }

  function renderRecipeDetail(r) {
    return `
      <div class="card" style="border:2px solid var(--primary);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;">
          <h3 style="margin:0;color:var(--primary);font-size:1.2rem;">📖 ${esc(r.title)}</h3>
          <button class="icon-btn" id="closeRecipeDetailBtn" type="button" aria-label="إغلاق التفاصيل">✕</button>
        </div>
        <div class="chip-list" style="margin-bottom:12px;">
          <span class="badge">⏱️ ${r.time} دقيقة</span>
          <span class="badge amber">🔥 ${r.cal} سعرة</span>
          <span class="badge green">بروتين ${r.p}جم</span>
          <span class="badge sky">كارب ${r.c}جم</span>
          <span class="badge">دهون ${r.f}جم • ألياف ${r.fib}جم</span>
        </div>
        <div class="grid-2">
          <div>
            <h4 style="margin:0 0 8px;">🛒 المقادير (${r.servings} حصة)</h4>
            <ul style="margin:0;padding-right:20px;">${r.ingredients.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
          </div>
          <div>
            <h4 style="margin:0 0 8px;">👩‍🍳 خطوات التحضير</h4>
            <ol style="margin:0;padding-right:20px;">${r.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">
          <button class="btn btn-primary btn-sm" id="startRecipeTimerBtn" type="button">⏱️ ضبط مؤقت الطبخ (${r.time} د)</button>
          <button class="btn btn-soft btn-sm" id="speakRecipeBtn" type="button">🔊 قراءة الوصفة صوتياً</button>
          <button class="btn btn-accent btn-sm" type="button" data-log-recipe="${r.id}">+ إضافة لسجل الأكل اليومي</button>
        </div>
      </div>
    `;
  }

  function formatMMSS(totalSec) {
    const s = Math.max(0, Math.floor(totalSec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function updateCookClock() {
    const el = $('#cookClock');
    if (el) el.textContent = formatMMSS(cookTimer.sec);
  }

  function toggleCookTimer() {
    if (cookTimer.running) {
      clearInterval(cookTimer.interval);
      cookTimer.running = false;
    } else {
      if (cookTimer.sec <= 0) cookTimer.sec = 300;
      cookTimer.running = true;
      cookTimer.interval = setInterval(() => {
        cookTimer.sec--;
        updateCookClock();
        if (cookTimer.sec <= 0) {
          clearInterval(cookTimer.interval);
          cookTimer.running = false;
          playChime(880, 0.35);
          toast('🔔 انتهى مؤقت الطبخ! وجبتك جاهزة بالهناء والشفاء');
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
    const plan = DATA.mealPlans[planKey];

    $('#view-nutrition').innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h2 class="card-title">💧 متابعة شرب الماء اليومي</h2>
          <p class="card-sub">الهدف اليومي: <strong>${waterTarget} أكواب</strong> (${(waterTarget * 0.25).toFixed(1)} لتر) — شربت حتى الآن <strong>${water}</strong> أكواب.</p>
          <div class="progress-track"><div class="progress-fill sky" style="width:${Math.min(100, Math.round((water / waterTarget) * 100))}%"></div></div>
          <div class="water-cups">
            ${Array.from({ length: Math.max(8, waterTarget) }, (_, idx) => {
              const n = idx + 1;
              return `<button class="cup-btn ${n <= water ? 'filled' : ''}" type="button" data-cup="${n}" aria-label="كوب ${n}">💧 ${n}</button>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <h2 class="card-title">🥗 سجل الأكل والسعرات اليومي</h2>
          <div class="grid-4" style="margin-bottom:10px;">
            <div class="stat-box"><div class="stat-val">${totals.cal}</div><div class="stat-lbl">سعرة / ${target}</div></div>
            <div class="stat-box"><div class="stat-val">${totals.p}جم</div><div class="stat-lbl">بروتين</div></div>
            <div class="stat-box"><div class="stat-val">${totals.c}جم</div><div class="stat-lbl">كارب</div></div>
            <div class="stat-box"><div class="stat-val">${totals.f}جم</div><div class="stat-lbl">دهون</div></div>
          </div>

          <div class="form-grid cols-2" style="margin-bottom:10px;">
            <input class="input" id="quickMealName" placeholder="اسم الوجبة (أو اختر من القائمة)">
            <input class="input" id="quickMealCal" type="number" min="1" placeholder="السعرات (مثلاً 320)">
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <button class="btn btn-primary btn-sm" id="addCustomMealBtn" type="button">+ إضافة للسجل</button>
            <button class="btn btn-soft btn-sm" type="button" data-nav="scanner">📷 امسح وجبة بالكاميرا</button>
          </div>

          <div id="todayMealsList">
            ${state.dailyLog.meals.length ? state.dailyLog.meals.map((m) => `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 11px;border:1px solid var(--border);border-radius:12px;margin-bottom:7px;background:var(--surface-2);">
                <div>
                  <strong>${esc(m.name)}</strong>
                  <div style="font-size:0.78rem;color:var(--text-muted);">🔥 ${m.cal} سعرة • بروتين ${m.p}جم • كارب ${m.c}جم • ${esc(m.time || '')}</div>
                </div>
                <button class="btn btn-danger btn-sm" type="button" data-del-meal="${m.id}">حذف</button>
              </div>
            `).join('') : '<p style="color:var(--text-muted);font-size:0.9rem;">لم تسجّل وجبات اليوم بعد — أضف وجبتك الأولى أو اختر من الوصفات.</p>'}
          </div>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">📅 جدول الوجبات الصحي الأسبوعي (7 أيام)</h2>
        <div class="tabs-row">
          <button class="tab-btn ${planKey === 'balanced' ? 'active' : ''}" type="button" data-plan="balanced">⚖️ متوازن</button>
          <button class="tab-btn ${planKey === 'weightloss' ? 'active' : ''}" type="button" data-plan="weightloss">🔥 إنقاص وزن</button>
          <button class="tab-btn ${planKey === 'muscle' ? 'active' : ''}" type="button" data-plan="muscle">💪 بناء عضل</button>
        </div>
        <p class="card-sub" style="margin-top:0;">${esc(plan.name)}</p>
        <div class="grid-2">
          ${plan.days.map((d) => `
            <div style="border:1px solid var(--border);border-radius:14px;padding:13px;background:var(--surface-2);">
              <strong style="color:var(--primary);font-size:1.02rem;">📆 ${esc(d.day)}</strong>
              <div style="font-size:0.86rem;margin-top:6px;">
                <div><strong>الفطور:</strong> ${esc(d.b)}</div>
                <div><strong>الغداء:</strong> ${esc(d.l)}</div>
                <div><strong>السناك:</strong> ${esc(d.s)}</div>
                <div><strong>العشاء:</strong> ${esc(d.d)}</div>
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
        persist();
        playChime(780, 0.1);
        renderNutrition();
      })
    );

    $('#addCustomMealBtn').addEventListener('click', () => {
      const name = $('#quickMealName').value.trim();
      const cal = Number($('#quickMealCal').value);
      if (!name || !cal) return toast('أدخل اسم الوجبة والسعرات أولاً');
      addMealToLog({ name, cal, p: Math.round((cal * 0.22) / 4), c: Math.round((cal * 0.48) / 4), f: Math.round((cal * 0.3) / 9) });
      renderNutrition();
    });

    $$('[data-del-meal]', $('#view-nutrition')).forEach((b) =>
      b.addEventListener('click', () => {
        state.dailyLog.meals = state.dailyLog.meals.filter((m) => m.id !== b.dataset.delMeal);
        persist();
        renderNutrition();
      })
    );

    $$('[data-plan]', $('#view-nutrition')).forEach((b) =>
      b.addEventListener('click', () => {
        state.mealPlanGoal = b.dataset.plan;
        persist();
        renderNutrition();
      })
    );
  }

  // ==================== 4. ADVANCED 4-MODE CALCULATOR ====================
  function renderCalculator() {
    const p = state.profile;
    $('#view-calculator').innerHTML = `
      <div class="card">
        <h2 class="card-title">🧮 الحاسبة المتطورة متعددة الأوضاع</h2>
        <div class="tabs-row">
          <button class="tab-btn ${activeCalcTab === 'macros' ? 'active' : ''}" type="button" data-ctab="macros">🔥 السعرات والماكروز</button>
          <button class="tab-btn ${activeCalcTab === 'bmi' ? 'active' : ''}" type="button" data-ctab="bmi">⚖️ BMI و BMR والماء</button>
          <button class="tab-btn ${activeCalcTab === 'kitchen' ? 'active' : ''}" type="button" data-ctab="kitchen">🥄 المطبخ والمقادير</button>
          <button class="tab-btn ${activeCalcTab === 'quick' ? 'active' : ''}" type="button" data-ctab="quick">🔢 حاسبة سريعة</button>
        </div>
        <div id="calcBody"></div>
      </div>
    `;

    $$('[data-ctab]', $('#view-calculator')).forEach((b) =>
      b.addEventListener('click', () => {
        activeCalcTab = b.dataset.ctab;
        renderCalculator();
      })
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
      const bmiLabel = bmi < 18.5 ? 'نحافة' : bmi < 25 ? 'وزن مثالي وصحي' : bmi < 30 ? 'زيادة وزن بسيطة' : 'سمنة — يُنصح بخطة متدرجة';
      const waterLiters = +(p.weight * 0.033).toFixed(2);
      const waterCups = Math.max(6, Math.round(waterLiters / 0.25));
      const idealMin = Math.round(18.5 * hm * hm);
      const idealMax = Math.round(24.9 * hm * hm);

      body.innerHTML = `
        <div class="form-grid cols-2" style="margin-bottom:14px;">
          <div class="field"><label>الجنس</label>
            <select class="select" id="cGender"><option value="male" ${p.gender === 'male' ? 'selected' : ''}>ذكر</option><option value="female" ${p.gender === 'female' ? 'selected' : ''}>أنثى</option></select>
          </div>
          <div class="field"><label>العمر (سنة)</label><input class="input" id="cAge" type="number" min="12" max="95" value="${p.age}"></div>
          <div class="field"><label>الوزن (كجم)</label><input class="input" id="cWeight" type="number" min="30" max="250" value="${p.weight}"></div>
          <div class="field"><label>الطول (سم)</label><input class="input" id="cHeight" type="number" min="120" max="230" value="${p.height}"></div>
          <div class="field"><label>مستوى النشاط</label>
            <select class="select" id="cActivity">
              <option value="1.2" ${p.activity == 1.2 ? 'selected' : ''}>خامل (عمل مكتبي)</option>
              <option value="1.375" ${p.activity == 1.375 ? 'selected' : ''}>نشاط خفيف (1–3 أيام/أسبوع)</option>
              <option value="1.55" ${p.activity == 1.55 ? 'selected' : ''}>نشاط متوسط (3–5 أيام/أسبوع)</option>
              <option value="1.725" ${p.activity == 1.725 ? 'selected' : ''}>نشاط عالٍ (6–7 أيام/أسبوع)</option>
            </select>
          </div>
          <div class="field"><label>الهدف الصحي</label>
            <select class="select" id="cGoal">
              <option value="lose" ${p.goal === 'lose' ? 'selected' : ''}>إنقاص الوزن الصحي</option>
              <option value="maintain" ${p.goal === 'maintain' ? 'selected' : ''}>الحفاظ على التوازن</option>
              <option value="gain" ${p.goal === 'gain' ? 'selected' : ''}>بناء العضل وزيادة الوزن</option>
            </select>
          </div>
        </div>

        ${activeCalcTab === 'macros' ? `
          <div class="grid-4" style="margin-bottom:12px;">
            <div class="stat-box"><div class="stat-val">${targetCal}</div><div class="stat-lbl">🔥 سعرة يومياً</div></div>
            <div class="stat-box"><div class="stat-val">${protein} جم</div><div class="stat-lbl">🥩 بروتين (28%)</div></div>
            <div class="stat-box"><div class="stat-val">${carbs} جم</div><div class="stat-lbl">🌾 كربوهيدرات (44%)</div></div>
            <div class="stat-box"><div class="stat-val">${fat} جم</div><div class="stat-lbl">🥑 دهون صحية (28%)</div></div>
          </div>
          <div class="badge green" style="margin-bottom:12px;">🌿 احتياج الألياف المقترح: ${fiber} جم يومياً</div>
          <div><button class="btn btn-primary" id="applyTargetsBtn" type="button">✅ اعتماد هذه الأرقام كهدفي اليومي</button></div>
        ` : `
          <div class="grid-4" style="margin-bottom:12px;">
            <div class="stat-box"><div class="stat-val">${bmi}</div><div class="stat-lbl">⚖️ مؤشر BMI (${bmiLabel})</div></div>
            <div class="stat-box"><div class="stat-val">${Math.round(bmr)}</div><div class="stat-lbl">🔥 معدل الحرق الأساسي BMR</div></div>
            <div class="stat-box"><div class="stat-val">${tdee}</div><div class="stat-lbl">⚡ الحرق اليومي الكلي TDEE</div></div>
            <div class="stat-box"><div class="stat-val">${waterLiters} لتر</div><div class="stat-lbl">💧 الماء (${waterCups} أكواب)</div></div>
          </div>
          <div class="badge sky">🎯 نطاق الوزن الصحي لطولك: ${idealMin} – ${idealMax} كجم</div>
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
          persist();
          playChime(760, 0.16);
          toast('✅ تم تحديث أهدافك اليومية للسعرات والماكروز والماء بنجاح!');
        });
      }
    } else if (activeCalcTab === 'kitchen') {
      body.innerHTML = `
        <div class="grid-2">
          <div style="border:1px solid var(--border);border-radius:14px;padding:14px;background:var(--surface-2);">
            <h3 style="margin:0 0 10px;">🥄 محوّل وحدات المطبخ والحرارة</h3>
            <div class="form-grid">
              <div class="field"><label>القيمة</label><input class="input" id="kVal" type="number" value="1"></div>
              <div class="field"><label>التحويل</label>
                <select class="select" id="kConv">
                  <option value="cup_ml">كوب قياسي ⇦ ملليلتر (240 مل)</option>
                  <option value="tbsp_ml">ملعقة كبيرة ⇦ ملليلتر (15 مل)</option>
                  <option value="tsp_ml">ملعقة صغيرة ⇦ ملليلتر (5 مل)</option>
                  <option value="oz_g">أونصة (oz) ⇦ جرام (28.35 جم)</option>
                  <option value="lb_kg">رطل (lb) ⇦ كيلوجرام (0.453 كجم)</option>
                  <option value="c_f">درجة مئوية °C ⇦ فهرنهايت °F</option>
                  <option value="f_c">فهرنهايت °F ⇦ درجة مئوية °C</option>
                </select>
              </div>
              <div class="stat-box"><div class="stat-val" id="kOut">240 مل</div><div class="stat-lbl">النتيجة الفورية</div></div>
            </div>
          </div>

          <div style="border:1px solid var(--border);border-radius:14px;padding:14px;background:var(--surface-2);">
            <h3 style="margin:0 0 10px;">👨‍👩‍👧‍👦 تعديل مقادير الوصفة حسب عدد الأفراد</h3>
            <div class="form-grid cols-2">
              <div class="field"><label>الأفراد الأصلي</label><input class="input" id="sOrig" type="number" min="1" value="2"></div>
              <div class="field"><label>الأفراد المطلوب</label><input class="input" id="sNew" type="number" min="1" value="5"></div>
              <div class="field"><label>كمية المكون الأصلية</label><input class="input" id="sQty" type="number" min="0.1" step="0.5" value="100"></div>
              <div class="field"><label>الوحدة</label><input class="input" id="sUnit" value="جرام"></div>
            </div>
            <div class="stat-box" style="margin-top:10px;"><div class="stat-val" id="sOut">250 جرام</div><div class="stat-lbl">الكمية المعدّلة بدقة</div></div>
          </div>
        </div>
      `;

      const calcKitchen = () => {
        const v = Number($('#kVal').value) || 0;
        const t = $('#kConv').value;
        let res = '';
        if (t === 'cup_ml') res = `${+(v * 240).toFixed(1)} مل`;
        else if (t === 'tbsp_ml') res = `${+(v * 15).toFixed(1)} مل`;
        else if (t === 'tsp_ml') res = `${+(v * 5).toFixed(1)} مل`;
        else if (t === 'oz_g') res = `${+(v * 28.35).toFixed(1)} جم`;
        else if (t === 'lb_kg') res = `${+(v * 0.4536).toFixed(2)} كجم`;
        else if (t === 'c_f') res = `${+((v * 9) / 5 + 32).toFixed(1)} °F`;
        else if (t === 'f_c') res = `${+(((v - 32) * 5) / 9).toFixed(1)} °C`;
        $('#kOut').textContent = res;
      };
      const calcScale = () => {
        const o = Math.max(1, Number($('#sOrig').value) || 1);
        const n = Math.max(1, Number($('#sNew').value) || 1);
        const q = Number($('#sQty').value) || 0;
        const u = $('#sUnit').value || '';
        $('#sOut').textContent = `${+((q * n) / o).toFixed(2)} ${u}`;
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
              quickExpr = Number.isFinite(val) ? String(+val.toFixed(4)) : 'خطأ';
            } catch (_) {
              quickExpr = 'خطأ';
            }
          } else {
            if (quickExpr === 'خطأ') quickExpr = '';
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
        <h2 class="card-title">📷 الكاميرا والمسح الضوئي الشامل</h2>
        <p class="card-sub">تصوير مباشر بالكاميرا أو رفع صورة من جهازك — معالجة 100% محلياً لحماية خصوصيتك مع دعم التعديل اليدوي.</p>

        <div class="tabs-row">
          <button class="tab-btn ${activeScanTab === 'fridge' ? 'active' : ''}" type="button" data-stab="fridge">🧊 مسح الثلاجة والمكونات</button>
          <button class="tab-btn ${activeScanTab === 'food' ? 'active' : ''}" type="button" data-stab="food">🍽️ مسح الأكل والسعرات</button>
          <button class="tab-btn ${activeScanTab === 'notes' ? 'active' : ''}" type="button" data-stab="notes">📄 مسح المنتجات والملاحظات</button>
        </div>

        <div class="camera-stage ${scanEnhanced ? 'scan-enhanced' : ''}" id="cameraStage">
          ${capturedImageUrl ? `<img src="${capturedImageUrl}" alt="الصورة الملتقطة">` : `
            <div class="camera-placeholder">
              <div style="font-size:2.4rem;">📷</div>
              <strong>اضغط «تشغيل الكاميرا» أو «رفع صورة من الجهاز»</strong>
              <div style="font-size:0.84rem;margin-top:4px;">يعمل على الموبايل والتابلت والكمبيوتر — ويدعم الإدخال اليدوي الفوري.</div>
            </div>
          `}
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
          <button class="btn btn-primary btn-sm" id="startCamBtn" type="button">📸 تشغيل الكاميرا</button>
          <button class="btn btn-accent btn-sm" id="snapCamBtn" type="button" style="display:none;">⚡ التقاط صورة</button>
          <label class="btn btn-soft btn-sm" style="cursor:pointer;">
            🖼️ رفع صورة من الجهاز
            <input type="file" id="uploadScanImg" accept="image/*" hidden>
          </label>
          <button class="btn btn-outline btn-sm" id="toggleEnhanceBtn" type="button">${scanEnhanced ? '✨ إيقاف فلتر المسح' : '✨ فلتر توضيح المسح'}</button>
          ${capturedImageUrl ? '<button class="btn btn-danger btn-sm" id="clearScanImgBtn" type="button">🗑️ مسح الصورة</button>' : ''}
        </div>

        <div id="scannerModeBody"></div>
      </div>
    `;

    $$('[data-stab]', $('#view-scanner')).forEach((b) =>
      b.addEventListener('click', () => {
        activeScanTab = b.dataset.stab;
        renderScanner();
      })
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
        toast('✅ تم تحميل الصورة — يمكنك تحليلها أو تعديل البيانات أدناه');
        renderScanner();
      };
      reader.readAsDataURL(file);
    });
    $('#toggleEnhanceBtn').addEventListener('click', () => {
      scanEnhanced = !scanEnhanced;
      renderScanner();
    });
    const clearBtn = $('#clearScanImgBtn');
    if (clearBtn) clearBtn.addEventListener('click', () => { capturedImageUrl = ''; renderScanner(); });

    if (activeScanTab === 'fridge') renderFridgeScanner();
    else if (activeScanTab === 'food') renderFoodScanner();
    else renderNotesScanner();
  }

  async function startLiveCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('الكاميرا المباشرة غير متاحة هنا — استخدم زر «رفع صورة من الجهاز»');
      return;
    }
    try {
      stopCamera();
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      const stage = $('#cameraStage');
      stage.innerHTML = '<video id="liveVideo" autoplay playsinline muted></video>';
      $('#liveVideo').srcObject = cameraStream;
      $('#snapCamBtn').style.display = 'inline-flex';
      toast('📸 الكاميرا تعمل الآن — وجّهها ثم اضغط «التقاط صورة»');
    } catch (_) {
      toast('تعذّر الوصول للكاميرا — تأكد من الإذن أو استخدم «رفع صورة من الجهاز»');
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
    stopCamera();
    playChime(880, 0.12);
    toast('⚡ تم التقاط الصورة بنجاح!');
    renderScanner();
  }

  function renderFridgeScanner() {
    const selected = state.fridgeItems || [];
    const ranked = DATA.recipes
      .map((r) => {
        const matched = r.tags.filter((t) => selected.includes(t));
        const pct = Math.round((matched.length / r.tags.length) * 100);
        return { recipe: r, matched, pct };
      })
      .filter((x) => x.matched.length > 0)
      .sort((a, b) => b.pct - a.pct);

    $('#scannerModeBody').innerHTML = `
      <h3 style="margin:0 0 8px;">🧊 حدّد أو أضف مكونات الثلاجة المتاحة لديك</h3>
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <input class="input" id="customFridgeInput" placeholder="أضف مكوناً يدوياً (مثل: كوسة، جزر)...">
        <button class="btn btn-primary btn-sm" id="addFridgeBtn" type="button">+ إضافة</button>
      </div>
      <div class="chip-list" style="margin-bottom:14px;">
        ${Array.from(new Set([...DATA.fridgeIngredients, ...selected])).map((ing) => `
          <button class="chip ${selected.includes(ing) ? 'selected' : ''}" type="button" data-fing="${esc(ing)}">${esc(ing)}</button>
        `).join('')}
      </div>

      <h3 style="margin:0 0 10px;">✨ وصفات مقترحة فوراً من ثلاجتك (${ranked.length})</h3>
      <div class="grid-2">
        ${ranked.slice(0, 6).map(({ recipe, matched, pct }) => `
          <div style="border:1px solid var(--border);border-radius:14px;padding:13px;background:var(--surface-2);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong>${esc(recipe.title)}</strong>
              <span class="badge green">تطابق ${pct}%</span>
            </div>
            <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:8px;">متوفر لديك: ${matched.join('، ')} • 🔥 ${recipe.cal} سعرة</div>
            <button class="btn btn-soft btn-sm" type="button" data-jump-recipe="${recipe.id}">📖 فتح الوصفة</button>
          </div>
        `).join('') || '<p style="color:var(--text-muted);">اختر مكوناً واحداً على الأقل لاقتراح وصفات مناسبة.</p>'}
      </div>
    `;

    $$('[data-fing]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        const ing = b.dataset.fing;
        if (state.fridgeItems.includes(ing)) state.fridgeItems = state.fridgeItems.filter((x) => x !== ing);
        else state.fridgeItems.push(ing);
        persist();
        renderFridgeScanner();
      })
    );
    $('#addFridgeBtn').addEventListener('click', () => {
      const val = $('#customFridgeInput').value.trim();
      if (!val) return;
      if (!state.fridgeItems.includes(val)) state.fridgeItems.push(val);
      persist();
      renderFridgeScanner();
    });
    $$('[data-jump-recipe]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        activeRecipeId = b.dataset.jumpRecipe;
        navigate('recipes');
      })
    );
  }

  function renderFoodScanner() {
    $('#scannerModeBody').innerHTML = `
      <h3 style="margin:0 0 10px;">🍽️ تقدير سعرات وماكروز الوجبة</h3>
      <div class="form-grid cols-2" style="margin-bottom:12px;">
        <div class="field">
          <label>اختر الصنف الغذائي (أو ابحث)</label>
          <select class="select" id="scanFoodSelect">
            ${DATA.foodsDB.map((f, i) => `<option value="${i}">${esc(f.name)} (${f.cal} سعرة/100جم)</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>الكمية المقدّرة: <strong id="scanGramsLbl">150 جم</strong></label>
          <input type="range" id="scanGrams" min="30" max="500" step="10" value="150" style="width:100%;accent-color:var(--primary);margin-top:10px;">
        </div>
      </div>
      <div class="grid-4" id="scanFoodMetrics" style="margin-bottom:12px;"></div>
      <button class="btn btn-primary" id="logScannedFoodBtn" type="button">✅ إضافة الوجبة مباشرة إلى سجل الأكل اليومي</button>
    `;

    const updateMetrics = () => {
      const f = DATA.foodsDB[Number($('#scanFoodSelect').value) || 0];
      const g = Number($('#scanGrams').value) || 150;
      const mult = g / 100;
      $('#scanGramsLbl').textContent = `${g} جم`;
      $('#scanFoodMetrics').innerHTML = `
        <div class="stat-box"><div class="stat-val">${Math.round(f.cal * mult)}</div><div class="stat-lbl">🔥 سعرات</div></div>
        <div class="stat-box"><div class="stat-val">${+(f.p * mult).toFixed(1)} جم</div><div class="stat-lbl">🥩 بروتين</div></div>
        <div class="stat-box"><div class="stat-val">${+(f.c * mult).toFixed(1)} جم</div><div class="stat-lbl">🌾 كارب</div></div>
        <div class="stat-box"><div class="stat-val">${+(f.f * mult).toFixed(1)} جم</div><div class="stat-lbl">🥑 دهون</div></div>
      `;
    };
    updateMetrics();
    $('#scanFoodSelect').addEventListener('change', updateMetrics);
    $('#scanGrams').addEventListener('input', updateMetrics);
    $('#logScannedFoodBtn').addEventListener('click', () => {
      const f = DATA.foodsDB[Number($('#scanFoodSelect').value) || 0];
      const g = Number($('#scanGrams').value) || 150;
      const mult = g / 100;
      addMealToLog({
        name: `${f.name} (${g} جم)`,
        cal: f.cal * mult,
        p: f.p * mult,
        c: f.c * mult,
        f: f.f * mult
      });
    });
  }

  function renderNotesScanner() {
    $('#scannerModeBody').innerHTML = `
      <h3 style="margin:0 0 10px;">📄 حفظ وتنظيم بيانات المنتجات والملصقات والملاحظات</h3>
      <div class="form-grid cols-2" style="margin-bottom:10px;">
        <div class="field"><label>اسم المنتج أو عنوان الملاحظة</label><input class="input" id="noteTitle" placeholder="مثلاً: زبادي يوناني / وصفة دواء / ملاحظة غذائية"></div>
        <div class="field"><label>التصنيف</label>
          <select class="select" id="noteCat">
            <option>منتج غذائي</option><option>ملصق سعرات</option><option>ملاحظة صحية</option><option>قائمة تسوق</option>
          </select>
        </div>
        <div class="field"><label>السعرات / 100جم (اختياري)</label><input class="input" id="noteCal" type="number" placeholder="مثلاً 120"></div>
        <div class="field"><label>السكر أو البروتين (اختياري)</label><input class="input" id="noteMeta" placeholder="بروتين 10جم • سكر 3جم"></div>
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label>النص أو التفاصيل المستخرجة / اليدوية</label>
        <textarea class="textarea" id="noteText" placeholder="اكتب أو عدّل بيانات العبوة أو الملاحظة لحفظها في أرشيفك المحلي..."></textarea>
      </div>
      <button class="btn btn-primary btn-sm" id="saveNoteBtn" type="button" style="margin-bottom:16px;">💾 حفظ في أرشيف المسح الضوئي</button>

      <h3 style="margin:0 0 10px;">🗂️ الأرشيف المحفوظ (${state.scannedNotes.length})</h3>
      <div class="grid-2">
        ${state.scannedNotes.map((n) => `
          <div style="border:1px solid var(--border);border-radius:14px;padding:13px;background:var(--surface-2);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
              <strong>${esc(n.title)}</strong>
              <span class="badge">${esc(n.category)}</span>
            </div>
            ${n.calories ? `<div class="badge amber" style="margin-bottom:6px;">🔥 ${n.calories} سعرة ${n.meta ? '• ' + esc(n.meta) : ''}</div>` : ''}
            <p style="margin:4px 0 10px;font-size:0.86rem;color:var(--text-muted);">${esc(n.text)}</p>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-soft btn-sm" type="button" data-copy-note="${n.id}">📋 نسخ</button>
              <button class="btn btn-danger btn-sm" type="button" data-del-note="${n.id}">حذف</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    $('#saveNoteBtn').addEventListener('click', () => {
      const title = $('#noteTitle').value.trim();
      const text = $('#noteText').value.trim();
      if (!title) return toast('أدخل عنوان المنتج أو الملاحظة');
      state.scannedNotes.unshift({
        id: 'n_' + Date.now(),
        title,
        category: $('#noteCat').value,
        calories: Number($('#noteCal').value) || 0,
        meta: $('#noteMeta').value.trim(),
        text: text || 'تم الحفظ عبر الماسح الضوئي.',
        date: new Date().toISOString().slice(0, 10)
      });
      persist();
      playChime(700, 0.12);
      toast('✅ تم حفظ البيانات في الأرشيف المحلي بنجاح');
      renderNotesScanner();
    });

    $$('[data-copy-note]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        const n = state.scannedNotes.find((x) => x.id === b.dataset.copyNote);
        if (n && navigator.clipboard) {
          navigator.clipboard.writeText(`${n.title}\n${n.text}`);
          toast('📋 تم نسخ النص');
        }
      })
    );
    $$('[data-del-note]', $('#scannerModeBody')).forEach((b) =>
      b.addEventListener('click', () => {
        state.scannedNotes = state.scannedNotes.filter((x) => x.id !== b.dataset.delNote);
        persist();
        renderNotesScanner();
      })
    );
  }

  // ==================== 6. FITNESS, HEALTH & SLEEP ====================
  function renderFitness() {
    const w = DATA.workouts.find((x) => x.id === workTimer.workoutId) || DATA.workouts[0];
    const ex = w.exercises[workTimer.stepIdx] || w.exercises[0];

    $('#view-fitness').innerHTML = `
      <div class="card">
        <h2 class="card-title">🏃‍♂️ الرياضة والصحة والجسم (برامج منزلية بدون معدات)</h2>
        <div class="tabs-row">
          ${DATA.workouts.map((wk) => `
            <button class="tab-btn ${wk.id === w.id ? 'active' : ''}" type="button" data-wid="${wk.id}">${esc(wk.cat)}: ${esc(wk.title)}</button>
          `).join('')}
        </div>

        <div class="timer-box">
          <div class="badge green">${esc(w.level)} • ⏱️ ${w.minutes} د • 🔥 ~${w.kcal} سعرة</div>
          <h3 style="margin:10px 0 4px;">التمرين الحالي (${workTimer.stepIdx + 1}/${w.exercises.length}): ${esc(ex.name)}</h3>
          <div style="font-size:0.86rem;color:var(--text-muted);">${esc(ex.tip)}</div>
          <div class="timer-clock" id="workClock">${formatMMSS(workTimer.sec)}</div>
          <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:8px;">
            <button class="btn btn-primary btn-sm" id="workToggleBtn" type="button">${workTimer.running ? '⏸️ إيقاف مؤقت' : '▶️ ابدأ التمرين'}</button>
            <button class="btn btn-soft btn-sm" id="workNextBtn" type="button">⏭️ التمرين التالي</button>
            <button class="btn btn-outline btn-sm" id="workDoneBtn" type="button">✅ إنهاء وتسجيل (+${w.minutes} د)</button>
          </div>
        </div>

        <div class="grid-2">
          ${w.exercises.map((item, idx) => `
            <div style="padding:11px 13px;border-radius:12px;border:1px solid ${idx === workTimer.stepIdx ? 'var(--primary)' : 'var(--border)'};background:${idx === workTimer.stepIdx ? 'var(--primary-soft)' : 'var(--surface-2)'};">
              <strong>${idx + 1}. ${esc(item.name)} (${item.sec} ثانية)</strong>
              <div style="font-size:0.82rem;color:var(--text-muted);">${esc(item.tip)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="card">
        <h2 class="card-title">😴 متابعة النشاط اليومي والنوم والراحة</h2>
        <div class="form-grid cols-2">
          <div class="field"><label>دقائق النشاط الرياضي اليوم</label><input class="input" id="logWorkMin" type="number" min="0" value="${state.dailyLog.workoutMinutes || 0}"></div>
          <div class="field"><label>عدد الخطوات اليومية</label><input class="input" id="logSteps" type="number" min="0" step="500" value="${state.dailyLog.steps || 0}"></div>
          <div class="field"><label>ساعات النوم الليلة الماضية</label><input class="input" id="logSleepH" type="number" min="1" max="15" step="0.5" value="${state.dailyLog.sleepHours || 7.5}"></div>
          <div class="field"><label>جودة النوم والراحة</label>
            <select class="select" id="logSleepQ">
              ${['ممتاز ومريح', 'جيد', 'متقطع', 'يحتاج تحسين'].map((q) => `<option ${state.dailyLog.sleepQuality === q ? 'selected' : ''}>${q}</option>`).join('')}
            </select>
          </div>
        </div>
        <button class="btn btn-primary btn-sm" id="saveActivityBtn" type="button" style="margin-top:12px;">💾 حفظ سجل النشاط والنوم</button>
      </div>
    `;

    $$('[data-wid]', $('#view-fitness')).forEach((b) =>
      b.addEventListener('click', () => {
        clearInterval(workTimer.interval);
        const nw = DATA.workouts.find((x) => x.id === b.dataset.wid);
        workTimer = { workoutId: nw.id, stepIdx: 0, sec: nw.exercises[0].sec, running: false, interval: null };
        renderFitness();
      })
    );

    $('#workToggleBtn').addEventListener('click', () => {
      if (workTimer.running) {
        clearInterval(workTimer.interval);
        workTimer.running = false;
      } else {
        workTimer.running = true;
        playChime(620, 0.12);
        workTimer.interval = setInterval(() => {
          workTimer.sec--;
          const clk = $('#workClock');
          if (clk) clk.textContent = formatMMSS(workTimer.sec);
          if (workTimer.sec <= 0) {
            playChime(880, 0.25);
            if (workTimer.stepIdx + 1 < w.exercises.length) {
              workTimer.stepIdx++;
              workTimer.sec = w.exercises[workTimer.stepIdx].sec;
              if (currentView === 'fitness') renderFitness();
            } else {
              clearInterval(workTimer.interval);
              workTimer.running = false;
              state.dailyLog.workoutMinutes = (state.dailyLog.workoutMinutes || 0) + w.minutes;
              persist();
              toast(`🏆 رائع! أنهيت «${w.title}» وتم تسجيل ${w.minutes} دقيقة نشاط`);
              if (currentView === 'fitness') renderFitness();
            }
          }
        }, 1000);
      }
      renderFitness();
    });

    $('#workNextBtn').addEventListener('click', () => {
      clearInterval(workTimer.interval);
      workTimer.running = false;
      workTimer.stepIdx = (workTimer.stepIdx + 1) % w.exercises.length;
      workTimer.sec = w.exercises[workTimer.stepIdx].sec;
      renderFitness();
    });

    $('#workDoneBtn').addEventListener('click', () => {
      clearInterval(workTimer.interval);
      workTimer.running = false;
      state.dailyLog.workoutMinutes = (state.dailyLog.workoutMinutes || 0) + w.minutes;
      persist();
      playChime(880, 0.2);
      toast(`✅ تم تسجيل ${w.minutes} دقيقة تمرين بنجاح!`);
      renderFitness();
    });

    $('#saveActivityBtn').addEventListener('click', () => {
      state.dailyLog.workoutMinutes = Number($('#logWorkMin').value) || 0;
      state.dailyLog.steps = Number($('#logSteps').value) || 0;
      state.dailyLog.sleepHours = Number($('#logSleepH').value) || 7.5;
      state.dailyLog.sleepQuality = $('#logSleepQ').value;
      persist();
      toast('💾 تم حفظ سجل النشاط والنوم بنجاح');
    });
  }

  // ==================== 7-9. SKINCARE, BODYCARE, BODY HYGIENE ====================
  function renderCare(key, title, subtitle) {
    const data = DATA.careRoutines[key];
    const target = $(`#view-${key}`);
    const skinSelector = key === 'skincare' ? `
      <div class="field" style="margin-bottom:14px;">
        <label>اختر نوع بشرتك لتخصيص الإرشاد:</label>
        <select class="select" id="skinTypeSel">
          ${Object.entries(data.types).map(([k, label]) => `<option value="${k}" ${state.profile.skinType === k ? 'selected' : ''}>${esc(label)}</option>`).join('')}
        </select>
      </div>
    ` : '';

    target.innerHTML = `
      <div class="card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <h2 class="card-title" style="margin:0;">${title}</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" type="button" data-nav="skincare">🌿 البشرة</button>
            <button class="btn btn-soft btn-sm" type="button" data-nav="bodycare">🧴 الجسم</button>
            <button class="btn btn-soft btn-sm" type="button" data-nav="hygiene">🚿 النظافة</button>
            <button class="btn btn-soft btn-sm" type="button" data-nav="dental">🦷 الأسنان</button>
          </div>
        </div>
        <p class="card-sub">${subtitle}</p>
        ${skinSelector}
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title">☀️ الروتين الصباحي</h3>
          ${data.morning.map((item) => renderCheckItem(item)).join('')}
        </div>
        <div class="card">
          <h3 class="card-title">🌙 الروتين المسائي</h3>
          ${data.evening.map((item) => renderCheckItem(item)).join('')}
        </div>
      </div>
    `;

    bindChecklist(target, () => renderCare(key, title, subtitle));
    if (key === 'skincare') {
      $('#skinTypeSel').addEventListener('change', (e) => {
        state.profile.skinType = e.target.value;
        persist();
        toast('✅ تم تحديث نوع البشرة');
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
    const data = DATA.careRoutines.dental;
    const elapsed = 120 - brushTimer.sec;
    const quad = elapsed < 30 ? 'الربع العلوي الأيمن (30 ث)' : elapsed < 60 ? 'الربع العلوي الأيسر (30 ث)' : elapsed < 90 ? 'الربع السفلي الأيمن (30 ث)' : 'الربع السفلي الأيسر (30 ث)';
    const target = $('#view-dental');

    target.innerHTML = `
      <div class="card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <h2 class="card-title" style="margin:0;">🦷 نظافة الأسنان والفم</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-soft btn-sm" type="button" data-nav="skincare">🌿 البشرة</button>
            <button class="btn btn-soft btn-sm" type="button" data-nav="bodycare">🧴 الجسم</button>
            <button class="btn btn-soft btn-sm" type="button" data-nav="hygiene">🚿 النظافة</button>
          </div>
        </div>
        <p class="card-sub">مؤقت تفريش ذكي لمدة دقيقتين (30 ثانية لكل ربع فم) + جدول العناية اليومي الكامل.</p>

        <div class="timer-box">
          <div class="badge sky">🦷 المنطقة الحالية: <span id="brushQuad">${quad}</span></div>
          <div class="timer-clock" id="brushClock">${formatMMSS(brushTimer.sec)}</div>
          <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" id="brushToggleBtn" type="button">${brushTimer.running ? '⏸️ إيقاف مؤقت' : '▶️ ابدأ مؤقت الدقيقتين'}</button>
            <button class="btn btn-outline btn-sm" id="brushResetBtn" type="button">↺ إعادة ضبط</button>
          </div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title">☀️ روتين الأسنان الصباحي</h3>
          ${data.morning.map((item) => renderCheckItem(item)).join('')}
        </div>
        <div class="card">
          <h3 class="card-title">🌙 روتين الأسنان المسائي</h3>
          ${data.evening.map((item) => renderCheckItem(item)).join('')}
        </div>
      </div>
    `;

    bindChecklist(target, renderDental);

    $('#brushToggleBtn').addEventListener('click', () => {
      if (brushTimer.running) {
        clearInterval(brushTimer.interval);
        brushTimer.running = false;
      } else {
        if (brushTimer.sec <= 0) brushTimer.sec = 120;
        brushTimer.running = true;
        playChime(660, 0.12);
        brushTimer.interval = setInterval(() => {
          brushTimer.sec--;
          if (brushTimer.sec === 90 || brushTimer.sec === 60 || brushTimer.sec === 30) {
            playChime(780, 0.18);
          }
          const clk = $('#brushClock');
          if (clk) clk.textContent = formatMMSS(brushTimer.sec);
          const el = 120 - brushTimer.sec;
          const qEl = $('#brushQuad');
          if (qEl) qEl.textContent = el < 30 ? 'الربع العلوي الأيمن (30 ث)' : el < 60 ? 'الربع العلوي الأيسر (30 ث)' : el < 90 ? 'الربع السفلي الأيمن (30 ث)' : 'الربع السفلي الأيسر (30 ث)';

          if (brushTimer.sec <= 0) {
            clearInterval(brushTimer.interval);
            brushTimer.running = false;
            playChime(920, 0.35);
            toast('✨ ممتاز! أتممت دقيقتي تفريش الأسنان بنجاح');
            if (currentView === 'dental') renderDental();
          }
        }, 1000);
      }
      renderDental();
    });

    $('#brushResetBtn').addEventListener('click', () => {
      clearInterval(brushTimer.interval);
      brushTimer.running = false;
      brushTimer.sec = 120;
      renderDental();
    });
  }

  // ==================== Global Event Wiring & Initialization ====================
  function wireGlobalEvents() {
    // Delegated instant navigation for any [data-nav]
    document.addEventListener('click', (e) => {
      const navEl = e.target.closest('[data-nav]');
      if (navEl) {
        e.preventDefault();
        navigate(navEl.getAttribute('data-nav'));
        return;
      }

      // Desktop dropdown triggers
      const ddTrigger = e.target.closest('.dropdown > .dropdown-trigger');
      if (ddTrigger) {
        const dd = ddTrigger.parentElement;
        const willOpen = !dd.classList.contains('open');
        closeAllDropdowns();
        if (willOpen) {
          dd.classList.add('open');
          ddTrigger.setAttribute('aria-expanded', 'true');
        }
        return;
      }

      // Close dropdowns when clicking outside
      if (!e.target.closest('.dropdown')) closeAllDropdowns();
    });

    // Mobile accordion groups in drawer
    $$('.acc-trigger').forEach((btn) =>
      btn.addEventListener('click', () => btn.parentElement.classList.toggle('open'))
    );

    $('#quickThemeBtn').addEventListener('click', toggleTheme);
    $('#openSettingsBtn').addEventListener('click', openSettings);
    $('#closeSettingsBtn').addEventListener('click', closeSettings);
    $('#settingsModal').addEventListener('click', (e) => {
      if (e.target === $('#settingsModal')) closeSettings();
    });

    $('#openDrawerBtn').addEventListener('click', openDrawer);
    $('#closeDrawerBtn').addEventListener('click', closeDrawer);
    $('#drawerBackdrop').addEventListener('click', closeDrawer);
    $('#drawerSettingsBtn').addEventListener('click', () => { closeDrawer(); openSettings(); });

    // Settings controls
    $('#setThemeBtn').addEventListener('click', toggleTheme);
    $('#setFontSize').addEventListener('change', (e) => {
      state.settings.fontSize = e.target.value;
      applySettings();
      persist();
    });
    $('#setHighContrast').addEventListener('change', (e) => {
      state.settings.highContrast = e.target.checked;
      applySettings();
      persist();
    });
    $('#setSoundEnabled').addEventListener('change', (e) => {
      state.settings.soundEnabled = e.target.checked;
      persist();
      if (e.target.checked) playChime(660, 0.14);
    });
    $('#setSpeechRate').addEventListener('input', (e) => {
      state.settings.speechRate = Number(e.target.value);
      applySettings();
      persist();
    });
    $('#setWaterReminders').addEventListener('change', (e) => {
      state.settings.waterReminders = e.target.checked;
      persist();
    });

    // Backup Export / Import / Reset
    $('#exportBackupBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tawazon-life-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast('⬇️ تم تنزيل النسخة الاحتياطية بنجاح');
    });

    $('#importBackupInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !parsed.settings) throw new Error('Invalid');
          state = parsed;
          await STORAGE.save(state);
          applySettings();
          renderView(currentView);
          toast('✅ تم استيراد النسخة الاحتياطية بنجاح!');
        } catch (_) {
          toast('❌ ملف النسخة الاحتياطية غير صالح');
        }
      };
      reader.readAsText(file);
    });

    $('#resetDataBtn').addEventListener('click', async () => {
      if (!confirm('هل تريد إعادة ضبط جميع بياناتك المحلية إلى الوضع الافتراضي؟')) return;
      state = await STORAGE.reset();
      applySettings();
      renderView(currentView);
      toast('🗑️ تمت إعادة ضبط البيانات');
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
    updateNetworkBadge();
    wireGlobalEvents();

    const startHash = window.location.hash.replace('#', '');
    navigate(VALID_VIEWS.includes(startHash) ? startHash : 'home', false);

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
