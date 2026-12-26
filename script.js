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
  const lightbox = $('#lightbox'), lightImg = $('#lightboxImg'), lightCap = $('#lightboxCap'), lightboxClose = $('#lightboxClose');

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
      const tones = { in: [520, 720], out: [700, 520], photo: [660, 880], final: [520, 780] };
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
  let runId = 0, fast = false, scriptDone = false, replied = false;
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
      if(fast || replied){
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
  function addPhoto(src, cap){
    const row = document.createElement('div');
    row.className = 'row me';
    const stack = document.createElement('div');
    stack.className = 'stack';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'photo-bubble';
    btn.setAttribute('aria-label', 'Открыть фото');
    const img = document.createElement('img');
    img.src = src; img.alt = cap; img.decoding = 'async';
    img.addEventListener('load', () => requestAnimationFrame(scrollBottom), { once: true });
    const c = document.createElement('div');
    c.className = 'photo-cap';
    c.textContent = cap;
    btn.append(img, c);
    btn.addEventListener('click', () => openLightbox(src, cap));
    stack.appendChild(btn);
    row.appendChild(stack);
    messages.appendChild(row);
    scrollBottom();
    beep('photo');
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
    { t: 'date', text: '4 сентября 2026' },
    { t: 'photo', src: 'photos/photo-2026-09-04-1.jpg', cap: 'Вот тут я понял, что хочу помнить каждую минуту с тобой.' },
    { t: 'msg', text: 'Ты умеешь делать так, что весь мир вокруг становится тише.' },
    { t: 'photo', src: 'photos/photo-2026-09-04-2.jpg', cap: 'И тут тоже. Смотрю на эти фото — и улыбаюсь как дурак.' },
    { t: 'date', text: '20 сентября 2026' },
    { t: 'photo', src: 'photos/photo-2026-09-20.jpg', cap: 'А здесь я просто думал: как мне так повезло?' },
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
      } else if(step.t === 'msg'){
        if(!fast){
          showTyping();
          await wait(typingMs(step.text, step.long));
          hideTyping();
        }
        if(run !== runId) return;
        addBubble('me', fill(step.text));
        await wait(step.long ? 650 : 420);
      } else if(step.t === 'photo'){
        if(!fast){
          showTyping();
          await wait(1150);
          hideTyping();
        }
        if(run !== runId) return;
        addPhoto(step.src, step.cap);
        await wait(760);
      }
    }
    if(run !== runId) return;
    finishScript();
  }

  function finishScript(){
    scriptDone = true;
    skipRow.classList.add('hidden');
    composer.classList.add('active');
    replyHint.textContent = 'твой ход ♡ — напиши ответ или выбери готовый';
    replyChips.hidden = false;
    replyInput.disabled = false;
    replyInput.placeholder = 'Напиши что-нибудь ♡';
    replySend.disabled = !replyInput.value.trim();
  }

  function openLightbox(src, cap){
    lightImg.src = src; lightImg.alt = cap || '';
    lightCap.textContent = cap || '';
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
  }
  function closeLightbox(){
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
    setTimeout(() => { if(!lightbox.classList.contains('open')) lightImg.src = ''; }, 320);
  }
  lightboxClose.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', e => { if(e.target === lightbox) closeLightbox(); });
  document.addEventListener('keydown', e => { if(e.key === 'Escape') closeLightbox(); });

  skipBtn.addEventListener('click', skipAll);

  function finalReplyFor(text){
    const t = text.toLowerCase();
    if(/люб|тоже/.test(t)) return 'И я тебя, Маша. Очень-очень. Больше всех на свете. ♡';
    if(/спасибо/.test(t)) return 'Это тебе спасибо, что ты есть. Я тебя очень люблю. ♡';
    if(/обним/.test(t)) return 'Обнимаю тебя крепко-крепко. И не отпускаю. ♡';
    return 'Каждое твоё сообщение — моё любимое. Я очень тебя люблю. ♡';
  }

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

  async function sendReply(text){
    if(!scriptDone || replied) return;
    replied = true;
    fast = false;
    const run = runId;
    replyChips.hidden = true;
    replyInput.value = '';
    replyInput.disabled = true;
    replyInput.placeholder = 'Отправлено ♡';
    replySend.disabled = true;
    replyHint.textContent = 'сообщение отправлено ♡';

    addBubble('you', text);
    await wait(700);
    if(run !== runId) return;
    showTyping();
    await wait(2100);
    hideTyping();
    if(run !== runId) return;
    addBubble('me', finalReplyFor(text));
    await wait(650);
    if(run !== runId) return;
    showFinalCard();
    beep('final');
    celebrate();
  }

  replyChips.addEventListener('click', e => {
    const b = e.target.closest('button[data-reply]');
    if(b) sendReply(b.dataset.reply);
  });
  replyInput.addEventListener('input', () => {
    replySend.disabled = !scriptDone || replied || !replyInput.value.trim();
  });
  replyForm.addEventListener('submit', e => {
    e.preventDefault();
    const v = replyInput.value.trim();
    if(v) sendReply(v);
  });

  function replay(){
    runId++;
    releaseWaiters();
    fast = false; replied = false; scriptDone = false;
    hideTyping();
    messages.innerHTML = '';
    composer.classList.remove('active');
    replyHint.textContent = 'сообщения появятся сами…';
    replyChips.hidden = true;
    replyInput.value = '';
    replyInput.disabled = true;
    replyInput.placeholder = 'Твоё сообщение…';
    replySend.disabled = true;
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
