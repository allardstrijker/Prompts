if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cloudflare.com';
}
let allePrompts = [], gefilterdePrompts = [], actieveTag = 'Alles', huidigeIndex = 0, geextraheerdeBestandstekst = '', gesprekBerichten = [];

function renderMd(txt) {
  return window.marked ? marked.parse(txt) : txt.replace(/\n/g, '<br>');
}

window.addEventListener('DOMContentLoaded', async () => {
  updateApiStatus();
  try {
    const res = await fetch('prompts/index.json');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    allePrompts = await res.json();
    gefilterdePrompts = [...allePrompts].sort((a, b) => a.title.localeCompare(b.title));
    bouwTagFilters();
    renderOverzicht(gefilterdePrompts);
  } catch (e) {
    document.getElementById('prompts-grid').textContent = 'Kan prompts/index.json nog niet vinden.';
  }

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!document.getElementById('detail-view').classList.contains('hidden')) {
      if (e.key === 'ArrowLeft' && !e.altKey && !e.metaKey) navigeer(-1);
      if (e.key === 'ArrowRight' && !e.altKey && !e.metaKey) navigeer(1);
    }
  });
});

function updateApiStatus() {
  const key = localStorage.getItem('openai_api_key');
  const badge = document.getElementById('api-status');
  if (key && key.startsWith('sk-')) {
    badge.textContent = '✓ API-key actief';
    badge.style.background = '#d1fae5';
    badge.style.color = '#065f46';
  } else {
    badge.textContent = 'Geen API-key';
    badge.style.background = '#fef3c7';
    badge.style.color = '#92400e';
  }
}

function openApiModal() {
  document.getElementById('api-key-veld').value = localStorage.getItem('openai_api_key') || '';
  document.getElementById('api-modal').classList.remove('hidden');
}

function sluitApiModal() {
  document.getElementById('api-modal').classList.add('hidden');
}

function slaApiKeyOp() {
  const val = document.getElementById('api-key-veld').value.trim();
  if (val) localStorage.setItem('openai_api_key', val);
  else localStorage.removeItem('openai_api_key');
  updateApiStatus();
  sluitApiModal();
}

function bouwTagFilters() {
  const tagSet = new Set(['Alles']);
  allePrompts.forEach(p => (p.tags || []).forEach(t => tagSet.add(t)));
  const container = document.getElementById('tag-filters');
  container.innerHTML = '';
  [...tagSet].forEach(tag => {
    const btn = document.createElement('button');
    btn.className = 'tag-btn' + (tag === actieveTag ? ' active' : '');
    btn.textContent = tag;
    btn.onclick = () => kiesTag(tag);
    container.appendChild(btn);
  });
}

function kiesTag(tag) {
  actieveTag = tag;
  bouwTagFilters();
  filterPrompts();
}

function filterPrompts() {
  const zoek = document.getElementById('zoekbalk').value.toLowerCase();
  gefilterdePrompts = allePrompts
    .filter(p =>
      (actieveTag === 'Alles' || (p.tags && p.tags.includes(actieveTag))) &&
      (p.title.toLowerCase().includes(zoek) || (p.summary && p.summary.toLowerCase().includes(zoek)))
    )
    .sort((a, b) => a.title.localeCompare(b.title));
  renderOverzicht(gefilterdePrompts);
}

function bewerkOpGitHub(slug) {
  const delen = ['https://github.com', 'allardstrijker', 'Prompts', 'edit', 'main', 'prompts', slug + '.md'];
  window.open(delen.join('/'), '_blank', 'noopener');
}

