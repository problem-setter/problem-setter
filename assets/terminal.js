(() => {
  const get = id => document.getElementById(id);
  const log = get('messages');
  const transcript = get('transcript');
  const form = get('ask');
  const input = get('question');
  const toggle = get('switch');
  const buttons = document.querySelectorAll('#shortcuts button, #ask button');
  const repos = [...document.querySelectorAll('img[src*="/projects/repo-"]')].map(img => ({
    name: img.alt.split(' — ')[0], label: img.alt, href: img.closest('a').href
  }));
  const stack = [...document.querySelectorAll('.languages img')].map(img => img.alt);
  const projects = [...document.querySelectorAll('.projects img, #in-progress li')]
    .map(node => node.alt || node.textContent);
  const contacts = [...document.querySelectorAll('.links a')].slice(2).map(a => a.href);
  const trusted = new Set([...document.links].map(a => a.href));
  const commands = ['whoami', 'projects', 'repos', 'stack', 'contact', 'help', 'ls', 'ls -a'];
  let useAI = false;
  let turns = [];
  let history = [];
  let cursor = 0;
  let draft = '';
  let current = null;
  let indonesian = false;

  function setMode(ai) {
    useAI = ai;
    turns = [];
    get('mode').textContent = ai ? 'AI · OpenAI' : 'Offline';
    toggle.textContent = ai ? 'Go offline' : 'Use AI';
  }

  function offline(question) {
    const q = question.toLowerCase();
    if (/\b(apa|siapa|halo|hai|tentang|kamu|proyek|aja|saja|gimana|kontak|hubungi|kabar|terima|makasih|yang|bisa|pakai|belajar|bahasa|buat|tampilkan|terbaru|berapa|dimana|bantuan)\b/.test(q)) indonesian = true;
    else if (/\b(hi|hello|who|what|where|how|tell|show|thanks|does|which|list)\b/.test(q)) indonesian = false;
    const say = (en, id) => indonesian ? id : en;
    const list = rows => '\n' + rows.map(row => '· ' + row).join('\n');
    if (/^(help|bantuan|\?)$/.test(q)) {
      return say('Try a question or type a command.', 'Tanyakan sesuatu atau ketik perintah.') +
        '\nwhoami · projects · repos · stack · contact · clear\n' +
        say('Use ↑ and ↓ for previous questions.', 'Gunakan ↑ dan ↓ untuk riwayat pertanyaan.');
    }
    if (/\b(thanks|thank you|terima kasih|makasih)\b/.test(q)) return say('Anytime! 🐾', 'Sama-sama! 🐾');
    if (/\b(email|contact|kontak|hubungi|linkedin|instagram|reach|mail|ig)\b/.test(q)) {
      return say('Reach Edwin here', 'Hubungi Edwin lewat') + list(contacts);
    }
    const repo = repos.find(r => q.includes(r.name.toLowerCase()));
    if (repo) return repo.label + '\n' + repo.href;
    if (/\b(luco|cerasus|iot|internet of things|agriculture|pertanian|assistant|asisten|hmif|upc)\b/.test(q)) {
      const topic = q.includes('pertanian') ? 'agriculture' : q.includes('asisten') ? 'assistant'
        : q.match(/luco|cerasus|hmif|upc|agriculture|assistant/)?.[0] || 'smart';
      return say('In progress', 'Sedang dikerjakan') + list(projects.filter(p => p.toLowerCase().includes(topic)));
    }
    if (/\b(repos?|repositories|repository|repositori|github|terbaru|latest)\b/.test(q) || q === 'ls -a') {
      const lang = stack.find(s => q.split(/[\s?,]+/).includes(s.toLowerCase()));
      let matches = lang ? repos.filter(r => r.label.includes(' — ' + lang + ' ·')) : repos;
      if (/latest|terbaru/.test(q)) matches = matches.slice(0, 1);
      if (!matches.length) return say('No matching public repositories.', 'Tidak ada repositori publik yang cocok.');
      return say('Public repositories', 'Repositori publik') + list(matches.map(r => r.label + '\n  ' + r.href));
    }
    if (/\b(projects?|proyek|projek|building|kerjakan|works?|ls)\b/.test(q)) {
      return say('Edwin is working on', 'Edwin sedang mengerjakan') + list(projects);
    }
    if (/\b(learning|belajar|mempelajari|cybersecurity|machine learning)\b/.test(q)) {
      return say('Edwin is learning Go for backend development and exploring machine learning and cybersecurity.',
        'Edwin belajar Go untuk backend dan mendalami machine learning serta keamanan siber.');
    }
    if (/\b(stack|skills?|languages?|bahasa|teknologi|coding|golang|go|python|php|java|javascript|html|css)\b|c\+\+/.test(q)) {
      return say('Edwin’s tech stack', 'Teknologi yang digunakan Edwin') + '\n' + stack.join(' · ');
    }
    if (/\b(neko|cat|kucing|kamu|you)\b/.test(q) && !q.includes('edwin')) {
      return say('I’m Neko, the rooftop cat. I know Edwin’s public profile.', 'Aku Neko, kucing di atap. Aku bisa menjawab tentang profil publik Edwin.');
    }
    if (/\b(whoami|about|profile|profil|edwin|siapa|who|hai|halo|hello|hi|informatika)\b/.test(q)) {
      return say('Edwin Hermili (@problem-setter) studies Informatics. He builds campus websites and works on IoT devices.',
        'Edwin Hermili (@problem-setter) adalah mahasiswa Informatika. Ia membuat situs kampus dan mengembangkan perangkat IoT.');
    }
    return say('I couldn’t find that in the offline profile. Try “What is Edwin building?” or type help.',
      'Aku belum menemukan jawabannya di profil offline. Coba “Apa proyek Edwin?” atau ketik help.');
  }

  function write(speaker, text) {
    const row = document.createElement('div');
    const prefix = document.createElement('strong');
    prefix.textContent = speaker + ' ';
    row.append(prefix);
    if (speaker === 'guest $') {
      row.className = 'guest';
      row.append(text);
    } else {
      for (const part of text.split(/(https?:\/\/[^\s]+|mailto:[^\s]+)/g)) {
        if (!trusted.has(part)) { row.append(part); continue; }
        const a = document.createElement('a');
        a.href = part;
        a.textContent = part.replace(/^mailto:/, '');
        row.append(a);
      }
    }
    log.append(row);
    transcript.scrollTop = transcript.scrollHeight;
    if (form.getBoundingClientRect().bottom > window.innerHeight) {
      form.scrollIntoView({ block: 'nearest' });
    }
    return row;
  }

  function busy(state) {
    input.readOnly = state;
    buttons.forEach(button => { button.disabled = state; });
    toggle.disabled = state;
    form.setAttribute('aria-busy', String(state));
  }

  function clear() {
    current?.abort();
    current = null;
    busy(false);
    log.replaceChildren();
    turns = [];
    history = [];
    cursor = 0;
    draft = input.value = '';
    indonesian = false;
    input.focus();
  }

  function remember(question, reply) {
    turns = [...turns, { role: 'user', content: question },
      { role: 'assistant', content: reply.slice(0, 1600) }].slice(-6);
  }

  async function ask(value) {
    const question = value.trim();
    if (!question || current) return;
    if (/^(clear|reset)$/i.test(question)) return clear();
    input.value = draft = '';
    history.push(question);
    cursor = history.length;
    write('guest $', question);
    input.focus({ preventScroll: true });
    if (!useAI || commands.includes(question.toLowerCase())) {
      const reply = offline(question);
      write('neko >', reply);
      if (useAI) remember(question, reply);
      return;
    }

    const request = current = new AbortController();
    const timeout = setTimeout(() => request.abort(), 21000);
    const pending = write('neko >', '…');
    busy(true);
    const messages = [...turns, { role: 'user', content: question }];
    try {
      const response = await fetch('/api/chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages }), signal: request.signal
      });
      if (!response.ok) throw new Error('Unavailable');
      const { reply } = await response.json();
      if (current !== request) return;
      if (typeof reply !== 'string' || !reply.trim()) throw new Error('Empty response');
      remember(question, reply);
      pending.remove();
      write('neko >', reply);
    } catch {
      if (current !== request) return;
      pending.remove();
      setMode(false);
      write('neko >', 'AI unavailable · Offline\n' + offline(question));
    } finally {
      clearTimeout(timeout);
      if (current === request) { current = null; busy(false); }
    }
  }

  form.addEventListener('submit', event => { event.preventDefault(); ask(input.value); });
  get('shortcuts').addEventListener('click', event => {
    if (event.target.matches('button')) ask(event.target.textContent);
  });
  input.addEventListener('keydown', event => {
    if (current || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    if (cursor === history.length) draft = input.value;
    cursor = Math.max(0, Math.min(history.length, cursor + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = history[cursor] ?? draft;
    input.setSelectionRange(input.value.length, input.value.length);
  });
  toggle.onclick = () => { setMode(!useAI); input.focus(); };
  get('clear').onclick = clear;
  if (location.protocol !== 'file:') {
    fetch('/api/chat', { signal: AbortSignal.timeout(3500) })
      .then(response => response.json())
      .then(status => {
        if (status.ai === true) {
          toggle.hidden = false;
          if (!history.length && !input.value) setMode(true);
        }
      }).catch(() => {});
  }
})();
