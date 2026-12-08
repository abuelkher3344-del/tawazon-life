/* ============================================================
   Tawazon Life v2.0 — Crystal-Clear Arabic & English Audio Engine
   Smooth Arabic pronunciation, natural unit normalization,
   anti-stutter sentence chunking, Play/Pause/Resume/Stop/Speed
   ============================================================ */
(function (global) {
  const synth = global.speechSynthesis;
  let voices = [];
  let queue = [];
  let currentIndex = 0;
  let currentTitle = '';
  let currentLang = 'ar';
  let isPlaying = false;
  let isPaused = false;
  let rate = 1.0;
  let onStateChange = null;
  let sessionToken = 0;

  function loadVoices() {
    if (!synth) return;
    voices = synth.getVoices() || [];
  }
  if (synth) {
    loadVoices();
    if ('onvoiceschanged' in synth) synth.onvoiceschanged = loadVoices;
  }

  function cleanTextForSpeech(raw, lang) {
    let txt = String(raw || '')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
      .replace(/[•|✓✕▸▾⏮⏭▶️⏸️↺★☆→←↗]/g, '، ')
      .replace(/\s+/g, ' ')
      .trim();

    if (lang === 'ar') {
      txt = txt
        .replace(/\bBMI\b/gi, 'مؤشر كتلة الجسم')
        .replace(/\bBMR\b/gi, 'معدل الحرق الأساسي')
        .replace(/\bTDEE\b/gi, 'معدل الحرق اليومي الكلي')
        .replace(/\bSPF\b/gi, 'عامل الحماية من الشمس')
        .replace(/\bPWA\b/gi, 'تطبيق الويب')
        .replace(/\bkcal\b/gi, 'سعرة حرارية')
        .replace(/(\d+)\s*غ\b/g, '$1 جرام')
        .replace(/(\d+)\s*جم\b/g, '$1 جرام')
        .replace(/(\d+)\s*مل\b/g, '$1 ملليلتر')
        .replace(/(\d+)\s*د\b/g, '$1 دقيقة')
        .replace(/1\/2/g, 'نصف')
        .replace(/1\/4/g, 'ربع')
        .replace(/3\/4/g, 'ثلاثة أرباع')
        .replace(/\s*\/\s*/g, ' أو ')
        .replace(/\s*—\s*/g, '، ')
        .replace(/\s*-\s*/g, '، ')
        .replace(/([،.!?؟])\1+/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    } else {
      txt = txt
        .replace(/\bkcal\b/gi, 'calories')
        .replace(/\s*—\s*/g, ', ')
        .replace(/\s+/g, ' ')
        .trim();
    }
    return txt;
  }

  function splitIntoChunks(text) {
    const parts = text.split(/(?<=[.!?؟،\n])\s+/).filter((s) => s.trim().length > 1);
    const chunks = [];
    let buf = '';
    for (const part of parts) {
      if ((buf + ' ' + part).trim().length > 155 && buf) {
        chunks.push(buf.trim());
        buf = part;
      } else {
        buf = (buf ? buf + ' ' : '') + part;
      }
    }
    if (buf.trim()) chunks.push(buf.trim());
    return chunks.length ? chunks : [text];
  }

  function pickVoice(lang) {
    if (!voices.length) loadVoices();
    const prefix = lang === 'en' ? 'en' : 'ar';
    const matched = voices.filter((v) => (v.lang || '').toLowerCase().startsWith(prefix));
    if (!matched.length) return null;
    if (lang === 'ar') {
      return (
        matched.find((v) => /natural|online|google|hoda|salma|zariyah|shakir|naayf/i.test(v.name) && /ar-sa|ar-eg|ar/i.test(v.lang)) ||
        matched.find((v) => /ar-sa|ar-eg/i.test(v.lang)) ||
        matched[0]
      );
    }
    return matched.find((v) => /natural|google|microsoft|samantha|aria|zira|jenny/i.test(v.name)) || matched[0];
  }

  function notify() {
    if (typeof onStateChange === 'function') {
      onStateChange({
        isPlaying,
        isPaused,
        title: currentTitle,
        lang: currentLang,
        rate,
        index: currentIndex,
        total: queue.length
      });
    }
  }

  function speakNext(token) {
    if (!synth || !isPlaying || token !== sessionToken || currentIndex >= queue.length) {
      if (token === sessionToken) stop();
      return;
    }
    const chunk = queue[currentIndex];
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = currentLang === 'en' ? 'en-US' : 'ar-SA';
    const v = pickVoice(currentLang);
    if (v) u.voice = v;
    u.rate = rate;
    u.pitch = 1.0;

    u.onend = () => {
      if (!isPlaying || token !== sessionToken) return;
      currentIndex++;
      if (currentIndex < queue.length) {
        notify();
        speakNext(token);
      } else {
        stop();
      }
    };
    u.onerror = () => {
      if (token === sessionToken) stop();
    };

    notify();
    synth.speak(u);
  }

  function speak({ title, text, lang = 'ar', speed = 1.0 }) {
    if (!synth) return false;
    sessionToken++;
    const myToken = sessionToken;
    synth.cancel();
    currentLang = lang === 'en' ? 'en' : 'ar';
    rate = Math.min(1.5, Math.max(0.7, Number(speed) || 1.0));
    currentTitle = title || (currentLang === 'en' ? 'Audio Narration' : 'التعليق الصوتي');
    const cleaned = cleanTextForSpeech(text, currentLang);
    if (!cleaned) return false;
    queue = splitIntoChunks(cleaned);
    currentIndex = 0;
    isPlaying = true;
    isPaused = false;
    speakNext(myToken);
    return true;
  }

  function togglePause() {
    if (!synth || !isPlaying) return;
    if (isPaused) {
      synth.resume();
      isPaused = false;
    } else {
      synth.pause();
      isPaused = true;
    }
    notify();
  }

  function setSpeed(newRate) {
    rate = Math.min(1.5, Math.max(0.7, Number(newRate) || 1.0));
    if (isPlaying && !isPaused) {
      sessionToken++;
      const myToken = sessionToken;
      synth.cancel();
      speakNext(myToken);
    } else {
      notify();
    }
  }

  function stop() {
    sessionToken++;
    if (synth) synth.cancel();
    isPlaying = false;
    isPaused = false;
    queue = [];
    currentIndex = 0;
    notify();
  }

  global.TawazonAudio = {
    speak,
    togglePause,
    setSpeed,
    stop,
    setListener(fn) { onStateChange = fn; },
    getState() {
      return { isPlaying, isPaused, title: currentTitle, lang: currentLang, rate, index: currentIndex, total: queue.length };
    }
  };
})(window);
