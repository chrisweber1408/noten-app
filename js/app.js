/* Notenständer – digitaler Notenständer für Posaune, Klarinette und Keyboard.
 * Alle Instrumente lesen dieselbe ABC-Notenquelle; die App rechnet nur die
 * Darstellung um (Schlüssel, Transposition, Akkorde). Kein Server, kein Build. */
'use strict';

/* ================= Einstellungen ================= */

const INSTRUMENTE = {
  posaune: {
    name: 'Posaune', icon: '🎺',
    visualTranspose: -12,   // eine Oktave tiefer notiert = klingende Lage der Posaune
    bassschluessel: true,
    midiTranspose: -12,     // klingt auch beim Anhören in Posaunenlage
    program: 57,            // General-MIDI-Klang: Posaune
    hinweis: 'Bassschlüssel · klingende Tonhöhe'
  },
  klarinette: {
    name: 'Klarinette', icon: '<img class="instr-icon" src="icons/klarinette.svg" alt="">',
    visualTranspose: 2,     // Klarinette in B: einen Ganzton höher notiert
    bassschluessel: false,
    midiTranspose: 0,       // beim Anhören klingt es wie gespielt (klingend)
    program: 71,            // General-MIDI-Klang: Klarinette
    hinweis: 'Klarinette in B · einen Ganzton höher notiert'
  },
  keyboard: {
    name: 'Keyboard', icon: '🎹',
    visualTranspose: 0,
    bassschluessel: false,
    midiTranspose: 0,
    program: 0,             // Klavier
    hinweis: 'Violinschlüssel · klingende Tonhöhe',
    akkordeMoeglich: true
  }
};

// Notengrößen (abcjs-Skalierung) und passender Zoom für PDF/Fotos
const GROESSEN = [1.1, 1.35, 1.6, 1.85, 2.1, 2.4, 2.8];
// Zeilenumbruch-Varianten: null = wie in der Notendatei, Zahlen = abcjs bricht selbst um (größer = luftiger)
const UMBRUECHE = [null, 1.0, 1.4, 1.7, 2.2];
const MIN_SKALA = 1.05;   // kleiner wird beim automatischen Einpassen nie verkleinert (≈ Größe gedruckter Noten)
const BILD_ZOOM = [0.6, 0.7, 0.85, 1, 1.2, 1.45, 1.75];
const TEMPO_MIN = 40, TEMPO_MAX = 150, TEMPO_SCHRITT = 10;

const SPEICHER = 'noten-app.einstellungen';
const FAV_SPEICHER = 'noten-app.favoriten';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
const PDFJS_WORKER = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

const KATEGORIE_ALLE = 'Alle';
const KATEGORIE_FAV = '★ Favoriten';
const KATEGORIE_EIGENE = 'Eigene Noten';

function ladeJson(schluessel, standard) {
  try {
    const wert = JSON.parse(localStorage.getItem(schluessel));
    return wert ?? standard;
  } catch (e) { return standard; }
}
function speichereJson(schluessel, wert) {
  try { localStorage.setItem(schluessel, JSON.stringify(wert)); } catch (e) { /* z. B. privater Modus */ }
}

const einst = Object.assign(
  { instrument: 'keyboard', groesse: 3, tempo: 100, akkorde: true, kategorie: KATEGORIE_ALLE },
  ladeJson(SPEICHER, {})
);
if (!INSTRUMENTE[einst.instrument]) einst.instrument = 'keyboard';
einst.groesse = Math.min(GROESSEN.length - 1, Math.max(0, einst.groesse | 0));
const favoriten = new Set(ladeJson(FAV_SPEICHER, []));

function speichereEinstellungen() { speichereJson(SPEICHER, einst); }
function speichereFavoriten() { speichereJson(FAV_SPEICHER, [...favoriten]); }

/* ================= Hilfsfunktionen ================= */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function el(tag, attrs = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) e.setAttribute(k, v);
  }
  for (const kind of kinder) e.append(kind);
  return e;
}

function normalisiere(text) {
  return (text || '').toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function ladeScript(src) {
  return new Promise((ok, fehler) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = ok;
    s.onerror = () => fehler(new Error('Konnte nicht laden: ' + src));
    document.head.appendChild(s);
  });
}

/* ================= Eigene Noten (IndexedDB) ================= */

const DB = (() => {
  let offen;
  function oeffne() {
    offen = offen || new Promise((ok, fehler) => {
      const anfrage = indexedDB.open('noten-app', 1);
      anfrage.onupgradeneeded = () => anfrage.result.createObjectStore('eigene', { keyPath: 'id' });
      anfrage.onsuccess = () => ok(anfrage.result);
      anfrage.onerror = () => fehler(anfrage.error);
    });
    return offen;
  }
  async function vorgang(modus, arbeit) {
    const db = await oeffne();
    return new Promise((ok, fehler) => {
      const t = db.transaction('eigene', modus);
      const anfrage = arbeit(t.objectStore('eigene'));
      t.oncomplete = () => ok(anfrage && anfrage.result);
      t.onerror = () => fehler(t.error);
      t.onabort = () => fehler(t.error);
    });
  }
  return {
    alle: () => vorgang('readonly', (s) => s.getAll()),
    speichern: (obj) => vorgang('readwrite', (s) => s.put(obj)),
    loeschen: (id) => vorgang('readwrite', (s) => s.delete(id))
  };
})();

