// Image viewer: click a picture to see it large; arrow keys move between pictures on the page.
(() => {
  const dlg = document.querySelector('.viewer');
  const links = [...document.querySelectorAll('a.zoom')];
  if (!dlg || typeof dlg.showModal !== 'function' || !links.length) return;
  const img = dlg.querySelector('img');
  const stage = dlg.querySelector('.viewer-stage');
  const cap = dlg.querySelector('.viewer-cap');
  let at = 0;

  const show = (i) => {
    at = (i + links.length) % links.length;
    const a = links[at];
    img.src = a.href;
    img.alt = a.querySelector('img')?.alt || '';
    cap.textContent = a.dataset.cap || '';
    if (stage) stage.scrollLeft = 0;
    dlg.classList.remove('pans');
  };

  links.forEach((a, i) =>
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      show(i);
      dlg.showModal();
    }),
  );
  // On a phone a wide picture is taller than the screen is wide: say that it slides.
  img.addEventListener('load', () => dlg.classList.toggle('pans', !!stage && stage.scrollWidth > stage.clientWidth + 8));
  dlg.querySelector('.viewer-close').addEventListener('click', () => dlg.close());
  dlg.querySelector('.viewer-prev').addEventListener('click', () => show(at - 1));
  dlg.querySelector('.viewer-next').addEventListener('click', () => show(at + 1));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target === stage) dlg.close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(at - 1);
    if (e.key === 'ArrowRight') show(at + 1);
  });
  dlg.addEventListener('close', () => {
    img.removeAttribute('src');
    links[at]?.focus();
  });
})();

// Videos: loops (turnarounds) and silent clips (data-auto) play while they are on screen; only one other video plays at a time.
(() => {
  // Side-by-side comparison strips are too small on a phone, so those videos have a stacked version.
  if (matchMedia('(max-width: 719px)').matches)
    document.querySelectorAll('video[data-m-src]').forEach((v) => {
      v.poster = v.dataset.mPoster;
      v.width = Number(v.dataset.mW);
      v.height = Number(v.dataset.mH);
      v.src = v.dataset.mSrc;
    });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loops = document.querySelectorAll('video[data-loop]');
  if (!still && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting && e.intersectionRatio >= 0.35) e.target.play().catch(() => {});
          else e.target.pause();
        }),
      { threshold: 0.35 },
    );
    loops.forEach((v) => io.observe(v));
  }
  // A film with a cover (the Father film, 12-21): until it is played, show one centred play button instead of the
  // native control bar, which would hide the bottom of the picture. Without JS the native controls stay.
  document.querySelectorAll('video[data-cover]').forEach((v) => {
    const wrap = document.createElement('div');
    wrap.className = 'cover-wrap';
    v.parentNode.insertBefore(wrap, v);
    wrap.appendChild(v);
    v.controls = false;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'play-cover';
    b.setAttribute('aria-label', 'Play the film, with sound');
    b.innerHTML = '<span class="play-dot" aria-hidden="true"></span><span class="play-word" aria-hidden="true">Play \u00b7 sound on</span>';
    // Father: the A of the title lying on its side is the play sign, with a sharp tip. It lights up under the mouse.
    if (v.dataset.cover === 'letter') {
      b.classList.add('play-letter');
      b.innerHTML = '<svg viewBox="0 0 104 116" aria-hidden="true"><path class="pl-fire" d="M12 20.4L79.4 58 L12 95.6Z"/><path class="pl-line" fill-rule="evenodd" d="M0 0L104 58 L0 116ZM12 20.4L79.4 58 L12 95.6Z"/></svg>';
    }
    wrap.appendChild(b);
    b.addEventListener('click', () => {
      b.remove();
      v.controls = true;
      v.play().catch(() => {});
      v.focus({ preventScroll: true });
    });
  });
  const films = [...document.querySelectorAll('video:not([data-loop]):not([data-auto])')];
  films.forEach((v) =>
    v.addEventListener('play', () => films.forEach((o) => o !== v && o.pause())),
  );
})();

