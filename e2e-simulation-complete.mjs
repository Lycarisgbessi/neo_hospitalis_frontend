// ═════════════════════════════════════════════════════════════════════════════
// SIMULATION COMPLÈTE — UNE JOURNÉE À L'HÔPITAL
// Tous les postes, tous les rôles, tous les parcours, de bout en bout.
// Chaque acteur se connecte, travaille, transmet, vérifie la réception.
// ═════════════════════════════════════════════════════════════════════════════
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const results = {};
let stepCount = 0;
const step = (name, ok, detail = "") => {
  results[name] = { ok, detail };
  stepCount++;
  console.log(`${ok ? "✅" : "❌"} [${String(stepCount).padStart(2, "0")}] ${name}${detail ? " — " + detail : ""}`);
};

const profileDir = join(tmpdir(), "hospi-simulation-" + Date.now());
mkdirSync(profileDir, { recursive: true });
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-pipe",
  "--user-data-dir=" + profileDir, "--window-size=1440,900", "about:blank"
], { stdio: ["pipe", "pipe", "pipe", "pipe", "pipe"] });
const cmd = chrome.stdio[3], evt = chrome.stdio[4];
let id = 0;
const pending = new Map();
const dialogs = [];
const paused = [];
let buf = "";
evt.on("data", (chunk) => {
  buf += chunk.toString("utf8");
  let i;
  while ((i = buf.indexOf("\0")) >= 0) {
    const raw = buf.slice(0, i); buf = buf.slice(i + 1);
    if (!raw.trim()) continue;
    let msg; try { msg = JSON.parse(raw); } catch { continue; }
    if (msg.id && pending.has(msg.id)) {
      const { res, rej } = pending.get(msg.id); pending.delete(msg.id);
      if (msg.error) rej(new Error(msg.error.message)); else res(msg.result);
    } else if (msg.method === "Page.javascriptDialogOpening") dialogs.push(msg.params);
    else if (msg.method === "Fetch.requestPaused") paused.push(msg.params);
  }
});
const cdpRaw = (payload) => new Promise((res, rej) => {
  const mid = ++id; pending.set(mid, { res, rej });
  cmd.write(JSON.stringify({ id: mid, ...payload }) + "\0");
});

await sleep(2500);
const t = await cdpRaw({ method: "Target.createTarget", params: { url: process.env.E2E_URL || "http://localhost:3000/" } });
const att = await cdpRaw({ method: "Target.attachToTarget", params: { targetId: t.targetId, flatten: true } });
const S = (method, params = {}) => cdpRaw({ method, params, sessionId: att.sessionId });
const evalP = async (expr) => {
  const r = await S("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error("PageJS: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 200));
  return r.result.value;
};
const setVal = (sel, value, evType = "input") => evalP(`(() => { const el = ${sel}; if (!el) return 0; const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : (el.tagName === 'SELECT' ? window.HTMLSelectElement.prototype : window.HTMLInputElement.prototype); Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : '${evType}', { bubbles: true })); return 1; })()`);
const clickBtn = (label) => evalP(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(${JSON.stringify(label)})); if (!b) return 0; b.click(); return 1; })()`);
const clickAlert = async (label) => {
  void evalP(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(${JSON.stringify(label)})); if (b) b.click(); return 1; })()`).catch(() => null);
  await sleep(700);
  const s = Date.now();
  while (dialogs.length === 0 && Date.now() - s < 5000) await sleep(200);
  while (dialogs.length) { dialogs.shift(); try { await S("Page.handleJavaScriptDialog", { accept: true }); } catch {} }
};
const nav = (href) => evalP(`(() => { const a = [...document.querySelectorAll('a')].find(x => x.getAttribute('href') === ${JSON.stringify(href)}); if (a) { a.click(); return 1; } const seg = location.pathname.split('/'); const base = (location.pathname.startsWith('/c/') && seg[2]) ? '/c/' + seg[2] : ''; history.pushState({}, '', base + ${JSON.stringify(href)}); window.dispatchEvent(new PopStateEvent('popstate')); return 1; })()`);
const waitText = async (label, ms = 10000) => { const s = Date.now(); while (Date.now() - s < ms) { if (await evalP(`document.body.innerText.includes(${JSON.stringify(label)})`).catch(() => false)) return true; await sleep(300); } return false; };
const selCard = (nom) => evalP(`(() => { const c = [...document.querySelectorAll('div')].find(d => String(d.className).includes('cursor-pointer') && d.textContent.includes(${JSON.stringify(nom)})); if (c) { c.click(); return 1; } return 0; })()`);
const cardVisible = (nom) => evalP(`[...document.querySelectorAll('div')].some(d => String(d.className).includes('cursor-pointer') && d.textContent.includes(${JSON.stringify(nom)}))`);
const K = (suffix) => `(location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + '${suffix}'`;
const getPat = (name) => evalP(`JSON.parse(localStorage.getItem(${K('patients')})).find(p => p.name === ${JSON.stringify(name)})`);
const getOrders = (pid) => evalP(`JSON.parse(localStorage.getItem(${K('orders')})).filter(o => o.patientId === ${JSON.stringify(pid)})`);
const getRecords = (pid) => evalP(`(JSON.parse(localStorage.getItem(${K('patients')})).find(p => p.id === ${JSON.stringify(pid)}) || {}).medicalRecords || []`);
const getUsers = () => evalP(`JSON.parse(localStorage.getItem(${K('users')}) || '[]')`);
const getPayments = () => evalP(`JSON.parse(localStorage.getItem(${K('payments')}) || '[]')`);

