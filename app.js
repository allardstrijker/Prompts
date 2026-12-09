let alleMindmaps = [];
let gefilterdeLijst = [];
let actieveTag = 'Alles';
let huidigeIndex = 0;
let huidigeBody = '';
let huidigeModus = 'visueel';

window.addEventListener('DOMContentLoaded', async () => {
  try {
    const res = await fetch('mindmaps/index.json?v=' + Date.now());
    if (!res.ok) throw new Error('HTTP ' + res.status);
    alleMindmaps = await res.json();
    gefilterdeLijst = [...alleMindmaps];
    bouwTagFilters();
    renderOverzicht(alleMindmaps);
  } catch (e) {
    document.getElementById('mindmaps-grid').textContent = 'Kan mindmaps/index.json nog niet vinden.';
  }

  document.addEventListener('keydown', (e) => {
    if (!document.getElementById('detail-view').classList.contains('hidden')) {
      if (e.key === 'ArrowLeft' && !e.altKey && !e.metaKey) navigeer(-1);
      if (e.key === 'ArrowRight' && !e.altKey && !e.metaKey) navigeer(1);
    }
  });
});

function bouwTagFilters() {
  const tagSet = new Set(['Alles']);
  alleMindmaps.forEach(m => (m.tags || []).forEach(t => tagSet.add(t)));
  const container = document.getElementById('tag-filters');
  container.innerHTML = '';
  [...tagSet].forEach(tag => {
    const btn = document.createElement('button');
    btn.className = 'tag-btn' + (tag === actieveTag ? ' active' : '');
    btn.textContent = tag;
    btn.onclick = () => {
      actieveTag = tag;
      bouwTagFilters();
      filterMindmaps();
    };
    container.appendChild(btn);
  });
}

function filterMindmaps() {
  const zoek = document.getElementById('zoekbalk').value.toLowerCase();
  gefilterdeLijst = alleMindmaps.filter(m =>
    (actieveTag === 'Alles' || (m.tags && m.tags.includes(actieveTag))) &&
    (m.title.toLowerCase().includes(zoek) || (m.summary && m.summary.toLowerCase().includes(zoek)))
  );
  renderOverzicht(gefilterdeLijst);
}

function bewerkOpGitHub(slug) {
  const url = `https://github.com{slug}.md`;
  window.open(url, '_blank', 'noopener');
}

function renderOverzicht(lijst) {
  const grid = document.getElementById('mindmaps-grid');
  grid.className = 'tag-columns';
  grid.innerHTML = '';
  if (!lijst.length) {
    grid.textContent = 'Geen mindmaps gevonden.';
    return;
  }

  const groepen = {};
  lijst.forEach(m => {
    const tags = (m.tags && m.tags.length) ? m.tags : ['Algemeen'];
    tags.forEach(tag => {
      if (actieveTag !== 'Alles' && tag !== actieveTag) return;
      if (!groepen[tag]) groepen[tag] = [];
      groepen[tag].push(m);
    });
  });

  Object.keys(groepen).sort((a, b) => a.localeCompare(b)).forEach(tag => {
    const items = groepen[tag].sort((a, b) => a.title.localeCompare(b.title));
    const groupDiv = document.createElement('div');
    groupDiv.className = 'tag-group';

    groupDiv.innerHTML = `
      <h3 class="tag-group-title">
        <span>${tag}</span>
        <span class="tag-count">${items.length}</span>
      </h3>
    `;

    const listDiv = document.createElement('div');
    listDiv.className = 'compact-list';

    items.forEach(m => {
      const itemDiv = document.createElement('div');
      itemDiv.className = 'compact-item';

      const iconSpan = document.createElement('span');
      iconSpan.className = 'edit-icon-link';
      iconSpan.style.cursor = 'pointer';
      iconSpan.title = 'Bewerk op GitHub';
      iconSpan.onclick = () => bewerkOpGitHub(m.slug);
      if (m.image) {
        iconSpan.innerHTML = `<img src="${m.image}" alt="">`;
      } else {
        iconSpan.textContent = '🧠';
      }

      const titleText = document.createElement('span');
      titleText.className = 'compact-title';
      titleText.textContent = m.title;
      titleText.onclick = () => openMindmap(m.slug);

      itemDiv.appendChild(iconSpan);
      itemDiv.appendChild(titleText);
      listDiv.appendChild(itemDiv);
    });

    groupDiv.appendChild(listDiv);
    grid.appendChild(groupDiv);
  });
}

function renderZijbalk() {
  document.getElementById('sidebar-count').textContent = gefilterdeLijst.length;
  const list = document.getElementById('sidebar-list');
  list.innerHTML = '';
  gefilterdeLijst.forEach((m, idx) => {
    const div = document.createElement('div');
    div.className = 'sidebar-item' + (idx === huidigeIndex ? ' active' : '');
    div.textContent = m.title;
    div.onclick = () => openMindmap(m.slug);
    list.appendChild(div);
  });
  const activeEl = list.querySelector('.active');
  if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
}

