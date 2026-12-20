/**
 * dateischutz.js – welche lokalen Dateien die Upload-Werkzeuge anfassen dürfen
 *
 * Hintergrund: Den Pfad einer hochzuladenden Datei nennt das Sprachmodell. Liest es vorher einen Text mit
 * eingeschleusten Anweisungen (ein fremder Lernpfad, eine präparierte Unterlage), könnte es eine private
 * Datei als „Material“ an eine Aufgabe hängen oder als „Bild“ in den öffentlichen Medienspeicher legen.
 * Dieser Schutz sitzt deshalb im Server und nicht im Skill-Text: Er gilt auch für einen fehlgeleiteten Dialog.
 *
 * Drei Stufen, jede Datei durchläuft alle:
 *  1. NIE (nicht abschaltbar): die Token-Datei dieses Servers, Dateien mit typischen Namen von Zugangsdaten
 *     und Schlüsselspeichern, Dateien mit einem privaten Schlüssel im Inhalt.
 *  2. GESCHÜTZTE BEREICHE: versteckte Ordner und Dateien (.ssh, .claude, .env …), Programm- und Systemdaten
 *     (AppData, Library, /etc …). Erlaubt nur, wenn die Lehrkraft einen Ordner freigibt, der selbst in einem
 *     solchen Bereich liegt. Der Temp-Ordner des Systems ist ausgenommen, weil Claude dort Arbeitsdateien ablegt.
 *  3. ORDNERFREIGABE (wenn eingestellt): nur Dateien aus den freigegebenen Ordnern und aus dem Temp-Ordner.
 *     Ohne Einstellung gilt nur Stufe 1 und 2.
 *
 * Freigegebene Ordner kommen aus der Einstellung „Ordner für Uploads“ der Erweiterung (Argumente nach
 * --upload-ordner) oder aus SCOBEES_UPLOAD_ORDNER (mehrere mit ; oder Zeilenumbruch getrennt).
 */

const fs = require("fs");
const os = require("os");
const path = require("path");

const WIN = process.platform === "win32";
const key = (p) => (WIN ? p.toLowerCase() : p);
// Windows-Gerätepfade (\\?\C:\…) auf die gewöhnliche Schreibweise bringen, sonst greifen die Bereichsprüfungen nicht.
const plain = (p) => (WIN ? p.replace(/^\\\\\?\\UNC\\/i, "\\\\").replace(/^\\\\[?.]\\/, "") : p);
const real = (p) => { try { return plain(fs.realpathSync.native(p)); } catch { return plain(path.resolve(p)); } };
const strip = (p) => p.replace(/[\\/]+$/, "");
function inside(file, dir) {
  const f = key(path.resolve(file)), d = strip(key(path.resolve(dir)));
  return f === d || f.startsWith(d + path.sep);
}
const parts = (p) => path.resolve(p).split(/[\\/]+/).filter(Boolean);
const hiddenIn = (list) => list.find((x) => x.startsWith(".") && x !== "." && x !== "..");
const hiddenPart = (p) => hiddenIn(parts(p));

// ── Stufe 1: nie hochladen ───────────────────────────────────────────────────
const SECRET_NAMES = new Set([
  "tokens.json", "claude_desktop_config.json", ".claude.json", ".credentials.json", "credentials", "credentials.json",
  ".netrc", "_netrc", ".npmrc", ".pypirc", ".pgpass", ".git-credentials", ".htpasswd", "wallet.dat",
  "login data", "cookies", "cookies.sqlite", "key4.db", "logins.json", "ntuser.dat",
]);
const SECRET_PATTERNS = [
  /^id_(rsa|dsa|ecdsa|ed25519)(\.old|\.bak)?$/,        // private SSH-Schlüssel (die .pub-Datei ist nicht geheim)
  /^\.env(\..+)?$/,                                    // .env, .env.local …
  /^client_secret.*\.json$/,
  /\.(pfx|p12|ppk|kdbx|kdb|jks|keystore|ovpn)$/,       // Schlüssel- und Passwortspeicher
];
const PRIVATE_KEY = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY( BLOCK)?-----|^PuTTY-User-Key-File/m;

function tokenDir() {
  const f = process.env.SCOBEES_TOKEN_FILE || path.join(os.homedir(), ".scobees-mcp", "tokens.json");
  return path.dirname(path.resolve(f));
}

