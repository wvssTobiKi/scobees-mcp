# Notizen für den Skill „Lernpfad mit scobees aufbauen“

Gesammelt aus den ersten Praxisläufen (27.10.2026, Lernpfad „Datensicherheit mit RAID“, Fach „PB IT-Systeme kennenlernen und konfigurieren“). Jede Beobachtung ist zugeordnet: **Server** (im MCP-Server geändert) oder **Skill** (gehört in die Anleitung für Claude beim Kursaufbau).

## Aus dem ersten Praxislauf

| Beobachtung | Ort | Stand |
|---|---|---|
| „Wahlaufgabe“ löste HTTP 500 aus | Server | behoben: `aufgabentyp` = pflicht / extra / training / info (so heißen die Typen in scobees; „Wahlaufgabe“ gibt es nicht) |
| Drag-and-drop-Lückentext „brachte den Server zum Absturz“ | Server/Skill | `quiz-blanks-dnd` funktioniert (live geprüft). Der Fehler war vermutlich ein Markdown ohne `[[…]]`-Lücke → Fehlermeldung „keine Lücke gefunden“. Skill: Format `Text [[Antwort]] Text`, Distraktoren je Zeile `+ falsch`; echte Bild-Zuordnung (dropzoneImage) gibt es nur per Serlo-JSON |
| Unklar, was abzugeben ist | Skill | Jede Aufgabe mit Ergebnis braucht `art: abgabe_*` **und** einen Satz in `description_html`: „Gib … als … ab.“ `art: info` hat **kein** Abgabefeld – nur für reine Lese-/Erkundungsbausteine |
| Serlo-Arbeitsblatt sollte zuerst sichtbar sein | Skill | scobees zeigt oben die Beschreibung, darunter Material, dann das Arbeitsblatt. Beschreibung kurz halten (Auftrag in 1–3 Sätzen), alle Inhalte ins Arbeitsblatt; keine langen Theorietexte in `description_html` |
| „Zum Abgeben musst du eine Datei hochladen“ bei Quiz-Aufgaben; Reiter „Selbstkorrektur“ | Server | behoben: Der Server setzte für jede Aufgabe `requiredSubmissions: ["file"]` (das erzwingt in scobees eine Datei-Abgabe) und `selbstkontrolle` auf scobees-„Selbstkorrektur“ (= Vergleich mit Musterlösung nach Abgabe). Jetzt: `selbstkontrolle`/`info` = kind `task` ohne Abgabe; `abgabe_*` mit `abgabeformen` (file/pen/link); neu `abgabe_selbstkorrektur` für den Musterlösungs-Vergleich. Der Reiter „Reflexion“ ist eine scobees-Funktion, kein Feld des Servers |
| Zahleneingabe soll Einheit tolerieren | Server | behoben: `= 5 GB` setzt Wert 5 und Einheit GB; alternativ `unit: GB`. Lernende tippen nur die Zahl |
| Zuweisung scheitert: „Für dieses Fach existiert keine passende Fach-Differenzierung für den Lernenden“ | Skill | Lernende haben ihr Niveau **pro Fach**. Vor dem ersten Zuweisen prüfen, ob die Lerngruppe im Fach des Pfads ein Niveau hat – oder den Pfad in das Fach legen, in dem sie bereits arbeiten (`scobees_update_lernpfad subject_id`). Der Jahrgang spielt dafür keine Rolle |
| Lernpfad „noch inaktiv, alles Entwurf“ | Skill | Normalzustand: neue Pfade sind in der Bib (INACTIVE), Aufgaben DRAFT; sichtbar für Lernende erst nach Zuweisung in der Weboberfläche. Im Abschlussbericht so erklären, nicht als Mangel |

## Aus der Sichtprüfung als Schüler (Aufgaben A–D)

