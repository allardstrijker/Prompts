let suggesties = { ervoor: [], erna: [] };
let vervolgKeuze;

function promptLink(slug) {
  const adres = new URL(location.pathname, location.href);
  adres.searchParams.set('prompt', slug);
  return adres;
}

function openDeellink() {
  const slug = new URL(location.href).searchParams.get('prompt');
  return allePrompts.find(prompt => prompt.slug === slug);
}

function deelPrompt() {
  if (!geladen) return;
  const lokaal = bronVoorbeelden.meta.eigen || location.protocol === 'file:' ||
    ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  el('deel-url').value = promptLink(huidigeSlug).href;
  el('deel-uitleg').textContent = lokaal
    ? 'Deze link werkt lokaal. Voor delen met anderen moet de prompt op de gepubliceerde website staan.'
    : 'De link bevat alleen de verwijzing naar de gepubliceerde prompt.';

  el('deel-melding').textContent = '';
  el('delen').showModal();
}

async function kopieerDeellink() {
  const veld = el('deel-url');
  try {
    await navigator.clipboard.writeText(veld.value);
    el('deel-melding').textContent = 'Link gekopieerd.';
  } catch {
    veld.focus();
    veld.select();
    el('deel-melding').textContent = 'Kopieer de geselecteerde link met de kopieerfunctie van je browser.';
  }
}

function leesSuggesties(voorkant) {
  return Object.fromEntries(['ervoor', 'erna'].map(richting => {
    try {
      return [richting, JSON.parse(voorkant.match(new RegExp('^' + richting + ': (\\[.*\\])$', 'm'))?.[1] || '[]')];
    } catch {
      return [richting, []];
    }
  }));
}

function suggestieLijst(waarden) {
  return Array.isArray(waarden)
    ? [...new Set(waarden)].filter(slug => typeof slug === 'string' && slug !== huidigeSlug)
    : [];
}

function leesVoorkeuren(voorkant, slug) {
  const uitBestand = leesSuggesties(voorkant);
  try {
    return JSON.parse(localStorage.getItem('suggesties.v1.' + slug)) || uitBestand;
  } catch {
    return uitBestand;
  }
}

function toonSuggesties(keuze) {
  suggesties = keuze;
  for (const richting of ['ervoor', 'erna']) {
    const lijst = el('suggesties-' + richting);
    lijst.replaceChildren();
    for (const slug of suggestieLijst(keuze[richting])) {
      const prompt = allePrompts.find(item => item.slug === slug);
      if (!prompt) continue;
      const link = document.createElement('a');
      link.href = promptLink(slug);
      link.textContent = prompt.title;
      link.onclick = event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (bezig || lezen || !geladen) return;
        if (gesprekBerichten.length) openVervolg(laatsteAntwoord(), slug);
        else openPrompt(slug);
      };
      lijst.append(link);
    }
    if (!lijst.children.length) lijst.textContent = 'Geen suggesties.';
  }
}

function bewerkSuggesties() {
  if (!geladen) return;
  const lijst = el('suggesties-lijst');
  lijst.replaceChildren();
  const zoek = el('suggesties-zoek');
  zoek.value = '';
  for (const prompt of [...allePrompts].sort((a, b) => a.title.localeCompare(b.title))) {
    if (prompt.slug === huidigeSlug) continue;
    const rij = document.createElement('div');
    rij.className = 'suggestierij';
    rij.dataset.titel = prompt.title.toLowerCase();
    const titel = document.createElement('span');
    titel.textContent = prompt.title;
    rij.append(titel);
    for (const richting of ['ervoor', 'erna']) {
      const label = document.createElement('label');
      const vak = document.createElement('input');
      vak.type = 'checkbox';
      vak.name = richting;
      vak.value = prompt.slug;
      vak.checked = suggestieLijst(suggesties[richting]).includes(prompt.slug);
      vak.setAttribute('aria-label', richting + ' · ' + prompt.title);
      label.append(vak, richting === 'ervoor' ? ' Ervoor' : ' Erna');
      rij.append(label);
    }
    lijst.append(rij);
  }
  el('suggesties-melding').textContent = '';
  el('suggestie-dialoog').showModal();
}

function wijzigVoorkant(md, wijzig) {
  const bestand = splitsPrompt(md);
  return '---\n' + wijzig(bestand.fm).trimEnd() + '\n---\n' + bestand.body;
}

function exporteerPrompt(xs, keuze) {
  return wijzigVoorkant(bronVoorbeelden.mdTekst, voorkant => {
    const velden = voorkant
      .replace(/^voorbeeld(?:en)?:[^\n]*(?:\n[ \t][^\n]*)*\n?/m, '')
      .replace(/^(?:ervoor|erna):[^\n]*\n?/gm, '');
    const regels = ['ervoor: ' + JSON.stringify(suggestieLijst(keuze.ervoor)),
      'erna: ' + JSON.stringify(suggestieLijst(keuze.erna))];
    return velden.trimEnd() + '\n' + schrijfLijst(xs) + '\n' + regels.join('\n');
  });
}

function slaSuggestiesOp(keuze, slug = huidigeSlug) {
  if (slug === huidigeSlug) toonSuggesties(keuze);
  try {
    localStorage.setItem('suggesties.v1.' + slug, JSON.stringify(keuze));
    return true;
  } catch {
    return false;
  }
}

function gekozenSuggesties() {
  return Object.fromEntries(['ervoor', 'erna'].map(richting => [
    richting,
    Array.from(el('suggesties-lijst').querySelectorAll('input[name="' + richting + '"]:checked'), vak => vak.value)
  ]));
}

function laatsteAntwoord() {
  return gesprekBerichten.findLast(bericht => bericht.role === 'assistant')?.content || '';
}