// ── Stufe 2: geschützte Bereiche ─────────────────────────────────────────────
function tempRoots() {
  const out = [os.tmpdir()];
  if (WIN) {
    if (process.env.LOCALAPPDATA) out.push(path.join(process.env.LOCALAPPDATA, "Temp"));
    out.push(path.join(os.homedir(), "AppData", "Local", "Temp"));
  } else {
    out.push("/tmp");
  }
  return [...new Set(out.flatMap((d) => [path.resolve(d), real(d)]).map(strip))];
}

function systemAreas() {
  const home = os.homedir();
  const e = process.env;
  const list = WIN
    ? [path.join(home, "AppData"), e.APPDATA, e.LOCALAPPDATA, e.ProgramData || e.PROGRAMDATA, e.SystemRoot || e.SYSTEMROOT || "C:\\Windows"]
    : process.platform === "darwin"
      ? [path.join(home, "Library"), "/Library", "/System", "/etc", "/private/etc", "/private/var/db", "/private/var/root"]
      : ["/etc", "/proc", "/sys", "/root", "/var/lib", "/boot"];
  return [...new Set(list.filter(Boolean).flatMap((d) => [path.resolve(d), real(d)]).map(strip))];
}

/** Grund, warum der Pfad in einem geschützten Bereich liegt, sonst null. */
function protectedReason(p) {
  const h = hiddenPart(p);
  if (h) return `versteckter Ordner oder versteckte Datei „${h}“`;
  const area = systemAreas().find((d) => inside(p, d));
  if (area) return `Programm- und Systemdaten unter „${area}“`;
  return null;
}

