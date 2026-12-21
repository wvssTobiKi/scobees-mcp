# scobees – API-Karte (aus Frontend-Code teach.scobees.com, v93.3, 2026-10-27)


## Methode: Mitschneiden

Die Oberfläche (Angular-SPA) spricht `https://platform-api.scobees.com/api` mit einem Bearer-Token. Da die Netzwerk-Ansicht des Browser-Panes keine Cross-Origin-Anfragen zeigt, wird ein Hook auf `fetch`/`XMLHttpRequest` in die Seite gesetzt: [`mitschnitt-hook.js`](mitschnitt-hook.js). Danach die Funktion in der Oberfläche einmal durchklicken (Seite nicht neu laden) und `window.__mcp` auslesen. Der Hook schwärzt Schüler-/Personenpfade sofort und speichert keine Authorization-Header. Jede Beobachtung wird unten als „Mitschrift n“ mit Datum und scobees-Version festgehalten; abgeleitete (nicht beobachtete) Aufrufe sind als solche markiert.

## Infrastruktur
- API-Basis: `https://platform-api.scobees.com/api`  (aus /assets/env.js)
- Auth: Keycloak, `https://auth.scobees.com`, Realm `scobees`, Client `scobees-teachers-app`,
  OIDC Authorization Code + PKCE, response_mode=fragment, redirect `https://teach.scobees.com/home`
- Schüler-App: `https://learn.scobees.com/`
- Frontend: Angular SPA, Requests via HttpClient → `${env.api.serverUrl}/${url}` (Bearer-Token erwartet)
- Impersonation-Endpunkte vorhanden (`impersonation/redeem|end|refresh`) → NICHT nutzen

## Inhaltsbezogen (Kandidaten für MCP-Werkzeuge)
- `workspaces`, `workspaces/{id}`, `workspaces/{id}/restore`
- `workspace/{id}/subjects?withDeleted=`, `workspace/{id}/subject`
- `subject/{id}`, `subject/{id}/cover-image`, `subject/{id}/deactivate`, `subject/{id}/restore?workspaceId=`, `subject/{id}/move?workspaceId=`
- `lerninput/{id}`, `lerninput/changePosition/{id}`, `lerninput/{id}/copy-into/{targetId}`,
  `lerninput/choice/{id}/convert-to-folder`, `lerninput/task/{id}/diffs`,
  `lerninput/{id}/sharings`, `lerninput/{id}/sharings/{sid}`, `lerninput/{id}/actions/export-pdf`
- `lerninput-selector/selector/{id}`, `lerninput-selector/{id}/children`, `lerninput-selector/{id}/siblings`
- `attachments`, `attachments/{id}`, `/attachments/{id}/{name}/download`, `attachment`, `attachment/download`
- `library/{id}`, `library/{id}/lerninput?…`, `library/{id}/lerninput/{lid}/actions/match-diffs`, `library/{id}/lerninput/{lid}/actions/copy`
- `school/learninput-icons/{id}`, `school/{id}/custom-labels`, `school/{id}/features`
- `school-competency-matrices/…` (Kompetenzraster – Inhalt, kein Schülerbezug)
- `school-diffs/{id}` (Differenzierungsstufen)

## Grenzbereich (Zuweisung an Lernende – nur wenn ausdrücklich gewünscht)
- `assignments/…` (`assignments/lerninput/{id}`, `assignments/{id}/visibility`, `/finish`, `/workdays`, `/unrestricted`, `assignments/{id}/group`, `check-assignable-students/{id}`)
- `subject/assignment/{id}`

