# Gelingensnachweise in scobees: Überblick und Vorschlag

Stand 2026-12-21, scobees 97.0. Stufe 1 des Vorschlags ist seit Server 0.1.24 eingebaut; der Abschnitt „Was der Server heute kann“ beschreibt den Stand davor (0.1.23).

**Woher die Angaben stammen**

- Gelesen: Code der Lehrkraft- und der Schülerseite von scobees 97.0.
- In der Oberfläche gesehen (als Lehrkraft): Aufgaben-Editor mit Typ „Gelingensnachweis“, Konfig-Seiten „Räume für Gelingensnachweise“ und „Bereiche aktivieren“, „Ansicht Lernende“ einer Test-Aufgabe.
- Ausprobiert: eine Test-Aufgabe im Testfach als Gelingensnachweis gespeichert und über den Server gelesen und geändert.
- Nicht angesehen: alle Ansichten, die Lernende auflisten (Anträge, Anwesenheiten, Ergebnisse), und die echte Schülerseite.

## Was ein Gelingensnachweis ist

Ein Gelingensnachweis (GN) ist ein Aufgabentyp in einem Lernpfad, neben Pflicht-, Extra-, Trainingsaufgabe, Info und Diagnose. Er steht für eine Leistung, die Lernende vor einer Lehrkraft zeigen, zu einem Termin, mit Ergebnis „bestanden“ oder „nicht bestanden“. Die Begriffe (Einzahl, Mehrzahl, Abkürzung GN) kann jede Schule umbenennen.

Im Unterschied zu anderen Aufgaben gibt es kein „Abgeben und fertig“, sondern einen Antrag.

## Ablauf

1. **Schule richtet ein (Leitung):** Bereich „Gelingensnachweise“ aktivieren, Räume anlegen, wahlweise „Unterschrift bei GNs erforderlich“.
2. **Termine anlegen:** Datum, Zeit, Raum, Zahl der Plätze, buchbar für Jahrgänge, Klassen oder Gruppen, einzeln oder als wöchentliche Serie. Termine gelten schulweit und hängen nicht an einer Aufgabe.
3. **Lehrkraft legt die Aufgabe an:** Aufgabentyp „Gelingensnachweis“. Der Editor blendet dann Bearbeitungszeit, Sozial- und Aktivitätsform und die Einstellungen zur Abgabe aus und zeigt stattdessen die anstehenden Termine zur Information. Beschreibung, Material und interaktives Arbeitsblatt bleiben.
4. **Lernende stellen einen Antrag:** In der Aufgabe sehen sie das Arbeitsblatt und rechts die verfügbaren Termine, wählen einen und melden sich an. Gibt es keine Termine und ist kein Raum vorgeschrieben, geht der Antrag auch „ohne Termin“.
5. **Lehrkraft entscheidet:** Antrag genehmigen, ablehnen, auf einen anderen Termin verschieben oder stornieren. Nach einer Ablehnung ist ein neuer Antrag erst am Folgetag möglich.
6. **Termin:** Anwesenheit dokumentieren.
7. **Ergebnis:** bestanden oder nicht bestanden, mit Prozent und Begründung in den Kategorien Gesamt, Mündlich und Mappe; wahlweise Elternunterschrift.
8. **Lernbericht:** eigener Abschnitt mit den Gelingensnachweisen.

Für Lehrkräfte liegen die Schritte 5 bis 7 in der Lerndoku: „Übersicht aktuelle GN-Anträge“, „GN-Anträge“, „Anwesenheiten GN“, „GNs pro SuS“.

Eine Besonderheit: Schaltet die Schule den Bereich „Lernpfade“ ab, bleiben nur Aufgaben vom Typ Gelingensnachweis nutzbar, und Lernpfade ohne eine solche Aufgabe sind gesperrt.

## Bausteine und Schnittstellen

