/**
 * Librairie partagée des runners d'audit en situation réelle (300 scénarios).
 * Spawn Chrome headless via remote-debugging-pipe + helpers de parcours.
 * Chaque runner démarre avec un profil neuf (localStorage vierge) puis
 * exécute le wizard via l'UI — exactement comme un vrai utilisateur.
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Les rejets tardifs (événements CDP après kill de Chrome) ne doivent pas masquer le bilan
process.on("unhandledRejection", () => {});

export function makeReport(title) {
  const results = {};
  const order = [];
  const step = (id, name, ok, detail = "") => {
    results[id] = { id, name, ok, detail: String(detail).slice(0, 160) };
    order.push(id);
    console.log(`${ok ? "✅" : "❌"} [${id}] ${name}${ok ? "" : " — " + String(detail).slice(0, 120)}`);
    return ok;
  };
  const bilan = () => {
    const total = order.length;
    const ok = order.filter(id => results[id].ok).length;
    const fails = order.filter(id => !results[id].ok);
    console.log(`\n════════ ${title} : ${ok}/${total} PASS ════════`);
    if (fails.length) console.log("ÉCHECS : " + fails.join(", "));
    return { ok, total, fails };
  };
  return { results, step, bilan };
}

export async function makeBrowser({ url = process.env.E2E_URL || "http://localhost:3000/" } = {}) {
  const profileDir = join(tmpdir(), "hospi-audit300-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6));
  mkdirSync(profileDir, { recursive: true });
  const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", [
    "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-pipe",
    "--user-data-dir=" + profileDir, "--window-size=1440,900", "about:blank",
  ], { stdio: ["pipe", "pipe", "pipe", "pipe", "pipe"] });
  const cmd = chrome.stdio[3], evt = chrome.stdio[4];
  let id = 0;
  const pending = new Map();
  const dialogs = [];
  let buf = "";
  evt.on("data", c => {
    buf += c.toString("utf8");
    let i;
    while ((i = buf.indexOf("\0")) >= 0) {
      const raw = buf.slice(0, i); buf = buf.slice(i + 1);
      if (!raw.trim()) continue;
      let m; try { m = JSON.parse(raw); } catch { continue; }
      if (m.id && pending.has(m.id)) {
        const { res, rej } = pending.get(m.id); pending.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
      } else if (m.method === "Page.javascriptDialogOpening") {
        dialogs.push(m.params.type);
        // Répondre OK à tout dialog natif pour ne jamais bloquer (les runners cliquent via clickAlert quand nécessaire)
        cmd.write(JSON.stringify({ id: ++id, sessionId: lastSession, method: "Page.handleJavaScriptDialog", params: { accept: true } }) + "\0");
      }
    }
  });
  await sleep(2500);
  const t = await cdp({ method: "Target.createTarget", params: { url } });
  const att = await cdp({ method: "Target.attachToTarget", params: { targetId: t.targetId, flatten: true } });
  let lastSession = att.sessionId;
  function cdp(p) { return new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); cmd.write(JSON.stringify({ id: mid, ...p }) + "\0"); }); }
  const S = (method, params = {}) => { lastSession = att.sessionId; return cdp({ method, params, sessionId: att.sessionId }); };
  await S("Runtime.enable"); await S("Page.enable");
  await S("Runtime.evaluate", { expression: "(() => { window.__hospiLogs = []; const e0 = console.error; console.error = (...a) => { window.__hospiLogs.push('CERR: ' + a.map(x => x?.message || String(x)).join(' ').slice(0, 250)); e0(...a); }; window.addEventListener('error', ev => window.__hospiLogs.push('ERR: ' + ev.message)); return 1; })()", returnByValue: true });
  // Capture des erreurs console + exceptions JS (débogage runners)
  const logs = [];

  const evalP = async (expr) => {
    const r = await S("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error("JS: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300));
    return r.result.value;
  };
  const setVal = (sel, value, evType = "input") => evalP(`(() => { const el = ${sel}; if (!el) return 0; const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : (el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype); Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('${evType}', { bubbles: true })); return 1; })()`);
  const clickBtn = (label) => evalP(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(${JSON.stringify(label)})); if (!b) return 0; b.click(); return 1; })()`);
  const waitText = async (label, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { if (await evalP(`document.body.innerText.includes(${JSON.stringify(label)})`).catch(() => false)) return true; await sleep(300); } return false; };
  // Multi-établissements : les routes vivent sous /c/<slug> — préfixer si on
  // est dans un établissement (le pushState hors basename casserait le routeur).
  const nav = (path) => evalP(`(() => { const seg = location.pathname.split('/'); const base = (location.pathname.startsWith('/c/') && seg[2]) ? '/c/' + seg[2] : ''; history.pushState({}, '', base + '${path}'); window.dispatchEvent(new PopStateEvent('popstate')); return '1'; })()`);
  const selCard = (nom) => evalP(`(() => { const c = [...document.querySelectorAll('div')].find(d => String(d.className).includes('cursor-pointer') && d.textContent.includes(${JSON.stringify(nom)})); if (c) { c.click(); return 1; } return 0; })()`);
  // Multi-établissements : les clés métier sont scopées hospi_<slug>_*
  const LS = (key) => { const suffix = key.startsWith('hospi_') ? key.slice(6) : key; return evalP(`localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + ${JSON.stringify(suffix)})`); };
  const LSJSON = async (key) => { const v = await LS(key); return v ? JSON.parse(v) : null; };
  const getPat = async (name) => ((await LSJSON('hospi_patients')) || []).find(p => p.name === name);
  const getOrders = async (pid) => ((await LSJSON('hospi_orders')) || []).filter(o => o.patientId === pid);
  const getPayments = () => LSJSON('hospi_payments') || [];
  const getUsers = () => LSJSON('hospi_users') || [];
  const recordsOf = async (patientName) => {
    const p = await getPat(patientName);
    return p ? (p.medicalRecords || []) : null;
  };

  const dumpLogs = async () => { try { return await evalP(`JSON.stringify((window.__hospiLogs || []).slice(-8))`); } catch { return '[]'; } };
  return { chrome, S, evalP, setVal, clickBtn, waitText, nav, selCard, sleep, dialogs, LS, LSJSON, getPat, getOrders, getPayments, getUsers, recordsOf, profileDir, logs, dumpLogs };
}

/** Exécute le wizard complet via l'UI (polyclinique par défaut). */
export async function runWizard(b, { mode = 'polyclinic', hospital = "Clinique Test Audit", admin = "Dr Test Admin", pwd = "admin2024" } = {}) {
  await b.waitText("Configurer mon", 15000);
  await b.clickBtn("Configurer mon"); await b.sleep(1200);
  // Carte mode : cliquer le BOUTON interne de la carte contenant le texte
  // (nouvelle architecture : Polyclinique = « Toutes les spécialités sans limite »)
  await b.evalP(`(() => { const cards = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Toutes les spécialités sans limite') && d.textContent.includes('Polyclinique')); const c = cards[cards.length - 1]; const btn = c ? c.querySelector('button') : null; if (btn) { btn.click(); return 1; } return 0; })()`);
  await b.sleep(300);
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Clinique'))`, hospital);
  await b.clickBtn("Continuer"); await b.sleep(1000);
  // Étape 2 : plateau vierge par défaut — activer un preset avant de continuer
  await b.clickBtn("Tout activer"); await b.sleep(400);
  await b.clickBtn("Continuer"); await b.sleep(1000);
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Dr Awa'))`, admin);
  await b.setVal(`document.querySelector('input[type=password]')`, pwd);
  await b.clickBtn("Continuer"); await b.sleep(1000);
  await b.clickBtn("Lancer Hospitalis"); await b.sleep(1200);
  // Multi-établissements : écran « lien dédié » → Entrer = rechargement complet
  // vers /c/<slug> (le provider se scope au montage).
  await b.waitText("Votre lien dédié", 8000);
  await b.clickBtn("Entrer dans"); await b.sleep(2500);
}