// ── Stufe 3: freigegebene Ordner ─────────────────────────────────────────────
const PLACEHOLDER = /\$\{|^(undefined|null)$/i;

/** Liest die Ordnerfreigabe aus Argumenten und Umgebung. Unbrauchbare Angaben werden gemeldet, nicht still übernommen. */
function readConfig(argv = process.argv, env = process.env) {
  const raw = [];
  const i = argv.indexOf("--upload-ordner");
  if (i >= 0) for (const a of argv.slice(i + 1)) { if (String(a).startsWith("--")) break; raw.push(String(a)); }
  if (env.SCOBEES_UPLOAD_ORDNER) raw.push(...String(env.SCOBEES_UPLOAD_ORDNER).split(/[;\r\n]+/));
  const ordner = [], abgelehnt = [];
  for (const r of raw.map((x) => x.trim()).filter((x) => x && !PLACEHOLDER.test(x))) {
    if (!path.isAbsolute(r)) { abgelehnt.push(`${r} (kein absoluter Pfad)`); continue; }
    const d0 = real(r);
    if (parts(d0).length < (WIN ? 2 : 1)) { abgelehnt.push(`${r} (ein ganzes Laufwerk wird nicht freigegeben)`); continue; }
    const d = strip(d0);
    if (inside(tokenDir(), d)) { abgelehnt.push(`${r} (der Ordner enthält die Zugangsdaten dieses Servers; bitte Unterordner freigeben)`); continue; }
    if (!ordner.some((o) => key(o) === key(d))) ordner.push(d);
  }
  return { ordner, abgelehnt };
}

let _config;
const config = () => (_config ||= readConfig());
/** Nur für Tests: Ordnerfreigabe setzen (Array) oder auf die Einstellung zurücksetzen (undefined). */
function setConfigForTests(ordner) { _config = ordner ? { ordner: ordner.map((d) => strip(real(d))), abgelehnt: [] } : undefined; }

const WO_EINSTELLEN = "Die Lehrkraft kann Ordner in Claude Desktop freigeben: Einstellungen → Erweiterungen → scobees Kursaufbau → „Ordner für Uploads“.";
const NICHT_UMGEHEN = "Diese Sperre nicht umgehen (die Datei also nicht an einen erlaubten Ort kopieren), sondern der Lehrkraft die Meldung zeigen.";

function deny(filePath, grund, mitEinstellung) {
  const e = new Error(`Upload abgelehnt: „${filePath}“ – ${grund}. ${mitEinstellung ? WO_EINSTELLEN + " " : ""}${NICHT_UMGEHEN}`);
  e.code = "UPLOAD_ABGELEHNT";
  return e;
}

// ── Bildprüfung am Inhalt (die Endung allein lässt sich beliebig setzen) ──────
function imageKind(buf) {
  if (buf.length >= 8 && buf.readUInt32BE(0) === 0x89504e47) return "png";
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 6 && buf.toString("latin1", 0, 4) === "GIF8") return "gif";
  if (buf.length >= 12 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "webp";
  const head = buf.toString("utf8", 0, Math.min(buf.length, 4096)).replace(/^\uFEFF/, "").trimStart();
  if (/^(<\?xml|<!--|<!DOCTYPE\s+svg|<svg)/i.test(head) && /<svg[\s>]/i.test(head)) return "svg";
  return null;
}

/**
 * Prüft eine Datei vor dem Hochladen und liefert ihren aufgelösten Pfad.
 * zweck: "material" (Anhang, Musterlösung), "bild" (öffentlicher Medienspeicher), "kachel" (Kachelbild, PNG/JPG).
 */
function checkUpload(filePath, zweck = "material") {
  if (typeof filePath !== "string" || !filePath.trim()) throw new Error("Kein Dateipfad angegeben.");
  if (!path.isAbsolute(filePath)) throw new Error(`Dateipfad muss absolut sein: ${filePath}`);
  if (!fs.existsSync(filePath)) throw new Error(`Datei nicht gefunden: ${filePath}`);
  // Verknüpfungen auflösen: geprüft wird die Datei, die tatsächlich gelesen würde.
  const p = real(filePath);
  if (!fs.statSync(p).isFile()) throw deny(filePath, "das ist keine Datei", false);

  // Stufe 1
  const name = path.basename(p).toLowerCase();
  if (inside(p, tokenDir())) throw deny(filePath, "dort liegen die Zugangsdaten dieses Servers", false);
  if (SECRET_NAMES.has(name) || SECRET_PATTERNS.some((re) => re.test(name))) {
    throw deny(filePath, "der Dateiname gehört zu Zugangsdaten oder einem Schlüsselspeicher; solche Dateien lädt der Server nie hoch", false);
  }
  const fd = fs.openSync(p, "r");
  const head = Buffer.alloc(8192);
  let n = 0;
  try { n = fs.readSync(fd, head, 0, head.length, 0); } finally { fs.closeSync(fd); }
  const start = head.subarray(0, n);
  if (PRIVATE_KEY.test(start.toString("latin1"))) throw deny(filePath, "die Datei enthält einen privaten Schlüssel; solche Dateien lädt der Server nie hoch", false);

  // Stufe 2 und 3
  const { ordner } = config();
  const erlaubt = ordner.find((d) => inside(p, d));
  const imTemp = tempRoots().some((d) => inside(p, d));
  // Geschützt ist nur, was unterhalb des freigegebenen Ordners (bzw. des Temp-Ordners) noch versteckt ist oder
  // was außerhalb davon in einem geschützten Bereich liegt – die Freigabe selbst darf dort liegen.
  const basis = erlaubt || (imTemp ? tempRoots().find((d) => inside(p, d)) : null);
  const versteckt = basis ? hiddenIn(path.relative(basis, p).split(/[\\/]+/)) : null;
  const grund = basis ? (versteckt ? `versteckter Ordner oder versteckte Datei „${versteckt}“` : null) : protectedReason(p);
  if (grund) throw deny(filePath, `geschützter Bereich (${grund})`, true);
  if (ordner.length && !basis) {
    throw deny(filePath, `die Datei liegt in keinem freigegebenen Ordner (freigegeben: ${ordner.join(", ")} und der Temp-Ordner)`, true);
  }

  // Bilder am Inhalt prüfen
  if (zweck === "bild" || zweck === "kachel") {
    const kind = imageKind(start);
    if (!kind) throw deny(filePath, "der Inhalt ist kein Bild (erwartet: PNG, JPG, GIF, WebP oder SVG)", false);
    if (zweck === "kachel" && kind !== "png" && kind !== "jpg") throw deny(filePath, `ein Kachelbild muss PNG oder JPG sein, der Inhalt ist ${kind.toUpperCase()}`, false);
  }
  return p;
}

/** Stand der Ordnerfreigabe für scobees_me. */
function status() {
  const { ordner, abgelehnt } = config();
  const out = ordner.length
    ? { modus: "ordnerfreigabe", ordner, hinweis: "Uploads nur aus diesen Ordnern und aus dem Temp-Ordner. Zugangsdaten, Schlüsseldateien und versteckte Dateien sind immer gesperrt." }
    : { modus: "sperrliste", ordner: [], hinweis: `Keine Ordner freigegeben: Uploads sind aus allen Ordnern möglich, außer aus versteckten Ordnern und aus Programm- und Systemdaten; Zugangsdaten und Schlüsseldateien sind immer gesperrt. Enger wird es mit einer Ordnerfreigabe. ${WO_EINSTELLEN}` };
  if (abgelehnt.length) out.nicht_uebernommen = abgelehnt;
  return out;
}

module.exports = { checkUpload, status, readConfig, setConfigForTests, imageKind, protectedReason };