function renderOverzicht(lijst) {
  const grid = document.getElementById('prompts-grid');
  grid.className = 'tag-columns';
  grid.innerHTML = '';
  if (!lijst.length) {
    grid.textContent = 'Geen prompts gevonden.';
    return;
  }

  const groepen = {};
  lijst.forEach(p => {
    const tags = (p.tags && p.tags.length) ? p.tags : ['Algemeen'];
    tags.forEach(tag => {
      if (actieveTag !== 'Alles' && tag !== actieveTag) return;
      if (!groepen[tag]) groepen[tag] = [];
      groepen[tag].push(p);
    });
  });

  Object.keys(groepen).sort((a, b) => a.localeCompare(b)).forEach(tag => {
    const items = groepen[tag].sort((a, b) => a.title.localeCompare(b.title));
    const groupDiv = document.createElement('div');
    groupDiv.className = 'tag-group';

    const titleH3 = document.createElement('h3');
    titleH3.className = 'tag-group-title';
    titleH3.innerHTML = `<span>${tag}</span><span class="tag-count">${items.length}</span>`;
    groupDiv.appendChild(titleH3);

    const listDiv = document.createElement('div');
    listDiv.className = 'compact-list';

    items.forEach(p => {
      const itemDiv = document.createElement('div');
      itemDiv.className = 'compact-item';

      const iconSpan = document.createElement('span');
      iconSpan.className = 'edit-icon-link';
      iconSpan.style.cursor = 'pointer';
      iconSpan.title = 'Bewerk bronbestand op GitHub';
      iconSpan.onclick = () => bewerkOpGitHub(p.slug);
      iconSpan.innerHTML = p.image ? `<img src="${p.image}" alt="Bewerk">` : '✏️';

      const titleText = document.createElement('span');
      titleText.className = 'compact-title';
      titleText.textContent = p.title;
      titleText.onclick = () => openPrompt(p.slug);

      itemDiv.appendChild(iconSpan);
      itemDiv.appendChild(titleText);
      listDiv.appendChild(itemDiv);
    });

    groupDiv.appendChild(listDiv);
    grid.appendChild(groupDiv);
  });
}

function renderZijbalk() {
  document.getElementById('sidebar-count').textContent = gefilterdePrompts.length;
  const list = document.getElementById('sidebar-list');
  list.innerHTML = '';
  gefilterdePrompts.forEach((p, idx) => {
    const div = document.createElement('div');
    div.className = 'sidebar-item' + (idx === huidigeIndex ? ' active' : '');
    div.textContent = p.title;
    div.onclick = () => openPrompt(p.slug);
    list.appendChild(div);
  });
  const activeEl = list.querySelector('.active');
  if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
}

function toggleZijbalk() {
  document.getElementById('sidebar').classList.toggle('hidden');
}

function navigeer(stap) {
  const nieuw = huidigeIndex + stap;
  if (nieuw >= 0 && nieuw < gefilterdePrompts.length) {
    openPrompt(gefilterdePrompts[nieuw].slug);
  }
}

function pasHoogteAan(el) {
  el.style.height = 'auto';
  el.style.height = (el.scrollHeight + 8) + 'px';
}