| Beobachtung | Ort | Stand |
|---|---|---|
| A `selbstkontrolle`: „Lernergebnis abgeben – Bist du fertig?“ ohne Upload | – | wie vorgesehen; Quiz prüft sich im Arbeitsblatt |
| B `abgabe_optional` mit file+link: Datei **oder** Link, aber „im Feld skizzieren“ geht nicht | Skill | Skizzieren = Abgabeform `pen` („PDF mit Stift“): Lernende annotieren ein PDF, das als Material an der Aufgabe hängt. Also `abgabeformen: ["pen"]` **und** eine PDF-Vorlage per `scobees_upload_material` |
| D `abgabe_selbstkorrektur`: nach Abgabe Reiter „Selbstkorrektur“, dort „Du bekommst die Musterlösung von deiner Lehrkraft“ | Skill | Musterlösung gehört dazu: `scobees_upload_material … als_musterloesung: true`; ohne sie ist der Schritt leer |
| Reiter „Reflexion“ immer vorhanden (gesperrt bis zur Abgabe) | – | scobees-Funktion des Lernplaners, nicht vom Server beeinflussbar |

## Aus Praxislauf 2 (Subnetting-Werkstatt)

| Beobachtung | Ort | Stand |
|---|---|---|
| `abgabeform: pen` wurde „angenommen“, aber nicht gespeichert | Server | behoben: Parameter werden jetzt gegen das Schema geprüft (unbekannte Namen, ungültige Werte → Fehlermeldung); `abgabeform` ist Alias für `abgabeformen` |
| `art: abgabe_pflicht_sc` ohne Fehler, aber ohne Wirkung | Server | behoben: Validierung; neue Art `abgabe_pflicht_selbstkorrektur` |
| „selbstkontrolle ohne Selbstkontroll-Kennzeichen“ | Skill | gewollt: das Kennzeichen ist scobees-Selbstkorrektur (Musterlösung nach Abgabe); Serlo-Quiz braucht es nicht. Im Bericht nicht als Mangel aufführen |
| Rundreise `quiz-input`: falsche Antworten wurden beim erneuten Speichern richtig | Server | behoben: `≠ Wert :: Hinweis` |
| `---` als Text, Zeilen in Spoiler zusammengezogen | Server | behoben: Trennlinie entfällt, jede Zeile ein Absatz |
| Extraaufgabe lag direkt im Lernpfad statt in einer Gliederung | Skill | Extra-/Trainingsaufgaben in eine Gliederung „Vertiefung“ legen oder gezielt `parent_id` einer Phase wählen |
| PDF-Vorlage für `pen` und Musterlösung wurden korrekt erzeugt und angehängt | – | funktioniert; Vorlage: Claude erzeugt das PDF lokal und übergibt den Pfad |

### Sichtprüfung als Schüler (Subnetting-Werkstatt, 27.10.2026, scobees-mcp 0.1.4)

| Beobachtung | Ort | Stand |
|---|---|---|
| 1.1 `info`: Schaltfläche „Infoinput erledigt“ statt Abgabe | – | wie vorgesehen; reine Lese-Bausteine so anlegen |
| 2.1 `quiz-blanks-dnd`: Wortspeicher mit Distraktoren, Ziehen und Prüfen funktionieren | – | bestätigt |
| 3.1 `abgabeformen: ["pen"]` + PDF-Vorlage: Stiftwerkzeuge über dem PDF, Ausfüllen und Abgabe möglich; Hinweis „Zum Abgeben musst du auf dem PDF schreiben“ | – | bestätigt; `pen` verlangt zwingend ein PDF als Material |
| 4.1 `abgabe_pflicht_selbstkorrektur` + Musterlösung: Reiter „Selbstkorrektur“ zeigt Abgabe und Musterlösung nebeneinander; Lernende können zum Vergleich auch das Auftrags-PDF wählen | – | bestätigt |
| Serlo-Arbeitsblatt heißt in der Materialkachel immer „Serlo-Inhalt“ | – | nicht änderbar: das Arbeitsblatt ist ein einzelnes Feld der Aufgabe (`taskDescription`) ohne Namen, die Beschriftung ist fester Oberflächentext. Orientierung geben daher Aufgabentitel, Beschreibung („Ergebnis: …“) und die erste Überschrift im Arbeitsblatt – Skill: Arbeitsblatt immer mit sprechender H1 beginnen |

## Didaktische Leitplanken (Entwurf)