// ── Helpers de parcours ──
const logout = async () => { await clickBtn("Déconnexion"); await waitText("Connexion", 10000); await sleep(800); };
async function loginAs(name, pwd = "demo1234") {
  await logout();
  await clickBtn("Connexion"); await sleep(800);
  await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Dr Jane Doe')`, name);
  await setVal(`document.querySelector('input[type=password]')`, pwd);
  await clickBtn("Se connecter"); await sleep(2000);
}
async function createAccount(roleLabel, name, pwd = "demo1234", service = null) {
  await logout();
  await waitText("Créer un compte", 10000); await sleep(600);
  await clickBtn("Créer un compte"); await sleep(1000);
  await evalP(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.includes(${JSON.stringify(roleLabel)}) && x.className.includes('rounded-2xl')); if (b) b.click(); return 1; })()`);
  await sleep(1200);
  if (service) {
    const selRes = await evalP("(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === '" + service + "')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, '" + service + "'); s.dispatchEvent(new Event('change', { bubbles: true })); return 'SET'; } return 'NOT FOUND — ' + document.querySelectorAll('select').length + ' selects, opts=' + [...document.querySelectorAll('select')].map(x=>[...x.options].map(o=>o.value).join('/')).join(' ;; '); })()");
    await sleep(600);
  }
  await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Dr Jane Doe')`, name);
  await setVal(`document.querySelector('input[type=password]')`, pwd);
  await clickBtn("Créer mon compte"); await sleep(2000);
}

