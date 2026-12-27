// Page switching on the URL hash (#about, #imprint, #packa, #pre-zero, #insurance-portal; empty = home).
{
  const pages = [...document.querySelectorAll('[data-page]')];
  const names = pages.map(p => p.dataset.page);
  const calm = matchMedia('(prefers-reduced-motion:reduce)');

  // Video player: a still image first. "Play video" starts the video with sound and the control bar.
  for (const box of document.querySelectorAll('[data-player]')) {
    const v = box.querySelector('video');
    const still = box.querySelector('.pl-still');
    const I = {
      play: '<path d="M8 5v14l11-7z"/>',
      pause: '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>',
      again: '<path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/>',
      sound: '<path d="M4 9v6h4l5 5V4L8 9zM15.5 8v8a4.5 4.5 0 0 0 0-8z"/>',
      mute: '<path d="M4 9v6h4l5 5V4L8 9z"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
      full: '<path d="M4 9V4h5v2H6v3zM15 4h5v5h-2V6h-3zM18 15h2v5h-5v-2h3zM6 15v3h3v2H4v-5z"/>',
      small: '<path d="M7 4h2v5H4V7h3zM15 4h2v3h3v2h-5zM15 15h5v2h-3v3h-2zM4 15h5v5H7v-3H4z"/>'
    };
    const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
    box.insertAdjacentHTML('beforeend', `
      <button type="button" class="pl-go" aria-label="Play video">${svg('play')}<span>Play video</span></button>
      <div class="pl-bar" hidden>
        <button type="button" class="pl-b pl-play"></button>
        <input type="range" class="pl-r pl-seek" min="0" max="1000" value="0" step="1" aria-label="Position in the video">
        <span class="pl-time"></span>
        <button type="button" class="pl-b pl-mute"></button>
        <input type="range" class="pl-r pl-vol" min="0" max="100" value="100" step="5" aria-label="Volume">
        <button type="button" class="pl-b pl-full"></button>
      </div>`);
    const $ = c => box.querySelector('.pl-' + c);
    const go = $('go'), bar = $('bar'), play = $('play'), seek = $('seek'), time = $('time'), mute = $('mute'), vol = $('vol'), full = $('full');
    // No button where the page may not go full screen (e.g. inside some embeds)
    full.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled || v.webkitEnterFullscreen);
    let waiting = true, idle = 0, touch = false, resume = false;
    const set = (b, icon, label) => {
      if (b.dataset.icon === icon) return;
      b.dataset.icon = icon; b.innerHTML = svg(icon); b.setAttribute('aria-label', label); b.title = label;
    };
    const mmss = s => { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const isFull = () => (document.fullscreenElement || document.webkitFullscreenElement) === box;
    function draw() {
      const d = v.duration || 0;
      set(play, v.ended ? 'again' : v.paused ? 'play' : 'pause', v.ended ? 'Play again' : v.paused ? 'Play' : 'Pause');
      const off = v.muted || !v.volume;
      set(mute, off ? 'mute' : 'sound', off ? 'Sound on' : 'Sound off');
      set(full, isFull() ? 'small' : 'full', isFull() ? 'Exit full screen' : 'Full screen');
      vol.value = off ? 0 : v.volume * 100;
      vol.style.setProperty('--p', vol.value + '%');
      seek.value = d ? v.currentTime / d * 1000 : 0;
      seek.style.setProperty('--p', seek.value / 10 + '%');
      seek.setAttribute('aria-valuetext', `${mmss(v.currentTime)} of ${mmss(d)}`);
      time.textContent = `${mmss(v.currentTime)} / ${mmss(d)}`;
    }
    // Low screens: lift the bar, so it never sits below the visible part of the video
    function lift() {
      const r = box.getBoundingClientRect();
      const hidden = isFull() ? 0 : Math.max(0, Math.min(r.bottom - innerHeight, r.height - 140));
      bar.style.setProperty('--lift', hidden + 'px');
    }
    addEventListener('scroll', lift, { passive: true });
    addEventListener('resize', lift);
    // The bar fades out while the video plays and nobody moves the pointer or uses the keyboard
    function wake() {
      box.classList.remove('idle');
      clearTimeout(idle);
      idle = setTimeout(() => {
        if (!waiting && !v.paused && !bar.querySelector(':focus-visible')) box.classList.add('idle');
      }, 2500);
    }
    const run = () => v.play().catch(() => {});
    const toggle = () => { if (v.paused) run(); else v.pause(); wake(); };
    const jump = s => { v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + s)); wake(); };
    const silence = () => { if (v.muted || !v.volume) { v.muted = false; if (!v.volume) v.volume = 1; } else v.muted = true; wake(); };
    function screen() {
      if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (box.requestFullscreen) box.requestFullscreen().catch(() => {});
      else if (box.webkitRequestFullscreen) box.webkitRequestFullscreen();
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); // iPhone: the system's own player
      wake();
    }
    function begin() {
      waiting = false;
      go.hidden = still.hidden = true; bar.hidden = false;
      v.muted = false; v.currentTime = 0;
      run(); draw(); lift(); wake();
      play.focus({ preventScroll: true });
    }
    v.reset = () => {
      waiting = true;
      go.hidden = still.hidden = false; bar.hidden = true;
      box.classList.remove('idle');
      v.pause(); v.currentTime = 0;
      draw();
    };
    for (const n of ['timeupdate', 'play', 'pause', 'ended', 'volumechange', 'loadedmetadata', 'seeked']) v.addEventListener(n, draw);
    for (const n of ['pause', 'ended']) v.addEventListener(n, wake);
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { draw(); lift(); });
    go.addEventListener('click', begin);
    play.addEventListener('click', toggle);
    mute.addEventListener('click', silence);
    full.addEventListener('click', screen);
    vol.addEventListener('input', () => { v.volume = vol.value / 100; v.muted = !v.volume; wake(); });
    // Dragging the position holds the video and lets it continue afterwards
    seek.addEventListener('pointerdown', () => { resume = !v.paused; v.pause(); });
    seek.addEventListener('input', () => { v.currentTime = seek.value / 1000 * (v.duration || 0); wake(); });
    for (const n of ['pointerup', 'pointercancel']) seek.addEventListener(n, () => { if (resume && !v.ended) run(); resume = false; });
    // Mouse: a click on the picture plays or pauses. Touch: a tap shows or hides the bar.
    box.addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; });
    box.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') wake(); });
    v.addEventListener('click', () => {
      if (waiting) begin();
      else if (!touch) toggle();
      else if (box.classList.contains('idle') || v.paused) wake();
      else box.classList.add('idle');
    });
    box.addEventListener('keydown', e => {
      if (waiting || e.ctrlKey || e.metaKey || e.altKey) return;
      wake();
      const k = e.key.toLowerCase(), onButton = e.target.closest('button');
      if (k === 'k' || (k === ' ' && !onButton)) toggle();
      else if (k === 'm') silence();
      else if (k === 'f') screen();
      else if (k === 'arrowright' && e.target !== vol) jump(5);
      else if (k === 'arrowleft' && e.target !== vol) jump(-5);
      else return;
      e.preventDefault();
    });
    box.addEventListener('focusin', wake);
  }

  function show() {
    const want = location.hash.slice(1);
    const name = names.includes(want) ? want : 'home';
    for (const p of pages) p.classList.toggle('on', p.dataset.page === name);
    for (const a of document.querySelectorAll('.foot-col a, .navlink')) {
      const target = (a.getAttribute('href') || '').slice(1) || 'home';
      if (target === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
    const page = pages.find(p => p.dataset.page === name);
    document.title = (page.dataset.title ? page.dataset.title + ' – ' : '') + 'Timo Bitter – Experience Design';
    window.scrollTo(0, 0);
    // A page always opens with its video stopped
    for (const v of document.querySelectorAll('video')) {
      if (!page.contains(v)) v.pause(); else if (v.reset) v.reset(); else { v.currentTime = 0; v.play().catch(() => {}); }
    }
  }
  addEventListener('hashchange', show);
  show();

  // Accordions: soft 600 ms expand and collapse. A click during the movement turns it around.
  for (const d of document.querySelectorAll('details.acc')) {
    const head = d.querySelector('summary');
    let run = null;
    // Load the images of a section before it is opened, so its final height is known
    const ready = () => { for (const img of d.querySelectorAll('img[loading=lazy]')) img.loading = 'eager'; };
    new IntersectionObserver((hits, io) => {
      if (hits.some(h => h.isIntersecting)) { ready(); io.disconnect(); }
    }, { rootMargin: '600px' }).observe(d);
    head.addEventListener('click', e => {
      if (calm.matches) return;
      e.preventDefault();
      const from = d.getBoundingClientRect().height;
      const opening = !d.open || d.classList.contains('closing');
      if (run) run.cancel();
      d.classList.toggle('closing', !opening);
      d.classList.add('moving');
      if (opening) {
        ready();
        d.open = true;
      }
      const line = d.offsetHeight - d.clientHeight;
      const to = opening ? d.getBoundingClientRect().height : head.getBoundingClientRect().height + line;
      run = d.animate({ height: [from + 'px', to + 'px'] }, { duration: 600, easing: 'cubic-bezier(.4,0,.2,1)' });
      run.onfinish = () => {
        run = null;
        if (!opening) d.open = false;
        d.classList.remove('moving', 'closing');
      };
    });
  }

  // Carousels: one slide per step. An arrow only shows when there is a slide in its direction.
  for (const c of document.querySelectorAll('[data-carousel]')) {
    const track = c.querySelector('.track');
    const slides = [...track.children];
    const view = document.createElement('div');
    view.className = 'view';
    track.before(view);
    view.append(track);
    const status = document.createElement('p');
    status.className = 'sr';
    status.setAttribute('aria-live', 'polite');
    const arrow = (cls, label, d, dir) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'step ' + cls;
      b.setAttribute('aria-label', label);
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
      b.addEventListener('click', () => go(at + dir));
      return b;
    };
    let at = 0;
    const prev = arrow('prev', 'Previous slide', 'M15 5l-7 7 7 7', -1);
    const next = arrow('next', 'Next slide', 'M9 5l7 7-7 7', 1);
    c.append(prev, next, status);
    function go(to, quiet) {
      to = Math.max(0, Math.min(slides.length - 1, to));
      if (to === at && !quiet) return;
      at = to;
      track.style.transform = `translateX(${-100 * at}%)`;
      slides.forEach((s, i) => { s.inert = i !== at; });
      // Keep keyboard focus in the carousel when the used arrow disappears
      const focused = document.activeElement;
      prev.hidden = at === 0;
      next.hidden = at === slides.length - 1;
      if (focused === prev && prev.hidden) next.focus();
      if (focused === next && next.hidden) prev.focus();
      if (!quiet) status.textContent = `Slide ${at + 1} of ${slides.length}`;
    }
    go(0, true);
    c.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { go(at + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { go(at - 1); e.preventDefault(); }
    });
    // Touch: a sideways swipe moves one step
    let start = null;
    c.addEventListener('touchstart', e => { start = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
    c.addEventListener('touchend', e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(at + (dx < 0 ? 1 : -1));
    });
    // Load all slides once the carousel comes near, so a step never shows an empty slide
    new IntersectionObserver((hits, io) => {
      if (!hits.some(h => h.isIntersecting)) return;
      for (const img of c.querySelectorAll('img[loading=lazy]')) img.loading = 'eager';
      io.disconnect();
    }, { rootMargin: '600px' }).observe(c);
  }
}
