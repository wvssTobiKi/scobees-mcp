const test = require("node:test");
const assert = require("node:assert/strict");
const { markdownToSerlo, serloToMarkdown, listPlugins } = require("../src/serlo");
const beispiel = require("../docs/serlo-beispiel.json");

const md = `# Einleitung

Das ist **fett**, *kursiv*, \`code\` und ein [Link](https://wvss.de) mit $a=\\frac{c}{d}$.

- Punkt eins
- Punkt zwei

1. erstens
2. zweitens

| Kopf A | Kopf B |
| --- | --- |
| 1 | 2 |

> Merke: Das ist wichtig.

\`\`\`cpp
void loop() {}
\`\`\`

![Ein Bild](https://example.org/bild.png)

https://www.geogebra.org/m/uSRfSJNB

:::spoiler Lösung
Hier steht die Lösung.
:::

:::box warning Achtung
Vorsicht Spannung!
:::

\`\`\`quiz-sc
Was ist 1+1?
- [x] 2 :: Richtig!
- [ ] 3
\`\`\`

\`\`\`quiz-mc
Welche sind Primzahlen?
- [x] 2
- [x] 3
- [ ] 4
\`\`\`

\`\`\`quiz-input
Wie viel ist 6*7?
unit: Stück
= 42
\`\`\`

\`\`\`quiz-blanks-dnd
Der Strom wird in [[Ampere|A]] gemessen.
+ Volt
\`\`\`

\`\`\`quiz-text
Beschreibe den Bootvorgang.
\`\`\`
`;

test("Markdown → Serlo erzeugt alle erwarteten Bausteine", () => {
  const doc = markdownToSerlo(md);
  assert.equal(doc.plugin, "rows");
  const plugins = listPlugins(doc);
  for (const p of ["text", "serloTable", "box", "highlight", "image", "geogebra", "spoiler", "exercise", "scMcExercise", "inputExercise", "blanksExercise", "textAreaExercise"]) {
    assert.ok(plugins.includes(p), `Plugin fehlt: ${p}`);
  }
  // Wurzel OHNE id (sonst lädt der scobees-Editor das Dokument nicht), jeder innere Baustein MIT id
  assert.equal("id" in doc, false);
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if (x.plugin) assert.match(x.id, /^[0-9a-f-]{36}$/); Object.values(x).forEach(walk); } };
  walk(doc.state);
});

test("Inline-Formatierung", () => {
  const doc = markdownToSerlo("Das ist **fett** und *kursiv* und `code`.");
  const p = doc.state[0].state[0];
  assert.equal(p.type, "p");
  assert.deepEqual(p.children.find((c) => c.strong), { text: "fett", strong: true });
  assert.deepEqual(p.children.find((c) => c.em), { text: "kursiv", em: true });
  assert.deepEqual(p.children.find((c) => c.code), { text: "code", code: true });
});

test("Single Choice mit Feedback", () => {
  const doc = markdownToSerlo("```quiz-sc\nFrage?\n- [x] ja :: super\n- [ ] nein\n```");
  const ex = doc.state[0];
  assert.equal(ex.plugin, "exercise");
  const sc = ex.state.interactive.state;
  assert.equal(sc.isSingleChoice, true);
  assert.equal(sc.answers.length, 2);
  assert.equal(sc.answers[0].isCorrect, true);
  assert.equal(sc.answers[0].feedback.state[0].children[0].text, "super");
});

test("Lückentext mit Varianten und Distraktor", () => {
  const doc = markdownToSerlo("```quiz-blanks-dnd\nStrom in [[Ampere|A]].\n+ Volt\n```");
  const st = doc.state[0].state.interactive.state;
  assert.equal(st.mode, "drag-and-drop");
  assert.deepEqual(st.extraDraggableAnswers, [{ answer: "Volt" }]);
  const blank = st.text.state[0].children.find((c) => c.type === "textBlank");
  assert.deepEqual(blank.correctAnswers, [{ answer: "Ampere" }, { answer: "A" }]);
});