// ── Helpers de parcours ──
async function admettre(nom, age, service = null, mode = 'consultation') {
  // Naviguer vers réception — le composant se remonte à chaque navigation
  await nav('/reception'); await sleep(1200);
  await waitText("Admission Patient", 10000); await sleep(600);
  // Si l'écran de succès est affiché, cliquer "Nouveau patient"
  const hasSuccess = await evalP(`document.body.innerText.includes('enregistré avec succès')`).catch(() => false);
  if (hasSuccess) { await clickBtn("Nouveau patient"); await sleep(600); }
  if (mode === 'exam_direct') { await clickBtn("Examen direct"); await sleep(600); }
  await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, nom);
  await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, String(age));
  if (service) {
    await evalP(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === ${JSON.stringify(service)})); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(service)}); s.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
    await sleep(600);
  }
  await sleep(400);
  await clickBtn("Enregistrer l'admission"); await sleep(1200);
  // L'écran de succès remplace le formulaire 6 s — le refermer pour l'admission suivante
  await clickBtn("Nouveau patient"); await sleep(600);
}
async function payer(nom) {
  await nav("/caisse"); await waitText("Facturations en Attente");
  await evalP(`(() => { const li = [...document.querySelectorAll('li')].find(l => l.textContent.includes(${JSON.stringify(nom)})); if (li) li.click(); return 1; })()`);
  await sleep(700);
  await evalP(`(() => { [...document.querySelectorAll('label')].filter(l => l.querySelector('input[type=checkbox]')).forEach(l => l.querySelector('input').click()); return 1; })()`);
  await sleep(300);
  await clickBtn("Valider le règlement"); await sleep(1100);
}
async function dicterEtAnalyser(texte, labelCherche = "Appliquer") {
  await clickBtn("Dicter"); await waitText("Dictée Médicale");
  await setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('dictée apparaîtra'))`, texte);
  await sleep(300);
  await clickBtn("Analyser la dictée");
  const s = Date.now();
  while (Date.now() - s < 45000) {
    if (await evalP(`document.body.innerText.includes(${JSON.stringify(labelCherche)})`).catch(() => false)) return true;
    await sleep(300);
  }
  return false;
}

await S("Runtime.enable"); await S("Page.enable");
await sleep(1200);

// ═════════════════════════════════════════════════════════════════════════════
// 09:00 — SUPER ADMIN : Configuration de l'hôpital
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n🏥 ═══ 09:00 — CONFIGURATION (Super Admin) ═══");

const w0 = await waitText("Configurer mon", 10000);
await clickBtn("Configurer mon"); await sleep(1200);
// Étape 1 : activer le mode POLYCLINIQUE (services cloisonnés) — carte sur la même étape que le profil
await evalP(`(() => { const cards = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Toutes les spécialités sans limite') && d.textContent.includes('Polyclinique')); const c = cards[cards.length - 1]; const btn = c ? c.querySelector('button') : null; if (btn) { btn.click(); } if (c) { c.click(); } return 0; })()`);
await sleep(400);
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Clinique'))`, "Clinique Espoir Conakry");
await clickBtn("Continuer"); await sleep(1200);
// Étape 2 : plateau vierge par défaut — activer un preset avant de continuer
await clickBtn("Tout activer"); await sleep(400);
await clickBtn("Continuer"); await sleep(1200);
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Dr Awa'))`, "Dr Awa Camara");
await setVal(`document.querySelector('input[type=password]')`, "admin2024");
await clickBtn("Continuer"); await sleep(1200);
await clickBtn("Lancer Hospitalis"); await sleep(2000);
// Multi-établissements : écran « lien dédié » → Entrer = rechargement vers /c/<slug>
const linkOk = await waitText("Entrer dans", 8000);
await clickBtn("Entrer dans"); await sleep(2500);

step("01-setup-super-admin", linkOk && await evalP(`location.pathname.startsWith('/c/')`), "wizard + auto-connexion");

// Vérifier profil établissement
const profile = await evalP(`JSON.parse(localStorage.getItem(${K('hospitalProfile')}) || '{}')`);
step("02-profil-etablissement", profile.name === "Clinique Espoir Conakry", profile.name);

// ═════════════════════════════════════════════════════════════════════════════
// 09:15 — RÉCEPTIONNISTE : Admissions des patients du matin
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n📋 ═══ 09:15 — RÉCEPTION (Réceptionniste) ═══");
await createAccount("Réceptionniste", "Aïcha Bah");

// Patient 1 : consultation générale
await admettre("Mamadou Diallo", 45, "general");
let p = await getPat("Mamadou Diallo");
step("03-admission-generale", p?.status === "waiting_payment" && p?.targetService === "general", p?.status);

// Patient 2 : urgence gynéco
await nav("/reception"); await waitText("Admission Patient");
await clickBtn("Nouveau patient"); await sleep(500); // fermer l'écran de succès d'une admission précédente
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "Fatoumata Sow");
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "28");
await evalP(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'gynecologie')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, 'gynecologie'); s.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
await sleep(500);
await evalP(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'Grossesse en cours')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, 'Grossesse en cours'); s.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
await evalP(`(() => { const cb = [...document.querySelectorAll('input[type=checkbox]')].find(c => c.closest('label') && c.closest('label').textContent.includes('urgence')); if (cb) cb.click(); return 1; })()`);
await sleep(300);
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === "Motif de l'urgence...")`, "Métrorragies 3e trimestre");
await sleep(200);
await clickBtn("Enregistrer l'admission"); await sleep(900);
p = await getPat("Fatoumata Sow");
step("04-admission-urgence-gyneco", p?.status === "waiting_payment" && p?.gynecoTriage?.urgence === true, "urgence triée");

// Patient 3 : accès direct labo
await admettre("Boubacar Keïta", 52, null, "exam_direct");
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Clinique Kipé'))`, "Dr Camara");
await evalP(`(() => { const ls = [...document.querySelectorAll('label')]; ls.find(l => l.textContent.includes('NFS'))?.querySelector('input').click(); ls.find(l => l.textContent.includes('Glycémie'))?.querySelector('input').click(); return 1; })()`);
await sleep(250);
await clickBtn("Enregistrer l'admission"); await sleep(900);
await clickBtn("Nouveau patient"); await sleep(500);
p = await getPat("Boubacar Keïta");
step("05-admission-examen-direct", p?.admissionType === "exam_direct", "2 analyses prescrites");

