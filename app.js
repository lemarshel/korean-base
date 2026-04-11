const state = {
  data: [],
  filtered: [],
  search: '',
  levels: new Set(),
  pos: new Set(),
  showRoman: true,
  showEnglish: true,
};

const posOrder = ['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'numeral', 'determiner', 'interjection', 'other'];

const posLabels = {
  noun: 'Noun',
  verb: 'Verb',
  adjective: 'Adjective',
  adverb: 'Adverb',
  pronoun: 'Pronoun',
  numeral: 'Numeral',
  determiner: 'Determiner',
  interjection: 'Interjection',
  other: 'Other'
};

const levelTargets = [1,2,3,4,5,6,7];

const NEWS_CHANNELS = [
  {
    id: 'ytn',
    name: 'YTN',
    qualities: [
      { label: '720p (Source 1)', url: 'http://202.60.106.14:8080/214/playlist.m3u8' },
      { label: '720p (Source 2)', url: 'http://202.60.106.14:21585/214/playlist.m3u8' }
    ]
  },
  {
    id: 'tbs',
    name: 'TBS Seoul',
    qualities: [
      { label: '720p', url: 'https://cdntv.tbs.seoul.kr/tbs/tbs_tv_web.smil/playlist.m3u8' }
    ]
  },
  {
    id: 'kbs',
    name: 'KBS World',
    qualities: [
      { label: 'Auto', url: 'https://liveh12.vtvprime.vn/hls/KBS/03.m3u8' }
    ]
  },
  {
    id: 'arirang',
    name: 'Arirang TV',
    qualities: [
      { label: 'Auto', url: 'https://liveh12.vtvprime.vn/hls/ARIRANG/03.m3u8' }
    ]
  }
];

function createChip(label, onClick, active = true) {
  const btn = document.createElement('button');
  btn.className = 'chip' + (active ? ' active' : '');
  btn.textContent = label;
  btn.addEventListener('click', () => {
    btn.classList.toggle('active');
    onClick(btn.classList.contains('active'));
  });
  return btn;
}

function renderStats() {
  const stats = document.getElementById('stats');
  stats.innerHTML = '';
  const total = state.filtered.length;
  const totalCard = document.createElement('div');
  totalCard.className = 'stat-card';
  totalCard.innerHTML = `<strong>${total}</strong> entries shown`;
  stats.appendChild(totalCard);
}

function renderTable() {
  const table = document.getElementById('wordTable');
  table.innerHTML = '';

  state.filtered.forEach(item => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${item.rank}</td>
      <td class="word">${item.lemma}</td>
      <td class="col-roman">${state.showRoman ? item.romanization : ''}</td>
      <td class="col-english">${state.showEnglish ? (item.english || '') : ''}</td>
      <td>${posLabels[item.pos] || item.pos}</td>
      <td>${item.level}</td>
    `;
    table.appendChild(tr);
  });
}

function applyFilters() {
  const term = state.search.trim().toLowerCase();
  const levelSet = state.levels;
  const posSet = state.pos;

  state.filtered = state.data.filter(item => {
    const matchLevel = levelSet.size === 0 || levelSet.has(item.level);
    const matchPos = posSet.size === 0 || posSet.has(item.pos);
    if (!matchLevel || !matchPos) return false;
    if (!term) return true;
    return (
      item.lemma.toLowerCase().includes(term) ||
      (item.romanization && item.romanization.toLowerCase().includes(term)) ||
      (item.english && item.english.toLowerCase().includes(term))
    );
  });

  renderStats();
  renderTable();
}

function initFilters() {
  const levelContainer = document.getElementById('levelFilters');
  levelTargets.forEach(level => {
    const chip = createChip(`L${level}`, active => {
      if (active) state.levels.add(level); else state.levels.delete(level);
      applyFilters();
    }, false);
    levelContainer.appendChild(chip);
  });

  const posContainer = document.getElementById('posFilters');
  posOrder.forEach(pos => {
    const label = posLabels[pos] || pos;
    const chip = createChip(label, active => {
      if (active) state.pos.add(pos); else state.pos.delete(pos);
      applyFilters();
    }, false);
    posContainer.appendChild(chip);
  });

  document.getElementById('toggleRoman').addEventListener('click', (e) => {
    state.showRoman = !state.showRoman;
    e.target.classList.toggle('active', state.showRoman);
    applyFilters();
  });

  document.getElementById('toggleEnglish').addEventListener('click', (e) => {
    state.showEnglish = !state.showEnglish;
    e.target.classList.toggle('active', state.showEnglish);
    applyFilters();
  });
}

function initSearch() {
  const input = document.getElementById('search');
  input.addEventListener('input', () => {
    state.search = input.value;
    applyFilters();
  });
  document.getElementById('clearSearch').addEventListener('click', () => {
    input.value = '';
    state.search = '';
    applyFilters();
  });
}

function initNews() {
  const channelSel = document.getElementById('newsChannel');
  const qualitySel = document.getElementById('newsQuality');
  const watchBtn = document.getElementById('watchNews');
  const overlay = document.getElementById('newsOverlay');
  const closeBtn = document.getElementById('closeNews');
  const player = document.getElementById('newsPlayer');

  if (!channelSel || !qualitySel || !watchBtn || !overlay || !player) return;

  channelSel.innerHTML = NEWS_CHANNELS.map((ch, idx) => `<option value="${idx}">${ch.name}</option>`).join('');

  function populateQualities(idx) {
    const ch = NEWS_CHANNELS[idx];
    qualitySel.innerHTML = ch.qualities.map((q, i) => `<option value="${i}">${q.label}</option>`).join('');
  }

  function getSelectedUrl() {
    const ch = NEWS_CHANNELS[Number(channelSel.value)] || NEWS_CHANNELS[0];
    const q = ch.qualities[Number(qualitySel.value)] || ch.qualities[0];
    return q.url;
  }

  function playUrl(url) {
    if (!url) return;
    try { player.pause(); } catch (e) {}
    player.src = url;
    player.load();
    const p = player.play();
    if (p && p.catch) p.catch(() => {});
  }

  populateQualities(0);

  channelSel.addEventListener('change', () => {
    populateQualities(Number(channelSel.value));
    if (overlay.classList.contains('open')) {
      playUrl(getSelectedUrl());
    }
  });

  qualitySel.addEventListener('change', () => {
    if (overlay.classList.contains('open')) {
      playUrl(getSelectedUrl());
    }
  });

  watchBtn.addEventListener('click', () => {
    overlay.classList.add('open');
    playUrl(getSelectedUrl());
  });

  function close() {
    overlay.classList.remove('open');
    try { player.pause(); } catch (e) {}
  }

  if (closeBtn) closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
}

async function boot() {
  const res = await fetch('data/words.json');
  const data = await res.json();
  state.data = data;
  state.filtered = data;
  initFilters();
  initSearch();
  initNews();
  renderStats();
  renderTable();
}

boot();