/* ================= Daten ================= */

let lieder = [];          // aus lieder/lieder.json
let kategorien = [];
let eigene = [];          // importierte Noten

async function ladeLieder() {
  const antwort = await fetch('lieder/lieder.json', { cache: 'no-cache' });
  const daten = await antwort.json();
  kategorien = daten.kategorien || [];
  lieder = (daten.lieder || []).map((l) => ({
    ...l,
    id: 'l:' + l.datei,
    typ: 'abc',
    suchtext: normalisiere([l.titel, l.info, (l.kategorien || []).join(' '), l.stichworte || ''].join(' '))
  }));
}

async function ladeEigene() {
  try {
    const alle = await DB.alle();
    eigene = (alle || []).map((e) => ({
      ...e,
      id: 'e:' + e.id,
      dbId: e.id,
      kategorien: [KATEGORIE_EIGENE],
      info: e.typ === 'pdf' ? 'PDF' : e.typ === 'bild' ? 'Foto' : 'ABC-Noten',
      suchtext: normalisiere(e.titel)
    })).sort((a, b) => b.datum - a.datum);
  } catch (e) {
    eigene = [];
  }
}

/* ================= Liederliste ================= */

function zeigeInstrumentAuswahl() {
  $$('.instrument').forEach((knopf) => {
    const an = knopf.dataset.instrument === einst.instrument;
    knopf.classList.toggle('gewaehlt', an);
    knopf.setAttribute('aria-checked', an ? 'true' : 'false');
  });
}

function zeichneKategorien() {
  const nav = $('#kategorien');
  nav.innerHTML = '';
  const alle = [KATEGORIE_ALLE, KATEGORIE_FAV, ...kategorien, KATEGORIE_EIGENE];
  if (!alle.includes(einst.kategorie)) einst.kategorie = KATEGORIE_ALLE;
  for (const k of alle) {
    nav.append(el('button', {
      class: 'kategorie' + (k === einst.kategorie ? ' gewaehlt' : ''),
      'aria-pressed': k === einst.kategorie ? 'true' : 'false',
      onclick: () => { einst.kategorie = k; speichereEinstellungen(); zeichneKategorien(); zeichneListe(); }
    }, KATEGORIE_SYMBOL[k] ? KATEGORIE_SYMBOL[k] + ' ' + k : k));
  }
}

// Kleine Symbole für Kategorien (Knöpfe und Liederkarten)
const KATEGORIE_SYMBOL = {
  'Weihnachten': '🎄', 'Volkslieder': '🌿', 'Klassik': '🎻', 'Einsteiger': '🌱', 'Eigene Noten': '📄'
};
function hauptKategorie(lied) {
  return (lied.kategorien || []).find((k) => k !== 'Einsteiger') || (lied.kategorien || [])[0] || '';
}

function zeichneListe() {
  const suche = normalisiere($('#suche').value.trim());
  const k = einst.kategorie;
  let eintraege = [...lieder, ...eigene];
  if (k === KATEGORIE_FAV) eintraege = eintraege.filter((l) => favoriten.has(l.id));
  else if (k !== KATEGORIE_ALLE) eintraege = eintraege.filter((l) => (l.kategorien || []).includes(k));
  if (suche) eintraege = eintraege.filter((l) => suche.split(/\s+/).every((wort) => l.suchtext.includes(wort)));

  const liste = $('#liederliste');
  liste.innerHTML = '';
  for (const lied of eintraege) {
    const fav = favoriten.has(lied.id);
    const haupt = hauptKategorie(lied);
    const info = el('span', { class: 'info' }, lied.info || '');
    if ((lied.kategorien || []).includes('Einsteiger')) info.append(el('span', { class: 'etikett' }, 'Einsteiger'));
    const karte = el('div', { class: 'lied' },
      el('button', { class: 'karte', onclick: () => oeffneLied(lied) },
        el('span', { class: 'abzeichen', 'data-kategorie': haupt, 'aria-hidden': 'true' }, KATEGORIE_SYMBOL[haupt] || '🎵'),
        el('span', { class: 'text' },
          el('span', { class: 'titel' }, lied.titel),
          info)),
      el('button', {
        class: 'stern-klein' + (fav ? ' an' : ''),
        title: fav ? 'Aus Favoriten entfernen' : 'Als Favorit merken',
        'aria-label': fav ? 'Aus Favoriten entfernen' : 'Als Favorit merken',
        onclick: () => { schalteFavorit(lied); zeichneListe(); }
      }, fav ? '★' : '☆')
    );
    if (lied.dbId) {
      karte.append(el('button', {
        class: 'loeschen', title: 'Löschen', 'aria-label': 'Eigene Noten löschen',
        onclick: async () => {
          if (!confirm(`„${lied.titel}“ wirklich löschen?`)) return;
          await DB.loeschen(lied.dbId);
          favoriten.delete(lied.id); speichereFavoriten();
          await ladeEigene(); zeichneListe();
        }
      }, '🗑'));
    }
    liste.append(karte);
  }

  const leer = $('#leer');
  leer.hidden = eintraege.length > 0;
  const gesamt = lieder.length + eigene.length;
  $('#untertitel').textContent = eintraege.length === gesamt
    ? `${gesamt} Lieder – Instrument wählen, Lied antippen, spielen.`
    : `${eintraege.length} von ${gesamt} Liedern`;
  if (!eintraege.length) {
    leer.textContent = k === KATEGORIE_FAV && !suche
      ? 'Noch keine Favoriten. Tippe bei einem Lied auf den Stern ☆.'
      : k === KATEGORIE_EIGENE && !suche
        ? 'Noch keine eigenen Noten. Tippe oben auf „＋ Eigene Noten“, um ein PDF oder Foto hinzuzufügen.'
        : 'Kein Lied gefunden.';
  }
}