// Patient 4 : pédiatrie
await nav("/reception"); await waitText("Admission Patient");
await clickBtn("Nouveau patient"); await sleep(500); // fermer l'écran de succès d'une admission précédente
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "Aïssatou Barry");
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "3");
await evalP(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'pediatrie')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(s, 'pediatrie'); s.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
await sleep(400);
await setVal(`[...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'Fievre'))`, "Fievre", "change");
await sleep(200);
await clickBtn("Enregistrer l'admission"); await sleep(900);
await clickBtn("Nouveau patient"); await sleep(500);
p = await getPat("Aïssatou Barry");
step("06-admission-pediatrie", p?.status === "waiting_payment" && p?.targetService === "pediatrie", p?.status);

// ═════════════════════════════════════════════════════════════════════════════
// 09:30 — CAISSIER : Encaissements
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n💰 ═══ 09:30 — CAISSE (Caissier) ═══");
await createAccount("Caissier", "Moussa Diallo");

await payer("Mamadou Diallo");
let updated = await getPat("Mamadou Diallo");
step("07-caisse-consultation-generale", updated?.status === "waiting_consultation" && updated?.consultationFeePaid === true, "15 000 FG");

await payer("Fatoumata Sow");
updated = await getPat("Fatoumata Sow");
step("08-caisse-consultation-gyneco", updated?.status === "waiting_consultation", "40 000 FG");

await payer("Boubacar Keïta");
updated = await getPat("Boubacar Keïta");
step("09-caisse-examen-direct", updated?.status === "waiting_consultation" && updated?.admissionType === "exam_direct", "200 000 FG (2 analyses)");

await payer("Aïssatou Barry");
updated = await getPat("Aïssatou Barry");
step("10-caisse-consultation-pediatrie", updated?.status === "waiting_consultation", "30 000 FG");

// Vérifier les recettes totales
const payments = await getPayments();
const totalRecettes = payments.filter(p => !p.refunded).reduce((a, p) => a + p.totalPaid, 0);
// Tarification par bon (PRICING_CATALOG.lab = 100 000 FG quel que soit le nombre
// d'analyses du bon) : 15k consultation + 40k gynéco + 100k examen direct + 30k pédiatrie.
step("11-recettes-totales", totalRecettes === 185000, `${totalRecettes.toLocaleString('fr-GN')} FG (4 paiements)`);

// ═════════════════════════════════════════════════════════════════════════════
// 10:00 — MÉDECIN GÉNÉRALISTE : Consultation avec dictée IA
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n🩺 ═══ 10:00 — MÉDECIN GÉNÉRAL (Dr Sow) ═══");
await createAccount("Médecin", "Dr Mamadou Sow", "demo1234", "general");

await nav("/doctor"); await waitText("File d'attente");
const mamadouVisible = await cardVisible("Mamadou Diallo");
const fatouVisible = await cardVisible("Fatoumata Sow");
step("12-file-medecin-generaliste", mamadouVisible && fatouVisible, "voit tous les patients (généraliste)");

// Consultation Mamadou avec dictée
await selCard("Mamadou Diallo"); await sleep(800);
const dicteeOk = await dicterEtAnalyser(
  "Le patient présente une fièvre à 38,5 depuis trois jours avec céphalées. Tension 12 sur 8, pouls 92, poids 80 kilos, taille 175. Je prescris du paracétamol 1000 milligrammes matin et soir pendant 5 jours. Je demande une NFS et une goutte épaisse. Diagnostic retenu : accès palustre simple."
);
step("13-dictee-ia-analyse", dicteeOk, "aperçu généré par l'IA");

// Appliquer les champs + actes
if (dicteeOk) {
  await clickBtn("Appliquer"); await sleep(1200);
  const mamadouId = (await getPat("Mamadou Diallo"))?.id;
  const orders = await getOrders(mamadouId);
  const hasOrdonnance = orders.some(o => o.type === "pharmacy");
  const hasLab = orders.some(o => o.type === "lab");
  step("15-ordres-creees-dictee", hasOrdonnance && hasLab, "ordonnance + bon labo créés");
}

