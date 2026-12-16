// ═══ AUDIT HIS — vérification des failles de logique corrigées ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount, cloturerGueri } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT HIS (failles de logique)");
await runWizard(b, { mode: 'polyclinic' });

// ── 1. Remboursement ne rétrograde PAS un dossier traité ──
await admettre(b, "HIS-Refund", 40, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "HIS-Refund");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("HIS-Refund"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Consultation simple — clôture");
await cloturerGueri(b);
// Le patient est traité ; la consultation payée figure dans l'historique des paiements → rembourser
await b.nav("/caisse"); await b.waitText("Facturations en Attente", 8000); await b.sleep(500);
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('HIS-Refund')); const btn=li?[...li.querySelectorAll('button')].find(x=>x.textContent.trim()==='Rembourser'):null; if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(1000);
const refundedPatient = await b.getPat("HIS-Refund");
step("HIS-1", "Remboursement sur dossier traité → statut conservé (pas de rétrogradation)", refundedPatient?.status === 'treated', `statut=${refundedPatient?.status}`);

// ── 2. exam_direct : un ordre ANNULÉ ne bloque plus l'auto-clôture ──
await admettre(b, "HIS-Direct2", 50, null, 'exam_direct',
  `(() => { const ls=[...document.querySelectorAll('label')]; ls.find(l=>l.textContent.includes('NFS'))?.querySelector('input')?.click(); ls.find(l=>l.textContent.includes('Glycémie'))?.querySelector('input')?.click(); return 1; })()`);
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "HIS-Direct2");
// Annuler l'un des deux ordres via la caisse ? Les ordres payés ne sont pas annulables → passer par le médecin ? Non : le cas « annulé » survient via refund→pending→cancel.
// Simplification : rembourser (ordres → pending), puis annuler l'un via le médecin est impossible (patient non consulté).
// Vérification directe : simuler un ordre annulé en local puis exécuter l'autre au labo.
const direct2 = await b.getPat("HIS-Direct2");
const directOrders = direct2 ? await b.getOrders(direct2.id) : [];
const firstOrder = directOrders[0];
await b.evalP(`(() => { const o=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')); const x=o.find(od=>od.id===${JSON.stringify(firstOrder?.id)}); x.status='cancelled'; localStorage.setItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders', JSON.stringify(o)); return 1; })()`);
await createAccount(b, "Technicien Laboratoire", "HIS-Labo", "demo1234");
await b.nav("/labo"); await b.waitText("Laboratoire", 8000); await b.sleep(600);
await b.clickBtn("Saisir les résultats"); await b.sleep(600);
// Refonte flux (ISO 15189) : le paramètre se choisit dans le CATALOGUE —
// unité, référence et flag viennent automatiquement du référentiel
// Refonte flux (ISO 15189) : la ligne préremplie porte 'NFS' (libre) —
// saisir 'Hémoglobine' déclenche l'auto-fill unité/référence du catalogue
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Paramètre libre')`, "Hémoglobine");
await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "13");
await b.sleep(200);
await b.clickBtn("Signer & Transmettre"); await b.sleep(1000);
const direct2After = await b.getPat("HIS-Direct2");
step("HIS-2", "exam_direct : ordre annulé → auto-clôture dès le dernier ordre vivant exécuté", direct2After?.status === 'treated', `statut=${direct2After?.status}`);