function schalteFavorit(lied) {
  if (favoriten.has(lied.id)) favoriten.delete(lied.id);
  else favoriten.add(lied.id);
  speichereFavoriten();
}

function waehleInstrument(name) {
  if (!INSTRUMENTE[name]) return;
  einst.instrument = name;
  speichereEinstellungen();
  zeigeInstrumentAuswahl();
}

/* ================= Import ================= */

async function importiere(datei) {
  if (!datei) return;
  const standardTitel = datei.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const titel = (prompt('Wie soll das Stück heißen?', standardTitel) || '').trim();
  if (!titel) return;
  const name = datei.name.toLowerCase();
  let eintrag = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), titel, datum: Date.now() };
  try {
    if (datei.type === 'application/pdf' || name.endsWith('.pdf')) {
      eintrag.typ = 'pdf';
      eintrag.daten = await datei.arrayBuffer();
      eintrag.mime = 'application/pdf';
    } else if (datei.type.startsWith('image/')) {
      eintrag.typ = 'bild';
      eintrag.daten = await datei.arrayBuffer();
      eintrag.mime = datei.type;
    } else {
      const text = await datei.text();
      if (!/^\s*K:/m.test(text)) { alert('Diese Datei konnte nicht gelesen werden. Erlaubt sind PDF, Fotos und ABC-Dateien.'); return; }
      eintrag.typ = 'abc';
      eintrag.abc = text;
    }
    await DB.speichern(eintrag);
    await ladeEigene();
    einst.kategorie = KATEGORIE_EIGENE;
    speichereEinstellungen();
    zeichneKategorien();
    zeichneListe();
  } catch (e) {
    console.error(e);
    alert('Speichern hat leider nicht geklappt. Vielleicht ist die Datei zu groß.');
  }
}

/* ================= Notenansicht ================= */

let aktuell = null;       // das geöffnete Lied
let anzeigeObj = null;    // abcjs-Objekt der angezeigten Noten
let seiten = [];          // Seiten-Elemente (ABC-Modus)
let aktSeite = 0;
let seitenZahl = 1;
let modus = 'abc';        // 'abc' oder 'blaettern' (PDF/Foto)
let zeichenNr = 0;        // bricht veraltete Zeichenvorgänge ab
let strophe = 1;          // angezeigte Strophe des geöffneten Liedes
const notenEl = () => $('#noten');

async function oeffneLied(lied, ausVerlauf = false) {
  stoppeWiedergabe();
  aktuell = lied;
  strophe = 1;
  $('#liste').hidden = true;
  $('#ansicht').hidden = false;
  $('#ansicht-titel').textContent = lied.titel;
  if (!ausVerlauf) history.pushState({ lied: lied.id }, '', '#' + encodeURIComponent(lied.id));
  aktualisiereKopfzeile();
  wachHalten();

  if (lied.typ === 'abc' && !lied.abc) {
    zeigeLaden(true);
    try {
      const antwort = await fetch('lieder/' + lied.datei);
      if (!antwort.ok) throw new Error(antwort.status);
      lied.abc = await antwort.text();
    } catch (e) {
      zeigeLaden(false);
      notenEl().innerHTML = '<p class="leer">Die Noten konnten nicht geladen werden. Bitte Internetverbindung prüfen.</p>';
      return;
    }
  }
  if (aktuell !== lied) return;
  lied.strophen = lied.abc ? zaehleStrophen(lied.abc) : 1;
  aktualisiereKopfzeile();
  await zeichneNoten();
}

function schliesseLied() {
  stoppeWiedergabe();
  aktuell = null;
  anzeigeObj = null;
  notenEl().innerHTML = '';
  $('#ansicht').hidden = true;
  $('#liste').hidden = false;
  loslassen();
  zeichneListe();
}

function zeigeLaden(an) { $('#lade-hinweis').hidden = !an; }