// Decks: a row of big pictures that slides sideways (arrows, drag, swipe, arrow keys).
document.querySelectorAll('.deck').forEach((deck) => {
  const track = deck.querySelector('.deck-track');
  const slides = [...track.children];
  const count = deck.querySelector('.deck-count');
  const prev = deck.querySelector('.deck-prev');
  const next = deck.querySelector('.deck-next');
  const last = slides.length - 1;
  if (last < 1) return;
  deck.classList.add('ready');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // Leave room after the last picture, so every picture has its own resting place at the left edge
  // and the counter, the arrows and the keys all count the same thing.
  const fit = () => {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    track.style.setProperty('--tail', `${Math.max(0, track.clientWidth - slides[last].offsetWidth - gap)}px`);
  };
  // The picture whose left edge is nearest the left edge of the row.
  const at = () => {
    let best = 0;
    let dist = Infinity;
    slides.forEach((s, i) => {
      const d = Math.abs(s.offsetLeft - track.scrollLeft);
      if (d < dist) [best, dist] = [i, d];
    });
    return best;
  };
  // While a picture is still gliding into place, count from where it is going, so quick presses each move one picture.
  let target = null;
  let settle = 0;
  const cur = () => target ?? at();
  let near = false; // the row is on screen or close to it
  let keep = 0; // the picture to keep in front when the width changes
  const sync = () => {
    const i = at();
    keep = target ?? i;
    const text = `${i + 1} / ${slides.length}`;
    if (count.textContent !== text) count.textContent = text;
    prev.disabled = i === 0;
    next.disabled = i === last;
    // Fetch the next few pictures before they slide in.
    if (near) slides.slice(i, i + 4).forEach((s) => s.querySelector('img[loading="lazy"]')?.setAttribute('loading', 'eager'));
  };
  const go = (i, smooth = true) => {
    const to = Math.max(0, Math.min(last, i));
    const left = slides[to].offsetLeft;
    if (Math.abs(track.scrollLeft - left) < 2) {
      target = null;
      track.classList.remove('free');
      sync();
      return to;
    }
    target = to;
    track.scrollTo({ left, behavior: smooth && !calm.matches ? 'smooth' : 'auto' });
    return to;
  };
  let tick = 0;
  const rest = () => {
    if (down?.dragging) return; // a pause in the middle of a drag is not the end of it
    target = null;
    track.classList.remove('free');
    sync();
  };
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(tick);
    tick = requestAnimationFrame(sync);
    clearTimeout(settle);
    settle = setTimeout(rest, 160);
  });
  track.addEventListener('scrollend', rest);
  prev.addEventListener('click', () => go(cur() - 1));
  next.addEventListener('click', () => go(cur() + 1));
  track.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const to = go(e.key === 'Home' ? 0 : e.key === 'End' ? last : cur() + step);
    // If a picture's link has the focus, move the focus with the row, so Enter opens the picture now in front.
    if (document.activeElement !== track && track.contains(document.activeElement)) slides[to].querySelector('a')?.focus({ preventScroll: true });
  });
  // Drag with the mouse; a drag must not open the viewer.
  let down = null;
  let moved = false;
  const drop = () => {
    if (!down) return;
    const dx = track.scrollLeft - down.left;
    const dragged = down.dragging;
    if (dragged && track.hasPointerCapture?.(down.id)) track.releasePointerCapture(down.id);
    down = null;
    if (!dragged) return;
    // Only the click that ends this drag is swallowed.
    setTimeout(() => (moved = false), 0);
    // Settle on the neighbour in the direction of the drag once it has gone a little way.
    // Snapping stays off ("free") until the row has come to rest, or it would jump back before it glides on.
    let i = at();
    if (dx > 40 && slides[i].offsetLeft < track.scrollLeft) i += 1;
    if (dx < -40 && slides[i].offsetLeft > track.scrollLeft) i -= 1;
    track.classList.add('free');
    track.classList.remove('dragging');
    go(i);
  };
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    down = { x: e.clientX, left: track.scrollLeft, id: e.pointerId, dragging: false };
    moved = false;
    target = null;
  });
  window.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (!(e.buttons & 1)) return drop();
    const dx = e.clientX - down.x;
    if (!down.dragging && Math.abs(dx) > 6) {
      down.dragging = true;
      moved = true;
      track.classList.add('dragging', 'free');
      try {
        track.setPointerCapture(down.id);
      } catch {}
    }
    if (down.dragging) track.scrollLeft = down.left - dx;
  });
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);
  window.addEventListener('blur', drop);
  track.addEventListener('lostpointercapture', drop);
  track.addEventListener('dragstart', (e) => e.preventDefault());
  track.addEventListener(
    'click',
    (e) => {
      if (!moved) return;
      moved = false;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
  // A new width (window resized, phone turned): keep the same picture in front.
  // The pictures' width follows the window's height as well as its width, so compare both.
  const size = () => `${track.clientWidth}:${slides[0].offsetWidth}:${slides[last].offsetWidth}`;
  let width = '';
  const refit = () => {
    if (size() === width) return;
    width = size();
    const front = keep;
    fit();
    if (!down) {
      target = null;
      track.scrollLeft = slides[front].offsetLeft;
    }
    sync();
  };
  fit();
  width = size();
  sync();
  if ('ResizeObserver' in window) new ResizeObserver(refit).observe(track);
  window.addEventListener('resize', refit);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        near = true;
        sync();
        io.disconnect();
      },
      { rootMargin: '300px' },
    );
    io.observe(deck);
  } else {
    near = true;
    sync();
  }
});