- **Situationsbeschreibung** als eigene erste Gliederung mit einer `info`-Aufgabe (Auftrag, Rolle, Kunde) und ggf. Material (Ticket, Mail) als Anhang.
- **Theorie in Häppchen**: eine Gliederung pro Thema, Arbeitsblatt mit max. 1–2 Bildschirmseiten Text, dann sofort Kontrolle.
- **Kontrollform passend zum Inhalt**: Begriffe/Zuordnung → `quiz-blanks`/`quiz-blanks-dnd`; Entscheidung → `quiz-sc`; Mehrfacheigenschaften → `quiz-mc`; Rechnung → `quiz-input` mit Einheit; Begründung → `quiz-text` oder Abgabe.
- **Differenzierungen**: ohne Angabe für alle Niveaus; bei getrennten Varianten je Aufgabe ein Niveau. Der Pfad zeigt das Aggregat.
- **Aufgabentyp**: `pflicht` für den roten Faden, `extra`/`training` für Vertiefung und Übung (zählen nicht zum Pflicht-Fortschritt), `info` für Infobausteine.
- **Interaktive Inhalte**: eigenständige HTML-Simulationen als Material anhängen (laufen direkt im Browser, siehe Ohm-Rechner/RAID-Lab); Bilder fürs Arbeitsblatt mit `scobees_upload_bild`; GeoGebra/YouTube per URL-Zeile.
- **Abschlussbericht an die Lehrkraft**: Baum mit IDs, was manuell bleibt (Zuweisung, Sichtprüfung), bekannte Grenzen (keine Bild-Zuordnung per Markdown).

## 12.11.2026: Abbildungen von Kachelbildern getrennt (0.1.11)

Rückmeldung aus der Praxis: Kachelbilder (Titelbild, Gliederung, Aufgabe) entstehen gut, Abbildungen auf den Arbeitsblättern dagegen zu selten oder am Zweck vorbei. Ursache im Skill-Text: Die Rückfrage in Schritt 1 führte „Abbildungen im Arbeitsblatt“ als vierte Bild-Ebene neben den Kacheln und stellte alle unter „teuerster Teil der Arbeit“; die Begriffe Bild, Abbildung, Darstellung, Skizze und Diagramm wechselten; nirgends stand, wie eine Abbildung entsteht und wann sie gut ist.

Entscheidungen der Lehrkraft: Kachelbilder sind Schmuck und optional. Fachabbildungen und Situationsillustrationen dienen dem Lernfortschritt und sind Pflicht, als feste Regel. Für mitgebrachte Abbildungen wird gefragt: übernehmen, als Grundlage, neu erstellen.

Erfahrung beim Ausprobieren des Herstellungswegs: Eine nach den Regeln gezeichnete Messschaltung sah im SVG-Quelltext richtig aus, im gerenderten PNG war die Beschriftung links der Spannungsquelle am Bildrand abgeschnitten. Deshalb ist „rendern und ansehen“ ein fester Schritt und der 40-px-Rand eine Zeichenregel. `scobees_upload_bild` liefert SVG und PNG korrekt aus; PNG ist der Normalfall, weil es auf jedem Gerät gleich aussieht.

Noch offen: ein vollständiger Praxislauf mit der neuen Fassung (Testfall `neu-bfs-dual-subnetting` oder die nächste echte Lernsituation).

## 12.11.2026: Erkenntnisse aus einem Praxislauf (0.1.12)

Beim Aufbau einer Lernsituation wurden die Bilderfrage und der Grobplan übersprungen; eine Aufgabe und ein Einstiegstext gingen ungesehen nach scobees. Der Grobplan war im Skill zwar als „immer“ markiert, stand aber erst in Schritt 4. Deshalb stehen die beiden Bedingungen jetzt als Sperren vor dem Ablauf, mit dem ausdrücklichen Satz, dass eine knappe Zusage vor dem gezeigten Plan keine Freigabe ist.

Die Darstellungsregeln (Etiketten der Kästen, Nummerierung nach Tabellen, Tabellenbreite, Codezeilen, gemischte Antworten, Satz vor dem Quiz) stammen aus der Vorschau „Ansicht Lernende“ und stehen in `references/markdown.md`. Die Bildunterschrift war in 0.1.11 als „ganzer Satz“ beschrieben; weil sie sichtbar unter der Abbildung steht, ist sie jetzt auf einen kurzen Satz begrenzt.

