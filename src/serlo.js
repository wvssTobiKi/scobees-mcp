/**
 * serlo.js – Markdown ⇄ Serlo-Editor-Dokument
 *
 * scobees speichert „Interaktive Arbeitsblätter“ im Format des Serlo Editors
 * (https://github.com/serlo/frontend). Das Dokument ist ein Baum aus Bausteinen
 * {plugin, state, id}. Dieses Modul übersetzt ein praxisnahes Markdown in dieses Format
 * und kann umgekehrt ein Serlo-Dokument als lesbares Markdown ausgeben (für bestehende Kurse).
 *
 * Unterstütztes Markdown (siehe README „Markdown für Arbeitsblätter“):
 *   # Überschriften, Absätze, **fett**, *kursiv*, `code`, [Link](url), $Formel$
 *   - / * Aufzählung, 1. nummerierte Liste
 *   | Tabellen | (erste Zeile = Kopf)
 *   > Zitat/Hinweis-Box
 *   ```sprache  Codeblock  ```
 *   ![Bild](url)        Bild (Bildunterschrift = Alt-Text)
 *   Zeile nur mit URL:  geogebra.org → GeoGebra-Applet, youtube/vimeo/.mp4 → Video
 *   :::spoiler Titel … :::        aufklappbarer Bereich
 *   :::box typ Titel … :::        Box (typ: blank|example|quote|approach|attention|remember|note|definition|theorem|proof;
 *                                 ohne Typ: blank). Typen mit Etikett + Titel erzeugen eine Warnung, siehe BOX_LABEL
 *   :::abstand                    eine Zeile Abstand (Leerzeilen im Markdown erzeugen keinen)
 *   ```quiz-sc / ```quiz-mc       Single/Multiple Choice:  Frage, dann „- [x] richtig :: Feedback“ / „- [ ] falsch“
 *   ```quiz-input                 Zahleneingabe: Frage, dann „= 42“ (mehrere erlaubt), optional „unit: V“ – oder „= 42 V“ (Einheit wird abgetrennt);
 *                                 „≠ 41 :: Rückmeldung“ = typischer Fehler mit Hinweis (zählt als falsch)
 *   ```quiz-blanks / -dnd         Lückentext: Lücken als [[Antwort|Variante]], Distraktoren „+ falsch“
 *   ```quiz-text                  Freitextaufgabe
 *   ```math                       Gleichungskette (LaTeX): je Zeile „U = R \cdot I | nach I umstellen“.
 *                                 Text nach „|“ erklärt den ÜBERGANG zur nächsten Zeile (Pfeil). Eine Zeile „| Text“ ganz oben = Einleitung
 */

const crypto = require("crypto");
const uid = () => crypto.randomUUID();

// Inhalt eines Abstandsabsatzes (Schreibweise „:::abstand“): das unsichtbare Zeichen LEFT-TO-RIGHT MARK (U+200E).
const SPACER = String.fromCharCode(0x200e);

// ── Bausteine ────────────────────────────────────────────────────────────────
const P = (plugin, state) => ({ plugin, state, id: uid() });
const text = (slate) => P("text", slate.length ? slate : [{ type: "p", children: [{ text: "" }] }]);
const textP = (str) => text([{ type: "p", children: inline(str) }]);
const rows = (items) => P("rows", items.length ? items : [textP("")]);

// Warnungen für Stellen, an denen die Umwandlung zwar gelingt, aber nicht ganz das tut, was der Quelltext
// nahelegt (z. B. "$…$" in einer Lückenantwort). Pro Aufruf von markdownToSerlo zurückgesetzt und am Ende
// unter markdownToSerlo.warnungen verfügbar – praktisch als Rückkanal, ohne den Rückgabewert (das Dokument
// selbst) für alle bisherigen Aufrufer zu ändern.
let _warn = [];

