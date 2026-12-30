// Website: one file per page (/packa, /about ...). Artifact: all pages in one file, switched by the URL hash (#packa, #about ...; empty = home).
{
  const pages = [...document.querySelectorAll('[data-page]')];
  const names = pages.map(p => p.dataset.page);
  const calm = matchMedia('(prefers-reduced-motion:reduce)');

  // How much an element is enlarged on large screens (see --z in the head of the page)
  const grown = el => el.getBoundingClientRect().width / el.offsetWidth || 1;

  const ENLARGE = '<path d="M4 9V4h5v2H6v3zM15 4h5v5h-2V6h-3zM18 15h2v5h-5v-2h3zM6 15v3h3v2H4v-5z"/>';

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
      full: ENLARGE,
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
      const hidden = isFull() ? 0 : Math.max(0, Math.min(r.bottom - innerHeight, r.height - 140)) / grown(box);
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
      // Phones show this in the lock screen and media widget. Without it they enlarge the small favicon.
      if (navigator.mediaSession && window.MediaMetadata) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'How I turn design into business value', artist: 'Timo Bitter',
          artwork: [192, 512].map(n => ({ src: new URL(`assets/shared/icon-${n}.png`, document.baseURI).href, sizes: `${n}x${n}`, type: 'image/png' }))
        });
      }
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
  if (pages.length > 1) {
    addEventListener('hashchange', show);
    show();
  } else {
    // Back button: a page kept in memory comes back with its video stopped
    addEventListener('pagehide', () => { for (const v of document.querySelectorAll('video')) v.pause(); });
    // Opened as a local file: there the addresses need their file ending
    if (location.protocol === 'file:') for (const a of document.querySelectorAll('a[href]')) {
      const to = a.getAttribute('href');
      if (to === './') a.href = 'index.html'; else if (/^[a-z-]+$/.test(to)) a.href = to + '.html';
    }
  }

  // Safari on iPhone only shows the pressed (green) state when the page listens for touches
  document.addEventListener('touchstart', () => {}, { passive: true });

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
      const k = grown(d);
      const from = d.getBoundingClientRect().height / k;
      const opening = !d.open || d.classList.contains('closing');
      if (run) run.cancel();
      d.classList.toggle('closing', !opening);
      d.classList.add('moving');
      if (opening) {
        ready();
        d.open = true;
      }
      const line = d.offsetHeight - d.clientHeight;
      const to = (opening ? d : head).getBoundingClientRect().height / k + (opening ? 0 : line);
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
      const focusedIn = document.activeElement.closest('.track') === track;
      track.style.transform = `translateX(${-100 * at}%)`;
      slides.forEach((s, i) => { s.inert = i !== at; });
      // Keep keyboard focus in the carousel when the used arrow or the slide with the focus disappears
      const focused = document.activeElement;
      prev.hidden = at === 0;
      next.hidden = at === slides.length - 1;
      if (focused === prev && prev.hidden) next.focus();
      if (focused === next && next.hidden) prev.focus();
      if (focusedIn && !quiet) (next.hidden ? prev : next).focus();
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

  // Enlarge: content images open on a click or tap. Left out: page headers, portrait, tool icons, project cards and linked images.
  const pics = [...document.querySelectorAll('.flow, .pk-slide img, .pk-body img, .ip-carousel img, .ip-body img, .pz-s1, .pz-s2, .pz-s3 img, .pz-crop, .pz-body img')]
    .filter(el => !el.closest('a') && !el.parentElement.closest('.pz-crop'));
  const lb = document.createElement('dialog');
  lb.className = 'lb';
  lb.innerHTML = `<div class="lb-view" tabindex="-1"><div class="lb-pic"></div></div>
    <button type="button" class="lb-x" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  document.body.append(lb);
  const view = lb.querySelector('.lb-view'), pic = lb.querySelector('.lb-pic');
  let ratio = 1, size = 0, fit = 0, start = 0, max = 0;

  // The visible picture inside its box (object-fit: contain can leave empty edges)
  function shown(el) {
    let w = el.offsetWidth, h = el.offsetHeight, x = 0, y = 0;
    if (el.naturalWidth && getComputedStyle(el).objectFit === 'contain') {
      const k = Math.min(w / el.naturalWidth, h / el.naturalHeight);
      x = (w - el.naturalWidth * k) / 2; y = (h - el.naturalHeight * k) / 2;
      w -= 2 * x; h -= 2 * y;
    }
    return { w, h, x, y };
  }
  // Resize around a point of the screen, so the detail under the finger or pointer stays there
  function scale(to, cx = innerWidth / 2, cy = innerHeight / 2) {
    const r = pic.getBoundingClientRect();
    const fx = (cx - r.left) / r.width, fy = (cy - r.top) / r.height;
    size = Math.max(Math.min(fit, max), Math.min(max, to));
    pic.style.width = size + 'px';
    pic.style.height = size / ratio + 'px';
    const n = pic.getBoundingClientRect();
    view.scrollLeft += n.left + fx * n.width - cx;
    view.scrollTop += n.top + fy * n.height - cy;
    pic.classList.toggle('in', size > fit * 1.02 || size >= max * .98);
  }
  function measure(inline) {
    const phone = innerWidth <= 900, edge = phone ? 0 : 48;
    fit = Math.min(max, innerWidth - 2 * edge, (innerHeight - (phone ? 0 : 48)) * ratio);
    // Where fitting the screen makes it hardly larger than on the page (phones), open closer and let people move around
    start = fit >= inline * (phone ? 1.7 : 1.2) ? fit : Math.min(max, inline * (phone ? 2.4 : 1.4));
  }
  let inline = 0;
  function open(el, e) {
    const img = el.tagName === 'IMG';
    if (img && !el.naturalWidth) { // still loading: open as soon as its size is known
      el.loading = 'eager';
      el.decode().then(() => { if (el.offsetWidth) open(el, e); }, () => {});
      return;
    }
    const s = shown(el), k = grown(el);
    for (const p in s) s[p] *= k;
    const vector = img && /\.svg/.test(el.src);
    ratio = img && el.naturalWidth && !vector ? el.naturalWidth / el.naturalHeight : s.w / s.h;
    inline = s.w;
    max = !img ? 2000 : vector ? Math.max(2400, 4 * s.w) : Math.max(el.naturalWidth, s.w);
    const copy = el.cloneNode(true);
    copy.classList.remove('zoomable');
    for (const i of [copy, ...copy.querySelectorAll('img')]) if (i.tagName === 'IMG') { i.loading = 'eager'; i.draggable = false; }
    if (img) { copy.removeAttribute('class'); pic.replaceChildren(copy); }
    else {
      // Slides built from several parts keep their page's styles
      const page = document.createElement('div');
      page.dataset.page = el.closest('[data-page]').dataset.page;
      page.className = 'on';
      page.append(copy);
      pic.replaceChildren(page);
    }
    lb.setAttribute('aria-label', 'Enlarged image');
    // No jump when the page's scrollbar disappears
    document.body.style.paddingRight = innerWidth - document.documentElement.clientWidth + 'px';
    document.documentElement.style.overflow = 'hidden';
    lb.showModal();
    measure(inline);
    pic.style.width = fit + 'px'; pic.style.height = fit / ratio + 'px';
    view.scrollTo(0, 0);
    // Open at the part that was clicked
    const box = el.getBoundingClientRect(), r = pic.getBoundingClientRect();
    const at = e && e.detail ? [(e.clientX - box.left - s.x) / s.w, (e.clientY - box.top - s.y) / s.h] : [.5, .5];
    scale(start, r.left + at[0] * r.width, r.top + at[1] * r.height);
  }
  lb.addEventListener('close', () => {
    document.documentElement.style.overflow = document.body.style.paddingRight = '';
    pic.replaceChildren();
  });
  lb.querySelector('.lb-x').addEventListener('click', () => lb.close());
  addEventListener('hashchange', () => lb.close());
  addEventListener('resize', () => { if (lb.open) { measure(inline); scale(start); } });
  // A click on the image goes closer or back to the whole image; a click next to it closes
  let pinch = null, pinched = 0;
  view.addEventListener('click', e => {
    if (e.timeStamp - pinched < 400) return;
    if (!pic.contains(e.target)) return lb.close();
    if (size > fit * 1.02) scale(fit, e.clientX, e.clientY);
    else if (max > fit * 1.02) scale(Math.min(max, fit * 2.4), e.clientX, e.clientY);
    else lb.close();
  });
  view.addEventListener('keydown', e => {
    if (e.key === '+') scale(size * 1.4); else if (e.key === '-') scale(size / 1.4);
  });
  // Two fingers: free zoom
  const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  view.addEventListener('touchstart', e => { pinch = e.touches.length === 2 ? { d: gap(e.touches), size } : null; }, { passive: true });
  view.addEventListener('touchmove', e => {
    if (!pinch || e.touches.length !== 2) return;
    e.preventDefault();
    pinched = e.timeStamp;
    const t = e.touches;
    scale(pinch.size * gap(t) / pinch.d, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
  }, { passive: false });
  view.addEventListener('touchend', () => { pinch = null; });

  for (const el of pics) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'zoom';
    b.title = 'Enlarge';
    const alt = el.alt || [...el.querySelectorAll('img, [role=img]')].map(i => i.alt || i.getAttribute('aria-label')).filter(Boolean).join(', ');
    b.setAttribute('aria-label', 'Enlarge image: ' + alt);
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ENLARGE}</svg>`;
    el.classList.add('zoomable');
    el.after(b);
    const box = el.parentElement;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    // Sits in the image's lower right corner, like the button in the video player
    const place = () => {
      const s = shown(el), left = el.classList.contains('ip-complex-bg');
      b.style.left = el.offsetLeft + s.x + (left ? 12 : s.w - 52) + 'px';
      b.style.top = el.offsetTop + s.y + s.h - 52 + 'px';
    };
    const ro = new ResizeObserver(place);
    ro.observe(el); ro.observe(box);
    el.addEventListener('load', place);
    b.addEventListener('click', () => open(el));
    el.addEventListener('click', e => open(el, e));
  }
}