// Refonte flux : la clôture passe par le dialog des issues (guérison/transfert/décès).
export async function cloturerGueri(b) {
  await b.clickBtn("Clôturer le dossier"); await b.sleep(600);
  await b.clickBtn("Guérison"); await b.sleep(1500);
}
export async function cloturerTransfert(b, serviceId = null) {
  await b.clickBtn("Clôturer le dossier"); await b.sleep(600);
  if (serviceId) {
    await b.evalP(`(() => { const s = [...document.querySelectorAll('select')].find(x => x.getAttribute('aria-label') === 'Service cible du transfert'); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(serviceId)}); s.dispatchEvent(new Event('change', { bubbles: true })); return 1; } return 0; })()`);
    await b.sleep(300);
  }
  await b.clickBtn("Transférer vers"); await b.sleep(1500);
}

/** Créer un compte via l'auth (déconnexion préalable). */
export async function createAccount(b, roleLabel, name, pwd = "demo1234", service = null) {
  await logout(b);
  await b.waitText("Créer un compte", 10000); await b.sleep(600);
  await b.clickBtn("Créer un compte"); await b.sleep(900);
  await b.evalP(`(() => { const btn = [...document.querySelectorAll('button')].find(x => x.textContent.includes(${JSON.stringify(roleLabel)}) && x.className.includes('rounded-2xl')); if (btn) btn.click(); return 1; })()`);
  await b.sleep(1000);
  if (service) {
    await b.evalP(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === ${JSON.stringify(service)})); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(service)}); s.dispatchEvent(new Event('change', { bubbles: true })); return 'SET'; } return 'NF'; })()`);
    await b.sleep(500);
  }
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Dr Jane Doe')`, name);
  await b.setVal(`document.querySelector('input[type=password]')`, pwd);
  await b.clickBtn("Créer mon compte"); await b.sleep(1800);
}

