// ═══ AUDIT P1 — Épisodes de grossesse + calendrier OMS 8 contacts ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, cloturerGueri } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT P1 (épisodes + 8 contacts)");
await runWizard(b, { mode: 'polyclinic' });

// ── CPN1 → auto-open épisode ──
await admettre(b, "P1-Alpha", 28, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "P1-Alpha");
await b.nav("/gyneco"); await b.waitText("File Gynécologie", 8000); await b.sleep(600);
await b.selCard("P1-Alpha"); await b.sleep(700);
await b.clickBtn("Consul. Prénatale (CPN)"); await b.sleep(400);
// Remplir CPN1 : typeCpn, DDR (→ DPA auto), SA
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.value && x.value.includes('CPN 1')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'CPN 1 (avant 12 SA)'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(200);
await b.evalP(`(() => { const labels=[...document.querySelectorAll('label')].find(l=>l.textContent.trim()==='DDR'); const inp=labels?.closest('div')?.querySelector('input[type=date]'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'2026-09-20'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(300);
await b.evalP(`(() => { const labels=[...document.querySelectorAll('label')].find(l=>l.textContent.includes('SA Actuel')); const inp=labels?.closest('div')?.querySelector('input'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'12 SA'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(200);
// Clôturer la CPN1
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Grossesse évolutive — CPN 1 à 12 SA");
await cloturerGueri(b); await b.sleep(1000);
const episode = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pregnancies')||'[]').find(e=>e.status==='active')`);
step("P1-1", "CPN1 → épisode de grossesse auto-ouvert (status active)", Boolean(episode) && episode?.status === 'active', episode?.id ?? 'aucun');
step("P1-2", "DPA enregistrée dans l'épisode", Boolean(episode?.dpa), episode?.dpa ?? '—');
// La DPA doit être calculée depuis la DDR 2026-09-20 → 2027-06-27
step("P1-3", "DPA auto depuis la DDR (2026-09-20 → 2027-06-27)", episode?.dpa === '2027-06-27', episode?.dpa ?? '');

// ── Calendrier 8 contacts visible dans la CPN suivante ──
await b.nav("/gyneco"); await b.sleep(600);
await b.selCard("P1-Alpha"); await b.sleep(700);
await b.clickBtn("Nouvelle Consultation"); await b.sleep(500);
await b.clickBtn("Consul. Prénatale (CPN)"); await b.sleep(400);
const calShown = await b.evalP(`document.body.innerText.includes('Calendrier OMS 2016 — 8 contacts')`);
step("P1-4", "Calendrier OMS 8 contacts affiché dans la CPN", calShown);
const counter = await b.evalP(`(() => { const m=document.body.innerText.match(/(\\d+)\\/8 contacts/); return m ? m[1] : 'NF'; })()`);
step("P1-5", "Compteur X/8 contacts (1/8 après CPN1)", counter === '1', counter);
const contact1Done = await b.evalP(`document.body.innerText.includes('Honorée')`);
step("P1-6", "Contact 1 marqué « Honorée »", contact1Done);
const contact2Upcoming = await b.evalP(`document.body.innerText.includes('À venir')`);
step("P1-7", "Contacts 2-8 marqués « À venir »", contact2Upcoming);

// ── Bandeau épisode dans l'en-tête ──
const banner = await b.evalP(`document.body.innerText.includes('Épisode de grossesse actif')`);
step("P1-8", "Bandeau « Épisode de grossesse actif » dans l'en-tête", banner);

// ── Plan de naissance ──
await b.setVal(`[...document.querySelectorAll('input')].find(i=>i.placeholder && i.placeholder.includes('Lieu souhaité'))`, "Maternité GO-Test");
await b.setVal(`[...document.querySelectorAll('input')].find(i=>i.placeholder && i.placeholder.includes('Transport'))`, "Taxi appelé par la famille");
await b.clickBtn("Enregistrer le plan"); await b.sleep(600);
const planSaved = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pregnancies')).find(e=>e.status==='active')?.birthPlan?.lieu`);
step("P1-9", "Plan de naissance enregistré dans l'épisode", planSaved === 'Maternité GO-Test', planSaved ?? '—');

// ── PDLV : épisode actif ancien simulé ──
await b.evalP(`(() => { const e=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pregnancies')); const ep=e.find(x=>x.status==='active'); ep.openedAt=new Date(Date.now()-90*86400000).toISOString(); ep.dpa=new Date(Date.now()-30*86400000).toISOString(); localStorage.setItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pregnancies',JSON.stringify(e)); return 1; })()`);
await b.evalP(`location.reload()`);
await b.sleep(1600);
await b.waitText("File Gynécologie", 8000);
const pdlv = await b.evalP(`document.body.innerText.includes('Perdues de vue')`);
step("P1-10", "Carte « Perdues de vue » visible (épisode ancien simulé)", pdlv);
const pdlvName = await b.evalP(`document.body.innerText.includes('P1-Alpha')`);
step("P1-11", "Patient en PDLV listé", pdlvName);

// ── Accouchement → épisode clôturé avec issue accouchement ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/gyneco"); await b.sleep(600);
await b.selCard("P1-Alpha"); await b.sleep(700);
await b.clickBtn("Nouvelle Consultation"); await b.sleep(500);
await b.clickBtn("Accouchement"); await b.sleep(400);
await b.evalP(`(() => { const labels=[...document.querySelectorAll('label')].find(l=>l.textContent.includes("Mode d'Accouch")); const sel=labels?.closest('div')?.querySelector('select'); if(sel){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel,'Voie Basse Spontanée'); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Accouchement voie basse — fille 3200g Apgar 9/10");
await cloturerGueri(b); await b.sleep(1000);
const epClosed = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pregnancies')).find(e=>e.patientId===JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='P1-Alpha')?.id)?.issue`);
step("P1-12", "Accouchement → épisode clôturé avec issue « accouchement »", epClosed === 'accouchement', epClosed ?? '');
const epRecord = await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.name==='P1-Alpha'); return (p?.medicalRecords||[]).some(r=>r.type==='episode_grossesse'); })()`);
step("P1-13", "Clôture d'épisode archivée au dossier (type 'episode_grossesse')", epRecord === true);

// ── Audit ──
const auditActions = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'audit')||'[]').map(a=>a.action).join(',')`);
step("P1-14", "Piste d'audit : grossesse ouverte + clôturée", auditActions.includes('grossesse'), auditActions.slice(0, 120));

// ── Deuxième grossesse : même patiente, épisode #2 ──
await admettre(b, "P1-Alpha", 29, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "P1-Alpha");
await b.nav("/gyneco"); await b.sleep(600);
await b.selCard("P1-Alpha"); await b.sleep(700);
await b.clickBtn("Nouvelle Consultation"); await b.sleep(500);
await b.clickBtn("Consul. Prénatale (CPN)"); await b.sleep(400);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.value && x.value.includes('CPN 1')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'CPN 1 (avant 12 SA)'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Nouvelle grossesse — CPN 1");
await cloturerGueri(b); await b.sleep(1000);
const ep2 = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pregnancies')||'[]').filter(e=>e.patientId===JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='P1-Alpha')?.id).length`);
step("P1-15", "Grossesse suivante → nouvel épisode (2 épisodes pour la même patiente)", ep2 === 2, String(ep2));

bilan();
b.chrome.kill();
process.exit(0);
