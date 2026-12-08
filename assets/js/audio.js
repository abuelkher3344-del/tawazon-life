/* ============================================================
   Tawazon Life — Professional Read & Listen Audio Engine
   Chunked anti-stutter narration • Pure AR / EN voice matching
   Play / Pause / Resume / Stop / Speed / Language controls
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
      // Strip emojis and pictographs so TTS never reads symbol names
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
      .replace(/[•|✓✕▸▾⏮⏭▶️⏸️↺]/g, '، ')
      .replace(/\s+/g, ' ')
      .trim();

    if (lang === 'ar') {
      // Remove isolated Latin abbreviations only if they would cause awkward mixing, keep numbers & common terms readable
      txt = txt.replace(/\bBMI\b/g, 'مؤشر كتلة الجسم')
        .replace(/\bBMR\b/g, 'معدل الحرق الأساسي')
        .replace(/\bTDEE\b/g, 'الحرق اليومي الكلي')
        .replace(/\bSPF\b/g, 'عامل الحماية')
        .replace(/\bPWA\b/g, 'تطبيق الويب');
    }
    return txt;
  }

  function splitIntoChunks(text) {
    // Split cleanly by Arabic/English sentence delimiters into comfortable 120-180 char chunks (prevents Chrome/Android TTS stalls!)
    const parts = text.split(/(?<=[.!?؟،\n])\s+/).filter((s) => s.trim().length > 1);
    const chunks = [];
    let buf = '';
    for (const part of parts) {
      if ((buf + ' ' + part).trim().length > 170 && buf) {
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
    // Prefer natural / Google / Microsoft voices
    return matched.find((v) => /natural|google|microsoft|hoda|salma|samantha|aria|zira/i.test(v.name)) || matched[0];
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

  function speakNext() {
    if (!synth || !isPlaying || currentIndex >= queue.length) {
      stop();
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
      if (!isPlaying) return;
      currentIndex++;
      if (currentIndex < queue.length) {
        notify();
        speakNext();
      } else {
        stop();
      }
    };
    u.onerror = () => {
      stop();
    };

    notify();
    synth.speak(u);
  }

  function speak({ title, text, lang = 'ar', speed = 1.0 }) {
    if (!synth) return false;
    synth.cancel();
    currentLang = lang === 'en' ? 'en' : 'ar';
    rate = Math.min(1.5, Math.max(0.7, Number(speed) || 1.0));
    currentTitle = title || (currentLang === 'en' ? 'Audio Reading' : 'القراءة الصوتية');
    const cleaned = cleanTextForSpeech(text, currentLang);
    if (!cleaned) return false;
    queue = splitIntoChunks(cleaned);
    currentIndex = 0;
    isPlaying = true;
    isPaused = false;
    speakNext();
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
      // Restart current chunk smoothly at new speed
      synth.cancel();
      speakNext();
    } else {
      notify();
    }
  }

  function stop() {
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
    getState() { return { isPlaying, isPaused, title: currentTitle, lang: currentLang, rate, index: currentIndex, total: queue.length }; }
  };
})(window);
