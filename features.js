/* FREE AI ROCK — Image questions (upload, paste, drag-drop), full Malayalam/English UI sync,
   and continuous Voice conversation with live acoustic status banner. */
(() => {
  if (window.__freeAiRockFeatures) return;
  window.__freeAiRockFeatures = true;

  const $ = (s) => document.querySelector(s);
  const i18n = window.FAR_I18N;
  const app = window.FAR_APP;
  if (!i18n || !app) return;

  const t = () => i18n.t();
  const getLang = () => i18n.getLang();

  let voiceMode = false;
  let recognition = null;
  let waitingForAnswer = false;
  let dragDepth = 0;

  // ==================== FULL BILINGUAL UI SYNC ====================
  function applyLanguage() {
    const d = t();
    const lang = getLang();

    document.documentElement.lang = lang;
    document.title = d.docTitle;

    // Text content bindings
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (d[key] !== undefined) el.textContent = d[key];
    });

    // Placeholders & ARIA
    const setAttr = (sel, attr, val) => {
      const el = $(sel);
      if (el && val !== undefined) el.setAttribute(attr, val);
    };

    const search = $('#search');
    if (search) search.placeholder = d.searchPlaceholder;
    setAttr('#search', 'aria-label', d.searchAria);
    setAttr('#searchClear', 'aria-label', d.clearSearch);

    const prompt = $('#prompt');
    if (prompt) prompt.placeholder = d.ask;
    setAttr('#prompt', 'aria-label', d.promptAria);

    setAttr('#new', 'aria-label', d.newChatAria);
    setAttr('#open', 'aria-label', d.openHistoryAria);
    setAttr('#close', 'aria-label', d.closeHistoryAria);
    setAttr('#collapseSidebar', 'aria-label', d.toggleSidebarAria);
    setAttr('#rename', 'aria-label', d.renameChatAria);
    setAttr('#topSettings', 'aria-label', d.openSettingsAria);
    setAttr('#closeSettings', 'aria-label', d.closeSettingsAria);
    setAttr('#quickThemeBtn', 'aria-label', d.quickThemeAria);
    setAttr('#headerLangToggle', 'aria-label', d.quickLangAria);
    setAttr('#imageBtn', 'aria-label', d.imageAria);
    setAttr('#imageRemoveBtn', 'aria-label', d.removeImageAria);
    setAttr('#mic', 'aria-label', d.speakAria);
    setAttr('#scrollBottom', 'aria-label', d.scrollBottomAria);

    // Model select option labels (keep exact values intact)
    const modelMap = {
      openai: d.modelFree,
      'gemini-1.5-flash': d.modelGemini,
      'gpt-4o-mini': d.modelGpt,
      'llama-3.1-8b-instant': d.modelLlama
    };
    setAttr('#model', 'aria-label', d.modelAria);
    document.querySelectorAll('#model option').forEach((opt) => {
      if (modelMap[opt.value]) opt.textContent = modelMap[opt.value];
    });

    // Theme select options
    const themeMap = { dark: d.themeDark, light: d.themeLight, system: d.themeSystem };
    document.querySelectorAll('#theme option').forEach((opt) => {
      if (themeMap[opt.value]) opt.textContent = themeMap[opt.value];
    });

    // Voice button label
    const voiceLabel = $('#voiceChatLabel');
    if (voiceLabel) voiceLabel.textContent = voiceMode ? d.voiceStop : d.voiceChat;
    setAttr('#voiceChat', 'aria-label', voiceMode ? d.voiceStopAria : d.voiceChatAria);

    // Refresh dynamic areas
    app.syncLangControls();
    app.applyTheme();
    app.updateModeIndicators();
    app.renderGhStatus();
    app.renderMessages(false);
    app.renderHistory();
    app.syncComposer();

    // Update Settings input placeholders if modal is open
    const modal = $('#modal');
    if (modal?.open) {
      const cfg = (() => { try { return JSON.parse(localStorage.getItem('free-ai-rock-config') || '{}'); } catch { return {}; } })();
      $('#endpoint').placeholder = cfg.endpoint ? d.endpointSavedPlaceholder : d.endpointPlaceholder;
      $('#key').placeholder = cfg.apiKey ? d.keySavedPlaceholder : d.keyPlaceholder;
      $('#ghToken').placeholder = cfg.ghToken ? d.ghTokenSavedPlaceholder : d.ghTokenPlaceholder;
    }
  }

  function switchLanguage(next) {
    i18n.setLang(next);
    app.setStatus(t().langSwitched);
  }

  i18n.onChange(applyLanguage);

  $('#language').addEventListener('change', (e) => {
    switchLanguage(e.target.value);
  });

  $('#headerLangToggle').addEventListener('click', () => {
    switchLanguage(getLang() === 'ml' ? 'en' : 'ml');
  });

  $('#langCardMl').addEventListener('click', () => switchLanguage('ml'));
  $('#langCardEn').addEventListener('click', () => switchLanguage('en'));

  // ==================== IMAGE UPLOAD, PASTE & DRAG-DROP ====================
  function formatBytes(bytes) {
    if (!bytes) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function processImageFile(file) {
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      app.setStatus(t().badImage, true);
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      app.setStatus(t().bigImage, true);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        app.setPendingImage({
          dataUrl,
          name: file.name || 'image.jpg',
          sizeLabel: canvas.width + '×' + canvas.height + (file.size ? ' · ' + formatBytes(file.size) : '')
        });
        $('#prompt').focus();
      } catch {
        app.setStatus(t().badImage, true);
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      app.setStatus(t().badImage, true);
    };
    img.src = url;
  }

  $('#imageBtn').addEventListener('click', () => $('#imageInput').click());
  $('#imageRemoveBtn').addEventListener('click', () => app.clearPendingImage());

  $('#imageInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    processImageFile(file);
  });

  // Paste image directly from clipboard (Ctrl+V / mobile paste)
  document.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          processImageFile(file);
          return;
        }
      }
    }
  });

  // Drag-and-drop image anywhere onto the app
  const dropOverlay = $('#dropOverlay');
  window.addEventListener('dragenter', (e) => {
    if (!e.dataTransfer?.types?.includes('Files')) return;
    dragDepth++;
    dropOverlay.classList.add('show');
  });
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) dropOverlay.classList.remove('show');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.remove('show');
    const file = e.dataTransfer?.files?.[0];
    if (file) processImageFile(file);
  });

  // ==================== VOICE CONVERSATION ====================
  const voiceBanner = $('#voiceBanner');
  const voiceBannerText = $('#voiceBannerText');
  const voiceBtn = $('#voiceChat');

  function setBannerText(msg) {
    if (voiceBannerText) voiceBannerText.textContent = msg;
  }

  function pickVoice(langCode) {
    const voices = window.speechSynthesis?.getVoices?.() || [];
    return voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langCode.toLowerCase())) ||
           voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langCode.slice(0, 2))) ||
           null;
  }

  function speak(text, done) {
    if (!('speechSynthesis' in window) || !text.trim()) {
      done && done();
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*_`#>\[\]]/g, ' '));
    const speechLang = getLang() === 'ml' ? 'ml-IN' : 'en-IN';
    u.lang = speechLang;
    const matched = pickVoice(speechLang);
    if (matched) u.voice = matched;
    let finished = false;
    const finish = () => {
      if (!finished) {
        finished = true;
        done && done();
      }
    };
    u.onend = finish;
    u.onerror = finish;
    // Safety fallback when browser lacks installed voice and skips onend
    setTimeout(finish, Math.min(20000, Math.max(4000, text.length * 120)));
    app.setStatus(t().speaking);
    setBannerText(t().voiceLiveSpeaking);
    window.speechSynthesis.speak(u);
  }

  function listen() {
    if (!voiceMode || waitingForAnswer) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      app.setStatus(t().noVoice, true);
      stopVoice();
      return;
    }
    recognition = new SR();
    recognition.lang = getLang() === 'ml' ? 'ml-IN' : 'en-IN';
    recognition.interimResults = false;
    app.setStatus(t().listening);
    setBannerText(t().voiceLiveListening);

    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript.trim();
      if (!text) {
        listen();
        return;
      }
      $('#prompt').value = text;
      waitingForAnswer = true;
      app.setStatus(t().heard);
      setBannerText(t().voiceLiveThinking);
      $('#form').requestSubmit();
      waitForAnswer();
    };

    recognition.onerror = (e) => {
      if (!voiceMode) return;
      if (e.error === 'no-speech') {
        listen();
        return;
      }
      app.setStatus(t().noHear, true);
      stopVoice();
    };

    try {
      recognition.start();
    } catch {}
  }

  function waitForAnswer() {
    const started = Date.now();
    const timer = setInterval(() => {
      const bubbles = document.querySelectorAll('.message.assistant .bubble');
      const last = bubbles[bubbles.length - 1];
      const done = !app.isGenerating() && last && last.textContent.trim();
      if (done || Date.now() - started > 120000 || !voiceMode) {
        clearInterval(timer);
        waitingForAnswer = false;
        if (!voiceMode) return;
        if (last && last.textContent.trim()) speak(last.textContent, listen);
        else listen();
      }
    }, 300);
  }

  function stopVoice() {
    voiceMode = false;
    waitingForAnswer = false;
    try { recognition && recognition.abort(); } catch {}
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    voiceBtn.setAttribute('aria-pressed', 'false');
    voiceBanner.classList.remove('show');
    $('#voiceChatLabel').textContent = t().voiceChat;
    voiceBtn.setAttribute('aria-label', t().voiceChatAria);
  }

  voiceBtn.addEventListener('click', () => {
    if (voiceMode) {
      stopVoice();
      app.setStatus(t().voiceOff);
      return;
    }
    voiceMode = true;
    voiceBtn.setAttribute('aria-pressed', 'true');
    voiceBanner.classList.add('show');
    $('#voiceChatLabel').textContent = t().voiceStop;
    voiceBtn.setAttribute('aria-label', t().voiceStopAria);
    listen();
  });

  $('#voiceBannerStop').addEventListener('click', () => {
    stopVoice();
    app.setStatus(t().voiceOff);
  });

  // One-shot Speak dictation respecting selected language
  const micBtn = $('#mic');
  micBtn.addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      app.setStatus(t().noVoice, true);
      return;
    }
    const rec = new SR();
    rec.lang = getLang() === 'ml' ? 'ml-IN' : 'en-IN';
    rec.interimResults = false;
    micBtn.classList.add('is-listening');
    app.setStatus(t().listening);
    rec.onresult = (ev) => {
      $('#prompt').value = ev.results[0][0].transcript;
      app.syncComposer();
      app.setStatus(t().heardShort);
    };
    rec.onerror = () => app.setStatus(t().noHear, true);
    rec.onend = () => micBtn.classList.remove('is-listening');
    try { rec.start(); } catch { micBtn.classList.remove('is-listening'); }
  });

  // Initial sync
  applyLanguage();
})();