## Schülerdaten – AUSGESCHLOSSEN (Sperrliste im Server)
students, users, linked-students, solutions, */lernergebnisse/*, learncoaching*, reflections*, reflection-*,
notes, learn-levels, learn-level-assignments, exam, certificate, checkins, attendance-blocks, timetables,
inputs/*/time-slots, input-appointments, invitations, school-classes, school-groups, teachers, school/*/teachers,
student-differentiation-locks, impersonation, learnplanning, subject-assessments, basePath-Gruppen (requests/registrations/…)

## Noch offen (per Mitschrift klären)
- Genaue Methoden/Payloads für: Subject anlegen, Lerninput (Ordner/Aufgabe/Choice) anlegen & bearbeiten,
  Reihenfolge (changePosition), Attachment-Upload (multipart?), Sichtbarkeit/Veröffentlichen
- Begriffe in der UI ↔ API: Workspace = ?, Subject = ?, Lerninput = ?

## Mitschrift 1 – Login, Home, Bibliothek, Workspace anlegen (2026-10-27)
Begriffe: Workspace (LB-…) = „Lernbereich“ (Kachel in Bib); Subject (SUBJ-…) = Fach/Kurs im Lernbereich;
Lerninput (LI-…) = Lernbaustein (Aufgabe/Ordner/Choice); Tags (TAG-…) = Fach- und Differenzierungs-Schlagworte.
IDs der Schule: SCHOOL-944 (WvSS). Rolle Tobias: LEAD_TEACHER. Testbereich: LB-9QX4VN79SPUN59XTXC „testbereich“.

- GET  users/me → {id, username, role, schoolId, userConfig…}   (nur eigenes Profil – erlaubt)
- GET  school/{schoolId}/features, school/{schoolId}/custom-labels
- GET  workspaces  |  workspaces?excludeFromStudentApp=true → [{id, name, order, config, subjects:[…], attachments:[workspace_image]}]
- POST workspaces  {"name":"testbereich"} → 201 {id:"LB-…", name, order, config:{fallbackIcon:1}, subjects:[]}
- PUT  workspaces/{id}  {"name":"…"} → 200
- GET  subjects?withDeleted=false[&withDisabled=false][&workspaceFilter=LB-…] → [{id, name, order, color, workspaceId, defaultTag, excludedGrades, disabled, deleted}]
- GET  subject-default-tags → [{id:"TAG-…", name}]   (Fächer-Schlagworte für neue Subjects)
- GET  lerninput/library/tags → [{id, name, type:"subject"|"differentiation"}]
- GET  lerninput?page=0&pageSize=16 → {lerninputs:[{id:"LI-…", name, activityType, socialType, taskType, solveOrder, description, links:[], attachments:[], subjects:[…], editors:[…]}]}
  ACHTUNG: `editors` enthält Lehrkräfte-Namen → im Server auf id reduzieren oder weglassen.
- Home lädt automatisch GET students?… und teacher-dashboard/counts → im Server NIE aufrufen (Sperrliste), Mitschreiber blendet sie jetzt aus.

## Mitschrift 2 – Bib nach Fach, Lernpfad-Editor (2026-10-27)
UI-Begriffe: Lernpfad (Wurzel-Lerninput) → „Gliederungsstruktur“ (Ordner) → „Aufgabe“ / „Wahlpflichtaufgabe“.
Editor-URL: /library/editor/{LI-id}. Kopfdaten: Beschreibung, Jahrgänge, Aufgabenwahl (Frei/…), Fächer, Differenzierungen, Stichwörter.

- GET lerninput?subject=SUBJ-…&page=0&pageSize=16 → Liste (Filter nach Fach)
- GET lerninput/{id} → VOLLER BAUM: {…Kopf…, tags:{grades,differentiations,subjects,other[]}, lastModifiedAt,
    children:[{ id, name, activityType, socialType ("Einzelarbeit"…), taskType ("Pflichtaufgabe"…), solveOrder ("none"|"after_solving"),
      description (HTML), links[], attachments[], color, subjects[], editors[], tags, isLeaf, isV3, state:"ACTIVE", isPublished,
      isMandatoryProgressVisible, isExtraTaskCounterVisible, sortOrder, parentId, coverImage, displayImageUrl, estimatedTime (min),
      info:{licenseType:"cc0"}, kind:"task+upload-optional", isUploadRequired, solutionMustBeUploaded, isSelfCorrectionNecessary,
      isLinkSubmissionEnabled, sampleSolutions[], sampleSolution, taskDescription:{state:[{id, state:[Rich-Text-Blöcke: {type:"p",children:[{text,strong}]}, href, plugin, table rows/columns/content]}]}, children:[…] }]}
  → Aufgabentext ist ein Slate-ähnliches JSON (taskDescription.state), nicht HTML. Für den Server: HTML/Markdown → Slate-Blöcke konvertieren.
- GET school-diffs/root-lerninput/{id} → Differenzierungen des Pfads; GET school-diffs?withDeleted=true → alle Differenzierungsstufen der Schule
- GET library → [{id:"LIB-1", name:"Scobees-Schulnetzwerk", countLerninputs}]; GET library/categories → CAT-1..4
- GET lerninput/{id}/sharings → []
- Beim Öffnen des Editors ruft die UI assignments/check-assignable-students/{id} auf → Sperrliste (ausgeblendet)

## Erkenntnis: „Interaktives Arbeitsblatt“ = eingebetteter SERLO EDITOR
- Aufgabe → „Interaktives Arbeitsblatt erstellen“ öffnet den Serlo Editor (Open Source, github.com/serlo/frontend, Paket @serlo/editor).
- taskDescription.state ist das Serlo-Dokumentformat: {plugin:"rows", state:[{plugin:"text", state:[Slate-Knoten]}, {plugin:"multimedia"|"box"|"spoiler"|"table"|"scMcExercise"|"inputExercise"|…}]}
- Für den Server: Markdown/HTML → Serlo-JSON erzeugen (Text, Überschriften, Listen, Tabellen, Links, Bilder, Quiz-Plugins). Format-Doku im Serlo-Repo nachschlagen.
- UI-Elemente je Aufgabe in Liste: Differenzierungs-Badges, „1 Material“ (Anhang/Serlo-Dokument), Infoblock-/Quiz-Aufgaben als Muster.

## Mitschrift 3 – Gliederungsstruktur anlegen (2026-10-27)
- POST lerninput/folder  (multipart/form-data! Felder noch zu erfassen) → 200 {
    id:"LI-1GI8DBX6XU4Q6KWWCT", name:"Test MCP", description:"<h2>…</h2><p><span style=color>…</span>…<a href target=_blank>…</a>" (HTML!),
    parentId:"LI-UWJ030WUUGXY5IPN7Q", sortOrder:5, state:"DRAFT", isPublished:false, isLeaf:false, isV3:true, color:"#00838F",
    links:[], attachments:[], subjects:[], info:{}, hint:{attachments:[]}, internalTeacherNote:null, taskAudioDescription:null,
    lfs:[], assignedClassGroupNames:[], rootName, parentName, author:{id,…} }
  → Beschreibung der Gliederung ist HTML (h2, strong, em, u, span color, a). Nach dem Anlegen lädt UI den Baum neu (GET lerninput/{root}).
- Lerninput-Liste zeigt zusätzlich: state "ACTIVE"/"INACTIVE"/"DRAFT", isPublished, coverImage (ATT-… type coverimage), tags.other = Stichwörter.
- Baum von LI-UWJ030WUUGXY5IPN7Q ist > 80 kB; Mitschreiber v3 speichert jetzt bis 3 MB und FormData-Felder.

## Mitschrift 4 – Aufgabe anlegen & bearbeiten (2026-10-27)
Alle Schreibaufrufe für Lerninputs: POST als multipart/form-data, JEDES Feld ist ein JSON-kodierter String
(z. B. name = "\"Testaufgabe MCP\"", diffs = "[{...}]", estimatedTime = "0", attachments = "undefined" wenn leer).
- POST lerninput/task  (Anlegen, ohne id) Felder: taskType "Pflichtaufgabe", name "", socialType, activityType ("nicht spezifiziert"),
    diffs [], licenseType "cc0", parentId, sampleSolutions undefined, attachments undefined, links [], taskDescription null,
    taskAudioDescription undefined, lfs [], hintText "", hintAttachments undefined, isHintSave false, kind "task",
    isUploadRequired false, isSelfCorrectionNecessary false, isLinkSubmissionEnabled false
  → 200 {id:"LI-8P3NWX7R2AKJ7CSHAT", state:"DRAFT", sortOrder:0, parentId, …}
- POST lerninput/task  (Bearbeiten = gleicher Endpunkt MIT id) Felder zusätzlich: id, description (HTML), internalTeacherNote null,
    copyrightNotice null, estimatedTime 0, diffs [{id:"TAG-0060",name,type:"differentiation"}] (Differenzierungs-TAGs, nicht DIFF-IDs!),
    kind "task+upload-optional", isUploadRequired true, solutionMustBeUploaded false, requiredSubmissions ["file"],
    removedSampleSolutionIds [], submissionRule "all", isPenEnabled false, coverImagePath undefined, taskDescription null
  → 200 vollständiges Objekt
- Nach jedem Speichern: GET lerninput/{root} (Baum), school-diffs?withDeleted=true, school-diffs/root-lerninput/{root},
  school-competency-matrices?grades=…&subjectIds=…
- kind-Werte bisher: "task", "task+upload-optional"; taskType: "Pflichtaufgabe" (Wahlpflicht folgt)

## Baumstruktur des Vorbild-Pfads LI-UWJ030WUUGXY5IPN7Q (Skelett)
Root (pub:true) → 6 Gliederungen (isLeaf:false, solveOrder "after_solving" = Aufgaben nacheinander; "none" = frei)
  → Aufgaben (isLeaf:true, taskType "Pflichtaufgabe", kind ∈ {"task","task+sc","task+upload-optional","task+upload-required"})
  Muster: „Infoblock: …“ (kind task+sc = Selbstkontrolle), „Praxisaufgabe: …“ (upload-required), „Planungsaufgabe: …“, Einstiegs-/Abschlussquiz.
  Alle Aufgaben hier: attachments 0, links 0 → Inhalt steckt komplett im Serlo-Dokument (taskDescription).

## Serlo-Dokumentformat (taskDescription) – beobachtete Plugins
taskDescription = {plugin:"rows", state:[ {id:uuid, plugin:"text", state:[Slate-Knoten]}, … ]}   (Wrapper-ids sind UUIDs)
- text:  state = [{type:"p",children:[{text,strong?,em?}]}, {type:"a",href,children}, {type:"ordered-list"|"unordered-list",children:[{type:"list-item",children:[{type:"list-item-child",children:[…]}]}]}]
- serloTable: state:{rows:[{columns:[{content:{id,plugin:"text",state:[…]}}]}]}
- exercise: state:{content:{id,plugin:"rows",state:[text…]}, interactive:{id,plugin:"scMcExercise",state:{answers:[{content:{plugin:"text",…},feedback:{plugin:"text",…},isCorrect:bool}], isSingleChoice?}}}
- scMcExercise: wie oben (Single/Multiple Choice)
- blanksExercise: state:{mode:"drag-and-drop"|"typing", text:{id,plugin:"text",state:[… {type:"textBlank",blankId:uuid,children:[{text:""}],correctAnswers:[{answer}],acceptMathEquivalents:true} …]}}
Referenz: github.com/serlo/frontend (packages/editor), Plugin-Namen identisch.

## Mitschrift 5 – Wahlpflichtaufgabe (Choice-Container) anlegen (2026-10-27)
- POST lerninput/choice (multipart) Felder: parentId, id "undefined" (neu), coverImage = DATEI (image/png, echtes File-Feld!),
    name, description (HTML), minimumAmountOfTasks "\"5\"", color "\"#c88503\""
  → 200 {id:"LI-6ECHTQSVRHKFRXW9QJ", taskType:"Wahlpflichtaufgabe", isLeaf:false, sortOrder:1, state:"DRAFT",
         coverImage:{id:"ATT-…", type:"coverimage", filename, path, thumbnailPath, hash, byteSize, mimetype, uploadedBy, uploadedAt},
         displayImageUrl:"/api/attachment?path=…", tasksRequiredForCompletion:5, color}
  → Wahlpflichtaufgabe = Container (isLeaf:false) mit Mindestanzahl zu lösender Unteraufgaben; Unteraufgaben vermutlich wieder POST lerninput/task mit parentId.
  → Bild-Upload läuft als File-Feld im selben multipart-Request; Bilder abrufbar über GET attachment?path=…

## Mitschrift 6 – Serlo-Arbeitsblatt speichern (2026-10-27)
- Kein eigener Endpunkt: Serlo-Dokument wird als Feld taskDescription (JSON-String) im POST lerninput/task mitgeschickt.
  Wurzel: {"plugin":"rows","state":[{plugin:"text",state:[…],id:uuid}, …]}  (hier liegt "id" NACH state – Reihenfolge egal)
- Weitere Slate-Knoten/Marks: {type:"h",level:2,children}, Mark code:true, {type:"math",src:"a = \frac{c}{d}",inline:true,children:[{text:""}]},
  unordered-list/ordered-list → list-item → list-item-child
- Plugin image: {plugin:"image",state:{src:"",caption:{plugin:"text",state:[…],id}},id}  → src war beim Zwischenspeichern leer; Upload-Weg für Serlo-Bilder noch offen

## Serlo-Plugin-Katalog (aus Tobias' Beispiel-Arbeitsblatt, 2026-10-27) – vollständiges Dokument: serlo-beispiel.json
Jeder Baustein: {plugin, state, id:uuid}. Wurzel rows.state = Liste von Bausteinen.
- text: state=[Slate]; Blöcke p | h(level) | ordered-list/unordered-list>list-item>list-item-child; Inline a(href) | math(src,inline) ; Marks strong, em, code
- image: {src, caption:{text}}            (src beim Speichern leer – Bild-Upload nicht beobachtet; URL-Form noch offen)
- multimedia: {explanation:{rows}, multimedia:{image}, illustrating:true, width:50}
- box: {type:"example"|…, title:{text}, anchorId:"", content:{rows}}
- spoiler: {richTitle:{text}, content:{rows}}
- serloTable: {rows:[{columns:[{content:{text}}]}], tableType:"OnlyColumnHeader"|…}
- highlight: {code, language:"jsx"|…, showLineNumbers}
- equations: {steps:[{left,sign:"equals"|"greater-than-or-equal"…,right,transform,explanation:{text}}], firstExplanation:{text}, transformationTarget:"equation"}
- geogebra: state = URL-String
- video: {src, alt};  interactiveVideo: {video:{video}, marks:[]}
- exercise: {content:{rows}, interactive:<scMcExercise|inputExercise|blanksExercise|dropzoneImage|textAreaExercise>}
  - scMcExercise: {isSingleChoice, answers:[{content:{text}, isCorrect, feedback:{text}}]}
  - inputExercise: {type:"input-number-exact-match-challenge"|…, unit, answers:[{value,isCorrect,feedback:{text}}]}
  - blanksExercise: {text:{text mit textBlank-Knoten}, mode:"drag-and-drop"|"typing"}
  - dropzoneImage: {answerZones:[], canvasShape, canvasDimensions:{w,h}, backgroundType, dropzoneVisibility, extraDraggableAnswers:[]}
  - textAreaExercise: {}
Server-Strategie: Markdown → text/h/list/code(highlight)/table/box/spoiler/image + Quiz-DSL → exercise(scMc|input|blanks).
- image.src wird im Editor als URL eingetragen (externe Bild-URL); ein Upload in scobees aus dem Serlo-Editor heraus wurde nicht beobachtet.
  → Server-Option: Bild als Aufgaben-Attachment hochladen und dessen attachment?path=…-URL als image.src verwenden (zu testen).
- blanksExercise.extraDraggableAnswers:[{answer}] (Distraktoren bei drag-and-drop); textBlank.correctAnswers kann mehrere Varianten enthalten.
- Vollständiges Beispiel-Dokument wird vom Browser-Log in serlo-beispiel.json gesichert (nächster Schritt).

## Mitschrift 7 – Datei, Link, Umbenennen, Verschieben, Löschen (2026-10-27)
- Datei-Upload: POST attachments (multipart) Felder: entityId "LI-…", entityType "Lerninput", type "samplesolution", file=<Datei>
    → 201 {id:"ATT-…", entityId, entityType, hash, path:"SCHOOL-944/general/LI-…/<ts>-<uuid>.<ext>", type, filename, mimetype, byteSize, uploadedAt, uploadedBy}
    Hier wurde type "samplesolution" (Musterlösung) verwendet; Typ für „Material“ vermutlich "attachment" – noch zu verifizieren.
    Danach POST lerninput/task mit sampleSolutions "undefined" → Server verknüpft bereits hochgeladene ATT automatisch über entityId;
    Entfernen über removedSampleSolutionIds ["ATT-…"].  Abruf: GET attachment?path=…[&inline=true]
- Neue Felder beim Speichern: kind "task+upload-optional+sc", isSelfCorrectionNecessary true, selfCorrectionUploadRequired false, estimatedTime 15
- Link: kein eigenes Feld genutzt – als <a href target=_blank> in description (HTML). (Feld links:[] existiert, Format unbekannt.)
- Umbenennen: POST lerninput/task mit id + neuem name (Vollobjekt)
- Verschieben: PUT lerninput/changePosition/{id}  JSON {"parentId":"LI-<Zielordner>","sortOrder":n} → 200 ganzer Baum der Wurzel
- Löschen: DELETE lerninput/{id} → 200 (Choice, Folder, Task gleich). Alle Testelemente wieder entfernt.
- Nebenbei: GET gelingensnachweis/slots (Lernnachweis-Funktion) → Sperrliste

## Mitschrift 8 – Lernpfad (Wurzel) anlegen, Material, Link (2026-10-27)
- POST lerninput  (Wurzel-Lernpfad, multipart) Felder: name, subjects [{id:"SUB-…"}], grades [{id:"TAG-0056"}] (Jahrgangs-TAGs),
    editors ["USER-<eigene id>"], order "none", published true, isMandatoryProgressVisible true, isExtraTaskCounterVisible true,
    tags [] (Stichwörter), id "", coverImage=<Datei> | coverImagePath undefined, description (Klartext/HTML)
  → 200 {id:"LI-M1SUFLY8QBQBD65MHU", state:"INACTIVE", isPublished:true, parentId:null, coverImage:{…}, subjects:[…], tags:{grades:[…]}}
  → Statusmodell: `published`/`isPublished` = Schalter „In schuleigener Bib veröffentlichen“; beim Umschalten wechselt `state` zwischen DRAFT (false) und INACTIVE (true) – live geprüft 27.10.2026. ACTIVE: im Frontend-Bundle nur als Enum-Wert vorhanden, nirgends gesetzt/ausgewertet → Backend-Feld. **Hypothese (unbelegt):** ACTIVE = einer Lerngruppe zugewiesen.
  → UI lädt vorher GET school/{schoolId}/teachers?withDeleted=false (Editor-Auswahl, enthält Lehrkräfte-E-Mails) → Server: nicht abrufen, editors = nur eigene id aus users/me.
- Material: POST attachments mit type "lerninput_attachment" (statt samplesolution) → erscheint nach dem nächsten Speichern in attachments[].
- Link: Feld links = [{"url":"https://…","name":"Aufgabenlink","type":"url"}]
- internalTeacherNote = String (interne Notiz für Lehrkräfte)
- Testpfad LI-M1SUFLY8QBQBD65MHU „TEST MCP“ liegt im Fach SUB-URB8HM4NL45Y623VST (Technische Mathematik (Elektrotechnik)), Testaufgabe wieder gelöscht.

## Noch nicht beobachtet (beim Bau mit Testpfad ausprobieren)
- Fach anlegen: vermutlich POST workspace/{LB-id}/subject {name, color, defaultTag, …}
- ~~Lernpfad aktivieren~~ (erledigt: Status folgt der Zuweisung) · Wurzel bearbeiten: POST lerninput mit id (Mitschrift 9)
- Gliederung bearbeiten (POST lerninput/folder mit id), Wahlpflicht bearbeiten (POST lerninput/choice mit id)
- Bild im Serlo-Dokument: Upload-Weg

## Entscheidungen (2026-10-27, Tobias)
- Fächer und Lernbereiche werden NUR GELESEN (GET workspaces, GET subjects); Lehrkraft wählt das Fach, unter dem der Lernpfad entsteht.
  Anlegen/Verwalten von Lernbereichen und Fächern bleibt beim Administrator in der Weboberfläche → keine Werkzeuge dafür.
- Zuweisung an Lerngruppen (assignments) bleibt gesperrt; dadurch wird ein Pfad ACTIVE – das ist gewollt außerhalb des Servers.
- Testumgebung: Lernbereich „testbereich“ LB-9QX4VN79SPUN59XTXC, Testpfad „TEST MCP“ LI-M1SUFLY8QBQBD65MHU.

## Mitschrift 9 (27.10.2026): Wurzel bearbeiten, Wahlpflicht bearbeiten, Bild im Arbeitsblatt

- **Lernpfad (Wurzel) ändern:** `POST lerninput` (multipart, JSON-kodierte Felder) mit `id:"LI-…"` – gleiche Felder wie beim Anlegen (name, subjects [{id}], grades [{id}], editors, order, published, isMandatoryProgressVisible, isExtraTaskCounterVisible, tags, description). Neues Titelbild: `coverImage=<Datei>` + `coverImagePath:undefined`; ohne neues Bild bleibt das alte erhalten. Antwort: vollständiges Wurzelobjekt (state bleibt unverändert, z. B. INACTIVE).
- **Wahlpflichtaufgabe ändern:** `POST lerninput/choice` mit `id:"LI-…"`, `coverImage:null` (ohne neues Bild), `minimumAmountOfTasks` als String.
- **Bild im Serlo-Arbeitsblatt:** nicht über scobees, sondern über den Medienspeicher des Serlo-Editors:
  1. `GET https://editor.serlo.org/media/presigned-url?mimeType=image/png&editorVariant=unknown&parentHost=teach.scobees.com` (ohne Auth) → `{signedUrl, fileUrl}`
  2. `PUT signedUrl` mit dem Bild als Body (S3, ionoscloud, `editor-media-assets-production/all/<id>/image.png`)
  3. `fileUrl` (`https://editor.serlo.org/media/all/<id>/image.png`) als `image.src` im Dokument. Die Bilder sind öffentlich erreichbar.
- **Geklärt:** Es gibt keinen Aktivieren-Schalter; der einzige Schalter ist „In schuleigener Bib veröffentlichen“ (= `published`, DRAFT ↔ INACTIVE). Wodurch ACTIVE entsteht, ist nicht belegt (Vermutung: Zuweisung; `assignments/*` bleibt gesperrt).
- **Differenzierungen:** `GET school-diffs` liefert die Niveaus der Schule (`DIFF-…`, name z. B. „Hauptschulabschluss“, `defaultTag` → `TAG-…`). Aufgaben speichern `diffs:[{id:TAG-…,name,type:"differentiation"}]` (Tag-ID, nicht DIFF-ID); in Antworten erscheint `tags.differentiations` mit dem Schul-Namen. Die Wurzel hat kein Differenzierungs-Feld; `GET school-diffs/root-lerninput/{id}` fasst die Niveaus der enthaltenen Aufgaben zusammen (so entsteht die Anzeige am Pfad). Frontend-Enum `DIFFERENTIATION_MISMATCH` („keine passenden Aufgaben für das Niveau des Lernenden“) belegt, dass Lernende nur Aufgaben ihres Niveaus sehen.
- Nebenbei gesehen (gesperrt, nicht genutzt): `assignments/check-assignable-students/{id}`, `lerninput/{id}/sharings`, `school-classes`, `school-groups`, `school/{id}/teachers`, `school-competency-matrices?grades=…&subjectIds=…`, `library/categories`, `school/{id}/custom-labels`.

## Abgabe und Selbstkorrektur (Frontend-Logik `vZ`, v93.3)

- `requiredSubmissions` ⊂ {file, pen, link} + `submissionRule` all|any: ist die Liste **nicht leer**, ist die Abgabe Pflicht (Schüler-App: „Zum Abgeben musst du eine Datei hochladen“). Leer → Rückfall: Abgabe nur Pflicht, wenn `isUploadRequired && solutionMustBeUploaded`.
- `isSelfCorrectionNecessary` → Reiter „Selbstkorrektur“ nach der Abgabe (Vergleich mit Musterlösung); `selfCorrectionUploadRequired` → korrigierte Fassung muss hochgeladen werden.
- `kind` ist ein abgeleiteter Anzeige-Wert aus diesen Flags (Funktion `GK`): task, task+sc, task+sc-upload-required, task+upload-optional, task+upload-optional+sc, task+upload-optional+sc-upload-required, task+upload-required, …
- Backend-Standard nach `POST lerninput/task` (leer): `kind:"task"`, `isUploadRequired:false`, **kein** `requiredSubmissions`. Der Server darf hier nichts erfinden (0.1.0/0.1.1 setzten `["file"]` → erzwungene Datei-Abgabe bei jeder Aufgabe).
- `solveOrder` (Aufgabenwahl des Lernpfads): none („Frei“), after_solving („Nach Reihenfolge“), after_selfcorrection („… mit Selbstkorrektur“), after_teacher_correction („… mit Feedback“).

## Aufgabentypen (`taskType`, Frontend-Enum v93.3)

`Pflichtaufgabe`, `Extraaufgabe`, `Trainingsaufgabe`, `Wahlpflichtaufgabe` (nur Container/choice), `Info`, `Diagnose`, `Gelingensnachweis`, `Unterschiedlich`, `nicht spezifiziert`. Ein Wert „Wahlaufgabe“ existiert nicht – `POST lerninput/task` antwortet damit HTTP 500 (27.10.2026). Server-Parameter `aufgabentyp`: pflicht → Pflichtaufgabe, extra → Extraaufgabe, training → Trainingsaufgabe, info → Info (alle live angelegt).

## Serlo-Dokument: Stolperfallen (Live-Test 27.10.2026)

- Die Wurzel `{plugin:"rows",state:[…]}` darf **keine `id`** haben. Mit `id` rendert die Schüleransicht noch, aber der Editor („Interaktives Arbeitsblatt erstellen“) bricht mit `TypeError: Cannot read properties of undefined (reading 'plugin')` ab (Store-Schlüssel der Wurzel ist `root`). Alle inneren Bausteine brauchen eine UUID.
- `equations`: `explanation` eines Schritts beschreibt den Übergang zum **nächsten** Schritt (Pfeil); `firstExplanation` steht vor dem ersten Schritt.
- Frontend-Routen: Bib `/library`, Lernpfad-Editor `/library/editor/{LI-Wurzel}` (Aufgaben werden im Baum aufgeklappt und über „Aufgabe bearbeiten“ geöffnet; die Direkt-URL mit einer Aufgaben-ID zeigt sie fälschlich als Lernpfad).

## Lernplaner (Schüler-App) – Beobachtungen (27.10.2026, v93.3)
- Serlo-Arbeitsblatt = Feld `taskDescription` der Aufgabe; es hat keinen eigenen Namen. Die Materialkachel im Lernplaner zeigt immer „Serlo-Inhalt“ (fester UI-Text; die Oberflächentexte beider Apps liegen nicht im Bundle, sondern werden zur Laufzeit geladen).
- `info`-Aufgaben: Schaltfläche „Infoinput erledigt“; `pen`-Abgabe: Stiftleiste über dem PDF-Material, ohne PDF keine Abgabe möglich; Selbstkorrektur: Abgabe und Musterlösung nebeneinander, Vergleichsdokument wählbar.
- Lernplaner-Bundle: learn.scobees.com `main-XF77SCGY.js` (nur Fingerabdruck, nicht vom Server genutzt).

## Mitschrift 10 (04.11.2026, v94.2): Wahlpflicht-Unteraufgaben – Ursache gefunden und gelöst

Erst live widerlegt, dann per Browser-Mitschnitt (Tobias hat in der echten Weboberfläche eine Unteraufgabe zu einer Wahlpflichtaufgabe hinzugefügt, während ich mitgelesen habe) die echte Ursache gefunden:

- `POST lerninput/task` mit `parentId` = Wahlpflicht-ID und einem normalen `taskType` (z. B. „Pflichtaufgabe“) → HTTP 405 `{"message":"Add or edit as child (task) from taskgroup without type choice is not allowed"}`.
- Die über die Weboberfläche angelegte Unteraufgabe trägt zurückgelesen `"taskType": "Wahlpflichtaufgabe"` (nicht „Pflichtaufgabe“ o. Ä.) – das ist das fehlende Feld aus der Fehlermeldung („type choice“ ≈ taskType „Wahlpflichtaufgabe“).
- Bestätigt: `POST lerninput/task` mit `taskType: "Wahlpflichtaufgabe"` und `parentId` = Wahlpflicht-ID **funktioniert** – direkt gegenprobiert.
- (Stand bis v94.5, seit v94.6 überholt – siehe Mitschrift 14) `PUT lerninput/changePosition/{id}` mit demselben Ziel bleibt dagegen **immer** gesperrt (HTTP 405 „Changing the parent to a taskgroup is not allowed“), auch wenn die Aufgabe vorher per Update auf `taskType: "Wahlpflichtaufgabe"` gesetzt wird. scobees verlangt zwingend, dass die Aufgabe von Anfang an unter der Wahlpflichtaufgabe entsteht; ein bestehender Task lässt sich nicht nachträglich hinein verschieben.
- `POST lerninput/{id}/copy-into/{zielId}` (Versuch als Alternative) → HTTP 405 `{"message":"Copy target must be a root lerninput"}` – dieser Endpunkt ist für das Kopieren ganzer Lernpfade, nicht für Wahlpflicht-Kinder.

Unsere bisherige Doku (Mitschrift 5) nannte den naheliegenden Weg nur als Vermutung („vermutlich wieder POST lerninput/task“) – das stimmte im Kern, nur fehlte der `taskType`.

**Umgesetzt:** `scobees_create_aufgabe` versucht zuerst mit dem gewählten `aufgabentyp`; scheitert das am Wahlpflicht-405, wird automatisch mit `taskType: "Wahlpflichtaufgabe"` erneut versucht – transparent, ohne dass die Lehrkraft etwas davon merkt. `scobees_move` bleibt für dieses Ziel gesperrt (scobees-Grenze, keine Umgehung gefunden) und gibt jetzt eine klare Erklärung statt des rohen HTTP-405.

Alles andere aus dem breiten Funktionstest (04.11.2026, v94.2) lief unverändert: Lernpfad/Gliederung/Aufgabe anlegen, Arbeitsblatt mit allen Bausteinen (Box, Spoiler mehrzeilig, Gleichungskette, quiz-sc mit Feedback, quiz-input mit Einheit und `≠`, quiz-blanks-dnd) rundreisefest, `scobees_upload_material`, `scobees_delete` – alles live bestätigt.

## Mitschrift 11 (11.11.2026, v94.5): Anhang löschen, Lernpfad-Beschreibung reiner Text

**Anhang löschen** – ohne Browser-Mitschnitt gefunden, direkt per Sondierung gegen die echte API:
- `POST lerninput/task` mit `removedAttachmentIds`, mit `removedSampleSolutionIds` (auf einen normalen Anhang) oder mit leerem `attachments: []` – alle drei wirkungslos, der Anhang blieb bestehen. `removedSampleSolutionIds` wirkt also nur für den darüberliegenden Speicherweg der Musterlösung, nicht generisch.
- **`DELETE attachments/{ATT-id}`** → 200, Anhang ist weg. Live geprüft für `type: lerninput_attachment` UND `type: samplesolution` – derselbe Aufruf für beide. Keine Prüfung nötig, welche Aufgabe ihn referenziert; dafür prüft der Server (`scobees_delete_material`) selbst, dass die ID wirklich unter `anhaenge[]`/`musterloesungen[]` der angegebenen Aufgabe steht.

**Lernpfad-Beschreibung ist reiner Text** – `create_lernpfad` und `update_lernpfad` riefen beide unverändert denselben `POST lerninput`-Aufruf mit dem Beschreibungstext 1:1 durchgereicht auf (kein Unterschied im Server-Code). Die Oberfläche rendert dieses Feld aber nicht als HTML; mitgeschicktes `<p>…</p>` erschien als sichtbarer Tag-Text. Ursache war die eigene Parameterbeschreibung „Klartext oder einfaches HTML“, die zu HTML-Eingaben eingeladen hat. `scobees_get_lernpfad` (`compact()`) lief zusätzlich durch `stripHtml`, wodurch das beim Zurücklesen unsichtbar blieb. Behoben: `htmlToPlainText()` wandelt die Beschreibung jetzt immer in reinen Text (Blockgrenzen → Zeilenumbruch, Tags raus, Entities aufgelöst), `compact()` zeigt die Lernpfad-Wurzel roh.

Nebenbei bestätigt bei v94.5 (Bundle-Wechsel seit v94.2, main-LEMTLTST.js → main-K73FMJMP.js, deutlich gewachsen): Lernpfad/Gliederung/Aufgabe anlegen, Wahlpflicht-Unteraufgabe anlegen (0.1.7-Fix weiterhin gültig) – alles unverändert.

## Mitschrift 12 (11.11.2026, v94.5): Teil-Patch, Warnungen, offene Punkte aus einer zweiten Fehlerrunde

Zweite Anmerkungsrunde aus derselben Chat-Sitzung zur Unterrichtsmaterial-Erstellung (sechs Punkte). Status je Punkt:

1. **Kachelbild für Gliederung/Aufgabe – per Mitschnitt gelöst (siehe Mitschrift 13).** Vorher erfolglos sondiert: `coverImage` als Datei-Feld auf `POST lerninput/task` angenommen (kein Fehler), aber wirkungslos (`coverImage` bleibt `null`); ebenso `displayImage`, `image`, `icon`, `coverImageFile` probiert. Der echte Feldname steht nicht im Hauptbundle (main-K73FMJMP.js) – das Formular der Dialoge „Aufgabe hinzufügen“/„Bild hochladen“ scheint client-seitig anders aufgebaut zu sein, als die bisher bekannten Felder vermuten lassen. `lerninput/folder` akzeptiert bislang gar keine Datei (unser `saveFolder` hat keinen `files`-Parameter). **Für die Lösung: Browser-Mitschnitt nötig**, während jemand in der Weboberfläche einer Gliederung und einer Aufgabe ein Bild zuweist.
2. Anhänge löschen/ersetzen – bereits in 0.1.8 umgesetzt (siehe Mitschrift 11).
3. **`scobees_patch_arbeitsblatt` umgesetzt.** Liest `serloToMarkdown`, prüft auf verlustbehaftete Bausteine (Erkennung: Serialisierung enthält `(Baustein …)`/`(interaktiver Baustein: …)` – unsere eigenen Fallback-Marker für unbekannte Plugins), prüft dass jede Ersetzung genau einmal vorkommt (alles oder nichts), schreibt über denselben Weg wie `scobees_update_aufgabe` zurück.
4. Lernpfad-Beschreibung reiner Text – bereits in 0.1.8 umgesetzt (siehe Mitschrift 11); Ursache war die eigene Parameterbeschreibung, nicht `create_lernpfad` selbst.
5. Markdown-Umwandlung:
   - Unterstrich-Betonung intraword – bereits 0.1.5 umgesetzt.
   - `$…$` in Lückenantworten bleibt Klartext – **bestätigt unveränderlich** (Serlo-Baustein `blanksExercise.correctAnswers[].answer` ist laut Lehrer-Bundle eine reine Zeichenkette, keine Formel-Darstellung vorgesehen; bereits in Mitschrift 11 am lebenden Objekt mit `.trim()`/`.length` belegt). Jetzt zusätzlich: `markdownToSerlo.warnungen` sammelt eine Meldung, sobald das vorkommt, surfaced in `scobees_markdown_vorschau`, `scobees_create_aufgabe`, `scobees_update_aufgabe`.
   - Zeilenumbrüche in `quiz-blanks`/`-dnd` – bereits 0.1.5 umgesetzt.
   - Bilder in `:::box`/`:::spoiler` – **funktionieren bereits** (derselbe rekursive Blockparser wie auf oberster Ebene), live mit Testdokument bestätigt, nur dokumentiert.
   - Geschütztes Leerzeichen U+00A0/U+202F – **bleibt bereits erhalten**, in Fließtext und Tabellenzelle, mit Testdokument bestätigt (unser Code hat dafür nirgends eine Sonderbehandlung nötig, da `\s`-Regex nur an wenigen, unkritischen Stellen verwendet wird). Sollte es in der Praxis trotzdem zu Umbrüchen kommen, liegt das nicht am Server, sondern am Editor-Rendering oder an der Eingabequelle (z. B. Copy-Paste, das die Zeichen vorher schon durch normale Leerzeichen ersetzt).
   - Unterstrich-Betonung → `*…*` beim Zurücklesen: jetzt ebenfalls über `markdownToSerlo.warnungen` gemeldet.
6. Kleinere Punkte:
   - `differenzierungen` leer → alle Niveaus werden **explizit** eingetragen (kein eigenes „für alle“-Feld bei scobees). Gewolltes Verhalten, nur die Parameterbeschreibung war ungenau – jetzt klargestellt, inkl. Hinweis, dass ein später neu angelegtes Niveau nicht automatisch nachgezogen wird.
   - `scobees_upload_bild`-Fehlerbehandlung, `scobees_me`-Versionsabgleich, Server-/Skill-Version – bereits in 0.1.5/0.1.8 umgesetzt.

## Mitschrift 13 (11.11.2026, v94.5): Kachelbild für Gliederung und Aufgabe

Browser-Mitschnitt (Tobias hat in der Weboberfläche Bilder gesetzt, die Seite war mit einem XHR/fetch-Haken versehen, der FormData-Felder mitschreibt). Zwei verschiedene Wege:

- **Gliederung:** `POST lerninput/folder` (multipart) mit `id`, `name`, `color` ("#00838F"), `order` ("none"), `description`, `parentId`, **`coverImage` = Datei**, `coverImagePath` "undefined". Also wie bei Lernpfad und Wahlpflicht – unser `saveFolder` hatte nur keinen Datei-Parameter.
- **Aufgabe:** zwei Schritte. Erst `POST attachments` mit `entityId` = Aufgaben-ID, `entityType` "Lerninput", **`type` "coverimage"**, `file` → 201 `{id:"ATT-…", path, thumbnailPath, …}`. Dann `POST lerninput/task` mit **`coverImagePath` = dieser Pfad**. Ein Datei-Feld `coverImage` auf `lerninput/task` wird stillschweigend ignoriert (deshalb scheiterte die Sondierung in Mitschrift 12).
- **Icon aus der Schul-Bibliothek:** `POST lerninput/folder` mit `coverImage` "undefined" und `coverImagePath` = Pfad des Bibliotheks-Icons (`SCHOOL-…/learninput_icon_library/…_thumbnail.png`). Nicht als Werkzeug umgesetzt; bleibt beim Ändern erhalten.
- Gespeichert als `coverImage: {path, type: "coverimage"|"learninput_icon", filename, …}` am Element und im Baum; `displayImageUrl` ist die abgeleitete Abruf-URL.
- Neue Felder im Aufgaben-Formular der Oberfläche seit v94.x: `isAiCorrectionEnabled` (false), `submissionRule` null bei Aufgaben ohne Abgabe. `taskToForm` reicht `isAiCorrectionEnabled` jetzt durch.

**Nebenbefund (Fehler behoben):** `scobees_update_gliederung` schickte bisher nur `id`, `parentId`, `name`, `description`. Ein vorhandenes Kachelbild blieb dabei erhalten, die **Farbe** der Gliederung ging aber verloren (`color` fehlte danach im Datensatz). Jetzt werden `color`, `order` und `coverImagePath` wie in der Weboberfläche mitgeschickt.

Live geprüft: Gliederung mit Bild anlegen, umbenennen (Bild und Farbe bleiben), Bild ersetzen; Aufgabe mit Bild anlegen, Feld ändern (Bild bleibt), Bild ersetzen (alte Bilddatei wird entfernt), `hat_titelbild` im Baum, `titelbild` in `scobees_get_aufgabe`, Ablehnung von Nicht-Bildern.

Zum Mitschnitt-Verfahren selbst: `read_network_requests` des Browser-Bereichs zeigt die API-Aufrufe der Angular-Oberfläche nicht zuverlässig. Bewährt hat sich ein Haken in der Seite über `XMLHttpRequest.prototype.open/send` und `window.fetch`, der Methode, URL, Status, Antwort und bei `FormData` die Feldnamen samt Dateiangaben in ein Array schreibt.

## Mitschrift 14 (11.11.2026, v94.6): Funktionstest nach scobees-Update, Verschieben in Wahlpflichtaufgaben

scobees ist von v94.5 (main-K73FMJMP.js) auf v94.6 (main-FWSHPEPF.js) gegangen. Geprüft mit `scripts/funktionstest.js` (alle 22 Werkzeuge, 23 Schritte, jeder mit Zurücklesen) und einer gezielten Sondierung der einzigen Abweichung.

**Unverändert:** Anmeldung, Lernbereiche, Fächer, Tags, Lernpfad anlegen/ändern/suchen (Beschreibung reiner Text, Titelbild), Gliederung mit Kachelbild und Farbe, Aufgabe mit allen Arbeitsblatt-Bausteinen samt verlustfreier Rundreise, Teil-Patch, Abgabeform/Aufgabentyp/Kachelbild ändern, Material und Musterlösung hochladen/ersetzen/löschen, Wahlpflichtaufgabe und Unteraufgabe anlegen, Baum lesen, Löschen.

**Geändert – `PUT lerninput/changePosition/{id}` mit einer Wahlpflichtaufgabe als Ziel:**

| Fall | bis v94.5 | v94.6 |
|---|---|---|
| einzelne Aufgabe (Pflicht/Extra/Training) in eine Wahlpflichtaufgabe | HTTP 405 „Changing the parent to a taskgroup is not allowed“ | **geht**; `taskType` wird serverseitig auf „Wahlpflichtaufgabe“ gesetzt, der alte Typ ist weg |
| Gliederung in eine Wahlpflichtaufgabe | nicht geprüft | HTTP 405 „Changing the parent to a taskgroup is not allowed“ |
| Unteraufgabe aus der Wahlpflichtaufgabe heraus | nicht geprüft | HTTP 405 „Changing the parent of a taskgroup task is not allowed“ |
| Unteraufgabe innerhalb der Wahlpflichtaufgabe umsortieren | geht | geht |

Eine hineingeschobene Aufgabe lässt sich danach normal ändern (`POST lerninput/task`), der Typ bleibt „Wahlpflichtaufgabe“. Der Weg ist also eine Einbahnstraße: hinein ja, heraus nein. `scobees_move` meldet die Typumstellung deshalb als `warnung`.

**Bild-Upload ins Arbeitsblatt:** `editor.serlo.org` liefert wieder (presigned URL, Upload, Abruf-URL); der HTTP-402-Ausfall vom selben Tag ist behoben.

## Mitschrift 15 (12.11.2026, v94.6): Vorschau „Ansicht Lernende“, Vergleich bei Eingabefeldern

**Vorschau:** `https://teach.scobees.com/library/editor/<Lernpfad-ID>` → Schaltfläche „Ansicht Lernende“ → Dialog „Lernpfad aus Sicht der Lernenden“ mit Auswahl des Niveaus → Aufgabe anklicken. Banner: „Nur zum Ansehen und Ausprobieren, Eingaben werden nicht gespeichert.“ Das Arbeitsblatt belegt die linke Hälfte, rechts stehen Zeit, Beschreibung und Material.

**Eingabefelder (`inputExercise`)**, ausprobiert mit je einer richtigen und mehreren falschen Eingaben:

| Lösung | Art | Eingabe | Ergebnis |
|---|---|---|---|
| 172.16.40.1 | Text (`input-string-normalized-match-challenge`) | 172.16.40.1 | richtig |
| 172.16.40.1 | Text | 172.16.99.9 | falsch |
| 0100 | Text | 0100 | richtig |
| 255.255.255.0 | Text | 255.255.255.0 | richtig |
| 8,4 und 8.4 | Zahl (`input-number-exact-match-challenge`) | 8,4 | richtig |
| 8,4 und 8.4 | Zahl | 8.40 | falsch |
| 172.16.40.1 | Zahl | 172.16.40.1 | richtig |
| 172.16.40.1 | Zahl | 172.16.99.9 und 172.16.40.10 | falsch |
| 0100 | Zahl | 0100 | richtig |
| 0100 | Zahl | 100 und 0100,0 | falsch |

Folgerung: Auch die Zahleneingabe vergleicht zeichengenau, nicht dem Wert nach. Die frühere Notiz „Bitmuster `0100` werden zu 100“ trifft für v94.6 nicht zu. Seit 0.1.12 legt der Umwandler Nicht-Zahlen (mehr als ein Trennzeichen, führende Null) als Texteingabe an. Nicht geprüft: ob bei einer Zahleneingabe `8.4` gegen ein allein hinterlegtes `8,4` als richtig gilt; deshalb weiterhin beide Schreibweisen hinterlegen.

## Mitschrift 16 (12.11.2026, v94.6): Durchgang aus Schülersicht mit einem Dummy-Konto

Test-Lernpfad mit Info-Aufgabe, Selbstkontrolle, Pflichtabgabe mit Selbstkorrektur (Stift und Datei), freiwilliger Abgabe, Wahlpflicht (eine von zwei) und Extra-Aufgabe, `solve_order: after_solving`; von der Lehrkraft veröffentlicht und nur dem Dummy-Konto zugewiesen. Beobachtet in `learn.scobees.com`:

- **Adressen:** Fachübersicht `…/lernergebnisse/workspaces/<LB-ID>/subjects/<SUB-ID>`, Aufgabe `…/lernergebnisse/player/assignment/<ASS-ID>/task/<LI-ID>`.
- **Übersicht:** Lernpfade als kleine Kacheln mit Titel bis etwa 18 Zeichen. Gliederung als Karte mit Kachelbild (ohne eigenes Bild der Kompass), Zeit „0 von 15 Minuten“ (Summe der Pflichtzeiten) und Fortschritt. Aufgaben als kleine Kacheln mit Typ-Symbol.
- **Reihenfolge der Anzeige:** erst alle Aufgaben der Gliederung, darunter die Wahlpflichtaufgabe als eigener Block mit „0 von 1 Aufgaben“, unabhängig von `sortOrder`.
- **Bearbeitungsreihenfolge:** Trotz `after_solving` ließen sich 1.2 vor 1.1 und 2.1 vor 1.1 öffnen und abgeben. Ob eine Einstellung bei der Zuweisung das beeinflusst, ist nicht geprüft.
- **Abschließen:** Bei jeder Aufgabenart „Lernergebnis abgeben“ → Rückfrage „Bist du mit der Aufgabe fertig?“ → Reiter „Reflexion“. Quizfragen müssen dafür nicht beantwortet sein.
- **Quiz-Eingaben:** nach Neuladen leer, Antworten neu gemischt. Beim Abgeben entsteht ein Ergebnis „Serlo-Arbeitsblatt-ausgefüllt.png“.
- **Änderung während der Bearbeitung:** `scobees_patch_arbeitsblatt` auf eine zugewiesene Aufgabe; die offene Seite zeigte den alten Stand, nach Neuladen den neuen.
- **Stift-Abgabe:** links das PDF mit Stiftwerkzeugen und dem Hinweis „Hier kannst du dir die Datei herunterladen“, das Arbeitsblatt nur als Material-Kachel „Serlo-Inhalt“. „Lernergebnis abgeben“ wird aktiv, sobald auf dem PDF geschrieben oder eine Datei hochgeladen wurde.
- **Selbstkorrektur:** Reiter „Selbstkorrektur“ mit „Hochgeladenes Ergebnis“ links (Auswahl: Arbeitsblatt-Bild und beschriftetes PDF) und „Musterlösung“ rechts; „Ich habe alles kontrolliert“ → „Ja, Korrektur abgeben“ → Reflexion.
- **Fortschritt:** Pflichtaufgaben und erfüllte Wahlpflicht zählen, Training und Extra nicht.
- **Darstellung:** wie in der Lehrer-Vorschau (Mitschrift 15). Zusätzlich: Codezeilen laufen seitlich aus dem Bereich (Scrollbalken), Kasten `warning` ohne Etikett, `definition` mit „Definition“.

Nicht geprüft: Datei-Upload, Videolink, wie die Lehrkraft das Ergebnis sieht (liegt in der Lerndoku und damit außerhalb dessen, was dieser Server und Claude ansehen).

## Mitschrift 17 (12.11.2026, v94.6): Zugewiesener Lernpfad – was Schreibzugriffe bewirken

Derselbe Test-Lernpfad wie in Mitschrift 16, zugewiesen an ein Dummy-Konto.

- **Status:** `GET lerninput/{Wurzel}` liefert nach der Zuweisung `state: "ACTIVE"` und eine nicht leere Liste `assignedClassGroupNames` (der Server liest daraus nur, ob zugewiesen ist, und gibt die Namen nie aus). Im Baum der Wurzel tragen alle Kinder `state: "ACTIVE"`; einzeln abgerufen (`GET lerninput/{Kind}`) zeigen dieselben Elemente `state: "DRAFT"`, `isPublished: false` und eine leere Liste. Verlässlich ist nur die Wurzel.
- **Neu Angelegtes:** Eine nach der Zuweisung per `POST lerninput/folder` und `POST lerninput/task` angelegte Gliederung mit sechs Aufgaben war beim Dummy-Konto nach dem Neuladen sichtbar, ohne Veröffentlichen.
- **Geändertes:** `scobees_patch_arbeitsblatt` und `scobees_upload_material` wirkten ebenso sofort.
- **Niveaus:** Von drei Aufgaben mit je einem Niveau sah das Dummy-Konto nur die seines Niveaus; die Zeitsumme der Gliederung zählte nur diese.
- **Aufgabentyp Info:** eigenes Symbol, Schaltfläche „Infoinput erledigt“, nicht in der Zeitsumme.
- **Material:** Reihenfolge der Kacheln: Anhänge, Links, zuletzt „Serlo-Inhalt“. Angezeigt wird beim Öffnen die erste Kachel. HTML-Anhänge laufen in einem `iframe` mit `sandbox="allow-scripts allow-modals"`. Bilder im Betrachter mit Zoom. Link-Kachel: Schaltfläche „Hier weiter zum Link“.
- **Wechsel zwischen Kacheln:** Eine im Arbeitsblatt gewählte Antwort war nach dem Wechsel zur Bild-Kachel und zurück wieder leer.
- **Video:** `iframe` auf `youtube-nocookie.com/embed/<id>?autoplay=1`.
- **Videolink-Abgabe:** Feld „Link zu deinem Ergebnis (Video)“, Hinweis „Zum Abgeben musst du einen Link angeben.“
- **Bearbeitungsreihenfolge:** Auch nach Umstellen auf `after_teacher_correction` ließ sich eine spätere Aufgabe öffnen, obwohl frühere offen waren.

Nachtrag zu Mitschrift 16 (Datei-Abgabe, von der Lehrkraft am Dummy-Konto ausgelöst): Nach „Datei hochladen“ erscheint ein Zähler „1“ an der Schaltfläche, keine Vorschau. „Lernergebnis abgeben“ → Rückfrage → Reflexion. Danach zeigt der Reiter „Aufgabe“ die Ergebnisse in einer Auswahl (Bild des Arbeitsblatts „Serlo-Arbeitsblatt-ausgefüllt.png“ und die hochgeladene Datei); die Schaltflächen zum Hochladen und Abgeben sind deaktiviert. Das Bild des Arbeitsblatts zeigte bei der Quiz-Aufgabe das ganze Arbeitsblatt im Zustand der Abgabe, bei zwei sehr kurzen Arbeitsblättern nur die Überschrift.

## Mitschrift 18 (12.11.2026, v94.6): Lehrersicht auf die Abgaben des Dummy-Kontos

Von der Lehrkraft in der Lerndoku angesehen und als Bildschirmfotos mitgeteilt (Namen anderer Lernender abgedeckt). Kein Zugriff des Servers, keine Netzaufrufe mitgeschnitten.

- **Lernergebnisse pro Schüler:in:** je Abgabe eine Zeile mit Status, Bearbeiten (Kürzel LE = Lernergebnis, SK = Selbstkorrektur), Aufgabe, Lernpfad mit Gliederung und Niveau-Kürzel, „Feedback geben“, Verlauf.
- **Lernergebnisse pro Aufgabe:** Matrix Lernende × Aufgaben; Aufgabentitel nach etwa 13 Zeichen abgeschnitten („1.1 Darstellun…“, „2.1 Pflichtabg…“). Wahlaufgaben und nach der Zuweisung angelegte Aufgaben erscheinen als eigene Spalten. Fortschritt in Prozent.
- **Abgabe einer Selbstkontrolle (1.2):** „Abgegebene Lernergebnisse (1)“ mit „Serlo-Arbeitsblatt-ausgefüllt.png“ (220 KB), dargestellt mit Stiftwerkzeugen. Das Bild zeigte das Arbeitsblatt im Zustand der Abgabe (hier leer); bei der Einfachauswahl fehlte die dritte Antwort, stattdessen ein Scrollbalken. Rechts Rückmeldung (Text bis 2000 Zeichen, Mikrofon), „Wiederholen“, „Angesehen“, Material der Aufgabe, Hinweis „Es wurde keine Musterlösung bereitgestellt“.
- **Abgabe mit Stift und Selbstkorrektur (2.1):** „Abgegebene Lernergebnisse (2)“ (beschriftetes PDF, Arbeitsblatt-Bild) mit dem Vermerk „Enthält Aufgabenblätter, die mit dem Tabletstift bearbeitet wurden“; „Selbstkorrektur (2)“ mit „Keine Änderungen vorgenommen“.
- **Aufgabenstatus:** LE: Lernergebnis zurücksetzen / ergänzen / Aufgabe komplett zurücksetzen. SK: Selbstkorrektur zurücksetzen / ergänzen.
- **Dialog „Zuweisen“:** Reiter „Klassen / Gruppe zuweisen“, „Nach Differenzierungen zuweisen“, „Lernenden gezielt zuweisen“; Felder Lernender, Fach, Wochenfrist („dauerhaft offen“). Keine Einstellung zur Reihenfolge.

## Mitschrift 19 (12.11.2026, v94.6): Löschregeln

`DELETE lerninput/{id}`, jeweils live geprüft:

| Ziel | nicht zugewiesen | zugewiesen |
|---|---|---|
| Lernpfad (Wurzel) mit Inhalt | wird samt Inhalt gelöscht | HTTP 405 „Deletion of a learning path with open assignments is not allowed“ |
| Gliederung oder Wahlpflichtaufgabe mit Inhalt | HTTP 405 „Deletion of folder with children is not allowed“ | dieselbe Meldung |
| leere Gliederung | wird gelöscht | nicht geprüft |
| einzelne Aufgabe ohne Abgabe | wird gelöscht | wird gelöscht |
| einzelne Aufgabe mit abgegebenem Lernergebnis | – | wird gelöscht, ohne Rückfrage |

Folge für den Server: `scobees_delete` prüft vor dem Löschen eines Unterelements, ob der Lernpfad zugewiesen ist, und verlangt dann `auch_wenn_zugewiesen: true`. Was mit den abgegebenen Lernergebnissen einer gelöschten Aufgabe in der Lerndoku geschieht, ist nicht geprüft.

## Mitschrift 20 (12.11.2026, v94.6): Bearbeitungsreihenfolge sitzt an der Gliederung

Auslöser: In einem in der Weboberfläche gebauten Lernpfad stand `solveOrder: "after_solving"` an jeder Gliederung, an der Wurzel `"none"`. Der Server hatte es umgekehrt gemacht (Wurzel gesetzt, `POST lerninput/folder` immer mit `order: "none"`), und in den Mitschriften 16 und 17 war deshalb nichts gesperrt.

Test mit einem Dummy-Konto: Lernpfad `order: none`; Gliederung 1 per `POST lerninput/folder` mit `order: "after_solving"` (zurückgelesen als `solveOrder`), drei Aufgaben; Gliederung 2 mit `order: "none"`, zwei Aufgaben.

- Gliederung 1: Aufgabe 1.1 offen, 1.2 und 1.3 als graue Kacheln mit Schloss; ein Klick darauf bewirkt nichts.
- Nach Abgabe von 1.1: 1.2 frei, 1.3 weiter gesperrt.
- Gliederung 2: beide Aufgaben von Anfang an frei, unabhängig vom Stand in Gliederung 1.

Nicht geprüft: was `order` an der Wurzel für Aufgaben bewirkt, die direkt im Lernpfad liegen; ob Training- und Extra-Aufgaben in einer Gliederung mit Reihenfolge die folgenden Aufgaben sperren; die Varianten `after_selfcorrection` und `after_teacher_correction` an einer Gliederung.

## Mitschrift 21 (16.11.2026, v94.6): Abstand im Arbeitsblatt

Aus dem Unterricht einer Lehrkraft (Ansicht für Lernende): Ein Absatz `{"type":"p","children":[{"text":"\u200e"}]}` im `text`-Baustein erzeugt eine Zeile Abstand. Leerzeilen im Markdown werden von der Umwandlung verworfen, ein Absatz ohne Inhalt hat keine Höhe. Der Server bildet das seit 0.1.15 als Zeile `:::abstand` ab (hin und zurück).

Beobachtet, aber nicht ausgemessen: Nach einer Aufzählung ist der Abstand mit Abstandsabsatz sichtbar größer als nach Fließtext (vermutlich bringt die Liste eigenen Abstand mit). Der Abstand unter einer Überschrift der Ebene 2 kommt aus der Formatvorlage und lässt sich über den Inhalt nicht verkleinern; über der Überschrift lässt er sich mit einem Abstandsabsatz vergrößern.

## Mitschrift 22 (16.11.2026, v94.6): Abstände im Arbeitsblatt ausgemessen

Test-Arbeitsblatt mit 49 markierten Zeilen, Vorschau „Ansicht Lernende“ bei 1400 px Fensterbreite; gemessen als Differenz zwischen Unterkante des vorherigen und Oberkante des nächsten Textelements (`getBoundingClientRect`).

- Absatz: Schrift 18 px, Zeilenhöhe 23,94 px, kein Außenabstand. Absatz auf Absatz: 0 px.
- Abstandsabsatz (U+200E): eine Zeile, 24 px. Zwei hintereinander: 48 px.
- Aufzählung: 16 px darüber, 8 px zwischen den Punkten, 30 px darunter. Mit Abstandsabsatz danach: 54 px.
- Tabelle (eigener Baustein): 39 px vom Absatz bis zum Text der Kopfzeile, 71 px vom Text der letzten Zeile bis zum nächsten Absatz. Mit Abstandsabsatz: 95 px.
- Kasten: 35 px bis zum Kastentitel, 55 px vom Kastentext bis zum nächsten Absatz. Mit Abstandsabsatz: 79 px.
- Überschrift 1: Schrift 32 px, 16 px Außenabstand oben, 36 px unten.
- Überschrift 2: Schrift 27,2 px, kein Außenabstand oben, aber etwa 29 px Innenabstand oben; 24 px unten. Nach einem Absatz also 29 px darüber, 24 px darunter.
- Überschrift 3: Schrift 21 px, etwa 12 px Innenabstand oben, 32 px unten.
- Fette Zeile: wie ein Absatz, 0 px darüber und darunter.

Folge für den Server (0.1.16): Ein Abstandsabsatz wird nur nach einem Absatz erzeugt.

## Mitschrift 23 (16.11.2026, v94.6): Simulation ohne Arbeitsblatt, PDF mit Formularfeldern

Test-Lernpfad mit sechs Aufgaben direkt an der Wurzel, einem Dummy-Konto zugewiesen, angesehen in learn.scobees.com.

- **Aufgabe ohne Arbeitsblatt, `art: info`, HTML-Datei als Anhang:** links die Simulation im Rahmen (`sandbox="allow-scripts allow-modals"`), darüber „Hier kannst du dir die Datei herunterladen“; rechts „Worum geht's“ und „Materialien mit Vorschaufunktion (1)“. Keine Kachel „Serlo-Inhalt“. „Lernergebnis abgeben“ ist sofort aktiv. Regler, Eingabefeld und Schaltfläche in der Simulation reagieren.
- **Aufgabe ohne Arbeitsblatt, `abgabe_optional` mit `file`:** Darstellung wie oben, aber „Lernergebnis abgeben“ ist gesperrt, Hinweis „Zum Abgeben musst du eine Datei hochladen.“
- **Aufgabe mit Arbeitsblatt (ohne Quiz), `art: info`, HTML-Anhang:** Simulation links, Arbeitsblatt als zweite Kachel „Serlo-Inhalt“, „Lernergebnis abgeben“ aktiv.
- **PDF mit Formularfeldern (AcroForm, drei Textfelder, ein Kontrollkästchen), `abgabe_pflicht`:** Mit `[pen, file]`, mit `[pen]` und zum Vergleich ein PDF ohne Formularfelder mit `[pen, file]`: in allen drei Fällen Stiftwerkzeuge über dem PDF. Hinweis bei `[pen, file]`: „Zum Abgeben musst du auf dem PDF schreiben oder eine Datei hochladen.“, bei `[pen]`: „Zum Abgeben musst du auf dem PDF schreiben.“ Das PDF wird als Bild dargestellt; die Formularfelder sind farbige Kästchen ohne Eingabemöglichkeit (Klick und Tippen bewirken nichts). Mit dem Stift lässt sich über die Felder schreiben (von der Lehrkraft am Dummy-Konto ausprobiert).
- **Vorschau der Lehrkraft („Ansicht Lernende“):** zeigt bei einer Stift-Abgabe keine Stiftwerkzeuge (Beobachtung der Lehrkraft); das liegt an der Vorschau, nicht an der Aufgabe.

Nicht geprüft: `abgabe_optional` mit Arbeitsblatt und ohne Upload; wie ein ausgefülltes und als Datei hochgeladenes Formular-PDF bei der Lehrkraft erscheint.

## Mitschrift 24 (16.11.2026, v94.6): Aufgabe kopieren, Abstände um Quizfragen

**Kopieren.** `POST lerninput/{id}/copy-into/{zielId}` ohne Rumpf. Das Ziel muss eine Wurzel sein (sonst HTTP 405 „Copy target must be a root lerninput“, siehe oben); die Quelle darf eine einzelne Aufgabe sein. Antwort: der Ziel-Lernpfad als Baum, nicht die Kopie. Die Kopie hängt als letztes Kind an der Wurzel und hat eine neue ID.

- Mitkopiert: Name, Beschreibung, Arbeitsblatt (`taskDescription`), Zeit, Niveaus, Abgabeeinstellungen, Aufgabentyp, interne Notiz, Anhänge und Musterlösungen (jeweils mit neuen ATT-IDs, Pfad unter `…/library/<neue ID>/`), Kachelbild.
- Geht innerhalb eines Lernpfads, in einen anderen Lernpfad und in ein anderes Fach (Niveaus bleiben, sie sind schulweit).
- Danach lässt sich die Kopie mit `PUT lerninput/changePosition/{id}` in eine Gliederung des Ziel-Lernpfads schieben.
- In einem zugewiesenen Ziel-Lernpfad ist die Kopie sofort sichtbar.

Nicht geprüft: Gliederung oder Wahlpflichtaufgabe als Quelle (kopiert vermutlich den ganzen Teilbaum); `library/{id}/lerninput/{lid}/actions/copy` (Kopieren aus der Bib).

**Abstände um Quizfragen** (Dummy-Konto, schmale Spalte, Schrift 18 px): Absatz → Fragetext im Quiz etwa 33 px; Schaltfläche „Stimmt's?“ einer Eingabe → nächster Absatz etwa 31 px; → Überschrift 2 etwa 54 px. Ein Einleitungssatz zwischen zwei Quizfragen steht damit gleich weit von beiden entfernt.

## Mitschrift 25 (23.11.2026, v95.4): Status-Felder, Abgabe ohne Liste, Wirkung von Änderungen

scobees steht auf v95.4 (Bundle `main-OOYA2V42.js`); der Funktionstest läuft unverändert durch.

**`state` und `isPublished` unterhalb der Wurzel.** `GET lerninput/{Wurzel}` liefert im Baum an jedem Kind den `state` der Wurzel (`ACTIVE` bei einem zugewiesenen Lernpfad). `GET lerninput/{Aufgabe}` liefert für dieselbe Aufgabe `DRAFT`. `isPublished` ist bei Kindern immer `false`. Alle übrigen einfachen Felder stimmen zwischen Baum und Einzelabruf überein. Aussagekraft haben beide Felder nur an der Wurzel: `state` für die Zuweisung, `isPublished` für den Schalter „in der schuleigenen Bib“.

**Abgabe ohne `requiredSubmissions`.** Aufgaben aus der Weboberfläche können `kind: task+upload-required`, `isUploadRequired: true`, `solutionMustBeUploaded: true` tragen, ohne dass das Feld `requiredSubmissions` überhaupt vorhanden ist. Nachgestellt (Speichern ohne das Feld) und mit einem Dummy-Konto geöffnet: „Zum Abgeben musst du eine Datei hochladen.“, Schaltfläche „Datei hochladen“, „Lernergebnis abgeben“ gesperrt.

**Felder für „eigener Lernpfad“.** Lerninputs tragen `author` (eine Konto-ID) und `editors` (Liste von Konto-IDs), auch in der Listenantwort von `GET lerninput`. Der Server vergleicht sie mit der ID aus `users/me` und gibt nur das Ergebnis aus. Ein weiteres Feld, `assignedClassGroupNames`, steht an Wurzel und Aufgaben; der Server gibt es nicht aus (an wen zugewiesen ist, bleibt in der Weboberfläche).

**Ein Feld für vorhandene Abgaben gibt es am Lerninput nicht.** Abgaben liegen hinter den gesperrten Pfaden; sie bleiben gesperrt.

**Wirkung von Änderungen auf laufende Bearbeitung** (Dummy-Konto, zugewiesener Testpfad mit sechs Aufgaben):

- Quiz-Eingaben werden nicht gespeichert: Ein Neuladen leert alle Felder. Erhalten bleibt die Startzeit.
- Eine geöffnete Aufgabe ändert sich nicht von selbst; der neue Stand kommt mit dem nächsten Laden.
- Abgegeben bleibt abgegeben bei: `taskDescription` teilweise oder ganz ersetzt, `description`, `name`, `estimatedTime`, `changePosition` innerhalb der Gliederung und in eine neue Gliederung, `requiredSubmissions` von `link` auf `file`, `kind` von `task` auf `task+upload-required` (eine zuvor als Info erledigte Aufgabe gilt danach weiter als erledigt).
- Die Abgabe ist ein Bild (`Serlo-Arbeitsblatt-ausgefüllt.png`) im Zustand der Abgabe; es zeigt den alten Wortlaut. „Worum geht's“ zeigt die neue Beschreibung. Nach dem Wechsel von Link- auf Datei-Abgabe zeigt die Aufgabe das Linkfeld nicht mehr.
- Niveau der Aufgabe so gesetzt, dass das Niveau des Dummy-Kontos fehlt: Die Aufgabe verschwindet aus seiner Ansicht, auch die abgegebene; der Fortschritt der Gliederung wird ohne sie berechnet. Niveau wieder eingetragen: Aufgabe und Abgabe sind zurück.
- Fortschritt zählt nach jeder Änderung neu (Info zu Pflicht: eine erledigte Pflichtaufgabe mehr; Umzug in eine neue Gliederung: dort 100 %).

Nicht geprüft: Sicht der Lehrkraft auf diese Abgaben; Wirkung auf Selbstkorrektur und Stift-Abgaben; Wechsel von Pflicht- zu Wahlpflichtaufgabe bei abgegebenen Aufgaben.

## Mitschrift 26 (10.12.2026, v96.1): Nachprüfung, Abgabe-Bereich, interaktive PDFs

scobees steht auf v96.1 (Bundle `main-VCLES4B6.js`, Schülerseite `main-VLE7BOI2.js`). `scripts/funktionstest.js` läuft unverändert durch (26 Schritte), die Unit-Tests ebenfalls. Alles Weitere in dieser Mitschrift stammt aus dem Code der Oberfläche, nicht aus einem Mitschnitt und nicht aus einem Versuch. Die älteren Bundles lagen zum Vergleich nicht mehr vor; „neu“ heißt hier „bisher nicht gesehen“.

**Speicherformular der Aufgabe.** Die Oberfläche schickt bei `POST lerninput/task` dieselben Felder wie `taskToForm` in `src/tools.js`: `id`, `name`, `description`, `internalTeacherNote`, `taskType`, `activityType`, `socialType`, `licenseType`, `copyrightNotice`, `estimatedTime`, `diffs`, die Abgabe-Schalter, `requiredSubmissions`, `removedSampleSolutionIds`, `submissionRule`, `isPenEnabled`, `isLinkSubmissionEnabled`, `isAiCorrectionEnabled`, `lfs`, `parentId`, `coverImagePath`, `attachments`, `sampleSolutions`, `links`, `taskDescription`, `taskAudioDescription`. Der Editor führt zusätzlich `coverImageFile`, `competencyCellIds` und `isSubmissionConfigured`, nimmt sie vor dem Speichern aber wieder heraus. Wie die Verknüpfung einer Aufgabe mit dem Kompetenzraster gespeichert wird, ist nicht gelesen. Ein Unterschied bleibt: Die Oberfläche lässt `taskAudioDescription` weg, solange die Lehrkraft das Feld nicht angefasst hat; der Server schickt `null`. Ob das eine vorhandene Audio-Beschreibung entfernt, ist nicht geprüft.

**Abgabe-Bereich im Aufgaben-Editor.** Stift gilt als Pflicht, wenn `pen` in `requiredSubmissions` steht und entweder die Regel `all` gilt oder `pen` die einzige Form ist. In diesem Fall verlangt die Oberfläche ein PDF oder ein Bild als Material und speichert sonst nicht. Bisher galt in diesem Projekt: Stift braucht ein PDF. Nicht geprüft: ob die API dieselbe Bedingung erzwingt (der Funktionstest speichert `pen` nur mit PDF) und ob Lernende tatsächlich auf einem Bild zeichnen können.

**Interaktive PDFs.** Editor und PDF-Betrachter (auch auf der Schülerseite) prüfen ein PDF so: mindestens 3 Seiten, und auf mindestens 80 % der Seiten (aufgerundet) liegt ein Link, der im Dokument springt (Sprungziel oder eine der Aktionen `NextPage`, `PrevPage`, `FirstPage`, `LastPage`). Formularfelder spielen dabei keine Rolle. Ein solches PDF zeigt scobees als Klick-Dokument: eine Seite, Lernende klicken sich durch. Der Stift ist darauf nicht möglich; der Betrachter hat einen Umschalter zwischen beiden Ansichten. Die Erkennung greift nur, wenn genau ein PDF geladen ist. Ist Stift Pflicht und das einzige zeichenbare Material ein interaktives PDF, speichert der Editor die Aufgabe nicht.

Folgen für Vorlagen:

- `["file", "pen"]` mit „eine reicht“ ist nicht betroffen (Stift ist dann keine Pflicht).
- Ein- und zweiseitige Vorlagen sind nie betroffen.
- Eine mehrseitige Vorlage mit Navigationslinks auf fast jeder Seite (Folienexport mit Navigationsleiste, „zurück zum Inhalt“ in der Fußzeile) verliert die Stiftwerkzeuge.
- Umgekehrt eignet sich ein solches Klick-PDF als Material zum Durchklicken (nicht ausprobiert).

**Neuer Endpunkt, nicht benutzt.** `POST lerninput/{id}/copy-task-into/{parentId}` (im Code `copyTaskIntoParent`) steht neben `copy-into` (Ziel muss die Wurzel sein) und `move-into`. Dem Namen nach kopiert er eine Aufgabe direkt in eine Gliederung; `scobees_copy_aufgabe` käme dann ohne das anschließende Verschieben aus. Nicht aufgerufen, Antwortform unbekannt.

**Abgabe-Bild auf der Schülerseite.** Die Funktion, die beim Abgeben das Arbeitsblatt als PNG zeichnet, hat denselben Aufbau und dieselben Grenzwerte wie am 25.11. (höchstens Faktor 4, 16384 px Kantenlänge, 16,8 Megapixel) und übergibt der Zeichen-Bibliothek weiterhin keine Einschränkung der Stil-Eigenschaften. Schlägt das Zeichnen oder Hochladen fehl, öffnet die Seite einen Dialog mit „Erneut versuchen“; die Aufgabe gilt dann als nicht abgegeben. Nicht gemessen: Speicherbedarf und Dauer unter v96.1.

## Mitschrift 27 (15.12.2026, v96.1): Kastentypen und ihre Kopfzeile

Aus dem Code der Schülerseite (Baustein `box` des Serlo-Editors), dazu eine Probe-Aufgabe mit allen Typen, die scobees unverändert speichert und zurückgibt; in der Vorschau „Ansicht Lernende“ angesehen.

- Typen des Editors: `blank`, `example`, `quote`, `approach`, `attention`, `remember`, `note`, `definition`, `theorem`, `proof`. Etiketten in der deutschen Oberfläche: Beispiel, Zitat, Vorgehen, Vorsicht, Merke, Beachte, Definition, Satz, Beweis; `blank` hat keines.
- Kopfzeile: Symbol und Etikett in einem farbigen Abschnitt (normale Schriftstärke, 6 px Abstand rechts), danach der Titel fett in Schwarz. Kein Trennzeichen dazwischen. Bei `blank` entfällt der farbige Abschnitt ganz. `attention` hat als einziger Typ einen eigenen Rahmen und eine eigene Etikettfarbe.
- Ein unbekannter Typ (z. B. `warning`) wird gespeichert, hat aber weder Symbol noch Etikett; der Titel steht um den Abstand des leeren Etiketts eingerückt.
- `anchorId` bleibt leer; der Server setzt es nicht.

## Mitschrift 28 (20.12.2026, v97.0): Nachprüfung, neuer Bildspeicher in scobees

Bundle `main-YDIHNOGF.js` mit 67 nachgeladenen Teilen, verglichen mit v96.1 (`main-VCLES4B6.js`). Gelesen, nicht ausprobiert, soweit nicht anders vermerkt.

- Alle vom Server genutzten Pfade und die Felder des Speicherformulars der Aufgabe kommen unverändert oft vor (`isUploadRequired`, `requiredSubmissions`, `submissionRule`, `taskAudioDescription`, `removedSampleSolutionIds` …; `copy-into`, `move-into`, `copy-task-into` je einmal).
- Ausprobiert (Funktionstest, 28 Schritte): alle Werkzeuge laufen unverändert. Die Beschreibung einer Aufgabe wird nicht bereinigt: `<!-- … -->` und `style="display:none"` kommen so zurück, wie sie gespeichert wurden.
- Neu: `POST lerninput/content-images` (Feld `file`), Anhangstyp `lerninput_content_image`, gespeichert unter `/attachment`. Erlaubt sind PNG, JPG, GIF, WEBP und HEIC bis 10 MB. Damit kann scobees Bilder für Inhalte selbst speichern statt im öffentlichen Medienspeicher des Editors. Der Aufruf `presigned-url` von `editor.serlo.org` steht weiterhin im Editor-Teil. Der Aufruf gehört zum Editor der Beschreibung (Bild-Dialog, eingefügte fremde Bilder werden entfernt); der Arbeitsblatt-Editor lädt weiter in den Medienspeicher des Editors, `scobees_upload_bild` ebenso.
- Ausprobiert am 20.12.2026: Die Antwort ist `{url: "/attachment?path=<Schule>/general/content-images/<Zeitstempel>-<UUID>.png&inline=true&exp=<Unixzeit>&sig=<Signatur>"}`, die Ablaufzeit lag am nächsten Morgen. Ein Probebild wurde unter dieser Adresse ohne Anmeldung ausgeliefert, auch ohne `sig` und mit veränderter `exp`. Als `<img>` in der Beschreibung und als Bild im Arbeitsblatt wird die Adresse unverändert gespeichert. Für Arbeitsblätter ist der Weg damit nicht verlässlich: Die Adresse ist nicht geschützter als die im Medienspeicher des Editors und kann verfallen, sobald scobees die Ablaufzeit prüft.
- Neu: `GET lerninput/library/roots` (Parameter `area`, `author`, `title`, `subject`, `grades`) und `lerninput/{id}/library-status` mit einem Status-Abzeichen an der Lernpfad-Karte. Vom Server nicht genutzt.
- Schülerseite (`main-PFFAJ36Z.js`): Die Bild-Erzeugung beim Abgeben übergibt jetzt `includeStyleProperties` (alle berechneten Eigenschaften außer CSS-Variablen); Grenzwerte unverändert (Faktor 4, 16384 px, 16,8 MP). Am iPad nicht gemessen.

## Mitschrift 29 (21.12.2026, v97.0): Gelingensnachweise

Gelesen im Code der Lehrkraft- und der Schülerseite; als Lehrkraft gesehen: Aufgaben-Editor, Konfig-Seiten, „Ansicht Lernende“. Ansichten mit Lernenden nicht geöffnet. Überblick: `gelingensnachweise-ueberblick.md`.

- Aufgabentyp: `taskType: "Gelingensnachweis"`, gespeichert über `POST lerninput/task` wie jede Aufgabe. Schul-Merkmal `feature:gelingensnachweise`; die Wurzel trägt `containsGelingensnachweis`.
- Der Editor blendet bei diesem Typ Bearbeitungszeit, Sozial- und Aktivitätsform und die Abgabe-Einstellungen aus und zeigt eine Liste der anstehenden Termine. Die Abgabe-Einstellungen speichert er mit ihren Standardwerten mit (`kind: "task+upload-optional"`, `requiredSubmissions: ["file"]`).
- Ausprobiert: Mit diesen Werten zeigt die Vorschau neben „Antrag stellen“ die Schaltfläche „Datei hochladen“ und „Zum Abgeben musst du eine Datei hochladen“. Mit `kind: "task"` und leerer Liste bleibt nur „Antrag stellen“.
- Schülerseite: Ob der Antrag möglich ist, hängt an einem gewählten Termin (oder daran, dass es keine Termine gibt und kein Raum vorgeschrieben ist) und daran, dass kein Antrag offen, genehmigt oder heute abgelehnt ist. Eine Abgabe geht in diese Bedingung nicht ein.
- Dienst `gelingensnachweis/…` (alles Sperrliste, vom Server nicht genutzt): `slots` (GET, POST, PUT, DELETE; Felder `roomId`, `date`, `startTime`, `endTime`, `maxCapacity`, `grades`, `classIds`, `groupIds`, `recurrence`), `series/{id}`, `slot-requirement`, `registrations` samt `approve`, `reject`, `move`, `task`, `cancel`, `attendance`, `my-registrations`, `overview`.
- Ergebnisse (bestanden, Prozent in Gesamt, Mündlich, Mappe, Elternunterschrift) laufen über die Prüfungs-Aufrufe (`exam…`, Sperrliste).
- Ausprobiert (Funktionstest, 29 Schritte): Anlegen mit `taskType: "Gelingensnachweis"` im üblichen Zwei-Schritt, Arbeitsblatt ändern, Typwechsel zu Pflichtaufgabe mit Abgabe und zurück. In einer Wahlpflichtaufgabe nicht geprüft: Der Server lehnt das vorher ab, weil dort jede Aufgabe den Typ „Wahlpflichtaufgabe“ trägt.