function aktualisiereKopfzeile() {
  if (!aktuell) return;
  const inst = INSTRUMENTE[einst.instrument];
  const istAbc = aktuell.typ === 'abc';
  $('#ansicht-info').textContent = istAbc
    ? [aktuell.info, inst.hinweis].filter(Boolean).join(' · ')
    : (aktuell.info || '') + ' · eigene Noten (ohne Umrechnung)';
  $('#ansicht-instrument').innerHTML = inst.icon + '<span class="lang"> ' + inst.name + '</span>';   // feste Werte aus INSTRUMENTE
  $('#ansicht-instrument').hidden = !istAbc;
  const akk = $('#akkorde-knopf');
  akk.hidden = !(istAbc && inst.akkordeMoeglich);
  akk.classList.toggle('an', !!einst.akkorde);
  akk.textContent = 'Akkorde';   // an/aus zeigt die Farbe des Knopfs
  akk.setAttribute('aria-pressed', einst.akkorde ? 'true' : 'false');
  const str = $('#strophe-knopf');
  str.hidden = !(istAbc && aktuell.strophen > 1);
  str.textContent = `Strophe ${strophe}/${aktuell.strophen || 1}`;
  $('#abspielen').hidden = !istAbc;
  $('.tempo').hidden = !istAbc;
  $('#tempo-anzeige').textContent = `${einst.tempo} %`;
  const fav = favoriten.has(aktuell.id);
  const stern = $('#fav-ansicht');
  stern.textContent = fav ? '★' : '☆';
  stern.classList.toggle('an', fav);
  stern.title = fav ? 'Aus Favoriten entfernen' : 'Als Favorit merken';
  $('#kleiner').disabled = einst.groesse <= 0;
  $('#groesser').disabled = einst.groesse >= GROESSEN.length - 1;
}

/* Strophen: In den ABC-Dateien stehen unter einer Notenzeile mehrere w:-Zeilen
 * untereinander – die 1. für Strophe 1, die 2. für Strophe 2 usw. Angezeigt wird
 * immer nur eine Strophe (passt so auf eine Seite). Steht unter einer Zeile nur
 * eine w:-Zeile (z. B. ein Refrain), gilt sie für alle Strophen. */
function waehleStrophe(zeilen, strophe) {
  const aus = [];
  for (let i = 0; i < zeilen.length; i++) {
    if (!/^w:/.test(zeilen[i])) { aus.push(zeilen[i]); continue; }
    const block = [];
    while (i < zeilen.length && /^w:/.test(zeilen[i])) block.push(zeilen[i++]);
    i--;
    aus.push(block[Math.min(strophe, block.length) - 1]);
  }
  return aus;
}

function zaehleStrophen(abc) {
  let max = 1, n = 0;
  for (const z of abc.split(/\r?\n/)) {
    if (/^w:/.test(z)) { n++; max = Math.max(max, n); } else n = 0;
  }
  return max;
}

/** Bereitet den ABC-Text für Anzeige bzw. Klang vor. */
function bereiteAbc(abc, { bass = false, akkorde = true, tempo = 100, ohneKopf = false, strophe = 1 } = {}) {
  const faktor = tempo / 100;
  const zeilen = waehleStrophe(abc.replace(/\r/g, '').split('\n'), strophe);
  const aus = [];
  let imKopf = true;
  let tempoGesetzt = false;
  for (let z of zeilen) {
    if (imKopf) {
      if (ohneKopf && /^[TCQ]:/.test(z)) {
        continue;   // Titel, Komponist und Tempo stehen schon in den Leisten – spart eine Zeile
      } else if (/^Q:/.test(z)) {
        tempoGesetzt = true;
        z = z.replace(/(\d+)\s*$/, (m, n) => String(Math.max(20, Math.round(Number(n) * faktor))));
      } else if (/^K:/.test(z)) {
        imKopf = false;
        if (!tempoGesetzt && !ohneKopf) aus.push('Q:1/4=' + Math.round(100 * faktor));
        if (bass && !/clef=/.test(z)) z += ' clef=bass';
      }
      aus.push(z);
      continue;
    }
    if (/^K:/.test(z) && bass && !/clef=/.test(z)) z += ' clef=bass';
    // Liedtext: jedes Wortende bekommt ein geschütztes Leerzeichen (~). abcjs hält
    // Silben sonst so knapp zusammen, dass Wörter optisch verschmelzen („chenklein“).
    if (ohneKopf && /^w:/.test(z)) z = 'w:' + z.slice(2).replace(/([^\s_\-*|~])(?=\s|$)/g, '$1~');
    // Akkordsymbole ("F", "C7", "Bb" …) entfernen, Liedtext-Zeilen nicht anfassen
    if (!akkorde && !/^[A-Za-z]:/.test(z)) z = z.replace(/"[A-G][^"]*"/g, '');
    aus.push(z);
  }
  return aus.join('\n');
}