Bewusst nicht im Skill: konkrete Lernpfade, Klassen, Fächer und Jahrgänge einer Schule. Der Skill fragt danach; was für eine bestimmte Lernsituation gilt, gehört in die Unterlagen der Lehrkraft.

## 12.11.2026: Durchgang aus Schülersicht

Mit einem Dummy-Konto der Lehrkraft durchgespielt (Einzelheiten: API-Karte, Mitschrift 16). Drei Befunde haben Regeln des Skills geändert, die bisher auf Annahmen beruhten: (1) „Nach Reihenfolge“ sperrt nicht, der rote Faden muss aus dem Aufbau kommen. (2) Bei Stift-Abgaben sehen Lernende das PDF, nicht das Arbeitsblatt. (3) Quiz-Eingaben werden nicht gespeichert, Arbeitsblätter müssen in einem Zug zu schaffen sein. Die Sorge, beim Überschreiben eines Arbeitsblatts gingen Stände verloren, ist damit erledigt; die Vorsicht bei laufenden Lernpfaden bleibt, weil Änderungen sofort wirken.

Die eigene Test-Abbildung hat nebenbei zwei Zeichenregeln geliefert: Der Satz im Bild stand doppelt (einmal gezeichnet, einmal als Bildunterschrift), und 20 px Schrift waren in der halben Bildschirmbreite knapp.

## 12.11.2026: Zweiter Block mit dem Dummy-Konto

Zwei Befunde mit Folgen für den Aufbau jeder Lernsituation: (1) Ein Anhang verdrängt das Arbeitsblatt aus der Startansicht, und der Wechsel zwischen Anhang und Arbeitsblatt leert die Quizfelder. Das bisherige Muster „Arbeitsblatt mit Quiz plus HTML-Simulation als Material an derselben Aufgabe“ funktioniert für Lernende also schlecht; Simulation und Quiz gehören in zwei aufeinanderfolgende Aufgaben. (2) In einem zugewiesenen Lernpfad gibt es keinen Entwurfszustand: Was über die Schnittstelle entsteht, steht sofort bei den Lernenden. Der Server warnt deshalb jetzt selbst, damit die Regel nicht allein vom Skill abhängt.

## 12.11.2026: Reihenfolge – eine falsche Schlussfolgerung korrigiert (0.1.13)

In 0.1.12 stand im Skill, „nach Reihenfolge“ sperre nicht, und der rote Faden müsse allein aus dem Aufbau kommen. Der Befund war richtig beobachtet, die Erklärung falsch: Die Einstellung saß am falschen Element. Aufgefallen ist das erst beim Zurücklesen eines Lernpfads, den die Lehrkraft in der Weboberfläche gebaut hatte. Lehre für künftige Tests: Wenn sich die Plattform anders verhält als ihre Oberfläche verspricht, zuerst einen in der Oberfläche gebauten Lernpfad über die Schnittstelle lesen und mit dem eigenen vergleichen.

## 16.11.2026: Abgleich mit einem Unterrichts-Repository (0.1.14)

Die Lehrkraft pflegt ihre Lernsituationen in einem eigenen Repository mit einem Ausgabeprofil für scobees. Dort hatten sich allgemeine Regeln angesammelt, die eigentlich in den Skill gehören. Nach dem Abgleich führt das Profil allgemeine Regeln nicht mehr doppelt; was im Skill fehlte, ist mit 0.1.14 übernommen. Aufgefallen ist dabei auch, dass in Claude Desktop tagelang noch der Skill 0.1.9 eingebunden war, während der Server schon 0.1.13 war: Der Skill wird nicht mit der Erweiterung aktualisiert, sondern muss von Hand ersetzt werden, und eine laufende Unterhaltung behält die Fassung, mit der sie begonnen hat.

Zwei Korrekturen an eigenen Festlegungen: Die Du-Form war als allgemeine Regel zu eng (Fachschule Technik: Sie). Und „erst danach weist die Lehrkraft zu“ las sich wie eine Sperre für die Lehrkraft; gemeint ist eine Empfehlung, verbindlich ist die Prüffolge nur für den Skill selbst.

## 16.11.2026: Abstand und ein Hänger im Umwandler (0.1.15)

