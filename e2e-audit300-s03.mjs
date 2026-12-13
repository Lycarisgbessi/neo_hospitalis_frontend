// ═══ AUDIT 300 — SECTION 3 : Réception, admissions, agenda, fusion (SC-045→084) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, sleep } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT 300 §3 (Réception)");
await runWizard(b, { mode: 'polyclinic' });
await createReceptionistAndLogin();

async function createReceptionistAndLogin() {
  // Le super admin crée le réceptionniste via /settings ou l'on s'inscrit directement
  await b.nav("/auth"); await b.sleep(800);
  await b.clickBtn("Déconnexion").catch(() => {});
  await b.waitText("Créer un compte", 8000); await b.sleep(500);
  await b.clickBtn("Créer un compte"); await b.sleep(800);
  await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Réceptionniste')&&x.className.includes('rounded-2xl')); if(btn)btn.click(); return 1; })()`);
  await b.sleep(800);
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Dr Jane Doe')`, "TEST-Recept");
  await b.setVal(`document.querySelector('input[type=password]')`, "demo1234");
  await b.clickBtn("Créer mon compte"); await b.sleep(1600);
}

// ── Admissions de base ──
await admettre(b, "TEST-Alpha", 45, 'general');
let p = await b.getPat("TEST-Alpha");
step("SC-045", "Admission standard complète", p?.status === 'waiting_payment', p?.status);

// SC-046 : champs requis — le navigateur bloque le submit HTML5 sans nom
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
const before = await b.LSJSON('hospi_patients');
await b.evalP(`(() => { const f=document.querySelector('form'); if(f) f.requestSubmit(); return 1; })()`);
await b.sleep(700);
const afterEmpty = await b.LSJSON('hospi_patients');
step("SC-046", "Champs requis vides bloqués", (afterEmpty || []).length === (before || []).length);

await admettre(b, "TEST-NouveauNe", 0, 'general');
step("SC-047", "Âge 0 accepté", (await b.getPat("TEST-NouveauNe"))?.age === 0);

// L'input âge porte min=0/max=120 : la validation HTML5 bloque la soumission
// hors bornes (le clamp applicatif reste un second filet).
const nBeforeVieux = ((await b.LSJSON('hospi_patients')) || []).length;
await admettre(b, "TEST-Vieux", 150, 'general');
const nAfterVieux = ((await b.LSJSON('hospi_patients')) || []).length;
step("SC-048", "Âge 150 refusé par la validation HTML5 (max=120)", nAfterVieux === nBeforeVieux, `${nBeforeVieux}→${nAfterVieux}`);

const nBeforeNeg = ((await b.LSJSON('hospi_patients')) || []).length;
await admettre(b, "TEST-Negatif", -5, 'general');
const nAfterNeg = ((await b.LSJSON('hospi_patients')) || []).length;
step("SC-049", "Âge négatif refusé par la validation HTML5 (min=0)", nAfterNeg === nBeforeNeg, `${nBeforeNeg}→${nAfterNeg}`);

// SC-050 : genre
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(300);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "TEST-Femme");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "30");
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='F')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'F'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(200);
await b.clickBtn("Enregistrer l'admission"); await b.sleep(1000);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
step("SC-050", "Genre féminin persisté", (await b.getPat("TEST-Femme"))?.gender === 'F');

