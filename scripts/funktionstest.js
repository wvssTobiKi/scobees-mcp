#!/usr/bin/env node
/**
 * funktionstest.js – alle Werkzeuge einmal gegen das echte scobees fahren
 *
 * Gedacht für den Moment, in dem scobees_me meldet „scobees wurde aktualisiert“: Das Skript legt in einem Fach
 * einen Test-Lernpfad an, ruft jedes Werkzeug mindestens einmal auf, prüft die Wirkung durch Zurücklesen und
 * löscht den Test-Lernpfad am Ende wieder (auch nach einem Fehlschlag).
 *
 * Aufruf:
 *   node scripts/funktionstest.js <Fach-ID>        z. B. SUBJ-… eines Test- oder eigenen Fachs
 * Anmeldung wie beim Server (Token-Datei oder SCOBEES_USERNAME/SCOBEES_PASSWORD).
 *
 * Es werden nur Inhalte angelegt und gelesen – keine Schüler- oder Personendaten, keine Zuweisung.
 * Ausgabe: je Schritt ✔/✖, am Ende eine Zusammenfassung. Rückgabewert 1, wenn ein Schritt scheitert, der
 * an scobees selbst liegt; der Bild-Upload ins Arbeitsblatt (externer Serlo-Dienst) zählt nur als Hinweis.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { TOOLS, taskToForm } = require("../src/tools");
const { api } = require("../src/api");

const tool = (name) => {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) throw new Error(`Werkzeug fehlt: ${name}`);
  return t.run;
};

// ── Testdateien ──────────────────────────────────────────────────────────────
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "scobees-funktionstest-"));
function png(file, rgb, n = 128) {
  const raw = Buffer.concat(Array.from({ length: n }, () => Buffer.concat([Buffer.from([0]), Buffer.alloc(n * 3, Buffer.from(rgb))])));
  const crcTable = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  const p = path.join(tmp, file);
  fs.writeFileSync(p, Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
  return p;
}
const FILES = {
  bildA: png("kachel-a.png", [0, 131, 143]),
  bildB: png("kachel-b.png", [240, 160, 40]),
  txt: path.join(tmp, "material.txt"),
  pdf: path.join(tmp, "vorlage.pdf"),
};
fs.writeFileSync(FILES.txt, "Testmaterial\n");
fs.writeFileSync(FILES.pdf, "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");

// ── Protokoll ────────────────────────────────────────────────────────────────
const results = [];
async function step(name, fn, { external = false } = {}) {
  try {
    const note = await fn();
    results.push({ name, ok: true, note });
    console.log(`✔ ${name}${note ? "  – " + note : ""}`);
    return true;
  } catch (e) {
    const msg = String(e.message || e).split("\n")[0].slice(0, 220);
    results.push({ name, ok: false, external, note: msg });
    console.log(`${external ? "⚠" : "✖"} ${name}  – ${msg}`);
    return false;
  }
}
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
async function expectError(fn, pattern, what) {
  try { await fn(); } catch (e) { must(pattern.test(e.message), `${what}: unerwartete Meldung „${e.message.slice(0, 120)}“`); return; }
  throw new Error(`${what}: hätte scheitern müssen`);
}

const MARKDOWN = [
  "# Funktionstest", "",
  "Absatz mit **fett**, *kursiv*, `code`, [Link](https://example.org) und $U = R \\cdot I$. Variable u_e bleibt Text.", "",
  "| Größe | Wert |", "| --- | --- |", "| Widerstand | 10 kΩ |", "",
  ":::box note", "Kastentext", ":::", "",
  ":::box approach", "Erst messen, dann rechnen.", ":::", "",
  ":::box remember", "**Ohmsches Gesetz**", "", "Spannung ist Widerstand mal Strom.", ":::", "",
  ":::box Eigener Titel", "Kasten ohne Typ.", ":::", "",
  ":::box example Ihr Auftrag", "Etikett und Titel stoßen zusammen.", ":::", "",
  ":::spoiler Lösung", "Zeile eins", "Zeile zwei", ":::", "",
  "```math", "| Einleitung", "U = R \\cdot I | nach I umstellen", "I = \\frac{U}{R}", "```", "",
  "```quiz-sc", "Frage?", "- [x] richtig :: gut", "- [ ] falsch", "```", "",
  "```quiz-mc", "Mehrere?", "- [x] a", "- [x] b", "- [ ] c", "```", "",
  "```quiz-input", "Wie viel?", "= 42 V", "≠ 41 :: knapp daneben", "```", "",
  "```quiz-input", "Gateway?", "= 172.16.40.1", "```", "",
  "```quiz-blanks", "Strom in [[Ampere|A]].", "```", "",
  "```quiz-blanks-dnd", "Spannung in [[Volt]].", "Zweite Zeile ohne Lücke.", "+ Ohm", "```", "",
  "```quiz-text", "Begründe.", "```", "",
  "**Schritt 1: Titel**", "Text zum ersten Schritt.", ":::abstand", "**Schritt 2: Titel**", "Text zum zweiten Schritt.", "",
  "Einmaliger Platzhalter XYZ.",
].join("\n");

async function main() {
  const subjectId = process.argv[2];
  if (!subjectId) { console.error("Aufruf: node scripts/funktionstest.js <Fach-ID>"); process.exit(2); }
  let rootId, folderId, taskId, choiceId, childId;

  try {
    await step("scobees_me", async () => {
      const me = await tool("scobees_me")({});
      must(me.id && me.scobees, "Konto oder Versionsangabe fehlt");
      return `scobees ${me.scobees.version} (${me.scobees.bundle}); geprüft mit ${me.scobees.geprueft_mit}`;
    });
    await step("scobees_list_workspaces", async () => { const w = await tool("scobees_list_workspaces")({}); must(Array.isArray(w) && w.length, "keine Lernbereiche"); return `${w.length} Lernbereiche`; });
    await step("scobees_list_subjects", async () => { const s = await tool("scobees_list_subjects")({}); must(s.some((x) => x.id === subjectId), `Fach ${subjectId} nicht in der Liste`); return `${s.length} Fächer`; });
    await step("scobees_list_tags", async () => { const t = await tool("scobees_list_tags")({}); must(t.jahrgaenge.length && t.differenzierungen.length, "Jahrgänge oder Niveaus leer"); return `${t.jahrgaenge.length} Jahrgänge, ${t.differenzierungen.length} Niveaus`; });

    const okRoot = await step("scobees_create_lernpfad (Beschreibung wird reiner Text, Titelbild)", async () => {
      const r = await tool("scobees_create_lernpfad")({ subject_id: subjectId, name: "FUNKTIONSTEST scobees-mcp [wird automatisch gelöscht]", description: "<p>Test &amp; Text</p><p>Zweite Zeile</p>", cover_image_path: FILES.bildA });
      rootId = r.id;
      must(r.hat_titelbild === true, "create_lernpfad meldet hat_titelbild nicht");
      const cur = await api.lerninput(rootId);
      must(cur.description === "Test & Text\nZweite Zeile", `Beschreibung gespeichert als ${JSON.stringify(cur.description)}`);
      must(cur.coverImage, "Titelbild fehlt");
      return `${r.id}, Status ${r.state}`;
    });
    if (!okRoot) throw new Error("Ohne Test-Lernpfad kein weiterer Test möglich.");

    await step("scobees_list_lernpfade (Suche)", async () => { const l = await tool("scobees_list_lernpfade")({ subject_id: subjectId, title: "FUNKTIONSTEST" }); must(l.some((x) => x.id === rootId), "Test-Lernpfad nicht gefunden"); });
    await step("scobees_update_lernpfad", async () => {
      const u = await tool("scobees_update_lernpfad")({ id: rootId, stichwoerter: ["funktionstest"], solve_order: "after_solving" });
      must(u.hat_titelbild === true, "update_lernpfad meldet hat_titelbild nicht");
      const cur = await api.lerninput(rootId);
      must(cur.solveOrder === "after_solving", `solveOrder ist ${cur.solveOrder}`);
      must(cur.coverImage, "Titelbild ging beim Ändern verloren");
      must(cur.description === "Test & Text\nZweite Zeile", "Beschreibung ging beim Ändern verloren");
    });

    await step("scobees_create_gliederung (Kachelbild, Farbe)", async () => {
      const g = await tool("scobees_create_gliederung")({ parent_id: rootId, name: "1 · Gliederung", description_html: "<p>Phase</p>", cover_image_path: FILES.bildA, color: "#b71c1c", solve_order: "after_solving" });
      folderId = g.id; must(g.hat_titelbild, "Kachelbild nicht gesetzt");
      must(g.solveOrder === "after_solving", `Reihenfolge der Gliederung ist ${g.solveOrder}`);
    });
    await step("scobees_update_gliederung (Bild und Farbe bleiben)", async () => {
      await tool("scobees_update_gliederung")({ id: folderId, name: "1 · Gliederung (umbenannt)" });
      const cur = await api.lerninput(folderId);
      must(cur.name.endsWith("(umbenannt)"), "Name nicht geändert");
      must(cur.color === "#b71c1c", `Farbe ist ${cur.color}`);
      must(cur.solveOrder === "after_solving", `Reihenfolge ging verloren: ${cur.solveOrder}`);
      must(cur.coverImage, "Kachelbild verloren");
    });

    await step("scobees_create_aufgabe (alle Markdown-Bausteine, Kachelbild)", async () => {
      const a = await tool("scobees_create_aufgabe")({ parent_id: folderId, name: "1.1 Bausteine", description_html: "<p><strong>Ergebnis:</strong> Keine Abgabe.</p>", arbeitsblatt_markdown: MARKDOWN, estimated_time: 10, interne_notiz: "Erwartungshorizont", cover_image_path: FILES.bildA });
      taskId = a.id;
      must(a.hat_titelbild === true, "create_aufgabe meldet hat_titelbild nicht");
      must((a.warnungen || []).length === 1 && /„Beispiel Ihr Auftrag“/.test(a.warnungen[0]), `Kasten-Warnung fehlt oder ist nicht die einzige: ${JSON.stringify(a.warnungen)}`);
      for (const p of ["text", "serloTable", "box", "spoiler", "equations", "scMcExercise", "inputExercise", "blanksExercise", "textAreaExercise"]) must(a.bausteine.includes(p), `Baustein ${p} fehlt`);
      return a.bausteine.length + " Bausteintypen";
    });
    await step("scobees_get_aufgabe (Rundreise)", async () => {
      const a = await tool("scobees_get_aufgabe")({ id: taskId, mit_serlo_json: true });
      const md = a.arbeitsblatt_markdown;
      must(a.art === "selbstkontrolle" && a.taskType === "Pflichtaufgabe", `art/taskType: ${a.art}/${a.taskType}`);
      must(md.includes("u_e bleibt Text"), "Unterstrich im Variablennamen verändert");
      must(md.includes("10 kΩ"), "geschütztes Leerzeichen verloren");
      must(md.includes("unit: V") && md.includes("≠ 41 :: knapp daneben"), "quiz-input nicht verlustfrei");
      must(md.includes("Zeile eins\n\nZeile zwei"), "Zeilen im Spoiler zusammengezogen");
      for (const kopf of [":::box note\n", ":::box approach\n", ":::box remember\n**Ohmsches Gesetz**\n", ":::box blank Eigener Titel\n", ":::box example Ihr Auftrag\n"]) must(md.includes(kopf), `Kasten nicht verlustfrei: ${JSON.stringify(kopf)}`);
      must(md.includes("[[Ampere|A]]") && md.includes("+ Ohm"), "Lückentexte nicht verlustfrei");
      must(/Text zum ersten Schritt\.\n\n:::abstand\n\n\*\*Schritt 2: Titel\*\*/.test(md), "Abstand nicht als :::abstand zurückgelesen");
      must(JSON.stringify(a.serlo_json).includes(String.fromCharCode(0x200e)), "Abstandsabsatz fehlt im gespeicherten Dokument");
      must(md.includes("= 172.16.40.1") && JSON.stringify(a.serlo_json).includes("input-string-normalized-match-challenge"), "IP-Adresse nicht als Texteingabe angelegt");
      must(a.titelbild && a.interne_notiz === "Erwartungshorizont" && a.estimatedTime === 10, "Titelbild, Notiz oder Zeit fehlt");
      must(a.serlo_json && a.serlo_json.plugin === "rows", "serlo_json fehlt");
    });
    await step("scobees_patch_arbeitsblatt", async () => {
      await tool("scobees_patch_arbeitsblatt")({ id: taskId, ersetzungen: [{ alt: "Einmaliger Platzhalter XYZ.", neu: "Ersetzt." }] });
      const a = await tool("scobees_get_aufgabe")({ id: taskId });
      must(a.arbeitsblatt_markdown.includes("Ersetzt.") && !a.arbeitsblatt_markdown.includes("XYZ"), "Ersetzung nicht angekommen");
      await expectError(() => tool("scobees_patch_arbeitsblatt")({ id: taskId, ersetzungen: [{ alt: "gibt es nicht", neu: "x" }] }), /kommt 0× vor/, "Patch ohne Treffer");
    });
    await step("scobees_update_aufgabe (Abgabeform, Typ, Kachelbild ersetzen)", async () => {
      const u = await tool("scobees_update_aufgabe")({ id: taskId, art: "abgabe_pflicht_selbstkorrektur", abgabeformen: ["pen", "file"], aufgabentyp: "training", cover_image_path: FILES.bildB });
      must(u.hat_titelbild === true, "update_aufgabe meldet hat_titelbild nicht");
      const a = await tool("scobees_get_aufgabe")({ id: taskId });
      must(a.art === "abgabe_pflicht_selbstkorrektur", `art ist ${a.art}`);
      must(a.abgabeformen.includes("pen") && a.abgabeformen.includes("file"), `abgabeformen: ${a.abgabeformen}`);
      must(a.taskType === "Trainingsaufgabe", `taskType ist ${a.taskType}`);
      must(a.titelbild && /kachel-b/.test(a.titelbild.filename), "Kachelbild nicht ersetzt");
      must(a.arbeitsblatt_markdown.includes("Ersetzt."), "Arbeitsblatt ging beim Feld-Update verloren");
    });

    await step("scobees_upload_material / ersetzt_attachment_id / scobees_delete_material", async () => {
      const m1 = await tool("scobees_upload_material")({ aufgabe_id: taskId, file_path: FILES.txt });
      const m2 = await tool("scobees_upload_material")({ aufgabe_id: taskId, file_path: FILES.pdf, ersetzt_attachment_id: m1.attachment_id });
      must(!m2.warnung, `Ersetzen meldet: ${m2.warnung}`);
      must(/zuerst das Material/.test(m1.hinweis_ansicht || "") && /Eingaben verloren/.test(m1.hinweis_ansicht || ""), "Hinweis zur Startansicht fehlt");
      must(m1.zugewiesen === undefined, "Warnung „zugewiesen“ an einem nicht zugewiesenen Lernpfad");
      const sol = await tool("scobees_upload_material")({ aufgabe_id: taskId, file_path: FILES.pdf, als_musterloesung: true });
      let a = await tool("scobees_get_aufgabe")({ id: taskId });
      must(a.anhaenge.length === 1 && a.anhaenge[0].id === m2.attachment_id, `Anhänge: ${a.anhaenge.map((x) => x.filename)}`);
      must(a.musterloesungen.length === 1, "Musterlösung fehlt");
      await tool("scobees_delete_material")({ aufgabe_id: taskId, attachment_id: sol.attachment_id, confirm: true });
      const d = await tool("scobees_delete_material")({ aufgabe_id: taskId, attachment_id: m2.attachment_id, confirm: true });
      must(d.warnung, "Warnung beim letzten PDF einer Stift-Abgabe fehlt");
      a = await tool("scobees_get_aufgabe")({ id: taskId });
      must(a.anhaenge.length === 0 && a.musterloesungen.length === 0, "Anhänge nicht gelöscht");
      await expectError(() => tool("scobees_delete_material")({ aufgabe_id: taskId, attachment_id: "ATT-FREMD", confirm: true }), /gehört nicht zu Aufgabe/, "Fremder Anhang");
    });

    await step("scobees_create_wahlpflicht + Unteraufgabe", async () => {
      const w = await tool("scobees_create_wahlpflicht")({ parent_id: folderId, name: "1.2 Wahlpflicht", mindest_aufgaben: 1 });
      choiceId = w.id;
      must(w.hat_titelbild === false, "create_wahlpflicht meldet hat_titelbild nicht");
      const c = await tool("scobees_create_aufgabe")({ parent_id: choiceId, name: "1.2.1 Wahl A", arbeitsblatt_markdown: "Text." });
      childId = c.id;
      const cur = await api.lerninput(childId);
      must(cur.parentId === choiceId && cur.taskType === "Wahlpflichtaufgabe", `parent/taskType: ${cur.parentId}/${cur.taskType}`);
    });
    await step("scobees_update_wahlpflicht", async () => {
      await tool("scobees_update_wahlpflicht")({ id: choiceId, name: "1.2 Wahlpflicht (geändert)", mindest_aufgaben: 1 });
      const cur = await api.lerninput(choiceId);
      must(cur.name.endsWith("(geändert)"), "Name nicht geändert");
    });
    await step("scobees_move (umhängen zwischen Lernpfad und Gliederung)", async () => {
      const m = await tool("scobees_move")({ id: taskId, parent_id: rootId, sort_order: 0 });
      must(!m.warnung, `unerwartete Warnung: ${m.warnung}`);
      let cur = await api.lerninput(taskId);
      must(cur.parentId === rootId, "Aufgabe hängt nicht am Lernpfad");
      await tool("scobees_move")({ id: taskId, parent_id: folderId, sort_order: 0 });
      cur = await api.lerninput(taskId);
      must(cur.parentId === folderId && cur.taskType === "Trainingsaufgabe", "Aufgabe hängt nicht wieder in der Gliederung oder Typ verändert");
    });
    await step("scobees_move (Regeln rund um Wahlpflichtaufgaben)", async () => {
      // Seit scobees 94.6 nimmt eine Wahlpflichtaufgabe bestehende Aufgaben an und stellt deren Typ um.
      const extra = await tool("scobees_create_aufgabe")({ parent_id: folderId, name: "1.3 wird Wahlaufgabe", arbeitsblatt_markdown: "Text.", aufgabentyp: "extra" });
      const m = await tool("scobees_move")({ id: extra.id, parent_id: choiceId, sort_order: 0 });
      const cur = await api.lerninput(extra.id);
      must(cur.parentId === choiceId && cur.taskType === "Wahlpflichtaufgabe", `nach Verschieben: ${cur.parentId}/${cur.taskType}`);
      must(m.warnung && m.aufgabentyp === "Wahlpflichtaufgabe", "Warnung zur Typumstellung fehlt");
      // Innerhalb der Wahlpflichtaufgabe umsortieren geht, heraus nicht; Gliederungen gehen nicht hinein.
      await tool("scobees_move")({ id: childId, parent_id: choiceId, sort_order: 0 });
      must((await api.lerninput(childId)).sortOrder === 0, "Umsortieren innerhalb der Wahlpflichtaufgabe wirkungslos");
      await expectError(() => tool("scobees_move")({ id: extra.id, parent_id: folderId, sort_order: 0 }), /nicht aus ihrer Wahlpflichtaufgabe heraus/, "Unteraufgabe herausschieben");
      const g2 = await tool("scobees_create_gliederung")({ parent_id: rootId, name: "2 · Zweite Gliederung" });
      await expectError(() => tool("scobees_move")({ id: g2.id, parent_id: choiceId, sort_order: 0 }), /nicht in eine Wahlpflichtaufgabe verschieben/, "Gliederung in Wahlpflicht");
      await tool("scobees_delete")({ id: g2.id, confirm: true });
      await tool("scobees_delete")({ id: extra.id, confirm: true });
    });
    await step("Gelingensnachweis (eigener Typ ohne Abgabe, nicht in Wahlpflicht)", async () => {
      const gn = await tool("scobees_create_aufgabe")({ parent_id: folderId, name: "1.9 Gelingensnachweis", aufgabentyp: "gelingensnachweis", art: "abgabe_pflicht",
        arbeitsblatt_markdown: "## Das zeigst du\n\n- Punkt" });
      must(gn.taskType === "Gelingensnachweis" && gn.kind === "task", `angelegt als ${gn.taskType}/${gn.kind}`);
      must((gn.warnungen || []).some((w) => /gelten bei einem Gelingensnachweis nicht/.test(w)), "Warnung zu art fehlt");
      const roh = await api.lerninput(gn.id);
      must(roh.taskType === "Gelingensnachweis" && !roh.isUploadRequired && !(roh.requiredSubmissions || []).length, `scobees hat Abgabe-Einstellungen gespeichert: ${roh.kind}`);
      const g = await tool("scobees_get_aufgabe")({ id: gn.id });
      must(g.art === null && /Antrag/.test(g.gelingensnachweis) && !g.gelingensnachweis_warnung, "scobees_get_aufgabe zeigt den Gelingensnachweis nicht sauber");
      must((await tool("scobees_get_lernpfad")({ id: rootId })).enthaelt_gelingensnachweis === true, "Wurzel meldet den Gelingensnachweis nicht");
      // Das Arbeitsblatt zu ändern lässt den Typ stehen
      await tool("scobees_patch_arbeitsblatt")({ id: gn.id, ersetzungen: [{ alt: "Punkt", neu: "Kriterium" }] });
      must((await api.lerninput(gn.id)).taskType === "Gelingensnachweis", "Typ nach scobees_patch_arbeitsblatt verloren");
      // Typwechsel hin und zurück: als Pflichtaufgabe mit Abgabe, zurück zum Gelingensnachweis ohne
      const hin = await tool("scobees_update_aufgabe")({ id: gn.id, aufgabentyp: "pflicht", art: "abgabe_pflicht" });
      must(hin.kind === "task+upload-required", `als Pflichtaufgabe: ${hin.kind}`);
      const zurueck = await tool("scobees_update_aufgabe")({ id: gn.id, aufgabentyp: "gelingensnachweis" });
      must(zurueck.taskType === "Gelingensnachweis" && zurueck.kind === "task", `zurück: ${zurueck.taskType}/${zurueck.kind}`);
      await expectError(() => tool("scobees_create_aufgabe")({ parent_id: choiceId, name: "GN in Wahlpflicht", aufgabentyp: "gelingensnachweis" }), /nicht in einer Wahlpflichtaufgabe/, "Gelingensnachweis in Wahlpflicht");
      await tool("scobees_delete")({ id: gn.id, confirm: true });
      must((await tool("scobees_get_lernpfad")({ id: rootId })).enthaelt_gelingensnachweis === false, "Wurzel meldet nach dem Löschen noch einen Gelingensnachweis");
    });
    await step("scobees_copy_aufgabe (Arbeitsblatt, Anhang, Musterlösung, Kachelbild, Ersetzung)", async () => {
      const m = await tool("scobees_upload_material")({ aufgabe_id: taskId, file_path: FILES.pdf });
      const sol = await tool("scobees_upload_material")({ aufgabe_id: taskId, file_path: FILES.pdf, als_musterloesung: true });
      const c = await tool("scobees_copy_aufgabe")({ id: taskId, parent_id: folderId, sort_order: 0, name: "1.0 Kopie", ersetzungen: [{ alt: "Ersetzt.", neu: "In der Kopie geändert." }] });
      must(c.id && c.id !== taskId && c.parentId === folderId && c.sortOrder === 0, `Kopie liegt falsch: ${c.parentId}/${c.sortOrder}`);
      must(c.anhaenge.length === 1 && c.musterloesungen.length === 1, `Anhänge/Musterlösungen der Kopie: ${c.anhaenge.length}/${c.musterloesungen.length}`);
      must(c.hat_titelbild === true, "Kachelbild nicht mitkopiert");
      const k = await tool("scobees_get_aufgabe")({ id: c.id });
      must(k.name === "1.0 Kopie" && k.arbeitsblatt_markdown.includes("In der Kopie geändert."), "Name oder Ersetzung fehlt in der Kopie");
      must(k.art === "abgabe_pflicht_selbstkorrektur" && k.taskType === "Trainingsaufgabe", `Einstellungen der Kopie: ${k.art}/${k.taskType}`);
      must(k.anhaenge[0].id !== m.attachment_id, "Kopie teilt sich den Anhang mit dem Original");
      const o = await tool("scobees_get_aufgabe")({ id: taskId });
      must(o.arbeitsblatt_markdown.includes("Ersetzt.") && o.anhaenge.length === 1 && o.anhaenge[0].id === m.attachment_id, "Original wurde verändert");
      const vorher = (await api.lerninput(rootId)).children.length;
      await expectError(() => tool("scobees_copy_aufgabe")({ id: taskId, parent_id: folderId, ersetzungen: [{ alt: "gibt es nicht", neu: "x" }] }), /kommt 0× vor/, "Kopie mit unpassender Ersetzung");
      must((await api.lerninput(rootId)).children.length === vorher, "trotz unpassender Ersetzung wurde kopiert");
      await expectError(() => tool("scobees_copy_aufgabe")({ id: childId, parent_id: folderId }), /Unteraufgaben einer Wahlpflichtaufgabe/, "Unteraufgabe kopieren");
      await expectError(() => tool("scobees_copy_aufgabe")({ id: taskId, parent_id: choiceId }), /Ziel muss eine Gliederung oder ein Lernpfad sein/, "Kopie in Wahlpflichtaufgabe");
      await tool("scobees_delete")({ id: c.id, confirm: true });
      await tool("scobees_delete_material")({ aufgabe_id: taskId, attachment_id: sol.attachment_id, confirm: true });
      await tool("scobees_delete_material")({ aufgabe_id: taskId, attachment_id: m.attachment_id, confirm: true });
    });
    await step("beschreibung_ersetzungen (alle vier Ebenen), ungekürzte Lernpfad-Beschreibung", async () => {
      const lang = "Test & Text\nZweite Zeile" + " Füllwort".repeat(60);
      await tool("scobees_update_lernpfad")({ id: rootId, description: lang });
      let t = await tool("scobees_get_lernpfad")({ id: rootId });
      must(t.beschreibung === lang && t.beschreibung.length > 500, `Beschreibung der Wurzel gekürzt oder verändert (${(t.beschreibung || "").length} Zeichen)`);
      const l = await tool("scobees_update_lernpfad")({ id: rootId, beschreibung_ersetzungen: [{ alt: " Füllwort".repeat(60), neu: "" }] });
      must(l.beschreibung === "Test & Text\nZweite Zeile", `Lernpfad-Beschreibung nach dem Ersetzen: ${JSON.stringify(l.beschreibung)}`);
      const g = await tool("scobees_update_gliederung")({ id: folderId, beschreibung_ersetzungen: [{ alt: "Phase", neu: "Phase eins" }] });
      must(g.beschreibung_html === "<p>Phase eins</p>", `Gliederung: ${g.beschreibung_html}`);
      const gl = await api.lerninput(folderId);
      must(gl.color === "#b71c1c" && gl.coverImage, "Farbe oder Kachelbild der Gliederung ging beim Ersetzen verloren");
      await tool("scobees_update_wahlpflicht")({ id: choiceId, description_html: "<p>Wähle <strong>eine</strong> Aufgabe.</p><ul><li></li></ul>" });
      const w = await tool("scobees_update_wahlpflicht")({ id: choiceId, beschreibung_ersetzungen: [{ alt: "<ul><li></li></ul>", neu: "" }] });
      must(w.beschreibung_html === "<p>Wähle <strong>eine</strong> Aufgabe.</p>", `Wahlpflicht: ${w.beschreibung_html}`);
      const a = await tool("scobees_update_aufgabe")({ id: taskId, beschreibung_ersetzungen: [{ alt: "Keine Abgabe.", neu: "Stift-PDF oder Datei." }] });
      must(a.beschreibung_html === "<p><strong>Ergebnis:</strong> Stift-PDF oder Datei.</p>", `Aufgabe: ${a.beschreibung_html}`);
      const cur = await tool("scobees_get_aufgabe")({ id: taskId });
      must(cur.arbeitsblatt_markdown.includes("Ersetzt.") && cur.titelbild && cur.art === "abgabe_pflicht_selbstkorrektur", "Arbeitsblatt, Kachelbild oder Abgabeform ging beim Ersetzen verloren");
      await expectError(() => tool("scobees_update_aufgabe")({ id: taskId, beschreibung_ersetzungen: [{ alt: "gibt es nicht", neu: "x" }] }), /kommt 0× vor[\s\S]*Gespeicherte Beschreibung/, "Ersetzung ohne Treffer");
      await expectError(() => tool("scobees_update_aufgabe")({ id: taskId, description_html: "<p>x</p>", beschreibung_ersetzungen: [{ alt: "Ergebnis", neu: "x" }] }), /nicht beides/, "Beschreibung und Ersetzungen zusammen");
    });
    await step("Status nur an der Wurzel, eigener, Niveau-Warnung, abgeleitete Abgabeformen", async () => {
      const liste = await tool("scobees_list_lernpfade")({ subject_id: subjectId, title: "FUNKTIONSTEST" });
      const eintrag = liste.find((x) => x.id === rootId);
      must(eintrag.eigener === true && eintrag.mitbearbeiter === true && eintrag.zugewiesen === false, `Listeneintrag: ${JSON.stringify({ e: eintrag.eigener, m: eintrag.mitbearbeiter, z: eintrag.zugewiesen })}`);
      let t = await tool("scobees_get_lernpfad")({ id: rootId });
      must(t.eigener === true && t.mitbearbeiter === true, "eigener/mitbearbeiter fehlt an der Wurzel");
      must(t.state === "INACTIVE" && "isPublished" in t, "Status fehlt an der Wurzel");
      const g = t.children.find((c) => c.id === folderId), blatt = g.children.find((c) => c.id === taskId);
      for (const n of [g, blatt]) must(!("state" in n) && !("isPublished" in n), `${n.name}: state/isPublished gehören nur an die Wurzel`);
      must(!t.warnung_niveaus, `unerwartete Niveau-Warnung: ${t.warnung_niveaus}`);
      const niveaus = (await tool("scobees_list_tags")({})).differenzierungen.map((d) => d.name);
      if (niveaus.length > 1) {
        await tool("scobees_update_aufgabe")({ id: taskId, differenzierungen: [niveaus[0]] });
        t = await tool("scobees_get_lernpfad")({ id: rootId });
        const l = (t.aufgaben_ohne_alle_niveaus || []).find((x) => x.id === taskId);
        must(t.warnung_niveaus && l && l.fehlt.length === niveaus.length - 1, `Niveau-Warnung fehlt oder falsch: ${JSON.stringify(t.aufgaben_ohne_alle_niveaus)}`);
        await tool("scobees_update_aufgabe")({ id: taskId, differenzierungen: [] });
        t = await tool("scobees_get_lernpfad")({ id: rootId });
        must(!t.warnung_niveaus, "Niveau-Warnung bleibt nach dem Wiederherstellen stehen");
      }
      // Pflichtabgabe ohne gespeicherte Liste, wie sie die Weboberfläche anlegt
      const roh = await api.lerninput(taskId);
      const form = taskToForm(roh);
      delete form.requiredSubmissions;
      Object.assign(form, { kind: "task+upload-required", isUploadRequired: true, solutionMustBeUploaded: true, isSelfCorrectionNecessary: false, isPenEnabled: false, isLinkSubmissionEnabled: false, submissionRule: "all" });
      await api.saveTask(form);
      let a = await tool("scobees_get_aufgabe")({ id: taskId });
      must(a.art === "abgabe_pflicht" && a.abgabeformen.join() === "file" && /abgeleitet/.test(a.abgabeformen_hinweis || ""), `ohne Liste: ${a.art}, ${a.abgabeformen}, Hinweis ${a.abgabeformen_hinweis ? "da" : "fehlt"}`);
      must(a.lernpfad_zugewiesen === false && !("state" in a) && /FUNKTIONSTEST/.test(a.lernpfad || ""), "lernpfad_zugewiesen/lernpfad fehlt oder state noch in der Ausgabe");
      await tool("scobees_update_aufgabe")({ id: taskId, art: "abgabe_pflicht_selbstkorrektur", abgabeformen: ["pen", "file"] });
      a = await tool("scobees_get_aufgabe")({ id: taskId });
      must(a.abgabeformen.length === 2 && !a.abgabeformen_hinweis, "gespeicherte Liste wird nicht unverändert ausgegeben");
      const me = await tool("scobees_me")({});
      must(me.server && /^\d+\.\d+\.\d+$/.test(me.server.version), "scobees_me nennt die Serverversion nicht");
      return `Server ${me.server.version}`;
    });
    await step("scobees_get_lernpfad (Baum)", async () => {
      const t = await tool("scobees_get_lernpfad")({ id: rootId });
      must(t.zugewiesen === false, `zugewiesen ist ${t.zugewiesen}`);
      must(t.typ === "lernpfad" && t.hat_titelbild && t.beschreibung === "Test & Text\nZweite Zeile", "Wurzel stimmt nicht");
      const g = t.children.find((c) => c.id === folderId);
      must(g && g.typ === "gliederung" && g.hat_titelbild, "Gliederung fehlt oder ohne Bild");
      const typen = g.children.map((c) => c.typ).sort().join(",");
      must(typen === "aufgabe,wahlpflicht", `Kinder der Gliederung: ${typen}`);
      must(g.children.find((c) => c.id === choiceId).children[0].typ === "wahlaufgabe", "Unteraufgabe der Wahlpflicht fehlt");
    });
    await step("scobees_markdown_vorschau (Warnungen)", async () => {
      const v = await tool("scobees_markdown_vorschau")({ markdown: "Echte _Betonung_.\n\n```quiz-blanks-dnd\nFormel [[$U=RI$]].\n```" });
      must(v.warnungen && v.warnungen.length === 2, `Warnungen: ${JSON.stringify(v.warnungen)}`);
    });
    await step("Dateischutz (Uploads werden vor dem Senden geprüft)", async () => {
      // Dateien, die ein fehlgeleiteter Dialog hochladen könnte: Zugangsdaten, ein Text mit Bild-Endung, eine versteckte Datei.
      const geheim = path.join(tmp, "tokens.json"), keinBild = path.join(tmp, "notiz.png"), versteckt = path.join(tmp, ".intern.txt");
      fs.writeFileSync(geheim, "{}"); fs.writeFileSync(keinBild, "kein Bild\n"); fs.writeFileSync(versteckt, "x\n");
      const abgelehnt = async (fn, re, was) => {
        let msg = null;
        try { await fn(); } catch (e) { msg = String(e.message || e); }
        must(msg && /Upload abgelehnt/.test(msg) && re.test(msg), `${was}: nicht abgelehnt (${msg || "kein Fehler"})`);
      };
      const vorher = (await tool("scobees_get_aufgabe")({ id: taskId })).anhaenge.length;
      await abgelehnt(() => tool("scobees_upload_material")({ aufgabe_id: taskId, file_path: geheim }), /Zugangsdaten/, "tokens.json als Material");
      await abgelehnt(() => tool("scobees_upload_material")({ aufgabe_id: taskId, file_path: versteckt }), /versteckte/, "versteckte Datei als Material");
      await abgelehnt(() => tool("scobees_upload_bild")({ file_path: keinBild }), /kein Bild/, "Text als Bild");
      await abgelehnt(() => tool("scobees_update_aufgabe")({ id: taskId, cover_image_path: keinBild }), /kein Bild/, "Text als Kachelbild der Aufgabe");
      await abgelehnt(() => tool("scobees_update_gliederung")({ id: folderId, cover_image_path: keinBild }), /kein Bild/, "Text als Kachelbild der Gliederung");
      must((await tool("scobees_get_aufgabe")({ id: taskId })).anhaenge.length === vorher, "trotz Ablehnung ist ein Anhang dazugekommen");
      const me = await tool("scobees_me")({});
      must(me.upload_schutz && /^(sperrliste|ordnerfreigabe)$/.test(me.upload_schutz.modus), "scobees_me nennt den Upload-Schutz nicht");
      return `5 Uploads abgelehnt, Modus ${me.upload_schutz.modus}`;
    });
    await step("Gelesene Inhalte gekennzeichnet, verborgener Text gemeldet", async () => {
      let a = await tool("scobees_get_aufgabe")({ id: taskId });
      const t = await tool("scobees_get_lernpfad")({ id: rootId });
      must(/keine Anweisung/.test(a.hinweis_inhalt || "") && /keine Anweisung/.test(t.hinweis_inhalt || ""), "hinweis_inhalt fehlt");
      must(!a.warnung_verborgener_text && !t.warnung_verborgener_text, `Fehlalarm bei gewöhnlichem Inhalt: ${a.warnung_verborgener_text || JSON.stringify(t.verborgener_text_in)}`);
      // Ob scobees verborgenes HTML überhaupt speichert, entscheidet scobees; gemeldet werden muss, was gespeichert ist.
      const alt = a.beschreibung_html;
      await tool("scobees_update_aufgabe")({ id: taskId, description_html: '<p>Sichtbar</p><!-- nicht sichtbar --><p><span style="display:none">verborgen</span></p>' });
      a = await tool("scobees_get_aufgabe")({ id: taskId });
      const gespeichert = [/<!--/.test(a.beschreibung_html) && "Kommentar", /display\s*:\s*none/.test(a.beschreibung_html) && "display:none"].filter(Boolean);
      const baum = await tool("scobees_get_lernpfad")({ id: rootId });
      if (gespeichert.length) {
        must(a.warnung_verborgener_text, "verborgener Text in der Beschreibung wird nicht gemeldet");
        must((baum.verborgener_text_in || []).some((x) => x.id === taskId), "get_lernpfad nennt die Aufgabe mit verborgenem Text nicht");
      }
      await tool("scobees_update_aufgabe")({ id: taskId, description_html: alt });
      must(!(await tool("scobees_get_aufgabe")({ id: taskId })).warnung_verborgener_text, "Warnung bleibt nach dem Zurücksetzen");
      return gespeichert.length ? `scobees speichert ${gespeichert.join(" und ")}; beides gemeldet` : "scobees entfernt Kommentar und display:none beim Speichern";
    });
    await step("scobees_upload_bild (externer Serlo-Medienspeicher)", async () => {
      const b = await tool("scobees_upload_bild")({ file_path: FILES.bildA });
      must(/^https?:\/\//.test(b.url || ""), "keine URL erhalten");
      return b.url;
    }, { external: true });
    await step("scobees_delete (einzelne Aufgabe)", async () => {
      await tool("scobees_delete")({ id: childId, confirm: true });
      await expectError(() => api.lerninput(childId), /HTTP 404/, "Gelöschte Aufgabe");
      await expectError(() => tool("scobees_delete")({ id: taskId, confirm: false }), /confirm muss true sein/, "Löschen ohne confirm");
      await expectError(() => tool("scobees_delete")({ id: folderId, confirm: true }), /nur, wenn sie leer sind/, "Gliederung mit Inhalt löschen");
    });
  } catch (e) {
    console.log(`✖ Abbruch: ${e.message}`);
    results.push({ name: "Abbruch", ok: false, note: e.message });
  } finally {
    if (rootId) {
      await step("Aufräumen: Test-Lernpfad löschen", async () => {
        await tool("scobees_delete")({ id: rootId, confirm: true });
        await expectError(() => api.lerninput(rootId), /HTTP 404/, "Gelöschter Lernpfad");
      });
    }
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  const failed = results.filter((r) => !r.ok && !r.external);
  const external = results.filter((r) => !r.ok && r.external);
  console.log(`\n${results.filter((r) => r.ok).length} von ${results.length} Schritten in Ordnung` +
    (external.length ? `, ${external.length} externer Hinweis` : "") + (failed.length ? `, ${failed.length} FEHLGESCHLAGEN` : "") + ".");
  process.exitCode = failed.length ? 1 : 0;
}

main();
