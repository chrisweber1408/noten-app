# 🎵 Mein Notenständer

Ein digitaler Notenständer für das Tablet: Lied auswählen, Tablet auf den Notenständer stellen, spielen.

- **Drei Instrumente aus einer Notenquelle:**
  - **Posaune:** Bassschlüssel, klingende Tonhöhe (eine Oktave tiefer als die Liedmelodie, also in der normalen Posaunenlage)
  - **Klarinette in B:** Violinschlüssel, einen Ganzton höher notiert
  - **Keyboard:** Violinschlüssel, klingende Tonhöhe, wahlweise mit Akkordsymbolen
- Liederliste mit Suche und Kategorien (Weihnachten, Volkslieder, Klassik, Einsteiger), Favoriten (★)
- Große Noten, **jedes Lied passt auf eine Bildschirmseite**: Die App wählt automatisch die größte Notengröße, bei der das ganze Lied auf den Bildschirm passt und sich kein Liedtext überlappt. Mit **A−** / **A+** stellst du die Höchstgröße ein. Nur sehr lange Stücke oder das Tablet im Hochformat brauchen manchmal eine zweite Seite.
- **Umblättern** durch Tippen auf den rechten oder linken Bildschirmrand, durch Wischen oder mit einem Bluetooth-Blätterpedal
- **Anhören** im Klang des gewählten Instruments, Tempo einstellbar; die gespielte Note wird rot markiert und die Seite blättert automatisch um
- **Alle Strophen**: Unter den Noten steht immer eine Strophe; mit dem Knopf **„Strophe 1/3“** schaltet man zur nächsten
- **Eigene Noten** als PDF oder Foto importieren (oder als ABC-Datei)
- Der Bildschirm bleibt an, solange ein Lied geöffnet ist
- Funktioniert nach dem ersten Öffnen auch ohne Internet und lässt sich wie eine App auf den Startbildschirm legen

Die App besteht nur aus statischen Dateien (HTML, CSS, JavaScript). Es gibt keinen Server, keine Datenbank und keinen Build-Schritt. Favoriten und Einstellungen werden im Browser des Tablets gespeichert.

---

## Teil 1: Die App bei GitHub veröffentlichen

Du brauchst einen kostenlosen GitHub-Zugang. Falls du noch keinen hast, registriere dich auf <https://github.com/signup>.

### Schritt 1: Repository anlegen

1. Melde dich auf <https://github.com> an.
2. Klicke oben rechts auf **＋** und dann auf **New repository**.
3. Bei **Repository name** gibst du `noten-app` ein.
4. Wähle **Public** (öffentlich). Das ist nötig, damit GitHub Pages kostenlos funktioniert.
5. Setze **keinen** Haken bei „Add a README file“, denn die README ist schon dabei.
6. Klicke auf **Create repository**.

### Schritt 2: Dateien hochladen

1. Auf der Seite des neuen, leeren Repositorys klickst du auf den Link **uploading an existing file**.
2. Öffne auf deinem Computer den Ordner `noten-app`.
3. Markiere **den gesamten Inhalt** des Ordners (`index.html`, `manifest.webmanifest`, `sw.js`, `README.md`, `.nojekyll` und die Ordner `css`, `js`, `icons`, `lieder`) und ziehe ihn in das Browserfenster.
   - Wichtig: Ziehe den *Inhalt* hinein, nicht den Ordner `noten-app` selbst. `index.html` muss ganz oben im Repository liegen.
   - Die Datei `.nojekyll` ist unter Windows und macOS manchmal unsichtbar. Sie ist nicht zwingend nötig, die App funktioniert auch ohne sie.
4. Warte, bis alle Dateien in der Liste erscheinen.
5. Klicke unten auf **Commit changes**.

### Schritt 3: GitHub Pages einschalten

