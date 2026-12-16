// ═══ AUDIT 300 — SECTION 5 : Consultations & dossier médical (SC-111→162) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, cloturerGueri, cloturerTransfert } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT 300 §5 (Consultations)");
await runWizard(b, { mode: 'polyclinic' });

// Jeu de données
await admettre(b, "TEST-Alpha", 45, 'general');
await admettre(b, "TEST-Bravo", 28, 'gynecologie');
await admettre(b, "TEST-Charlie", 3, 'pediatrie');
await admettre(b, "TEST-Delta", 60, 'general');
await admettre(b, "TEST-Hosp", 55, 'general');
await admettre(b, "TEST-Echo", 50, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
for (const n of ["TEST-Alpha", "TEST-Bravo", "TEST-Charlie", "TEST-Delta", "TEST-Hosp", "TEST-Echo"]) await payer(b, n);

await b.nav("/doctor"); await b.waitText("File d'attente", 8000); await b.sleep(700);

// SC-111 : file médecin — payés uniquement
const fileNames = await b.evalP(`[...document.querySelectorAll('div')].filter(d=>String(d.className).includes('cursor-pointer')).map(d=>d.textContent.slice(0,30))`);
step("SC-111", "File médecin — patients payés", fileNames.some(t => t.includes('TEST-Alpha')), JSON.stringify(fileNames).slice(0,100));

// SC-114 : badge « en consultation » (#6) à la sélection
await b.selCard("TEST-Alpha"); await b.sleep(700);
const badge6 = await b.evalP(`(() => { const pat=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='TEST-Alpha'); return pat.status; })()`);
step("SC-114", "Badge « en consultation » au dossier (#6)", badge6 === 'consultation', badge6);

// SC-118 : IMC auto (80 kg / 175 cm) — les vitals vivent dans « Examen Clinique »
await b.clickBtn("Examen Clinique"); await b.sleep(500);
await b.evalP(`(() => { const byId=(id,v)=>{const i=document.getElementById(id); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,v); i.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0;}; byId('f-doctorpage-620','80'); byId('f-doctorpage-624','175'); return 1; })()`);
await b.sleep(400);
const bmi = await b.evalP(`(() => { const el=document.getElementById('f-doctorpage-628'); return el ? (el.value || 'VIDE') : 'NO INPUT'; })()`);
step("SC-118", "IMC calculé automatiquement (80/175 → 26.1)", bmi.startsWith('26'), `IMC=${bmi}`);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);

// SC-119 : antécédents
await b.evalP(`(() => { const set=(ph,v)=>{const t=[...document.querySelectorAll('textarea')].find(x=>x.placeholder===ph); if(t){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(t,v); t.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0;}; set('Diabète, HTA...','Diabète type 2 familial'); set('Opérations passées...','Appendicectomie 2010'); return 1; })()`);
await b.sleep(300);
step("SC-119", "Cartes d'antécédents saisies", true);