Die Lehrkraft hatte für Arbeitsschritte eine Form gefunden, die in der Ansicht für Lernende gut aussieht, aber ein unsichtbares Zeichen im Quelltext braucht. Der Wunsch nach einer lesbaren Schreibweise hat nebenbei einen alten Fehler aufgedeckt: Hätte ein Dialog `:::abstand` oder `:::schritt` mit dem Server 0.1.14 ausprobiert, wäre die Umwandlung in einer Endlosschleife hängen geblieben. Der Fehler steckte seit der ersten Fassung in der Absatz-Erkennung und fiel nie auf, weil alle Tests gültiges Markdown verwendeten. Die neuen Tests füttern die Umwandlung deshalb gezielt mit Zeilen, die nur wie ein Blockanfang aussehen.

## 16.11.2026: Prüfung auf interaktive Elemente sichtbar gemacht (0.1.17)

In einem Praxislauf entstanden zu drei Theorie-Aufgaben nur Abbildungen. Der Wortlaut in 2a war eindeutig („Lässt sich das Prinzip ausprobieren, beobachten oder vergleichen?“), aber das Ergebnis der Prüfung musste nirgends stehen. Bei den Abbildungen gibt es diese Stelle (`ohne_abbildung`), bei den interaktiven Elementen fehlte sie.

Entschieden: keine dritte Sperre, sondern eine Pflichtangabe im Grobplan (`interaktiv` / `ohne_interaktiv`), die die Vorlage selbst einfordert. Eine fehlende Angabe ist für die Lehrkraft rot sichtbar; die zweite Sperre nennt sie als Bedingung für die Freigabe. Die Vorlage erkennt Theorie-Aufgaben an der Marke „Theorie …“; das ist eine Konvention, kein Feld, und hängt daran, dass die Marke gesetzt wird.

Dabei aufgefallen: 2a und der Beispielplan hängten die Simulation an die Theorie-Aufgabe, Schritt 6 verbot genau das. Jetzt steht die Regel einmal in Schritt 6, 2a verweist darauf. Die Reihenfolge ist Theorie, dann Simulation, passend zu „erst rechnen, dann prüfen“. Die Tabelle der Mittel ist geteilt, weil sie Kontrollformen (Drag-and-drop, Auswahl) als interaktive Elemente führte.

Offen: ob die Abgrenzung (Video und PDF-Vorlage zählen nicht) im Unterricht trägt; ob eine Simulationsaufgabe mit `aufgabentyp: info` statt Pflicht sinnvoller ist, wenn sie niemanden aufhalten soll.

## 16.11.2026: Rückmeldungen aus einem Lernpfad mit 14 Aufgaben (0.1.18)

Dreizehn Beobachtungen aus dem Aufbau eines Lernpfads. Einsortiert nach der Frage, ob etwas an scobees liegt oder eine didaktische Entscheidung ist, die auch für ein PDF oder Moodle gälte. Ersteres steht hier vollständig; Letzteres (Auftrag oben, Hinweisniveau je Bildungsgang) steht hier nur als kurze Rückfallregel mit dem Vorrang der Quelle, weil der Skill auch ohne Unterlagen der Lehrkraft arbeitet.

Der Wunsch nach einem Kopierwerkzeug hat einen Endpunkt wieder hervorgeholt, der in einer früheren Mitschrift als „für ganze Lernpfade“ abgelegt war: Die damalige Fehlermeldung bezog sich auf das Ziel, nicht auf die Quelle. Eine einzelne Aufgabe lässt sich sehr wohl kopieren, wenn das Ziel die Wurzel ist. Der Wunsch `cover_image_von` (Kachelbild einer anderen Aufgabe wiederverwenden) ist zurückgestellt, weil die Kopie das Kachelbild mitbringt.

Dass ein Skill nach einer Zusammenfassung des Dialogs nur noch gekürzt im Kontext steht, lässt sich im Skill selbst nur ansprechen, nicht verhindern. Ob der Satz am Anfang von `SKILL.md` etwas bewirkt, zeigt erst der nächste lange Dialog.

## 23.11.2026: Gegenlesen eines Lernpfads aus der Weboberfläche (0.1.19)