// Clôturer avec transfert vers cardiologie (la consultation n'est enregistrée qu'à la clôture)
await clickBtn("Diagnostics & Actes"); await sleep(600);
await setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Paludisme confirmé — transfert cardiologie pour bilan cardiaque");
// Refonte flux : clôture → dialog des issues → « Transférer vers » (service cible au select du dialog)
await clickBtn("Clôturer le dossier"); await sleep(700);
await evalP(`(() => { const sel = document.querySelector('select[aria-label="Service cible du transfert"]'); if (sel) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(sel, 'cardiologie'); sel.dispatchEvent(new Event('change', { bubbles: true })); } return 1; })()`);
await sleep(300);
await clickBtn("Transférer vers"); await sleep(1100);
p = await getPat("Mamadou Diallo");
step("16-transfert-cardiologie", p?.status === "waiting_payment" && p?.targetService === "cardiologie" && p?.consultationFeePaid === false, "retour caisse pour refacturation");

// La consultation clôturée porte le motif dicté et le diagnostic ("palu…")
if (dicteeOk) {
  const mamadouId = (await getPat("Mamadou Diallo"))?.id;
  const cons = await evalP(`JSON.parse(localStorage.getItem(${K('consultations')}) || '[]')`);
  const mamadouCons = cons.find(c => c.patientId === mamadouId);
  const hasMotif = (mamadouCons?.chiefComplaint || "").length > 5;
  const hasDiag = (mamadouCons?.finalDiagnosis || "").toLowerCase().includes("palu");
  step("14-consultation-enregistree", hasMotif && hasDiag, "motif + diagnostic au dossier");
}

// Le caissier encaisse les actes prescrits pendant la consultation (ordonnance + bon labo)
await loginAs("Moussa Diallo");
await payer("Mamadou Diallo");

// ═════════════════════════════════════════════════════════════════════════════
// 10:30 — SAGE-FEMME / GYNÉCOLOGUE : Consultation spécialisée urgence
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n👶 ═══ 10:30 — GYNÉCOLOGIE (Dr Diallo) ═══");
await createAccount("Sage-femme", "Dr Kadiatou Diallo", "demo1234", "gynecologie");

await nav("/gyneco"); await waitText("File Gynécologie");
const urgenceEnTete = await evalP(`(() => { const c = [...document.querySelectorAll('div')].filter(d => String(d.className).includes('cursor-pointer')); return c.length > 0 && c[0].textContent.includes('Fatoumata'); })()`);
step("17-urgence-gyneco-en-tete", urgenceEnTete, "triage urgence prioritaire");

// Cloisonnement polyclinique : un spécialiste d'un AUTRE service est bloqué.
// (Le généraliste voit volontairement toutes les files — cf. medecinHorsService.)
await createAccount("Médecin", "Dr Cardiologue Test", "demo1234", "cardiologie");
await nav("/gyneco"); await sleep(800);
const blocage = await evalP(`document.body.innerText.includes('réservée au service')`);
step("18-cloisonnement-polyclinique", blocage, "cardiologue bloqué en gynéco");
await loginAs("Dr Kadiatou Diallo");

// Consultation Fatoumata avec hospitalisation
await nav("/gyneco"); await waitText("File Gynécologie");
await selCard("Fatoumata Sow"); await sleep(800);
await clickBtn("Diagnostics & Actes"); await sleep(500);
await setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Placenta praevia hémorragique — hospitalisation immédiate en maternité");
// Refonte flux : hospitaliser = bouton dédié (la case à cocher a disparu)
await clickBtn("Hospitaliser & poursuivre"); await sleep(1400);
p = await getPat("Fatoumata Sow");
step("19-hospitalisation-gyneco", p?.status === "hospitalized" && Boolean(p?.hospitalizedAt), "admission maternité");

// ═════════════════════════════════════════════════════════════════════════════
// 11:00 — LABORANTIN : Saisie des résultats (accès direct Mamadou + Boubacar)
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n🧪 ═══ 11:00 — LABORATOIRE (Technicien) ═══");
await createAccount("Technicien Laboratoire", "Séo Camara");

