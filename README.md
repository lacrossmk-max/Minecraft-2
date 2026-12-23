# Blockwelt – Voxel-Sandbox fürs Handy 📱⛏️

Ein komplett eigenständiges, Minecraft-**inspiriertes** Voxel-Sandbox-Spiel, das direkt
im Browser läuft – optimiert für Touch-Bedienung auf dem Handy, aber auch am Desktop
mit Maus und Tastatur spielbar. Alle Texturen und Sounds werden prozedural im Code
erzeugt, es werden keine fremden Assets verwendet.

## ▶️ Spielen

**Option 1 – GitHub Pages (empfohlen):**
1. Im Repository: *Settings → Pages → Source: „Deploy from a branch"*, Branch auswählen, Ordner `/ (root)`.
2. Danach ist das Spiel unter `https://<benutzername>.github.io/<repo>/` erreichbar.
3. Auf dem Handy öffnen → „Vollbild" tippen → am besten „Zum Startbildschirm hinzufügen" (läuft dann offline als App).

**Option 2 – lokal:**
```bash
# im Repo-Ordner:
python3 -m http.server 8000
# dann http://localhost:8000 öffnen
```

## 🎮 Steuerung

**Handy (Touch):**
| Aktion | Geste |
|---|---|
| Laufen | linke Bildschirmhälfte berühren und ziehen (Joystick erscheint am Finger) |
| Umsehen | rechte Bildschirmhälfte wischen |
| Block setzen / benutzen / essen | kurz tippen (setzt an der Fadenkreuz-Position, transparente Vorschau) |
| Block abbauen / Mob kämpfen | ⛏-Knopf halten (zielt aufs Fadenkreuz in der Mitte) |
| Springen | ⬆-Knopf |
| Fliegen (Kreativ) | ⬆ doppelt tippen, ⬇ zum Sinken |
| Inventar / Handwerk | 🎒-Knopf |
| Sprinten | Joystick ganz nach vorn |

**Desktop:** WASD laufen, Maus umsehen (klicken für Mauszeiger-Sperre), Linksklick halten = abbauen, Rechtsklick = setzen, Leertaste = springen, F = fliegen (Kreativ), Shift = sinken, Strg = sprinten, E = Inventar, 1–9 = Hotbar, Esc = Pause.

## ✨ Features

- **Unendliche prozedurale Welt** mit Seed-Eingabe (gleicher Seed = gleiche Welt)
- **Biome:** Ebenen, Wald, Wüste (Kakteen!), Schneelandschaft, Gebirge, Ozeane & Strände
- **Höhlen** mit Lavaseen und **Erze**: Kohle, Eisen, Gold, Diamant (tiefenabhängig)
- **26 Blocktypen** inkl. Glas, Ziegel, Leuchtstein, TNT, Blumen, hohes Gras
- **Überlebensmodus:** Herzen, Hunger, Ertrinken, Fallschaden, Lava-/Kaktusschaden, Tod & Respawn
- **Kreativmodus:** unbegrenzte Blöcke, Fliegen
- **Handwerk:** vereinfachte Rezepte (Bretter, Werkbank, Glas, Ziegel, Leuchtstein, TNT)
- **Mobs:** Schweine (droppen Koteletts zum Essen) und nachts Zombies, die dich jagen und bei Tag verbrennen
- **TNT** mit Zündung, Kettenreaktion und Explosionskrater
- **Tag-/Nachtzyklus** mit Sonne, Mond, Sternen, Dämmerungsfarben und Uhr
- **Wasser & Schwimmen** mit Luftanzeige, Unterwasser-Tönung
- **Essen:** Äpfel (aus Laub) und Koteletts füllen den Hunger
- **Speichern:** Welt, Inventar und Position werden automatisch im Browser gespeichert
- **Partikel- und Soundeffekte** (prozedural per WebAudio)
- **PWA:** offline spielbar, als App installierbar
- Einstellungen: Sichtweite, Empfindlichkeit, Sound, Vollbild

## 🏘️ Starrkirch-Wil in 3D (`starrkirch/`)

Eine zweite, eigenständige Seite: die Gemeinde Starrkirch-Wil (SO) als begehbare 3D-Umgebung mit Physik.
Aufrufbar über den Knopf im Startbildschirm oder direkt unter `…/starrkirch/`.

