# Markdown für interaktive Arbeitsblätter (scobees-mcp 0.1.23)

Der Server übersetzt Markdown in das Dokumentformat des Serlo-Editors. Was hier steht, ist live geprüft. Unsicheres vorher mit `scobees_markdown_vorschau` testen – das Werkzeug meldet in `warnungen[]`, wenn eine Umwandlung zwar gelingt, aber nicht ganz das zeigt, was der Quelltext nahelegt (siehe unten bei Kästen, bei Betonung und bei `quiz-blanks`).

## Grundelemente

```markdown
# Sprechende Überschrift (erste Zeile jedes Arbeitsblatts)
Absatz mit **fett**, *kursiv*, `code`, [Link](https://…) und $U = R \cdot I$ (LaTeX inline). `_kursiv_` mit Unterstrich funktioniert ebenso, außer innerhalb eines Worts (z. B. in `u_e`, `U_ref` bleibt der Unterstrich Text statt Betonung zu werden) – kommt beim Zurücklesen aber immer als `*kursiv*` zurück, gleiche Bedeutung, andere Schreibweise; `scobees_markdown_vorschau` weist darauf hin.

- Aufzählung
1. nummeriert

| Kopf | Kopf |
|---|---|
| Zelle | Zelle |

> Hinweis-Box (Zitat)

![Bildunterschrift als ganzer Satz](URL aus scobees_upload_bild)

https://www.geogebra.org/m/…      (Zeile nur mit URL → GeoGebra-Applet; YouTube/mp4 → Video)
```

Jede Zeile wird ein eigener Absatz; Leerzeilen sind nicht nötig. `---` wird ausgelassen (Serlo hat keine Trennlinie): Abschnitte mit Überschriften trennen. Geschütztes Leerzeichen (U+00A0) und schmales geschütztes Leerzeichen (U+202F), z. B. zwischen Zahl und Einheit (`10 kΩ`), bleiben über die Rundreise erhalten – live geprüft, auch in Tabellenzellen.

## Kästen und Aufklappen

```markdown
:::box attention
Text unter dem Etikett „Vorsicht“
:::

:::box blank 🎯 Ihr Auftrag
Text unter dem eigenen Titel
:::

:::box note
**Erster Stand**

Text unter dem Etikett „Beachte“; die eigene Überschrift steht als fette erste Zeile im Kasten
:::
```
Typen und das Etikett, das Lernende über dem Kasten sehen:

| Typ | Etikett | Typ | Etikett |
|---|---|---|---|
| `note` | Beachte | `quote` | Zitat |
| `attention` | Vorsicht | `definition` | Definition |
| `example` | Beispiel | `theorem` | Satz |
| `approach` | Vorgehen | `proof` | Beweis |
| `remember` | Merke | `blank` | kein Etikett, kein Symbol |

Ohne Typ (`:::box Titel`) entsteht `blank`. Den Typ `warning` kennt scobees nicht; der Kasten sieht aus wie `blank`, für Warnungen `attention` nehmen. Den Typ nach dem Etikett wählen: Ein Arbeitsauftrag in einem `quote`-Kasten trägt die Überschrift „Zitat“. Aufzählungen im Kasten funktionieren. Bilder funktionieren auch innerhalb einer Box oder eines Spoilers (`![…](URL)`), live geprüft.

**Etikett und Titel.** scobees setzt das Etikett ohne Trennzeichen direkt vor den Titel, in derselben Zeile: das Etikett farbig und in normaler Stärke, den Titel schwarz und fett. `:::box note Passt das?` ergibt „Beachte **Passt das?**“. Zwei Schriftarten in einer Zeile sehen unruhig aus; ein Gedankenstrich dazwischen ändert den Wortlaut, nicht das Bild, und ein Zeilenumbruch im Titel wirkt nicht (geprüft).