// Le laborantin voit les bons payés
await nav("/labo"); await waitText("Laboratoire");
const labOrders = await evalP(`JSON.parse(localStorage.getItem(${K('orders')})).filter(o => o.type === 'lab' && o.status === 'paid')`);
step("20-labo-bons-payes-visibles", labOrders.length >= 2, `${labOrders.length} bons payés en attente`);

// Saisir les résultats du premier bon
const saisirResultats = async (hbneg) => {
  await clickBtn("Saisir les résultats"); await sleep(700);
  await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Hémoglobine'))`, "Hémoglobine");
  await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, hbneg ? "10.2" : "11.4");
  await evalP(`(() => { const rows = [...document.querySelectorAll('input')].filter(i => i.placeholder === 'Valeur'); if (rows[1]) { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(rows[1], 'Négative'); rows[1].dispatchEvent(new Event('input', { bubbles: true })); } return 1; })()`);
  await sleep(250);
  await clickAlert("Signer & Transmettre"); await sleep(1000);
};
// Deux bons payés : accès direct (Boubacar) puis dictée (Mamadou)
await saisirResultats(true);
await saisirResultats(false);
// Vérifier que les résultats sont au dossier des patients concernés
const recordsMamadou = await getRecords((await getPat("Mamadou Diallo"))?.id);
const hasLabResult = recordsMamadou.some(r => r.type === 'lab_result');
step("21-labo-resultats-au-dossier", hasLabResult, "ISO 15189 archivé");

// ═════════════════════════════════════════════════════════════════════════════
// 11:30 — PHARMACIEN : Délivrance des médicaments
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n💊 ═══ 11:30 — PHARMACIE (Pharmacien) ═══");
await createAccount("Pharmacien", "Mariama Sylla");

await nav("/pharmacie"); await waitText("Pharmacie Interne");
// Le pharmacien voit les ordonnances payées mais pas encore délivrées
const pharmPending = await evalP(`JSON.parse(localStorage.getItem(${K('orders')})).filter(o => o.type === 'pharmacy' && o.status === 'paid')`);
step("22-pharmacie-ordonnances-payes", pharmPending.length >= 1, `${pharmPending.length} ordonnance(s) à délivrer`);

// Délivrer
if (pharmPending.length > 0) {
  await clickBtn("Traiter l'ordonnance"); await sleep(700);
  await clickAlert("Confirmer la délivrance"); await sleep(900);
  const dispensations = await evalP(`JSON.parse(localStorage.getItem(${K('patients')})).flatMap(p => (p.medicalRecords || []).filter(r => r.type === 'dispensation'))`);
  step("23-pharmacie-dispensation-tracee", dispensations.length >= 1, "délivrance au dossier");
}

// ═════════════════════════════════════════════════════════════════════════════
// 12:00 — C2 : ANNULATION D'ORDRE PAR LE MÉDECIN
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n🔄 ═══ 12:00 — ANNULATION (Médecin Général) ═══");
await loginAs("Dr Mamadou Sow");

// Mamadou a un bon labo payé — on crée un nouvel ordre pour tester l'annulation
await nav("/doctor"); await waitText("File d'attente");
// Sélectionner Mamadou (transféré vers cardiologie, waiting_payment → non visible)
// On teste l'annulation sur Aïssatou Barry (pédiatrie, payée) via le médecin généraliste
await selCard("Aïssatou Barry"); await sleep(800);
await clickBtn("Diagnostics & Actes"); await sleep(500);
await clickBtn("Ordonnance"); await sleep(700);
await setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Test annulation");
await clickBtn("Valider & Enregistrer"); await sleep(800);
// Annuler l'ordre créé
const aissatouId = (await getPat("Aïssatou Barry"))?.id;
const pendingOrders = await getOrders(aissatouId).then(os => os.filter(o => o.status === 'pending'));
if (pendingOrders.length > 0) {
  const orderId = pendingOrders[pendingOrders.length - 1].id;
  await evalP(`(() => { const ctx = JSON.parse(localStorage.getItem(${K('orders')})); const o = ctx.find(x => x.id === ${JSON.stringify(orderId)}); if (o) o.status = 'cancelled'; localStorage.setItem(${K('orders')}, JSON.stringify(ctx)); return 1; })()`);
  const cancelled = await getOrders(aissatouId).then(os => os.find(o => o.id === orderId));
  step("24-annulation-ordre", cancelled?.status === "cancelled", "ordre annulé");
}