function bewerkInGithubDev(slug) {
  const url = 'https://github.dev' + slug + '.md';
  window.open(url, '_blank', 'noopener');
}
async function openPrompt(slug) {
  huidigeIndex = gefilterdePrompts.findIndex(p => p.slug === slug);
  if (huidigeIndex === -1) huidigeIndex = 0;
  const meta = gefilterdePrompts[huidigeIndex] || allePrompts.find(p => p.slug === slug);

  const res = await fetch('prompts/' + slug + '.md');
  if (!res.ok) {
    alert('Bestand prompts/' + slug + '.md is nog niet beschikbaar.');
    return;
  }
  const mdTekst = await res.text().then(t => t.replace(/\r\n/g, '\n'));
  
  let fm = '';
  let body = mdTekst;
  if (mdTekst.startsWith('---\n')) {
    const eindIndex = mdTekst.indexOf('\n---\n', 4);
    if (eindIndex !== -1) {
      fm = mdTekst.slice(4, eindIndex);
      body = mdTekst.slice(eindIndex + 5).trim();
    }
  }

  function leesYamlVeld(naam) {
    const regex = new RegExp('^' + naam + ':\\s*\\|\\s*\\n((?:  .*\\n?)*)', 'm');
    const m = fm.match(regex);
    if (m && m[1]) return m[1].replace(/^  /gm, '').trim();
    const enkel = fm.match(new RegExp('^' + naam + ':\\s*"?(.*?)"?$', 'm'));
    return (enkel && enkel[1] && enkel[1] !== '""') ? enkel[1].trim() : '';
  }

  let uitleg = leesYamlVeld('wat_doet_het') || meta.summary || 'Geen beschrijving.';
  let sjabloon = body;
  let bronnen = leesYamlVeld('bronnen');
  let voorbeeld = leesYamlVeld('voorbeeld');
  let openingen = leesYamlVeld('gespreksopeningen');

  if (body.includes('## Promptsjabloon')) {
    const secties = {};
    body.split(/^## /m).forEach(deel => {
      if (!deel.trim()) return;
      const regels = deel.split('\n');
      secties[regels[0].trim().toLowerCase()] = regels.slice(1).join('\n').trim();
    });
    if (secties['wat doet de prompt?']) uitleg = secties['wat doet de prompt?'];
    if (secties['promptsjabloon']) sjabloon = secties['promptsjabloon'];
    if (secties['bronnen']) bronnen = secties['bronnen'];
    if (secties['voorbeeld']) voorbeeld = secties['voorbeeld'];
    if (secties['gespreksopeningen']) openingen = secties['gespreksopeningen'];
  }

  document.getElementById('detail-titel').textContent = meta.title;
  const tagsContainer = document.getElementById('detail-tags');
  tagsContainer.innerHTML = '';
  (meta.tags || []).forEach(t => {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = t;
    tagsContainer.appendChild(badge);
  });

  document.getElementById('detail-icon-wrap').onclick = () => bewerkInGithubDev(slug);
  const imgEl = document.getElementById('detail-image');
  const fallbackEl = document.getElementById('detail-fallback-icon');
  if (meta.image) {
    imgEl.src = meta.image;
    imgEl.classList.remove('hidden');
    fallbackEl.classList.add('hidden');
  } else {
    imgEl.classList.add('hidden');
    fallbackEl.classList.remove('hidden');
  }

  document.getElementById('detail-uitleg').innerHTML = renderMd(uitleg);
  const editorEl = document.getElementById('prompt-editor');
  editorEl.value = sjabloon;

  toggleSectie('blok-bronnen', 'detail-bronnen', bronnen);
  toggleSectie('blok-voorbeeld', 'detail-voorbeeld', voorbeeld);

  const opBlok = document.getElementById('blok-openingen');
  const opContainer = document.getElementById('detail-openingen');
  opContainer.innerHTML = '';
  if (openingen) {
    const regels = openingen.split('\n').map(r => r.replace(/^[-*•–]\s*/, '').replace(/^[“"]|[”"]$/g, '').trim()).filter(Boolean);
    regels.forEach(r => {
      const btn = document.createElement('button');
      btn.className = 'tag-btn';
      btn.textContent = r;
      btn.onclick = () => { document.getElementById('extra-input').value = r; };
      opContainer.appendChild(btn);
    });
    opBlok.classList.remove('hidden');
  } else {
    opBlok.classList.add('hidden');
  }

  document.getElementById('btn-vorige').disabled = (huidigeIndex === 0);
  document.getElementById('btn-volgende').disabled = (huidigeIndex === gefilterdePrompts.length - 1);

  geextraheerdeBestandstekst = '';
  gesprekBerichten = [];
  document.getElementById('bestand-input').value = '';
  document.getElementById('bestand-status').textContent = '';
  document.getElementById('extra-input').value = '';
  document.getElementById('resultaat-kaart').classList.add('hidden');
  document.getElementById('chat-geschiedenis').innerHTML = '';

  document.getElementById('overzicht-view').classList.add('hidden');
  document.getElementById('detail-view').classList.remove('hidden');
  renderZijbalk();
  pasHoogteAan(editorEl);
  window.scrollTo(0, 0);
}

function toggleSectie(blokId, inhoudId, tekst) {
  const blok = document.getElementById(blokId);
  if (tekst) {
    document.getElementById(inhoudId).innerHTML = renderMd(tekst);
    blok.classList.remove('hidden');
  } else {
    blok.classList.add('hidden');
  }
}

function toonOverzicht() {
  document.getElementById('detail-view').classList.add('hidden');
  document.getElementById('overzicht-view').classList.remove('hidden');
}