// Kastentypen des Serlo-Editors und das Etikett, das Lernende über dem Kasten sehen (Code der Schülerseite,
// scobees 96.1). Das Etikett steht ohne Trennzeichen direkt vor dem Titel: „note“ mit Titel „Passt das?“ ergibt die
// Überschrift „Beachte Passt das?“. „warning“ ist kein Typ des Editors (kein Etikett, kein Symbol), bleibt aber
// lesbar, weil bestehende Arbeitsblätter ihn tragen.
const BOX_LABEL = {
  blank: "", example: "Beispiel", quote: "Zitat", approach: "Vorgehen", attention: "Vorsicht", remember: "Merke",
  note: "Beachte", definition: "Definition", theorem: "Satz", proof: "Beweis",
};
const BOX_TYPES = [...Object.keys(BOX_LABEL), "warning"];
// Ein Titel, der mit einem Gedankenstrich beginnt, setzt das Etikett fort („Vorsicht – Kurzschlussgefahr“).
const titleContinuesLabel = (title) => /^[–—-]\s/.test(title);
const warn = (msg) => { if (!_warn.includes(msg)) _warn.push(msg); };
// Medienspeicher des Serlo-Editors (dorthin lädt scobees_upload_bild) und scobees selbst.
const BILD_HOSTS = ["serlo.org", "scobees.com"];