Siebzehn Rückmeldungen aus einem Dialog, der einen zugewiesenen Lernpfad gegengelesen und korrigiert hat. Drei davon waren Fehler des Servers (widersprüchlicher Status, gekürzte Beschreibung, leere Abgabeformen); sie hatten zur Folge, dass der Lehrkraft gemeldet wurde, Aufgaben seien womöglich nicht sichtbar. Der Status ist jetzt unterhalb der Wurzel ganz entfallen, weil kein Wert dort etwas bedeutet; ein Feld „für Lernende sichtbar“ gibt es bewusst nicht, weil die Sichtbarkeit am Niveau der einzelnen Lernenden hängt und das Schülerdaten sind. Was sich prüfen lässt, prüft die neue Niveau-Warnung.

Der wichtigste Befund des Dialogs kam aus einem Hinweistext (`scobees_list_tags`: Lernende sehen nur Aufgaben ihres Niveaus): Alle Aufgaben trugen nur eines von drei Niveaus. Solche Hinweise im Werkzeugergebnis wirken besser als dieselbe Aussage in einer Referenzdatei; die Niveau-Warnung steht deshalb im Ergebnis von `scobees_get_lernpfad` und nicht nur im Skill.

Der vierte gemeldete Punkt war kein Fehler, aber der lehrreichste: Der Dialog arbeitete mit dem Skill-Text einer deutlich älteren Fassung, vermutlich, weil ein Dialog den Text behält, den er einmal geladen hat (nachprüfen ließ sich das von außen nicht). Der Satz „nach einer Zusammenfassung neu lesen“ aus 0.1.18 konnte dort nicht wirken, weil er im alten Text nicht steht. Abhilfe an der einzigen Stelle, die auch ein solcher Dialog neu liest: Der Server nennt seine Version in den Startanweisungen und in `scobees_me`.

Ein Feld „hat Abgaben“ wurde gewünscht und nicht gebaut; die Daten liegen hinter der Sperrliste. Der Skill behandelt deshalb in einem zugewiesenen Lernpfad jede Aufgabe als bearbeitet, bis die Lehrkraft etwas anderes sagt, und trennt unkritische von kritischen Änderungen. Was kritisch heißt, hat ein Test mit einem Dummy-Konto geklärt: Abgegeben bleibt abgegeben, die Abgabe zeigt aber den alten Wortlaut, und ein entferntes Niveau blendet auch abgegebene Aufgaben aus.

Offen: Wie die Lehrkraft eine Abgabe zu einer nachträglich geänderten Aufgabe in der Lerndoku sieht.

## 25.11.2026: Stift-Abgabe allein sperrt hochgeladene Dateien aus (0.1.20)

Aus dem Unterricht: Eine Aufgabe mit PDF-Vorlage hatte nur „Stift auf PDF“ als Abgabeform, so wie es der Skill bis dahin vorsah. Lernende, die die Vorlage heruntergeladen, in einer Notiz-App ausgefüllt und wieder hochgeladen hatten, konnten nicht abgeben. Sie fanden selbst heraus, dass ein Strich mit den Stiftwerkzeugen von scobees die Abgabe freischaltet. Die Schülerseite prüft je Abgabeform getrennt: Datei = mindestens eine hochgeladene Datei, Stift = mindestens ein Strich, Link = ein Link; bei mehreren Formen mit der Regel „eine reicht“ genügt eine davon.

Folge für den Skill: Eine PDF-Vorlage bekommt immer Datei und Stift zusammen, und die Beschreibung nennt beide Wege. Die alte Regel stammte aus der Sicht der Lehrkraft („hier soll gezeichnet werden“) und übersah, dass Lernende auf Tablets ihre gewohnte App benutzen.

Offen aus demselben Tag (nicht in 0.1.20): Bei umfangreichen Arbeitsblättern lädt die Seite auf dem iPad beim Abgeben neu; gemessen ist, dass das Bild der Abgabe je Element rund 80 KB Zwischendaten braucht. Eine Größenregel für Arbeitsblätter folgt, wenn die Grenze am iPad bekannt ist.

## 15.12.2026: Etikett und Titel bei Kästen (0.1.21)

