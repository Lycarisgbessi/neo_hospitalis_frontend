// Vérification migration legacy sur PRODUCTION (sonde éphémère)
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
process.on("unhandledRejection", () => {});

const URL_TARGET = process.argv[2] || "https://hospitalis.vercel.app/";
const profileDir = join(tmpdir(), "hospi-migr-" + Date.now());
mkdirSync(profileDir, { recursive: true });
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-pipe",
  "--user-data-dir=" + profileDir, "--window-size=1440,900", "about:blank",
], { stdio: ["pipe", "pipe", "pipe", "pipe", "pipe"] });

const cmd = chrome.stdio[3], evt = chrome.stdio[4];
let id = 0; const pending = new Map(); let buf = ""; const logs = [];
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
    } else if (m.method === 'Runtime.consoleAPICalled') {
      const args = (m.params.args || []).map(a => a.value ?? a.description ?? '').join(' ');
      logs.push(`[${m.params.type}] ` + String(args).slice(0, 250));
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      logs.push('[EXCEPTION] ' + (d.exception?.description || d.text).slice(0, 250));
    }
  }
});
await sleep(2500);
function cdp(p) { return new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); cmd.write(JSON.stringify({ id: mid, ...p }) + "\0"); }); }

const t0 = await cdp({ method: "Target.createTarget", params: { url: URL_TARGET } });
const att = await cdp({ method: "Target.attachToTarget", params: { targetId: t0.targetId, flatten: true } });
const S0 = (method, params = {}) => cdp({ method, params, sessionId: att.sessionId });
await S0("Runtime.enable"); await S0("Page.enable");
// Attendre que la page de production soit réellement chargée (CDN + SW)
for (let i = 0; i < 20; i++) {
  const ready = await S0("Runtime.evaluate", { expression: `document.readyState + '|' + location.pathname`, returnByValue: true }).catch(() => null);
  if (ready?.result?.value && String(ready.result.value).startsWith('complete|/')) break;
  await sleep(500);
}
const seedRes = await S0("Runtime.evaluate", {
  expression: `(() => {
    localStorage.clear();
    localStorage.setItem('hospi_isSetup', 'true');
    localStorage.setItem('hospi_hospitalProfile', JSON.stringify({ name: 'Clinique Héritage', city: 'Kankan', phone: '+224 600 11 22 33' }));
    localStorage.setItem('hospi_patients', JSON.stringify([{ id: 'P-LEG-1', name: 'Patient Héritage', age: 50, gender: 'M', status: 'treated', targetService: 'general', consultationFeePaid: true, history: [] }]));
    localStorage.setItem('hospi_users', JSON.stringify([{ id: 'USR-LEG', name: 'Dr Ancien Admin', volet: 'administration', role: 'super_admin', passwordHash: 'djb2$1a2b', createdAt: new Date().toISOString() }]));
    localStorage.setItem('hospi_orders', JSON.stringify([{ id: 'ORD-LEG', patientId: 'P-LEG-1', type: 'lab', details: 'x', status: 'completed', fee: 100000, date: new Date().toISOString(), prescribedBy: 'Dr Ancien' }]));
    return 1;
  })()`,
  returnByValue: true,
});
console.log("seed:", seedRes.result?.value);
await S0("Page.reload", { ignoreCache: true });
await sleep(1200);
const early = await S0("Runtime.evaluate", { expression: `JSON.stringify({ t: performance.now().toFixed(0), ready: document.readyState, keys: Object.keys(localStorage).filter(k => k.startsWith('hospi')), pathname: location.pathname })`, returnByValue: true }).catch(e => 'eval-err:' + e.message);
console.log("early(1.2s):", early?.result?.value ?? early);
await sleep(3300);
const late = await S0("Runtime.evaluate", { expression: `JSON.stringify({ keys: Object.keys(localStorage).filter(k => k.startsWith('hospi')), pathname: location.pathname })`, returnByValue: true }).catch(e => 'eval-err:' + e.message);
console.log("late(4.5s):", late?.result?.value ?? late);
const check = await S0("Runtime.evaluate", {
  expression: `(() => {
    const tenants = JSON.parse(localStorage.getItem('hospi_tenants') || '[]');
    const t = tenants[0];
    const scoped = t ? {
      profile: JSON.parse(localStorage.getItem('hospi_' + t.slug + '_hospitalProfile') || '{}').name,
      patient: JSON.parse(localStorage.getItem('hospi_' + t.slug + '_patients') || '[]').some(p => p.name === 'Patient Héritage'),
      users: JSON.parse(localStorage.getItem('hospi_' + t.slug + '_users') || '[]').some(u => u.name === 'Dr Ancien Admin'),
      orders: JSON.parse(localStorage.getItem('hospi_' + t.slug + '_orders') || '[]').length,
    } : null;
    return JSON.stringify({ tenantCount: tenants.length, slug: t?.slug, name: t?.name, scoped, listed: document.body.innerText.includes('Clinique Héritage') });
  })()`,
  returnByValue: true,
});
console.log("migration:", check.result?.value);
console.log("=== CONSOLE PAGE 2 ===");
for (const l of logs) console.log(l);
chrome.kill();
process.exit(0);