// ── Inline-Markdown → Slate-Knoten ───────────────────────────────────────────
function inline(src) {
  const out = [];
  let i = 0;
  let buf = "";
  const flush = () => { if (buf) { out.push({ text: buf }); buf = ""; } };
  const re = {
    link: /^\[([^\]]+)\]\(([^)\s]+)\)/,
    strong: /^\*\*(.+?)\*\*/,
    em: /^(?:\*(?!\s)(.+?)\*|_(.+?)_)/,
    code: /^`([^`]+)`/,
    math: /^\$([^$]+)\$/,
  };
  // CommonMark verbietet _Betonung_ innerhalb eines Worts (Sternchen dagegen ausdrücklich erlaubt): ohne
  // diese Prüfung liest "u_e und U_ref" (Variablennamen, kein LaTeX) die Unterstriche als Betonungspaar und
  // macht "e und U" kursiv. Betroffen ist nur die jeweils äußere Seite des Unterstrich-Paars.
  const isWordChar = (c) => !!c && /[\p{L}\p{N}_]/u.test(c);
  while (i < src.length) {
    const rest = src.slice(i);
    let m;
    if ((m = rest.match(re.link))) {
      flush();
      out.push({ type: "a", href: m[2], children: inline(m[1]) });
      i += m[0].length;
    } else if ((m = rest.match(re.strong))) {
      flush();
      for (const n of inline(m[1])) out.push("text" in n ? { ...n, strong: true } : n);
      i += m[0].length;
    } else if ((m = rest.match(re.em)) && !(m[2] !== undefined && (isWordChar(src[i - 1]) || isWordChar(src[i + m[0].length])))) {
      if (m[2] !== undefined) warn("Unterstrich-Betonung (_…_) im Quelltext wird beim Zurücklesen immer als Sternchen (*…*) angezeigt – gleiche Bedeutung, andere Schreibweise, kein Datenverlust.");
      flush();
      for (const n of inline(m[1] ?? m[2])) out.push("text" in n ? { ...n, em: true } : n);
      i += m[0].length;
    } else if ((m = rest.match(re.code))) {
      flush();
      out.push({ text: m[1], code: true });
      i += m[0].length;
    } else if ((m = rest.match(re.math))) {
      flush();
      out.push({ text: "" }, { type: "math", src: m[1].trim(), inline: true, children: [{ text: "" }] }, { text: "" });
      i += m[0].length;
    } else {
      buf += src[i++];
    }
  }
  flush();
  return out.length ? out : [{ text: "" }];
}

// ── Block-Parser ─────────────────────────────────────────────────────────────
const isTableLine = (l) => /^\s*\|.*\|\s*$/.test(l);
const isSepLine = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const isList = (l) => /^\s*([-*+]|\d+[.)])\s+/.test(l);
const isVideo = (u) => /youtube\.com|youtu\.be|vimeo\.com|\.mp4(\?|$)|\.webm(\?|$)/i.test(u);

function markdownToSerlo(md) {
  _warn = [];
  const lines = String(md || "").replace(/\r\n?/g, "\n").split("\n");
  // Wurzel ohne id – so liefert der Editor selbst das Dokument; mit id lädt der Editor es nicht (Store-Schlüssel „root“)
  const { plugin, state } = rows(parseBlocks(lines));
  markdownToSerlo.warnungen = _warn;
  return { plugin, state };
}

function parseBlocks(lines) {
  const items = [];
  let slate = []; // gesammelte Text-Knoten des aktuellen text-Bausteins
  const flushText = () => { if (slate.length) { items.push(text(slate)); slate = []; } };
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();

    if (!t) { i++; continue; }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { i++; continue; } // Trennlinie: kein Serlo-Baustein, wird ausgelassen

    // Code-/Quiz-Fence
    let m = t.match(/^```\s*([\w-]*)\s*$/);
    if (m) {
      const lang = m[1].toLowerCase();
      const body = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) body.push(lines[i++]);
      i++; // schließende Fence
      flushText();
      items.push(fenceToPlugin(lang, body));
      continue;
    }

    // Abstand: lesbare Schreibweise für einen leeren Absatz. Leerzeilen verwirft die Umwandlung, ein Absatz ohne
    // Inhalt hat in scobees keine Höhe; erprobt ist ein Absatz mit dem unsichtbaren Zeichen U+200E (LEFT-TO-RIGHT MARK).
    if (/^:::\s*abstand\s*$/i.test(t) || t === SPACER) {
      if (t === SPACER) warn("Abstandszeile mit dem unsichtbaren Zeichen U+200E: funktioniert, geht beim Kopieren aber leicht verloren. Lesbar und gleichwertig ist eine Zeile „:::abstand“; beim Zurücklesen erscheint sie in dieser Form.");
      // Gemessen in der Ansicht für Lernende (scobees 94.6, Schrift 18 px): Absätze folgen ohne Abstand aufeinander,
      // eine Abstandszeile setzt 24 px. Nach einer Aufzählung stehen von selbst 30 px, nach Tabelle, Kasten und
      // anderen Bausteinen noch mehr, unter einer Überschrift 24 bis 36 px. Dort käme die Abstandszeile obendrauf
      // (nach einer Aufzählung 54 statt 24 px). Damit der Abstand überall gleich wirkt, zählt sie nur nach einem Absatz.
      const davor = slate[slate.length - 1];
      if (davor && davor.type === "p") slate.push({ type: "p", children: [{ text: SPACER }] });
      else warn("„:::abstand“ wurde an einer Stelle weggelassen, an der schon Abstand steht (am Anfang, nach einer Aufzählung, Tabelle, Abbildung, einem Kasten, Quiz oder einer Überschrift). Die Abstandszeile wirkt nur nach einem Absatz; so bleibt der Abstand vor jedem Schritt gleich.");
      i++;
      continue;
    }

    // Container :::spoiler / :::box
    m = t.match(/^:::\s*(spoiler|box)\s*(\S+)?\s*(.*)$/i); // \S statt \w: Umlaute im Titel
    if (m) {
      const kind = m[1].toLowerCase();
      const body = [];
      let depth = 1;
      i++;
      while (i < lines.length) {
        const l = lines[i].trim();
        if (/^:::\s*(spoiler|box)/i.test(l)) depth++;
        else if (l === ":::") { depth--; if (depth === 0) break; }
        body.push(lines[i]);
        i++;
      }
      i++;
      flushText();
      const inner = rows(parseBlocks(body));
      const rest = [m[2], m[3]].filter(Boolean).join(" ");
      if (kind === "spoiler") {
        items.push(P("spoiler", { richTitle: textP(rest || "Mehr anzeigen"), content: inner }));
      } else {
        // Ohne (gültigen) Typ entsteht ein Kasten ohne Etikett; bis 0.1.20 war das „note“, wodurch aus
        // „:::box Passt das?“ die Überschrift „Beachte Passt das?“ wurde.
        const first = (m[2] || "").toLowerCase();
        const known = BOX_TYPES.includes(first);
        const type = known ? first : "blank";
        const title = ((known ? m[3] : rest) || "").trim();
        const label = BOX_LABEL[type];
        if (type === "warning") warn("Kastentyp „warning“ kennt scobees nicht: Der Kasten erscheint ohne Etikett und ohne Symbol wie „blank“. Für Warnungen „attention“ nehmen (Etikett „Vorsicht“).");
        if (label && title && !titleContinuesLabel(title)) {
          const plain = title.replace(/[*_`$]/g, "");
          warn(`Kasten erscheint mit der Überschrift „${label} ${plain}“: scobees setzt das Etikett des Typs „${type}“ ohne Trennzeichen vor den Titel. ` +
            `Liest sich das nicht wie eine Überschrift, den Typ „blank“ nehmen (:::box blank ${plain}) oder den Titel mit einem Gedankenstrich beginnen (:::box ${type} – …).`);
        }
        items.push(P("box", { type, title: textP(title), anchorId: "", content: inner }));
      }
      continue;
    }

    // Überschrift
    m = t.match(/^(#{1,6})\s+(.*)$/);
    if (m) {
      slate.push({ type: "h", level: Math.min(m[1].length, 3), children: inline(m[2]) });
      i++;
      continue;
    }

    // Bild
    m = t.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (m) {
      flushText();
      // Ein Bild von fremder Adresse wird beim Öffnen auf jedem Gerät der Lernenden abgerufen: Der Betreiber sieht jeden
      // Abruf, und über die Adresse lassen sich Angaben nach außen tragen. Eigene Bilder liegen im Medienspeicher des Editors.
      const host = (m[2].match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]+)/i) || [])[1];
      if (!host && !/^(data:image\/|\/)/i.test(m[2])) warn(`Bildadresse „${m[2].slice(0, 80)}“ ist keine vollständige Web-Adresse; das Bild wird nicht angezeigt. Bilder mit scobees_upload_bild hochladen.`);
      else if (host && !BILD_HOSTS.some((h) => host.toLowerCase() === h || host.toLowerCase().endsWith("." + h))) {
        warn(`Bild wird von der fremden Adresse „${host}“ geladen: Jedes Gerät der Lernenden ruft sie beim Öffnen des Arbeitsblatts ab${/[?&][^=]+=/.test(m[2]) ? ", samt den Angaben hinter dem Fragezeichen" : ""}. ` +
          "Eigene Bilder mit scobees_upload_bild hochladen; eine fremde Adresse nur verwenden, wenn die Lehrkraft sie genannt hat.");
      }
      items.push(P("image", { src: m[2], caption: textP(m[1] || "") }));
      i++;
      continue;
    }

    // Reine URL-Zeile → GeoGebra / Video / Link
    if (/^https?:\/\/\S+$/.test(t)) {
      if (/geogebra\.org/i.test(t)) { flushText(); items.push(P("geogebra", t)); }
      else if (isVideo(t)) { flushText(); items.push(P("video", { src: t, alt: "" })); }
      else slate.push({ type: "p", children: [{ type: "a", href: t, children: [{ text: t }] }] });
      i++;
      continue;
    }

    // Tabelle
    if (isTableLine(t) && i + 1 < lines.length && isSepLine(lines[i + 1])) {
      const tbl = [];
      while (i < lines.length && isTableLine(lines[i].trim())) { tbl.push(lines[i].trim()); i++; }
      flushText();
      const cells = (l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const rowsOut = tbl.filter((l, idx) => idx !== 1 || !isSepLine(l)).map((l) => ({ columns: cells(l).map((c) => ({ content: textP(c) })) }));
      items.push(P("serloTable", { rows: rowsOut, tableType: "OnlyColumnHeader" }));
      continue;
    }

    // Zitat → Box
    if (t.startsWith(">")) {
      const body = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { body.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      flushText();
      items.push(P("box", { type: "quote", title: textP(""), anchorId: "", content: rows(parseBlocks(body)) }));
      continue;
    }

    // Liste
    if (isList(t)) {
      const ordered = /^\d/.test(t);
      const li = [];
      while (i < lines.length && isList(lines[i].trim())) {
        li.push(lines[i].trim().replace(/^([-*+]|\d+[.)])\s+/, ""));
        i++;
      }
      slate.push({
        type: ordered ? "ordered-list" : "unordered-list",
        children: li.map((s) => ({ type: "list-item", children: [{ type: "list-item-child", children: inline(s) }] })),
      });
      continue;
    }

    // Absatz (bis Leerzeile oder Blockstart)
    const para = [];
    while (i < lines.length) {
      const l = lines[i].trim();
      if (!l || l === SPACER || /^(```|:::|#{1,6}\s|!\[|>|\|)/.test(l) || isList(l)) break;
      para.push(l);
      i++;
    }
    // Die Zeile sieht wie ein Blockanfang aus, ist aber keiner (unbekanntes „:::…“, einzelnes „:::“, „|“ ohne
    // Tabelle, Bild mit Text dahinter). Ohne diesen Schritt bliebe die Schleife auf der Zeile stehen: als Text
    // übernehmen und weitergehen.
    if (!para.length) {
      if (/^:::/.test(t)) warn(`Unbekannter Block „${t.slice(0, 40)}“ wurde als Text übernommen. Bekannt sind :::box, :::spoiler und :::abstand; ein Block endet mit einer Zeile „:::“.`);
      para.push(t);
      i++;
    }
    for (const l of para) slate.push({ type: "p", children: inline(l) }); // jede Zeile ein Absatz
  }
  flushText();
  return items;
}

// ── Fences: Code & Quiz ──────────────────────────────────────────────────────
function fenceToPlugin(lang, body) {
  const code = body.join("\n");
  if (lang === "quiz-sc" || lang === "quiz-mc") return choiceExercise(body, lang === "quiz-sc");
  if (lang === "quiz-input") return inputExercise(body);
  if (lang === "quiz-blanks" || lang === "quiz-blanks-dnd") return blanksExercise(body, lang.endsWith("dnd"));
  if (lang === "quiz-text") return P("exercise", { content: rows(parseBlocks(body)), interactive: P("textAreaExercise", {}) });
  if (lang === "math") return equations(body);
  return P("highlight", { code, language: lang || "text", showLineNumbers: true });
}

// ```math → Serlo-Baustein „equations“ (mehrzeilige, ausgerichtete Gleichungskette)
const SIGNS = [["<=", "less-than-or-equal"], [">=", "greater-than-or-equal"], ["≤", "less-than-or-equal"], ["≥", "greater-than-or-equal"],
  ["≠", "not-equal-to"], ["≈", "almost-equal-to"], ["=", "equals"], ["<", "less-than"], [">", "greater-than"]];
function equations(body) {
  const steps = [];
  let first = [];
  for (const raw of body) {
    if (!raw.trim()) continue;
    if (!steps.length && raw.trim().startsWith("|")) { first = [{ type: "p", children: inline(raw.trim().slice(1).trim()) }]; continue; }
    const [expr, ...expl] = raw.split("|");
    let left = "", sign = "equals", right = expr.trim();
    for (const [sym, name] of SIGNS) {
      const idx = expr.indexOf(sym);
      if (idx >= 0) { left = expr.slice(0, idx).trim(); sign = name; right = expr.slice(idx + sym.length).trim(); break; }
    }
    steps.push({ left, sign, right, transform: "", explanation: text(expl.length ? [{ type: "p", children: inline(expl.join("|").trim()) }] : []) });
  }
  return P("equations", { steps, firstExplanation: text(first), transformationTarget: "equation" });
}

function splitQuestion(body, answerRe) {
  const q = [], a = [];
  for (const l of body) (answerRe.test(l.trim()) ? a : q).push(l);
  return { question: rows(parseBlocks(q)), answers: a.map((l) => l.trim()) };
}

function choiceExercise(body, single) {
  const { question, answers } = splitQuestion(body, /^- \[[ xX]\]/);
  const parsed = answers.map((l) => {
    const m = l.match(/^- \[([ xX])\]\s*(.*?)(?:\s*::\s*(.*))?$/);
    return { isCorrect: m[1].toLowerCase() === "x", content: textP(m[2]), feedback: textP(m[3] || "") };
  });
  if (!parsed.length) throw new Error("quiz-sc/quiz-mc: keine Antworten im Format „- [x] Antwort“ gefunden.");
  return P("exercise", { content: question, interactive: P("scMcExercise", { isSingleChoice: single, answers: parsed }) });
}

function inputExercise(body) {
  let unit = "";
  const rest = body.filter((l) => { const m = l.trim().match(/^unit:\s*(.*)$/i); if (m) { unit = m[1]; return false; } return true; });
  const { question, answers } = splitQuestion(rest, /^(=|≠|!=)\s*/);
  const parsed = answers.map((l) => {
    const m = l.match(/^(=|≠|!=)\s*(.*?)(?:\s*::\s*(.*))?$/);
    const isCorrect = m[1] === "=";
    let value = m[2].trim();
    // „= 5 GB“ → Wert 5, Einheit GB (die Einheit steht dann neben dem Eingabefeld, Lernende tippen sie nicht)
    const u = value.match(/^(-?[\d.,]+)\s+([^\d\s].*)$/);
    if (u) { value = u[1]; if (!unit) unit = u[2].trim(); }
    return { value, isCorrect, feedback: textP(m[3] || "") };
  });
  if (!parsed.some((a) => a.isCorrect)) throw new Error("quiz-input: keine richtige Lösung im Format „= 42“ gefunden (falsche Antworten mit Rückmeldung: „≠ 41 :: Hinweis“).");
  // Zahleneingabe nur für echte Zahlen (höchstens ein Dezimaltrenner, keine führende Null). IP-Adressen und
  // Netzmasken (172.16.40.1), Versionsnummern (1.2.3) und Bitmuster (0100) sind keine Zahlen und werden als
  // Texteingabe angelegt. Live geprüft (Vorschau, scobees 94.6): Beide Arten vergleichen zeichengenau, auch
  // die Zahleneingabe (8.40 ≠ 8,4; 100 ≠ 0100) – die Texteingabe ist für Nicht-Zahlen nur die passende Art.
  const isNumber = (v) => /^-?\d+([.,]\d+)?$/.test(v) && !/^-?0\d/.test(v);
  const numeric = parsed.every((a) => isNumber(a.value));
  return P("exercise", {
    content: question,
    interactive: P("inputExercise", { type: numeric ? "input-number-exact-match-challenge" : "input-string-normalized-match-challenge", unit, answers: parsed }),
  });
}

// correctAnswers[].answer und extraDraggableAnswers[].answer sind beim Serlo-Baustein blanksExercise reine
// Zeichenketten (kein Rich-Text, keine Formel-Darstellung) – acceptMathEquivalents vergleicht sie als
// LaTeX-Ausdruck, nicht als gerendertes $…$. Ein mitgeschriebenes $…$ bleibt deshalb sichtbarer Klartext UND
// verhindert den Mathematik-Vergleich (die Dollarzeichen sind kein gültiger Ausdruck); hier abgeschnitten.
const stripMathDelims = (s) => {
  const t = s.trim();
  if (/^\$(.+)\$$/.test(t)) warn("„$…$“ in einer Lückenantwort/einem Distraktor wird nie als Formel dargestellt (Serlo zeigt Lückenantworten nur als Klartext) – die Dollarzeichen werden entfernt, damit der Mathematik-Vergleich funktioniert, sichtbar bleibt reiner Text.");
  return t.replace(/^\$(.+)\$$/, "$1");
};

function blanksExercise(body, dnd) {
  const extra = [];
  const textLines = body.filter((l) => { const m = l.trim().match(/^\+\s+(.*)$/); if (m) { extra.push({ answer: stripMathDelims(m[1]) }); return false; } return true; });
  if (!textLines.some((l) => /\[\[/.test(l))) throw new Error("quiz-blanks: keine Lücke im Format [[Antwort]] gefunden.");
  // [[Antwort|Variante]] → textBlank-Knoten; jede Zeile ein eigener Absatz (wie im übrigen Markdown), sonst
  // werden mehrere Sätze eines Blocks zu einem einzigen Absatz zusammengezogen und Zeilenumbrüche gehen verloren.
  const slateParas = textLines.filter((l) => l.trim() !== "").map((line) => {
    const children = [];
    let last = 0;
    const re = /\[\[([^\]]+)\]\]/g;
    let m;
    while ((m = re.exec(line))) {
      children.push(...inline(line.slice(last, m.index)));
      children.push({
        type: "textBlank", blankId: uid(), children: [{ text: "" }],
        correctAnswers: m[1].split("|").map((a) => ({ answer: stripMathDelims(a) })), acceptMathEquivalents: true,
      });
      last = m.index + m[0].length;
    }
    children.push(...inline(line.slice(last)));
    return { type: "p", children };
  });
  const state = { text: text(slateParas), mode: dnd ? "drag-and-drop" : "typing" };
  if (dnd && extra.length) state.extraDraggableAnswers = extra;
  return P("exercise", { content: rows([]), interactive: P("blanksExercise", state) });
}

// ── Serlo → Markdown (zum Lesen bestehender Aufgaben) ────────────────────────
function slateToMd(nodes) {
  const inl = (ch) => (ch || []).map((n) => {
    if (n.type === "a") return `[${inl(n.children)}](${n.href})`;
    if (n.type === "math") return `$${n.src}$`;
    if (n.type === "textBlank") return `[[${(n.correctAnswers || []).map((a) => a.answer).join("|")}]]`;
    let s = n.text ?? inl(n.children);
    if (n.code) s = `\`${s}\``;
    if (n.strong) s = `**${s}**`;
    if (n.em) s = `*${s}*`;
    return s;
  }).join("");
  return (nodes || []).map((b) => {
    if (b.type === "h") return `${"#".repeat(b.level || 2)} ${inl(b.children)}`;
    if (b.type === "ordered-list" || b.type === "unordered-list")
      return (b.children || []).map((li, k) => `${b.type === "ordered-list" ? `${k + 1}.` : "-"} ${inl(li.children?.[0]?.children || li.children)}`).join("\n");
    const s = inl(b.children);
    return s === SPACER ? ":::abstand" : s; // Abstandsabsatz in lesbarer Form zurückgeben
  }).filter((s) => s !== "").join("\n\n");
}

function serloToMarkdown(doc) {
  if (!doc) return "";
  if (typeof doc === "string") { try { doc = JSON.parse(doc); } catch { return doc; } }
  const walk = (node) => {
    if (!node || typeof node !== "object") return "";
    const s = node.state;
    switch (node.plugin) {
      case "rows": return (s || []).map(walk).filter(Boolean).join("\n\n");
      case "text": return slateToMd(s);
      case "image": return `![${walk(s.caption)}](${s.src})`;
      case "multimedia": return [walk(s.explanation), walk(s.multimedia)].filter(Boolean).join("\n\n");
      case "box": return `${`:::box ${s.type} ${walk(s.title)}`.trimEnd()}\n${walk(s.content)}\n:::`;
      case "spoiler": return `:::spoiler ${walk(s.richTitle)}\n${walk(s.content)}\n:::`;
      case "highlight": return "```" + (s.language || "") + "\n" + s.code + "\n```";
      case "geogebra": return String(s);
      case "video": return s.src || "";
      case "interactiveVideo": return walk(s.video);
      case "serloTable": {
        const r = (s.rows || []).map((row) => "| " + row.columns.map((c) => walk(c.content).replace(/\n/g, " ")).join(" | ") + " |");
        if (r.length) r.splice(1, 0, "|" + " --- |".repeat(s.rows[0].columns.length));
        return r.join("\n");
      }
      case "equations": {
        const sym = Object.fromEntries(SIGNS.map(([a, b]) => [b, a]));
        const first = walk(s.firstExplanation).trim();
        return "```math\n" + (first ? "| " + first + "\n" : "") + (s.steps || []).map((st) => {
          const e = walk(st.explanation).trim();
          return `${st.left ? st.left + " " : ""}${sym[st.sign] || "="} ${st.right}${e ? " | " + e : ""}`;
        }).join("\n") + "\n```";
      }
      case "exercise": {
        const q = walk(s.content);
        const it = s.interactive || {};
        const is = it.state || {};
        if (it.plugin === "scMcExercise")
          return "```" + (is.isSingleChoice ? "quiz-sc" : "quiz-mc") + "\n" + q + "\n" +
            (is.answers || []).map((a) => `- [${a.isCorrect ? "x" : " "}] ${walk(a.content)}${walk(a.feedback) ? " :: " + walk(a.feedback) : ""}`).join("\n") + "\n```";
        if (it.plugin === "inputExercise")
          return "```quiz-input\n" + q + (is.unit ? `\nunit: ${is.unit}` : "") + "\n" + (is.answers || []).map((a) => `${a.isCorrect === false ? "≠" : "="} ${a.value}${walk(a.feedback) ? " :: " + walk(a.feedback) : ""}`).join("\n") + "\n```";
        if (it.plugin === "blanksExercise")
          return "```quiz-blanks" + (is.mode === "drag-and-drop" ? "-dnd" : "") + "\n" + [q, walk(is.text)].filter(Boolean).join("\n") +
            (is.extraDraggableAnswers || []).map((e) => `\n+ ${e.answer}`).join("") + "\n```";
        if (it.plugin === "textAreaExercise") return "```quiz-text\n" + q + "\n```";
        return `${q}\n(interaktiver Baustein: ${it.plugin})`;
      }
      default: return `(Baustein ${node.plugin})`;
    }
  };
  return walk(doc);
}

/** Alle Plugin-Namen eines Dokuments (für Übersichten). */
function listPlugins(doc) {
  const set = new Set();
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === "object") { if (x.plugin) set.add(x.plugin); Object.values(x).forEach(walk); } };
  walk(doc);
  return [...set];
}

module.exports = { markdownToSerlo, serloToMarkdown, listPlugins, inline };
