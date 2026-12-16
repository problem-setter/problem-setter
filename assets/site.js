(() => {
  const root = document.documentElement;
  const find = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const nav = find('#nav');
  const menu = find('#menu');
  const motion = find('#motion');
  const sound = find('#audio');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('js');

  // A manual pause also swaps the self-animating README images for stills.
  const artwork = all('picture source[media]');
  function setStill(still) {
    root.classList.toggle('still', still);
    const description = still ? 'Play animations' : 'Pause animations';
    motion.title = description;
    motion.setAttribute('aria-label', description);
    if (still) all('.sky-effects > use').forEach(spark => spark.remove());
    artwork.forEach(source => { source.media = still ? 'all' : 'not all'; });
  }
  setStill(reduce.matches);
  reduce.addEventListener('change', event => setStill(event.matches));
  motion.onclick = () => setStill(!root.classList.contains('still'));

  // Pixel sparks share the illustration's coordinate system across every crop.
  const sky = find('#stars');
  for (let i = 0; i < 65; i++) {
    const star = document.createElementNS(sky.namespaceURI, 'use');
    const size = i % 8 ? 2 + i % 4 : 11;
    star.setAttribute('href', '#spark');
    star.setAttribute('x', (i * 659 + 341) % 1951);
    star.setAttribute('y', 15 + (i * 101) % 325);
    star.setAttribute('width', size);
    star.setAttribute('height', size);
    star.style.animationDelay = -i * .37 + 's';
    sky.append(star);
  }
  // A short-lived pixel trail in open sky, away from controls and copy.
  const effects = find('.sky-effects');
  let lastX = 0, lastY = 0;
  find('.hero').addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || root.classList.contains('still') ||
        event.target.closest('a, h1, p, code')) return;
    if (Math.hypot(event.clientX - lastX, event.clientY - lastY) < 58) return;
    lastX = event.clientX;
    lastY = event.clientY;
    const point = new DOMPoint(lastX, lastY).matrixTransform(effects.getScreenCTM().inverse());
    if (point.y < 0 || point.y > 440) return;
    const spark = document.createElementNS(sky.namespaceURI, 'use');
    spark.setAttribute('href', '#spark');
    spark.setAttribute('x', Math.round(point.x) - 9);
    spark.setAttribute('y', Math.round(point.y) - 9);
    spark.setAttribute('width', 18);
    spark.setAttribute('height', 18);
    spark.setAttribute('fill', '#92ffe0');
    effects.append(spark);
    const flicker = spark.animate([
      { opacity: .94, transform: 'translateY(0)' },
      { opacity: 0, transform: 'translateY(-24px)' }
    ], { duration: 520, easing: 'steps(8)' });
    flicker.onfinish = () => spark.remove();
  });
  for (let i = 0; i < 8; i++) {
    const petal = document.createElement('i');
    petal.style.left = 53 + (i * 19) % 48 + '%';
    petal.style.animationDelay = -i * 1.1 + 's';
    find('.petals').append(petal);
  }

  function openMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.onclick = () => openMenu(!nav.classList.contains('open'));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) openMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      openMenu(false);
      menu.focus();
    }
  });
  const navLinks = all('nav a');
  const anchors = navLinks.map(a => find(a.hash));
  function updateLocation() {
    const atEnd = window.scrollY + innerHeight >= root.scrollHeight - 4;
    const selected = atEnd ? anchors.length - 1 : anchors.findLastIndex(el => el.getBoundingClientRect().top <= innerHeight * .35);
    navLinks.forEach((a,i) => {
      if (i === Math.max(0,selected)) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', updateLocation, { passive: true });
  updateLocation();

  // Let visitors edit the prompt and decide when to send it.
  for (const link of all('a[href="#terminal"]')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const field = find('#question');
      if (field.readOnly) return;
      event.preventDefault();
      if (link.dataset.topic && (!field.value || field.value === field.dataset.suggestion)) {
        field.value = 'What is ' + link.dataset.topic + '?';
        field.dataset.suggestion = field.value;
      }
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      find('#terminal').scrollIntoView({ block: 'start' });
      field.focus({ preventScroll: true });
    });
  }

  const more = find('#more');
  const panel = find('#in-progress');
  panel.inert = true;
  more.onclick = () => {
    panel.inert = !panel.inert;
    if (!panel.inert && panel.getBoundingClientRect().top > innerHeight - 130) {
      find('#projects').scrollIntoView();
    }
    more.setAttribute('aria-expanded', String(!panel.inert));
    more.querySelector('span').textContent = panel.inert ? '5 more projects' : 'Show less';
  };

  // Retain the generated, linked SVG cards as a no-script fallback.
  const archive = find('#archive p[align]');
  for (const link of archive.querySelectorAll('a')) {
    const img = link.querySelector('img');
    const [name, metadata] = img.alt.split(' — ');
    const details = metadata.split(' · ');
    const title = document.createElement('strong');
    const language = document.createElement('span');
    const date = document.createElement('span');
    title.textContent = name;
    date.className = 'updated';
    date.textContent = details.pop();
    language.className = 'language';
    language.textContent = details.join(' · ');
    if (language.textContent) date.dataset.language = language.textContent;
    link.setAttribute('aria-label', img.alt);
    link.classList.add('repo');
    link.append(title, language, date);
    link.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#up-right"/></svg>');
  }
  archive.classList.add('ready');

  const appear = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('seen');
      appear.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -2% 0px' });
  for (const selector of ['h2','.feature','.repo','.languages a','#terminal','footer a']) {
    all(selector).forEach((el, i) => {
      el.style.setProperty('--wait', selector === 'h2' ? '0ms' : (i % 5) * 65 + 'ms');
      appear.observe(el);
    });
  }

  let audio;
  function chime(notes) {
    if (!audio || sound.getAttribute('aria-pressed') !== 'true') return;
    notes.forEach((frequency, i) => {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const start = audio.currentTime + .07 * i;
      oscillator.frequency.value = frequency;
      oscillator.type = 'triangle';
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.055, start + .01);
      gain.gain.exponentialRampToValueAtTime(.0001, start + .23);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + .24);
    });
  }
  if (!window.AudioContext) sound.hidden = true;
  sound.onclick = async () => {
    audio ??= new AudioContext();
    await audio.resume();
    const enable = sound.getAttribute('aria-pressed') !== 'true';
    sound.setAttribute('aria-pressed', String(enable));
    sound.querySelector('span').textContent = enable ? 'Sound on' : 'Sound off';
    chime([392,494,587]);
  };
  document.addEventListener('click', event => {
    const el = event.target.closest('button, a');
    if (!el || el === sound) return;
    chime(el.hash === '#terminal' ? [523,659,784] : [494,659]);
  });
})();