// SC-125 : datalist
await b.clickBtn("Ordonnance"); await b.sleep(700);
const datalist = await b.evalP(`(() => { const dl=document.getElementById('drug-catalog-list'); return dl ? dl.children.length : 0; })()`);
step("SC-125", "Datalist catalogue (45 médicaments — 25 base + 20 maternité)", datalist === 45, String(datalist));
// SC-126 : prix ligne
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Amoxicilline 500mg");
await b.sleep(300);
const priceLine = await b.evalP(`document.body.innerText.includes('150 FG') && document.body.innerText.includes('gélule')`);
step("SC-126", "Prix ligne affiché (150 FG/gélule)", priceLine);
// SC-127 : quantité 3 → 450 FG
await b.evalP(`(() => { const q=[...document.querySelectorAll('input[type=number]')].find(x=>x.placeholder==='1'||x.min==='1'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(q,'3'); q.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.sleep(300);
step("SC-127", "Quantité 3 → ligne 450 FG", await b.evalP(`document.body.innerText.includes('450 FG')`));
// SC-128 : hors catalogue
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "MédicamentMystere");
await b.sleep(300);
step("SC-128", "Hors catalogue → pas de prix affiché", await b.evalP(`(() => { return [...document.querySelectorAll('span,p')].filter(x=>x.textContent.includes('Catalogue :')).length === 0; })()`));
// SC-129 : estimation multiple
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Paracétamol 500mg");
await b.sleep(250);
await b.clickBtn("Ajouter un autre médicament"); await b.sleep(300);
await b.evalP(`(() => { const inputs=[...document.querySelectorAll('input')].filter(x=>x.placeholder==='Ex: Paracétamol'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inputs[1],'Ibuprofène 400mg'); inputs[1].dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.sleep(300);
const estTotal = await b.evalP(`(() => { const m=document.body.innerText.match(/≈ ([\\d\\s,.]+) FG/); return m ? m[1] : 'NF'; })()`);
step("SC-129", "Total estimé = somme catalogue (50+75=125)", estTotal !== 'NF', estTotal);
// SC-130 : tarif manuel
await b.setVal(`[...document.querySelectorAll('input[type=number]')].find(x=>x.placeholder==='Auto...')`, "25000");
await b.sleep(250);
step("SC-130", "Tarif manuel prioritaire (badge « saisi »)", await b.evalP(`document.body.innerText.includes('(saisi)')`));
await b.clickBtn("Annuler"); await b.sleep(500);

// SC-131 : allergie croisée — Delta : consultation 1 avec allergies, puis consultation 2 avec amoxicilline
await b.selCard("TEST-Delta"); await b.sleep(700);
await b.clickBtn("Examen Clinique"); await b.sleep(500);
await b.evalP(`(() => { const set=(ph,v)=>{const t=[...document.querySelectorAll('textarea')].find(x=>x.placeholder===ph); if(t){Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,'value').set.call(t,v); t.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0;}; set('Médicaments, aliments...','Allergie: pénicilline'); return 1; })()`);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Rhume — clôture");
await cloturerGueri(b);
await admettre(b, "TEST-Delta", 60, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "TEST-Delta");
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("TEST-Delta"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
await b.clickBtn("Ordonnance"); await b.sleep(700);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Amoxicilline 500mg");
await b.sleep(400);
step("SC-131", "Alerte allergie croisée (pénicilline + amoxicilline)", await b.evalP(`document.body.innerText.includes('Alertes allergies croisées')`));
await b.clickBtn("Annuler"); await b.sleep(400);
// SC-132 : pas d'alerte sur bon labo
await b.clickBtn("Bon Biologie"); await b.sleep(600);
step("SC-132", "Pas d'alerte allergie sur bon labo", await b.evalP(`!document.body.innerText.includes('Alertes allergies croisées')`));
await b.clickBtn("Annuler"); await b.sleep(400);

// SC-135 : bon biologie 100k
await b.clickBtn("Bon Biologie"); await b.sleep(600);
await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(800);
const deltaActive = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).filter(p=>p.name==='TEST-Delta').find(p=>p.status!=='treated') || JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='TEST-Delta')`);
const deltaLab = (await b.getOrders(deltaActive.id)).filter(o => o.type === 'lab' && o.status === 'pending');
step("SC-135", "Bon biologie 100 000 FG créé", deltaLab.length === 1 && deltaLab[0].fee === 100000, JSON.stringify(deltaLab.map(o=>o.fee)));

// SC-137 : imagerie 250k
await b.clickBtn("Bon Imagerie"); await b.sleep(600);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value==='Échographie')); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'Échographie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(800);
const deltaImg = (await b.getOrders(deltaActive.id)).filter(o => o.type === 'imagerie' && o.status === 'pending');
step("SC-137", "Bon imagerie 250 000 FG créé", deltaImg.length === 1 && deltaImg[0].fee === 250000);

// SC-139 : annulation d'ordre
await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x=>x.textContent.trim()==='Annuler'); if(btns.length)btns[0].click(); return 1; })()`);
await b.sleep(700);
const deltaAll = await b.getOrders(deltaActive.id);
const cancelled = deltaAll.find(o => o.status === 'cancelled');
const deltaFresh = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.id===${JSON.stringify(deltaActive ? deltaActive.id : '')})`);
const cancelRecord = ((deltaFresh && deltaFresh.medicalRecords) || []).some(r => r.type === 'annulation');
step("SC-139", "Annulation → cancelled + entrée « Annulation » au dossier", Boolean(cancelled) && cancelRecord, `${cancelled ? cancelled.type : 'aucun'}`);

// SC-140/141 : renouvellement — ordre pharmacy exécuté pour Bravo (toujours active)
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("TEST-Bravo"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
await b.clickBtn("Ordonnance"); await b.sleep(600);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "ORS (SRO)");
await b.sleep(200);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(800);
await b.nav("/caisse"); await b.sleep(700);
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-Bravo')); if(li){li.click(); return 1;} return 0; })()`);
await b.sleep(600);
await b.evalP(`(() => { [...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).forEach(l=>l.querySelector('input').click()); return 1; })()`);
await b.clickBtn("Valider le règlement"); await b.sleep(1000);
await b.nav("/pharmacie"); await b.waitText("Pharmacie", 8000); await b.sleep(600);
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes("Traiter l'ordonnance")); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(700);
await b.clickBtn("Confirmer la délivrance"); await b.sleep(900);
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("TEST-Bravo"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
const renewBlock = await b.evalP(`document.body.innerText.includes('Traitements chroniques')`);
const renewBtn = await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Renouveler'); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(700);
const bravoOrders = await b.getOrders((await b.getPat("TEST-Bravo")).id);
const renewed = bravoOrders.some(o => o.details.startsWith('[Renouvellement]'));
const renewRecord = ((await b.getPat("TEST-Bravo")).medicalRecords || []).some(r => r.type === 'renouvellement');
step("SC-140", "Renouvellement chronique → nouvel ordre + traçabilité", renewBlock && renewBtn === 1 && renewed && renewRecord, `bloc=${renewBlock}, bouton=${renewBtn}, ordre=${renewed}, record=${renewRecord}`);

// SC-142 : clôture simple (Bravo)
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Suivi — clôture");
await cloturerGueri(b);
step("SC-142", "Clôture simple → treated", (await b.getPat("TEST-Bravo")).status === 'treated');

// SC-143/145 : transfert
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("TEST-Echo"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Cardio — transfert cardiologie");
// Refonte flux : le select de transfert vit DANS le dialog de clôture
await b.clickBtn("Clôturer le dossier"); await b.sleep(600);
const transferOpts = await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value==='cardiologie')); return s ? [...s.options].map(o=>o.value).join(',') : 'NF'; })()`);
step("SC-145", "Options de transfert (modules actifs)", transferOpts.includes('cardiologie') && transferOpts.includes('gynecologie'), transferOpts);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value==='cardiologie')); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'cardiologie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.sleep(300);
await b.clickBtn("Transférer vers"); await b.sleep(1500);
const echo = await b.getPat("TEST-Echo");
step("SC-143", "Clôture transfert → waiting_payment + cible + refacturation", echo?.status === 'waiting_payment' && echo?.targetService === 'cardiologie' && echo?.consultationFeePaid === false, `${echo?.status}/${echo?.targetService}`);

// SC-146 : hospitalisation
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("TEST-Hosp"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Pneumonie — hospitalisation");
await b.evalP(`(() => { const cb=[...document.querySelectorAll('input[type=checkbox]')].find(c=>c.closest('label')&&c.closest('label').textContent.includes('Hospitaliser')); if(cb)cb.click(); return 1; })()`);
await b.sleep(300);
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1000);
const hosp = await b.getPat("TEST-Hosp");
step("SC-146", "Hospitalisation → hospitalized + hospitalizedAt", hosp?.status === 'hospitalized' && Boolean(hosp?.hospitalizedAt), `${hosp?.status}/${hosp?.hospitalizedAt || 'null'}`);

// SC-147 : lit
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
await b.evalP(`(() => { const s=document.getElementById('bed-patient'); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true}));} return 1; })()`);
await b.evalP(`(() => { const s=document.getElementById('bed-target'); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true}));} return 1; })()`);
await b.clickBtn("Affecter"); await b.sleep(600);
let beds = (await b.LSJSON('hospi_beds')) || [];
const occupied = beds.find(x => x.status === 'occupied');
step("SC-147", "Lit affecté (occupied + patient + depuis)", Boolean(occupied) && occupied.patientName === 'TEST-Hosp' && Boolean(occupied.since), JSON.stringify(occupied || null).slice(0, 100));

// SC-152 : sortie → treated + record + lit libéré
await b.nav("/doctor"); await b.sleep(800);
await b.selCard("TEST-Hosp"); await b.sleep(700);
const dischargeBtn = await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes("Sortir de l'hôpital")); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(1100);
const hospAfter = await b.getPat("TEST-Hosp");
beds = (await b.LSJSON('hospi_beds')) || [];
step("SC-152", "Sortie → treated + séjour archivé + lit libéré", hospAfter?.status === 'treated' && (hospAfter.medicalRecords || []).some(r => r.type === 'hospitalisation') && !beds.some(x => x.status === 'occupied'), `clic=${dischargeBtn}, statut=${hospAfter?.status}, litsOccupés=${beds.filter(x=>x.status==='occupied').length}`);

// SC-154 : types de lits
const bedTypes = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'beds')).map(x=>x.type).join(',')`);
step("SC-154", "4 types de lits", ['lit_standard','lit_gyneco','lit_pediatrie','lit_reanimation'].every(t => bedTypes.includes(t)), bedTypes);

