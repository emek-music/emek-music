// emek v2: Lenis + GSAP ScrollTrigger. Ruch pętli liczony z --bpm, ruch przewijany idzie za kciukiem.
(() => {
  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!(window.gsap && window.ScrollTrigger);
  if (reduce || !hasGsap) root.classList.add('rm');

  /* ================= język (jak w v1: PL w treści, EN w data-en) ================= */
  const KEY = 'emek-lang';
  const meta = {
    pl: { title: 'emek: producent, live act i DJ z Wrocławia', desc: 'emek: producent, live act i DJ z Wrocławia. Improwizowane live sety na sprzęcie i DJ sety bez zamykania się w jednym gatunku, od downtempo i dub techno po UK garage i drum and bass.' },
    en: { title: 'emek: producer, live act and DJ from Wrocław', desc: 'emek: producer, live act and DJ from Wrocław, Poland. Improvised hardware live sets and DJ sets that don\'t stick to one genre, from downtempo and dub techno to UK garage and drum and bass.' },
  };
  const textEls = $$('[data-en]');
  const ariaEls = $$('[data-en-aria]');
  const altEls = $$('[data-en-alt]');
  altEls.forEach((el) => { el.dataset.plAlt = el.alt; });
  textEls.forEach((el) => { el.dataset.pl = el.innerHTML; });
  ariaEls.forEach((el) => { el.dataset.plAria = el.getAttribute('aria-label') || ''; });
  const lang = () => (root.lang === 'en' ? 'en' : 'pl');

  function pickLang() {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'pl' || q === 'en') return q;
    try { const s = localStorage.getItem(KEY); if (s === 'pl' || s === 'en') return s; } catch (_) {}
    return (navigator.language || 'pl').toLowerCase().startsWith('pl') ? 'pl' : 'en';
  }
  function setLang(l, push) {
    root.lang = l;
    textEls.forEach((el) => {
      if (el.matches('.unmute') && el.getAttribute('aria-pressed') === 'true') return;
      el.innerHTML = l === 'en' ? el.dataset.en : el.dataset.pl;
    });
    ariaEls.forEach((el) => el.setAttribute('aria-label', l === 'en' ? el.dataset.enAria : el.dataset.plAria));
    altEls.forEach((el) => { el.alt = l === 'en' ? el.dataset.enAlt : el.dataset.plAlt; });
    $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    document.title = meta[l].title;
    $('meta[name="description"]').setAttribute('content', meta[l].desc);
    $$('[data-split]').forEach(splitWords);
    updateUnmuteLabels();
    updatePauseLabels();
    const w2 = $('.hero__word2'); if (w2) w2.textContent = $('.hero__role').textContent.trim().toUpperCase();
    if (currentSec) showSection(currentSec);
    try { localStorage.setItem(KEY, l); } catch (_) {}
    if (push) {
      const u = new URL(location.href);
      if (l === 'en') u.searchParams.set('lang', 'en'); else u.searchParams.delete('lang');
      history.replaceState(null, '', u);
    }
  }
  $$('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang, true)));

  /* ================= zdanie słowo po słowie ================= */
  function splitWords(el) {
    const text = el.textContent.trim();
    const words = text.split(/\s+/);
    // pełne zdanie dla czytników, słowa do animacji ukryte przed nimi
    el.innerHTML = `<span class="visually-hidden">${text}</span>` + words.map((w) => `<span class="w" aria-hidden="true">${w}</span>`).join(' ');
    if (el._revealed) $$('.w', el).forEach((w) => { w.style.opacity = 1; });
    else if (!root.classList.contains('rm')) $$('.w', el).forEach((w) => { w.style.opacity = 0.12; });
  }

  /* ================= mail składany w przeglądarce ================= */
  $$('[data-u][data-d]').forEach((a) => {
    const m = a.dataset.u + '@' + a.dataset.d;
    a.href = 'mailto:' + m; a.textContent = m;
  });

  /* ================= formularz „Umów set” ================= */
  // Bez klucza Web3Forms (data-key) formularz składa gotowego maila w programie pocztowym.
  // Z kluczem wysyła przez Web3Forms i dane trafiają prosto na skrzynkę emka.
  const ask = $('#zapytanie');
  if (ask) ask.addEventListener('submit', async (e) => {
    e.preventDefault();
    const en = lang() === 'en';
    const T = en
      ? { miss: 'Please fill in your name, e-mail and message.', mail: 'Please check the e-mail address.', send: 'Sending…', ok: 'Thanks! Your enquiry has been sent.', err: 'The form didn\'t go through, so your mail app should open with the message ready.', open: 'Your mail app should open with the message ready to send.' }
      : { miss: 'Uzupełnij imię, e-mail i wiadomość.', mail: 'Sprawdź adres e-mail.', send: 'Wysyłam…', ok: 'Dzięki! Zapytanie wysłane.', err: 'Formularz nie przeszedł, więc otwieram program pocztowy z gotową wiadomością.', open: 'Powinien otworzyć się program pocztowy z gotową wiadomością.' };
    const st = $('.ask__status', ask);
    const f = ask.elements;
    if (f.botcheck.value) return;
    let bad = null;
    ['name', 'email', 'message'].forEach((n) => {
      const empty = !f[n].value.trim();
      f[n].setAttribute('aria-invalid', String(empty));
      if (empty && !bad) bad = f[n];
    });
    if (bad) { st.textContent = T.miss; bad.focus(); return; }
    if (!f.email.checkValidity()) { f.email.setAttribute('aria-invalid', 'true'); st.textContent = T.mail; f.email.focus(); return; }
    const subject = `${f.type.value}: ${f.name.value.trim()}${f.when.value.trim() ? ', ' + f.when.value.trim() : ''}`;
    const body = `${f.message.value.trim()}\n\n${f.name.value.trim()}\n${f.email.value.trim()}${f.when.value.trim() ? '\n' + f.when.value.trim() : ''}`;
    const key = ask.dataset.key;
    if (!key) {
      const to = $('.book__mail').dataset.u + '@' + $('.book__mail').dataset.d;
      location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      st.textContent = T.open;
      return;
    }
    const btn = $('.ask__send', ask); btn.disabled = true; st.textContent = T.send;
    try {
      const r = await fetch('https://api.web3forms.com/submit', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: key, subject: 'emekmusic.pl · ' + subject, from_name: 'emekmusic.pl', name: f.name.value.trim(), email: f.email.value.trim(), co: f.type.value, kiedy_gdzie: f.when.value.trim(), message: f.message.value.trim(), botcheck: '' }),
      });
      const j = await r.json();
      if (!j.success) throw new Error(j.message);
      ask.reset(); st.textContent = T.ok;
    } catch (_) {
      // awaryjnie: gotowy mail w programie pocztowym
      st.textContent = T.err;
      const to = $('.book__mail').dataset.u + '@' + $('.book__mail').dataset.d;
      location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }
    btn.disabled = false;
  });

  /* ================= kopiuj bio ================= */
  $$('[data-copy]').forEach((btn) => btn.addEventListener('click', async () => {
    const src = $(btn.dataset.copy);
    try { await navigator.clipboard.writeText(src.textContent.trim()); } catch (_) {}
    btn.textContent = lang() === 'en' ? btn.dataset.doneEn : btn.dataset.donePl;
    setTimeout(() => { btn.innerHTML = lang() === 'en' ? btn.dataset.en : btn.dataset.pl; }, 1600);
  }));

  /* ================= pauza przy filmach, które grają same (WCAG 2.2.2) ================= */
  const PAUSE = { pl: ['Pauza', 'Odtwórz'], en: ['Pause', 'Play'] };
  function updatePauseLabels() {
    $$('.pause').forEach((b) => {
      const paused = b.getAttribute('aria-pressed') === 'true';
      b.textContent = PAUSE[lang()][paused ? 1 : 0];
    });
  }
  $$('video[data-autoplay], .hero__video').forEach((v) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pause'; b.setAttribute('aria-pressed', String(root.classList.contains('rm')));
    b.addEventListener('click', () => {
      const paused = b.getAttribute('aria-pressed') !== 'true';
      v._userPaused = paused;
      if (paused) v.pause(); else v.play().catch(() => {});
      b.setAttribute('aria-pressed', String(paused));
      updatePauseLabels();
    });
    v.parentElement.appendChild(b);
  });

  /* ================= wideo: gra w kadrze, dźwięk tylko po kliknięciu ================= */
  const autoVids = $$('video[data-autoplay]');
  if ('IntersectionObserver' in window && !root.classList.contains('rm')) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target;
      if (e.intersectionRatio >= 0.5) { if (!v._userPaused) v.play().catch(() => {}); } else if (!v._userSound) v.pause();
    }), { threshold: [0, 0.5] });
    autoVids.forEach((v) => io.observe(v));
  }
  const heroVid = $('.hero__video');
  if (root.classList.contains('rm')) heroVid.removeAttribute('autoplay'), heroVid.pause();

  function updateUnmuteLabels() {
    $$('.unmute').forEach((b) => {
      const on = b.getAttribute('aria-pressed') === 'true';
      b.innerHTML = on ? b.dataset[lang() === 'en' ? 'onEn' : 'onPl'] : (lang() === 'en' ? b.dataset.en : b.dataset.pl);
    });
  }
  // Jeden dźwięk naraz: włączenie jednego wycisza pozostałe filmy.
  function silenceOthers(keep) {
    $$('video').forEach((v) => {
      if (v === keep) return;
      if (v.closest('.facade')) { v.pause(); return; }
      v.muted = true; v._userSound = false;
    });
    $$('.unmute').forEach((b) => { if ($('video', b.parentElement) !== keep) b.setAttribute('aria-pressed', 'false'); });
    updateUnmuteLabels();
  }
  $$('.unmute').forEach((b) => b.addEventListener('click', () => {
    const v = $('video', b.parentElement);
    const on = b.getAttribute('aria-pressed') !== 'true';
    if (on) silenceOthers(v);
    v.muted = !on; v._userSound = on;
    if (on) v.play().catch(() => {});
    b.setAttribute('aria-pressed', String(on));
    updateUnmuteLabels();
  }));

  $$('.facade').forEach((f) => f.addEventListener('click', () => {
    if (f.classList.contains('is-playing')) return;
    const v = document.createElement('video');
    Object.assign(v, { src: f.dataset.src, poster: f.dataset.poster, controls: true, autoplay: true, playsInline: true });
    v.setAttribute('playsinline', '');
    // przycisk zamieniamy na zwykły kontener, żeby kontrolki filmu nie siedziały w <button>
    v.setAttribute('aria-label', f.querySelector('.facade__cap .visually-hidden').textContent.replace(/^[^:]*:\s*/, '').replace(/\s+/g, ' ').trim());
    const box = document.createElement('div');
    box.className = 'facade is-playing';
    box.appendChild(v);
    f.replaceWith(box);
    v.focus();
    v.addEventListener('play', () => silenceOthers(v));
    silenceOthers(v);
    v.play().catch(() => {});
  }));

  /* ================= pasek statusu ================= */
  const secs = $$('main > section');
  let currentSec = null;
  function showSection(s) {
    currentSec = s;
    $('.status__no').textContent = s.dataset.no;
    $('.status__name').textContent = lang() === 'en' ? s.dataset.nameEn : s.dataset.name;
    root.style.setProperty('--bpm', s.dataset.bpm);
  }

  setLang(pickLang());
  showSection(secs[0]);

  if (!hasGsap) return;
  gsap.registerPlugin(ScrollTrigger);

  // Triggery paska tworzymy na końcu, po pinach, żeby liczyły pozycje z odstępami pinów.
  const bar = $('.status__progress');
  function statusTriggers() {
    secs.forEach((s) => ScrollTrigger.create({
      trigger: s, start: 'top 50%', end: 'bottom 50%',
      onToggle: (self) => self.isActive && showSection(s),
    }));
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => bar.style.setProperty('--p', self.progress.toFixed(4)) });
  }

  if (root.classList.contains('rm')) {
    $$('[data-split]').forEach((el) => { el._revealed = true; $$('.w', el).forEach((w) => { w.style.opacity = 1; }); });
    $('.grow__video').controls = true;
    statusTriggers();
    return; // bez pinów, scrubu i płynnego przewijania
  }

  /* ================= Lenis ↔ ScrollTrigger ================= */
  const lenis = new Lenis({ lerp: 0.1, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const t = $(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault();
    lenis.scrollTo(t, { duration: 1.6, offset: -72 });
  }));

  const mm = gsap.matchMedia();
  const MOBILE = '(max-width: 760px)';

  /* ================= 01 przelot przez napis ================= */
  const svg = $('.hero__mask');
  const word = $('.hero__word');
  const geo = { W: 0, H: 0, px: 0, py: 0, S: 40 };

  function layoutWord() {
    const W = innerWidth, H = $('.hero__pin').clientHeight;
    const portrait = W / H < 0.75;
    const fs = Math.round(portrait ? W * 0.34 : Math.min(W * 0.3, H * 0.55));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    word.setAttribute('x', W / 2); word.setAttribute('y', H / 2);
    word.style.fontSize = fs + 'px';
    const word2 = $('.hero__word2');
    const ps = Math.max(15, Math.round(fs * 0.085));
    word2.textContent = $('.hero__role').textContent.trim().toUpperCase();
    word2.style.fontSize = ps + 'px';
    word2.style.letterSpacing = (ps * 0.48) + 'px';
    word2.setAttribute('x', W / 2 + ps * 0.24); // odstęp po ostatniej literze, żeby środek był równy
    word2.setAttribute('y', H / 2 + fs * 0.44);
    $('.hero__pin').style.setProperty('--fs', fs + 'px');
    Object.assign(geo, { W, H });

    // Szukamy najgrubszej kreski litery (najlepiej blisko środka), żeby w nią wlecieć.
    const bb = word.getBBox();
    const cw = Math.ceil(bb.width), chh = Math.ceil(bb.height);
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = chh;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.font = `900 ${fs}px "Bodoni Moda"`;
    ctx.letterSpacing = `${-0.04 * fs}px`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('emek', W / 2 - bb.x, H / 2 - bb.y);
    const d = ctx.getImageData(0, 0, cw, chh).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < cw && y < chh && d[(y * cw + x) * 4 + 3] > 128;
    let best = { score: 0, x: W / 2, y: H / 2 };
    for (let y = Math.floor(chh * 0.3); y < chh * 0.75; y += 3) {
      let x = 0;
      while (x < cw) {
        if (!on(x, y)) { x++; continue; }
        const x0 = x; while (on(x, y)) x++;
        const mx = Math.round((x0 + x) / 2), hw = x - x0;
        let y0 = y, y1 = y; while (on(mx, y0 - 1)) y0--; while (on(mx, y1 + 1)) y1++;
        const my = Math.round((y0 + y1) / 2);
        // preferuj kreskę, która leży nad bluzą w filmie (desktop ~55% szerokości, telefon ~68%)
        const tx = W * (W < 761 ? 0.68 : 0.55);
        const near = 1.8 - Math.min(Math.abs(bb.x + mx - tx) / W, 0.3) * 4;
        const score = Math.min(hw, (y1 - y0) * 0.5) * near;
        if (score > best.score) best = { score, x: bb.x + mx, y: bb.y + my, w: hw, h: y1 - y0 };
      }
    }
    geo.px = best.x; geo.py = best.y;
    const stem = Math.max(best.w || fs * 0.15, 8);
    geo.S = Math.max(W, H) / stem * 2.6;
  }
  function heroFrame(k) {
    const s = Math.pow(geo.S, k);
    const e = 1 - Math.pow(1 - Math.min(k * 1.4, 1), 2);
    const x = geo.px + (geo.W / 2 - geo.px) * e;
    const y = geo.py + (geo.H / 2 - geo.py) * e;
    svg.style.transform = `translate3d(${x - s * geo.px}px, ${y - s * geo.py}px, 0) scale(${s})`;
  }

  // Pin intro tworzymy od razu (kolejność pinów ma znaczenie), geometrię liczymy ponownie po wczytaniu fontu.
  layoutWord(); heroFrame(0);
  ScrollTrigger.addEventListener('refreshInit', layoutWord);
  const st = { k: 0 };
  gsap.timeline({
    scrollTrigger: { trigger: '.hero', start: 'top top', end: () => '+=' + innerHeight * (innerWidth < 761 ? 0.9 : 1.15), pin: '.hero__pin', scrub: true, anticipatePin: 1, onRefresh: () => heroFrame(st.k) },
  })
    .to('.hero__desc, .hero__links', { opacity: 0, y: -20, duration: 0.15, ease: 'none' }, 0)
    .to(st, { k: 1, duration: 1, ease: 'power1.in', onUpdate: () => heroFrame(st.k) }, 0)
    .to('.hero__dim', { opacity: 0, duration: 0.6, ease: 'none' }, 0.2)
    .fromTo('.hero__video', { scale: 1 }, { scale: () => (innerWidth < 761 ? 1.3 : 1.45), duration: 0.7, ease: 'power1.inOut' }, 0.3)
    .to(svg, { opacity: 0, duration: 0.1, ease: 'none' }, 0.9);
  document.fonts.load('900 100px "Bodoni Moda"').finally(() => ScrollTrigger.refresh());

  /* ================= 02 dłonie: sekwencja klatek na canvas ================= */
  const canvas = $('.hands__canvas');
  const cctx = canvas.getContext('2d');
  const N = 80;
  const dir = innerWidth < 761 ? 'media/scrub-m/' : 'media/scrub/';
  const frames = new Array(N);
  const loadFrame = (i) => {
    if (frames[i]) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = `${dir}f_${String(i + 1).padStart(3, '0')}.webp`;
    img.onload = () => { if (i === curFrame || !drawn) draw(curFrame); };
    frames[i] = img;
  };
  let curFrame = 0, drawn = false, allQueued = false;
  for (let i = 0; i < 10; i++) loadFrame(i);
  const loadAll = () => { if (allQueued) return; allQueued = true; for (let i = 10; i < N; i++) loadFrame(i); };

  function sizeCanvas() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    drawn = false; draw(curFrame);
  }
  function draw(i) {
    // najbliższa wczytana klatka
    let img = null;
    for (let d = 0; d < N && !img; d++) {
      const a = frames[i - d], b = frames[i + d];
      if (a && a.complete && a.naturalWidth) img = a; else if (b && b.complete && b.naturalWidth) img = b;
    }
    if (!img) return;
    const cw = canvas.width, ch = canvas.height, iw = img.naturalWidth, ih = img.naturalHeight;
    const s = Math.max(cw / iw, ch / ih);
    cctx.drawImage(img, (cw - iw * s) / 2, (ch - ih * s) / 2, iw * s, ih * s);
    drawn = true;
  }
  sizeCanvas();
  ScrollTrigger.addEventListener('refresh', sizeCanvas);
  ScrollTrigger.create({ trigger: '.hands', start: 'top bottom+=100%', onEnter: loadAll });

  const lines = $$('.hands__lines li');
  const seq = { f: 0 };
  const handsTl = gsap.timeline({
    scrollTrigger: { trigger: '.hands', start: 'top top', end: () => '+=' + innerHeight * (innerWidth < 761 ? 1.1 : 1.4), pin: '.hands__pin', scrub: 0.4, anticipatePin: 1 },
  });
  handsTl.to(seq, { f: N - 1, duration: 1, ease: 'none', onUpdate: () => { const f = Math.round(seq.f); if (f !== curFrame) { curFrame = f; draw(f); } } }, 0);
  lines.forEach((li, i) => {
    gsap.set(li, { opacity: 0, y: 24 });
    handsTl.to(li, { opacity: 1, y: 0, duration: 0.12, ease: 'power2.out' }, 0.05 + i * 0.3);
    if (i < lines.length - 1) handsTl.to(li, { opacity: 0, y: -24, duration: 0.1, ease: 'power2.in' }, 0.27 + i * 0.3);
  });

  /* ================= na żywo: zdjęcie odsłania się przy wjeździe (bez pinu) ================= */
  gsap.fromTo('.rig__photo', { clipPath: 'inset(6% 6% 6% 6% round 10px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 6px)', ease: 'none',
    scrollTrigger: { trigger: '.rig__photo', start: 'top 95%', end: 'top 35%', scrub: true },
  });
  gsap.fromTo('.rig__photo img', { scale: 1.08 }, {
    scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.rig__photo', start: 'top 95%', end: 'top 35%', scrub: true },
  });

  /* ================= noc → mgła → dzień ================= */
  gsap.timeline({ scrollTrigger: { trigger: '.sound', start: 'top 85%', end: 'top 25%', scrub: true } })
    .to(root, { '--bg': '#1A1C1E', ease: 'none' });
  // tło płynnie, tekst przeskakuje szybko w połowie, żeby nie było szarego na szarym
  gsap.timeline({ scrollTrigger: { trigger: '.day', start: 'top 85%', end: 'top 15%', scrub: true } })
    .to(root, { '--bg': '#F3EFE7', '--grain': 0.028, duration: 1, ease: 'none' }, 0)
    .to(root, { '--ink': '#16130F', duration: 0.16, ease: 'none' }, 0.4);

  /* ================= 05 zdanie na bity ================= */
  $$('[data-split]').forEach((el) => {
    ScrollTrigger.create({
      trigger: el, start: 'top 72%', once: true,
      onEnter: () => {
        el._revealed = true;
        const bpm = +getComputedStyle(root).getPropertyValue('--bpm') || 90;
        // ósemki w tempie sekcji
        gsap.to($$('.w', el), { opacity: 1, duration: 60 / bpm, ease: 'power2.out', stagger: 30 / bpm });
      },
    });
  });

  /* kwiat rysuje się z przewijaniem */
  const fl = $('.flower__line');
  const len = fl.getTotalLength();
  gsap.set(fl, { strokeDasharray: len, strokeDashoffset: len });
  gsap.set('.flower__dot', { opacity: 0, scale: 0, transformOrigin: '50% 50%' });
  gsap.timeline({ scrollTrigger: { trigger: '.flower', start: 'top 85%', end: 'bottom 45%', scrub: true } })
    .to(fl, { strokeDashoffset: 0, ease: 'none' })
    .to('.flower__dot', { opacity: 1, scale: 1, duration: 0.15 }, '-=0.1');

  /* ================= Kreta: z karty do pełnego ekranu ================= */
  mm.add({ desk: '(min-width: 761px)', mob: MOBILE }, (c) => {
    const start = c.conditions.desk ? 'inset(14% 32% 14% 32% round 22px)' : 'inset(8% 9% 8% 9% round 18px)';
    gsap.fromTo('.grow__frame', { clipPath: start }, {
      clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
      scrollTrigger: { trigger: '.grow__frame', start: 'top 90%', end: 'top top', scrub: true },
    });
    gsap.fromTo('.grow__video', { scale: 1.12 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.grow__frame', start: 'top 90%', end: 'top top', scrub: true },
    });
  });

  // przycisk dla zdecydowanych: schowany w intro (tam są linki), przy filmie na pełnym ekranie i przy bookingu
  const cta = $('.cta');
  const heroEl = $('.hero'), bookEl = $('.book'), growEl = $('.grow__frame');
  function ctaCheck() {
    const vh = innerHeight;
    const h = heroEl.getBoundingClientRect(), bk = bookEl.getBoundingClientRect(), g = growEl.getBoundingClientRect();
    const hide = h.bottom > vh * 0.6 || bk.top < vh * 0.9 || (g.top < vh * 0.6 && g.bottom > vh * 0.4);
    cta.classList.toggle('is-hidden', hide);
  }
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: ctaCheck, onRefresh: ctaCheck });

  statusTriggers();
  addEventListener('load', () => ScrollTrigger.refresh());
})();