| Baustein | Aufruf | Personenbezug |
|---|---|---|
| Aufgabe vom Typ GN | `POST lerninput/task` mit `taskType: "Gelingensnachweis"` (derselbe Aufruf wie bei jeder Aufgabe) | nein |
| Lernpfad enthält GN | Feld `containsGelingensnachweis` an der Wurzel | nein |
| Termine | `gelingensnachweis/slots`, `…/series/{id}`, `…/slot-requirement` | Zahl der Anmeldungen, Namen von Klassen und Gruppen |
| Räume | eigene Raum-Aufrufe unter Konfig | nein |
| Anträge | `gelingensnachweis/registrations` samt `approve`, `reject`, `move`, `task`, `cancel`, `attendance` | ja |
| Übersicht je Fach und Gruppe | `gelingensnachweis/overview` | ja |
| Ergebnisse, Elternunterschrift | Prüfungs-Aufrufe (`exam…`) | ja |
| Schul-Einstellungen | Bereichs-Einstellungen der Schule | nein |

Der Server sperrt alles, was mit `gelingensnachweis` oder `exam` beginnt. Der Aufgabentyp selbst läuft nicht über diese Aufrufe.

## Was der Server bis 0.1.23 konnte (ausprobiert)

- **Lesen:** `scobees_get_lernpfad` und `scobees_get_aufgabe` zeigen `taskType: "Gelingensnachweis"`.
- **Ändern:** `scobees_update_aufgabe` mit Beschreibung und Arbeitsblatt funktioniert, der Typ bleibt erhalten. Das Arbeitsblatt erscheint in der „Ansicht Lernende“ links neben den Terminen.
- **Anlegen:** geht nicht. `aufgabentyp` kennt nur `pflicht`, `extra`, `training`, `info`.
- **Irreführend:** `scobees_get_aufgabe` meldet für einen GN `art: "abgabe_optional"` und `abgabeformen: ["file"]`. Das sind die Standardwerte, die die Oberfläche unsichtbar mitspeichert.

## Vorschlag

**Stufe 1: Aufgabentyp aufnehmen.** Klein, ohne Änderung an der Sperrliste. Umgesetzt in 0.1.24.

- `aufgabentyp: "gelingensnachweis"` in `scobees_create_aufgabe` und `scobees_update_aufgabe`; `art` und `abgabeformen` werden dabei nicht ausgewertet.
- `scobees_get_aufgabe` zeigt bei einem GN keine Abgabeform, sondern einen Hinweis, dass Termine, Anträge und Ergebnisse in der Weboberfläche liegen.
- `scobees_get_lernpfad` nennt an der Wurzel, ob der Lernpfad einen GN enthält.
- Skill: wann ein GN passt, wie sein Arbeitsblatt aussieht (was gezeigt wird, woran „bestanden“ gemessen wird, was mitzubringen ist), und dass er nur auf Wunsch der Lehrkraft angelegt wird.

**Stufe 2: Termine lesen.** Nur nach eigener Entscheidung.

Ein lesender Blick auf die Termine würde es erlauben, im Arbeitsblatt auf den nächsten Termin zu verweisen. Dafür müsste eine Ausnahme in die Sperrliste, und die Antwort nennt Klassen und Gruppen. Empfehlung: nicht einbauen. Termine ändern sich laufend, die Aufgabe zeigt sie den Lernenden ohnehin selbst.

**Nicht einbauen:** Termine anlegen, Anträge, Genehmigung, Anwesenheit, Ergebnisse, Unterschrift, Lernbericht.

## Offene Fragen für die Planung

1. Wie wird der GN didaktisch eingesetzt: einer am Ende jedes Lernpfads, oder mehrere je Lernpfad?
2. Geklärt: Der Hinweis „Zum Abgeben musst du eine Datei hochladen“ und die Schaltfläche „Datei hochladen“ kommen von den Abgabe-Einstellungen, die die Weboberfläche unsichtbar mitspeichert. Ohne sie zeigt die Aufgabe nur „Antrag stellen“; der Antrag hängt im Code der Schülerseite nicht an einer Abgabe. Der Server speichert deshalb ohne Abgabe.
3. Entschieden: Der Skill legt einen GN nur auf Wunsch der Lehrkraft an.
4. Kompetenzraster und Diagnose-Aufgaben hängen fachlich nah dran (Diagnose verlangt eine Kompetenz aus dem Raster), sind aber ein eigenes Thema.
5. Ein Test auf der echten Schülerseite mit dem Musterschüler steht aus (Antrag stellen, Status, Ansicht nach Genehmigung).