// ── 3. Merge : aucun orphelin (RDV, lit, bébé) ──
await loginAs(b, "Dr Test Admin", "admin2024");
// Patient A : RDV + hospitalisation (lit) + bébé lié
await admettre(b, "HIS-MergeA", 30, 'gynecologie');
await payer(b, "HIS-MergeA");
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
const mergeAId = (await b.getPat("HIS-MergeA"))?.id;
await b.evalP(`(() => { const sel=document.getElementById('appt-patient'); if(sel && ${JSON.stringify(mergeAId)}){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, ${JSON.stringify(mergeAId)}); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const sel=document.getElementById('appt-service'); if(sel){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel,'gynecologie'); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-date'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'2027-06-01'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-time'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'08:00'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.clickBtn("Planifier"); await b.sleep(500);
// Bébé lié à HIS-MergeA
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/gyneco"); await b.sleep(600);
await b.selCard("HIS-MergeA"); await b.sleep(600);
await b.clickBtn("Nouvelle Consultation"); await b.sleep(400);
await b.evalP(`(() => { const t=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Accouchement')); if(t){t.click(); return 1;} return 0; })()`);
await b.sleep(400);
await b.evalP(`(() => { const labels=[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Date/Heure Naissance')); const inp=labels?.closest('div')?.querySelector('input'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'2027-06-02T08:00'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(300);
await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].find(x=>x.placeholder==='Nom du bébé'); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'BEBE MergeA'); i.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Créer le dossier"); await b.sleep(900);
// Hospitaliser MergeA (lit)
await b.nav("/doctor"); await b.sleep(500);
await b.selCard("HIS-MergeA"); await b.sleep(500);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Surveillance — hospitalisation");
await b.evalP(`(() => { const cb=[...document.querySelectorAll('input[type=checkbox]')].find(c=>c.closest('label')&&c.closest('label').textContent.includes('Hospitaliser le patient')); if(cb){cb.click(); return 1;} return 0; })()`);
await b.sleep(300);
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1200);
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
console.log("DBG hospitalisés:", await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).filter(p=>p.status==='hospitalized').map(p=>p.name).join(',') || 'AUCUN'`));
const bedPatSet = await b.evalP(`(() => { const s=document.getElementById('bed-patient'); if(s && [...s.options].some(o=>o.value)){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 'SET';} return 'NO BED-PATIENT OPTIONS'; })()`);
await b.evalP(`(() => { const s=document.getElementById('bed-target'); if(s && [...s.options].some(o=>o.value)){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Affecter"); await b.sleep(600);
if (bedPatSet !== 'SET') console.log("DBG bed-patient:", bedPatSet);
// Patient B : doublon à fusionner
await admettre(b, "HIS-MergeB", 30, 'gynecologie');
// Fusionner B → A
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/settings"); await b.waitText("Fusion de dossiers", 8000); await b.sleep(500);
const mergeA = (await b.getPat("HIS-MergeA"))?.id;
const mergeB = (await b.getPat("HIS-MergeB"))?.id;
await b.evalP(`(() => { const k=document.getElementById('merge-keep'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(k, ${JSON.stringify(mergeA)}); k.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const d=document.getElementById('merge-dup'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(d, ${JSON.stringify(mergeB)}); d.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.clickBtn("Fusionner"); await b.sleep(500);
await b.clickBtn("Fusionner définitivement"); await b.sleep(1000);
// Vérifier : RDV rattaché, lit pointe vers A, bébé re-lié à A, B supprimé
const mergeCheck = await b.evalP(`(() => {
  const pats=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients'));
  const A=pats.find(p=>p.id===${JSON.stringify(mergeA)});
  const appts=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'appointments')).filter(a=>a.patientId===A.id).length;
  const beds=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'beds')).filter(b=>b.patientId===A.id).length;
  const baby=pats.find(p=>p.name==='BEBE MergeA');
  const orphan = pats.some(p=>p.linkedPatientId===${JSON.stringify(mergeB)});
  return JSON.stringify({appts, beds, babyLinkedToA: baby?.linkedPatientId===A.id, orphan});
})()`);
step("HIS-3", "Merge : RDV + lit + bébé rattachés au dossier conservé (zéro orphelin)", mergeCheck.includes('"appts":1') && mergeCheck.includes('"beds":1') && mergeCheck.includes('"babyLinkedToA":true') && mergeCheck.includes('"orphan":false'), mergeCheck);

// ── 4. Décès : les ordres non réglés du patient décédé sont annulés + audit ──
await admettre(b, "HIS-Deces", 70, 'gynecologie');
await payer(b, "HIS-Deces");
await b.nav("/gyneco"); await b.waitText("File Gynécologie", 8000); await b.sleep(600);
await b.selCard("HIS-Deces"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Ordonnance"); await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Paracétamol 500mg");
await b.sleep(200);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(700);
await b.clickBtn("Annuler"); await b.sleep(300);
// Déclarer le décès (prompts mockés) — patiente toujours sélectionnée
await b.evalP(`window.prompt = () => 'maternel'; window.alert = () => {}; window.confirm = () => true; 'mocked'`);
await b.clickBtn("Déclarer le décès"); await b.sleep(900);
const decCheck = await b.evalP(`(() => {
  const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.name==='HIS-Deces');
  const orders=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).filter(o=>o.patientId===p.id).map(o=>o.status);
  return JSON.stringify({status: p.status, orders, audit: JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'audit')||'[]').some(a=>a.action==='décès')});
})()`);
step("HIS-4", "Décès → statut deceased + ordres pending annulés + entrée piste d'audit", decCheck.includes('"status":"deceased"') && !decCheck.includes('"pending"') && decCheck.includes('"audit":true'), decCheck.slice(0, 120));

// ── 5. Piste d'audit : paiements et remboursements journalisés ──
const auditCount = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'audit')||'[]').map(a=>a.action).join(',')`);
step("HIS-5", "Piste d'audit : paiement + remboursement + décès + fusion journalisés", auditCount.includes('paiement') && auditCount.includes('remboursement') && auditCount.includes('décès') && auditCount.includes('fusion'), auditCount.slice(0, 100));

// ── 6. Dictée pharmacie : prix catalogue (plus 0 FG) ──
await loginAs(b, "Dr Test Admin", "admin2024");
await admettre(b, "HIS-Dictee", 45, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "HIS-Dictee");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("HIS-Dictee"); await b.sleep(600);
await b.clickBtn("Dicter"); await b.sleep(700);
await b.evalP(`(() => { const t=[...document.querySelectorAll('textarea')].find(x=>x.placeholder && x.placeholder.includes('dictée apparaîtra')); if(t){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(t,'Je prescris du paracétamol 1000 milligrammes matin et soir pendant 5 jours. Diagnostic : céphalées.'); t.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Analyser la dictée");
let applied = false;
const t0 = Date.now();
while (Date.now() - t0 < 45000) {
  if (await b.evalP(`document.body.innerText.includes('Appliquer')`).catch(() => false)) { applied = true; break; }
  await sleep(400);
}
if (applied) {
  await b.clickBtn("Appliquer"); await b.sleep(1200);
  const dicOrder = (await b.getOrders((await b.getPat("HIS-Dictee")).id)).find(o => o.type === 'pharmacy');
  // Audit HIS : l'ordonnance dictée est facturée au CATALOGUE (> 0 FG quand le
// médicament est reconnu) — le nondéterminisme de l'IA interdit une valeur exacte.
const dicDetails = dicOrder?.details ?? '';
const recognized = dicOrder?.fee > 0 && dicDetails.toLowerCase().includes('paracétamol');
step("HIS-6", "Ordonnance dictée facturée au catalogue (plus 0 FG)", Boolean(dicOrder) && recognized, `fee=${dicOrder?.fee}`);
} else {
  step("HIS-6", "Ordonnance dictée facturée au catalogue", false, "dictée IA non appliquée (réseau)");
}

// ── 7. RDV : conflit de créneau bloqué ──
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
await b.evalP(`(() => { const sel=document.getElementById('appt-patient'); if(sel){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, [...sel.options].find(o=>o.value).value); sel.dispatchEvent(new Event('change',{bubbles:true}));} return 1; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-date'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'2027-06-01'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-time'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'08:00'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const sel=document.getElementById('appt-service'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel,'gynecologie'); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.clickBtn("Planifier"); await b.sleep(500);
step("HIS-7", "RDV : conflit même créneau+service bloqué", await b.evalP(`document.body.innerText.includes('Conflit : un rendez-vous existe déjà')`));
// Badge retard : créer un RDV à une date passée puis vérifier le badge
await b.evalP(`(() => { const sel=document.getElementById('appt-patient'); const opts=[...sel.options].filter(o=>o.value); if(sel && opts.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, opts[0].value); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const sel=document.getElementById('appt-service'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel,'chirurgie'); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-date'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'2026-01-01'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { const el=document.getElementById('appt-time'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(el,'07:00'); el.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.clickBtn("Planifier"); await b.sleep(500);
const lateBadge = await b.evalP(`document.body.innerText.includes('En retard')`);
step("HIS-8", "RDV passé non honoré → badge « En retard »", lateBadge);

// ── 8. Labo : valeurs critiques (Hb 6) ──
await loginAs(b, "HIS-Labo", "demo1234");
await b.nav("/labo"); await b.sleep(600);
// Créer un bon labo payé pour HIS-Dictee avec Hb 6
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(600);
// HIS-Dictee est traité — prescrire via un nouveau patient
await admettre(b, "HIS-Lab2", 35, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "HIS-Lab2");
await b.nav("/doctor"); await b.sleep(500);
await b.selCard("HIS-Lab2"); await b.sleep(500);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Bon Biologie"); await b.sleep(500);
await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(700);
// PAS de « Annuler » ici : la modale se ferme seule — sinon on annule le bon fraîchement créé
await b.nav("/caisse"); await b.sleep(600);
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('HIS-Lab2')); if(li){li.click(); return 1;} return 0; })()`);
await b.sleep(600);
await b.evalP(`(() => { [...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).forEach(l=>l.querySelector('input').click()); return 1; })()`);
await b.clickBtn("Valider le règlement"); await b.sleep(1000);
console.log("DBG ordres Lab2:", await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).filter(o=>o.type==='lab').map(o=>o.status+':'+o.patientId.slice(-6)).join(', ')`));
await loginAs(b, "HIS-Labo", "demo1234");
await b.nav("/labo"); await b.sleep(700);
console.log("DBG file labo:", await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Saisir les résultats'); return btn ? 'BON VISIBLE' : 'FILE VIDE'; })()`));
await b.clickBtn("Saisir les résultats"); await b.sleep(600);
console.log("DBG dialog labo:", await b.evalP(`document.body.innerText.includes('Saisie Professionnelle')`));
// Refonte flux (ISO 15189) : la ligne préremplie porte 'NFS' (champ libre) —
// saisir 'Hémoglobine' déclenche l'auto-fill unité/référence du catalogue
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Paramètre libre')`, "Hémoglobine");
await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "6");
await b.sleep(400);
console.log("DBG rows:", await b.evalP(`JSON.stringify([...document.querySelectorAll('input')].filter(x=>x.placeholder.includes('Hémoglobine')||x.placeholder==='Valeur').map(x=>x.value))`));
const criticalBanner = await b.evalP(`document.body.innerText.includes('Valeurs critiques') && document.body.innerText.includes('critique bas')`);
step("HIS-9", "Labo : Hb 6 → bandeau « Valeurs critiques — notification immédiate »", criticalBanner);
await b.clickBtn("Signer & Transmettre"); await b.sleep(900);

// ── 9. Pharmacie : lots expirés / FEFO ──
// Seed déterministe : un lot expiré + un lot expirant < 30 j. Le state React n'est
// lu qu'au montage du provider — on réécrit localStorage puis on recharge la page
// (pushState ne remonte pas le state, un reload est nécessaire).
await b.evalP(`(() => {
  const st = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock') || '[]');
  const past = new Date(Date.now() - 10*86400000).toISOString().slice(0,10);
  const soon = new Date(Date.now() + 12*86400000).toISOString().slice(0,10);
  st.push({ id:'STK-TEST-EXP', name:'Sérum antitétanique (test)', quantity:5, unit:'flacons', threshold:2, expiry: past });
  st.push({ id:'STK-TEST-SOON', name:'Ocytocine 10 UI (test)', quantity:8, unit:'ampoules', threshold:3, expiry: soon });
  localStorage.setItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock', JSON.stringify(st));
  setTimeout(() => location.reload(), 0);
  return 1;
})()`);
await b.sleep(2500);
await createAccount(b, "Pharmacien", "HIS-Pharma", "demo1234");
await b.nav("/pharmacie"); await b.waitText("Pharmacie", 8000); await b.sleep(700);
const expiredBanner = await b.evalP(`document.body.innerText.includes('EXPIRÉ(S)')`);
const fefoBanner = await b.evalP(`document.body.innerText.includes('FEFO')`);
step("HIS-10", "Pharmacie : alertes lots expirés + FEFO (< 30 j)", expiredBanner && fefoBanner, `expiré=${expiredBanner}, fefo=${fefoBanner}`);

bilan();
b.chrome.kill();
process.exit(0);