function toggleZijbalk() {
  document.getElementById('sidebar').classList.toggle('hidden');
  if (huidigeModus === 'visueel') setTimeout(renderMarkmap, 50);
}

function navigeer(stap) {
  const nieuw = huidigeIndex + stap;
  if (nieuw >= 0 && nieuw < gefilterdeLijst.length) {
    openMindmap(gefilterdeLijst[nieuw].slug);
  }
}

async function openMindmap(slug) {
  huidigeIndex = gefilterdeLijst.findIndex(m => m.slug === slug);
  if (huidigeIndex === -1) huidigeIndex = 0;
  const meta = gefilterdeLijst[huidigeIndex];

  const res = await fetch(`mindmaps/${slug}.md?v=` + Date.now());
  if (!res.ok) {
    alert('Bestand mindmaps/' + slug + '.md niet gevonden.');
    return;
  }
  const mdTekst = (await res.text()).replace(/\r\n/g, '\n');
  huidigeBody = mdTekst.replace(/^---[\s\S]*?---\s*/, '').trim();

  document.getElementById('detail-titel').textContent = meta.title;
  document.getElementById('detail-uitleg').textContent = meta.summary || '';
  document.getElementById('raw-markdown').textContent = huidigeBody;

  const tagsEl = document.getElementById('detail-tags');
  tagsEl.innerHTML = (meta.tags || []).map(t => `<span class="badge">${t}</span>`).join('');

  const imgEl = document.getElementById('detail-image');
  const fbEl = document.getElementById('detail-fallback-icon');
  if (meta.image) {
    imgEl.src = meta.image;
    imgEl.classList.remove('hidden');
    fbEl.classList.add('hidden');
  } else {
    imgEl.classList.add('hidden');
    fbEl.classList.remove('hidden');
  }

  document.getElementById('detail-icon-wrap').onclick = () => bewerkOpGitHub(slug);
  document.getElementById('btn-bewerk').onclick = () => bewerkOpGitHub(slug);
  document.getElementById('btn-vorige').disabled = (huidigeIndex === 0);
  document.getElementById('btn-volgende').disabled = (huidigeIndex === gefilterdeLijst.length - 1);

  document.getElementById('overzicht-view').classList.add('hidden');
  document.getElementById('detail-view').classList.remove('hidden');

  renderZijbalk();
  wisselModus(huidigeModus);
  window.scrollTo(0, 0);
}

function toonOverzicht() {
  document.getElementById('detail-view').classList.add('hidden');
  document.getElementById('overzicht-view').classList.remove('hidden');
}

function wisselModus(modus) {
  huidigeModus = modus;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === modus));
  document.getElementById('panel-visueel').classList.toggle('hidden', modus !== 'visueel');
  document.getElementById('panel-mappen').classList.toggle('hidden', modus !== 'mappen');
  document.getElementById('panel-tekst').classList.toggle('hidden', modus !== 'tekst');

  if (modus === 'visueel') renderMarkmap();
  if (modus === 'mappen') renderMappen();
}

function renderMarkmap() {
  const svg = document.getElementById('svg-mindmap');
  svg.innerHTML = '';
  if (!window.markmap) return;
  const { Transformer, Markmap } = window.markmap;
  const transformer = new Transformer();
  const { root } = transformer.transform(huidigeBody);
  Markmap.create(svg, { autoFit: true, initialExpandLevel: 3 }, root);
}

function renderMappen() {
  const lines = huidigeBody.split('\n');
  const root = { title: 'Root', level: -1, notes: [], children: [] };
  const stack = [root];

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.startsWith('>')) {
      stack[stack.length - 1].notes.push(trimmed.replace(/^>\s*/, ''));
      continue;
    }
    let level = 0, text = trimmed;
    if (trimmed.startsWith('# ')) { level = 0; text = trimmed.slice(2); }
    else if (trimmed.startsWith('## ')) { level = 1; text = trimmed.slice(3); }
    else if (trimmed.startsWith('### ')) { level = 2; text = trimmed.slice(4); }
    else if (trimmed.match(/^-\s+/)) {
      const spaces = raw.search(/\S/);
      level = 3 + Math.floor(spaces / 2);
      text = trimmed.replace(/^-\s+/, '');
    } else continue;

    const node = { title: text, level, notes: [], children: [] };
    while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  }

  function buildHtml(node, isTop = false) {
    const notesHtml = node.notes.length ? `<div class="note-box">${node.notes.join('<br>')}</div>` : '';
    if (!node.children.length) return `<div class="leaf">${node.title}${notesHtml}</div>`;
    const inner = node.children.map(c => buildHtml(c)).join('');
    return `<details ${isTop ? 'open' : ''}><summary>${node.title}</summary>${notesHtml}${inner}</details>`;
  }

  document.getElementById('panel-mappen').innerHTML = root.children.map(c => buildHtml(c, true)).join('');
}

function kopieerTekst() {
  navigator.clipboard.writeText(huidigeBody);
  alert('Mindmap gekopieerd!');
}