async function zeichneNoten() {
  if (!aktuell) return;
  const nr = ++zeichenNr;
  const ziel = notenEl();
  ziel.innerHTML = '';
  ziel.scrollTop = 0;
  seiten = [];
  aktSeite = 0;
  zeigeLaden(true);
  try {
    if (aktuell.typ === 'abc') {
      modus = 'abc';
      zeichneAbc();
    } else if (aktuell.typ === 'bild') {
      modus = 'blaettern';
      await zeichneBild(nr);
    } else if (aktuell.typ === 'pdf') {
      modus = 'blaettern';
      await zeichnePdf(nr);
    }
  } catch (e) {
    console.error(e);
    if (nr === zeichenNr) ziel.innerHTML = '<p class="leer">Diese Noten konnten leider nicht angezeigt werden.</p>';
  }
  if (nr !== zeichenNr) return;
  zeigeLaden(false);
  berechneSeiten();
  zeigeSeite(0);
}

/** Zeichnet das Lied einmal in einer bestimmten Größe (losgelöst vom Bildschirm)
 *  und liefert die einzelnen Notenzeilen samt Höhe zurück. */
function rendereAbc(ziel, abc, inst, breite, scale, dichte) {
  const staffwidth = Math.max(220, Math.floor(breite / scale) - 40);
  const behaelter = el('div');
  ziel.append(behaelter);   // zum Messen muss es kurz im Dokument sein
  const tune = ABCJS.renderAbc(behaelter, abc, {
    visualTranspose: inst.visualTranspose,
    staffwidth,
    // Auf breiten Bildschirmen mehr Takte pro Zeile → weniger Zeilen
    wrap: dichte ? { minSpacing: dichte, maxSpacing: 2.6, preferredMeasuresPerLine: Math.max(4, Math.round(staffwidth / 170)) } : undefined,
    oneSvgPerLine: true,
    add_classes: true,
    paddingtop: 2,
    paddingbottom: 2,
    paddingleft: 12,
    paddingright: 12,
    format: {
      gchordfont: 'Helvetica 15 bold',
      vocalfont: 'Helvetica 14',
      tempofont: 'Helvetica 12',
      annotationfont: 'Helvetica 12'
    }
  })[0];

  // Gut lesbar? Liedsilben bzw. Akkordsymbole einer Zeile dürfen sich nicht berühren.
  let kollision = false;
  for (const svg of behaelter.querySelectorAll('svg')) {
    // Passt die Zeile nicht in die Breite, macht abcjs sie breiter als den Bildschirm
    if (parseFloat(svg.getAttribute('width')) * scale > breite + 1) { kollision = true; break; }
    for (const art of ['.abcjs-lyric', '.abcjs-chord']) {
      const kaesten = [...svg.querySelectorAll(art)].map((t) => t.getBBox()).filter((b) => b.width > 0)
        .sort((a, b) => (Math.round(a.y) - Math.round(b.y)) || (a.x - b.x));
      for (let i = 1; i < kaesten.length && !kollision; i++) {
        const a = kaesten[i - 1], b = kaesten[i];
        if (Math.abs(a.y - b.y) < 3 && b.x < a.x + a.width + 0.5) kollision = true;
      }
    }
    if (kollision) break;
  }
  behaelter.remove();

  // Jede Notenzeile ist ein eigenes SVG; vergrößert wird über die Darstellungsgröße
  // (viewBox bleibt), das bleibt gestochen scharf.
  const bloecke = [], masse = [];
  for (const svg of behaelter.querySelectorAll('svg')) {
    const w = parseFloat(svg.getAttribute('width')) * scale;
    const h = parseFloat(svg.getAttribute('height')) * scale;
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.style.width = w + 'px';
    svg.style.height = h + 'px';
    if (svg.parentElement !== behaelter) svg.parentElement.style.height = h + 'px';
    const block = svg.parentElement === behaelter ? svg : svg.parentElement;
    if (!bloecke.includes(block)) { bloecke.push(block); masse.push(h); }
  }
  return { tune, bloecke, masse, scale, kollision };
}

/** Wie viele Bildschirmseiten ergeben Notenzeilen dieser Höhen? */
function zaehleSeiten(masse, hoehe) {
  let anzahl = 0, belegt = 0;
  for (const h of masse) {
    if (anzahl === 0 || (belegt + h > hoehe && belegt > 0)) { anzahl++; belegt = 0; }
    belegt += h;
  }
  return Math.max(1, anzahl);
}

