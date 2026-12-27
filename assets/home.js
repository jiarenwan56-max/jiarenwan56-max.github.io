// Home page: point at a film's name and the big picture changes to that film; left alone, the three films take turns.
// On a phone the films are stacked and each clip plays while it is on screen.
(() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const phone = matchMedia('(max-width:719px)').matches;
  const films = [...document.querySelectorAll('.screen .film')];
  const cues = [...document.querySelectorAll('.cue')];
  const vid = (f) => f.querySelector('video');
  if (!films.length) return;

  if (phone) {
    if (calm) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())),
      { threshold: 0.3 },
    );
    films.map(vid).filter(Boolean).forEach((v) => io.observe(v));
    return;
  }

  // The clips load only after the page itself is ready.
  const warm = () => films.map(vid).filter(Boolean).forEach((v) => { if (v.preload !== 'auto') { v.preload = 'auto'; v.load(); } });
  if (document.readyState === 'complete') warm();
  else addEventListener('load', warm, { once: true });

  let on = 0;
  let held = false;
  let t0 = performance.now();
  const len = (i) => { const v = vid(films[i]); return v && v.duration ? v.duration * 1000 : 6500; };
  const show = (i) => {
    if (i !== on) {
      const old = films[on];
      films.forEach((f) => f.classList.remove('was-on'));
      old.classList.add('was-on');
      [films, cues].forEach((l) => { l[on].classList.remove('is-on'); l[i].classList.add('is-on'); });
      cues[on].style.setProperty('--p', 0);
      on = i;
      if (vid(old)) setTimeout(() => { if (films[on] !== old) vid(old).pause(); }, 500);
    }
    const v = vid(films[i]);
    if (v && !calm) { v.currentTime = 0; v.play().catch(() => {}); }
    t0 = performance.now();
  };
  cues.forEach((c, i) => {
    c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { held = true; if (i !== on) show(i); } });
    c.addEventListener('pointerleave', () => { held = false; t0 = performance.now(); });
    c.addEventListener('focus', () => { if (c.matches(':focus-visible')) { held = true; if (i !== on) show(i); } });
    c.addEventListener('blur', () => { held = false; t0 = performance.now(); });
    // touch on a tablet: the first tap shows the film, the second opens its page
    c.addEventListener('click', (e) => { if (matchMedia('(hover:none)').matches && i !== on) { e.preventDefault(); show(i); } });
  });
  if (calm) { cues.forEach((c) => c.style.setProperty('--p', 1)); return; }
  const tick = (t) => {
    const p = held ? 1 : Math.min(1, Math.max(0, (t - t0) / len(on)));
    cues[on].style.setProperty('--p', p);
    if (!held && p >= 1 && scrollY < innerHeight * 0.6) show((on + 1) % films.length);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();