test("Tabelle", () => {
  const doc = markdownToSerlo("| A | B |\n|---|---|\n| 1 | 2 |");
  const t = doc.state[0];
  assert.equal(t.plugin, "serloTable");
  assert.equal(t.state.rows.length, 2);
  assert.equal(t.state.rows[1].columns[1].content.state[0].children[0].text, "2");
});

test("Serlo → Markdown liest das Beispiel aus scobees", () => {
  const out = serloToMarkdown(beispiel);
  assert.match(out, /quiz-sc/);
  assert.match(out, /quiz-mc/);
  assert.match(out, /quiz-blanks/);
  assert.match(out, /Antwort A/);
  assert.match(out, /:::spoiler/);
  assert.match(out, /\| Zelle 1 \|/);
});

test("Roundtrip: Markdown → Serlo → Markdown bleibt inhaltlich stabil", () => {
  const src = "## Titel\n\nText mit **fett**.\n\n- a\n- b\n\n```quiz-sc\nF?\n- [x] ja\n- [ ] nein\n```";
  const back = serloToMarkdown(markdownToSerlo(src));
  assert.match(back, /## Titel/);
  assert.match(back, /\*\*fett\*\*/);
  assert.match(back, /- a\n- b/);
  assert.match(back, /- \[x\] ja/);
});

test("Spoiler- und Box-Titel mit Umlauten bleiben erhalten", () => {
  const doc = markdownToSerlo(":::spoiler Lösungsweg\nText\n:::\n\n:::box warning Äußerste Vorsicht\nText\n:::");
  const md = serloToMarkdown(doc);
  assert.match(md, /:::spoiler Lösungsweg/);
  assert.match(md, /:::box warning Äußerste Vorsicht/);
});

test("```math wird zum equations-Baustein und zurück", () => {
  const md = ["```math", "| Einleitung", "I = \\frac{U}{R} | Ohmsches Gesetz umstellen", "= \\frac{12\\,\\text{V}}{4\\,\\Omega}", "= 3\\,\\text{A}", "```"].join("\n");
  const doc = markdownToSerlo(md);
  const eq = doc.state[0];
  assert.equal(eq.plugin, "equations");
  assert.equal(eq.state.steps.length, 3);
  assert.equal(eq.state.steps[0].left, "I");
  assert.equal(eq.state.steps[0].sign, "equals");
  assert.equal(eq.state.steps[1].left, "");
  assert.equal(eq.state.firstExplanation.state[0].children[0].text, "Einleitung");
  assert.equal(serloToMarkdown(doc), md);
});

test("quiz-input trennt eine Einheit hinter der Zahl ab", () => {
  const i = markdownToSerlo("```quiz-input\nWie groß?\n= 5 GB\n```").state[0].state.interactive.state;
  assert.equal(i.type, "input-number-exact-match-challenge");
  assert.equal(i.unit, "GB");
  assert.deepEqual(i.answers.map((a) => a.value), ["5"]);
  const j = markdownToSerlo("```quiz-input\nFrage\nunit: V\n= 12 V\n= 12,0 V\n```").state[0].state.interactive.state;
  assert.equal(j.unit, "V");
  assert.deepEqual(j.answers.map((a) => a.value), ["12", "12,0"]);
});

test("quiz-input: falsche Antworten mit ≠ überleben die Rundreise", () => {
  const md = "```quiz-input\nWie viele Hosts?\n= 254 :: Richtig\n≠ 256 :: Netz- und Broadcast-Adresse abziehen\n```";
  const doc = markdownToSerlo(md);
  const ans = doc.state[0].state.interactive.state.answers;
  assert.deepEqual(ans.map((a) => [a.value, a.isCorrect]), [["254", true], ["256", false]]);
  assert.equal(serloToMarkdown(doc), md);
});

test("Trennlinie wird ausgelassen, jede Zeile ein Absatz", () => {
  const doc = markdownToSerlo("Zeile eins\nZeile zwei\n\n---\n\nZeile drei");
  const paras = doc.state.flatMap((p) => p.state).filter((n) => n.type === "p").map((n) => n.children.map((c) => c.text || "").join(""));
  assert.deepEqual(paras, ["Zeile eins", "Zeile zwei", "Zeile drei"]);
});

test("Unterstrich in Variablennamen bleibt Text, echte _Betonung_ wirkt weiter", () => {
  const md = "Berechne u_e und U_ref im Diagramm. Das ist _wichtig_ für dich.";
  const paras = markdownToSerlo(md).state.flatMap((p) => p.state).filter((n) => n.type === "p");
  const joined = paras.map((p) => p.children.map((c) => c.text ?? "").join("")).join("\n");
  assert.match(joined, /u_e und U_ref/);
  const em = paras.flatMap((p) => p.children).find((c) => c.em);
  assert.equal(em.text, "wichtig");
});

test("quiz-blanks: jede Zeile bleibt ein eigener Absatz", () => {
  const doc = markdownToSerlo("```quiz-blanks\nZeile eins mit [[Lücke]].\nZeile zwei ohne Lücke.\n```");
  const paras = doc.state[0].state.interactive.state.text.state;
  assert.equal(paras.length, 2);
  assert.equal(paras[1].children.map((c) => c.text ?? "").join(""), "Zeile zwei ohne Lücke.");
});

test("quiz-blanks: $…$ in Lückenantwort und Distraktor wird für den Mathematik-Vergleich abgeschnitten", () => {
  const doc = markdownToSerlo("```quiz-blanks-dnd\nDas Ohmsche Gesetz lautet [[$U = R \cdot I$]].\n+ $P = U \cdot I$\n```");
  const st = doc.state[0].state.interactive.state;
  const blank = st.text.state[0].children.find((c) => c.type === "textBlank");
  assert.deepEqual(blank.correctAnswers, [{ answer: "U = R \cdot I" }]);
  assert.deepEqual(st.extraDraggableAnswers, [{ answer: "P = U \cdot I" }]);
});

test("quiz-input: IP-Adressen, Netzmasken und Bitmuster werden Texteingabe, echte Zahlen Zahleneingabe", () => {
  const block = (zeilen) => ["```quiz-input", "Frage?", ...zeilen, "```"].join("\n");
  const typ = (...zeilen) => markdownToSerlo(block(zeilen)).state[0].state.interactive.state.type;
  const TEXT = "input-string-normalized-match-challenge", ZAHL = "input-number-exact-match-challenge";
  assert.equal(typ("= 172.16.40.1", "≠ 172.16.40.0 :: Netzadresse"), TEXT);
  assert.equal(typ("= 255.255.255.0"), TEXT);
  assert.equal(typ("= 0100"), TEXT);
  assert.equal(typ("= 1.2.3"), TEXT);
  assert.equal(typ("= 8,4", "= 8.4"), ZAHL);
  assert.equal(typ("= 0,5"), ZAHL);
  assert.equal(typ("= -3.5"), ZAHL);
  assert.equal(typ("= 254 Hosts"), ZAHL);
  // Rundreise: die IP-Adresse kommt unverändert zurück
  assert.ok(serloToMarkdown(markdownToSerlo(block(["= 172.16.40.1"]))).includes("= 172.16.40.1"));
});

test(":::abstand wird ein Absatz mit U+200E und kommt beim Zurücklesen lesbar zurück", () => {
  const LRM = String.fromCharCode(0x200e);
  const md = ["**Schritt 1: Titel**", "Text eins.", ":::abstand", "**Schritt 2: Titel**", "Text zwei."].join("\n");
  const doc = markdownToSerlo(md);
  const paras = doc.state[0].state;
  assert.equal(paras.length, 5);
  assert.deepEqual(paras[2], { type: "p", children: [{ text: LRM }] });
  assert.equal(markdownToSerlo.warnungen.length, 0);
  const back = serloToMarkdown(doc);
  assert.ok(back.includes(":::abstand"));
  assert.ok(!back.includes(LRM), "das unsichtbare Zeichen darf im zurückgelesenen Markdown nicht stehen");
  // Rundreise bleibt stabil
  assert.equal(serloToMarkdown(markdownToSerlo(back)), back);
});

test("Abstandszeile mit rohem U+200E wird weiter verstanden, erzeugt aber eine Warnung", () => {
  const LRM = String.fromCharCode(0x200e);
  const doc = markdownToSerlo(["Text eins.", LRM, "Text zwei."].join("\n"));
  assert.deepEqual(doc.state[0].state[1], { type: "p", children: [{ text: LRM }] });
  assert.match(markdownToSerlo.warnungen.join(" "), /:::abstand/);
  assert.ok(serloToMarkdown(doc).includes(":::abstand"));
});

test(":::abstand funktioniert auch in einem Kasten", () => {
  const doc = markdownToSerlo([":::box note Titel", "Zeile eins.", ":::abstand", "Zeile zwei.", ":::"].join("\n"));
  const back = serloToMarkdown(doc);
  assert.match(back, /Zeile eins\.\n\n:::abstand\n\nZeile zwei\./);
});

test("Zeilen, die wie ein Blockanfang aussehen, lassen die Umwandlung nicht hängen", () => {
  // Jede dieser Eingaben hat die Umwandlung bis 0.1.14 in eine Endlosschleife geschickt.
  const faelle = [
    ["Text", ":::schritt Titel", "Inhalt", ":::", "Ende"],
    ["Text", ":::", "Ende"],
    ["Text", "| nur eine Pipe-Zeile", "Ende"],
    ["Text", "![Bild](https://example.org/b.png) und Text dahinter", "Ende"],
  ];
  for (const f of faelle) {
    const back = serloToMarkdown(markdownToSerlo(f.join("\n")));
    assert.ok(back.startsWith("Text") && back.endsWith("Ende"), back);
  }
  markdownToSerlo(faelle[0].join("\n"));
  assert.match(markdownToSerlo.warnungen.join(" "), /Unbekannter Block/);
});

test(":::abstand zählt nur nach einem Absatz – nach Aufzählung, Überschrift, Tabelle, Kasten und am Anfang fällt sie weg", () => {
  const LRM = String.fromCharCode(0x200e);
  const spacer = (md) => JSON.stringify(markdownToSerlo(md.join("\n"))).split(LRM).length - 1;
  // nach einem Absatz: bleibt
  assert.equal(spacer(["Text.", ":::abstand", "**Schritt 2**"]), 1);
  assert.equal(markdownToSerlo.warnungen.length, 0);
  // zwei hintereinander nach einem Absatz: beide bleiben
  assert.equal(spacer(["Text.", ":::abstand", ":::abstand", "Mehr."]), 2);
  // nach einer Aufzählung: fällt weg, mit Warnung
  assert.equal(spacer(["Text:", "- eins", "- zwei", ":::abstand", "**Schritt 2**"]), 0);
  assert.match(markdownToSerlo.warnungen.join(" "), /weggelassen/);
  // nach Überschrift, Tabelle, Kasten, Abbildung und am Anfang
  assert.equal(spacer(["## Titel", ":::abstand", "Text."]), 0);
  assert.equal(spacer(["| A | B |", "|---|---|", "| 1 | 2 |", ":::abstand", "Text."]), 0);
  assert.equal(spacer([":::box note Titel", "Inhalt.", ":::", ":::abstand", "Text."]), 0);
  assert.equal(spacer(["![Bild](https://example.org/b.png)", ":::abstand", "Text."]), 0);
  assert.equal(spacer([":::abstand", "Text."]), 0);
  // vor einer Überschrift nach einem Absatz: bleibt (mehr Luft über der Überschrift)
  assert.equal(spacer(["Text.", ":::abstand", "## Titel"]), 1);
});

test("Kasten ohne Typ wird blank; der ganze Rest ist der Titel", () => {
  const box = (md) => markdownToSerlo(md).state.find((x) => x.plugin === "box").state;
  const b1 = box(":::box Passt das?\nText\n:::");
  assert.equal(b1.type, "blank");
  assert.equal(serloToMarkdown({ plugin: "rows", state: [{ plugin: "box", state: b1 }] }).split("\n")[0], ":::box blank Passt das?");
  assert.equal(markdownToSerlo.warnungen.length, 0);
  const b2 = box(":::box\nText\n:::");
  assert.equal(b2.type, "blank");
  assert.equal(markdownToSerlo.warnungen.length, 0);
});

test("Kastentypen approach und remember bleiben erhalten; Kopfzeile ohne Titel endet nicht auf ein Leerzeichen", () => {
  const md = serloToMarkdown(markdownToSerlo(":::box approach\nErst messen.\n:::\n\n:::box remember\nU = R · I\n:::\n\n:::box Note\nText\n:::"));
  assert.match(md, /^:::box approach\n/m);
  assert.match(md, /^:::box remember\n/m);
  assert.match(md, /^:::box note\n/m);
  assert.equal(markdownToSerlo.warnungen.length, 0);
});

test("Kasten mit Etikett und eigenem Titel erzeugt eine Warnung mit dem zusammengesetzten Wortlaut", () => {
  markdownToSerlo(":::box note Passt das?\nText\n:::");
  assert.equal(markdownToSerlo.warnungen.length, 1);
  assert.match(markdownToSerlo.warnungen[0], /„Beachte Passt das\?“/);
  assert.match(markdownToSerlo.warnungen[0], /:::box blank Passt das\?/);
  assert.match(markdownToSerlo.warnungen[0], /\*\*Passt das\?\*\*/);
  markdownToSerlo(":::box attention – Kurzschlussgefahr\nText\n:::");
  assert.equal(markdownToSerlo.warnungen.length, 1, "auch ein Titel mit Gedankenstrich steht in der Zeile des Etiketts");
  assert.match(markdownToSerlo.warnungen[0], /\*\*Kurzschlussgefahr\*\*/);
  markdownToSerlo(":::box example **Ihr** Auftrag\nText\n:::");
  assert.match(markdownToSerlo.warnungen[0], /„Beispiel Ihr Auftrag“/);
  markdownToSerlo(":::box approach So gehst du vor\nText\n:::");
  assert.match(markdownToSerlo.warnungen[0], /„Vorgehen So gehst du vor“/);
});

test("Keine Kasten-Warnung ohne Titel, bei blank und bei einer Überschrift als fetter erster Zeile im Kasten", () => {
  for (const md of [
    ":::box note\nText\n:::",
    ":::box blank Ihr Auftrag\nText\n:::",
    ":::box blank 🎯 Ihr Auftrag\nText\n:::",
    ":::box attention\n**Kurzschlussgefahr**\n\nText\n:::",
    "> Zitat der Teamleitung",
  ]) {
    markdownToSerlo(md);
    assert.equal(markdownToSerlo.warnungen.length, 0, md);
  }
  const b = markdownToSerlo(":::box attention – Kurzschlussgefahr\nText\n:::").state[0].state;
  assert.equal(b.type, "attention");
  assert.match(JSON.stringify(b.title), /– Kurzschlussgefahr/);
});

test("Kastentyp warning bleibt lesbar, meldet aber, dass scobees ihn nicht kennt", () => {
  const md = serloToMarkdown(markdownToSerlo(":::box warning Achtung\nText\n:::"));
  assert.match(md, /:::box warning Achtung/);
  assert.equal(markdownToSerlo.warnungen.length, 1);
  assert.match(markdownToSerlo.warnungen[0], /attention/);
});