// Strata: one frame cut into its stages. The strip under the pointer (or the tapped one) opens; leaving evens them out.
document.querySelectorAll('[data-strata]').forEach((box) => {
  const stage = box.querySelector('.st-stage');
  const btns = [...box.querySelectorAll('.st-names button')];
  const n = btns.length;
  let at = -1;
  const edge = () => { const c = getComputedStyle(box); return [1, 2, 3].map((k) => parseFloat(c.getPropertyValue(`--s${k}`))); };
  const open = (k) => {
    if (k === at) return;
    at = k;
    box.classList.remove('wait', 'intro');
    for (let i = 0; i < n; i++) box.classList.toggle(`on-${i}`, i === k);
    btns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
  };
  // the edges lean: 3.2% to the right at the top, 3.2% to the left at the bottom
  const under = (e) => {
    const r = stage.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100 - (1 - (2 * (e.clientY - r.top)) / r.height) * 3.2;
    return edge().filter((s) => x > s).length;
  };
  // a mouse opens the strip whose quarter of the picture it is in, so sliding across opens all four in turn
  const quarter = (e) => { const r = stage.getBoundingClientRect(); return Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n))); };
  let touch = false;
  stage.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; });
  stage.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') open(quarter(e)); });
  // a finger opens the strip it lands on; tapping the open one closes it again
  stage.addEventListener('click', (e) => { if (!touch) return; const k = under(e); open(k === at ? -1 : k); });
  box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') open(-1); });
  btns.forEach((b, i) => {
    b.addEventListener('click', () => open(i));
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(i); });
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  box.classList.add('wait');
  const io = new IntersectionObserver(
    async (es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      // on a slow connection, cut the frame open only when all four pictures are in (6 seconds at most)
      const pics = [...stage.querySelectorAll('img')].map((m) => m.decode().catch(() => {}));
      await Promise.race([Promise.all(pics), new Promise((r) => setTimeout(r, 6000))]);
      if (at !== -1) return;
      box.classList.add('intro');
      box.classList.remove('wait');
      setTimeout(() => box.classList.remove('intro'), 1600);
    },
    { threshold: 0.45 },
  );
  io.observe(stage);
});