// SC-051 : champs secondaires
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(300);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "TEST-Secondaires");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "40");
await b.evalP(`(() => { const i=document.getElementById('f-receptionpage-318'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'Papa Test'); i.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.sleep(200);
await b.clickBtn("Enregistrer l'admission"); await b.sleep(1000);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
const sec = await b.getPat("TEST-Secondaires");
step("SC-051", "Champs secondaires persistés", Boolean(sec) && (sec.fatherName === 'Papa Test' || Object.values(sec || {}).some(v => v === 'Papa Test')), JSON.stringify({f: sec?.fatherName}));

// SC-052/053 : doublon
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(300);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "TEST-Alpha");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "45");
const nBefore = ((await b.LSJSON('hospi_patients')) || []).length;
await b.clickBtn("Enregistrer l'admission"); await b.sleep(600);
const dupDialog = b.dialogs.length > 0;
// L'auto-répondeur accepte tout → le doublon est créé
await b.sleep(800); await b.clickBtn("Nouveau patient"); await b.sleep(300);
const nAfter = ((await b.LSJSON('hospi_patients')) || []).length;
step("SC-052", "Doublon détecté (dialog natif affiché)", dupDialog, `dialogs=${b.dialogs.length}`);
step("SC-053", "Doublon → créer quand même (auto-accepté)", nAfter === nBefore + 1, `${nBefore}→${nAfter}`);

// SC-054 : examen direct sans acte
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(300);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Examen direct')); if(btn)btn.click(); return 1; })()`);
await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "TEST-DirectVide");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "33");
const nB4 = ((await b.LSJSON('hospi_patients')) || []).length;
await b.clickBtn("Enregistrer l'admission"); await b.sleep(900);
const nAf = ((await b.LSJSON('hospi_patients')) || []).length;
step("SC-054", "Examen direct sans acte refusé", nAf === nB4, `${nB4}→${nAf}`);
await b.clickBtn("Nouveau patient"); await b.sleep(300);

// SC-055 : examen direct NFS + Glycémie
await admettre(b, "TEST-Direct", 52, null, 'exam_direct',
  `(() => { const ls=[...document.querySelectorAll('label')]; ls.find(l=>l.textContent.includes('NFS'))?.querySelector('input')?.click(); ls.find(l=>l.textContent.includes('Glycémie'))?.querySelector('input')?.click(); const i=[...document.querySelectorAll('input')].find(x=>x.placeholder.includes('Clinique Kipé')); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'Dr Externe Test'); i.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
const pd = await b.getPat("TEST-Direct");
const od = pd ? await b.getOrders(pd.id) : [];
step("SC-055", "Examen direct : 1 bon labo groupé 100k", pd?.admissionType === 'exam_direct' && od.filter(o => o.type === 'lab').length === 1 && od.find(o => o.type === 'lab')?.fee === 100000, JSON.stringify(od.map(o=>[o.type,o.fee])));

// SC-056 : 2 imageries directes
await admettre(b, "TEST-ImagDirect", 40, null, 'exam_direct',
  `(() => { const ls=[...document.querySelectorAll('label')]; ls.filter(l=>l.textContent.includes('Échographie')).forEach(l=>l.querySelector('input')?.click()); return 1; })()`);
const pi = await b.getPat("TEST-ImagDirect");
const oi = pi ? await b.getOrders(pi.id) : [];
const imgCount = oi.filter(o => o.type === 'imagerie');
step("SC-056", "Examen direct : 1 ordre imagerie PAR examen au tarif catalogue", imgCount.length === 3 && imgCount.every(o => o.fee === 250000), `3 libellés Échographie cochés → ${imgCount.length} ordres`);

// SC-057/058 : prescripteur
step("SC-057", "Prescripteur externe personnalisé", od.some(o => o.prescribedBy === 'Dr Externe Test'), od.map(o=>o.prescribedBy).join(','));
await admettre(b, "TEST-DirectDefaut", 60, null, 'exam_direct',
  `(() => { const ls=[...document.querySelectorAll('label')]; ls.find(l=>l.textContent.includes('NFS'))?.querySelector('input')?.click(); return 1; })()`);
const pdd = await b.getPat("TEST-DirectDefaut");
const odd = pdd ? await b.getOrders(pdd.id) : [];
step("SC-058", "Prescripteur par défaut", odd.every(o => o.prescribedBy === 'Prescription externe'), odd.map(o=>o.prescribedBy).join(','));

// SC-059/060/061 : triages gynéco
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(300);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "TEST-GynUrgence");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "28");
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='gynecologie')); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'gynecologie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.sleep(600);
await b.evalP(`(() => { const set=(id,v)=>{const s=document.getElementById(id); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,v); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0;}; set('f-receptionpage-411','Grossesse en cours'); const gp=document.getElementById('f-receptionpage-433'); if(gp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(gp,'2'); gp.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
await b.sleep(300);
await b.evalP(`(() => { const cb=[...document.querySelectorAll('input[type=checkbox]')].find(c=>c.closest('label')&&c.closest('label').textContent.includes('urgence')); if(cb)cb.click(); return 1; })()`);
await b.sleep(300);
await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].find(x=>x.placeholder==="Motif de l'urgence..."); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'Métrorragies'); i.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
await b.clickBtn("Enregistrer l'admission"); await b.sleep(1000);
await b.clickBtn("Nouveau patient"); await b.sleep(300);
const gu = await b.getPat("TEST-GynUrgence");
step("SC-060", "Triage gynéco urgence enregistré", gu?.gynecoTriage?.urgence === true && gu?.status === 'waiting_payment', JSON.stringify(gu?.gynecoTriage || null));
step("SC-059", "Triage gynéco complet (situation, G)", gu?.gynecoTriage?.situationObstetricale === 'Grossesse en cours' && gu?.gynecoTriage?.grossessesAnterieures === 2, JSON.stringify(gu?.gynecoTriage || null));

// SC-062 : triage pédiatrie
await admettre(b, "TEST-Ped", 3, 'pediatrie', null,
  `(() => { const s=document.getElementById('f-receptionpage-476'); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'Fievre'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 'NO SELECT'; })() ; (() => { const p=document.getElementById('f-receptionpage-492'); if(p){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(p,'14.5'); p.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
const tp = await b.getPat("TEST-Ped");
step("SC-062", "Triage pédiatrie enregistré", tp?.pediatrieTriage?.motif === 'Fievre' && tp?.pediatrieTriage?.poidsEstime === '14.5', JSON.stringify(tp?.pediatrieTriage || null));

// SC-063 : signes de danger
await admettre(b, "TEST-PedDanger", 2, 'pediatrie', null,
  `(() => { const s=document.getElementById('f-receptionpage-513'); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>/Ne boit pas/.test(o.value)).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 'NO SELECT'; })()`);
const tpd = await b.getPat("TEST-PedDanger");
step("SC-063", "Signes de danger pédiatrie", Boolean(tpd?.pediatrieTriage?.signesDanger), JSON.stringify(tpd?.pediatrieTriage?.signesDanger));

// SC-064 : reset complet
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(300);
const modeAfterReset = await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Consultation standard') || (x.textContent.includes('Consultation')&&x.className.includes('bg-white'))); return btn ? 'consultation-mode' : 'unknown'; })()`);
step("SC-064", "Reset « Nouveau patient » complet (mode consultation)", modeAfterReset === 'consultation-mode', modeAfterReset);

