let sleutel='', voorbeeldTekst='', geladen=false, bezig=false, lezen=false, versie=0, bestandVersie=0;
const el=id=>document.getElementById(id);
function knoppen(){
  for(const id of ['kopie','kopie-plus','uitvoer-knop','uitvoer-plus']){
    el(id).disabled=!geladen || lezen || (id.endsWith('plus') && !voorbeeldTekst) || (bezig && id.startsWith('uitvoer'));
  }
}
function meld(bericht){el('melding').textContent=bericht}
let allePrompts = [], gefilterdePrompts = [], actieveTag = 'Alles', huidigeSlug = '', geextraheerdeBestandstekst = '', gesprekBerichten = [];

function renderMd(txt) {
  return window.marked && window.DOMPurify ? DOMPurify.sanitize(marked.parse(txt,{breaks:true})) : txt.replaceAll('&','&amp;').replaceAll('<','&lt;').replace(/\n/g, '<br>');
}

window.addEventListener('DOMContentLoaded', async () => {
  updateApiStatus();
  try {
    const res = window.lokaleSite ? Response.json(lokaleSite.index) : await fetch('prompts/index.json',{cache:'no-cache'});
    if (!res.ok) throw new Error('HTTP ' + res.status);
    allePrompts = await res.json();
    gefilterdePrompts = [...allePrompts].sort((a, b) => a.title.localeCompare(b.title));
    bouwTagFilters();
    renderMenu(gefilterdePrompts);
    if (gefilterdePrompts.length > 0) {
      openPrompt(gefilterdePrompts[0].slug);
    }
  } catch (e) {
    document.getElementById('prompts-menu').textContent = 'Kan prompts/index.json nog niet vinden.';
  }

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === 'ArrowLeft' && !e.altKey && !e.metaKey) navigeer(-1);
    if (e.key === 'ArrowRight' && !e.altKey && !e.metaKey) navigeer(1);
  });
});

function toggleZijbalk() {
  document.getElementById('workspace').classList.toggle('sidebar-collapsed');
}

function updateApiStatus() {
  const key = sleutel;
  const badge = document.getElementById('api-status');
  if (key) {
    badge.textContent = 'Gemini ingesteld';
    badge.style.background = '#d1fae5';
    badge.style.color = '#065f46';
  } else {
    badge.textContent = 'Geen Gemini sleutel';
    badge.style.background = '#fef3c7';
    badge.style.color = '#92400e';
  }
}

function openApiModal() {
  document.getElementById('api-key-veld').value = sleutel || '';
  document.getElementById('api-modal').classList.remove('hidden');
}

function sluitApiModal() {
  document.getElementById('api-modal').classList.add('hidden');
}

function slaApiKeyOp() {
  const val = document.getElementById('api-key-veld').value.trim();
  sleutel=val; document.getElementById('api-key-veld').value='';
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
  renderMenu(gefilterdePrompts);
  bijwerkenNavKnoppen();
}

function bewerkOpGitHub(slug) {
  const delen = ['https:/', 'github.com', 'allardstrijker', 'Prompts', 'edit', 'main', 'prompts', slug + '.md'];
  window.open(delen.join('/'), '_blank', 'noopener');
}

function bewerkInGithubDev(slug) {
  const delen = ['https:/', 'github.dev', 'allardstrijker', 'Prompts', 'blob', 'main', 'prompts', slug + '.md'];
  window.open(delen.join('/'), '_blank', 'noopener');
}


function renderMenu(lijst) {
  const menu = document.getElementById('prompts-menu');
  menu.innerHTML = '';
  if (!lijst.length) {
    menu.textContent = 'Geen prompts gevonden.';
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
      itemDiv.className = 'compact-item' + (p.slug === huidigeSlug ? ' active' : '');
      itemDiv.dataset.slug = p.slug;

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
    menu.appendChild(groupDiv);
  });
}

function bijwerkenNavKnoppen() {
  const idx = gefilterdePrompts.findIndex(p => p.slug === huidigeSlug);
  document.getElementById('btn-vorige').disabled = (idx <= 0);
  document.getElementById('btn-volgende').disabled = (idx === -1 || idx >= gefilterdePrompts.length - 1);
}