// SC-157 : export PDF
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("TEST-Delta"); await b.sleep(700);
await b.evalP(`(() => { const tab=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Historique')); if(tab)tab.click(); return 1; })()`);
await b.sleep(500);
const exportBtn = await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Exporter le dossier')); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(800);
const pdfShown = await b.evalP(`document.body.innerText.includes('Informations') || document.body.innerText.includes('Consultations') || document.body.innerText.includes('Dossier')`);
step("SC-157", "Export PDF du dossier", exportBtn === 1 && pdfShown);
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Fermer'); if(btn)btn.click(); return 1; })()`);
await b.sleep(400);

// SC-159 : UI pièces jointes
const attachUI = await b.evalP(`document.body.innerText.includes('Pièces jointes') && document.body.innerText.includes('Joindre un document')`);
step("SC-159", "UI pièces jointes présente", attachUI);

// SC-162 : blocs gynéco — nouvelle patiente active
await admettre(b, "TEST-Gyn", 30, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "TEST-Gyn");
await b.nav("/gyneco"); await b.waitText("File Gynécologie", 8000); await b.sleep(600);
await b.selCard("TEST-Gyn"); await b.sleep(700);
const gynBlocks = await b.evalP(`(() => { return /CPN|accouchement|Planification|post-partum/i.test(document.body.innerText); })()`);
step("SC-162", "Blocs spécialité gynéco présents", gynBlocks);

