let sleutel='', voorbeeldTekst='', geladen=false, bezig=false, lezen=false, versie=0, bestandVersie=0;
const el=id=>document.getElementById(id);
function knoppen(){
  for(const id of ['kopie','kopie-plus','uitvoer-knop','uitvoer-plus']){
    el(id).disabled=!geladen || lezen || (id.endsWith('plus') && !voorbeeldTekst) || (bezig && id.startsWith('uitvoer'));
  }
  for (const id of ['deel', 'suggesties-bewerk']) el(id).disabled = !geladen;
  for (const knop of document.querySelectorAll('[data-gespreksactie]')) {
    knop.disabled = !geladen || lezen || bezig;
  }
}
function meld(bericht){el('melding').textContent=bericht}
let gesprekPromptTitel = '', gesprekVolgende = [];
let allePrompts = [], gefilterdePrompts = [], actieveTag = 'Alles', huidigeSlug = '', geextraheerdeBestandstekst = '', gesprekBerichten = [];

function renderMd(txt) {
  return DOMPurify.sanitize(marked.parse(txt, {gfm:true,breaks:true}), {
    USE_PROFILES:{html:true}, FORBID_TAGS:['style','form','input','button','iframe','textarea','img'],
    FORBID_ATTR:['style','id','name']
  });
}

