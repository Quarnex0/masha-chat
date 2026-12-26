(() => {
  const $ = (s, root = document) => root.querySelector(s);
  const START = new Date(2026, 6, 29); // 29 июля 2026
  const DAY = 86400000;

  /* ---------- Даты и слова ---------- */
  function plural(n, one, few, many){
    const n10 = n % 10, n100 = n % 100;
    if(n10 === 1 && n100 !== 11) return one;
    if(n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }
  const dayWord = n => plural(n, 'день', 'дня', 'дней');
  const monthWord = n => plural(n, 'месяц', 'месяца', 'месяцев');
  const fmt = n => Number(n).toLocaleString('ru-RU');
  function daysTogether(){
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.max(0, Math.floor((today - START) / DAY));
  }
  function nextMilestone(){
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let months = (today.getFullYear() - START.getFullYear()) * 12 + (today.getMonth() - START.getMonth()) - (today.getDate() < START.getDate() ? 1 : 0);
    if(months < 0) months = 0;
    const m = months + 1;
    const first = new Date(START.getFullYear(), START.getMonth() + m, 1);
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const date = new Date(first.getFullYear(), first.getMonth(), Math.min(START.getDate(), lastDay));
    const left = Math.max(0, Math.ceil((date - today) / DAY));
    const dateStr = date.getFullYear() === today.getFullYear()
      ? date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
      : date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    const text = left === 0
      ? 'сегодня ровно ' + m + ' ' + monthWord(m) + ' ♡'
      : 'до ' + m + ' ' + monthWord(m) + ' — ' + left + ' ' + dayWord(left);
    return { text, dateStr };
  }

  /* ---------- Элементы ---------- */
  const messages = $('#messages');
  const chatStatus = $('#chatStatus'), statusText = $('#statusText');
  const skipRow = $('#skipRow'), skipBtn = $('#skipBtn');
  const composer = $('#composer'), replyHint = $('#replyHint');
  const replyChips = $('#replyChips'), replyForm = $('#replyForm');
  const replyInput = $('#replyInput'), replySend = $('#replySend');
  const soundToggle = $('#soundToggle');

  /* ---------- Звук сообщений (тихие блипы, можно выключить) ---------- */
  let audioCtx = null;
  let soundOn = localStorage.getItem('chat-sound') !== 'off';
  function syncSound(){
    soundToggle.classList.toggle('muted', !soundOn);
    soundToggle.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    soundToggle.title = soundOn ? 'Звук сообщений включён' : 'Звук сообщений выключен';
  }
  function beep(kind = 'in'){
    if(!soundOn) return;
    try{
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return;
      audioCtx = audioCtx || new AC();
      if(audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const t = audioCtx.currentTime;
      const tones = { in: [520, 720], out: [700, 520], final: [520, 780] };
      const [f1, f2] = tones[kind] || tones.in;
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(f2, t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(kind === 'final' ? 0.045 : 0.03, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'final' ? 0.5 : 0.16));
      o.connect(g); g.connect(audioCtx.destination);
      o.start(t); o.stop(t + (kind === 'final' ? 0.55 : 0.2));
      if(kind === 'final'){
        const o2 = audioCtx.createOscillator(), g2 = audioCtx.createGain();
        o2.type = 'triangle';
        o2.frequency.setValueAtTime(1040, t + 0.12);
        o2.frequency.exponentialRampToValueAtTime(1320, t + 0.3);
        g2.gain.setValueAtTime(0.0001, t + 0.12);
        g2.gain.exponentialRampToValueAtTime(0.026, t + 0.15);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
        o2.connect(g2); g2.connect(audioCtx.destination);
        o2.start(t + 0.12); o2.stop(t + 0.55);
      }
    }catch(_){}
  }
  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    localStorage.setItem('chat-sound', soundOn ? 'on' : 'off');
    syncSound();
    if(soundOn) beep('in');
  });
  syncSound();

  /* ---------- Фон: звёзды, сердечки, салют ---------- */
  const canvas = $('#fx'), ctx = canvas.getContext('2d');
  let W = innerWidth, H = innerHeight, DPR = 1, lastT = 0, ambTimer = 700;
  let stars = [], particles = [], ambient = [];
  const COLORS = ['#ff7d95', '#ffb38a', '#6fe3d2', '#9aa6ff', '#ffe0e8'];

  function makeStars(){
    const count = W < 600 ? 26 : 44;
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + 0.4,
      vy: 0.05 + Math.random() * 0.22, a: Math.random() * 6.283, sp: 0.008 + Math.random() * 0.02,
      dx: (Math.random() - 0.5) * 0.14
    }));
  }
  function resize(){
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    makeStars();
  }
  function heartPath(g, x, y, s, rot){
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    g.beginPath();
    g.moveTo(0, 0.36);
    g.bezierCurveTo(-0.62, -0.08, -0.8, -0.68, -0.36, -0.76);
    g.bezierCurveTo(-0.14, -0.8, 0, -0.62, 0, -0.46);
    g.bezierCurveTo(0, -0.62, 0.14, -0.8, 0.36, -0.76);
    g.bezierCurveTo(0.8, -0.68, 0.62, -0.08, 0, 0.36);
    g.closePath(); g.restore();
  }
  function spawnHearts(n, x, y, spread){
    const ox = x ?? W / 2, oy = y ?? H - 110;
    for(let i = 0; i < n; i++){
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * (spread || 2.1);
      const sp = 2.6 + Math.random() * 5.2;
      particles.push({
        type: 'heart', x: ox + (Math.random() - 0.5) * 46, y: oy + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * sp + (Math.random() - 0.5) * 1.4, vy: Math.sin(ang) * sp - 1.1,
        g: 0.075 + Math.random() * 0.05, s: 7 + Math.random() * 10,
        rot: (Math.random() - 0.5) * 0.7, vr: (Math.random() - 0.5) * 0.14,
        life: 1, decay: 0.0055 + Math.random() * 0.0045,
        color: COLORS[(Math.random() * COLORS.length) | 0]
      });
    }
    for(let i = 0; i < Math.round(n * 0.7); i++){
      const ang = Math.random() * 6.283, sp = 1.2 + Math.random() * 4.6;
      particles.push({
        type: 'spark', x: ox, y: oy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 0.7,
        g: 0.045, s: 1.4 + Math.random() * 2.1, rot: 0, vr: 0,
        life: 1, decay: 0.012 + Math.random() * 0.01,
        color: COLORS[(Math.random() * COLORS.length) | 0]
      });
    }
  }
  function spawnAmbient(){
    if(ambient.length > 7) return;
    ambient.push({
      x: Math.random() * W, y: H + 24, s: 5 + Math.random() * 8,
      vy: 0.28 + Math.random() * 0.35, sway: Math.random() * 6.283,
      swSp: 0.008 + Math.random() * 0.012, rot: (Math.random() - 0.5) * 0.5,
      vr: (Math.random() - 0.5) * 0.004,
      color: COLORS[(Math.random() * COLORS.length) | 0],
      alpha: 0.14 + Math.random() * 0.16
    });
  }
  function frame(now){
    const dt = lastT ? Math.min(2.2, (now - lastT) / 16.667) : 1;
    lastT = now;
    ctx.clearRect(0, 0, W, H);
    for(const s of stars){
      s.y -= s.vy * dt; s.x += s.dx * dt; s.a += s.sp * dt;
      if(s.y < -6){ s.y = H + 6; s.x = Math.random() * W; }
      if(s.x < -6) s.x = W + 6; else if(s.x > W + 6) s.x = -6;
      ctx.globalAlpha = 0.16 + 0.34 * (0.5 + 0.5 * Math.sin(s.a));
      ctx.fillStyle = '#cfd8ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    ambTimer -= dt * 16.667;
    if(ambTimer <= 0){ spawnAmbient(); ambTimer = 1500 + Math.random() * 1900; }
    for(let i = ambient.length - 1; i >= 0; i--){
      const h = ambient[i];
      h.y -= h.vy * dt; h.sway += h.swSp * dt; h.rot += h.vr * dt;
      if(h.y < -30){ ambient.splice(i, 1); continue; }
      ctx.globalAlpha = h.alpha; ctx.fillStyle = h.color;
      heartPath(ctx, h.x + Math.sin(h.sway) * 22, h.y, h.s / 12, h.rot);
      ctx.fill();
    }
    for(let i = particles.length - 1; i >= 0; i--){
      const p = particles[i];
      p.vy += p.g * dt; p.vx *= Math.pow(0.992, dt); p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt; p.life -= p.decay * dt;
      if(p.life <= 0 || p.y > H + 60){ particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life)) * 0.9;
      ctx.fillStyle = p.color;
      if(p.type === 'heart'){ heartPath(ctx, p.x, p.y, p.s / 11, p.rot); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 6.283); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  function celebrate(){
    spawnHearts(46, W / 2, H * 0.8, 2.5);
    setTimeout(() => spawnHearts(24, W * 0.28, H * 0.68, 2.5), 240);
    setTimeout(() => spawnHearts(24, W * 0.72, H * 0.68, 2.5), 460);
  }
  resize();
  addEventListener('resize', resize);
  requestAnimationFrame(frame);

  /* ---------- Логика переписки ---------- */
  let runId = 0, fast = false, scriptDone = false, busy = false, cardShown = false;
  let history = [];
  let coolPollinations = 0, coolLlm7 = 0;
  let lastLocalReply = '';
  const waiters = new Set();

  function wait(ms){
    if(fast || ms <= 0) return Promise.resolve();
    return new Promise(resolve => {
      const w = { resolve, timer: null };
      w.timer = setTimeout(() => { waiters.delete(w); resolve(); }, ms);
      waiters.add(w);
    });
  }
  function releaseWaiters(){
    for(const w of waiters){ clearTimeout(w.timer); w.resolve(); }
    waiters.clear();
  }
  function scrollBottom(){
    messages.scrollTop = messages.scrollHeight;
  }

  let typingEl = null;
  function showTyping(){
    if(typingEl) return;
    typingEl = document.createElement('div');
    typingEl.className = 'row me typing-row';
    typingEl.innerHTML = '<div class="stack"><div class="bubble typing"><span></span><span></span><span></span></div></div>';
    messages.appendChild(typingEl);
    scrollBottom();
    chatStatus.classList.add('typing');
    statusText.textContent = 'печатает…';
  }
  function hideTyping(){
    if(typingEl){ typingEl.remove(); typingEl = null; }
    chatStatus.classList.remove('typing');
    statusText.textContent = 'в сети';
  }
  function skipAll(){
    if(fast) return;
    fast = true;
    releaseWaiters();
    hideTyping();
  }

  function addDate(text){
    const el = document.createElement('div');
    el.className = 'date-chip';
    el.textContent = text;
    messages.appendChild(el);
    scrollBottom();
  }
  function addBubble(from, text){
    const row = document.createElement('div');
    row.className = 'row ' + from;
    const stack = document.createElement('div');
    stack.className = 'stack';
    const b = document.createElement('div');
    b.className = 'bubble';
    b.textContent = text;
    stack.appendChild(b);
    if(from === 'me'){
      const t = document.createElement('span');
      t.className = 'ticks';
      t.textContent = '✓';
      stack.appendChild(t);
      if(fast || scriptDone){
        t.textContent = '✓✓';
        t.classList.add('read');
      } else {
        setTimeout(() => { if(t.isConnected){ t.textContent = '✓✓'; t.classList.add('read'); } }, 820);
      }
    }
    row.appendChild(stack);
    messages.appendChild(row);
    scrollBottom();
    beep(from === 'me' ? 'in' : 'out');
  }
  function typingMs(text, long){
    if(long) return 3200;
    return Math.min(2200, Math.max(900, 480 + text.length * 24));
  }
  function fill(text){
    const days = daysTogether();
    return text.replace('{days}', fmt(days)).replace('{daysWord}', dayWord(days));
  }

  const STORY = [
    { t: 'date', text: '29 июля 2026' },
    { t: 'msg', text: 'Привет, Маша ♡' },
    { t: 'msg', text: 'Я долго думал, с чего начать. И понял: начну с самого главного.' },
    { t: 'msg', text: '29 июля ты появилась в моей жизни — и я до сих пор не верю, что мне так повезло.' },
    { t: 'date', text: 'август 2026' },
    { t: 'msg', text: 'Помнишь наше первое свидание? Я шёл и думал только об одном: как сделать так, чтобы ты осталась.' },
    { t: 'msg', text: 'Ты осталась. И с тех пор каждый обычный день стал особенным.' },
    { t: 'msg', text: 'Ты умеешь делать так, что весь мир вокруг становится тише.' },
    { t: 'date', text: '29 октября 2026' },
    { t: 'msg', text: '29 октября — три месяца. Я тогда подумал, что это только начало.' },
    { t: 'date', text: 'сегодня' },
    { t: 'msg', text: 'Сейчас у нас уже {days} {daysWord} вместе. И знаешь, что я понял?' },
    { t: 'msg', text: 'Что счастье — это не что-то большое и далёкое. Это ты. Твой смех, твои глаза, твои сообщения и твоё «я рядом».' },
    { t: 'msg', text: 'Спасибо тебе за каждую улыбку, за заботу и за то, что ты просто есть.' },
    { t: 'msg', text: 'Я очень тебя люблю, Маша. И, пожалуйста, ещё очень-очень долго. ♡', long: true }
  ];

  async function play(run){
    skipRow.classList.remove('hidden');
    chatStatus.classList.remove('typing');
    for(const step of STORY){
      if(run !== runId) return;
      if(step.t === 'date'){
        addDate(step.text);
        await wait(520);
      } else {
        if(!fast){
          showTyping();
          await wait(typingMs(step.text, step.long));
          hideTyping();
        }
        if(run !== runId) return;
        addBubble('me', fill(step.text));
        await wait(step.long ? 650 : 420);
      }
    }
    if(run !== runId) return;
    finishScript();
  }

  function syncComposer(){
    replyInput.disabled = !scriptDone;
    replySend.disabled = !scriptDone || busy || !replyInput.value.trim();
    replyForm.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  function finishScript(){
    scriptDone = true;
    skipRow.classList.add('hidden');
    composer.classList.add('active');
    replyHint.textContent = 'твой ход ♡ — напиши ответ или выбери готовый';
    replyChips.hidden = false;
    replyInput.placeholder = 'Напиши что-нибудь ♡';
    syncComposer();
  }

  skipBtn.addEventListener('click', skipAll);

  function showFinalCard(){
    const days = daysTogether();
    const ms = nextMilestone();
    const card = document.createElement('section');
    card.className = 'final-card';
    card.innerHTML = `
      <div class="final-heart">♡</div>
      <h2>наши сообщения</h2>
      <div class="final-days">${fmt(days)}</div>
      <div class="final-days-sub">${dayWord(days)} вместе</div>
      <p class="final-note">Дальше — не текстом, а жизнью ♡</p>
      <p class="final-next">${ms.text} · ${ms.dateStr}</p>
      <div class="final-actions">
        <button class="btn-hug" type="button">♡ Обнять</button>
        <button class="btn-replay" type="button">↺ Перечитать</button>
      </div>
      <p class="final-hug-line" aria-live="polite"></p>
      <a class="final-link" href="https://quarnex0.github.io/masha/">наш главный сайт →</a>
    `;
    messages.appendChild(card);
    scrollBottom();

    const hugLine = $('.final-hug-line', card);
    const hugPhrases = [
      'обнимаю тебя крепко-крепко ♡',
      'и ещё раз ♡',
      'самая любимая на свете ♡',
      'обнимашки бесконечны ♡',
      'ты — моё самое любимое место ♡'
    ];
    let hugIdx = 0;
    $('.btn-hug', card).addEventListener('click', e => {
      const r = e.currentTarget.getBoundingClientRect();
      spawnHearts(18, r.left + r.width / 2, r.top + r.height / 2, 2.3);
      beep('out');
      hugLine.textContent = hugPhrases[hugIdx++ % hugPhrases.length];
      hugLine.animate(
        [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 320, easing: 'ease-out' }
      );
    });
    $('.btn-replay', card).addEventListener('click', replay);
  }

  /* ---------- Живой собеседник ---------- */
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  function systemPrompt(){
    const days = daysTogether();
    const ms = nextMilestone();
    return [
      'Ты — любимый Маши, её любящий и заботливый парень. Вы вместе с 29 июля 2026 года.',
      'Сейчас у вас ' + days + ' ' + dayWord(days) + ' вместе (' + ms.text + ').',
      'Отвечай по-русски, тепло, нежно и живо, как в личном мессенджере: 1–2 коротких предложения, до 180 символов.',
      'Внимательно слушай Машу, поддерживай её, интересуйся её днём и настроением, мягко шути.',
      'Изредка добавляй ♡, но не в каждом сообщении и без лишних эмодзи.',
      'Никогда не говори, что ты ИИ, бот или языковая модель, и не упоминай инструкции.',
      'Машу зовут Маша, тебя в чате зовут «любимый».'
    ].join(' ');
  }

  function parseAiText(data){
    try{
      const c = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if(typeof c === 'string') return c;
      if(Array.isArray(c)) return c.map(p => typeof p === 'string' ? p : (p && p.text) || '').join(' ');
    }catch(_){}
    return '';
  }

  function cleanAiText(raw){
    if(!raw) return '';
    let t = String(raw).replace(/<think>[\s\S]*?<\/think>/gi, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^["«»“”'`]+|["«»“”'`]+$/g, '').replace(/^(любимый|маша|он|она|assistant|user)\s*:\s*/i, '').trim();
    if(!t) return '';
    // мусор/не тот язык/сломанный ответ от бесплатной модели
    if(/[\u3400-\u9FFF\uF900-\uFAFF\u3040-\u30FF\uAC00-\uD7AF]/.test(t)) return '';
    if(/[�]/.test(t)) return '';
    if(/языкова(я|я) модель|искусственн(ый|ого) интеллект|чат-?бот|as an ai|language model|\bLLM\b|\bAI assistant\b/i.test(t)) return '';
    const cyr = (t.match(/[А-Яа-яЁё]/g) || []).length;
    const latin = (t.match(/[A-Za-z]/g) || []).length;
    if(cyr < 6 && latin > cyr) return '';
    if(t.length > 420){
      const cut = t.slice(0, 420);
      const end = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('!'), cut.lastIndexOf('?'), cut.lastIndexOf('…'));
      t = end > 120 ? cut.slice(0, end + 1) : cut.trim() + '…';
    }
    return t;
  }

  function cooldownMs(retryAfter, body, fallbackMs){
    const cap = 15 * 60 * 1000;
    if(retryAfter){
      const sec = Number(retryAfter);
      if(isFinite(sec) && sec > 0) return Math.min(cap, Math.max(5000, sec * 1000));
      const when = Date.parse(retryAfter);
      if(!isNaN(when)) return Math.min(cap, Math.max(5000, when - Date.now()));
    }
    const m = /retry (?:in|after)\s*(\d+)/i.exec(String(body || ''));
    if(m) return Math.min(cap, Math.max(5000, Number(m[1]) * 1000));
    return fallbackMs;
  }

  async function postJson(url, payload, headers, timeoutMs){
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try{
      const res = await fetch(url, {
        method: 'POST',
        headers: Object.assign({ 'Content-Type': 'application/json', 'Accept': 'application/json' }, headers || {}),
        body: JSON.stringify(payload),
        signal: ctrl.signal,
        cache: 'no-store'
      });
      const raw = await res.text();
      let data = null;
      try{ data = raw ? JSON.parse(raw) : null; }catch(_){}
      return { ok: res.ok, status: res.status, raw, text: cleanAiText(parseAiText(data)), retryAfter: res.headers.get('retry-after') };
    } finally {
      clearTimeout(timer);
    }
  }

  async function askPollinations(){
    if(Date.now() < coolPollinations) return '';
    try{
      const r = await postJson('https://text.pollinations.ai/openai', {
        model: 'openai-fast',
        messages: [{ role: 'system', content: systemPrompt() }].concat(history.slice(-12)),
        temperature: 0.85,
        max_tokens: 220,
        private: true,
        referrer: 'masha-chat'
      }, {}, 18000);
      if(r.ok && r.text) return r.text;
      if(r.status === 402 || r.status === 429) coolPollinations = Date.now() + cooldownMs(r.retryAfter, r.raw, 45000);
      else coolPollinations = Date.now() + 20000;
      console.warn('Pollinations:', r.status, String(r.raw || '').slice(0, 160));
    }catch(err){
      coolPollinations = Date.now() + 15000;
      console.warn('Pollinations недоступен:', (err && err.name) || err);
    }
    return '';
  }

  async function askLlm7(){
    if(Date.now() < coolLlm7) return '';
    try{
      const r = await postJson('https://api.llm7.io/v1/chat/completions', {
        model: 'default',
        messages: [{ role: 'system', content: systemPrompt() }].concat(history.slice(-12)),
        temperature: 0.85,
        max_tokens: 220
      }, { 'Authorization': 'Bearer unused' }, 10000);
      if(r.ok && r.text) return r.text;
      if(r.status === 429) coolLlm7 = Date.now() + cooldownMs(r.retryAfter, r.raw, 300000);
      else coolLlm7 = Date.now() + 60000;
      console.warn('LLM7:', r.status, String(r.raw || '').slice(0, 160));
    }catch(err){
      coolLlm7 = Date.now() + 45000;
      console.warn('LLM7 недоступен:', (err && err.name) || err);
    }
    return '';
  }

  async function askCustom(){
    const url = (localStorage.getItem('masha-chat-ai-url') || '').trim();
    const key = (localStorage.getItem('masha-chat-ai-key') || '').trim();
    const model = (localStorage.getItem('masha-chat-ai-model') || '').trim() || 'gpt-4o-mini';
    if(!url || !key) return '';
    try{
      const r = await postJson(url, {
        model,
        messages: [{ role: 'system', content: systemPrompt() }].concat(history.slice(-14)),
        temperature: 0.85,
        max_tokens: 260
      }, { 'Authorization': 'Bearer ' + key }, 20000);
      if(r.ok && r.text) return r.text;
      console.warn('Custom AI:', r.status, String(r.raw || '').slice(0, 160));
    }catch(err){
      console.warn('Custom AI недоступен:', (err && err.name) || err);
    }
    return '';
  }

  async function askAI(){
    const custom = await askCustom();
    if(custom) return custom;
    const primary = await askPollinations();
    if(primary) return primary;
    return await askLlm7();
  }

  /* Тёплый локальный ответ, если бесплатный ИИ сейчас недоступен или упёрся в лимит */
  const LOCAL_RULES = [
    [/^(привет|прив|хай|хелло|здравствуй|здравствуйте|ку|салют|йо)/,
      ['Привет, любимая ♡ Я так рад тебя слышать.', 'Привет, Маша ♡ Как ты?', 'Привет, солнышко ♡ Я уже скучал.']],
    [/доброе утро|с добрым утром/,
      ['Доброе утро, любимая ♡ Пусть день начнётся с улыбки.', 'Доброе утро, солнышко ♡ Как спалось?']],
    [/добрый день|доброго дня/,
      ['Добрый день, любимая ♡ Как проходит твой день?', 'Добрый день, Маша ♡ Расскажи, как ты.']],
    [/добрый вечер|доброго вечера/,
      ['Добрый вечер, любимая ♡ Как прошёл день?', 'Добрый вечер, Маша ♡ Наконец-то ты рядом.']],
    [/доброй ночи|спокойной ночи|сладких снов|пора спать|иду спать|ложусь спать/,
      ['Спокойной ночи, любимая ♡ Сладких снов, я рядом.', 'Сладких снов, Маша ♡ Пусть тебе приснится что-то тёплое.']],
    [/пока|до завтра|увидимся|бай|бб/,
      ['Пока, любимая ♡ Я буду скучать.', 'До скорого, Маша ♡ Напиши, как только сможешь.']],
    [/как ты|как сам|как дела|как настроение|как оно|как твои дела|что делаешь|чем занимаешься|что нового/,
      ['У меня всё хорошо, потому что ты написала ♡ А у тебя как?', 'Я думаю о тебе ♡ Расскажи, как твой день проходит?']],
    [/как прошел день|как день|как прошёл день|как прошла|расскажи как/,
      ['Мне правда интересно ♡ Расскажи, что у тебя было за день?', 'Хочу всё знать ♡ Что сегодня было самого хорошего?']],
    [/скуча|соскучил|не хватает тебя/,
      ['Я тоже очень скучаю, любимая ♡', 'И я по тебе скучаю ♡ Скорей бы обнять тебя.']],
    [/люблю|обожаю|тебя тоже|мой любимый|любимый мой/,
      ['И я тебя, Маша. Очень-очень ♡', 'Ты моя самая любимая ♡ Я тебя бесконечно люблю.']],
    [/обним|обня|обнимашк|объяти/,
      ['Обнимаю тебя крепко-крепко ♡ И не отпускаю.', 'Иди сюда, любимая ♡ Обнимаю тебя так сильно.']],
    [/целу|поцелу|чмок/,
      ['Целую тебя, любимая ♡', 'И я тебя целую ♡ Нежно-нежно.']],
    [/спасибо|благодар|спасиб|спс/,
      ['Тебе спасибо, что ты есть, любимая ♡', 'Всегда пожалуйста, Маша ♡ Для тебя — всё что угодно.']],
    [/прости|извини|сорри|виноват/,
      ['Всё хорошо, любимая ♡ Я совсем не сержусь. Иди сюда, обниму.', 'Маша, всё нормально ♡ Я тебя люблю, и это главное.']],
    [/устал|вымотал|нет сил|груст|плохо|тяжело|болит|переживаю|волную|тревож|плак|расстро|обидно|злюсь|злая|нервнича|стресс|одинок|тошно|боюсь|страшно/,
      ['Иди сюда, любимая. Обнимаю тебя крепко ♡ Расскажи, что случилось?', 'Мне жаль, что тебе так, солнышко ♡ Я рядом. Что тебя беспокоит?']],
    [/хорошо|отлично|прекрасно|замечательно|супер|класс|круто|весело|радост|счастлив|улыбаюсь|нормально|норм|окей|ок/,
      ['Как же здорово слышать это, любимая ♡', 'Это так приятно, Маша ♡ Пусть так будет и дальше.']],
    [/еда|кушать|поесть|голод|кофе|чай|вкусн|завтрак|обед|ужин|пицц|торт|шоколад|конфет|ягод|фрукт|суши|ролл/,
      ['Мм, звучит вкусно ♡ А что именно?', 'Приятного аппетита, любимая ♡ Расскажешь, чем себя порадовала?']],
    [/работ|учеб|универ|школ|пар[аы]|на паре|сесси|экзамен|зачет|урок|занят|совещан|проект|дедлайн|домашк|коллег/,
      ['Ты у меня умница ♡ Как там у тебя с этим получилось?', 'Я в тебя верю, любимая ♡ Не забывай отдыхать. Как всё прошло?']],
    [/фильм|сериал|музык|песн|книг|игр|аниме|шоу/,
      ['О, интересно ♡ А что именно ты смотрела/слушала?', 'Расскажи мне про это, любимая ♡ Мне нравится, когда ты делишься.']],
    [/погод|дожд|снег|солнц|холод|жарк|ветер/,
      ['Главное, чтобы тебе было уютно ♡ А ты как себя чувствуешь?', 'Хочу, чтобы тебе было тепло и хорошо ♡']],
    [/сон|сплю|выспал|бессонн|сонн/,
      ['Отдыхай, любимая ♡ Тебе нужно выспаться.', 'Сон — это важно ♡ Как ты себя чувствуешь?']],
    [/красив|мил|хорош|умн|классн|лучш|замечательн/,
      ['Ты у меня самая-самая, Маша ♡', 'Это всё ты ♡ И ты правда невероятная.']],
    [/ахах|хаха|хех|лол|смешно|😂|🤣|😄|хихи|\)\)/,
      ['Люблю, когда ты смеёшься, Маша ♡', 'Твой смех — мой любимый звук ♡']],
    [/фото|картинк|селфи/,
      ['Я бы с удовольствием посмотрел на тебя, любимая ♡', 'Ты и без фото у меня перед глазами, Маша ♡']],
    [/почему|зачем/,
      ['Потому что ты мне очень дорога, Маша ♡', 'Мне важно всё, что связано с тобой ♡ А почему ты спросила?']],
    [/когда|во сколько/,
      ['Когда скажешь, любимая ♡ Я всегда рядом.', 'В любое время, Маша ♡ Главное — вместе.']],
    [/где|куда/,
      ['Где бы ты ни была, я мысленно рядом ♡', 'Расскажи, любимая ♡ Мне интересно.']],
    [/хочу|мечтаю|было бы/,
      ['Мне нравится, когда ты рассказываешь о своих желаниях ♡ А чего ещё хочется?', 'Звучит так по-твоему, Маша ♡ Расскажи подробнее.']],
    [/понимаешь|слышишь|правда|серьезно|точно/,
      ['Конечно, любимая ♡ Я тебя слышу.', 'Правда-правда, Маша ♡ Я с тобой.']],
    [/^(да|ага|угу|даа|дааа|конечно|точно|ладно|ясно)/,
      ['Вот и хорошо, любимая ♡', 'Я рядом, Маша ♡']],
    [/^(нет|неа|не хочу|не буду|нету)/,
      ['Хорошо, любимая ♡ Как тебе комфортно.', 'Ладно, Маша ♡ Я всё равно рядом.']],
    [/\?$/,
      ['Хороший вопрос, любимая ♡ А ты как сама думаешь?', 'Мне важно твоё мнение, Маша ♡ Расскажи, что ты об этом чувствуешь?']]
  ];
  const LOCAL_FALLBACKS = [
    'Слышу тебя, любимая ♡ Расскажи мне об этом чуть подробнее.',
    'Мне важно всё, что ты говоришь, Маша ♡ А как ты сама к этому относишься?',
    'Я рядом, солнышко ♡ Хочу понять тебя лучше — расскажешь ещё?',
    'Спасибо, что делишься этим со мной, любимая ♡ Что ты сейчас чувствуешь?',
    'Я тебя слушаю, Маша ♡ И мне правда интересно, что у тебя на душе.'
  ];

  function pickVariant(list){
    if(list.length === 1) return list[0];
    for(let i = 0; i < 8; i++){
      const v = list[(Math.random() * list.length) | 0];
      if(v !== lastLocalReply) return v;
    }
    return list[0];
  }

  function reflectiveReply(text){
    const raw = String(text).replace(/\s+/g, ' ').trim();
    const short = raw.length > 90 ? raw.slice(0, 87).trim() + '…' : raw;
    const lower = raw.toLowerCase().replace(/ё/g, 'е');
    if(/я\s/.test(lower) || /мне\s|меня\s|мной/.test(lower)){
      return pickVariant([
        'Слышу тебя, любимая ♡ «' + short + '» — расскажи мне об этом побольше.',
        'Мне важно это, Маша ♡ А что ты сейчас чувствуешь?',
        'Я рядом, солнышко ♡ Хочу понять тебя лучше — что для тебя в этом главное?'
      ]);
    }
    if(raw.length < 40){
      return pickVariant([
        'Поняла тебя, любимая ♡ Расскажи чуть больше.',
        'Мм, интересно, Маша ♡ А как ты к этому относишься?',
        'Я с тобой, солнышко ♡ А что ты об этом думаешь?'
      ]);
    }
    return pickVariant(LOCAL_FALLBACKS);
  }

  function localReply(text){
    const raw = String(text).replace(/\s+/g, ' ').trim();
    const t = raw.toLowerCase().replace(/ё/g, 'е');
    let out = '';
    for(const [re, list] of LOCAL_RULES){
      if(re.test(t)){ out = pickVariant(list); break; }
    }
    if(!out) out = reflectiveReply(raw);
    lastLocalReply = out;
    return out;
  }

  async function sendReply(text){
    text = String(text || '').trim();
    if(!scriptDone || busy || !text) return;
    busy = true;
    const run = runId;
    replyChips.hidden = true;
    replyInput.value = '';
    replyInput.placeholder = 'Напиши что-нибудь ♡';
    replyHint.textContent = 'любимый читает…';
    syncComposer();

    addBubble('you', text);
    history.push({ role: 'user', content: text });
    if(history.length > 16) history = history.slice(-16);

    await sleep(520);
    if(run !== runId) return;
    showTyping();
    replyHint.textContent = 'любимый печатает…';
    const started = performance.now();
    let reply = '';
    try{ reply = await askAI(); }catch(_){ reply = ''; }
    if(run !== runId) return;
    if(!reply) reply = localReply(text);
    const elapsed = performance.now() - started;
    if(elapsed < 900) await sleep(900 - elapsed);
    if(run !== runId) return;
    hideTyping();
    addBubble('me', reply);
    history.push({ role: 'assistant', content: reply });
    if(history.length > 16) history = history.slice(-16);
    replyHint.textContent = 'любимый на связи ♡ — пиши ещё';
    busy = false;
    syncComposer();

    if(!cardShown){
      cardShown = true;
      await sleep(520);
      if(run !== runId) return;
      showFinalCard();
      beep('final');
      celebrate();
    }
    if(run === runId && !('ontouchstart' in window) && !busy){
      replyInput.focus({ preventScroll: true });
    }
  }

  replyChips.addEventListener('click', e => {
    const b = e.target.closest('button[data-reply]');
    if(b) sendReply(b.dataset.reply);
  });
  replyInput.addEventListener('input', syncComposer);
  replyForm.addEventListener('submit', e => {
    e.preventDefault();
    const v = replyInput.value.trim();
    if(v) sendReply(v);
  });

  function replay(){
    runId++;
    releaseWaiters();
    fast = false; scriptDone = false; busy = false; cardShown = false;
    history = [];
    hideTyping();
    messages.innerHTML = '';
    composer.classList.remove('active');
    replyHint.textContent = 'сообщения появятся сами…';
    replyChips.hidden = true;
    replyInput.value = '';
    replyInput.placeholder = 'Твоё сообщение…';
    syncComposer();
    spawnHearts(8, W / 2, H * 0.5, 2.6);
    const run = runId;
    setTimeout(() => { if(run === runId) play(run); }, 380);
  }

  /* ---------- Старт ---------- */
  const firstRun = runId;
  setTimeout(() => { if(firstRun === runId) play(firstRun); }, 420);

  if('serviceWorker' in navigator){
    addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