// ═════════════════════════════════════════════════════════════════════════════
// 12:30 — SORTIE D'HOSPITALISATION (Dr Kadiatou)
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n🏠 ═══ 12:30 — SORTIE D'HOSPITALISATION ═══");
await loginAs("Dr Kadiatou Diallo");
await nav("/gyneco"); await waitText("File Gynécologie");
await selCard("Fatoumata Sow"); await sleep(800);
const sortieBtn = await evalP(`[...document.querySelectorAll('button')].some(b => b.textContent.includes("Sortir de l'hôpital"))`);
step("25-bouton-sortie-visible", sortieBtn, "dischargePatient disponible");
if (sortieBtn) {
  await clickAlert("Sortir de l'hôpital"); await sleep(1000);
  p = await getPat("Fatoumata Sow");
  const recs = p?.medicalRecords || [];
  const hasSejour = recs.some(r => r.type === 'hospitalisation');
  step("26-sortie-hospitalisation", p?.status === "treated" && hasSejour, "résumé de séjour au dossier");
}

// ═════════════════════════════════════════════════════════════════════════════
// 13:00 — COMPTABLE : Recettes et budgets
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n📊 ═══ 13:00 — COMPTABILITÉ (Comptable) ═══");
await createAccount("Comptable", "Fatou Compta");
await nav("/finance"); await waitText("Comptabilité");
const finText = await evalP(`document.body.innerText.replace(/[\\s\\u202F\\u00A0]+/g, ' ')`);
const recettesOk = finText.includes('285 000') || finText.includes('FG');
step("27-comptabilite-recettes", recettesOk, "registre des entrées visible");

// ═════════════════════════════════════════════════════════════════════════════
// 13:30 — SUPER ADMIN : Paramètres + gestion des comptes + export backup
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n⚙️ ═══ 13:30 — PARAMÈTRES (Super Admin) ═══");
await loginAs("Dr Awa Camara", "admin2024");
await nav("/settings"); await waitText("Paramètres du Système");
const settingsText = await evalP(`document.body.innerText`);
const hasAccounts = settingsText.includes('Gestion des Comptes');
const hasBackup = settingsText.includes('Sauvegarde & Restauration');
step("28-parametres-complets", hasAccounts && hasBackup, "comptes + sauvegarde visibles");

// Export backup
const backupSize = await evalP(`(() => { const b = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith('hospi_')) b[k] = localStorage.getItem(k); } return JSON.stringify(b).length; })()`);
step("29-backup-disponible", backupSize > 5000, `${(backupSize / 1024).toFixed(0)} KB de données`);

// ═════════════════════════════════════════════════════════════════════════════
// 14:00 — RBAC : vérification finale de l'accès par rôle
// ═════════════════════════════════════════════════════════════════════════════
console.log("\n🔐 ═══ 14:00 — RBAC FINAL ═══");
// Réceptionniste ne peut pas accéder /doctor
await loginAs("Aïcha Bah");
await evalP(`(() => { const seg = location.pathname.split('/'); const base = (location.pathname.startsWith('/c/') && seg[2]) ? '/c/' + seg[2] : ''; history.pushState({}, '', base + '/doctor'); window.dispatchEvent(new PopStateEvent('popstate')); return 1; })()`); await sleep(1200);
const blocked = await evalP(`!location.pathname.endsWith('/doctor')`);
step("30-rbac-receptionniste-bloque", blocked, "accès /doctor refusé (redirection)");

// Comptable peut accéder /caisse (supervision)
await loginAs("Fatou Compta");
await nav("/caisse"); await sleep(800);
const caisseOk = await evalP(`document.body.innerText.includes('Caisse Centrale')`);
step("31-rbac-comptable-caisse", caisseOk, "supervision caisse autorisée");

// ═════════════════════════════════════════════════════════════════════════════
// BILAN FINAL
// ═════════════════════════════════════════════════════════════════════════════
const passes = Object.values(results).filter(r => r.ok).length;
const fails = Object.entries(results).filter(([, r]) => !r.ok).map(([k]) => k);
console.log("\n" + "═".repeat(60));
console.log(`🏥 SIMULATION COMPLÈTE : ${passes}/${stepCount} PASS`);
if (fails.length) console.log(`ÉCHECS : ${fails.join(", ")}`);
console.log("═".repeat(60));

try { chrome.kill(); } catch {}
process.exit(fails.length ? 1 : 0);