window.addEventListener('DOMContentLoaded', async () => {
  updateApiStatus();
  try {
    const res = window.lokaleSite ? Response.json(lokaleSite.index) : await fetch('prompts/index.json',{cache:'no-cache'});
    if (!res.ok) throw new Error('HTTP ' + res.status);
    allePrompts = await res.json();
    for(const item of allePrompts) item.image='images/'+encodeURIComponent(item.tags[0])+'.png';
    ladenEigen();
    el('zoekbalk').value='';
    el('aantal').textContent=allePrompts.length+' prompts';
    gefilterdePrompts = [...allePrompts].sort((a, b) => a.title.localeCompare(b.title));
    bouwTagFilters();
    renderMenu(gefilterdePrompts);
    if (gefilterdePrompts.length > 0) {
      const linkAanwezig = new URL(location.href).searchParams.has('prompt');
      const doel = openDeellink();
      await openPrompt((doel || gefilterdePrompts[0]).slug, { geschiedenis: 'vervang' });
      if (!doel && linkAanwezig) {
        meld('Deze deellink verwijst naar een prompt die hier niet beschikbaar is.');
      }
    }
  } catch (e) {
    document.getElementById('prompts-menu').textContent = 'Kan prompts/index.json nog niet vinden.';
  }

  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement.tagName;
    if (document.querySelector('dialog[open]')) return;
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

function wisZoektekst(){
  el('zoekbalk').value='';
  filterPrompts();
  el('zoekbalk').focus();
}
function kiesTag(tag) {
  el('zoekbalk').value='';
  actieveTag = tag;
  bouwTagFilters();
  filterPrompts();
}

function filterPrompts() {
  const zoek = el('zoekbalk').value.trim().toLowerCase();
  gefilterdePrompts = allePrompts
    .filter(p =>
      (actieveTag === 'Alles' || (p.tags && p.tags.includes(actieveTag))) &&
      (p.title.toLowerCase().includes(zoek) || (p.summary && p.summary.toLowerCase().includes(zoek)))
    )
    .sort((a, b) => a.title.localeCompare(b.title));
  el('aantal').textContent=gefilterdePrompts.length===1?'1 prompt':gefilterdePrompts.length+' prompts';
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
    menu.textContent = 'Geen prompts gevonden. Wis de zoektekst of kies een categorie.';
    const reset=document.createElement('button');
    reset.className='btn-sec';
    reset.textContent='Toon alle prompts';
    reset.onclick=()=>kiesTag('Alles');
    menu.appendChild(reset);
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
      if(p.eigen)iconSpan.title='Eigen prompt bewerken';
      iconSpan.onclick = () => p.eigen?startSjabloon(p):bewerkOpGitHub(p.slug);
      iconSpan.innerHTML = p.image ? `<img src="${p.image}" alt="Bewerk">` : '✏️';

      const titleText = document.createElement('span');
      titleText.className = 'compact-title';
      titleText.textContent = p.title+(p.eigen?' (eigen)':'');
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
  const idx=gefilterdePrompts.findIndex(p=>p.slug===huidigeSlug);
  const n=gefilterdePrompts.length;
  el('btn-vorige').disabled=!n || idx===0;
  el('btn-volgende').disabled=!n || idx===n-1;
  el('btn-vorige').title=idx<0 && n?'Laatste zoekresultaat':'Vorige prompt';
  el('btn-volgende').title=idx<0 && n?'Eerste zoekresultaat':'Volgende prompt';
}
function navigeer(stap) {
  const idx=gefilterdePrompts.findIndex(p=>p.slug===huidigeSlug);
  const nieuw=idx<0 ? (stap>0?0:gefilterdePrompts.length-1) : idx+stap;
  const doel=gefilterdePrompts[nieuw];
  if(doel) openPrompt(doel.slug);
}

function pasHoogteAan(el) {
  el.style.height = 'auto';
  el.style.height = (el.scrollHeight + 8) + 'px';
}
function splitsPrompt(mdTekst) {
  let fm = '';
  let body = mdTekst;
  if (mdTekst.startsWith('---\n')) {
    const eindIndex = mdTekst.indexOf('\n---\n', 4);
    if (eindIndex !== -1) {
      fm = mdTekst.slice(4, eindIndex);
      body = mdTekst.slice(eindIndex + 5);
    }
  }

  return { fm, body };
}

async function haalPromptBestandOp(meta) {
  if (meta.eigen) return meta.md;
  if (window.lokaleSite) {
    const tekst = lokaleSite.teksten[meta.slug];
    if (typeof tekst === 'string') return tekst;
    throw new Error('Bestand ontbreekt.');
  }
  const reactie = await fetch('prompts/' + encodeURIComponent(meta.slug) + '.md', { cache: 'no-cache' });
  if (!reactie.ok) throw new Error('Bestand ontbreekt.');
  return (await reactie.text()).replace(/\r\n/g, '\n');
}

function leesPromptSjabloon(mdTekst, meta) {
  const { fm, body } = splitsPrompt(mdTekst);
  function leesYamlVeld(naam) {
    const regex = new RegExp('^' + naam + ':\\s*\\|\\s*\\n((?:  .*\\n?)*)', 'm');
    const m = fm.match(regex);
    if (m && m[1]) return m[1].replace(/^  /gm, '').trim();
    const enkel = fm.match(new RegExp('^' + naam + ':\\s*"?(.*?)"?$', 'm'));
    return (enkel && enkel[1] && enkel[1] !== '""') ? enkel[1].trim() : '';
  }

  let uitleg = leesYamlVeld('wat_doet_het') || meta.summary || 'Geen beschrijving.';
  let sjabloon = body.trim();
  let bronnen = leesYamlVeld('bronnen');
  let voorbeeld = leesYamlVeld('voorbeeld');
  let openingen = leesYamlVeld('gespreksopeningen');

  if (!meta.eigen && body.includes('## Promptsjabloon')) {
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

  return { fm, uitleg, sjabloon, bronnen, voorbeeld, openingen, ref: leesYamlVeld('referentie') };
}

async function openPrompt(slug, { geschiedenis = 'nieuw', invoer = '', focusInvoer = false } = {}) {
  const meta = allePrompts.find(p => p.slug === slug);
  if (!meta) return;
  const id=++versie;
  bestandVersie++;
  geladen=lezen=bezig=false;
  voorbeeldTekst='';
  knoppen();
  meld('Prompt laden…');
  huidigeSlug = slug;
  document.querySelectorAll('.compact-item').forEach(el => {
    el.classList.toggle('active', el.dataset.slug === slug);
  });
  bijwerkenNavKnoppen();

  let mdTekst;
  try {
    mdTekst = await haalPromptBestandOp(meta);
  } catch {
    if(id===versie) meld('Laden mislukt. Kies de prompt opnieuw.');
    return;
  }
  if(id!==versie) return;
  const { fm, sjabloon, uitleg, bronnen, voorbeeld, openingen, ref } = leesPromptSjabloon(mdTekst, meta);
  document.getElementById('detail-titel').textContent = meta.title;
  const tagsContainer = document.getElementById('detail-tags');
  tagsContainer.innerHTML = '';
  (meta.tags || []).forEach(t => {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = t;
    tagsContainer.appendChild(badge);
  });

  el('detail-icon-wrap').title=meta.eigen?'Eigen prompt bewerken':'Bewerk op GitHub';
  el('detail-icon-wrap').onclick = () => meta.eigen?startSjabloon(meta):bewerkInGithubDev(slug);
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
  const xs=leesLijst(fm,voorbeeld);
  bronVoorbeelden={meta,mdTekst,xs};
  let lokaal=null;
  try{if(!meta.eigen)lokaal=JSON.parse(localStorage.getItem('vb1.'+slug))}catch{}
  toonLijst(lokaal??xs);
  toonSuggesties(leesVoorkeuren(fm, slug));
  const adres = promptLink(slug);
  if (geschiedenis === 'vervang') history.replaceState(null, '', adres);
  if (geschiedenis === 'nieuw' && location.href !== adres.href) history.pushState(null, '', adres);
  el('ref').hidden=!ref;el('materiaal').innerHTML=renderMd(ref||'');el('ref').open=false;
  geladen=true;
  knoppen();
  meld('');

  toggleSectie('blok-bronnen', 'detail-bronnen', bronnen);
  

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
  el('extra-input').value = invoer;
  document.getElementById('resultaat-kaart').classList.add('hidden');
  document.getElementById('chat-geschiedenis').innerHTML = '';

  toonTekst(leesstand);
  if (focusInvoer) {
    el('extra-input').focus();
    meld('Het antwoord staat bij jouw aanvullende invoer.');
  } else window.scrollTo({ top: 0, behavior: 'smooth' });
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
    if(leesstand && window.ClipboardItem && navigator.clipboard?.write){
      const html=renderMd(tekst);
      try {
        await navigator.clipboard.write([new ClipboardItem({
          'text/plain':new Blob([tekst],{type:'text/plain'}),
          'text/html':new Blob([html],{type:'text/html'})
        })]);
      } catch {await navigator.clipboard.writeText(tekst);}
    } else await navigator.clipboard.writeText(tekst);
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
  gesprekPromptTitel = el('detail-titel').textContent;
  gesprekVolgende = suggestieLijst(suggesties.erna);
  gesprekBerichten = [{ role: 'user', content: bouwVolledigePromptTekst(metVoorbeeld) }];
  document.getElementById('resultaat-kaart').classList.remove('hidden');
  document.getElementById('chat-geschiedenis').innerHTML = '';
  await stuurNaarGemini();
}

async function stuurVervolgvraag() {
  if(bezig || lezen || !geladen || !gesprekBerichten.length)return;
  if(!sleutel){openApiModal();return;}
  const el = document.getElementById('vervolg-input');
  const tekst = el.value.trim();
  if (!tekst) return;
  el.value = '';
  await voegGespreksvraagToe(tekst, 'Jij · ' + tekst);
}

async function voegGespreksvraagToe(tekst, label, promptTitel = gesprekPromptTitel, volgende = gesprekVolgende) {
  const bericht = { role: 'user', content: tekst };
  gesprekBerichten.push(bericht);
  const userDiv = document.createElement('div');
  userDiv.className = 'chat-user';
  userDiv.textContent = label;
  el('chat-geschiedenis').append(userDiv);
  const id = versie;
  const gelukt = await stuurNaarGemini(promptTitel, volgende);
  if (id !== versie) return;
  if (gelukt) {
    gesprekPromptTitel = promptTitel;
    gesprekVolgende = volgende;
  } else {
    gesprekBerichten.pop();
    userDiv.remove();
  }
}

async function stuurNaarGemini(promptTitel = gesprekPromptTitel, volgende = gesprekVolgende) {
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
    antwoordKnop(aiDiv, antw, promptTitel, volgende);
    document.getElementById('chat-geschiedenis').appendChild(aiDiv);
    return true;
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

let leesstand=true;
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

;
/**
 * marked v15.0.12 - a markdown parser
 * Copyright (c) 2011-2025, Christopher Jeffrey. (MIT Licensed)
 * https://github.com/markedjs/marked
 */

/**
 * DO NOT EDIT THIS FILE
 * The code in this file is generated from files in ./src/
 */
(function(g,f){if(typeof exports=="object"&&typeof module<"u"){module.exports=f()}else if("function"==typeof define && define.amd){define("marked",f)}else {g["marked"]=f()}}(typeof globalThis < "u" ? globalThis : typeof self < "u" ? self : this,function(){var exports={};var __exports=exports;var module={exports};
"use strict";var H=Object.defineProperty;var be=Object.getOwnPropertyDescriptor;var Te=Object.getOwnPropertyNames;var we=Object.prototype.hasOwnProperty;var ye=(l,e)=>{for(var t in e)H(l,t,{get:e[t],enumerable:!0})},Re=(l,e,t,n)=>{if(e&&typeof e=="object"||typeof e=="function")for(let s of Te(e))!we.call(l,s)&&s!==t&&H(l,s,{get:()=>e[s],enumerable:!(n=be(e,s))||n.enumerable});return l};var Se=l=>Re(H({},"__esModule",{value:!0}),l);var kt={};ye(kt,{Hooks:()=>L,Lexer:()=>x,Marked:()=>E,Parser:()=>b,Renderer:()=>$,TextRenderer:()=>_,Tokenizer:()=>S,defaults:()=>w,getDefaults:()=>z,lexer:()=>ht,marked:()=>k,options:()=>it,parse:()=>pt,parseInline:()=>ct,parser:()=>ut,setOptions:()=>ot,use:()=>lt,walkTokens:()=>at});module.exports=Se(kt);function z(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var w=z();function N(l){w=l}var I={exec:()=>null};function h(l,e=""){let t=typeof l=="string"?l:l.source,n={replace:(s,i)=>{let r=typeof i=="string"?i:i.source;return r=r.replace(m.caret,"$1"),t=t.replace(s,r),n},getRegex:()=>new RegExp(t,e)};return n}var m={codeRemoveIndent:/^(?: {1,4}| {0,3}\t)/gm,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^(\s+)(?:```)/,beginningSpace:/^\s+/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,multipleSpaceGlobal:/\s+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+) *)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,listReplaceTabs:/^\t+/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\] /,listReplaceTask:/^\[[ xX]\] +/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableDelimiter:/[:|]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,unescapeTest:/&(#(?:\d+)|(?:#x[0-9A-Fa-f]+)|(?:\w+));?/ig,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:l=>new RegExp(`^( {0,3}${l})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:l=>new RegExp(`^ {0,${Math.min(3,l-1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`),hrRegex:l=>new RegExp(`^ {0,${Math.min(3,l-1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`),fencesBeginRegex:l=>new RegExp(`^ {0,${Math.min(3,l-1)}}(?:\`\`\`|~~~)`),headingBeginRegex:l=>new RegExp(`^ {0,${Math.min(3,l-1)}}#`),htmlBeginRegex:l=>new RegExp(`^ {0,${Math.min(3,l-1)}}<(?:[a-z].*>|!--)`,"i")},$e=/^(?:[ \t]*(?:\n|$))+/,_e=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,Le=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/,O=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,ze=/^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/,F=/(?:[*+-]|\d{1,9}[.)])/,ie=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/,oe=h(ie).replace(/bull/g,F).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/\|table/g,"").getRegex(),Me=h(ie).replace(/bull/g,F).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,/ {0,3}#{1,6}/).replace(/html/g,/ {0,3}<[^\n>]+>\n/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex(),Q=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/,Pe=/^[^\n]+/,U=/(?!\s*\])(?:\\.|[^\[\]\\])+/,Ae=h(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",U).replace("title",/(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex(),Ee=h(/^( {0,3}bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g,F).getRegex(),v="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",K=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,Ce=h("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",K).replace("tag",v).replace("attribute",/ +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex(),le=h(Q).replace("hr",O).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",v).getRegex(),Ie=h(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph",le).getRegex(),X={blockquote:Ie,code:_e,def:Ae,fences:Le,heading:ze,hr:O,html:Ce,lheading:oe,list:Ee,newline:$e,paragraph:le,table:I,text:Pe},re=h("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",O).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",v).getRegex(),Oe={...X,lheading:Me,table:re,paragraph:h(Q).replace("hr",O).replace("heading"," {0,3}#{1,6}(?:\\s|$)").replace("|lheading","").replace("table",re).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list"," {0,3}(?:[*+-]|1[.)]) ").replace("html","</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag",v).getRegex()},Be={...X,html:h(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment",K).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:I,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:h(Q).replace("hr",O).replace("heading",` *#{1,6} *[^
]`).replace("lheading",oe).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").getRegex()},qe=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,ve=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,ae=/^( {2,}|\\)\n(?!\s*$)/,De=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,D=/[\p{P}\p{S}]/u,W=/[\s\p{P}\p{S}]/u,ce=/[^\s\p{P}\p{S}]/u,Ze=h(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,W).getRegex(),pe=/(?!~)[\p{P}\p{S}]/u,Ge=/(?!~)[\s\p{P}\p{S}]/u,He=/(?:[^\s\p{P}\p{S}]|~)/u,Ne=/\[[^[\]]*?\]\((?:\\.|[^\\\(\)]|\((?:\\.|[^\\\(\)])*\))*\)|`[^`]*?`|<[^<>]*?>/g,ue=/^(?:\*+(?:((?!\*)punct)|[^\s*]))|^_+(?:((?!_)punct)|([^\s_]))/,je=h(ue,"u").replace(/punct/g,D).getRegex(),Fe=h(ue,"u").replace(/punct/g,pe).getRegex(),he="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",Qe=h(he,"gu").replace(/notPunctSpace/g,ce).replace(/punctSpace/g,W).replace(/punct/g,D).getRegex(),Ue=h(he,"gu").replace(/notPunctSpace/g,He).replace(/punctSpace/g,Ge).replace(/punct/g,pe).getRegex(),Ke=h("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,ce).replace(/punctSpace/g,W).replace(/punct/g,D).getRegex(),Xe=h(/\\(punct)/,"gu").replace(/punct/g,D).getRegex(),We=h(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),Je=h(K).replace("(?:-->|$)","-->").getRegex(),Ve=h("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",Je).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),q=/(?:\[(?:\\.|[^\[\]\\])*\]|\\.|`[^`]*`|[^\[\]\\`])*?/,Ye=h(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]*(?:\n[ \t]*)?)(title))?\s*\)/).replace("label",q).replace("href",/<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title",/"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex(),ke=h(/^!?\[(label)\]\[(ref)\]/).replace("label",q).replace("ref",U).getRegex(),ge=h(/^!?\[(ref)\](?:\[\])?/).replace("ref",U).getRegex(),et=h("reflink|nolink(?!\\()","g").replace("reflink",ke).replace("nolink",ge).getRegex(),J={_backpedal:I,anyPunctuation:Xe,autolink:We,blockSkip:Ne,br:ae,code:ve,del:I,emStrongLDelim:je,emStrongRDelimAst:Qe,emStrongRDelimUnd:Ke,escape:qe,link:Ye,nolink:ge,punctuation:Ze,reflink:ke,reflinkSearch:et,tag:Ve,text:De,url:I},tt={...J,link:h(/^!?\[(label)\]\((.*?)\)/).replace("label",q).getRegex(),reflink:h(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",q).getRegex()},j={...J,emStrongRDelimAst:Ue,emStrongLDelim:Fe,url:h(/^((?:ftp|https?):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/,"i").replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\.|[^\\])*?(?:\\.|[^\s~\\]))\1(?=[^~]|$)/,text:/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|https?:\/\/|ftp:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/},nt={...j,br:h(ae).replace("{2,}","*").getRegex(),text:h(j.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},B={normal:X,gfm:Oe,pedantic:Be},P={normal:J,gfm:j,breaks:nt,pedantic:tt};var st={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},fe=l=>st[l];function R(l,e){if(e){if(m.escapeTest.test(l))return l.replace(m.escapeReplace,fe)}else if(m.escapeTestNoEncode.test(l))return l.replace(m.escapeReplaceNoEncode,fe);return l}function V(l){try{l=encodeURI(l).replace(m.percentDecode,"%")}catch{return null}return l}function Y(l,e){let t=l.replace(m.findPipe,(i,r,o)=>{let a=!1,c=r;for(;--c>=0&&o[c]==="\\";)a=!a;return a?"|":" |"}),n=t.split(m.splitPipe),s=0;if(n[0].trim()||n.shift(),n.length>0&&!n.at(-1)?.trim()&&n.pop(),e)if(n.length>e)n.splice(e);else for(;n.length<e;)n.push("");for(;s<n.length;s++)n[s]=n[s].trim().replace(m.slashPipe,"|");return n}function A(l,e,t){let n=l.length;if(n===0)return"";let s=0;for(;s<n;){let i=l.charAt(n-s-1);if(i===e&&!t)s++;else if(i!==e&&t)s++;else break}return l.slice(0,n-s)}function de(l,e){if(l.indexOf(e[1])===-1)return-1;let t=0;for(let n=0;n<l.length;n++)if(l[n]==="\\")n++;else if(l[n]===e[0])t++;else if(l[n]===e[1]&&(t--,t<0))return n;return t>0?-2:-1}function me(l,e,t,n,s){let i=e.href,r=e.title||null,o=l[1].replace(s.other.outputLinkReplace,"$1");n.state.inLink=!0;let a={type:l[0].charAt(0)==="!"?"image":"link",raw:t,href:i,title:r,text:o,tokens:n.inlineTokens(o)};return n.state.inLink=!1,a}function rt(l,e,t){let n=l.match(t.other.indentCodeCompensation);if(n===null)return e;let s=n[1];return e.split(`
`).map(i=>{let r=i.match(t.other.beginningSpace);if(r===null)return i;let[o]=r;return o.length>=s.length?i.slice(s.length):i}).join(`
`)}var S=class{options;rules;lexer;constructor(e){this.options=e||w}space(e){let t=this.rules.block.newline.exec(e);if(t&&t[0].length>0)return{type:"space",raw:t[0]}}code(e){let t=this.rules.block.code.exec(e);if(t){let n=t[0].replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:t[0],codeBlockStyle:"indented",text:this.options.pedantic?n:A(n,`
`)}}}fences(e){let t=this.rules.block.fences.exec(e);if(t){let n=t[0],s=rt(n,t[3]||"",this.rules);return{type:"code",raw:n,lang:t[2]?t[2].trim().replace(this.rules.inline.anyPunctuation,"$1"):t[2],text:s}}}heading(e){let t=this.rules.block.heading.exec(e);if(t){let n=t[2].trim();if(this.rules.other.endingHash.test(n)){let s=A(n,"#");(this.options.pedantic||!s||this.rules.other.endingSpaceChar.test(s))&&(n=s.trim())}return{type:"heading",raw:t[0],depth:t[1].length,text:n,tokens:this.lexer.inline(n)}}}hr(e){let t=this.rules.block.hr.exec(e);if(t)return{type:"hr",raw:A(t[0],`
`)}}blockquote(e){let t=this.rules.block.blockquote.exec(e);if(t){let n=A(t[0],`
`).split(`
`),s="",i="",r=[];for(;n.length>0;){let o=!1,a=[],c;for(c=0;c<n.length;c++)if(this.rules.other.blockquoteStart.test(n[c]))a.push(n[c]),o=!0;else if(!o)a.push(n[c]);else break;n=n.slice(c);let p=a.join(`
`),u=p.replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,"");s=s?`${s}
${p}`:p,i=i?`${i}
${u}`:u;let d=this.lexer.state.top;if(this.lexer.state.top=!0,this.lexer.blockTokens(u,r,!0),this.lexer.state.top=d,n.length===0)break;let g=r.at(-1);if(g?.type==="code")break;if(g?.type==="blockquote"){let T=g,f=T.raw+`
`+n.join(`
`),y=this.blockquote(f);r[r.length-1]=y,s=s.substring(0,s.length-T.raw.length)+y.raw,i=i.substring(0,i.length-T.text.length)+y.text;break}else if(g?.type==="list"){let T=g,f=T.raw+`
`+n.join(`
`),y=this.list(f);r[r.length-1]=y,s=s.substring(0,s.length-g.raw.length)+y.raw,i=i.substring(0,i.length-T.raw.length)+y.raw,n=f.substring(r.at(-1).raw.length).split(`
`);continue}}return{type:"blockquote",raw:s,tokens:r,text:i}}}list(e){let t=this.rules.block.list.exec(e);if(t){let n=t[1].trim(),s=n.length>1,i={type:"list",raw:"",ordered:s,start:s?+n.slice(0,-1):"",loose:!1,items:[]};n=s?`\\d{1,9}\\${n.slice(-1)}`:`\\${n}`,this.options.pedantic&&(n=s?n:"[*+-]");let r=this.rules.other.listItemRegex(n),o=!1;for(;e;){let c=!1,p="",u="";if(!(t=r.exec(e))||this.rules.block.hr.test(e))break;p=t[0],e=e.substring(p.length);let d=t[2].split(`
`,1)[0].replace(this.rules.other.listReplaceTabs,Z=>" ".repeat(3*Z.length)),g=e.split(`
`,1)[0],T=!d.trim(),f=0;if(this.options.pedantic?(f=2,u=d.trimStart()):T?f=t[1].length+1:(f=t[2].search(this.rules.other.nonSpaceChar),f=f>4?1:f,u=d.slice(f),f+=t[1].length),T&&this.rules.other.blankLine.test(g)&&(p+=g+`
`,e=e.substring(g.length+1),c=!0),!c){let Z=this.rules.other.nextBulletRegex(f),te=this.rules.other.hrRegex(f),ne=this.rules.other.fencesBeginRegex(f),se=this.rules.other.headingBeginRegex(f),xe=this.rules.other.htmlBeginRegex(f);for(;e;){let G=e.split(`
`,1)[0],C;if(g=G,this.options.pedantic?(g=g.replace(this.rules.other.listReplaceNesting,"  "),C=g):C=g.replace(this.rules.other.tabCharGlobal,"    "),ne.test(g)||se.test(g)||xe.test(g)||Z.test(g)||te.test(g))break;if(C.search(this.rules.other.nonSpaceChar)>=f||!g.trim())u+=`
`+C.slice(f);else{if(T||d.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4||ne.test(d)||se.test(d)||te.test(d))break;u+=`
`+g}!T&&!g.trim()&&(T=!0),p+=G+`
`,e=e.substring(G.length+1),d=C.slice(f)}}i.loose||(o?i.loose=!0:this.rules.other.doubleBlankLine.test(p)&&(o=!0));let y=null,ee;this.options.gfm&&(y=this.rules.other.listIsTask.exec(u),y&&(ee=y[0]!=="[ ] ",u=u.replace(this.rules.other.listReplaceTask,""))),i.items.push({type:"list_item",raw:p,task:!!y,checked:ee,loose:!1,text:u,tokens:[]}),i.raw+=p}let a=i.items.at(-1);if(a)a.raw=a.raw.trimEnd(),a.text=a.text.trimEnd();else return;i.raw=i.raw.trimEnd();for(let c=0;c<i.items.length;c++)if(this.lexer.state.top=!1,i.items[c].tokens=this.lexer.blockTokens(i.items[c].text,[]),!i.loose){let p=i.items[c].tokens.filter(d=>d.type==="space"),u=p.length>0&&p.some(d=>this.rules.other.anyLine.test(d.raw));i.loose=u}if(i.loose)for(let c=0;c<i.items.length;c++)i.items[c].loose=!0;return i}}html(e){let t=this.rules.block.html.exec(e);if(t)return{type:"html",block:!0,raw:t[0],pre:t[1]==="pre"||t[1]==="script"||t[1]==="style",text:t[0]}}def(e){let t=this.rules.block.def.exec(e);if(t){let n=t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal," "),s=t[2]?t[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",i=t[3]?t[3].substring(1,t[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):t[3];return{type:"def",tag:n,raw:t[0],href:s,title:i}}}table(e){let t=this.rules.block.table.exec(e);if(!t||!this.rules.other.tableDelimiter.test(t[2]))return;let n=Y(t[1]),s=t[2].replace(this.rules.other.tableAlignChars,"").split("|"),i=t[3]?.trim()?t[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],r={type:"table",raw:t[0],header:[],align:[],rows:[]};if(n.length===s.length){for(let o of s)this.rules.other.tableAlignRight.test(o)?r.align.push("right"):this.rules.other.tableAlignCenter.test(o)?r.align.push("center"):this.rules.other.tableAlignLeft.test(o)?r.align.push("left"):r.align.push(null);for(let o=0;o<n.length;o++)r.header.push({text:n[o],tokens:this.lexer.inline(n[o]),header:!0,align:r.align[o]});for(let o of i)r.rows.push(Y(o,r.header.length).map((a,c)=>({text:a,tokens:this.lexer.inline(a),header:!1,align:r.align[c]})));return r}}lheading(e){let t=this.rules.block.lheading.exec(e);if(t)return{type:"heading",raw:t[0],depth:t[2].charAt(0)==="="?1:2,text:t[1],tokens:this.lexer.inline(t[1])}}paragraph(e){let t=this.rules.block.paragraph.exec(e);if(t){let n=t[1].charAt(t[1].length-1)===`
`?t[1].slice(0,-1):t[1];return{type:"paragraph",raw:t[0],text:n,tokens:this.lexer.inline(n)}}}text(e){let t=this.rules.block.text.exec(e);if(t)return{type:"text",raw:t[0],text:t[0],tokens:this.lexer.inline(t[0])}}escape(e){let t=this.rules.inline.escape.exec(e);if(t)return{type:"escape",raw:t[0],text:t[1]}}tag(e){let t=this.rules.inline.tag.exec(e);if(t)return!this.lexer.state.inLink&&this.rules.other.startATag.test(t[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(t[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(t[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(t[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:t[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:t[0]}}link(e){let t=this.rules.inline.link.exec(e);if(t){let n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;let r=A(n.slice(0,-1),"\\");if((n.length-r.length)%2===0)return}else{let r=de(t[2],"()");if(r===-2)return;if(r>-1){let a=(t[0].indexOf("!")===0?5:4)+t[1].length+r;t[2]=t[2].substring(0,r),t[0]=t[0].substring(0,a).trim(),t[3]=""}}let s=t[2],i="";if(this.options.pedantic){let r=this.rules.other.pedanticHrefTitle.exec(s);r&&(s=r[1],i=r[3])}else i=t[3]?t[3].slice(1,-1):"";return s=s.trim(),this.rules.other.startAngleBracket.test(s)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?s=s.slice(1):s=s.slice(1,-1)),me(t,{href:s&&s.replace(this.rules.inline.anyPunctuation,"$1"),title:i&&i.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(e,t){let n;if((n=this.rules.inline.reflink.exec(e))||(n=this.rules.inline.nolink.exec(e))){let s=(n[2]||n[1]).replace(this.rules.other.multipleSpaceGlobal," "),i=t[s.toLowerCase()];if(!i){let r=n[0].charAt(0);return{type:"text",raw:r,text:r}}return me(n,i,n[0],this.lexer,this.rules)}}emStrong(e,t,n=""){let s=this.rules.inline.emStrongLDelim.exec(e);if(!s||s[3]&&n.match(this.rules.other.unicodeAlphaNumeric))return;if(!(s[1]||s[2]||"")||!n||this.rules.inline.punctuation.exec(n)){let r=[...s[0]].length-1,o,a,c=r,p=0,u=s[0][0]==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd;for(u.lastIndex=0,t=t.slice(-1*e.length+r);(s=u.exec(t))!=null;){if(o=s[1]||s[2]||s[3]||s[4]||s[5]||s[6],!o)continue;if(a=[...o].length,s[3]||s[4]){c+=a;continue}else if((s[5]||s[6])&&r%3&&!((r+a)%3)){p+=a;continue}if(c-=a,c>0)continue;a=Math.min(a,a+c+p);let d=[...s[0]][0].length,g=e.slice(0,r+s.index+d+a);if(Math.min(r,a)%2){let f=g.slice(1,-1);return{type:"em",raw:g,text:f,tokens:this.lexer.inlineTokens(f)}}let T=g.slice(2,-2);return{type:"strong",raw:g,text:T,tokens:this.lexer.inlineTokens(T)}}}}codespan(e){let t=this.rules.inline.code.exec(e);if(t){let n=t[2].replace(this.rules.other.newLineCharGlobal," "),s=this.rules.other.nonSpaceChar.test(n),i=this.rules.other.startingSpaceChar.test(n)&&this.rules.other.endingSpaceChar.test(n);return s&&i&&(n=n.substring(1,n.length-1)),{type:"codespan",raw:t[0],text:n}}}br(e){let t=this.rules.inline.br.exec(e);if(t)return{type:"br",raw:t[0]}}del(e){let t=this.rules.inline.del.exec(e);if(t)return{type:"del",raw:t[0],text:t[2],tokens:this.lexer.inlineTokens(t[2])}}autolink(e){let t=this.rules.inline.autolink.exec(e);if(t){let n,s;return t[2]==="@"?(n=t[1],s="mailto:"+n):(n=t[1],s=n),{type:"link",raw:t[0],text:n,href:s,tokens:[{type:"text",raw:n,text:n}]}}}url(e){let t;if(t=this.rules.inline.url.exec(e)){let n,s;if(t[2]==="@")n=t[0],s="mailto:"+n;else{let i;do i=t[0],t[0]=this.rules.inline._backpedal.exec(t[0])?.[0]??"";while(i!==t[0]);n=t[0],t[1]==="www."?s="http://"+t[0]:s=t[0]}return{type:"link",raw:t[0],text:n,href:s,tokens:[{type:"text",raw:n,text:n}]}}}inlineText(e){let t=this.rules.inline.text.exec(e);if(t){let n=this.lexer.state.inRawBlock;return{type:"text",raw:t[0],text:t[0],escaped:n}}}};var x=class l{tokens;options;state;tokenizer;inlineQueue;constructor(e){this.tokens=[],this.tokens.links=Object.create(null),this.options=e||w,this.options.tokenizer=this.options.tokenizer||new S,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,top:!0};let t={other:m,block:B.normal,inline:P.normal};this.options.pedantic?(t.block=B.pedantic,t.inline=P.pedantic):this.options.gfm&&(t.block=B.gfm,this.options.breaks?t.inline=P.breaks:t.inline=P.gfm),this.tokenizer.rules=t}static get rules(){return{block:B,inline:P}}static lex(e,t){return new l(t).lex(e)}static lexInline(e,t){return new l(t).inlineTokens(e)}lex(e){e=e.replace(m.carriageReturn,`
`),this.blockTokens(e,this.tokens);for(let t=0;t<this.inlineQueue.length;t++){let n=this.inlineQueue[t];this.inlineTokens(n.src,n.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(e,t=[],n=!1){for(this.options.pedantic&&(e=e.replace(m.tabCharGlobal,"    ").replace(m.spaceLine,""));e;){let s;if(this.options.extensions?.block?.some(r=>(s=r.call({lexer:this},e,t))?(e=e.substring(s.raw.length),t.push(s),!0):!1))continue;if(s=this.tokenizer.space(e)){e=e.substring(s.raw.length);let r=t.at(-1);s.raw.length===1&&r!==void 0?r.raw+=`
`:t.push(s);continue}if(s=this.tokenizer.code(e)){e=e.substring(s.raw.length);let r=t.at(-1);r?.type==="paragraph"||r?.type==="text"?(r.raw+=`
`+s.raw,r.text+=`
`+s.text,this.inlineQueue.at(-1).src=r.text):t.push(s);continue}if(s=this.tokenizer.fences(e)){e=e.substring(s.raw.length),t.push(s);continue}if(s=this.tokenizer.heading(e)){e=e.substring(s.raw.length),t.push(s);continue}if(s=this.tokenizer.hr(e)){e=e.substring(s.raw.length),t.push(s);continue}if(s=this.tokenizer.blockquote(e)){e=e.substring(s.raw.length),t.push(s);continue}if(s=this.tokenizer.list(e)){e=e.substring(s.raw.length),t.push(s);continue}if(s=this.tokenizer.html(e)){e=e.substring(s.raw.length),t.push(s);continue}if(s=this.tokenizer.def(e)){e=e.substring(s.raw.length);let r=t.at(-1);r?.type==="paragraph"||r?.type==="text"?(r.raw+=`
`+s.raw,r.text+=`
`+s.raw,this.inlineQueue.at(-1).src=r.text):this.tokens.links[s.tag]||(this.tokens.links[s.tag]={href:s.href,title:s.title});continue}if(s=this.tokenizer.table(e)){e=e.substring(s.raw.length),t.push(s);continue}if(s=this.tokenizer.lheading(e)){e=e.substring(s.raw.length),t.push(s);continue}let i=e;if(this.options.extensions?.startBlock){let r=1/0,o=e.slice(1),a;this.options.extensions.startBlock.forEach(c=>{a=c.call({lexer:this},o),typeof a=="number"&&a>=0&&(r=Math.min(r,a))}),r<1/0&&r>=0&&(i=e.substring(0,r+1))}if(this.state.top&&(s=this.tokenizer.paragraph(i))){let r=t.at(-1);n&&r?.type==="paragraph"?(r.raw+=`
`+s.raw,r.text+=`
`+s.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=r.text):t.push(s),n=i.length!==e.length,e=e.substring(s.raw.length);continue}if(s=this.tokenizer.text(e)){e=e.substring(s.raw.length);let r=t.at(-1);r?.type==="text"?(r.raw+=`
`+s.raw,r.text+=`
`+s.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=r.text):t.push(s);continue}if(e){let r="Infinite loop on byte: "+e.charCodeAt(0);if(this.options.silent){console.error(r);break}else throw new Error(r)}}return this.state.top=!0,t}inline(e,t=[]){return this.inlineQueue.push({src:e,tokens:t}),t}inlineTokens(e,t=[]){let n=e,s=null;if(this.tokens.links){let o=Object.keys(this.tokens.links);if(o.length>0)for(;(s=this.tokenizer.rules.inline.reflinkSearch.exec(n))!=null;)o.includes(s[0].slice(s[0].lastIndexOf("[")+1,-1))&&(n=n.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+n.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex))}for(;(s=this.tokenizer.rules.inline.anyPunctuation.exec(n))!=null;)n=n.slice(0,s.index)+"++"+n.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);for(;(s=this.tokenizer.rules.inline.blockSkip.exec(n))!=null;)n=n.slice(0,s.index)+"["+"a".repeat(s[0].length-2)+"]"+n.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);let i=!1,r="";for(;e;){i||(r=""),i=!1;let o;if(this.options.extensions?.inline?.some(c=>(o=c.call({lexer:this},e,t))?(e=e.substring(o.raw.length),t.push(o),!0):!1))continue;if(o=this.tokenizer.escape(e)){e=e.substring(o.raw.length),t.push(o);continue}if(o=this.tokenizer.tag(e)){e=e.substring(o.raw.length),t.push(o);continue}if(o=this.tokenizer.link(e)){e=e.substring(o.raw.length),t.push(o);continue}if(o=this.tokenizer.reflink(e,this.tokens.links)){e=e.substring(o.raw.length);let c=t.at(-1);o.type==="text"&&c?.type==="text"?(c.raw+=o.raw,c.text+=o.text):t.push(o);continue}if(o=this.tokenizer.emStrong(e,n,r)){e=e.substring(o.raw.length),t.push(o);continue}if(o=this.tokenizer.codespan(e)){e=e.substring(o.raw.length),t.push(o);continue}if(o=this.tokenizer.br(e)){e=e.substring(o.raw.length),t.push(o);continue}if(o=this.tokenizer.del(e)){e=e.substring(o.raw.length),t.push(o);continue}if(o=this.tokenizer.autolink(e)){e=e.substring(o.raw.length),t.push(o);continue}if(!this.state.inLink&&(o=this.tokenizer.url(e))){e=e.substring(o.raw.length),t.push(o);continue}let a=e;if(this.options.extensions?.startInline){let c=1/0,p=e.slice(1),u;this.options.extensions.startInline.forEach(d=>{u=d.call({lexer:this},p),typeof u=="number"&&u>=0&&(c=Math.min(c,u))}),c<1/0&&c>=0&&(a=e.substring(0,c+1))}if(o=this.tokenizer.inlineText(a)){e=e.substring(o.raw.length),o.raw.slice(-1)!=="_"&&(r=o.raw.slice(-1)),i=!0;let c=t.at(-1);c?.type==="text"?(c.raw+=o.raw,c.text+=o.text):t.push(o);continue}if(e){let c="Infinite loop on byte: "+e.charCodeAt(0);if(this.options.silent){console.error(c);break}else throw new Error(c)}}return t}};var $=class{options;parser;constructor(e){this.options=e||w}space(e){return""}code({text:e,lang:t,escaped:n}){let s=(t||"").match(m.notSpaceStart)?.[0],i=e.replace(m.endingNewline,"")+`
`;return s?'<pre><code class="language-'+R(s)+'">'+(n?i:R(i,!0))+`</code></pre>
`:"<pre><code>"+(n?i:R(i,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){let t=e.ordered,n=e.start,s="";for(let o=0;o<e.items.length;o++){let a=e.items[o];s+=this.listitem(a)}let i=t?"ol":"ul",r=t&&n!==1?' start="'+n+'"':"";return"<"+i+r+`>
`+s+"</"+i+`>
`}listitem(e){let t="";if(e.task){let n=this.checkbox({checked:!!e.checked});e.loose?e.tokens[0]?.type==="paragraph"?(e.tokens[0].text=n+" "+e.tokens[0].text,e.tokens[0].tokens&&e.tokens[0].tokens.length>0&&e.tokens[0].tokens[0].type==="text"&&(e.tokens[0].tokens[0].text=n+" "+R(e.tokens[0].tokens[0].text),e.tokens[0].tokens[0].escaped=!0)):e.tokens.unshift({type:"text",raw:n+" ",text:n+" ",escaped:!0}):t+=n+" "}return t+=this.parser.parse(e.tokens,!!e.loose),`<li>${t}</li>
`}checkbox({checked:e}){return"<input "+(e?'checked="" ':"")+'disabled="" type="checkbox">'}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t="",n="";for(let i=0;i<e.header.length;i++)n+=this.tablecell(e.header[i]);t+=this.tablerow({text:n});let s="";for(let i=0;i<e.rows.length;i++){let r=e.rows[i];n="";for(let o=0;o<r.length;o++)n+=this.tablecell(r[o]);s+=this.tablerow({text:n})}return s&&(s=`<tbody>${s}</tbody>`),`<table>
<thead>
`+t+`</thead>
`+s+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){let t=this.parser.parseInline(e.tokens),n=e.header?"th":"td";return(e.align?`<${n} align="${e.align}">`:`<${n}>`)+t+`</${n}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${R(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,tokens:n}){let s=this.parser.parseInline(n),i=V(e);if(i===null)return s;e=i;let r='<a href="'+e+'"';return t&&(r+=' title="'+R(t)+'"'),r+=">"+s+"</a>",r}image({href:e,title:t,text:n,tokens:s}){s&&(n=this.parser.parseInline(s,this.parser.textRenderer));let i=V(e);if(i===null)return R(n);e=i;let r=`<img src="${e}" alt="${n}"`;return t&&(r+=` title="${R(t)}"`),r+=">",r}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:R(e.text)}};var _=class{strong({text:e}){return e}em({text:e}){return e}codespan({text:e}){return e}del({text:e}){return e}html({text:e}){return e}text({text:e}){return e}link({text:e}){return""+e}image({text:e}){return""+e}br(){return""}};var b=class l{options;renderer;textRenderer;constructor(e){this.options=e||w,this.options.renderer=this.options.renderer||new $,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new _}static parse(e,t){return new l(t).parse(e)}static parseInline(e,t){return new l(t).parseInline(e)}parse(e,t=!0){let n="";for(let s=0;s<e.length;s++){let i=e[s];if(this.options.extensions?.renderers?.[i.type]){let o=i,a=this.options.extensions.renderers[o.type].call({parser:this},o);if(a!==!1||!["space","hr","heading","code","table","blockquote","list","html","paragraph","text"].includes(o.type)){n+=a||"";continue}}let r=i;switch(r.type){case"space":{n+=this.renderer.space(r);continue}case"hr":{n+=this.renderer.hr(r);continue}case"heading":{n+=this.renderer.heading(r);continue}case"code":{n+=this.renderer.code(r);continue}case"table":{n+=this.renderer.table(r);continue}case"blockquote":{n+=this.renderer.blockquote(r);continue}case"list":{n+=this.renderer.list(r);continue}case"html":{n+=this.renderer.html(r);continue}case"paragraph":{n+=this.renderer.paragraph(r);continue}case"text":{let o=r,a=this.renderer.text(o);for(;s+1<e.length&&e[s+1].type==="text";)o=e[++s],a+=`
`+this.renderer.text(o);t?n+=this.renderer.paragraph({type:"paragraph",raw:a,text:a,tokens:[{type:"text",raw:a,text:a,escaped:!0}]}):n+=a;continue}default:{let o='Token with "'+r.type+'" type was not found.';if(this.options.silent)return console.error(o),"";throw new Error(o)}}}return n}parseInline(e,t=this.renderer){let n="";for(let s=0;s<e.length;s++){let i=e[s];if(this.options.extensions?.renderers?.[i.type]){let o=this.options.extensions.renderers[i.type].call({parser:this},i);if(o!==!1||!["escape","html","link","image","strong","em","codespan","br","del","text"].includes(i.type)){n+=o||"";continue}}let r=i;switch(r.type){case"escape":{n+=t.text(r);break}case"html":{n+=t.html(r);break}case"link":{n+=t.link(r);break}case"image":{n+=t.image(r);break}case"strong":{n+=t.strong(r);break}case"em":{n+=t.em(r);break}case"codespan":{n+=t.codespan(r);break}case"br":{n+=t.br(r);break}case"del":{n+=t.del(r);break}case"text":{n+=t.text(r);break}default:{let o='Token with "'+r.type+'" type was not found.';if(this.options.silent)return console.error(o),"";throw new Error(o)}}}return n}};var L=class{options;block;constructor(e){this.options=e||w}static passThroughHooks=new Set(["preprocess","postprocess","processAllTokens"]);preprocess(e){return e}postprocess(e){return e}processAllTokens(e){return e}provideLexer(){return this.block?x.lex:x.lexInline}provideParser(){return this.block?b.parse:b.parseInline}};var E=class{defaults=z();options=this.setOptions;parse=this.parseMarkdown(!0);parseInline=this.parseMarkdown(!1);Parser=b;Renderer=$;TextRenderer=_;Lexer=x;Tokenizer=S;Hooks=L;constructor(...e){this.use(...e)}walkTokens(e,t){let n=[];for(let s of e)switch(n=n.concat(t.call(this,s)),s.type){case"table":{let i=s;for(let r of i.header)n=n.concat(this.walkTokens(r.tokens,t));for(let r of i.rows)for(let o of r)n=n.concat(this.walkTokens(o.tokens,t));break}case"list":{let i=s;n=n.concat(this.walkTokens(i.items,t));break}default:{let i=s;this.defaults.extensions?.childTokens?.[i.type]?this.defaults.extensions.childTokens[i.type].forEach(r=>{let o=i[r].flat(1/0);n=n.concat(this.walkTokens(o,t))}):i.tokens&&(n=n.concat(this.walkTokens(i.tokens,t)))}}return n}use(...e){let t=this.defaults.extensions||{renderers:{},childTokens:{}};return e.forEach(n=>{let s={...n};if(s.async=this.defaults.async||s.async||!1,n.extensions&&(n.extensions.forEach(i=>{if(!i.name)throw new Error("extension name required");if("renderer"in i){let r=t.renderers[i.name];r?t.renderers[i.name]=function(...o){let a=i.renderer.apply(this,o);return a===!1&&(a=r.apply(this,o)),a}:t.renderers[i.name]=i.renderer}if("tokenizer"in i){if(!i.level||i.level!=="block"&&i.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");let r=t[i.level];r?r.unshift(i.tokenizer):t[i.level]=[i.tokenizer],i.start&&(i.level==="block"?t.startBlock?t.startBlock.push(i.start):t.startBlock=[i.start]:i.level==="inline"&&(t.startInline?t.startInline.push(i.start):t.startInline=[i.start]))}"childTokens"in i&&i.childTokens&&(t.childTokens[i.name]=i.childTokens)}),s.extensions=t),n.renderer){let i=this.defaults.renderer||new $(this.defaults);for(let r in n.renderer){if(!(r in i))throw new Error(`renderer '${r}' does not exist`);if(["options","parser"].includes(r))continue;let o=r,a=n.renderer[o],c=i[o];i[o]=(...p)=>{let u=a.apply(i,p);return u===!1&&(u=c.apply(i,p)),u||""}}s.renderer=i}if(n.tokenizer){let i=this.defaults.tokenizer||new S(this.defaults);for(let r in n.tokenizer){if(!(r in i))throw new Error(`tokenizer '${r}' does not exist`);if(["options","rules","lexer"].includes(r))continue;let o=r,a=n.tokenizer[o],c=i[o];i[o]=(...p)=>{let u=a.apply(i,p);return u===!1&&(u=c.apply(i,p)),u}}s.tokenizer=i}if(n.hooks){let i=this.defaults.hooks||new L;for(let r in n.hooks){if(!(r in i))throw new Error(`hook '${r}' does not exist`);if(["options","block"].includes(r))continue;let o=r,a=n.hooks[o],c=i[o];L.passThroughHooks.has(r)?i[o]=p=>{if(this.defaults.async)return Promise.resolve(a.call(i,p)).then(d=>c.call(i,d));let u=a.call(i,p);return c.call(i,u)}:i[o]=(...p)=>{let u=a.apply(i,p);return u===!1&&(u=c.apply(i,p)),u}}s.hooks=i}if(n.walkTokens){let i=this.defaults.walkTokens,r=n.walkTokens;s.walkTokens=function(o){let a=[];return a.push(r.call(this,o)),i&&(a=a.concat(i.call(this,o))),a}}this.defaults={...this.defaults,...s}}),this}setOptions(e){return this.defaults={...this.defaults,...e},this}lexer(e,t){return x.lex(e,t??this.defaults)}parser(e,t){return b.parse(e,t??this.defaults)}parseMarkdown(e){return(n,s)=>{let i={...s},r={...this.defaults,...i},o=this.onError(!!r.silent,!!r.async);if(this.defaults.async===!0&&i.async===!1)return o(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof n>"u"||n===null)return o(new Error("marked(): input parameter is undefined or null"));if(typeof n!="string")return o(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(n)+", string expected"));r.hooks&&(r.hooks.options=r,r.hooks.block=e);let a=r.hooks?r.hooks.provideLexer():e?x.lex:x.lexInline,c=r.hooks?r.hooks.provideParser():e?b.parse:b.parseInline;if(r.async)return Promise.resolve(r.hooks?r.hooks.preprocess(n):n).then(p=>a(p,r)).then(p=>r.hooks?r.hooks.processAllTokens(p):p).then(p=>r.walkTokens?Promise.all(this.walkTokens(p,r.walkTokens)).then(()=>p):p).then(p=>c(p,r)).then(p=>r.hooks?r.hooks.postprocess(p):p).catch(o);try{r.hooks&&(n=r.hooks.preprocess(n));let p=a(n,r);r.hooks&&(p=r.hooks.processAllTokens(p)),r.walkTokens&&this.walkTokens(p,r.walkTokens);let u=c(p,r);return r.hooks&&(u=r.hooks.postprocess(u)),u}catch(p){return o(p)}}}onError(e,t){return n=>{if(n.message+=`
Please report this to https://github.com/markedjs/marked.`,e){let s="<p>An error occurred:</p><pre>"+R(n.message+"",!0)+"</pre>";return t?Promise.resolve(s):s}if(t)return Promise.reject(n);throw n}}};var M=new E;function k(l,e){return M.parse(l,e)}k.options=k.setOptions=function(l){return M.setOptions(l),k.defaults=M.defaults,N(k.defaults),k};k.getDefaults=z;k.defaults=w;k.use=function(...l){return M.use(...l),k.defaults=M.defaults,N(k.defaults),k};k.walkTokens=function(l,e){return M.walkTokens(l,e)};k.parseInline=M.parseInline;k.Parser=b;k.parser=b.parse;k.Renderer=$;k.TextRenderer=_;k.Lexer=x;k.lexer=x.lex;k.Tokenizer=S;k.Hooks=L;k.parse=k;var it=k.options,ot=k.setOptions,lt=k.use,at=k.walkTokens,ct=k.parseInline,pt=k,ut=b.parse,ht=x.lex;

if(__exports != exports)module.exports = exports;return module.exports}));

;
/*! @license DOMPurify 3.5.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.5.1/LICENSE */
(function(e,t){typeof exports==`object`&&typeof module<`u`?module.exports=t():typeof define==`function`&&define.amd?define([],t):(e=typeof globalThis<`u`?globalThis:e||self,e.DOMPurify=t())})(this,function(){"use strict";function e(e,t){this.v=e,this.k=t}function t(e,t){(t==null||t>e.length)&&(t=e.length);for(var n=0,r=Array(t);n<t;n++)r[n]=e[n];return r}function n(e,t){var n=e==null?null:typeof Symbol<`u`&&e[Symbol.iterator]||e[`@@iterator`];if(Array.isArray(e)&&(n==null||n===(typeof Symbol<`u`&&[][Symbol.iterator])||n===[][`@@iterator`]))return e;if(n!=null){var r,i,a,o,s=[],c=!0,l=!1;try{if(a=(n=n.call(e)).next,t===0){if(Object(n)!==n)return;c=!1}else for(;!(c=(r=a.call(n)).done)&&(s.push(r.value),s.length!==t);c=!0);}catch(e){l=!0,i=e}finally{try{if(!c&&n.return!=null&&(o=n.return(),Object(o)!==o))return}finally{if(l)throw i}}return s}}function r(){throw TypeError(`Invalid attempt to destructure non-iterable instance.
In order to be iterable, non-array objects must have a [Symbol.iterator]() method.`)}
/*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */
function i(e,t){return n(e,t)||a(e,t)||r()}function a(e,n){if(e){if(typeof e==`string`)return t(e,n);var r={}.toString.call(e).slice(8,-1);return r===`Object`&&e.constructor&&(r=e.constructor.name),r===`Map`||r===`Set`?Array.from(e):r===`Arguments`||/^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(r)?t(e,n):void 0}}function o(t){var n,r;function i(n,r){try{var o=t[n](r),s=o.value,c=s instanceof e;Promise.resolve(c?s.v:s).then(function(e){if(c){var r=n===`return`&&s.k?n:`next`;if(!s.k||e.done)return i(r,e);e=t[r](e).value}a(!!o.done,e)},function(e){i(`throw`,e)})}catch(e){a(2,e)}}function a(e,t){e===2?n.reject(t):n.resolve({value:t,done:e}),(n=n.next)?i(n.key,n.arg):r=null}this._invoke=function(e,t){return new Promise(function(a,o){var s={key:e,arg:t,resolve:a,reject:o,next:null};r?r=r.next=s:(n=r=s,i(e,t))})},typeof t.return!=`function`&&(this.return=void 0)}o.prototype[typeof Symbol==`function`&&Symbol.asyncIterator||`@@asyncIterator`]=function(){return this},o.prototype.next=function(e){return this._invoke(`next`,e)},o.prototype.throw=function(e){return this._invoke(`throw`,e)},o.prototype.return=function(e){return this._invoke(`return`,e)};let s=Object.entries,c=Object.keys,l=Object.setPrototypeOf,u=Object.isFrozen,d=Object.getPrototypeOf,f=Object.getOwnPropertyDescriptor,p=Object.freeze,m=Object.seal,h=Object.create,g=typeof Reflect<`u`&&Reflect,_=g.apply,ee=g.construct;p||(p=function(e){return e}),m||(m=function(e){return e}),_||(_=function(e,t){var n=[...arguments].slice(2);return e.apply(t,n)}),ee||(ee=function(e){return new e(...[...arguments].slice(1))});let v=D(Array.prototype.forEach),te=D(Array.prototype.lastIndexOf),ne=D(Array.prototype.pop),re=D(Array.prototype.push),ie=D(Array.prototype.slice),ae=D(Array.prototype.splice),y=Array.isArray,oe=O(Set),se=D(Set.prototype.add),ce=D(Set.prototype.has),le=D(Set.prototype.delete),ue=O(Map),de=D(Map.prototype.get),fe=D(Map.prototype.set),b=D(String.prototype.toLowerCase),pe=D(String.prototype.toString),me=D(String.prototype.match),he=D(String.prototype.replace),ge=D(String.prototype.indexOf),_e=D(String.prototype.trim),ve=D(Number.prototype.toString),ye=D(Boolean.prototype.toString),x=typeof BigInt>`u`?null:D(BigInt.prototype.toString),S=typeof Symbol>`u`?null:D(Symbol.prototype.toString),C=D(Object.prototype.hasOwnProperty),w=D(Object.prototype.toString),be=RegExp.prototype.test,T=function(e,t){return e instanceof RegExp&&(e.lastIndex=0),_(be,e,[t])},E=O(TypeError);function D(e){return function(t){var n=[...arguments].slice(1);return _(e,t,n)}}function O(e){return function(){return ee(e,[...arguments])}}function k(e,t){let n=arguments.length>2&&arguments[2]!==void 0?arguments[2]:b;if(l&&l(e,null),!y(t))return e;let r=t.length;for(;r--;){let i=t[r];if(typeof i==`string`){let e=n(i);e!==i&&(u(t)||(t[r]=e),i=e)}e[i]=!0}return e}function xe(e){for(let t=0;t<e.length;t++)C(e,t)||(e[t]=null);return e}function Se(e){let t=h(null);for(let r of s(e)){var n=i(r,2);let a=n[0],o=n[1];C(e,a)&&(t[a]=y(o)?xe(o):o&&typeof o==`object`&&o.constructor===Object?Se(o):o)}return t}function Ce(e){let t=h(null),n=c(e),r=n.length;for(;r--;)t[n[r]]=e[n[r]];return t}function we(e){switch(typeof e){case`string`:return e;case`number`:return ve(e);case`boolean`:return ye(e);case`bigint`:return x?x(e):`0`;case`symbol`:return S?S(e):`Symbol()`;case`undefined`:return w(e);case`function`:case`object`:{if(e===null)return w(e);let t=e,n=A(t,`toString`);if(typeof n==`function`){let e=n(t);return typeof e==`string`?e:w(e)}return w(e)}default:return w(e)}}function A(e,t){for(;e!==null;){let n=f(e,t);if(n){if(n.get)return D(n.get);if(typeof n.value==`function`)return D(n.value)}e=d(e)}function n(){return null}return n}function Te(e,t){for(;e!==null;){let n=f(e,t);if(n)return n.get?D(n.get):null;e=d(e)}return null}function Ee(e){if(!e)return!1;try{return T(e,``),!0}catch(e){return!1}}let De=p(/* @__PURE__ */ `a.abbr.acronym.address.area.article.aside.audio.b.bdi.bdo.big.blink.blockquote.body.br.button.canvas.caption.center.cite.code.col.colgroup.content.data.datalist.dd.decorator.del.details.dfn.dialog.dir.div.dl.dt.element.em.fieldset.figcaption.figure.font.footer.form.h1.h2.h3.h4.h5.h6.head.header.hgroup.hr.html.i.img.input.ins.kbd.label.legend.li.main.map.mark.marquee.menu.menuitem.meter.nav.nobr.ol.optgroup.option.output.p.picture.pre.progress.q.rp.rt.ruby.s.samp.search.section.select.shadow.slot.small.source.spacer.span.strike.strong.style.sub.summary.sup.table.tbody.td.template.textarea.tfoot.th.thead.time.tr.track.tt.u.ul.var.video.wbr`.split(`.`)),Oe=p(/* @__PURE__ */ `svg.a.altglyph.altglyphdef.altglyphitem.animatecolor.animatemotion.animatetransform.circle.clippath.defs.desc.ellipse.filter.font.g.glyph.glyphref.hkern.image.line.lineargradient.marker.mask.metadata.mpath.path.pattern.polygon.polyline.radialgradient.rect.stop.style.switch.symbol.text.textpath.title.tref.tspan.view.vkern`.split(`.`)),ke=p([`feBlend`,`feColorMatrix`,`feComponentTransfer`,`feComposite`,`feConvolveMatrix`,`feDiffuseLighting`,`feDisplacementMap`,`feDistantLight`,`feDropShadow`,`feFlood`,`feFuncA`,`feFuncB`,`feFuncG`,`feFuncR`,`feGaussianBlur`,`feImage`,`feMerge`,`feMergeNode`,`feMorphology`,`feOffset`,`fePointLight`,`feSpecularLighting`,`feSpotLight`,`feTile`,`feTurbulence`]),Ae=p([`animate`,`color-profile`,`cursor`,`discard`,`font-face`,`font-face-format`,`font-face-name`,`font-face-src`,`font-face-uri`,`foreignobject`,`hatch`,`hatchpath`,`mesh`,`meshgradient`,`meshpatch`,`meshrow`,`missing-glyph`,`script`,`set`,`solidcolor`,`unknown`,`use`]),je=p(/* @__PURE__ */ `math.menclose.merror.mfenced.mfrac.mglyph.mi.mlabeledtr.mmultiscripts.mn.mo.mover.mpadded.mphantom.mroot.mrow.ms.mspace.msqrt.mstyle.msub.msup.msubsup.mtable.mtd.mtext.mtr.munder.munderover.mprescripts`.split(`.`)),Me=p([`maction`,`maligngroup`,`malignmark`,`mlongdiv`,`mscarries`,`mscarry`,`msgroup`,`mstack`,`msline`,`msrow`,`semantics`,`annotation`,`annotation-xml`,`mprescripts`,`none`]),Ne=p([`#text`]),Pe=p(/* @__PURE__ */ `accept.action.align.alt.autocapitalize.autocomplete.autopictureinpicture.autoplay.background.bgcolor.border.capture.cellpadding.cellspacing.checked.cite.class.clear.color.cols.colspan.command.commandfor.controls.controlslist.coords.crossorigin.datetime.decoding.default.dir.disabled.disablepictureinpicture.disableremoteplayback.download.draggable.enctype.enterkeyhint.exportparts.face.for.headers.height.hidden.high.href.hreflang.id.inert.inputmode.integrity.ismap.kind.label.lang.list.loading.loop.low.max.maxlength.media.method.min.minlength.multiple.muted.name.nonce.noshade.novalidate.nowrap.open.optimum.part.pattern.placeholder.playsinline.popover.popovertarget.popovertargetaction.poster.preload.pubdate.radiogroup.readonly.rel.required.rev.reversed.role.rows.rowspan.spellcheck.scope.selected.shape.size.sizes.slot.span.srclang.start.src.srcset.step.style.summary.tabindex.title.translate.type.usemap.valign.value.width.wrap.xmlns`.split(`.`)),Fe=p(/* @__PURE__ */ `accent-height.accumulate.additive.alignment-baseline.amplitude.ascent.attributename.attributetype.azimuth.basefrequency.baseline-shift.begin.bias.by.class.clip.clippathunits.clip-path.clip-rule.color.color-interpolation.color-interpolation-filters.color-profile.color-rendering.cx.cy.d.dx.dy.diffuseconstant.direction.display.divisor.dominant-baseline.dur.edgemode.elevation.end.exponent.fill.fill-opacity.fill-rule.filter.filterunits.flood-color.flood-opacity.font-family.font-size.font-size-adjust.font-stretch.font-style.font-variant.font-weight.fx.fy.g1.g2.glyph-name.glyphref.gradientunits.gradienttransform.height.href.id.image-rendering.in.in2.intercept.k.k1.k2.k3.k4.kerning.keypoints.keysplines.keytimes.lang.lengthadjust.letter-spacing.kernelmatrix.kernelunitlength.lighting-color.local.marker-end.marker-mid.marker-start.markerheight.markerunits.markerwidth.maskcontentunits.maskunits.max.mask.mask-type.media.method.mode.min.name.numoctaves.offset.operator.opacity.order.orient.orientation.origin.overflow.paint-order.path.pathlength.patterncontentunits.patterntransform.patternunits.pointer-events.points.preservealpha.preserveaspectratio.primitiveunits.r.rx.ry.radius.refx.refy.repeatcount.repeatdur.restart.result.rotate.scale.seed.shape-rendering.slope.specularconstant.specularexponent.spreadmethod.startoffset.stddeviation.stitchtiles.stop-color.stop-opacity.stroke-dasharray.stroke-dashoffset.stroke-linecap.stroke-linejoin.stroke-miterlimit.stroke-opacity.stroke.stroke-width.style.surfacescale.systemlanguage.tabindex.tablevalues.targetx.targety.transform.transform-origin.text-anchor.text-decoration.text-orientation.text-rendering.textlength.type.u1.u2.unicode.values.vector-effect.viewbox.visibility.version.vert-adv-y.vert-origin-x.vert-origin-y.width.word-spacing.wrap.writing-mode.xchannelselector.ychannelselector.x.x1.x2.xmlns.y.y1.y2.z.zoomandpan`.split(`.`)),Ie=p(/* @__PURE__ */ `accent.accentunder.align.bevelled.close.columnalign.columnlines.columnspacing.columnspan.denomalign.depth.dir.display.displaystyle.encoding.fence.frame.height.href.id.largeop.length.linethickness.lquote.lspace.mathbackground.mathcolor.mathsize.mathvariant.maxsize.minsize.movablelimits.notation.numalign.open.rowalign.rowlines.rowspacing.rowspan.rspace.rquote.scriptlevel.scriptminsize.scriptsizemultiplier.selection.separator.separators.stretchy.subscriptshift.supscriptshift.symmetric.voffset.width.xmlns`.split(`.`)),Le=p([`xlink:href`,`xml:id`,`xlink:title`,`xml:space`,`xmlns:xlink`]),Re=m(/{{[\w\W]*|^[\w\W]*}}/g),ze=m(/<%[\w\W]*|^[\w\W]*%>/g),Be=m(/\${[\w\W]*/g),Ve=m(/{{|}}|\${|<%|%>/),He=m(/[^\t\n\f\r ]/),Ue=m(/\u0000/g),We=m(/^data-[\-\w.\u00B7-\uFFFF]+$/),Ge=m(/^aria-[\-\w]+$/),Ke=m(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i),qe=m(/^(?:\w+script|data):/i),Je=m(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g),Ye=m(/^html$/i),Xe=m(/^[a-z][.\w]*(-[.\w]+)+$/i),Ze=m(/<[/\w!]/g),Qe=m(/<[/\w]/g),$e=m(/<[/\w]|^-?>|--!?>|<!-$/g),et=m(/<\/no(script|embed|frames)/i),tt=m(/\/>/i),nt=m(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i),rt=m(/^[\r\n\t ]+/),j={element:1,text:3,processingInstruction:7,comment:8,document:9,documentFragment:11},it=p(k({},[`style`,`script`,`xmp`,`iframe`,`noembed`,`noframes`,`plaintext`,`noscript`])),at=p(k({},[`textarea`,`title`])),ot=p(k({},[`area`,`base`,`basefont`,`bgsound`,`br`,`col`,`embed`,`frame`,`hr`,`img`,`input`,`keygen`,`link`,`meta`,`param`,`source`,`track`,`wbr`])),st=function(){return typeof window>`u`?null:window},ct=function(e,t){if(typeof e!=`object`||typeof e.createPolicy!=`function`)return null;let n=null,r=`data-tt-policy-suffix`;t&&t.hasAttribute(r)&&(n=t.getAttribute(r));let i=`dompurify`+(n?`#`+n:``);try{return e.createPolicy(i,{createHTML(e){return e},createScriptURL(e){return e}})}catch(e){return console.warn(`TrustedTypes policy `+i+` could not be created.`),null}},lt=function(){return{afterSanitizeAttributes:[],afterSanitizeElements:[],afterSanitizeShadowDOM:[],beforeSanitizeAttributes:[],beforeSanitizeElements:[],beforeSanitizeShadowDOM:[],uponSanitizeAttribute:[],uponSanitizeElement:[],uponSanitizeShadowNode:[]}},M=function(e,t,n,r){return C(e,t)&&y(e[t])?k(r.base?Ce(r.base):{},e[t],r.transform):n},ut=function(e,t,n){let r=C(e,t)?e[t]:void 0;return r&&typeof r==`object`?Se(r):n};function dt(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:st(),t=e=>dt(e);if(t.version=`3.5.1`,t.removed=[],!e||!e.document||e.document.nodeType!==j.document||!e.Element)return t.isSupported=!1,t;let n=e.document,r=n,i=r.currentScript,a=e.HTMLTemplateElement,o=e.Node,c=e.Element,l=e.NodeFilter,u=e.DOMParser,d=e.MutationObserver,f=e.trustedTypes,g=c.prototype,_=A(g,`remove`),ee=A(g,`removeChild`),ve=A(g,`removeAttributeNode`),ye=A(g,`nextSibling`),x=A(g,`childNodes`),S=A(g,`parentNode`),w=A(g,`shadowRoot`),be=A(g,`attributes`),D=o&&o.prototype?A(o.prototype,`nodeType`):null,O=o&&o.prototype?A(o.prototype,`nodeName`):null,xe=o&&o.prototype?A(o.prototype,`ownerDocument`):null,N=function(e){return D?D(e):e.nodeType},P=function(e){return O?O(e):e.nodeName},ft=Te(g,`namespaceURI`),pt=function(e){return ft?ft(e):e.namespaceURI},mt=function(e){return N(e)===j.element?be(e):null};if(typeof a==`function`){let e=n.createElement(`template`);e.content&&e.content.ownerDocument&&(n=e.content.ownerDocument)}let F,I=``,ht,gt=!1,_t=0,vt=function(){if(_t>0)throw E(`A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the "DOMPurify and Trusted Types" section of the README.`)},yt=function(e){vt(),_t++;try{return F.createHTML(e)}finally{_t--}},bt=function(e){return F&&Zt?yt(e):e},xt=function(e){vt(),_t++;try{return F.createScriptURL(e)}finally{_t--}},St=function(){return gt||(ht=ct(f,i),gt=!0),ht},Ct=n,wt=Ct.implementation,Tt=Ct.createNodeIterator,Et=Ct.createDocumentFragment,Dt=Ct.getElementsByTagName,Ot=r.importNode,L=lt();t.isSupported=typeof s==`function`&&typeof S==`function`&&wt&&wt.createHTMLDocument!==void 0;let kt=Re,At=ze,jt=Be,Mt=We,Nt=Ge,Pt=qe,Ft=Je,It=Xe,Lt=Ke,R=null,Rt=k({},[...De,...Oe,...ke,...je,...Ne]),z=null,zt=k({},[...Pe,...Fe,...Ie,...Le]),B=null,Bt=null,Vt=null,V=Object.seal(h(null,{tagCheck:{writable:!0,configurable:!1,enumerable:!0,value:null},attributeCheck:{writable:!0,configurable:!1,enumerable:!0,value:null}})),Ht=!0,Ut=!0,Wt=!1,Gt=!0,H=!1,U=!0,W=!1,Kt=!1,qt=null,Jt=null,Yt=!1,G=!1,Xt=!1,Zt=!1,Qt=!0,$t=!1,en=`user-content-`,tn=!0,nn=!1,K=null,q=null,J=!1,Y=null,rn=k({},/* @__PURE__ */ `annotation-xml.audio.colgroup.desc.foreignobject.head.iframe.math.mi.mn.mo.ms.mtext.noembed.noframes.noscript.plaintext.script.selectedcontent.style.svg.template.thead.title.video.xmp`.split(`.`)),an=null,on=k({},[`audio`,`video`,`img`,`source`,`image`,`track`]),sn=null,cn=k({},[`alt`,`class`,`for`,`id`,`label`,`name`,`pattern`,`placeholder`,`role`,`summary`,`title`,`value`,`style`,`xmlns`]),ln=`http://www.w3.org/1998/Math/MathML`,un=`http://www.w3.org/2000/svg`,X=`http://www.w3.org/1999/xhtml`,dn=X,fn=!1,pn=null,mn=k({},[ln,un,X],pe),hn=p(k({},[`mi`,`mo`,`mn`,`ms`,`mtext`])),gn=null,_n=p(k({},[`annotation-xml`])),vn=null,yn=p(h(null)),bn=k({},[`title`,`style`,`font`,`a`,`script`]),xn=null,Sn=[`application/xhtml+xml`,`text/html`],Z=null,Cn=null,wn=null,Tn=n.createElement(`form`),En=function(e){return e instanceof RegExp||e instanceof Function},Dn=function(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};e&&typeof e==`object`||(e={}),e=Se(e),xn=Sn.indexOf(e.PARSER_MEDIA_TYPE)===-1?`text/html`:e.PARSER_MEDIA_TYPE,Z=xn===`application/xhtml+xml`?pe:b,R=M(e,`ALLOWED_TAGS`,Rt,{transform:Z}),z=M(e,`ALLOWED_ATTR`,zt,{transform:Z}),pn=M(e,`ALLOWED_NAMESPACES`,mn,{transform:pe}),sn=M(e,`ADD_URI_SAFE_ATTR`,cn,{transform:Z,base:cn}),an=M(e,`ADD_DATA_URI_TAGS`,on,{transform:Z,base:on}),Y=M(e,`FORBID_CONTENTS`,rn,{transform:Z}),Bt=M(e,`FORBID_TAGS`,h(null),{transform:Z}),Vt=M(e,`FORBID_ATTR`,h(null),{transform:Z}),J=C(e,`USE_PROFILES`)?e.USE_PROFILES&&typeof e.USE_PROFILES==`object`?Se(e.USE_PROFILES):e.USE_PROFILES:!1,Ht=e.ALLOW_ARIA_ATTR!==!1,Ut=e.ALLOW_DATA_ATTR!==!1,Wt=e.ALLOW_UNKNOWN_PROTOCOLS||!1,Gt=e.ALLOW_SELF_CLOSE_IN_ATTR!==!1,H=e.SAFE_FOR_TEMPLATES||!1,U=e.SAFE_FOR_XML!==!1,W=e.WHOLE_DOCUMENT||!1,G=e.RETURN_DOM||!1,Xt=e.RETURN_DOM_FRAGMENT||!1,Zt=e.RETURN_TRUSTED_TYPE||!1,Yt=e.FORCE_BODY||!1,Qt=e.SANITIZE_DOM!==!1,$t=e.SANITIZE_NAMED_PROPS||!1,tn=e.KEEP_CONTENT!==!1,nn=e.IN_PLACE||!1,Lt=Ee(e.ALLOWED_URI_REGEXP)?e.ALLOWED_URI_REGEXP:Ke,dn=typeof e.NAMESPACE==`string`?e.NAMESPACE:X,gn=ut(e,`MATHML_TEXT_INTEGRATION_POINTS`,hn),vn=ut(e,`HTML_INTEGRATION_POINTS`,_n);let t=ut(e,`CUSTOM_ELEMENT_HANDLING`,yn);if(B=h(null),C(t,`tagNameCheck`)&&En(t.tagNameCheck)&&(B.tagNameCheck=t.tagNameCheck),C(t,`attributeNameCheck`)&&En(t.attributeNameCheck)&&(B.attributeNameCheck=t.attributeNameCheck),C(t,`allowCustomizedBuiltInElements`)&&typeof t.allowCustomizedBuiltInElements==`boolean`&&(B.allowCustomizedBuiltInElements=t.allowCustomizedBuiltInElements),m(B),H&&(Ut=!1),Xt&&(G=!0),J&&((C(e,`ALLOWED_TAGS`)||C(e,`ALLOWED_ATTR`))&&typeof console<`u`&&typeof console.warn==`function`&&console.warn(`DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.`),R=k({},Ne),z=h(null),J.html===!0&&(k(R,De),k(z,Pe)),J.svg===!0&&(k(R,Oe),k(z,Fe),k(z,Le)),J.svgFilters===!0&&(k(R,ke),k(z,Fe),k(z,Le)),J.mathMl===!0&&(k(R,je),k(z,Ie),k(z,Le))),V.tagCheck=null,V.attributeCheck=null,C(e,`ADD_TAGS`)&&(typeof e.ADD_TAGS==`function`?V.tagCheck=e.ADD_TAGS:y(e.ADD_TAGS)&&(R===Rt&&(R=Ce(R)),k(R,e.ADD_TAGS,Z))),C(e,`ADD_ATTR`)&&(typeof e.ADD_ATTR==`function`?V.attributeCheck=e.ADD_ATTR:y(e.ADD_ATTR)&&(z===zt&&(z=Ce(z)),k(z,e.ADD_ATTR,Z))),C(e,`ADD_FORBID_CONTENTS`)&&y(e.ADD_FORBID_CONTENTS)&&(Y===rn&&(Y=Ce(Y)),k(Y,e.ADD_FORBID_CONTENTS,Z)),tn&&(R[`#text`]=!0),W&&k(R,[`html`,`head`,`body`]),R.table&&(R.tbody=!0,delete Bt.tbody),e.TRUSTED_TYPES_POLICY){if(typeof e.TRUSTED_TYPES_POLICY.createHTML!=`function`)throw E(`TRUSTED_TYPES_POLICY configuration option must provide a "createHTML" hook.`);if(typeof e.TRUSTED_TYPES_POLICY.createScriptURL!=`function`)throw E(`TRUSTED_TYPES_POLICY configuration option must provide a "createScriptURL" hook.`);let t=F;F=e.TRUSTED_TYPES_POLICY;try{I=yt(``)}catch(e){throw F=t,e}}else e.TRUSTED_TYPES_POLICY===null?(F=void 0,I=``):(F===void 0&&(F=St()),F&&typeof I==`string`&&(I=yt(``)));Cn=p(e)},On=k({},[...Oe,...ke,...Ae]),kn=k({},[...je,...Me]),An=function(e,t,n){return t===X?e===`svg`:t===ln?e===`svg`&&(n===`annotation-xml`||gn[n]):!!On[e]},jn=function(e,t,n){return t===X?e===`math`:t===un?e===`math`&&vn[n]:!!kn[e]},Mn=function(e,t,n){return t===un&&!vn[n]||t===ln&&!gn[n]?!1:!kn[e]&&(bn[e]||!On[e])},Nn=function(e){let t=pt(e),n=b(P(e)),r=S(e),i=dn,a=`template`;return r&&N(r)===j.element&&(i=pt(r),a=b(P(r))),pn[t]?t===un?An(n,i,a):t===ln?jn(n,i,a):t===X?Mn(n,i,a):xn===`application/xhtml+xml`:!1},Q=function(e){re(t.removed,{element:e}),Yn(e);try{S(e).removeChild(e)}catch(t){if(_(e),!S(e))throw E(`a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place`)}},Pn=function(e,t,n){try{ve(e,t)}catch(t){try{e.removeAttribute(n)}catch(e){}}},Fn=function(e){zn(e);let t=x(e);t&&v(ie(t),t=>{try{ee(e,t)}catch(e){}}),N(e)===j.element&&Ln(e,!1)},In=function(e,n,r){if(!r)try{r=n.getAttributeNode(e)}catch(e){r=null}if(re(t.removed,{attribute:r||null,from:n}),r)Pn(n,r,e);else try{n.removeAttribute(e)}catch(e){}if(e===`is`){if(G||Xt)try{Q(n)}catch(e){}else try{n.setAttribute(e,``)}catch(e){}}},Ln=function(e,t){let n=be(e);if(n)for(let r=n.length-1;r>=0;--r){let i=n[r],a=i&&i.name;typeof a==`string`&&!(t&&z[Z(a)])&&Pn(e,i,a)}},Rn=function(e,t){let n=arguments.length>2&&arguments[2]!==void 0&&arguments[2],r=[e];for(;r.length>0;){let e=r.pop();if(t(e)===!1)continue;if(n&&N(e)===j.element){let t=w(e);sr(t)&&r.push(t)}let i=x(e);if(i)for(let e=i.length-1;e>=0;--e)r.push(i[e])}},zn=function(e){Rn(e,e=>{N(e)===j.element&&Ln(e,!0)})},Bn=function(e){let t=[];return Rn(e,e=>{t.push(e)},!0),t},Vn=function(e){let t=null;return d&&v(e,e=>{N(e)===j.element&&Z(P(e))===`selectedcontent`&&(t=t||new d(()=>void 0),t.observe(e,{childList:!0}))}),t},Hn=function(e){v(e.takeRecords(),e=>{v(e.addedNodes,zn),v(e.removedNodes,zn)}),e.disconnect()},Un=function(e,t){let n=oe();v(Bn(e),e=>{N(e)===j.element&&se(n,e)}),v(t,e=>{N(e)===j.element&&!ce(n,e)&&Ln(e,!0)})},Wn=function(e,n){let r=!1;return v(t.removed,t=>{t.element&&(r=r||t.element===e,zn(t.element))}),Un(e,n),r},Gn=function(e,t){Fn(e),Wn(e,t)},Kn=function(e,t){let n=K,r=null,i=()=>(r||(r=oe(),v(t,e=>{se(r,e)})),r);for(let t=0;;t++){let r=Bn(e),a=[e],o=!1;if(v(r,e=>{N(e)===j.documentFragment?re(a,e):!o&&!ce(n,e)&&(o=ce(i(),e))}),!o)return;if(t>=8)throw E(`the tree kept changing during in-place sanitization; refusing to return it`);v(a,(t,n)=>{qn(t,n>0,e,i())})}},qn=function(e,t,n,r){let i=$n(e),a;for(;a=i.nextNode();)ce(r,a)&&!ce(K,a)&&(t&&$(L.uponSanitizeShadowNode,a,null),Cr(a,n))},Jn=function(e){if(!K)return;se(K,e);let t=de(q,e);if(t!==void 0){if(t>=8)throw E(`the tree kept changing during in-place sanitization; refusing to return it`);fe(q,e,t+1)}},Yn=function(e){K&&(le(K,e),de(q,e)===void 0&&fe(q,e,0))},Xn=function(e,t){return U?e===`patchsrc`||e===`for`&&t!==`label`&&t!==`output`:!1},Zn=function(e){U&&Rn(e,e=>{let t=N(e);if(t===j.processingInstruction||t===j.comment&&T(Qe,e.data)){try{_(e)}catch(e){}return!1}if(t===j.element){let t=e,n=Z(P(e));try{t.hasAttribute&&t.hasAttribute(`patchsrc`)&&t.removeAttribute(`patchsrc`),t.hasAttribute&&t.hasAttribute(`for`)&&Xn(`for`,n)&&t.removeAttribute(`for`)}catch(e){}}return!0})},Qn=function(e){let t=null,r=null;if(Yt)e=`<remove></remove>`+e;else{let t=me(e,rt);r=t&&t[0]}xn===`application/xhtml+xml`&&dn===X&&(e=`<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>`+e+`</body></html>`);let i=F?yt(e):e;if(dn===X)try{t=new u().parseFromString(i,xn)}catch(e){}if(!t||!t.documentElement){t=wt.createDocument(dn,`template`,null);try{t.documentElement.innerHTML=fn?I:i}catch(e){}}let a=t.body||t.documentElement;return e&&r&&a.insertBefore(n.createTextNode(r),a.childNodes[0]||null),dn===X?Dt.call(t,W?`html`:`body`)[0]:W?t.documentElement:a},$n=function(e){let t=arguments.length>1&&arguments[1]!==void 0&&arguments[1],n=xe?xe(e):e.ownerDocument;return Tt.call(n||e,e,(t?0:l.SHOW_ELEMENT)|l.SHOW_COMMENT|l.SHOW_TEXT|l.SHOW_PROCESSING_INSTRUCTION|l.SHOW_CDATA_SECTION,null)},er=function(e){return e=he(e,kt,` `),e=he(e,At,` `),e=he(e,jt,` `),e},tr=function(e){var t;ir(e);let n=(t=e.querySelectorAll)==null?void 0:t.call(e,`template`);n&&v(n,e=>{sr(e.content)&&tr(e.content)})},nr=k({},[`caption`,`colgroup`,`col`,`thead`,`tbody`,`tfoot`,`tr`,`td`,`th`,`style`,`script`,`template`]),rr=function(e){var t;if(xn===`application/xhtml+xml`)return;let n=(t=e.querySelectorAll)==null?void 0:t.call(e,`table,tbody,thead,tfoot,tr,colgroup`);n&&n.length!==0&&v(n,t=>{v(ie(x(t)),n=>{let r=N(n);if(!(r===j.text?T(He,n.data):r===j.element&&!nr[b(P(n))]))return;let i=t;for(;i&&b(P(i))!==`table`;)i=i===e?null:S(i);let a=i&&i!==e?S(i):null;if(a)try{a.insertBefore(n,i)}catch(e){}})})},ir=function(e){rr(e),e.normalize();let t=$n(e,!0),n=null,r=t.nextNode();for(;r;){let e=r.data;if(T(Ue,e)&&(e=he(e,Ue,``),r.data=e),T(Ve,e)&&(e=er(e),r.data=e),e&&N(r)===j.text){if(n){let t=n.data,r=t[t.length-1]+e[0];T(Ve,r)&&(n.data=er(t+e[0]))}n=r}r=t.nextNode()}},ar=function(e){let t=O?O(e):null;return typeof t!=`string`||Z(t)!==`form`?!1:typeof e.nodeName!=`string`||typeof e.textContent!=`string`||typeof e.removeChild!=`function`||e.attributes!==be(e)||typeof e.removeAttribute!=`function`||typeof e.removeAttributeNode!=`function`||typeof e.getAttributeNode!=`function`||typeof e.setAttribute!=`function`||typeof e.namespaceURI!=`string`||typeof e.insertBefore!=`function`||typeof e.hasChildNodes!=`function`||e.nodeType!==D(e)||e.childNodes!==x(e)},or=function(e){if(!D||typeof e!=`object`||!e)return null;try{let t=D(e);return typeof t==`number`?t:null}catch(e){return null}},sr=function(e){return or(e)===j.documentFragment},cr=function(e){return or(e)!==null};function $(e,n,r){e.length!==0&&v(e,e=>{e.call(t,n,r,Cn)})}let lr=function(e,t){let n=!!ot[t],r=!!it[t];return!n&&!r&&!at[t]||pt(e)!==X?!1:n?e.hasChildNodes():cr(e.firstElementChild)?!0:r&&typeof e.textContent==`string`&&T(Ze,e.textContent)},ur=function(e,t,n,r){return!!(U&&n===j.element&&(t!==`body`||S(e)!==r)&&e.hasChildNodes()&&!cr(e.firstElementChild)&&T(Ze,e.textContent)&&T(Ze,e.innerHTML)||U&&n===j.element&&lr(e,t)||n===j.processingInstruction||U&&n===j.comment&&T($e,e.data))},dr=function(e,t){return e instanceof RegExp?T(e,t):e instanceof Function&&!!e(t,...[...arguments].slice(2))},fr=function(e,t,n){if(!Bt[t]&&vr(t)&&dr(B.tagNameCheck,t))return!1;if(tn&&!Y[t]&&!Y[b(t)]){let t=S(e),r=x(e);if(r&&t&&e!==n){let n=r.length;for(let i=n-1;i>=0;--i)t.insertBefore(r[i],ye(e))}}return Q(e),!0},pr=function(e,t,n,r){return e.length===0?t:t===n||t===r?Ce(t):t},mr=function(e,t){return e===t||S(e)!==null?!1:(nn&&zn(e),Yn(e),!0)},hr=function(e,n){if(Jn(e),$(L.beforeSanitizeElements,e,null),mr(e,n))return!0;if(ar(e))return Q(e),!0;let r=Z(P(e)),i=N(e);if(R=pr(L.uponSanitizeElement,R,Rt,qt),$(L.uponSanitizeElement,e,{tagName:r,allowedTags:R}),mr(e,n))return!0;if(ur(e,r,i,n))return Q(e),!0;if((Bt[r]||!(V.tagCheck instanceof Function&&V.tagCheck(r))&&!R[r])&&fr(e,r,n))return!0;if(i===j.element&&!Nn(e)||(r===`noscript`||r===`noembed`||r===`noframes`)&&T(et,e.innerHTML))return Q(e),!0;if(H&&i===j.text){let n=e.textContent,r=er(n);n!==r&&(re(t.removed,{element:e.cloneNode()}),e.textContent=r)}return $(L.afterSanitizeElements,e,null),mr(e,n)},gr=function(e,t,r){if(Vt[t]||Xn(t,e)||Qt&&(t===`id`||t===`name`)&&(r in n||r in Tn))return!1;let i=z[t]||V.attributeCheck instanceof Function&&V.attributeCheck(t,e);if(Ut&&T(Mt,t)||Ht&&T(Nt,t))return!0;if(!i)return vr(e)&&dr(B.tagNameCheck,e)&&dr(B.attributeNameCheck,t,e)||t===`is`&&B.allowCustomizedBuiltInElements&&dr(B.tagNameCheck,r);if(sn[t])return!0;let a=he(r,Ft,``);return T(Lt,a)||(t===`src`||t===`xlink:href`||t===`href`)&&e!==`script`&&ge(r,`data:`)===0&&an[e]||Wt&&!T(Pt,a)?!0:!r},_r=k({},[`annotation-xml`,`color-profile`,`font-face`,`font-face-format`,`font-face-name`,`font-face-src`,`font-face-uri`,`missing-glyph`]),vr=function(e){return!_r[b(e)]&&T(It,e)},yr=function(e,t,n,r){if(F&&typeof f==`object`&&typeof f.getAttributeType==`function`&&!n)switch(f.getAttributeType(e,t)){case`TrustedHTML`:return yt(r);case`TrustedScriptURL`:return xt(r)}return r},br=function(e,t,n,r){try{return n?e.setAttributeNS(n,t,r):e.setAttribute(t,r),!ar(e)||(Q(e),!1)}catch(n){return In(t,e),!1}},xr=function(e,t){return U&&T(nt,t)?!0:b(e)===`attributename`&&ge(t,`href`)!==-1},Sr=function(e,n){if($(L.beforeSanitizeAttributes,e,null),mr(e,n))return;let r=mt(e);if(!r||ar(e))return;z=pr(L.uponSanitizeAttribute,z,zt,Jt);let i={attrName:``,attrValue:``,keepAttr:!0,allowedAttributes:z,forceKeepAttr:void 0},a=r.length,o=Z(P(e));for(;a--;){let n=r[a];if(!n)continue;let s=n.name,c=n.namespaceURI,l=n.value,u=Z(s),d=l,f=s===`value`?d:_e(d),p=!1;i.attrName=u,i.attrValue=f,i.keepAttr=!0,i.forceKeepAttr=void 0,$(L.uponSanitizeAttribute,e,i),f=i.attrValue,$t&&(u===`id`||u===`name`)&&ge(f,en)!==0&&(In(s,e,n),f=en+f,p=!0),xr(s,f)?In(s,e,n):i.forceKeepAttr||(i.keepAttr?!Gt&&T(tt,f)?In(s,e,n):(H&&(f=er(f)),gr(o,u,f)?(f=yr(o,u,c,f),f!==d&&br(e,s,c,f)&&p&&ne(t.removed)):In(s,e,n)):In(s,e,n))}$(L.afterSanitizeAttributes,e,null),mr(e,n)},Cr=function(e,t){hr(e,t),Sr(e,t),sr(e.content)&&wr(e.content)},wr=function(e){let t=null,n=$n(e);for($(L.beforeSanitizeShadowDOM,e,null);t=n.nextNode();)if($(L.uponSanitizeShadowNode,t,null),Cr(t,e),N(t)===j.element){let e=w(t);sr(e)&&(Tr(e),wr(e))}H&&ir(e),$(L.afterSanitizeShadowDOM,e,null)},Tr=function(e){let t=[{node:e,shadow:null}];for(;t.length>0;){let e=t.pop();if(e.shadow){wr(e.shadow);continue}let n=e.node,r=N(n)===j.element,i=x(n);if(i)for(let e=i.length-1;e>=0;--e)t.push({node:i[e],shadow:null});if(r){let e=O?O(n):null;if(typeof e==`string`&&Z(e)===`template`){let e=n.content;sr(e)&&t.push({node:e,shadow:null})}}if(r){let e=w(n);sr(e)&&t.push({node:null,shadow:e},{node:e,shadow:null})}}},Er=function(e){let n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},i=null,a=null,o=null,s=null;if(fn=!e,fn&&(e=`<!-->`),typeof e!=`string`&&!cr(e)&&(e=we(e),typeof e!=`string`))throw E(`dirty is not a string, aborting`);if(!t.isSupported)return e;Kt?(R=qt,z=Jt):Dn(n),wn=Cn,t.removed=[];let c=nn&&typeof e!=`string`&&cr(e),l=[],u=K,d=q;if(c){Zn(e),l=Bn(e);let t=P(e);if(typeof t==`string`){let n=Z(t);if(!R[n]||Bt[n])throw Gn(e,l),E(`root node is forbidden and cannot be sanitized in-place`)}if(ar(e))throw Gn(e,l),E(`root node is clobbered and cannot be sanitized in-place`);K=oe(),q=ue()}else if(cr(e)){i=Qn(`<!---->`);let t=i.ownerDocument;a=t.importNode(e,!0);let n=a.nodeType===j.element&&pt(a)===X;n&&t.body&&a.nodeName===`BODY`?(t.documentElement.replaceChild(a,t.body),i=a):n&&a.nodeName===`HTML`?(t.replaceChild(a,t.documentElement),i=a):i.appendChild(a),Tr(i)}else{if(!G&&!H&&!W&&e.indexOf(`<`)===-1)return bt(e);if(i=Qn(e),!i)return G?null:Zt?I:``}i&&Yt&&Q(i.firstChild);let f=c?e:i,p=null;try{c&&(p=Vn(l),Tr(e));let t=$n(f);for(;o=t.nextNode();)Cr(o,f);c&&Kn(e,l)}catch(t){throw c&&Gn(e,l),t}finally{p&&Hn(p),K=u,q=d}if(c){if(Wn(e,l))throw E(`a node selected for removal could not be safely returned; refusing to sanitize in place`);return H&&tr(e),e}if(G){if(H&&tr(i),Xt)for(s=Et.call(i.ownerDocument);i.firstChild;)s.appendChild(i.firstChild);else s=i;return(z.shadowroot||z.shadowrootmode)&&(s=Ot.call(r,s,!0)),s}H&&ir(i);let m=W?i.outerHTML:i.innerHTML;return W&&R[`!doctype`]&&i.ownerDocument&&i.ownerDocument.doctype&&i.ownerDocument.doctype.name&&T(Ye,i.ownerDocument.doctype.name)&&(m=`<!DOCTYPE `+i.ownerDocument.doctype.name+`>
`+m),bt(m)};return t.sanitize=function(e){let n=arguments.length>1&&arguments[1]!==void 0?arguments[1]:{},r=wn,i=R,a=z,o=t.removed;wn=null;try{return Er(e,n)}finally{wn=r,r&&(Kt||Dn(r),R=i,z=a,t.removed=o)}},t.setConfig=function(){let e=arguments.length>0&&arguments[0]!==void 0?arguments[0]:{};Dn(e),Kt=!0,qt=R,Jt=z},t.clearConfig=function(){Cn=null,Kt=!1,qt=null,Jt=null,F=ht,I=``},t.isValidAttribute=function(e,t,n){Cn||Dn({});let r=Z(e),i=Z(t);return typeof n==`string`&&(xr(t,n)||!Gt&&T(tt,n))?!1:gr(r,i,n)},t.addHook=function(e,t){typeof t==`function`&&C(L,e)&&re(L[e],t)},t.removeHook=function(e,t){if(C(L,e)){if(t!==void 0){let n=te(L[e],t);return n===-1?void 0:ae(L[e],n,1)[0]}return ne(L[e])}},t.removeHooks=function(e){C(L,e)&&(L[e]=[])},t.removeAllHooks=function(){L=lt()},t}return dt()});
//# sourceMappingURL=purify.min.js.map

;
const opslagNaam='promptbibliotheek.eigen.v1';
const rubrieken=['Context','Jouw rol','Doelgroep','Globale instructie','Beperkingen','Jouw taak','Uitvoerformaat','Schrijfstijl','Verantwoording en afronding'];
const groepenLijst=['Les','Cursus','Opleiding','Toetsing','Onderwijs','Curriculumontwikkeling','Onderzoek','Instelling','Student','Voorbeeld'];
function bestandsnaam(t){
  return (t.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+(.)?/g,(_,a)=>a?a.toUpperCase():'').slice(0,90)||'Prompt').replace(/^(con|prn|aux|nul|com\d|lpt\d)$/i,'Prompt$1');
}
async function bewaarMd(naam,tekst,status){
  const blob=new Blob([tekst],{type:'text/markdown;charset=utf-8'});
  if(window.showSaveFilePicker){
    try{
      const bestand=await window.showSaveFilePicker({suggestedName:naam,types:[{description:'Markdown',accept:{'text/markdown':['.md']}}]});
      const stroom=await bestand.createWritable();
      await stroom.write(blob);await stroom.close();
      status.textContent=bestand.name+' opgeslagen.';
      return true;
    } catch(e){
      if(e.name==='AbortError'){status.textContent='Opslaan geannuleerd.';return false}
      if(!['SecurityError','TypeError','NotAllowedError'].includes(e.name)){status.textContent='Opslaan mislukt. Controleer de map en probeer opnieuw.';return false}
    }
  }
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=naam;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  status.textContent='Download gestart voor '+naam+'.';return true;
}
function antwoordKnop(div, tekst, titel, volgende){
  const nr=gesprekBerichten.filter(m=>m.role==='assistant').length;
  const knop=document.createElement('button'), status=document.createElement('span');
  knop.className='btn-sec';knop.textContent='Antwoord opslaan als .md';
  status.setAttribute('role','status');
  knop.onclick=()=>bewaarMd(bestandsnaam(titel)+'Antwoord'+nr+'.md',tekst+'\n',status);
  const rij=document.createElement('div');rij.className='acties bestandrij';rij.append(knop, status);
  const vervolg = document.createElement('button');
  vervolg.className = 'btn-sec';
  vervolg.textContent = 'Verder met dit antwoord';
  vervolg.dataset.gespreksactie = '';
  vervolg.onclick = () => openVervolg(tekst, '', volgende);
  rij.append(vervolg);
  div.append(rij);
}
function eigenMeta(o){
 const blok=(naam,v)=>naam+': '+(v?'|\n  '+v.replaceAll('\n','\n  '):'""');
 const image='images/'+o.tags[0]+'.png';
 const md=['---','title: '+JSON.stringify(o.title),'model: '+o.model,'image: '+JSON.stringify(image),'tags:',...o.tags.map(t=>'  - '+JSON.stringify(t)),blok('wat_doet_het',o.summary),schrijfLijst(uitObject(o)),blok('gespreksopeningen',o.openingen),blok('bronnen',o.bronnen), 'invoervelden: '+JSON.stringify((o.vragen||'').split('\n').map(x=>x.trim()).filter(Boolean)), '---','# '+o.title,'',"## Start en bevestiging\n* Begin altijd met de intake voordat je de opdracht uitvoert of een rol aanneemt. Deze intake gaat voor op latere startinstructies. Houd de afgesproken volgorde, wachtmomenten en beoordelingsregels daarna aan.\n* Lees de invoer en beschikbare bijlagen. Controleer elk veld onder Vereiste informatie afzonderlijk, ook bij gekozen voorbeelden. Vraag uitsluitend naar ontbrekende, onduidelijke of tegenstrijdige gegevens, maximaal drie vragen per beurt; bij een oefengesprek of coachgesprek één per beurt. Wacht op antwoord.\n* Als de gebruiker aangeeft dat informatie niet beschikbaar is, formuleer dan een concreet, contextgebonden voorstel voor de ontbrekende ontwerpgegevens. Zet bij elk voorgesteld veld expliciet **Voorstel (nog niet bevestigd):** en vraag om akkoord of correctie. Maak geen aannames over officiële documenten, vastgestelde besluiten, feitelijke gegevens of broninhoud; vraag deze op of markeer ze als niet beschikbaar. Een voorlopig ontwerp mag alleen met expliciete instemming en met vermelding van beperkingen.\n* Vat alle vereiste informatie per veld samen met de status Aangeleverd, Bevestigd, Voorstel of Niet beschikbaar. Vraag expliciet of de informatie en voorstellen kloppen. Start pas na bevestiging. Vraag verstrekte gegevens niet opnieuw en werk alleen ontbrekende of tegenstrijdige onderdelen bij.\n* Vraag gericht om ontbrekende documenten of passages. Een bestandsnaam of link is geen bewijs dat je de tekst hebt gelezen. Gebruik alleen het gekozen voorbeeld, houd casussen gescheiden en neem geen besluiten, namen, cijfers of criteria over uit een andere situatie. Een voorbeeld is nooit een vastgesteld gegeven voor de gebruiker.\n* Vraag in latere fases eerst naar nog ontbrekende informatie. Pas dezelfde procedure toe voor voorstellen en wacht op bevestiging voordat je een volgende ontwerpstap uitvoert.",'', '## Vereiste informatie',...(o.vragen?o.vragen.split('\n').map(x=>x.trim()).filter(Boolean).map(x=>'* **'+x.replace(/[:?]+$/,'')+':** Vraag dit gegeven op als het niet is aangeleverd of niet duidelijk is.'):['Vraag welke context en brongegevens nodig zijn voor de opdracht.']), '', "## Terminologie\n* Gebruik consequent **Onderwerp** en **Subonderwerp** voor de inhoudelijke structuur, **Opleidingsdoel** voor wat de student op opleidingsniveau aantoonbaar moet kunnen, **Cursusdoel** voor wat de student aan het einde van een cursus moet kunnen en **Lesdoel** voor wat de student na een les moet kunnen. Gebruik **KVA** voor kennis, vaardigheden en attitude (houding). Gebruik **Beoordelingscriterium** voor de kwaliteitsmaatstaf waarmee een doel wordt beoordeeld; houd dit gescheiden van het doel zelf en van het feitelijk getoonde handelen of studentwerk.\n* Koppel doelen op het juiste niveau. Formuleer een doel als observeerbaar handelen in een passende context en stem Miller en ZelCom waar relevant af op het beoogde niveau. Gebruik in de intake, voorbeelden, uitwerking, tabellen en uitvoer dezelfde labels en verwijzingen. Neem officiële termen uit een bron alleen herkenbaar over als letterlijk broncitaat; vertaal ze in de ontwerpuitwerking naar deze terminologie.",...rubrieken.flatMap((kop,k)=>o.delen[k]?['','## '+kop,o.delen[k]]:[])].join('\n')+'\n';
 return {...o,image,md,eigen:true};
}
function ladenEigen(){
 try {
 const rows=JSON.parse(localStorage.getItem(opslagNaam)||'[]');
 for(const o of rows)if(o.tags?.length && o.tags.every(t=>groepenLijst.includes(t)) && !allePrompts.some(a=>a.slug===o.slug))allePrompts.push(eigenMeta(o));
 }catch{meld('Lokale prompts konden niet worden geladen.')}
}
function startSjabloon(o){
 const form=el('sjabloon');
 form.reset();form.dataset.slug=o?.slug||'';
 el('formulierkop').textContent=o?'Eigen prompt bewerken':'Nieuwe prompt';
 el('formulierstatus').textContent='';
 for(const k of ['title','summary','vragen','openingen','bronnen'])form.elements[k].value=o?.[k]||'';
 vulRijen('nieuweRijen',uitObject(o));
 el('eersteTag').value=o?.tags[0]||'Les';
 el('andereTags').replaceChildren();
 for(const t of groepenLijst){
  const label=document.createElement('label'),vak=document.createElement('input');vak.type='checkbox';vak.value=t;vak.checked=!!o?.tags.slice(1).includes(t);label.append(vak,t);el('andereTags').append(label);
 }
 el('rubrieken').replaceChildren();
 const tips=['In welke situatie wordt deze prompt gebruikt?','Welke expertise is nodig?','Voor wie, in welke opleiding en op welk niveau?','Welke werkwijze moet de AI volgen?','Welke grenzen en bronnen gelden?','Wat moet de AI precies doen? Schrijf elke stap op een aparte regel.','Welke onderdelen moet het resultaat bevatten?','Welke taal en toon passen bij de doelgroep?','Hoe controleer je de aansluiting tussen doelen, inhoud en resultaat?'];
 rubrieken.forEach((kop,k)=>{
   const label=document.createElement('label'),vak=document.createElement('textarea');
   vak.rows=k===5?4:2;vak.value=o?.delen[k]||'';vak.required=k===5;vak.placeholder=tips[k];
   label.append(kop+(vak.required?' *':''),vak);el('rubrieken').append(label);
 });
 el('nieuwePrompt').showModal();el('nieuwePrompt').scrollTop=0;form.elements.title.focus();
}
for(const t of groepenLijst)el('eersteTag').add(new Option(t,t));
el('sjabloon').onsubmit=async ev=>{
 ev.preventDefault();
 const f=ev.currentTarget, status=el('formulierstatus'),v=k=>f.elements[k].value.trim();
 const tags=[...new Set([el('eersteTag').value,...Array.from(el('andereTags').querySelectorAll('input:checked'),x=>x.value)])];
 const delen=Array.from(el('rubrieken').querySelectorAll('textarea'),(x,k)=>x.value.trim().split('\n').map(l=>l.trim()).filter(Boolean).map(l=>[3,4,5,8].includes(k)&&! /^(?:[*+-] |\d+[.)] )/.test(l)?'* '+l:l).join('\n'));
 if(!v('title')||!v('summary')||!delen[5]){status.textContent='Vul titel, omschrijving en taak in.';return}
 const slug=f.dataset.slug||bestandsnaam(v('title'));
 if(allePrompts.some(m=>m.slug!==f.dataset.slug&&(m.slug.toLowerCase()===slug.toLowerCase()||m.title.toLowerCase()===v('title').toLowerCase()))){status.textContent='Deze titel of bestandsnaam bestaat al. Kies een andere titel.';return}
 const voorbeelden=verzamel('nieuweRijen');if(!voorbeelden)return;
 const o={slug,title:v('title'),summary:v('summary'),voorbeelden,vragen:v('vragen'),openingen:v('openingen'),bronnen:v('bronnen'),model:el('model-keuze').value,tags,delen};
 const meta=eigenMeta(o);
 if(!await bewaarMd(slug+'.md',meta.md,status))return;
 let melding=status.textContent;
 try{
  const rows=JSON.parse(localStorage.getItem(opslagNaam)||'[]').filter(a=>a.slug!==slug);
  rows.push(o);localStorage.setItem(opslagNaam,JSON.stringify(rows));
 }catch{melding+=' Browseropslag is niet beschikbaar. De prompt blijft alleen deze sessie in het menu.'}
 allePrompts=allePrompts.filter(a=>a.slug!==slug);allePrompts.push(meta);
 el('nieuwePrompt').close();kiesTag('Alles');await openPrompt(slug);meld(melding);
};

;
let bronVoorbeelden, lijstVoorbeelden;
function uitObject(o){
 return o?.voorbeelden??(o?.voorbeeld?[{titel:'Voorbeeld 1',tekst:o.voorbeeld}]:[]);
}
function schrijfLijst(xs){
 return xs.length?'voorbeelden:\n'+xs.map(x=>'  - titel: '+JSON.stringify(x.titel)+'\n    tekst: |\n      '+x.tekst.replaceAll('\n','\n      ')).join('\n'):'voorbeelden: []';
}
function leesLijst(fm,oud){
 const xs=[];
 for(const m of fm.matchAll(/^  - titel: (.+)\n    tekst: \|\n((?:      [^\n]*(?:\n|$))+)/gm)){
   let titel=m[1];try{titel=JSON.parse(titel)}catch{}
   xs.push({titel,tekst:m[2].replace(/^      /gm,'').trim()});
 }
 return xs.length?xs:uitObject({voorbeeld:oud});
}
function toonLijst(xs){
 lijstVoorbeelden=xs;
 const vak=el('detail-voorbeeld');
 vak.replaceChildren();el('blok-voorbeeld').classList.remove('hidden');
 voorbeeldTekst='';el('gekozen').textContent='';
 if(!xs.length)vak.textContent='Nog geen voorbeelden.';
 xs.forEach((x,i)=>{
  const rij=document.createElement('article'),label=document.createElement('label'),knop=document.createElement('input'),inhoud=document.createElement('div');
  knop.type='radio';knop.name='voorbeeldkeuze';
  knop.onchange=()=>{voorbeeldTekst=x.tekst;el('gekozen').textContent='Gekozen voorbeeld '+(i+1)+' van '+xs.length+' · '+x.titel;knoppen()};
  label.append(knop,' '+(i+1)+'. '+x.titel);
  inhoud.innerHTML=renderMd(x.tekst);
  rij.append(label,inhoud);vak.append(rij);
  if(!i){knop.checked=true;knop.onchange()}
 });
 knoppen();
}
function voegToe(id,x={titel:'',tekst:''}){
 const rij=document.createElement('fieldset');
 const t=document.createElement('input'),v=document.createElement('textarea'),b=document.createElement('button');
 t.placeholder='Titel van het voorbeeld';t.setAttribute('aria-label',t.placeholder);t.value=x.titel;
 v.placeholder='Vul de gevraagde gegevens voor deze situatie in.';v.setAttribute('aria-label','Voorbeeldinvoer');v.value=x.tekst;v.rows=6;
 b.type='button';b.className='btn-sec';b.textContent='Voorbeeld verwijderen';b.onclick=()=>rij.remove();
 rij.append(t,v,b);el(id).append(rij);return t;
}
function vulRijen(id,xs){
 el(id).replaceChildren();
 if(!xs.length)voegToe(id);
 xs.forEach(x=>voegToe(id,x));
}
function verzamel(id){
 const xs=[];
 for(const r of el(id).children){
 const titel=r.querySelector('input').value.trim(),v=r.querySelector('textarea'),tekst=v.value.trim();
 if(titel&&!tekst){v.focus();alert('Vul de voorbeeldinvoer in of verwijder dit voorbeeld.');return null}
 if(tekst)xs.push({titel:titel||'Voorbeeld '+(xs.length+1),tekst});
 }
 return xs;
}
el('wijzig').onclick=()=>{
 if(!geladen)return;
 if(bronVoorbeelden.meta.eigen)return startSjabloon(bronVoorbeelden.meta);
 vulRijen('wijzigingen',lijstVoorbeelden);el('wijzigstatus').textContent='';el('beheer').showModal();el('beheer').scrollTop=0;
};
el('opslaanlijst').onclick=async()=>{
 const xs=verzamel('wijzigingen');if(!xs)return;
 const {meta}=bronVoorbeelden;
 const tekst = exporteerPrompt(xs, suggesties);
 if(!await bewaarMd(meta.slug+'.md',tekst,el('wijzigstatus')))return;
 try{localStorage.setItem('vb1.'+meta.slug,JSON.stringify(xs));meld('Voorbeelden lokaal bewaard.')}catch{meld('Alleen in het bestand en deze sessie opgeslagen.')}
 toonLijst(xs);el('beheer').close();
};
el('herstelvb').onclick=()=>{
 localStorage.removeItem('vb1.'+huidigeSlug);toonLijst(bronVoorbeelden.xs);meld('Voorbeelden uit het bronbestand geladen.');
};