- **Im Kastenkopf steht nie beides**: entweder das Etikett (Typ ohne Titel) oder ein eigener Titel (`blank`).
- Braucht ein Kasten mit Etikett eine eigene Überschrift, steht sie als fette erste Zeile im Kasten, danach eine Leerzeile: `:::box attention`, darunter `**Wenn der Raspberry Pi nicht startet**`. Die Zeile erscheint direkt unter dem Etikett, ohne Abstand zum Text.
- Der Auftrag ist ein `blank`-Kasten mit dem Zeichen 🎯 vor dem Titel: `:::box blank 🎯 Ihr Auftrag` (oder „Dein Auftrag“, je nach Ansprache). Er steht in fast jeder Aufgabe und scobees hat keinen Typ dafür; das Zeichen macht ihn auffindbar.
- 🎯 ist das einzige eigene Zeichen. Andere Kästen mit eigenem Titel bleiben ohne Zeichen, und in Kastentitel kommen keine weiteren Emojis: Ein Zeichen, das an vielen Kästen steht, sagt an keinem etwas.
- Oft macht das passende Etikett den Titel überflüssig: Arbeitsschritte in `approach` („Vorgehen“) statt „So gehst du vor“ als Titel, Merksätze in `remember` („Merke“), Hinweise in `note`, das Szenario-Zitat der Teamleitung in `quote`. Wiederholt der Titel nur das Etikett („Achtung“ in `attention`, „Merke“ in `note`), entfällt er.
- Der Server meldet jeden Kasten mit Etikett und Titel in `warnungen[]` mit dem zusammengesetzten Wortlaut, auch bei einem Titel mit Gedankenstrich.

```markdown
:::spoiler Lösungshinweis
Text, mehrere Zeilen erlaubt
:::
```

## Code und Gleichungen

````markdown
```cpp
void loop() {}
```

```math
| Ohmsches Gesetz anwenden
U = R \cdot I | nach I umstellen
I = \frac{U}{R} | Werte einsetzen
= 3\,\mathrm{A}
```
````
Im `math`-Block erklärt der Text nach `|` den Schritt **zur nächsten Zeile**; eine Zeile, die nur mit `|` beginnt, ist die Einleitung.

## Quizze

````markdown
```quiz-sc
Welche Adresse ist die Broadcastadresse von 192.168.10.0/25?
- [x] 192.168.10.127 :: Richtig – die letzte Adresse des Subnetzes.
- [ ] 192.168.10.128 :: Das ist schon die Netzadresse des nächsten Subnetzes.
- [ ] 192.168.10.255
```
````
`quiz-mc` gleich, mehrere `[x]`. `:: Text` ist die Rückmeldung je Antwort.

````markdown
```quiz-input
Wie viele Hosts passen in ein /25-Netz?
= 126 Hosts
≠ 128 :: Netz- und Broadcastadresse abziehen.
≠ 127 :: Eine Adresse zu viel – Netz- und Broadcastadresse sind zwei.
```
````
`= Wert Einheit` trennt die Einheit ab und zeigt sie neben dem Feld; alternativ `unit: Hosts`. Mehrere `=` für Komma und Punkt (`= 8,4` und `= 8.4`). `≠ Wert :: Hinweis` ist ein typischer Fehler mit Rückmeldung. Verglichen wird zeichengenau (live geprüft in der Vorschau, scobees 94.6): `8.40` gilt nicht als `8,4`, `100` nicht als `0100`. Jede zulässige Schreibweise braucht deshalb ein eigenes `=`. Echte Zahlen werden als Zahleneingabe angelegt, alles andere als Texteingabe (Groß/Klein egal): IP-Adressen und Netzmasken (`= 172.16.40.1`), Versionsnummern, Bitmuster mit führender Null (`= 0100`) und Wörter. Beides funktioniert für Lernende gleich.

````markdown
```quiz-blanks
Strom wird in [[Ampere|A]] gemessen, Spannung in [[Volt|V]].
```
````
Tippen; `|` trennt zulässige Schreibweisen. Nur, wenn die Schreibweise eindeutig ist.