Aus dem Unterricht, als Übergabe aus einem Dialog zur Unterrichtsvorbereitung: Lernende lasen über Kästen Überschriften wie „Beachte Passt das?“ und „Beispiel Ihr Auftrag“. Der Skill nannte zu jedem Kastentyp das Etikett, sagte aber nicht, was mit einem eigenen Titel geschieht.

Befund im Code der Schülerseite (scobees 96.1): Die Kopfzeile eines Kastens besteht aus Symbol, Etikett und Titel, ohne Trennzeichen. Nur `blank` hat weder Symbol noch Etikett. Der Editor kennt zehn Typen; `approach` („Vorgehen“) und `remember` („Merke“) fehlten dem Server, `warning` gibt es im Editor nicht.

Der Server hat das Problem mitverursacht: Ein Kasten ohne Typ wurde zu `note`. Wer `:::box Ihr Auftrag` schrieb, bekam „Beachte Ihr Auftrag“.

Folge: Ohne Typ entsteht `blank`; die Umwandlung warnt mit dem Wortlaut, den Lernende sehen; der Skill verlangt die Prüffrage „Etikett und Titel laut hintereinander lesen“. Ein Trennzeichen fügt der Server nicht ein, weil der Titel dann beim Zurücklesen anders aussähe als geschrieben.

Geprüft in der Vorschau „Ansicht Lernende“ mit einer Probe-Aufgabe, die jeden Typ einmal enthält: Alle neun Etiketten erscheinen wie in der Tabelle des Skills; das Etikett steht in Farbe und normaler Stärke, der Titel fett in Schwarz direkt dahinter; „Vorsicht – Kurzschlussgefahr“ liest sich als eine Überschrift; `blank` zeigt nur den fetten Titel.

Offen: Bestehende Lernpfade sind nicht durchsucht; die Änderung repariert vorhandene Kästen nicht.

## 20.12.2026: Schutz vor eingeschleusten Anweisungen (0.1.22)

Ausgangslage: Abgaben von Lernenden kommen wegen der Sperrliste nie ins Modell; die realistischen Quellen für eingeschleuste Anweisungen sind Lernpfade anderer Lehrkräfte im selben Fach und Unterlagen, aus denen ein Lernpfad gebaut wird. Der größte mögliche Schaden lag bei den Upload-Werkzeugen: Sie nahmen jeden lokalen Pfad an, `scobees_upload_bild` legt Dateien öffentlich ab und prüfte nur die Endung.

Entscheidungen:

- Der Schutz sitzt im Server (`src/dateischutz.js`), weil ein Skill-Text einen fehlgeleiteten Dialog nicht bindet. Der Skill sagt zusätzlich, wie mit gelesenen Aufforderungen umzugehen ist.
- Ohne Ordnerfreigabe gilt eine Sperrliste, keine Erlaubnisliste. Grund: Dateien für einen Lernpfad entstehen an wechselnden Orten (Arbeitsordner von Claude unter dem Temp-Ordner, verbundene Ordner, Downloads); eine Erlaubnisliste als Vorgabe hätte nach dem Update jeden Upload scheitern lassen, bis die Einstellung gesetzt ist. Wer enger fassen will, trägt Ordner ein.
- Der Temp-Ordner bleibt auch mit Ordnerfreigabe erlaubt, sonst ließen sich im Dialog erzeugte Abbildungen nicht hochladen.
- Keine Stichwortsuche nach „verdächtigen“ Sätzen: Sie ist leicht zu umgehen und schlägt bei Unterricht über KI falsch an. Gemeldet wird nur, was objektiv verborgen ist. Zeichen ohne Breite zählen erst als Kette von acht, weil einzelne in Emojis und in jeder Abstandszeile (`U+200E`) stehen.
- `confirm` bleibt, wie es ist: Es verhindert Versehen, keine Absicht. Die Bestätigung durch einen Menschen kann nur der Client leisten; dafür sind die Werkzeuge jetzt eingestuft.

Geprüft am 20.12.2026 gegen scobees 97.0: scobees speichert einen HTML-Kommentar und `display:none` in der Beschreibung einer Aufgabe unverändert und liefert beides zurück; verborgener Text ist also ein tatsächlich offener Weg, und der Server meldet ihn. In den eigenen Lernpfaden des Testkontos (212 Elemente) schlägt die Erkennung nirgends an.