function navigeer(stap) {
  const idx = gefilterdePrompts.findIndex(p => p.slug === huidigeSlug);
  const nieuw = idx + stap;
  if (nieuw >= 0 && nieuw < gefilterdePrompts.length) {
    openPrompt(gefilterdePrompts[nieuw].slug);
  }
}

function pasHoogteAan(el) {
  el.style.height = 'auto';
  el.style.height = (el.scrollHeight + 8) + 'px';
}
async function openPrompt(slug) {
  const id=++versie;
  bestandVersie++;
  geladen=lezen=bezig=false;
  voorbeeldTekst='';
  knoppen();
  meld('Prompt laden…');
  huidigeSlug = slug;
  const meta = allePrompts.find(p => p.slug === slug);
  if (!meta) return;

  document.querySelectorAll('.compact-item').forEach(el => {
    el.classList.toggle('active', el.dataset.slug === slug);
  });
  bijwerkenNavKnoppen();

  let mdTekst;
  try {
    const res=window.lokaleSite ? new Response(lokaleSite.teksten[slug]) : await fetch('prompts/'+encodeURIComponent(slug)+'.md',{cache:'no-cache'});
    if(!res.ok) throw Error();
    mdTekst=(await res.text()).replace(/\r\n/g,'\n');
  } catch {
    if(id===versie) meld('Laden mislukt. Kies de prompt opnieuw.');
    return;
  }
  if(id!==versie) return;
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
  voorbeeldTekst=voorbeeld.trim();
  geladen=true;
  knoppen();
  meld('');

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

  geextraheerdeBestandstekst = '';
  gesprekBerichten = [];
  document.getElementById('bestand-input').value = '';
  document.getElementById('bestand-status').textContent = '';
  document.getElementById('extra-input').value = '';
  document.getElementById('resultaat-kaart').classList.add('hidden');
  document.getElementById('chat-geschiedenis').innerHTML = '';

  toonTekst(leesstand);
  window.scrollTo({ top: 0, behavior: 'smooth' });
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

async function verwerkBestanden(event) {
  const files = Array.from(event.target.files);
  const nr=++bestandVersie;
  geextraheerdeBestandstekst='';
  lezen=!!files.length;knoppen();
  const statusEl = document.getElementById('bestand-status');
  if (!files.length) {
    geextraheerdeBestandstekst = '';
    statusEl.textContent = '';
    return;
  }
  statusEl.textContent = 'Bestanden uitlezen...';
  try {
  let teksten = [];
  for (const file of files) {
    const naam = file.name.toLowerCase();
    if (naam.endsWith('.pdf')) {
      const pdfjsLib=await import('./vendor/pdf.min.mjs');
      pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('vendor/pdf.worker.min.mjs',location.href).href;
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      let t = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const c = await (await pdf.getPage(i)).getTextContent();
        t += c.items.map(x => x.str).join(' ') + '\n';
      }
      teksten.push('--- BESTAND: ' + file.name + ' ---\n' + t);
    } else if (naam.endsWith('.docx')) {
      const res = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
      teksten.push('--- BESTAND: ' + file.name + ' ---\n' + res.value);
    } else {
      teksten.push('--- BESTAND: ' + file.name + ' ---\n' + await file.text());
    }
  }
  if(nr!==bestandVersie)return;
  geextraheerdeBestandstekst = teksten.join('\n\n');
  statusEl.textContent = '✓ ' + files.length + ' bestand(en) klaar om mee te sturen.';
  } catch {
    if(nr===bestandVersie)statusEl.textContent='Bestand niet ingelezen. Gebruik voor PDF de website via HTTPS. Er zijn geen bijlagen toegevoegd.';
  } finally {if(nr===bestandVersie){lezen=false;knoppen()}}
}

function bouwVolledigePromptTekst(metVoorbeeld=false) {
  let p = document.getElementById('prompt-editor').value.trim();
  if(metVoorbeeld && voorbeeldTekst) p+='\n\n## Voorbeeldinvoer\n'+voorbeeldTekst;
  const extra = document.getElementById('extra-input').value.trim();
  if (extra) p += '\n\n### Aanvullende input:\n' + extra;
  if (geextraheerdeBestandstekst) p += '\n\n### Bijgevoegde documenten:\n' + geextraheerdeBestandstekst;
  return p;
}