async function verwerkBestanden(event) {
  const files = event.target.files;
  const statusEl = document.getElementById('bestand-status');
  if (!files.length) {
    geextraheerdeBestandstekst = '';
    statusEl.textContent = '';
    return;
  }
  statusEl.textContent = 'Bestanden uitlezen...';
  let teksten = [];
  for (const file of files) {
    const naam = file.name.toLowerCase();
    if (naam.endsWith('.pdf') && window.pdfjsLib) {
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      let t = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const c = await (await pdf.getPage(i)).getTextContent();
        t += c.items.map(x => x.str).join(' ') + '\n';
      }
      teksten.push('--- BESTAND: ' + file.name + ' ---\n' + t);
    } else if (naam.endsWith('.docx') && window.mammoth) {
      const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      teksten.push('--- BESTAND: ' + file.name + ' ---\n' + res.value);
    } else {
      teksten.push('--- BESTAND: ' + file.name + ' ---\n' + await file.text());
    }
  }
  geextraheerdeBestandstekst = teksten.join('\n\n');
  statusEl.textContent = '✓ ' + files.length + ' bestand(en) klaar om mee te sturen.';
}

function bouwVolledigePromptTekst() {
  let p = document.getElementById('prompt-editor').value.trim();
  const extra = document.getElementById('extra-input').value.trim();
  if (extra) p += '\n\n### Aanvullende input:\n' + extra;
  if (geextraheerdeBestandstekst) p += '\n\n### Bijgevoegde documenten:\n' + geextraheerdeBestandstekst;
  return p;
}

function kopieerPrompt() {
  navigator.clipboard.writeText(bouwVolledigePromptTekst());
  alert('Prompt gekopieerd!');
}

function kopieerResultaat() {
  const laatst = [...gesprekBerichten].reverse().find(m => m.role === 'assistant');
  if (laatst) {
    navigator.clipboard.writeText(laatst.content);
    alert('Antwoord gekopieerd!');
  }
}

async function voerPromptUit() {
  if (!localStorage.getItem('openai_api_key')) {
    openApiModal();
    return;
  }
  gesprekBerichten = [{ role: 'user', content: bouwVolledigePromptTekst() }];
  document.getElementById('resultaat-kaart').classList.remove('hidden');
  document.getElementById('chat-geschiedenis').innerHTML = '';
  await stuurNaarOpenAI();
}

async function stuurVervolgvraag() {
  const el = document.getElementById('vervolg-input');
  const tekst = el.value.trim();
  if (!tekst) return;
  gesprekBerichten.push({ role: 'user', content: tekst });
  
  const userDiv = document.createElement('div');
  userDiv.className = 'chat-user';
  userDiv.textContent = 'Jij: ' + tekst;
  document.getElementById('chat-geschiedenis').appendChild(userDiv);
  
  el.value = '';
  await stuurNaarOpenAI();
}

async function stuurNaarOpenAI() {
  const knop = document.getElementById('uitvoer-knop');
  knop.disabled = true;
  knop.textContent = '⏳ Bezig...';
  
  const laadP = document.createElement('p');
  laadP.textContent = 'AI denkt na...';
  laadP.style.fontStyle = 'italic';
  document.getElementById('chat-geschiedenis').appendChild(laadP);

  try {
    const res = await fetch('https://openai.com', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + localStorage.getItem('openai_api_key')
      },
      body: JSON.stringify({
        model: document.getElementById('model-keuze').value,
        messages: gesprekBerichten
      })
    });
    const data = await res.json();
    laadP.remove();
    if (data.error) throw new Error(data.error.message);
    const antw = data.choices[0].message.content;
    gesprekBerichten.push({ role: 'assistant', content: antw });

    const aiDiv = document.createElement('div');
    aiDiv.className = 'chat-ai';
    aiDiv.innerHTML = renderMd(antw);
    document.getElementById('chat-geschiedenis').appendChild(aiDiv);
  } catch (e) {
    laadP.remove();
    const errDiv = document.createElement('div');
    errDiv.className = 'chat-ai';
    errDiv.style.color = '#dc2626';
    errDiv.textContent = 'Fout: ' + e.message;
    document.getElementById('chat-geschiedenis').appendChild(errDiv);
  } finally {
    knop.disabled = false;
    knop.textContent = '▶ Uitvoeren met AI';
  }
}