````markdown
```quiz-blanks-dnd
Eine IPv4-Adresse hat [[32]] Bit, aufgeteilt in vier [[Oktette]].
+ 16
+ Gateway
```
````
Drag-and-drop mit Wortspeicher; `+ …` sind Distraktoren. Robuste Standardform für Begriffe. Jede Zeile bleibt ein eigener Absatz. Eine Lückenantwort oder ein Distraktor als Formel (`[[$U=R\cdot I$]]`) wird als bloßer mathematischer Ausdruck verglichen (Serlo stellt Lückenantworten nicht als gerenderte Formel dar, nur Fließtext außerhalb der Lücke); `$…$` darf geschrieben werden, wird beim Speichern aber abgeschnitten; `scobees_markdown_vorschau` und `scobees_create_aufgabe`/`scobees_update_aufgabe` melden das in `warnungen[]`.

````markdown
```quiz-text
Begründe, warum das Gäste-WLAN ein eigenes Subnetz bekommt.
```
````
Freitext ohne automatische Prüfung; Lösungshinweis als Spoiler darunter oder Abgabe mit Musterlösung.

## Abstand

```markdown
Text zum ersten Schritt.
:::abstand
**Schritt 2: Titel**
```

Leerzeilen und Zeilen nur mit Leerzeichen erzeugen **keinen** Abstand; die Umwandlung verwirft sie. Eine Zeile `:::abstand` erzeugt eine Zeile Abstand. Technisch ist das ein Absatz mit dem unsichtbaren Zeichen U+200E; ein Absatz ganz ohne Inhalt hat in scobees keine Höhe. Beim Zurücklesen erscheint er wieder als `:::abstand`, auch wenn er früher als Zeile mit dem unsichtbaren Zeichen geschrieben wurde. Bei `scobees_patch_arbeitsblatt` deshalb `:::abstand` in `alt` und `neu` verwenden, nicht das Zeichen.

Gemessen in der Ansicht für Lernende (scobees 94.6, Schrift 18 px, Zeile 24 px):

| Übergang | Abstand |
|---|---|
| Absatz → Absatz | 0 px |
| Absatz → `:::abstand` → Absatz | 24 px |
| Absatz → Aufzählung | 16 px, zwischen den Punkten 8 px |
| Aufzählung → Absatz | 30 px |
| Tabelle → Absatz | etwa 70 px ab der letzten Zeile |
| Kasten → Absatz | etwa 55 px ab dem Kastentext |
| Absatz → Überschrift 2 → Absatz | 29 px darüber, 24 px darunter |
| Absatz → `:::abstand` → Überschrift 2 | 53 px darüber |
| Aufzählung → Überschrift 2 | 59 px darüber |
| Absatz → Überschrift 3 → Absatz | 12 px darüber, 32 px darunter |
| Überschrift 1 → Absatz | 36 px darunter |
| Quiz → Absatz | etwa 31 px ab der Schaltfläche „Stimmt's?“ |
| Absatz → Frage im Quiz | etwa 33 px |
| Quiz → Überschrift 2 | etwa 54 px |

Daraus folgt: `:::abstand` wirkt nur nach einem Absatz. Am Anfang, nach einer Aufzählung, Tabelle, Abbildung, einem Kasten, Quiz oder einer Überschrift lässt der Server sie weg und meldet das in `warnungen[]`; sonst stünden dort 54 px und mehr statt 24. Sinnvoll ist sie vor Arbeitsschritten und vor einer Überschrift der Ebene 2, wenn ein Absatz vorausgeht (Regeln in `SKILL.md`). Überschriften der Ebene 3 vermeiden. Der Abstand unter einer Überschrift kommt aus der Formatvorlage von scobees und lässt sich nicht verkleinern.

Unbekannte Blöcke wie `:::schritt` gibt es nicht; die Umwandlung übernimmt sie als Text und meldet das in `warnungen[]`. Bekannt sind `:::box`, `:::spoiler` und `:::abstand`.

## So sieht es für Lernende aus (Vorschau und Dummy-Konto, scobees 94.6)

Das Arbeitsblatt belegt nur die linke Hälfte des Bildschirms; rechts stehen Zeit, Beschreibung und Material. Daraus folgt:

- **Tabellen** mit mehr als vier Spalten müssen seitlich gescrollt werden. Höchstens vier Spalten, kurze Zellen; breitere Vergleiche auf zwei Tabellen verteilen oder als Fachabbildung zeichnen.
- **Codeblöcke** haben Zeilennummern; lange Zeilen laufen aus dem sichtbaren Bereich und müssen seitlich gescrollt werden. Zeilen bis etwa 60 Zeichen, längere Befehle umbrechen.
- **Nummerierte Listen** beginnen nach einer Tabelle, einem Kasten, einer Abbildung oder einem Quiz wieder bei 1. Läuft eine Schrittfolge über so ein Element hinweg, die Schritte als Text schreiben: `**Schritt 5:** …`.
- **Bildunterschrift**: Der Text in `![…](URL)` steht sichtbar unter der Abbildung. Ein kurzer Satz, höchstens etwa zwölf Wörter.
- **Kästen** tragen ein Etikett je Typ, das direkt vor dem Titel steht (siehe oben). Im Kastenkopf steht nie beides: eine eigene Überschrift kommt als fette erste Zeile in den Kasten, der Auftrag ist `blank` mit 🎯 vor dem Titel, andere eigene Titel stehen ohne Zeichen.
- **Abbildungen** füllen die Breite der Arbeitsblatt-Spalte; die Bildunterschrift steht kursiv darunter. Steht derselbe Satz noch einmal in der Zeichnung, erscheint er doppelt.
- **Aufklapp-Blöcke** sind zugeklappt, zu sehen ist nur der Titel.
- **Eingaben bleiben nicht erhalten**: Nach Neuladen oder Verlassen der Aufgabe sind alle Quizfelder leer und die Antworten neu gemischt. Beim Abgeben speichert scobees ein Bild des ausgefüllten Arbeitsblatts als Teil des Lernergebnisses.
- **Anhänge verdrängen das Arbeitsblatt**: Hat die Aufgabe Material (PDF, Bild, HTML-Datei), steht links zuerst der erste Anhang, bei Stift-Abgaben das PDF mit den Stiftwerkzeugen. Das Arbeitsblatt ist dann nur über die Kachel „Serlo-Inhalt“ rechts erreichbar, und ein Wechsel zwischen den Kacheln leert alle Quizfelder.
- **Videos** (Zeile nur mit YouTube-Adresse) werden über youtube-nocookie.com eingebettet und starten beim Öffnen des Arbeitsblatts.
- **Auswahlfragen**: Die Antworten erscheinen in gemischter Reihenfolge.
- **Quiz prüfen**: Lernende tippen und bestätigen mit „Stimmt's?“; die Rückmeldung erscheint direkt darunter.

## Rundreise (Modus C)

`scobees_get_aufgabe` liefert das Arbeitsblatt als Markdown in genau dieser Syntax zurück (inklusive `≠`, `::`, `|`), `scobees_update_aufgabe` mit `arbeitsblatt_markdown` schreibt es komplett neu. Bausteine ohne Markdown-Entsprechung (Bild-Zuordnung, interaktives Video, H5P-Baustein) gehen dabei verloren: solche Aufgaben nur über `mit_serlo_json: true` lesen und per `serlo_json` zurückschreiben.

## Bekannte Grenzen

- Keine Bild-Zuordnung per Markdown (nur Serlo-JSON).
- Keine Rückmeldung je Lücke bei Lückentexten.
- Bilder liegen öffentlich bei Serlo.
- Ein Bild von einer fremden Adresse (nicht aus `scobees_upload_bild`) wird beim Öffnen auf jedem Gerät der Lernenden abgerufen; die Umwandlung meldet es in `warnungen[]`. Nur verwenden, wenn die Lehrkraft die Adresse genannt hat.
- Das Arbeitsblatt erscheint in der Schüler-Kachel immer als „Serlo-Inhalt“ (kein Namensfeld).
- H5P-Dateien kann scobees nicht abspielen; gehostete H5P-Inhalte als Link an der Aufgabe (`links`) sind noch nicht geprüft.