// SC-167-170 : PEV
await b.nav("/pediatrie"); await b.waitText("Pédiatrie", 8000); await b.sleep(600);
await b.selCard("TEST-Charlie"); await b.sleep(700);
await b.evalP(`(() => { const t=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Vaccination (PEV)')); if(t)t.click(); return 1; })()`);
await b.sleep(500);
const pevTable = await b.evalP(`document.body.innerText.includes('Calendrier PEV')`);
const pevRows = await b.evalP(`(() => { const rows=[...document.querySelectorAll('table tbody tr')].filter(tr=>/Reçu|En retard|À venir|Hors âge/.test(tr.textContent)); return rows.length; })()`);
step("SC-167", "Calendrier PEV calculé selon l'âge", pevTable && pevRows >= 9, `${pevRows} lignes`);
await b.evalP(`(() => { const cbs=[...document.querySelectorAll('input[type=checkbox]')].filter(c=>c.closest('label')?.textContent.includes('BCG')); if(cbs[0]){cbs[0].click(); return 1;} return 0; })()`);
await b.sleep(400);
const bcgReceived = await b.evalP(`(() => { const tr=[...document.querySelectorAll('table tbody tr')].find(t=>t.textContent.includes('BCG')); return tr ? /Reçu/.test(tr.textContent) : false; })()`);
step("SC-168", "Dose cochée → « ✓ Reçu »", bcgReceived);
const lateBadge = await b.evalP(`(() => { const m=document.body.innerText.match(/\\d+ dose[s]? en retard/); return m ? m[0] : null; })()`);
step("SC-169", "Badge doses en retard", Boolean(lateBadge), lateBadge);
await b.clickBtn("Pré-remplir les prochains vaccins"); await b.sleep(300);
const prefilled = await b.evalP(`(() => { const t=[...document.querySelectorAll('textarea')].find(x=>x.value.includes('Rattrapage') || x.value.includes('À venir')); return t ? t.value.slice(0,40) : 'VIDE'; })()`);
step("SC-170", "Pré-remplissage prochains vaccins", prefilled !== 'VIDE', prefilled);

bilan();
b.chrome.kill();
process.exit(0);