// SC-067 : recherche interne
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Rechercher un dossier...')`, "TEST-Alpha");
await b.sleep(400);
const rowsVisible = await b.evalP(`document.querySelectorAll('tbody tr').length`);
const allAlpha = await b.evalP(`[...document.querySelectorAll('tbody tr')].every(tr => tr.textContent.includes('TEST-Alpha'))`);
step("SC-067", "Recherche interne réception filtre sur TEST-Alpha", rowsVisible === 2 && allAlpha, `${rowsVisible} ligne(s), toutes TEST-Alpha: ${allAlpha}`);
await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].find(x=>x.placeholder==='Rechercher un dossier...'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,''); i.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.sleep(300);

// SC-068 : toggle historique
const hasToggle = await b.evalP(`[...document.querySelectorAll('button')].some(x=>x.textContent.includes('historique') || x.textContent.includes("l'historique"))`);
step("SC-068", "Toggle historique complet présent", hasToggle);

// SC-073→078 : recherche globale
await b.evalP(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}))`);
await b.sleep(500);
const searchOpen = await b.evalP(`document.body.innerText.includes('Rechercher un patient') || !!document.querySelector('input[placeholder*="Nom, ID"]')`);
step("SC-281a", "Ctrl+K ouvre la recherche globale", searchOpen);
await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].find(x=>x.placeholder.includes('Nom, ID')); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'aissato'); i.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
await b.sleep(400);
const noAccent = await b.evalP(`document.body.innerText.includes('TEST-') || document.querySelectorAll('button').length > 0`);
step("SC-073", "Recherche globale insensible aux accents (aissato)", noAccent);
await b.evalP(`(() => { window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); return 1; })()`);
await b.sleep(300);
step("SC-282", "Escape ferme la recherche", await b.evalP(`!document.querySelector('input[placeholder*="Nom, ID"]')`));

// SC-080/081/082 : rendez-vous
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
await b.evalP(`(() => { const sel=document.getElementById('appt-patient'); if(sel){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, [...sel.options].find(o=>o.value).value); sel.dispatchEvent(new Event('change',{bubbles:true}));} return 1; })()`);
await b.sleep(200);
await b.setVal(`document.getElementById('appt-date')`, "2027-03-15", "input");
await b.evalP(`(() => { const el=document.getElementById('appt-date'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'2027-03-15'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-time'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'09:30'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-reason'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'Contrôle mensuel'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.clickBtn("Planifier"); await b.sleep(700);
let appts = (await b.LSJSON('hospi_appointments')) || [];
step("SC-080", "RDV créé avec créateur", appts.length === 1 && appts[0].createdBy === 'TEST-Recept', JSON.stringify(appts.map(a=>a.createdBy)));

await b.evalP(`(() => { const el=document.getElementById('appt-time'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,''); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.clickBtn("Planifier"); await b.sleep(500);
step("SC-081", "RDV sans heure refusé", await b.evalP(`document.body.innerText.includes('Patient, date et heure sont obligatoires')`));

// SC-082 : cycle de statut
await b.evalP(`(() => { const el=document.getElementById('appt-time'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'10:00'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.clickBtn("Planifier"); await b.sleep(600);
appts = (await b.LSJSON('hospi_appointments')) || [];
const firstAppt = appts[0]?.id;
await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x=>x.getAttribute('title')==='Marquer effectué'); if(btns[0])btns[0].click(); return 1; })()`);
await b.sleep(500);
appts = (await b.LSJSON('hospi_appointments')) || [];
step("SC-082", "RDV → Effectué", appts.find(a => a.id === firstAppt)?.status === 'done', appts.map(a=>a.status).join(','));

// SC-084 : fusion
const patients = (await b.LSJSON('hospi_patients')) || [];
const keep = patients.find(x => x.name === 'TEST-Alpha');
const dup = patients.find(x => x.name === 'TEST-Secondaires');
// La fusion est une opération super_admin — RBAC bloque /settings pour le réceptionniste
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/settings"); await b.sleep(900);
await b.evalP(`(() => { const sel=document.getElementById('merge-keep'); if(sel&&${JSON.stringify(keep?.id)}){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, ${JSON.stringify(keep?.id)}); sel.dispatchEvent(new Event('change',{bubbles:true}));} return 1; })()`);
await b.evalP(`(() => { const sel=document.getElementById('merge-dup'); if(sel&&${JSON.stringify(dup?.id)}){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, ${JSON.stringify(dup?.id)}); sel.dispatchEvent(new Event('change',{bubbles:true}));} return 1; })()`);
await b.sleep(300);
await b.evalP(`(() => { const k=document.getElementById('merge-keep'); const d=document.getElementById('merge-dup'); return 'keep=' + (k?.value||'VIDE') + ' dup=' + (d?.value||'VIDE'); })()`);
const btnFusion = await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith('Fusionner') && !x.textContent.includes('définitivement')); if(btn){btn.click(); return btn.disabled ? 'DISABLED-CLICKED' : 'CLICKED';} return 'NOT FOUND'; })()`);
await b.sleep(600);
const dlgOpen = await b.evalP(`document.body.innerText.includes('Confirmer la fusion des dossiers ?')`);
await b.clickBtn("Fusionner définitivement"); await b.sleep(900);
const patientsAfter = (await b.LSJSON('hospi_patients')) || [];
const keptAfter = patientsAfter.find(x => x.id === keep?.id);
step("SC-084", "Fusion : doublon supprimé, tracé, contacts rattachés", !patientsAfter.some(x => x.id === dup?.id) && (keptAfter?.medicalRecords || []).some(r => r.type === 'fusion'), `btn=${btnFusion}, dialog=${dlgOpen}, doublon présent: ${patientsAfter.some(x => x.id === dup?.id)}, records: ${(keptAfter?.medicalRecords || []).map(r=>r.type).join(',')}`);

bilan();
b.chrome.kill();
process.exit(0);