function zeichneAbc() {
  if (!window.ABCJS) throw new Error('abcjs fehlt (keine Internetverbindung?)');
  const inst = INSTRUMENTE[einst.instrument];
  const ziel = notenEl();
  const breite = ziel.clientWidth;
  const hoehe = ziel.clientHeight - 16;
  const abc = bereiteAbc(aktuell.abc, {
    bass: inst.bassschluessel,
    akkorde: !!(inst.akkordeMoeglich && einst.akkorde),
    tempo: einst.tempo,
    ohneKopf: true,
    strophe
  });

  // Automatisch einpassen: mit der eingestellten Größe beginnen und so lange
  // etwas verkleinern, bis das ganze Lied auf eine Seite passt – aber nie
  // kleiner als MIN_SKALA, damit es gut lesbar bleibt. Je Größe zuerst die
  // Zeilen aus der Notendatei (4 Takte), sonst abcjs selbst umbrechen lassen.
  // Eine Variante zählt nur, wenn sich kein Liedtext und kein Akkord überlappt.
  // Lange Stücke, die nie ganz passen, bekommen die Größe mit den wenigsten Seiten.
  const groesste = GROESSEN[einst.groesse];
  const kleinste = Math.min(groesste, MIN_SKALA);
  let bester = null;
  // Erst schauen, wie viele Seiten selbst bei Mindestgröße nötig sind. Lange
  // Stücke (z. B. mit Strophe und Refrain) dürfen dann diese Seitenzahl nutzen
  // und bekommen dafür größere Noten.
  let zielSeiten = 1;
  const proben = UMBRUECHE.map((d) => rendereAbc(ziel, abc, inst, breite, kleinste, d)).filter((v) => !v.kollision);
  if (proben.length) zielSeiten = Math.min(...proben.map((v) => zaehleSeiten(v.masse, hoehe)));
  // Große Schritte oben, feine Schritte kurz vor der Mindestgröße
  const stufen = [];
  for (let s = groesste; s > 1.25; s -= 0.1) stufen.push(s);
  for (const s of [1.25, 1.2, 1.15, 1.1, 1.05]) if (s <= groesste && s >= kleinste - 0.001) stufen.push(s);
  suche: for (const scale of stufen) {
    for (const dichte of UMBRUECHE) {
      const versuch = rendereAbc(ziel, abc, inst, breite, scale, dichte);
      if (versuch.kollision) continue;
      versuch.anzahl = zaehleSeiten(versuch.masse, hoehe);
      if (!bester || versuch.anzahl < bester.anzahl) bester = versuch;
      if (versuch.anzahl <= zielSeiten) break suche;
    }
  }
  if (!bester) bester = rendereAbc(ziel, abc, inst, breite, kleinste, 2.2);
  anzeigeObj = bester.tune;
  const { bloecke, masse } = bester;
  let seite = null, belegt = 0;
  bloecke.forEach((block, i) => {
    if (!seite || (belegt + masse[i] > hoehe && belegt > 0)) {
      seite = el('div', { class: 'seite' });
      seiten.push(seite);
      belegt = 0;
    }
    seite.append(block);
    belegt += masse[i];
  });
  ziel.innerHTML = '';
  seiten.forEach((s) => ziel.append(s));
}

async function zeichneBild(nr) {
  const blob = new Blob([aktuell.daten], { type: aktuell.mime || 'image/jpeg' });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.alt = aktuell.titel;
  await new Promise((ok, fehler) => { img.onload = ok; img.onerror = fehler; img.src = url; });
  if (nr !== zeichenNr) { URL.revokeObjectURL(url); return; }
  const ziel = notenEl();
  img.style.width = Math.round(ziel.clientWidth * 0.96 * BILD_ZOOM[einst.groesse]) + 'px';
  ziel.append(img);
}

async function zeichnePdf(nr) {
  if (!window.pdfjsLib) {
    await ladeScript(PDFJS);
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  }
  const pdf = await window.pdfjsLib.getDocument({ data: aktuell.daten.slice(0) }).promise;
  const ziel = notenEl();
  const breite = ziel.clientWidth * 0.96 * BILD_ZOOM[einst.groesse];
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  for (let i = 1; i <= pdf.numPages; i++) {
    if (nr !== zeichenNr) return;
    const seite = await pdf.getPage(i);
    const grund = seite.getViewport({ scale: 1 });
    const ansicht = seite.getViewport({ scale: breite / grund.width });
    const canvas = el('canvas');
    canvas.width = Math.floor(ansicht.width * dpr);
    canvas.height = Math.floor(ansicht.height * dpr);
    canvas.style.width = Math.floor(ansicht.width) + 'px';
    canvas.style.height = Math.floor(ansicht.height) + 'px';
    ziel.append(canvas);
    await seite.render({
      canvasContext: canvas.getContext('2d'),
      viewport: ansicht,
      transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null
    }).promise;
    if (i === 1) zeigeLaden(false);
  }
}

/* ---------- Umblättern ---------- */

function blaetterSchritt() { return Math.max(100, notenEl().clientHeight * 0.9); }

function berechneSeiten() {
  if (modus === 'abc') {
    seitenZahl = Math.max(1, seiten.length);
  } else {
    const z = notenEl();
    const rest = z.scrollHeight - z.clientHeight;
    seitenZahl = rest > 4 ? Math.ceil(rest / blaetterSchritt()) + 1 : 1;
  }
}

