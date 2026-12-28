// Ginkgo Temple: the scroll walks the camera through the gate; "Take over" opens the game from the same camera.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(pointer: coarse)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---- the opening picture comes alive when its film has loaded
  const film = document.querySelector('.gk-pic video');
  if (film && !calm) {
    film.src = innerWidth < 720 ? film.dataset.srcM || film.dataset.src : film.dataset.src;
    // the still picture is the first frame of the film: near the end the film fades back to it, so the loop has no visible seam
    const breathe = () => {
      film.classList.toggle('on', film.currentTime > 0 && film.currentTime < film.duration - 0.55);
      if (!film.paused) requestAnimationFrame(breathe);
    };
    film.addEventListener('playing', breathe);
    new IntersectionObserver(([e]) => (e.isIntersecting ? film.play().catch(() => {}) : film.pause())).observe(film);
  }

  // ---- the walk
  const sec = document.querySelector('.gk-walk');
  if (sec) {
    const cv = sec.querySelector('canvas');
    if (calm || !window.createImageBitmap) sec.classList.add('still');
    else walk(sec, cv);
  }
  function walk(el, canvas) {
    const n = Number(el.dataset.n);
    const tall = innerWidth / innerHeight < 0.8;
    const url = (i) => `${el.dataset.dir}${tall ? 'm' : 'w'}${String(i).padStart(3, '0')}.webp${el.dataset.v}`;
    const blobs = new Array(n);
    const maps = new Map(); // decoded pictures near the one on screen
    const ctx = canvas.getContext('2d', { alpha: false });
    let want = 0; // where the scroll is
    let pos = 0; // where the camera is: it follows the scroll a little late, like a person
    let drawn = -1;
    let run = false;
    let sharp = null; // the last frame in full size

    // coarse to fine, so the walk works before everything has arrived
    const order = [];
    for (const step of [16, 8, 4, 2, 1]) for (let i = 0; i < n; i += step) if (!order.includes(i)) order.push(i);
    order.splice(1, 0, n - 1);
    let next = 0;
    const load = async () => {
      while (next < order.length) {
        const i = order[next++];
        if (blobs[i]) continue;
        for (let t = 0; t < 3 && !blobs[i]; t++) {
          try {
            const r = await fetch(url(i));
            if (r.ok) blobs[i] = await r.blob();
          } catch { await new Promise((k) => setTimeout(k, 600)); }
        }
        if (Math.abs(i - pos) < 9) { drawn = -1; kick(); }
      }
    };
    const decode = (i) => {
      if (maps.has(i) || !blobs[i]) return;
      maps.set(i, null);
      createImageBitmap(blobs[i]).then((b) => {
        if (Math.abs(i - pos) > 12) { b.close(); maps.delete(i); return; }
        maps.set(i, b);
        kick();
      }, () => maps.delete(i));
    };
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(canvas.clientWidth * d);
      const h = Math.round(canvas.clientHeight * d);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; drawn = -1; }
    };
    const paint = (b) => {
      const k = Math.max(canvas.width / b.width, canvas.height / b.height);
      ctx.drawImage(b, (canvas.width - b.width * k) / 2, (canvas.height - b.height * k) / 2, b.width * k, b.height * k);
    };
    let clock = 0;
    const frame = (t) => {
      const dt = clamp((t - clock) / 1000, 0.004, 0.12); // by time, so a slow machine follows the scroll just as fast
      clock = t;
      const d = want - pos;
      pos = Math.abs(d) < 0.02 ? want : pos + d * (1 - Math.exp(-dt * 10.5));
      const at = Math.round(pos);
      for (let k = 0; k <= 7; k++) { decode(at + k); decode(at - k); }
      for (const [i, b] of maps) if (Math.abs(i - at) > 12 && b) { b.close(); maps.delete(i); }
      let best = -1;
      for (const [i, b] of maps) if (b && (best < 0 || Math.abs(i - at) < Math.abs(best - at))) best = i;
      const last = at === n - 1 && sharp && !tall;
      const id = last ? n : best;
      if (id >= 0 && id !== drawn) { paint(last ? sharp : maps.get(best)); drawn = id; canvas.style.opacity = 1; }
      el.classList.toggle('moving', want > 1.5);
      el.classList.toggle('there', pos > n - 3);
      if (pos !== want || best !== at) requestAnimationFrame(frame);
      else run = false;
    };
    const kick = () => { if (!run) { run = true; requestAnimationFrame(frame); } };
    const read = () => {
      const r = el.getBoundingClientRect();
      // the last eighth of the way only holds the picture, so the button has time to be seen
      want = clamp(-r.top / ((r.height - innerHeight) * 0.88), 0, 1) * (n - 1);
      kick();
    };
    size();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', () => { size(); read(); });
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      for (let k = 0; k < 6; k++) load();
      if (!tall) fetch(el.dataset.last).then((r) => r.blob()).then(createImageBitmap).then((b) => { sharp = b; drawn = -1; kick(); }).catch(() => {});
      read();
    }, { rootMargin: '150% 0px' });
    near.observe(el);
  }

  // ---- "Walk through the gate": the page scrolls itself through the walk; any wheel, key or touch takes it back
  const go = document.querySelector('a[data-walk]');
  if (go && sec)
    go.addEventListener('click', (e) => {
      e.preventDefault();
      const from = scrollY;
      const top = sec.getBoundingClientRect().top + scrollY;
      const to = calm || sec.classList.contains('still') ? top : top + (sec.offsetHeight - innerHeight) * 0.92;
      if (to === top) { scrollTo({ top, behavior: 'instant' }); return; }
      let t0 = 0;
      let off = false;
      const stop = () => { off = true; };
      const ev = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
      ev.forEach((k) => addEventListener(k, stop, { once: true, passive: true }));
      const first = (top - from) / (to - from); // the part before the walk starts goes by quickly
      const step = (t) => {
        if (off) return;
        t0 ||= t;
        const u = (t - t0) / 1000;
        const a = clamp(u / 0.6, 0, 1);
        const b = clamp((u - 0.45) / 4.2, 0, 1);
        const k = first * a * a * (3 - 2 * a) + (1 - first) * (b * b * (3 - 2 * b));
        scrollTo({ top: from + (to - from) * k, behavior: 'instant' });
        if (b < 1) requestAnimationFrame(step);
        else ev.forEach((n) => removeEventListener(n, stop));
      };
      requestAnimationFrame(step);
    });

  // ---- silent clips play while they are on screen
  document.querySelectorAll('video[data-auto]').forEach((v) => {
    if (calm) { v.controls = true; return; }
    new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.2 }).observe(v);
  });

  // ---- the game: over the whole window on a computer; phones go to its own page
  let box = null;
  const close = () => {
    if (!box) return;
    box.remove();
    box = null;
    document.documentElement.classList.remove('gk-playing');
    if (film && !calm && film.getBoundingClientRect().bottom > 0) film.play().catch(() => {});
  };
  const open = (a) => {
    document.querySelectorAll('video').forEach((v) => v.pause());
    box = document.createElement('div');
    box.className = 'gk-play';
    box.style.backgroundImage = `url(${a.dataset.bg})`;
    box.innerHTML = '<button class="gk-close" type="button">Close</button>';
    const f = document.createElement('iframe');
    f.title = 'Ginkgo Temple, playable';
    f.allow = 'autoplay; fullscreen; gamepad';
    f.src = a.href;
    f.addEventListener('load', () => f.contentWindow.focus());
    box.append(f);
    document.body.append(box);
    document.documentElement.classList.add('gk-playing');
    box.querySelector('button').addEventListener('click', () => history.back());
    history.pushState({ play: 1 }, '', '#play');
  };
  addEventListener('popstate', close);
  addEventListener('message', (e) => { if (e.origin === location.origin && e.data === 'play:esc' && box) history.back(); });
  if (!touch)
    document.querySelectorAll('a[data-play]').forEach((a) =>
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        open(a);
      }),
    );
  if (location.hash === '#play') history.replaceState(null, '', location.pathname);

  // ---- drag between two pictures
  document.querySelectorAll('.gk-cmp input').forEach((r) => {
    const set = () => r.parentNode.style.setProperty('--x', `${r.value}%`);
    r.addEventListener('input', set);
    set();
    const tabs = [...r.parentNode.querySelectorAll('.gk-tabs button')];
    tabs.forEach((t, k) => t.addEventListener('click', () => {
      r.parentNode.classList.toggle('lit', k === 1);
      tabs.forEach((o) => o.setAttribute('aria-pressed', String(o === t)));
    }));
  });
})();
