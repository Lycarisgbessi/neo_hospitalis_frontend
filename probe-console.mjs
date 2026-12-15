// Sonde console : ouvre l'URL déployée dans Chrome headless, force
// prefers-reduced-motion: no-preference, puis inspecte l'état de l'animation
// WAAPI du paragraphe bloqué + l'horloge rAF.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const URL_TARGET = process.argv[2] || "https://hospitalis.vercel.app/setup";
const WAIT_MS = parseInt(process.argv[3] || "10000", 10);

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
process.on("unhandledRejection", () => {});

const profileDir = join(tmpdir(), "hospi-probe-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6));
mkdirSync(profileDir, { recursive: true });
const chrome = spawn("C:/Program Files/Google/Chrome/Application/chrome.exe", [
  "--headless=new", "--disable-gpu", "--no-first-run", "--remote-debugging-pipe",
  "--user-data-dir=" + profileDir, "--window-size=1440,900", "about:blank",
], { stdio: ["pipe", "pipe", "pipe", "pipe", "pipe"] });

const cmd = chrome.stdio[3], evt = chrome.stdio[4];
let id = 0;
const pending = new Map();
let buf = "";
let lastSession = null;
const logs = [];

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
    } else if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      logs.push("[EXCEPTION] " + (d.exception?.description || d.text).slice(0, 400));
    } else if (m.method === "Runtime.consoleAPICalled") {
      const args = (m.params.args || []).map(a => a.value ?? a.description ?? "").join(" ");
      logs.push(`[console.${m.params.type}] ` + String(args).slice(0, 300));
    }
  }
});

await sleep(2500);
function cdp(p) { return new Promise((res, rej) => { const mid = ++id; pending.set(mid, { res, rej }); cmd.write(JSON.stringify({ id: mid, ...p }) + "\0"); }); }

const t = await cdp({ method: "Target.createTarget", params: { url: URL_TARGET } });
const att = await cdp({ method: "Target.attachToTarget", params: { targetId: t.targetId, flatten: true } });
lastSession = att.sessionId;
const S = (method, params = {}) => cdp({ method, params, sessionId: att.sessionId });
await S("Runtime.enable");
await S("Page.enable");
await S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await S("Page.reload", { ignoreCache: true });

await sleep(WAIT_MS);

const expr = `(() => {
  const p = [...document.querySelectorAll('p')].find(x => x.textContent.includes('Admissions'));
  const anims = p ? p.getAnimations() : [];
  const a0 = anims[0];
  return new Promise(res => {
    const t1 = document.timeline.currentTime;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const t2 = document.timeline.currentTime;
      res(JSON.stringify({
        vis: document.visibilityState,
        rafAdvances: t2 > t1,
        animCount: anims.length,
        playState: a0 ? a0.playState : null,
        animCurrentTime: a0 ? a0.currentTime : null,
        animStartTime: a0 ? a0.startTime : null,
        timing: a0 && a0.effect ? a0.effect.getComputedTiming() : null,
        keyframes: a0 && a0.effect && a0.effect.getKeyframes ? a0.effect.getKeyframes().map(k => ({ o: k.opacity, t: k.transform, offset: k.offset })) : null,
        isCSS: a0 ? a0 instanceof CSSAnimation : null,
        timelineNow: t2,
      }, null, 1));
    }));
  });
})()`;

const state = await S("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
console.log("=== ÉTAT ANIMATION APRÈS " + WAIT_MS + " ms ===");
console.log(state.result?.value);

console.log("=== LOGS CONSOLE (" + logs.length + ") ===");
for (const l of logs.slice(0, 40)) console.log(l);

chrome.kill();
process.exit(0);