1. Klicke im Repository oben auf **Settings** (Einstellungen).
2. Klicke links auf **Pages**.
3. Unter **Build and deployment** → **Source** wählst du **Deploy from a branch**.
4. Unter **Branch** wählst du `main` und den Ordner `/ (root)`. Dann klickst du auf **Save**.
5. Warte ein bis zwei Minuten und lade die Seite neu. Oben erscheint dann:
   „Your site is live at `https://<benutzername>.github.io/noten-app/`“

Diese Adresse öffnest du auf dem Tablet. Fertig! 🎉

### Schritt 4: Auf dem Tablet als App einrichten

- **iPad (Safari):** Adresse öffnen → Teilen-Symbol (Quadrat mit Pfeil nach oben) → **Zum Home-Bildschirm** → **Hinzufügen**.
- **Android (Chrome):** Adresse öffnen → Menü **⋮** → **Zum Startbildschirm hinzufügen** bzw. **App installieren**.

Danach startet der Notenständer wie eine richtige App, ohne Adressleiste.

**Tipps für das Tablet:**
- Öffne jedes Lied einmal mit Internetverbindung und tippe kurz auf **Anhören**. Dann sind die Noten und die Instrumentenklänge gespeichert und funktionieren auch offline.
- Am iPad muss der Lautlos-Schalter bzw. Lautlos-Modus aus sein, sonst ist beim Anhören nichts zu hören.

---

## Teil 2: Ein neues Lied hinzufügen

Jedes Lied ist eine eigene Textdatei im Ordner `lieder/` und ist in **ABC-Notation** geschrieben. Das ist eine einfache Notenschrift aus Buchstaben. Die Liste aller Lieder steht in `lieder/lieder.json`.

### Schritt 1: Die ABC-Datei schreiben

Beispiel `lieder/alle-meine-entchen.abc`:

```
X:1
T:Alle meine Entchen
C:Volkslied
M:4/4
L:1/4
Q:1/4=100
K:F
"F"F G A B | "F"c2 c2 | "Bb"d d d d | "F"c4 | "Bb"d d d d | "F"c4 |
w: Al-le mei-ne Ent-chen schwim-men auf dem See, schwim-men auf dem See,
"Bb"B B B B | "F"A2 A2 | "C7"G G G G | "F"F4 |]
w: Köpf-chen in das Was-ser, Schwänz-chen in die Höh.
```

Die wichtigsten Regeln:

| Zeichen | Bedeutung |
|---|---|
| `T:` | Titel |
| `C:` | Komponist / Herkunft |
| `M:4/4` | Taktart |
| `L:1/4` | Grundnotenwert (hier: Viertelnote) |
| `Q:1/4=100` | Tempo (100 Viertel pro Minute) |
| `K:F` | Tonart (F-Dur). Diese Zeile muss die letzte Kopfzeile sein. |
| `C D E F G A B` | Töne ab dem eingestrichenen C (B bedeutet hier H bzw. in F-Dur B) |
| `c d e f g a b` | eine Oktave höher, `c'` noch eine höher, `C,` eine tiefer |
| `c2` `c4` `c/` `c3/2` | doppelt so lang, viermal so lang, halb so lang, punktiert |
| `A>G` | punktierte Note und kurze Note (z. B. punktierte Viertel + Achtel) |
| `^F` `_B` `=B` | Kreuz, Be, Auflösungszeichen |
| `z` | Pause |
| `\|` `\|]` `\|:` `:\|` | Taktstrich, Schlussstrich, Wiederholung |
| `"C7"` | Akkordsymbol (nur beim Keyboard sichtbar) |
| `w:` | Liedtext zur Notenzeile direkt darüber |

Zum Liedtext:
- Die Silben werden mit `-` getrennt: `Al-le mei-ne`.
- Ein `_` mit Leerzeichen davor verlängert die vorige Silbe über eine weitere Note: `Ruh! _`.
- Schreibe nach **jeder** Notenzeile eine eigene `w:`-Zeile.
- **Mehrere Strophen:** Schreibe unter eine Notenzeile mehrere `w:`-Zeilen direkt untereinander – die erste für Strophe 1, die zweite für Strophe 2 usw. In der App erscheint dann der Knopf **„Strophe 1/3“**, mit dem man weiterschaltet. Steht unter einer Notenzeile nur eine `w:`-Zeile (z. B. ein Refrain), gilt sie für alle Strophen. Beispiel:

```
"F"c c "C7"B B | "F"A c/A/ "C7"G2 |
w: Welch ein Sin-gen, Mu-si-_ziern,
w: Am-sel, Dros-sel, Fink und _ Star
w: Wir auch wol-len lus-tig _ sein,
```

Schreibe alle Lieder in **klingender Tonhöhe** im Violinschlüssel (so, wie es das Keyboard spielt). Posaune und Klarinette rechnet die App selbst um. Gut geeignete Tonarten für alle drei Instrumente sind F-Dur, B-Dur und Es-Dur.

**Ausprobieren:** Auf <https://editor.drawthedots.com> kannst du ABC-Text einfügen und siehst sofort die Noten und hörst sie an. So findest du Tippfehler, bevor du das Lied hochlädst.

### Schritt 2: Das Lied in die Liederliste eintragen

Öffne `lieder/lieder.json` und füge in der Liste `"lieder"` eine Zeile hinzu. Achte auf das Komma zwischen den Einträgen:

```json
{ "datei": "mein-lied.abc", "titel": "Mein Lied", "info": "Volksweise", "kategorien": ["Volkslieder", "Einsteiger"] },
```

- `datei`: Dateiname im Ordner `lieder/`
- `titel`: so erscheint das Lied in der Liste
- `info`: kleine Zeile unter dem Titel (Komponist, Herkunft)
- `kategorien`: eine oder mehrere von `Weihnachten`, `Volkslieder`, `Klassik`, `Einsteiger`. Neue Kategorien kannst du oben bei `"kategorien"` ergänzen.
- optional `stichworte`: zusätzliche Suchbegriffe

### Schritt 3: Hochladen

1. Öffne im Repository den Ordner `lieder`.
2. **Add file** → **Upload files** → ziehe die neue `.abc`-Datei hinein → **Commit changes**.
3. Öffne `lieder/lieder.json`, klicke auf das Stift-Symbol (✏️ Edit), füge den Eintrag hinzu → **Commit changes**.

Nach ein bis zwei Minuten ist das Lied auf dem Tablet zu sehen. Falls nicht, lade die App einmal neu.

### Urheberrecht

Bitte nur Lieder aufnehmen, deren Melodie **und** Text gemeinfrei sind. Das gilt für traditionelle Volkslieder und für Werke, deren Komponist und Texter seit mehr als 70 Jahren verstorben sind. Viele bekannte Kinder- und Weihnachtslieder des 20. Jahrhunderts (z. B. „In der Weihnachtsbäckerei“ oder „Rudolph the Red-Nosed Reindeer“) sind noch geschützt.

---

## Eigene Noten (PDF oder Foto)

Tippe in der Liederliste auf **＋ Eigene Noten** und wähle ein PDF, ein Foto der Notenseite oder eine `.abc`-Datei. Die Noten werden nur auf diesem Tablet gespeichert, nicht bei GitHub. Bei PDFs und Fotos rechnet die App nichts um. Sie werden so gezeigt, wie sie sind. Mit 🗑 löschst du sie wieder.

---

## Enthaltene Lieder