export async function loginAs(b, name, pwd = "demo1234") {
  await logout(b);
  await b.clickBtn("Connexion"); await b.sleep(700);
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Dr Jane Doe')`, name);
  await b.setVal(`document.querySelector('input[type=password]')`, pwd);
  await b.clickBtn("Se connecter"); await b.sleep(1800);
}

export async function logout(b) {
  const inApp = await b.evalP(`[...document.querySelectorAll('button')].some(x => x.textContent.includes('Déconnexion'))`).catch(() => false);
  if (!inApp) return;
  await b.clickBtn("Déconnexion");
  await b.waitText("Connexion", 8000); await b.sleep(600);
}

/** Admission standard (helper). */
export async function admettre(b, nom, age, service = null, mode = 'consultation', extra = '') {
  await b.nav("/reception"); await b.waitText("Admission Patient", 10000);
  await b.clickBtn("Nouveau patient"); await b.sleep(400);
  if (mode === 'exam_direct') {
    await b.evalP(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes('Examen direct')); if (b) b.click(); return 1; })()`);
    await b.sleep(400);
  }
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, nom);
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, String(age));
  if (service) {
    await b.evalP(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === ${JSON.stringify(service)})); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(service)}); s.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
    await b.sleep(500);
  }
  if (extra) await b.evalP(extra);
  await b.sleep(300);
  await b.clickBtn("Enregistrer l'admission"); await b.sleep(1000);
  await b.clickBtn("Nouveau patient"); await b.sleep(400);
}

/** Payer tous les items d'un patient à la caisse. */
export async function payer(b, nom) {
  await b.nav("/caisse"); await b.waitText("Facturations en Attente", 10000);
  await b.evalP(`(() => { const li = [...document.querySelectorAll('li')].find(l => l.textContent.includes(${JSON.stringify(nom)})); if (li) li.click(); return 1; })()`);
  await b.sleep(700);
  await b.evalP(`(() => { [...document.querySelectorAll('label')].filter(l => l.querySelector('input[type=checkbox]')).forEach(l => l.querySelector('input').click()); return 1; })()`);
  await b.sleep(300);
  await b.clickBtn("Valider le règlement"); await b.sleep(1100);
}

/** Fermer tous les dialogs React ouverts. */
export async function closeDialogs(b) {
  await b.evalP(`(() => { const btns = [...document.querySelectorAll('[role=dialog] button, [data-state=open] button')].filter(x => x.textContent.trim() === 'Fermer' || x.textContent.trim() === 'Annuler'); btns.forEach(x => x.click()); return btns.length; })()`);
  await b.sleep(300);
}