- **Echt vermessen:** Gelände (Laserscan), Luftbild, 1630 Gebäude mit Dachform, Position und Höhe von rund 25 000 Bäumen, Strassennamen
- **Aus Luftbild und OpenStreetMap abgeleitet:** Strassen mit gemessener Breite, Trottoirs, Randsteine, Markierungen, Treppen, Gleise, Leitungen; Standort und Farbe von 821 parkierten Autos
- **Nachempfunden:** Fassaden (Farben, Fenster, Türen, Balkone, Kamine), Baumarten, Automodelle, ein Teil der Verkehrsschilder. Ausser dem Restaurant Rütli sind Gebäude nicht betretbar.
- **Physik (Rapier):** Laufen, Springen, fahrbare Autos (auch jedes parkierte), Bälle, Kisten, Kollision mit Gelände, Häusern und Bäumen
- **Steuerung Desktop:** WASD, Maus, Shift rennen, Leertaste springen, E Auto, F fliegen, B Ball, V Cockpit, M Karte und Menü
- **Steuerung Handy:** links ziehen = laufen, rechts wischen = umsehen, Knöpfe für Springen, Auto, Ball, Fliegen
- **Grafikstufen:** Niedrig, Mittel (Standard am Handy), Hoch (Standard am PC), Ultra (nur für starke Grafikkarten)
- **Restaurant Rütli begehbar:** Gaststube, Küche, Säli, WC, Lager, Treppenhaus, Wohnung und Studio mit Einrichtung, sich öffnenden Türen und beweglichen Stühlen (`src/ruetli.js`, Baukasten und Raumlicht in `src/kit3d.js`). Grundriss und Möbel sind nach Fotos und Gebäudehülle entworfen, nicht vermessen
- **Nach Fotos gebaut:** 269 Adressen bekommen Farbe, Stockwerke, Fensterläden, Verkleidung und Balkone aus einer Tabelle (`src/fotohaus.js`, Umrisse in `src/umriss.js`, erzeugt mit `tools/umriss.py`). Zäune, Mauern, Gauben, Tankstelle, Bäckerei und Kirchenportal stehen in `src/strassenrand.js`. Fotos dienten nur als Vorlage, Masse sind geschätzt
- **Kleine Dinge:** 443 Dachfenster und 48 Solarfelder sind im Luftbild erkannt (`tools/detect_roof.py`, `assets/dach.json`). Briefkästen, Tonnen, Container, Anhänger, Wohnwagen, Beete, Kübel, Velos und Gartentische setzt `tools/kleinteile.py` auf freie Plätze, dazu 21 gepflasterte Vorplätze (`assets/klein.json`, gebaut in `src/kleinteile.js`). Auffällige Stücke folgen Fotos, die übrigen sind nach Hausgrösse verteilt.
- **Nahdetail:** Fensterläden mit Lamellen, Simse, Balkone, Dachrinnen und Fallrohre, Firstziegel, Kamine, Laternen, Bänke, Hydranten und Hecken aus einzelnen Blättern als echte Geometrie; Putz, Holz, Beton und Blech mit Relief, Rissen und Schmutz
- **Licht:** weiche Sonnenschatten, Umgebungsverdeckung, Sonnenstrahlen, Überstrahlen, automatische Belichtung, Räume hinter den Fenstern
- Braucht Internet: rund 7 bis 10 MB beim Start, unterwegs werden weitere Luftbilder nachgeladen (höchstens rund 52 MB)

Bauen nach Änderungen an `starrkirch/src/`: `cd starrkirch && npm install && npm run build` (erzeugt `app.js`).
Weltdaten neu erzeugen: siehe Kopfzeilen der Skripte in `tools/`. Für die Weiterarbeit: `UEBERGABE.md`.
Reihenfolge: `build_starrkirch.py`, `detect_cars.py`, `build_roads.py`, `erase_cars.py` (entfernt die flachen Autos aus dem Luftbild).

**Datenquellen:** © swisstopo (swissALTI3D, swissSURFACE3D, SWISSIMAGE, swissBUILDINGS3D 3.0);
© OpenStreetMap-Mitwirkende (ODbL), direkt und über Overture Maps; Fernrelief: AWS Terrain Tiles;
Baummodelle und Texturen: [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT). Es sind keine Google-Bilder enthalten.

## 🔧 Technik

- Reines HTML/CSS/JavaScript + [three.js](https://threejs.org) (lokal in `lib/` enthalten, keine Internetverbindung nötig)
- Chunk-basiertes Voxel-Rendering (16×64×16) mit Face-Culling und getrennten Meshes für opake, transparente und Wasser-Geometrie
- Deterministische Weltgenerierung: Perlin-Noise (2D/3D) für Terrain, Biome und Höhlen; Hash-basierte Platzierung von Bäumen und Erzen
- Nur Spieleränderungen werden gespeichert (Edit-Liste), der Rest wird aus dem Seed regeneriert

## ⚠️ Hinweis

Dies ist ein eigenständiges Fan-Projekt aus komplett eigenem Code und eigenen,
prozedural erzeugten Grafiken/Sounds. Es ist **nicht** Minecraft und steht in keiner
Verbindung zu Mojang oder Microsoft. Einige Original-Features (z. B. Redstone, Nether,
Verzauberungen, Multiplayer) sind bewusst nicht enthalten.
