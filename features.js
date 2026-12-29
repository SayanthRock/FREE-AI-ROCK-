/* FREE AI ROCK: image questions, Malayalam/English UI, voice conversation.
   Loaded after the main inline script. No keys are added here: the image is
   sent only to the AI endpoint already configured in Settings (or the free
   endpoint), as an OpenAI-style image_url part. If that provider/model does
   not accept images, its real error is shown by the main chat code. */
(() => {
  if (window.__freeAiRockFeatures) return;
  window.__freeAiRockFeatures = true;

  const $ = (s) => document.querySelector(s);
  const LANG_KEY = 'free-ai-rock-language';
  const CHAT_KEY = 'free-ai-rock-chats';
  let lang = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ml';
  let pendingImage = '';
  let pendingName = '';
  let voiceMode = false;
  let recognition = null;
  let waitingForAnswer = false;

  const T = {
    ml: {
      newChat: '＋ പുതിയ chat', search: 'Chat തിരയൂ', settings: '⚙ Settings',
      title: 'പുതിയ സംഭാഷണം', ask: 'എന്തും ചോദിക്കൂ…', hint: 'Enter അമർത്തി അയക്കൂ · Shift+Enter പുതിയ വരി',
      speak: '🎤 സംസാരിക്കൂ', send: 'അയക്കൂ ↑', stop: 'നിർത്തൂ ■', image: '🖼️ Image',
      voiceChat: '🎙️ Voice chat', voiceStop: '⏹ Voice നിർത്തൂ', remove: 'Image നീക്കൂ',
      imageReady: 'Image തയ്യാറാണ്. ചോദ്യം എഴുതി അയക്കൂ.',
      defaultImageQ: 'ഈ image-ൽ എന്താണ്? മലയാളത്തിൽ പറയൂ.',
      listening: 'കേൾക്കുന്നുണ്ട്… സംസാരിക്കൂ', heard: 'കേട്ടു. മറുപടി തയ്യാറാക്കുന്നുണ്ട്…',
      speaking: 'മറുപടി പറയുന്നുണ്ട്…', voiceOff: 'Voice chat നിർത്തി.',
      noVoice: 'ഈ browser-ൽ voice input ഇല്ല. Type ചെയ്യൂ.',
      noHear: 'കേൾക്കാൻ പറ്റിയില്ല. Mic permission നോക്കി വീണ്ടും ശ്രമിക്കൂ.',
      badImage: 'Image വായിക്കാൻ പറ്റിയില്ല. വേറെ image തിരഞ്ഞെടുക്കൂ.',
      bigImage: 'Image വളരെ വലുതാണ്. 12 MB-യിൽ താഴെയുള്ളത് തിരഞ്ഞെടുക്കൂ.',
      emptyEyebrow: 'ശക്തമായ AI. എളുപ്പമുള്ള ഉപയോഗം.',
      emptyTitle: 'Image അയച്ച് ചോദിക്കൂ.<br>മലയാളത്തിൽ സംസാരിക്കൂ.',
      emptyText: 'Free AI ഇപ്പോൾ പ്രവർത്തിക്കും, API key-യും login-ഉം വേണ്ട. Type ചെയ്യൂ, സംസാരിക്കൂ, അല്ലെങ്കിൽ image അയക്കൂ.',
      suggestions: ['ഒരു കാര്യം ലളിതമായി പറയൂ', 'എന്റെ code നോക്കൂ', 'ഒരു project plan ചെയ്യൂ'],
      generating: 'മറുപടി തയ്യാറാക്കുന്നുണ്ട്…', stopped: 'നിർത്തി',
      language: 'ഭാഷ', workspace: 'Workspace settings'
    },
    en: {
      newChat: '＋ New chat', search: 'Search chats', settings: '⚙ Settings',
      title: 'New conversation', ask: 'Ask anything...', hint: 'Enter to send · Shift+Enter for newline',
      speak: '🎤 Speak', send: 'Send ↑', stop: 'Stop ■', image: '🖼️ Image',
      voiceChat: '🎙️ Voice chat', voiceStop: '⏹ Stop voice', remove: 'Remove image',
      imageReady: 'Image ready. Write your question and send.',
      defaultImageQ: 'What is in this image? Please explain it.',
      listening: 'Listening… speak now', heard: 'Heard you. Preparing the reply…',
      speaking: 'Speaking the reply…', voiceOff: 'Voice chat stopped.',
      noVoice: 'Voice input is not supported in this browser. Type instead.',
      noHear: 'Could not hear. Check mic permission and try again.',
      badImage: 'Could not read that image. Choose another image.',
      bigImage: 'That image is too large. Choose one under 12 MB.',
      emptyEyebrow: 'Powerful AI. Simple experience.',
      emptyTitle: 'Ask with an image.<br>Talk in Malayalam or English.',
      emptyText: 'Free AI works now, no API key or login needed. Type, speak, or send an image.',
      suggestions: ['Explain a complex idea', 'Review my code', 'Plan a project'],
      generating: 'Generating…', stopped: 'Generation stopped',
      language: 'Language', workspace: 'Workspace settings'
    }
  };
  const t = () => T[lang];
  const status = (x, error = false) => {
    const el = $('#status');
    if (el) { el.textContent = x; el.className = 'status' + (error ? ' error' : ''); }
  };

  const style = document.createElement('style');
  style.textContent = `
    .feature-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .feature-btn{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--panel2);color:var(--text);font-weight:600}
    .feature-btn[aria-pressed="true"]{background:var(--accent);color:oklch(18% .03 190)}
    .lang-select{border:1px solid var(--line);border-radius:11px;background:var(--bg);color:var(--text);padding:9px}
    .image-preview{display:none;align-items:center;gap:10px;margin:0 auto 8px;max-width:780px;border:1px solid var(--line);border-radius:14px;padding:8px;background:var(--panel)}
    .image-preview.show{display:flex}.image-preview img{width:54px;height:54px;object-fit:cover;border-radius:10px}
    .image-preview span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:13px}
    .bubble img.chat-image{display:block;max-width:min(100%,420px);max-height:420px;border-radius:12px;margin-bottom:8px}
    @media(max-width:760px){.hint{display:none}.feature-btn{padding:9px 10px}}`;
  document.head.append(style);

  // ---- Controls -----------------------------------------------------------
  const form = $('#form');
  const row = form.querySelector('.composer-row');
  const actions = row.lastElementChild;
  actions.classList.add('feature-row');

  const langSelect = document.createElement('select');
  langSelect.id = 'language';
  langSelect.className = 'lang-select';
  langSelect.setAttribute('aria-label', 'Language / ഭാഷ');
  langSelect.innerHTML = '<option value="ml">മലയാളം</option><option value="en">English</option>';
  langSelect.value = lang;

  const imageBtn = document.createElement('button');
  imageBtn.type = 'button'; imageBtn.id = 'imageBtn'; imageBtn.className = 'feature-btn';
  const imageInput = document.createElement('input');
  imageInput.type = 'file'; imageInput.id = 'imageInput';
  imageInput.accept = 'image/*'; imageInput.hidden = true;

  const voiceBtn = document.createElement('button');
  voiceBtn.type = 'button'; voiceBtn.id = 'voiceChat'; voiceBtn.className = 'feature-btn';
  voiceBtn.setAttribute('aria-pressed', 'false');

  actions.prepend(langSelect, imageBtn, voiceBtn);
  form.append(imageInput);

  const preview = document.createElement('div');
  preview.className = 'image-preview'; preview.id = 'imagePreview';
  preview.innerHTML = '<img alt=""><span></span><button type="button" class="feature-btn"></button>';
  form.before(preview);
  preview.querySelector('button').onclick = () => setPendingImage('', '');

  function setPendingImage(dataUrl, name) {
    pendingImage = dataUrl; pendingName = name;
    preview.classList.toggle('show', !!dataUrl);
    if (dataUrl) {
      preview.querySelector('img').src = dataUrl;
      preview.querySelector('span').textContent = name || 'image';
      status(t().imageReady);
    }
  }

  imageBtn.onclick = () => imageInput.click();
  imageInput.onchange = () => {
    const file = imageInput.files && imageInput.files[0];
    imageInput.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { status(t().badImage, true); return; }
    if (file.size > 12 * 1024 * 1024) { status(t().bigImage, true); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        setPendingImage(canvas.toDataURL('image/jpeg', 0.82), file.name);
        $('#prompt').focus();
      } catch { status(t().badImage, true); }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { URL.revokeObjectURL(url); status(t().badImage, true); };
    img.src = url;
  };

  // ---- Language -----------------------------------------------------------
  function applyLanguage() {
    document.documentElement.lang = lang === 'ml' ? 'ml' : 'en';
    langSelect.value = lang;
    const set = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    set('#new', t().newChat); set('#settings', t().settings);
    const search = $('#search'); if (search) search.placeholder = t().search;
    const prompt = $('#prompt'); if (prompt) prompt.placeholder = t().ask;
    set('.hint', t().hint); set('#mic', t().speak);
    imageBtn.textContent = t().image;
    voiceBtn.textContent = voiceMode ? t().voiceStop : t().voiceChat;
    preview.querySelector('button').textContent = t().remove;
    const send = $('#send');
    if (send) send.textContent = send.classList.contains('stop') ? t().stop : t().send;
    const title = $('#title');
    if (title && (title.textContent === T.ml.title || title.textContent === T.en.title || title.textContent === 'New conversation')) {
      title.textContent = t().title;
    }
    const empty = $('.empty');
    if (empty) {
      const eyebrow = empty.querySelector('.eyebrow');
      const h2 = empty.querySelector('h2');
      const p = empty.querySelector('p');
      if (eyebrow && eyebrow.textContent !== t().emptyEyebrow) eyebrow.textContent = t().emptyEyebrow;
      if (h2 && h2.innerHTML !== t().emptyTitle) h2.innerHTML = t().emptyTitle;
      if (p && p.textContent !== t().emptyText) p.textContent = t().emptyText;
      empty.querySelectorAll('.suggestion').forEach((b, i) => {
        if (t().suggestions[i] && b.textContent !== t().suggestions[i]) b.textContent = t().suggestions[i];
      });
    }
    renderStoredImages();
  }
  langSelect.onchange = () => {
    lang = langSelect.value === 'en' ? 'en' : 'ml';
    localStorage.setItem(LANG_KEY, lang);
    applyLanguage();
    status(lang === 'ml' ? 'ഭാഷ മലയാളം ആക്കി.' : 'Language set to English.');
  };

  // ---- Sending the image with the question --------------------------------
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    try {
      if (pendingImage && init && typeof init.body === 'string') {
        const body = JSON.parse(init.body);
        if (Array.isArray(body.messages)) {
          const sentImage = pendingImage;
          const sentName = pendingName;
          for (let i = body.messages.length - 1; i >= 0; i--) {
            if (body.messages[i].role === 'user') {
              const text = typeof body.messages[i].content === 'string'
                ? body.messages[i].content : t().defaultImageQ;
              body.messages[i] = {
                role: 'user',
                content: [
                  { type: 'text', text },
                  { type: 'image_url', image_url: { url: sentImage } }
                ]
              };
              break;
            }
          }
          init = { ...init, body: JSON.stringify(body) };
          setPendingImage('', '');
          setTimeout(() => rememberImage(sentImage, sentName), 0);
        }
      }
    } catch { /* not a chat request: send it unchanged */ }
    return originalFetch(input, init);
  };

  function readChats() {
    try { return JSON.parse(localStorage.getItem(CHAT_KEY)) || []; } catch { return []; }
  }
  function activeStoredChat(chats) {
    const title = $('#title')?.textContent;
    return chats.find((c) => c.title === title) || chats[0];
  }
  function rememberImage(dataUrl, name) {
    // Show it straight away in the user bubble.
    const bubbles = document.querySelectorAll('.message.user .bubble');
    const bubble = bubbles[bubbles.length - 1];
    if (bubble && !bubble.querySelector('img.chat-image')) {
      const img = document.createElement('img');
      img.className = 'chat-image'; img.src = dataUrl;
      img.alt = name || 'Uploaded image';
      bubble.prepend(img);
    }
    // The main script saves the chat only after the reply finishes, so keep
    // trying to attach the image to the saved chat until it exists.
    let tries = 0;
    const persist = () => {
      tries++;
      try {
        const chats = readChats();
        const chat = activeStoredChat(chats);
        const user = chat && [...chat.messages].reverse().find((m) => m.role === 'user');
        if (user) {
          user.image = dataUrl;
          user.imageName = name;
          localStorage.setItem(CHAT_KEY, JSON.stringify(chats));
          renderStoredImages();
          return;
        }
      } catch { /* storage full: the question was still sent */ }
      if (tries < 40) setTimeout(persist, 500);
    };
    persist();
  }
  function renderStoredImages() {
    const chats = readChats();
    const chat = activeStoredChat(chats);
    if (!chat) return;
    const userMessages = chat.messages.filter((m) => m.role === 'user');
    document.querySelectorAll('.message.user .bubble').forEach((bubble, i) => {
      const msg = userMessages[i];
      if (msg && msg.image && !bubble.querySelector('img.chat-image')) {
        const img = document.createElement('img');
        img.className = 'chat-image'; img.src = msg.image;
        img.alt = msg.imageName || 'Uploaded image';
        bubble.prepend(img);
      }
    });
  }

  form.addEventListener('submit', () => {
    const prompt = $('#prompt');
    if (pendingImage && !prompt.value.trim()) prompt.value = t().defaultImageQ;
  }, true);

  // Regenerate should resend the same image.
  document.addEventListener('click', (e) => {
    const retry = e.target.closest && e.target.closest('[data-retry]');
    if (!retry) return;
    const chat = activeStoredChat(readChats());
    const user = chat && [...chat.messages].reverse().find((m) => m.role === 'user');
    if (user && user.image) { pendingImage = user.image; pendingName = user.imageName || 'image'; }
  }, true);

  // ---- Voice conversation ---------------------------------------------------
  function speak(text, done) {
    if (!('speechSynthesis' in window) || !text.trim()) { done && done(); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*_`#]/g, ''));
    u.lang = lang === 'ml' ? 'ml-IN' : 'en-IN';
    let finished = false;
    const finish = () => { if (!finished) { finished = true; done && done(); } };
    u.onend = finish;
    u.onerror = finish;
    // Some browsers never fire onend when no voice is installed; do not
    // leave the voice conversation stuck waiting for it.
    setTimeout(finish, Math.min(20000, Math.max(4000, text.length * 120)));
    status(t().speaking);
    speechSynthesis.speak(u);
  }

  function listen() {
    if (!voiceMode || waitingForAnswer) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { status(t().noVoice, true); stopVoice(); return; }
    recognition = new SR();
    recognition.lang = lang === 'ml' ? 'ml-IN' : 'en-IN';
    recognition.interimResults = false;
    status(t().listening);
    recognition.onresult = (e) => {
      const text = e.results[0][0].transcript.trim();
      if (!text) { listen(); return; }
      $('#prompt').value = text;
      waitingForAnswer = true;
      status(t().heard);
      form.requestSubmit();
      waitForAnswer();
    };
    recognition.onerror = (e) => {
      if (!voiceMode) return;
      if (e.error === 'no-speech') { listen(); return; }
      status(t().noHear, true);
      stopVoice();
    };
    try { recognition.start(); } catch { /* already listening */ }
  }

  function waitForAnswer() {
    const started = Date.now();
    const timer = setInterval(() => {
      const send = $('#send');
      const bubbles = document.querySelectorAll('.message.assistant .bubble');
      const last = bubbles[bubbles.length - 1];
      const done = send && !send.classList.contains('stop') && last && last.textContent.trim();
      if (done || Date.now() - started > 120000 || !voiceMode) {
        clearInterval(timer);
        waitingForAnswer = false;
        if (!voiceMode) return;
        if (last && last.textContent.trim()) speak(last.textContent, listen);
        else listen();
      }
    }, 350);
  }

  function stopVoice() {
    voiceMode = false;
    waitingForAnswer = false;
    try { recognition && recognition.abort(); } catch {}
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    voiceBtn.setAttribute('aria-pressed', 'false');
    applyLanguage();
  }
  voiceBtn.onclick = () => {
    if (voiceMode) { stopVoice(); status(t().voiceOff); return; }
    voiceMode = true;
    voiceBtn.setAttribute('aria-pressed', 'true');
    applyLanguage();
    listen();
  };

  // One-shot Speak button follows the selected language too.
  $('#mic').addEventListener('click', (e) => {
    e.preventDefault(); e.stopImmediatePropagation();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { status(t().noVoice, true); return; }
    const rec = new SR();
    rec.lang = lang === 'ml' ? 'ml-IN' : 'en-IN';
    rec.interimResults = false;
    status(t().listening);
    rec.onresult = (ev) => {
      $('#prompt').value = ev.results[0][0].transcript;
      status(lang === 'ml' ? 'കേട്ടു. അയക്കൂ അമർത്തൂ.' : 'Heard you. Tap Send.');
    };
    rec.onerror = () => status(t().noHear, true);
    rec.start();
  }, true);

  // Keep translated labels + stored images after the main script redraws.
  let applying = false;
  const observer = new MutationObserver(() => {
    if (applying) return;
    applying = true;
    requestAnimationFrame(() => { applyLanguage(); applying = false; });
  });
  observer.observe($('#messages'), { childList: true, subtree: true });

  applyLanguage();
})();
