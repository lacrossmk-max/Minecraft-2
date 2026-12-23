# Übergabe: Starrkirch-Wil in 3D

Begehbares, möglichst fotorealistisches Starrkirch-Wil (SO) im Browser mit Physik. Stand: Zweig `claude/amazing-davinci-6fi6kf`, Entwurf PR 1. Überblick im `README.md`.

## Was gewünscht ist
- So nah wie möglich an der Wirklichkeit, bis ins kleine Detail. Fotos sind die Vorlage.
- Muss auf dem Handy laufen (Voreinstellung `mid`).
- Später: jedes Haus begehbar und eingerichtet. Bisher ist es nur das Restaurant Rütli.
- Alle Skills nutzen, die auch für Reels und andere Assets benutzt werden, damit es hübscher wird. Fertige 3D-Formen und Materialien daraus dürfen einfliessen, solange Lizenz, Dateigrösse und Handyleistung passen.

## Feste Regeln
- Street-View-, Google- und Flatfox-Bilder sind **nur Vorlage zum Anschauen**. Nie ins Repo (es ist öffentlich) und nie auf die Seite.
- Keine Personen, Kennzeichen, Firmennamen oder Preise nachbauen. Baustellen, Kräne und Gerüste bleiben weg.
- Kein Force-Push, PR nicht selbst mergen, keine Tests überspringen.

## Starten
```
cd starrkirch && npm install && npm run build      # erzeugt app.js, wird mit eingecheckt
cd .. && python -m http.server 8123                # http://localhost:8123/starrkirch/?q=mid
```
`?q=low|mid|high|ultra`, `?t=17.4` Uhrzeit, `?pos=x,z,Grad`.

## Koordinaten
x = LV95 Ost − 2636000, z = 1245350 − LV95 Nord (Süden ist +), y = m ü. M. − 370. Welt 1536 × 3072 m.

## Wo was steht (`starrkirch/src`)
| Datei | Inhalt |
|---|---|
| `fotohaus.js` | Aussehen je Adresse: `H('Do 4', {…})` mit Farbe, Läden, Sockel, Balkon, Fensterabstand |
| `umriss.js` | Umrisse von 269 Adressen (aus `tools/umriss.py`) |
| `strassenrand.js` | Mauern, Zäune, Gauben, Vordächer, Tankstelle, Bäckerei: von Hand nach Fotos |
| `kleinteile.js` | Dachfenster, Solar, Briefkästen, Anhänger, Beete, Pflaster |
| `house.js`, `materials.js` | Bauteile und Fassaden. `windows()` und Shader `facade()` müssen dieselbe Aufteilung rechnen |
| `parts.js`, `kits.js` | Baukasten: `P.add(...)`, `new Kit(P).at(...).put(...).rod(...)` |
| `roads.js`, `props.js`, `cars.js`, `ruetli.js`, `physics.js` | Strassen, Möbel, Autos, Rütli innen, Physik |

Kürzel: Aa Aarauerstrasse, Do Dorfstrasse, Ju Juchstrasse, Fl Flurweg, Ba Baumgartenstrasse, We Weidstrasse, Ww Weidweg, Wh Walterhofstrasse, Ni Niederamtstrasse, Na Niederämterstrasse, Ki Kirchrain, Bu Bumelochstrasse, Ch Chaletring, Wr Winkelrain, Wa Winkelackerstrasse, Un Untere Schulstrasse, Ha Hardstrasse, Gä Gärtnerstrasse, Ei Eichstrasse, Mh Im Meierhof, Ho Hofweg, Ws Waldstrasse, Kr Kreuzweg, Kn Knoblauchweg, Wd Waldheim, Sc Schulstrasse.

Neue Bauteile müssen in `main.js` vor `houses.finish()` eingetragen sein. Feste Körper: `world.solids.push([x, y, z, hx, hy, hz, yaw])`.

## Nächste Schritte
1. Die 120 Street-View-Halte mit dem Modell vergleichen, Strasse für Strasse. Rund 137 Fotos sind schon eingearbeitet; welche Halte darunter sind, ist nicht festgehalten.
2. Fehlende Adressen in `fotohaus.js` ergänzen, Einzelstücke in `strassenrand.js` oder in der Liste in `tools/kleinteile.py`.
3. Danach: weitere Häuser begehbar machen, Vorlage ist `ruetli.js`.

## Bekannte Lücken
- Einige Solardächer und Dachfenster sind nicht erkannt (dunkel auf dunkel).
- Die meisten Briefkästen, Tonnen, Beete, Velos und Tische sind verteilt, nicht nach Foto gesetzt. Bei Anhängern und Wohnwagen stimmt das Haus, nicht der Meter.
- An manchen Anbauten steht die Dachrinne über die Wand hinaus (z. B. Bumelochstr. 39, Winkelackerstr. 2).
- Bildrate auf echten Geräten nie gemessen. Im Dorfkern bei `mid` rund 4,4 Mio. Dreiecke; mehr sollte es nicht werden.

## Prüfen (`tools/test`)
Braucht Node mit Playwright und den Server auf 8123. Bilder landen in `SW_OUT`, sonst im Temp-Ordner. Höchstens drei gleichzeitig, `mob2.js` allein.
- `look.js name,x,z,winkel,abstand,hoehe,neigung[,uhrzeit]`: Bild von einem Ort (Winkel in Radiant, 0 = Kamera im Süden); `look2.js` doppelt so scharf; `topa.js name,x,z,halbeBreite`: von oben mit Raster und Adressen
- `sperr.js`: nichts Festes auf der Strasse; erlaubt sind nur die Poller bei 689–691,620
- `fest.js`: alle festen Körper in der Physik; `walk.js` Rütli-Rundgang; `phys.js`, `push.js`, `new.js` Laufen, Fahren, Schieben
- `q.js`, `menu.js`, `root.js`, `btn.js`, `low.js`, `mob2.js`: Bedienung und Stufen; `tri.js`: Dreiecke
- `near.py x,z`: nächste Adresse; `four.py aus a b c d`: vier Bilder auf ein Blatt

Kleinteile neu setzen: `python tools/kleinteile.py tools/quellen/umrisse_osm.json` (numpy, shapely). Dächer: `python tools/detect_roof.py` (numpy, scipy, pillow).