| Lied | Herkunft | Kategorien |
|---|---|---|
| Alle meine Entchen | Kinderlied | Volkslieder, Einsteiger |
| Hänschen klein | Kinderlied, Text F. Wiedemann (1860) | Volkslieder, Einsteiger |
| Bruder Jakob | Kanon | Volkslieder, Einsteiger |
| Amazing Grace | Melodie „New Britain“ (1829), Text J. Newton (1779) | Volkslieder |
| Ode an die Freude | L. v. Beethoven (1824), Text F. Schiller | Klassik, Einsteiger |
| Menuett in G-Dur | Chr. Petzold (um 1725) | Klassik |
| Stille Nacht, heilige Nacht | F. X. Gruber (1818), Text J. Mohr | Weihnachten |
| O Tannenbaum | Volksweise, Text E. Anschütz (1824) | Weihnachten |
| Morgen kommt der Weihnachtsmann | Volksweise, Text Hoffmann von Fallersleben (1835) | Weihnachten, Einsteiger |
| Jingle Bells | J. L. Pierpont (1857) | Weihnachten |
| We Wish You a Merry Christmas | traditionell (England) | Weihnachten |
| Alle Vögel sind schon da | Volksweise, Text Hoffmann von Fallersleben (1835) | Volkslieder, Einsteiger |
| Kuckuck, Kuckuck, ruft's aus dem Wald | Volksweise, Text Hoffmann von Fallersleben (1835) | Volkslieder, Einsteiger |
| Fuchs, du hast die Gans gestohlen | Volksweise, Text E. Anschütz (1824) | Volkslieder, Einsteiger |
| Kommt ein Vogel geflogen | Volkslied | Volkslieder, Einsteiger |
| Weißt du, wie viel Sternlein stehen | Volksweise, Text W. Hey (1837) | Volkslieder |
| Die Gedanken sind frei | Volkslied (um 1800) | Volkslieder |
| Der Mai ist gekommen | J. W. Lyra (1842), Text E. Geibel | Volkslieder |
| Es tönen die Lieder | Kanon, Volksweise | Volkslieder |
| Guten Abend, gut' Nacht | J. Brahms (1868), Text Des Knaben Wunderhorn | Klassik, Volkslieder |
| Alle Jahre wieder | F. Silcher (1842), Text W. Hey (1837) | Weihnachten, Einsteiger |
| Ihr Kinderlein, kommet | J. A. P. Schulz (1794), Text Chr. von Schmid | Weihnachten |
| O du fröhliche | Sizilianische Volksweise, Text J. D. Falk (1816) | Weihnachten |
| Kling, Glöckchen, klingelingeling | Volksweise, Text K. Enslin (1854) | Weihnachten |
| Leise rieselt der Schnee | Text E. Ebel (1895), Volksweise | Weihnachten |
| Lasst uns froh und munter sein | Volksweise | Weihnachten, Einsteiger |

Die Melodien der zuletzt ergänzten Lieder wurden mit den Notenbeispielen der jeweiligen deutschen Wikipedia-Artikel abgeglichen und für die drei Instrumente in eine passende Tonart (F-, B- oder Es-Dur) gesetzt.

---

## Technik

| Datei / Ordner | Inhalt |
|---|---|
| `index.html` | Seitenaufbau |
| `css/style.css` | Aussehen |
| `js/app.js` | Programm (Liste, Notenansicht, Umrechnung, Abspielen, Import) |
| `lieder/` | ein `.abc` pro Lied und `lieder.json` als Übersicht |
| `manifest.webmanifest`, `icons/` | App-Name und App-Symbol für den Startbildschirm |
| `sw.js` | Service Worker für die Offline-Nutzung |

- Notensatz, Transposition und Wiedergabe: [abcjs](https://www.abcjs.net) 6.4.4 per CDN (jsDelivr)
- PDF-Anzeige: [pdf.js](https://mozilla.github.io/pdf.js/) 3.11.174 per CDN, wird nur bei Bedarf geladen
- Instrumentenklänge: Soundfonts von abcjs (werden beim ersten Anhören geladen)
- Alle Pfade sind relativ, deshalb funktioniert die App im Unterordner `/noten-app/`

**Lokal testen:** Weil die App Dateien nachlädt, funktioniert ein Doppelklick auf `index.html` nicht. Starte im Ordner einen kleinen Webserver, z. B. mit `python -m http.server` (Adresse `http://localhost:8000`), oder teste direkt über GitHub Pages.
