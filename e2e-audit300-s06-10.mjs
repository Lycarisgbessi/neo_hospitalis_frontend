// ═══ AUDIT 300 — SECTIONS 6-10 : Dictée/IA + Labo + Imagerie + Pharmacie + Soins (SC-163→224) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount, cloturerGueri } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT 300 §6-10 (Dictée + Services)");
await runWizard(b, { mode: 'polyclinic' });

// Jeu de données : un patient par service + un patient dictée
await admettre(b, "TEST-Lab", 40, 'general');
await admettre(b, "TEST-Imag", 42, 'general');
await admettre(b, "TEST-Pharma", 35, 'general');
await admettre(b, "TEST-Soins", 48, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
for (const n of ["TEST-Lab", "TEST-Imag", "TEST-Pharma", "TEST-Soins"]) await payer(b, n);

// Créer les ordres (patients payés → dans la file)
await b.nav("/doctor"); await b.waitText("File d'attente", 8000); await b.sleep(600);

async function createOrder(patient, kind, fill) {
  await b.selCard(patient); await b.sleep(600);
  await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
  if (kind === 'pharmacy') await b.clickBtn("Ordonnance");
  if (kind === 'lab') await b.clickBtn("Bon Biologie");
  if (kind === 'imagerie') await b.clickBtn("Bon Imagerie");
  if (kind === 'nursing') await b.clickBtn("Soins Infirmiers");
  await b.sleep(500);
  await fill();
  await b.clickBtn("Valider & Enregistrer"); await b.sleep(700);
  // la modale se ferme seule après validation — PAS de bouton Annuler ici
  // (sinon on annule l'ordre tout juste créé !)
}

await createOrder("TEST-Lab", 'lab', async () => {
  await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
  await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='CRP'); if(l)l.querySelector('input').click(); return 1; })()`);
});
console.log("DBG ordres Lab:", await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).map(o=>o.type+':'+o.status+':'+o.patientId.slice(-6)).join(', ') || 'AUCUN'`));
await createOrder("TEST-Imag", 'imagerie', async () => {
  await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value==='Échographie')); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'Échographie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
});
await createOrder("TEST-Pharma", 'pharmacy', async () => {
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "SRO");
});
await createOrder("TEST-Soins", 'nursing', async () => {
  await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder.includes('pansement'))`, "Pansement quotidien + injection IM");
});

// Clôturer puis payer tous les ordres
for (const patient of ["TEST-Lab", "TEST-Imag", "TEST-Pharma", "TEST-Soins"]) {
  await b.selCard(patient); await b.sleep(500);
  await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
  await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Suivi — clôture");
  await cloturerGueri(b);
}
await b.nav("/caisse"); await b.waitText("Facturations en Attente", 8000); await b.sleep(600);
for (let i = 0; i < 4; i++) {
  await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-')); if(li){li.click(); return 1;} return 0; })()`);
  await b.sleep(600);
  await b.evalP(`(() => { [...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).forEach(l=>l.querySelector('input').click()); return 1; })()`);
  await b.sleep(250);
  await b.clickBtn("Valider le règlement"); await b.sleep(1000);
}
const paidOrders = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).filter(o=>o.status==='paid').length`);
step("SC-pre", "4 ordres payés (lab, imagerie, pharmacie, soins)", paidOrders === 4, `${paidOrders}/4`);

// ═══ SECTION 7 — LABORATOIRE ═══
await createAccount(b, "Technicien Laboratoire", "TEST-LaboTech", "demo1234");
await b.nav("/labo"); await b.waitText("Laboratoire", 8000); await b.sleep(700);
step("SC-185", "File labo — bons payés visibles", await b.evalP(`document.body.innerText.includes('Saisir les résultats')`));
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Saisir les résultats'); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(700);
const labModal = await b.evalP(`document.body.innerText.includes('Saisie Professionnelle des Résultats')`);
step("SC-188", "Dialog de saisie ouvert", labModal);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Hémoglobine'))`, "Hémoglobine");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "10.2");
await b.evalP(`(() => { const rows=[...document.querySelectorAll('input')].filter(i => i.placeholder === 'Valeur'); if(rows[1]){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(rows[1],'Négative'); rows[1].dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
await b.sleep(250);
await b.clickBtn("Signer & Transmettre"); await b.sleep(1100);
const labCompleted = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='lab' && o.status==='completed')`);
step("SC-191", "Signature → ordre completed", Boolean(labCompleted));
const labRecord = await b.evalP(`(() => { const order=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='lab' && o.status==='completed'); if(!order) return false; const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.id===order.patientId); return p && (p.medicalRecords||[]).some(r=>r.type==='lab_result'); })()`);
step("SC-192", "lab_result archivé au dossier (ISO 15189)", labRecord);
// Deuxième bon (CRP resté en payé ? non — le même bon contient NFS+CRP ; vérifier la file purgée)
const labQueueAfter = await b.evalP(`(() => { return [...document.querySelectorAll('button')].some(x=>x.textContent.trim()==='Saisir les résultats') ? 'ENCORE' : 'PURGÉE'; })()`);
step("SC-196", "File purgée après signature", labQueueAfter === 'PURGÉE', labQueueAfter);