async function kopieer(tekst,bericht){
  if(!tekst.trim()){meld('Er is geen tekst om te kopiëren.');return}
  try {
    await navigator.clipboard.writeText(tekst);
  } catch {
    const dialoog=el('handmatig'), veld=dialoog.querySelector('textarea');
    veld.value=tekst;
    dialoog.showModal();
    veld.focus();veld.select();veld.setSelectionRange(0,tekst.length);
    try {if(!document.execCommand('copy'))return} catch {return}
    dialoog.close();
  }
  meld(bericht);
}
function kopieerPrompt(metVoorbeeld=false){
  return kopieer(bouwVolledigePromptTekst(metVoorbeeld),metVoorbeeld?'Prompt met voorbeeld gekopieerd.':'Prompt gekopieerd.');
}
function kopieerResultaat(){
  const laatst=[...gesprekBerichten].reverse().find(m=>m.role==='assistant');
  if(laatst)return kopieer(laatst.content,'Antwoord gekopieerd.');
}
async function voerPromptUit(metVoorbeeld=false) {
  if(bezig || lezen || !geladen)return;
  if (!sleutel) {
    openApiModal();
    return;
  }
  gesprekBerichten = [{ role: 'user', content: bouwVolledigePromptTekst(metVoorbeeld) }];
  document.getElementById('resultaat-kaart').classList.remove('hidden');
  document.getElementById('chat-geschiedenis').innerHTML = '';
  await stuurNaarGemini();
}

async function stuurVervolgvraag() {
  if(bezig)return;
  if(!sleutel){openApiModal();return;}
  const el = document.getElementById('vervolg-input');
  const tekst = el.value.trim();
  if (!tekst) return;
  gesprekBerichten.push({ role: 'user', content: tekst });
  
  const userDiv = document.createElement('div');
  userDiv.className = 'chat-user';
  userDiv.textContent = 'Jij: ' + tekst;
  document.getElementById('chat-geschiedenis').appendChild(userDiv);
  
  el.value = '';
  await stuurNaarGemini();
}

async function stuurNaarGemini() {
  const id=versie; bezig=true; knoppen();
  
  const laadP = document.createElement('p');
  laadP.textContent = 'AI denkt na...';
  laadP.style.fontStyle = 'italic';
  document.getElementById('chat-geschiedenis').appendChild(laadP);

  try {
    const model = encodeURIComponent(el('model-keuze').value);
    const contents = gesprekBerichten.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: m.parts || [{text:m.content}]
    }));
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent', {
      method:'POST',
      headers:{'Content-Type':'application/json','x-goog-api-key':sleutel},
      body:JSON.stringify({contents})
    });
    const data=await res.json();
    if(id!==versie)return;
    laadP.remove();
    if (!res.ok || data.error) throw Error(data.error?.message || 'Gemini gaf foutcode '+res.status);
    const parts=data.candidates?.[0]?.content?.parts || [];
    const antw=parts.filter(p=>p.text && !p.thought).map(p=>p.text).join('\n').trim();
    if(!antw)throw Error('Gemini gaf geen tekst terug. Controleer de invoer en probeer opnieuw.');
    gesprekBerichten.push({ role: 'assistant', content: antw, parts });

    const aiDiv = document.createElement('div');
    aiDiv.className = 'chat-ai';
    aiDiv.innerHTML = renderMd(antw);
    document.getElementById('chat-geschiedenis').appendChild(aiDiv);
  } catch (e) {
    if(id!==versie)return;
    laadP.remove();
    const errDiv = document.createElement('div');
    errDiv.className = 'chat-ai';
    errDiv.style.color = '#dc2626';
    errDiv.textContent = 'Fout: ' + e.message;
    document.getElementById('chat-geschiedenis').appendChild(errDiv);
  } finally {
    if(id===versie){bezig=false;knoppen()}
  }
}

let leesstand=false;
function toonTekst(opgemaakt){
  leesstand=opgemaakt;
  const bron=el('prompt-editor'), tekst=el('weergave');
  el('bron').setAttribute('aria-pressed',String(!opgemaakt));
  el('lees').setAttribute('aria-pressed',String(opgemaakt));
  bron.classList.toggle('hidden',opgemaakt);
  tekst.classList.toggle('hidden',!opgemaakt);
  if(opgemaakt) tekst.innerHTML=renderMd(bron.value);
  else pasHoogteAan(bron);
}