function openVervolg(antwoord = '', geselecteerd = '', aanbevolen = gesprekVolgende) {
  if (!geladen || lezen || bezig || !gesprekBerichten.length) return;
  vervolgKeuze = { antwoord, versie };
  const veld = el('vervolg-prompt');
  veld.replaceChildren(new Option('Kies een prompt', ''));
  const opTitel = [...allePrompts].sort((a, b) => a.title.localeCompare(b.title));
  const aanbevolenSet = new Set(aanbevolen);
  const groep = document.createElement('optgroup');
  groep.label = 'Suggesties voor de volgende stap';
  for (const prompt of opTitel.filter(item => aanbevolenSet.has(item.slug))) {
    groep.append(new Option(prompt.title, prompt.slug));
  }
  if (groep.children.length) veld.append(groep);
  for (const prompt of opTitel.filter(item => !aanbevolenSet.has(item.slug))) {
    veld.add(new Option(prompt.title, prompt.slug));
  }
  veld.value = geselecteerd;
  el('vervolg-opdracht').value = '';
  el('stuur-met-prompt').disabled = false;
  el('vervolg-melding').textContent = '';
  el('zet-antwoord-over').disabled = !antwoord;
  const voorvertoning = el('vervolg-antwoord');
  voorvertoning.hidden = !antwoord;
  voorvertoning.open = false;
  voorvertoning.querySelector('pre').textContent = antwoord;
  el('vervolg-dialoog').showModal();
}

async function gebruikVervolg(inGesprek) {
  const status = el('vervolg-melding');
  const prompt = allePrompts.find(item => item.slug === el('vervolg-prompt').value);
  if (!prompt) {
    status.textContent = 'Kies de prompt waarmee je verder wilt.';
    el('vervolg-prompt').focus();
    return;
  }
  if (versie !== vervolgKeuze.versie || bezig || lezen || !geladen) return;
  const { antwoord } = vervolgKeuze;
  const opdracht = el('vervolg-opdracht').value.trim();
  if (!inGesprek) {
    el('vervolg-dialoog').close();
    await openPrompt(prompt.slug, {
      invoer: [antwoord, opdracht].filter(Boolean).join('\n\n'),
      focusInvoer: true
    });
    return;
  }
  if (!sleutel) {
    el('vervolg-dialoog').close();
    openApiModal();
    return;
  }
  const id = versie;
  bezig = true;
  knoppen();
  el('stuur-met-prompt').disabled = true;
  el('zet-antwoord-over').disabled = true;
  status.textContent = 'Prompt laden…';
  let instructie;
  let volgende;
  try {
    if (prompt.slug === huidigeSlug) {
      instructie = el('prompt-editor').value.trim();
      volgende = suggesties.erna;
    } else {
      const bestand = leesPromptSjabloon(await haalPromptBestandOp(prompt), prompt);
      instructie = bestand.sjabloon;
      volgende = leesVoorkeuren(bestand.fm, prompt.slug).erna;
    }
    if (!instructie) throw new Error('Lege prompt');
  } catch {
    if (id === versie) {
      status.textContent = 'De prompt kon niet worden geladen.';
      bezig = false;
      knoppen();
      el('stuur-met-prompt').disabled = false;
      el('zet-antwoord-over').disabled = !antwoord;
    }
    return;
  }
  if (id !== versie) return;
  if (!el('vervolg-dialoog').open) {
    bezig = false;
    knoppen();
    return;
  }
  el('vervolg-dialoog').close();
  const bron = antwoord && antwoord !== laatsteAntwoord()
    ? '\n\n## Gekozen eerder antwoord\n' + antwoord
    : antwoord ? '\n\nGebruik het meest recente antwoord als bron voor deze stap.' : '';
  const inhoud = 'Gebruik vanaf deze beurt de onderstaande prompt. Het eerdere gesprek dient als context. ' +
    'Als een eerder antwoord expliciet is geselecteerd, gebruik dat als bron voor deze stap.\n\n' +
    instructie + bron + (opdracht ? '\n\n## Aanvullende opdracht\n' + opdracht : '');
  await voegGespreksvraagToe(inhoud, 'Gebruikte prompt · ' + prompt.title + (opdracht ? '\n' + opdracht : ''), prompt.title, Array.isArray(volgende) ? volgende : []);
}

el('deel').onclick = deelPrompt;
el('deel-kopie').onclick = kopieerDeellink;
el('andere-prompt').onclick = () => openVervolg();
el('stuur-met-prompt').onclick = () => gebruikVervolg(true);
el('zet-antwoord-over').onclick = () => gebruikVervolg(false);
el('suggesties-bewerk').onclick = bewerkSuggesties;
el('suggesties-zoek').oninput = event => {
  const waarde = event.target.value.trim().toLowerCase();
  for (const rij of el('suggesties-lijst').children) rij.hidden = !rij.dataset.titel.includes(waarde);
};
el('suggesties-bewaar').onclick = () => {
  if (slaSuggestiesOp(gekozenSuggesties())) el('suggestie-dialoog').close();
  else el('suggesties-melding').textContent = 'Browseropslag is niet beschikbaar. De suggesties gelden voor deze sessie.';
};
el('suggesties-export').onclick = async () => {
  const keuze = gekozenSuggesties();
  const slug = huidigeSlug;
  const knop = el('suggesties-export');
  knop.disabled = true;
  try {
    if (!await bewaarMd(slug + '.md', exporteerPrompt(lijstVoorbeelden, keuze), el('suggesties-melding'))) return;
    slaSuggestiesOp(keuze, slug);
  } finally {
    knop.disabled = false;
  }
};
window.addEventListener('popstate', () => {
  const doel = openDeellink();
  if (doel && doel.slug !== huidigeSlug) openPrompt(doel.slug, { geschiedenis: 'stil' });
});