function zeigeSeite(i) {
  aktSeite = Math.max(0, Math.min(seitenZahl - 1, i));
  if (modus === 'abc') {
    seiten.forEach((s, n) => { s.hidden = n !== aktSeite; });
  } else {
    berechneSeiten();
    notenEl().scrollTop = aktSeite * blaetterSchritt();
  }
  $('#seiten-anzeige').textContent = `Seite ${aktSeite + 1} / ${seitenZahl}`;
  $('#seiten-anzeige').hidden = seitenZahl <= 1;
  $('#blatt-zurueck').disabled = aktSeite <= 0;
  $('#blatt-vor').disabled = aktSeite >= seitenZahl - 1;
}

function blaettere(richtung) {
  if (!aktuell) return;
  zeigeSeite(aktSeite + richtung);
}

/* ================= Abspielen ================= */

let audioKontext = null;
let synth = null;
let zeitgeber = null;
let spielt = false;
let markiert = [];

function setzeAbspielKnopf(zustand) {
  const k = $('#abspielen');
  k.textContent = zustand === 'laedt' ? '⏳ Lädt …' : zustand === 'spielt' ? '■ Stopp' : '▶ Anhören';
  k.disabled = zustand === 'laedt';
}

function entferneMarkierung() {
  markiert.forEach((e) => e.classList.remove('aktiv'));
  markiert = [];
}

async function abspielen() {
  if (spielt) { stoppeWiedergabe(); return; }
  if (!aktuell || aktuell.typ !== 'abc' || !window.ABCJS) return;
  if (!ABCJS.synth.supportsAudio()) { alert('Dieser Browser kann leider keine Töne abspielen.'); return; }

  const inst = INSTRUMENTE[einst.instrument];
  setzeAbspielKnopf('laedt');
  spielt = true;
  try {
    // Das Audio-Objekt muss direkt beim Tippen entstehen (Vorgabe der Browser).
    const AK = window.AudioContext || window.webkitAudioContext;
    audioKontext = audioKontext || new AK();
    await audioKontext.resume();

    // Klingende Fassung: immer aus der unveränderten Notenquelle (Konzerttonhöhe).
    const quelle = $('#audio-quelle');
    quelle.innerHTML = '';
    const klangAbc = bereiteAbc(aktuell.abc, { akkorde: false, tempo: einst.tempo });
    const klangObj = ABCJS.renderAbc(quelle, klangAbc, {})[0];

    synth = new ABCJS.synth.CreateSynth();
    await synth.init({
      audioContext: audioKontext,
      visualObj: klangObj,
      options: { program: inst.program, midiTranspose: inst.midiTranspose, chordsOff: true }
    });
    await synth.prime();
    if (!spielt) return;   // inzwischen gestoppt
    synth.start();
    setzeAbspielKnopf('spielt');

    // Mitlaufende Markierung in den angezeigten Noten, blättert automatisch um.
    if (anzeigeObj && modus === 'abc') {
      // Die Anzeige hat keine Tempoangabe → Tempo der klingenden Fassung übernehmen
      zeitgeber = new ABCJS.TimingCallbacks(anzeigeObj, {
        qpm: klangObj.getBpm(),
        eventCallback: (ereignis) => {
          entferneMarkierung();
          if (!ereignis) { setTimeout(stoppeWiedergabe, 600); return; }
          for (const gruppe of ereignis.elements || []) {
            for (const e of gruppe) { e.classList.add('aktiv'); markiert.push(e); }
          }
          const seite = markiert[0] && markiert[0].closest('.seite');
          const n = seiten.indexOf(seite);
          if (n >= 0 && n !== aktSeite) zeigeSeite(n);
        }
      });
      zeitgeber.start();
    }
  } catch (e) {
    console.error(e);
    stoppeWiedergabe();
    alert('Das Abspielen hat nicht geklappt. Für die Klänge wird beim ersten Mal eine Internetverbindung gebraucht.');
  }
}

function stoppeWiedergabe() {
  spielt = false;
  try { if (synth) synth.stop(); } catch (e) { /* egal */ }
  try { if (zeitgeber) zeitgeber.stop(); } catch (e) { /* egal */ }
  synth = null;
  zeitgeber = null;
  entferneMarkierung();
  setzeAbspielKnopf('bereit');
}

/* ================= Bildschirm wach halten ================= */

let wachSperre = null;
async function wachHalten() {
  try {
    if ('wakeLock' in navigator && !document.hidden && !wachSperre) {
      wachSperre = await navigator.wakeLock.request('screen');
      wachSperre.addEventListener('release', () => { wachSperre = null; });
    }
  } catch (e) { /* nicht unterstützt */ }
}
function loslassen() {
  try { if (wachSperre) wachSperre.release(); } catch (e) { /* egal */ }
  wachSperre = null;
}

/* ================= Ereignisse ================= */

function neuZeichnen() {
  stoppeWiedergabe();
  aktualisiereKopfzeile();
  zeichneNoten();
}