Nicht geprüft: wie Claude Desktop die Einstufung anzeigt und wie die Einstellung „Ordner für Uploads“ im Dialog der Erweiterung aussieht (beides sieht nur die Lehrkraft).

## 20.12.2026 – Kastenkopf: nie Etikett und Titel zugleich (0.1.23)

Anlass: Nach der Umstellung auf `blank` (0.1.21) fiel der Lehrkraft auf, dass ein Kasten mit eigenem Titel als einziger kein Symbol hat. Zwei Anläufe am selben Tag haben nicht getragen und sind wieder zurückgenommen:

1. Ein Zeichen (🚩) vor jedem eigenen Titel. Ergebnis: das Zeichen stand an fast hundert Kästen und sagte an keinem etwas; der Auftrag sah aus wie eine Randbemerkung. Die Lehrkraft: kein Symbol-Overkill.
2. Etikett behalten und den Titel mit Gedankenstrich anschließen (Regel aus 0.1.21). Ergebnis: Der Wortlaut stimmt, das Bild nicht. scobees setzt das Etikett farbig und normal, den Titel schwarz und fett in dieselbe Zeile; genau das war der Ausgangspunkt der Übergabe vom 15.12.

Geprüft in „Ansicht Lernende“ (scobees 97.0): Etikett und Titel in einer Zeile; Titel als fette erste Zeile im Kasten; Titel als fetter Satzanfang; Zeilenumbruch im Titel (scobees speichert ihn, zeigt aber eine Zeile); Titel ohne Etikett; `🚩`, `✅` und `🎯` am Titelanfang.

Entscheidungen der Lehrkraft:

- Im Kastenkopf steht nie beides. Eine eigene Überschrift in einem Kasten mit Etikett ist die fette erste Zeile im Kasten.
- Der Auftrag bekommt 🎯 vor dem Titel, als einziges eigenes Zeichen. Andere Kästen mit eigenem Titel bleiben ohne Zeichen.
- Der Umwandler stellt nichts selbst um; der Server warnt.

Bestehende Arbeitsblätter: umgestellt wurde direkt im Serlo-Dokument, nicht über Markdown, damit kein anderer Baustein durch die Rückübersetzung läuft. Die fette Zeile wird als erster Absatz in den ersten Textbaustein des Kastens gesetzt (so erzeugt es auch der Umwandler; die Zeile steht dann ohne Abstand über dem Text). Vor jedem Lauf gesichert, danach zurückgelesen: außerhalb der Kästen unverändert, je Kasten derselbe Wortlaut.

Lehre für den Ablauf: Gestaltungsfragen erst an einer Beispiel-Aufgabe im Testfach zeigen und entscheiden lassen, dann in zugewiesenen Lernpfaden ändern.

Nicht geprüft: das Aussehen von 🎯 auf dem iPad (Emoji-Schrift des Geräts).

## 21.12.2026 – Gelingensnachweis als Aufgabentyp (0.1.24)

Anlass: Die Lehrkraft wollte Gelingensnachweise einbinden, kannte die Funktion aber noch nicht. Überblick in `gelingensnachweise-ueberblick.md`.

Entschieden:

- Der Skill schlägt keinen Gelingensnachweis von sich aus vor. Er hängt an Terminen und Absprachen der Schule, die der Server nicht sieht.
- Der Server speichert ohne Abgabe. In der Vorschau zeigte ein Gelingensnachweis aus der Weboberfläche „Datei hochladen“ und den Abgabe-Hinweis neben „Antrag stellen“; ohne die Abgabe-Einstellungen bleibt nur „Antrag stellen“. Im Code der Schülerseite hängt der Antrag nicht an einer Abgabe.
- Keine Termine im Arbeitsblatt: Sie ändern sich, und die Aufgabe zeigt sie selbst.
- Termine lesen wurde nicht eingebaut: Es bräuchte eine Ausnahme in der Sperrliste, und die Antwort nennt Klassen und Gruppen.

Offen: wie die Schule Gelingensnachweise didaktisch einsetzt (einer je Lernpfad oder mehrere); Test auf der echten Schülerseite.