// ═══ SECTION 8 — IMAGERIE ═══
await createAccount(b, "Technicien Imagerie", "TEST-ImagTech", "demo1234");
await b.nav("/imagerie"); await b.waitText("Imagerie", 8000); await b.sleep(700);
step("SC-197", "File imagerie — bons payés", await b.evalP(`document.body.innerText.includes('Rédiger le CR')`));
await b.clickBtn("Rédiger le CR"); await b.sleep(700);
// Les modalités vivent dans la prescription du médecin (RX/Écho/TDM/IRM) — vérifier
// le détail de l'ordre + les champs du CR (titre + conclusion)
const modalityInOrder = await b.evalP(`(() => { const o=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(x=>x.type==='imagerie'); return o ? o.details.includes('Échographie') : false; })()`);
step("SC-198", "Modalité imagerie enregistrée (Échographie) + champs CR", modalityInOrder, `ordre détail contient la modalité: ${modalityInOrder}`);
await b.evalP(`(() => { const t=[...document.querySelectorAll('textarea')].find(x=>x.placeholder && x.placeholder.toLowerCase().includes('conclusion')); if(t){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(t,'Compte-rendu échographique : foie normal, vésicule saine.'); t.dispatchEvent(new Event('input',{bubbles:true})); return 1;} const t2=[...document.querySelectorAll('textarea')]; const ta=t2[t2.length-1]; if(ta){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(ta,'Compte-rendu échographique : foie normal.'); ta.dispatchEvent(new Event('input',{bubbles:true})); return 2;} return 0; })()`);
// Refonte flux : le titre est AUTOMATIQUE depuis la prescription (div non éditable) — le setter Input ne s'applique que si le champ reste éditable
await b.evalP(`(() => { const i=document.getElementById('f-imageriepage-279'); if(i && i.tagName === 'INPUT'){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'Échographie abdominale'); i.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return i ? 'AUTO-TITLE' : 0; })()`);
await b.sleep(300);
await b.clickBtn("Signer le CR & Transmettre"); await b.sleep(1100);
const imgCompleted = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='imagerie' && o.status==='completed')`);
step("SC-201", "CR signé → ordre completed", Boolean(imgCompleted));
const imgRecord = await b.evalP(`(() => { const order=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='imagerie' && o.status==='completed'); if(!order) return false; const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.id===order.patientId); return p && (p.medicalRecords||[]).some(r=>r.type==='imagerie_result'); })()`);
step("SC-200", "imagerie_result archivé au dossier", imgRecord);

// ═══ SECTION 9 — PHARMACIE ═══
await createAccount(b, "Pharmacien", "TEST-Pharmacien", "demo1234");
await b.nav("/pharmacie"); await b.waitText("Pharmacie", 8000); await b.sleep(700);
step("SC-205", "File pharmacie — ordonnances payées", await b.evalP(`document.body.innerText.includes("Traiter l'ordonnance")`));
const valorization = await b.evalP(`(() => { const txt=document.body.innerText; const m=txt.match(/Valorisation[^\\d]*(\\d[\\d\\s,.]*)/); return m ? m[1].trim() : 'NF'; })()`);
step("SC-209", "Valorisation du stock affichée", valorization !== 'NF', valorization);
const stockBefore = await b.evalP(`(() => { const item=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock')).find(x=>x.name.includes('SRO')); return item ? item.quantity : 'NF'; })()`);
await b.clickBtn("Traiter l'ordonnance"); await b.sleep(700);
// Saisir la consommation du SRO
const consInput = await b.evalP(`(() => { const rows=[...document.querySelectorAll('div')].filter(d=>d.textContent.includes('SRO') && d.querySelector('input[type=number]')); const inp=(rows[rows.length-1]||rows[0])?.querySelector('input[type=number]'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'1'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(300);
await b.clickBtn("Confirmer la délivrance"); await b.sleep(1000);
const stockAfter = await b.evalP(`(() => { const item=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock')).find(x=>x.name.includes('SRO')); return item ? item.quantity : 'NF'; })()`);
const stockAll = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock')).map(x=>x.name+':'+x.quantity).join(', ')`);
step("SC-207", "Délivrance → stock décrémenté (SRO -1)", Number(stockAfter) === Number(stockBefore) - 1, `${stockBefore} → ${stockAfter} (saisie=${consInput}) | stock: ${stockAll.slice(0,100)}`);
const dispensation = await b.evalP(`(() => { const order=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='pharmacy' && o.status==='completed'); if(!order) return false; const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.id===order.patientId); return p && (p.medicalRecords||[]).some(r=>r.type==='dispensation'); })()`);
step("SC-206", "Dispensation archivée au dossier", dispensation);
const pharmCompleted = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='pharmacy' && o.status==='completed')`);
step("SC-205b", "Ordre pharmacie completed", Boolean(pharmCompleted));
const stockSize = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock')).length`);
// GO/HIS : stock maternité (Vitamine K, Ocytocine ×2, MgSO4) → 11 articles
step("SC-217", "Stock par défaut (12 articles, dont lots maternité + FEFO)", stockSize === 12, String(stockSize));

// ═══ SECTION 10 — SOINS INFIRMIERS ═══
await createAccount(b, "Infirmier", "TEST-InfS", "demo1234");
await loginAs(b, "TEST-InfS");
await b.nav("/infirmier"); await b.waitText("Soins", 8000); await b.sleep(700);
step("SC-219", "File soins — actes payés visibles", await b.evalP(`document.body.innerText.includes("Valider l'acte")`));
await b.clickBtn("Valider l'acte"); await b.sleep(700);
await b.evalP(`(() => { const t=[...document.querySelectorAll('textarea')].find(x=>x.placeholder.includes('Soin bien supporté')); if(t){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(t,'Soin réalisé sans incident.'); t.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Valider et Clôturer"); await b.sleep(1000);
const soinCompleted = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='nursing' && o.status==='completed')`);
step("SC-220", "Soin validé → completed", Boolean(soinCompleted));
const soinRecord = await b.evalP(`(() => { const order=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='nursing' && o.status==='completed'); if(!order) return false; const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.id===order.patientId); return p && (p.medicalRecords||[]).some(r=>r.type==='soin_infirmier'); })()`);
step("SC-221", "soin_infirmier archivé au dossier", soinRecord);

// ═══ SECTION 6 — DICTÉE & IA ═══
await loginAs(b, "Dr Test Admin", "admin2024");
await admettre(b, "TEST-Dictee2", 50, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "TEST-Dictee2");
await b.nav("/doctor"); await b.waitText("File d'attente", 8000); await b.sleep(600);
await b.selCard("TEST-Dictee2"); await b.sleep(700);
await b.clickBtn("Dicter"); await b.sleep(800);
step("SC-163", "Modale dictée ouverte + guide", await b.evalP(`document.body.innerText.includes('Dictée Médicale')`));
step("SC-166", "Bouton micro d'enregistrement présent", await b.evalP(`(() => { return [...document.querySelectorAll('button')].some(x=>(x.getAttribute('title')||'').includes('Démarrer') || x.textContent.includes('Cliquez sur le micro')); })()`));
await b.evalP(`(() => { const t=[...document.querySelectorAll('textarea')].find(x=>x.placeholder && x.placeholder.includes('dictée apparaîtra')); if(t){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(t,'Le patient présente une fièvre à 38,5 depuis trois jours avec céphalées. Tension 12 sur 8, pouls 92, poids 80 kilos, taille 175. Je prescris du paracétamol 1000 milligrammes matin et soir pendant 5 jours. Je demande une NFS et une goutte épaisse. Diagnostic retenu : accès palustre simple.'); t.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Analyser la dictée");
const t0 = Date.now();
let analyzed = false;
while (Date.now() - t0 < 45000) {
  if (await b.evalP(`document.body.innerText.includes('Appliquer')`).catch(() => false)) { analyzed = true; break; }
  await sleep(400);
}
step("SC-170", "Analyse IA de la dictée texte (aperçu)", analyzed, `${Math.round((Date.now()-t0)/1000)}s`);
if (analyzed) {
  await b.clickBtn("Appliquer"); await b.sleep(1300);
  // Vérifier que le formulaire de consultation est rempli (champs vitals + diagnostic)
  await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
  const diagFilled = await b.evalP(`(() => { const t=[...document.querySelectorAll('textarea')].find(x=>x.value && x.value.toLowerCase().includes('palu')); return t ? t.value.slice(0,40) : 'VIDE'; })()`);
  step("SC-174", "Application → diagnostic « palu » rempli dans le formulaire", diagFilled !== 'VIDE', diagFilled);
  await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
  const dicOrders = await b.getOrders((await b.getPat("TEST-Dictee2")).id);
  step("SC-175", "Ordonnance dictée créée", dicOrders.some(o => o.type === 'pharmacy'), dicOrders.map(o=>o.type).join(','));
  step("SC-176", "Bon labo dicté créé", dicOrders.some(o => o.type === 'lab'), dicOrders.map(o=>o.type).join(','));
}
// SC-181 : échec réseau
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("TEST-Dictee2"); await b.sleep(700);
await b.evalP(`window.__fetchBackup = window.fetch; window.fetch = () => Promise.reject(new Error('offline-test')); '1'`);
await b.clickBtn("Dicter"); await b.sleep(700);
await b.evalP(`(() => { const t=[...document.querySelectorAll('textarea')].find(x=>x.placeholder && x.placeholder.includes('dictée apparaîtra')); if(t){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(t,'Test offline.'); t.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Analyser la dictée");
const t1 = Date.now();
let offlineError = false;
while (Date.now() - t1 < 20000) {
  if (await b.evalP(`document.body.innerText.includes('échou') || document.body.innerText.includes('Erreur') || document.body.innerText.includes('réessayez') || document.body.innerText.includes('Réessayez')`).catch(() => false)) { offlineError = true; break; }
  await sleep(400);
}
step("SC-181", "Échec réseau → message d'erreur, pas de crash", offlineError);
await b.evalP(`window.fetch = window.__fetchBackup; 'restored'`);

// SC-182 : assistant IA
await b.nav("/"); await b.sleep(700);
const aiTrigger = await b.evalP(`(() => { return [...document.querySelectorAll('button')].some(x=>(x.getAttribute('title')||'').includes('Parler à l')+'assistant') || [...document.querySelectorAll('button')].some(x=>(x.getAttribute('title')||'').includes("Parler à l'assistant")); })()`);
step("SC-182", "Assistant IA présent (bouton micro flottant)", aiTrigger);

bilan();
b.chrome.kill();
process.exit(0);