function verbindeEreignisse() {
  $$('#liste .instrument').forEach((k) => k.addEventListener('click', () => waehleInstrument(k.dataset.instrument)));
  $('#suche').addEventListener('input', zeichneListe);

  $('#import-knopf').addEventListener('click', () => $('#import-datei').click());
  $('#import-datei').addEventListener('change', async (e) => {
    const datei = e.target.files && e.target.files[0];
    e.target.value = '';
    await importiere(datei);
  });

  $('#zurueck').addEventListener('click', () => {
    if (history.state && history.state.lied) history.back();
    else schliesseLied();
  });
  window.addEventListener('popstate', () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const lied = [...lieder, ...eigene].find((l) => l.id === id);
    if (lied) oeffneLied(lied, true);
    else if (aktuell) schliesseLied();
  });

  $('#fav-ansicht').addEventListener('click', () => { if (aktuell) { schalteFavorit(aktuell); aktualisiereKopfzeile(); } });
  $('#kleiner').addEventListener('click', () => { if (einst.groesse > 0) { einst.groesse--; speichereEinstellungen(); neuZeichnen(); } });
  $('#groesser').addEventListener('click', () => { if (einst.groesse < GROESSEN.length - 1) { einst.groesse++; speichereEinstellungen(); neuZeichnen(); } });
  $('#akkorde-knopf').addEventListener('click', () => { einst.akkorde = !einst.akkorde; speichereEinstellungen(); neuZeichnen(); });
  // Strophe weiterschalten (nach der letzten wieder zur ersten)
  $('#strophe-knopf').addEventListener('click', () => {
    if (!aktuell || !(aktuell.strophen > 1)) return;
    strophe = strophe % aktuell.strophen + 1;
    neuZeichnen();
  });

  const dialog = $('#instrument-dialog');
  $('#ansicht-instrument').addEventListener('click', () => {
    zeigeInstrumentAuswahl();
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  });
  dialog.querySelectorAll('.instrument').forEach((k) => k.addEventListener('click', () => {
    waehleInstrument(k.dataset.instrument);
    dialog.close ? dialog.close() : dialog.removeAttribute('open');
    neuZeichnen();
  }));
  dialog.querySelector('[data-schliessen]').addEventListener('click', () => dialog.close ? dialog.close() : dialog.removeAttribute('open'));

  $('#abspielen').addEventListener('click', abspielen);
  const tempo = (d) => {
    const neu = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, einst.tempo + d));
    if (neu === einst.tempo) return;
    einst.tempo = neu;
    speichereEinstellungen();
    const warSpielend = spielt;
    neuZeichnen();       // Tempoangabe in den Noten anpassen
    if (warSpielend) abspielen();
  };
  $('#langsamer').addEventListener('click', () => tempo(-TEMPO_SCHRITT));
  $('#schneller').addEventListener('click', () => tempo(TEMPO_SCHRITT));

  // Umblättern: Tippen auf den linken/rechten Rand
  $('#blatt-zurueck').addEventListener('click', (e) => { if (!wischte) blaettere(-1); });
  $('#blatt-vor').addEventListener('click', (e) => { if (!wischte) blaettere(1); });

  // … oder Wischen
  let start = null, wischte = false;
  const rahmen = $('#noten-rahmen');
  rahmen.addEventListener('touchstart', (e) => {
    wischte = false;
    const t = e.changedTouches[0];
    start = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  rahmen.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x, dy = t.clientY - start.y;
    start = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      wischte = true;
      blaettere(dx < 0 ? 1 : -1);
      setTimeout(() => { wischte = false; }, 400);
    }
  }, { passive: true });

  // … oder Tastatur / Bluetooth-Blätterpedal (senden meist Pfeiltasten oder Bild-auf/ab)
  document.addEventListener('keydown', (e) => {
    if (!aktuell || $('#ansicht').hidden || e.target.matches('input, textarea') || $('#instrument-dialog').open) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); blaettere(1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); blaettere(-1); }
    else if (e.key === 'Escape') $('#zurueck').click();
  });

  // Drehen des Tablets / Größe ändern → Seiten neu aufteilen
  let warte = null, letzteGroesse = '';
  window.addEventListener('resize', () => {
    clearTimeout(warte);
    warte = setTimeout(() => {
      const g = window.innerWidth + 'x' + window.innerHeight;
      if (g === letzteGroesse) return;
      letzteGroesse = g;
      if (aktuell && !$('#ansicht').hidden && !spielt) zeichneNoten();
    }, 300);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stoppeWiedergabe();
    else if (aktuell) wachHalten();
  });
}

/* ================= Start ================= */

async function start() {
  zeigeInstrumentAuswahl();
  verbindeEreignisse();
  try {
    await ladeLieder();
  } catch (e) {
    $('#leer').hidden = false;
    $('#leer').textContent = 'Die Liederliste konnte nicht geladen werden.';
  }
  await ladeEigene();
  zeichneKategorien();
  zeichneListe();

  // Direkt ein Lied öffnen, falls die Adresse eins enthält (z. B. nach Neuladen)
  const id = decodeURIComponent(location.hash.slice(1));
  const lied = id && [...lieder, ...eigene].find((l) => l.id === id);
  if (lied) {
    history.replaceState(null, '', location.pathname + location.search);
    oeffneLied(lied);
  }

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline-Funktion optional */ });
  }
}

start();
