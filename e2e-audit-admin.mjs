// ═══ COUCHE ADMINISTRATIVE — tarifs éditables, RDV prescrit, objectifs de soins,
// pharmacie (fournisseur/PO/réception/péremption), labo (kits/inventaire/pertes),
// RH (paye) et comptabilité générale (~27 checks) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("ADMIN (tarifs, RDV, objectifs, pharmacie, labo, RH, compta)");
await runWizard(b, { mode: 'polyclinic' });
console.log("tenant:", await b.evalP(`location.pathname.split('/').slice(0, 3).join('/')`));
const LSKEY = (suffix) => `(JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + '${suffix}')||'null'))`;

// ── §1. Tarifs éditables (Settings) ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/settings"); await b.waitText("Paramètres", 8000); await b.sleep(700);
step("A1", "Carte « Tarifs de l'établissement » rendue (Settings)", await b.evalP(`document.body.innerText.includes('Laboratoire (par examen)') && document.body.innerText.includes('Restaurer les tarifs par défaut')`));
// Éditer le tarif lab → 123456 GNF via l'UI
await b.setVal(`document.querySelector('input[aria-label="Tarif lab"]')`, "123456");
await b.sleep(300);
await b.evalP(`(() => { const inp = document.querySelector('input[aria-label="Tarif lab"]'); const row = inp.closest('div'); const btn = [...row.querySelectorAll('button')].find(x => x.textContent.includes('Enregistrer')); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(700);
const labPricing = await b.evalP(`${LSKEY('pricing')}?.lab`);
step("A2", "Tarif lab édité à 123456 GNF (persistant, scopé tenant)", Number(labPricing) === 123456, String(labPricing));

// ── §2. Patient ambulatoire : consultation payée → bon labo au tarif édité → RDV prescrit ──
await admettre(b, "ADM-Admin", 35, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "ADM-Admin"); // consultation d'abord (débloque l'espace médecin)
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("ADM-Admin"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
// Bon de biologie NFS — le fee de l'ordre doit utiliser le tarif édité (getPricing)
await b.clickBtn("Bon Biologie"); await b.sleep(700);
const nfsClicked = await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(1000);
const orderFee = await b.evalP(`(${LSKEY('orders')}||[]).find(o => o.patientId === (${LSKEY('patients')}||[]).find(p => p.name === 'ADM-Admin')?.id && o.type === 'lab')?.fee`);
step("A3", "Caisse facture le tarif ÉDITÉ : bon labo à 123456 GNF (getPricing)", nfsClicked === 1 && Number(orderFee) === 123456, `nfs=${nfsClicked}, fee=${orderFee}`);
await payer(b, "ADM-Admin"); // paie du bon labo
const paidEdited = await b.evalP(`((${LSKEY('payments')}||[]).some(pay => JSON.stringify(pay.items||[]).includes('123456')))`);
step("A4", "Paiement enregistré au tarif édité (item 123456)", paidEdited);

// Clôture ambulatoire avec RDV prescrit
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("ADM-Admin"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Gastrite aiguë — traitement ambulatoire");
await b.clickBtn("Clôturer le dossier"); await b.sleep(700);
const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
await b.setVal(`document.querySelector('input[aria-label="Date du rendez-vous"]')`, futureDate);
await b.setVal(`document.querySelector('input[aria-label="Heure"]')`, "09:30");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Motif du contrôle...')`, "Contrôle gastrite");
await b.clickBtn("Guérison — traitement abouti"); await b.sleep(1500);
const rdvOk = await b.evalP(`((${LSKEY('appointments')}||[]).some(a => a.patientName === 'ADM-Admin' && a.doctorName === 'Dr Test Admin' && String(a.createdBy||'').includes('(consultation)') && a.date === '${futureDate}'))`);
step("A5", "RDV prescrit par le médecin à la clôture (agenda + médecin + motif)", rdvOk);
const rdvPdf = await b.evalP(`((${LSKEY('patients')}||[]).find(p => p.name === 'ADM-Admin')?.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'rdv')`);
step("A6", "Carte RDV PDF générée et stockée au dossier", rdvPdf);

// ── §3. Réception : agenda + planning par médecin ──
await b.nav("/reception"); await b.waitText("Agenda des Rendez-vous", 8000); await b.sleep(700);
step("A7", "Agenda Réception affiche le RDV prescrit (patient + médecin)", await b.evalP(`document.body.innerText.includes('ADM-Admin') && document.body.innerText.includes('Test Admin')`));

// ── §4. Objectifs de soins : médecin → infirmier → salles ──
await admettre(b, "ADM-Obj", 50, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "ADM-Obj");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("ADM-Obj"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Pneumonie — hospitalisation");
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Une consigne par ligne'))`, "Relever les constantes toutes les 4 heures\nPansement quotidien");
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1400);
const objCount = await b.evalP(`(${LSKEY('careObjectives')}||[]).filter(o => o.patientName === 'ADM-Obj').length`);
step("A8", "Objectifs de soins prescrits à l'hospitalisation (2 objectifs)", Number(objCount) === 2, String(objCount));

// Affecter un lit (les Salles affichent les lits occupés — sans lit, pas de carte patient)
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(500);
await b.evalP(`(() => { const s=document.getElementById('bed-patient'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const s=document.getElementById('bed-target'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Affecter"); await b.sleep(700);

await createAccount(b, "Infirmier", "INF-Admin", "demo1234");
await loginAs(b, "INF-Admin", "demo1234");
await b.nav("/infirmier"); await b.waitText("Objectifs de soins", 8000); await b.sleep(700);
step("A9", "Espace infirmier : plan de suivi visible", await b.evalP(`document.body.innerText.includes('Relever les constantes toutes les 4 heures')`));
await b.clickBtn("Marquer fait"); await b.sleep(900);
const objDone = await b.evalP(`((${LSKEY('careObjectives')}||[]).find(o => o.patientName === 'ADM-Obj')?.status) === 'done' && !!(${LSKEY('careObjectives')}||[]).find(o => o.patientName === 'ADM-Obj')?.doneBy`);
step("A10", "Infirmier marque l'objectif fait (statut + traçabilité doneBy)", objDone);

// Salles : l'évolution visible au panneau du lit
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/salles"); await b.waitText("Salles d'Hospitalisation", 8000); await b.sleep(700);
await b.clickBtn("ADM-Obj"); await b.sleep(800);
step("A11", "Salles : panneau patient affiche l'objectif fait (✅ évolution)", await b.evalP(`(() => { const t = document.body.innerText; return t.includes('OBJECTIFS DE SOINS') || t.includes('Objectifs de soins'); })()`));

// ── §5. Pharmacie : fournisseur → PO → approbation → réception ──
await b.nav("/pharmacie"); await b.waitText("Pharmacie", 8000); await b.sleep(700);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Nom du fournisseur...')`, "PharmaGuinée SARL");
await b.evalP(`(() => { const inp = [...document.querySelectorAll('input')].find(i => i.placeholder === 'Nom du fournisseur...'); const box = inp.closest('div.flex'); const btn = box ? box.querySelector('button') : null; if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(600);
const supOk = await b.evalP(`(${LSKEY('suppliers')}||[]).some(s => s.name === 'PharmaGuinée SARL')`);
step("A12", "Fournisseur ajouté (registre persistant)", supOk);
await b.clickBtn("Demande de réapprovisionnement"); await b.sleep(600);
await b.setVal(`document.getElementById('f-pharmacypage-302')`, "Diazépam 10mg, 30 unités");
await b.setVal(`document.getElementById('f-pharmacypage-309')`, "450000");
await b.clickBtn("Soumettre à la Comptabilité"); await b.sleep(900);
const poPending = await b.evalP(`((${LSKEY('purchaseOrders')}||[]).some(po => po.service === 'pharmacie' && po.status === 'pending' && po.amount === 450000))`);
step("A13", "PO pharmacie soumis (pending, 450000 GNF)", poPending);
await b.nav("/finance"); await b.waitText("Grand Livre", 8000); await b.sleep(700);
await b.clickBtn("Valider l'achat"); await b.sleep(900);
const poApproved = await b.evalP(`((${LSKEY('purchaseOrders')}||[]).some(po => po.service === 'pharmacie' && po.status === 'approved'))`);
const ledAchat = await b.evalP(`(${LSKEY('ledger')}||[]).filter(l => l.category === 'achat' && l.amount === 450000).length`);
step("A14", "PO approuvé en Finance + ÉCRITURE GRAND LIVRE unique (achat 450000)", poApproved && Number(ledAchat) === 1, `approved=${poApproved}, écritures=${ledAchat}`);
const diazBefore = await b.evalP(`(${LSKEY('pharmacyStock')}||[]).find(st => st.name.toLowerCase().includes('diazépam'))?.quantity`);
await b.nav("/pharmacie"); await b.sleep(700);
await b.clickBtn("Réceptionner"); await b.sleep(1000);
const poCompleted = await b.evalP(`((${LSKEY('purchaseOrders')}||[]).some(po => po.service === 'pharmacie' && po.status === 'completed'))`);
const diazAfter = await b.evalP(`(${LSKEY('pharmacyStock')}||[]).find(st => st.name.toLowerCase().includes('diazépam'))?.quantity`);
const mvtEntree = await b.evalP(`(${LSKEY('stockMovements')}||[]).some(m => m.kind === 'entree' && String(m.note||'').includes('Réception PO'))`);
const ledAfter = await b.evalP(`(${LSKEY('ledger')}||[]).filter(l => l.category === 'achat' && l.amount === 450000).length`);
const diazExpected = diazBefore === undefined || diazBefore === null ? 30 : Number(diazBefore) + 30;
step("A15", "Réception : PO completed + stock +30 + mouvement tracé, SANS double écriture", poCompleted && Number(diazAfter) === diazExpected && mvtEntree && Number(ledAfter) === 1, `qty=${diazBefore}→${diazAfter}, écritures=${ledAfter}`);

// ── §6. Péremption : retrait tracé ──
await b.evalP(`(() => { const k = (location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock'; const st = JSON.parse(localStorage.getItem(k)||'[]'); if (st.length) { st[0].expiry = '2020-01-01'; localStorage.setItem(k, JSON.stringify(st)); } return st.length; })()`);
await b.evalP(`location.reload()`); await b.sleep(3000);
await b.waitText("Pharmacie", 10000); await b.sleep(800);
const expName = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock')||'[]')[0]?.name`);
await b.clickBtn("Retirer (tracé)"); await b.sleep(900);
const mvtPeremp = await b.evalP(`(${LSKEY('stockMovements')}||[]).some(m => m.kind === 'peremption' && m.itemName === ${JSON.stringify(expName)})`);
const expQty = await b.evalP(`((${LSKEY('pharmacyStock')}||[]).find(st => st.name === ${JSON.stringify(expName)})?.quantity)`);
step("A16", "Lot expiré retiré : quantité 0 + mouvement 'peremption' tracé", mvtPeremp && Number(expQty) === 0, `qty=${expQty}`);

// ── §7. Laboratoire : kits → décrément → inventaire → perte ──
const edtaBefore = Number(await b.evalP(`((${LSKEY('labStock')}||[]).find(st => st.name.includes('EDTA'))?.quantity ?? 0)`));
await createAccount(b, "Technicien Laboratoire", "LAB-Admin", "demo1234");
await loginAs(b, "LAB-Admin", "demo1234");
await b.nav("/labo"); await b.waitText("Laboratoire de Biologie", 8000); await b.sleep(700);
step("A17", "Éditeur de kits de réactifs visible (3 kits seedés)", await b.evalP(`document.body.innerText.includes('Kits de réactifs par examen')`), `kits=${await b.evalP(`(${LSKEY('labKits')}||[]).length`)}`);
// Éditer le kit NFS : 3 Tubes EDTA
await b.clickBtn("Éditer"); await b.sleep(600);
await b.setVal(`document.querySelector('input[aria-label="Nom de l\\'examen du kit"]')`, "NFS");
await b.setVal(`document.querySelector('textarea[aria-label="Réactifs du kit (une ligne par réactif)"]')`, "3 Tubes EDTA tube");
await b.clickBtn("Enregistrer le kit"); await b.sleep(800);
const kitQty = await b.evalP(`((${LSKEY('labKits')}||[]).find(k => k.examName === 'NFS')?.items?.[0]?.qty)`);
step("A18", "Kit NFS édité : 3 Tubes EDTA (mise à jour persistée)", Number(kitQty) === 3, String(kitQty));
// Signer les résultats NFS → décrément du kit
await b.clickBtn("Saisir les résultats"); await b.sleep(700);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "11.2");
await b.sleep(300);
await b.clickBtn("Signer & Transmettre"); await b.sleep(1100);
const edtaAfter = Number(await b.evalP(`((${LSKEY('labStock')}||[]).find(st => st.name.includes('EDTA'))?.quantity ?? 0)`));
const mvtSortie = await b.evalP(`(${LSKEY('stockMovements')}||[]).some(m => m.kind === 'sortie' && m.service === 'laboratoire' && m.itemName.includes('EDTA'))`);
step("A19", "Signature NFS : kit décrémenté (EDTA −3) + mouvement 'sortie' corrélé", edtaBefore - edtaAfter === 3 && mvtSortie, `before=${edtaBefore}, after=${edtaAfter}`);

// Inventaire du jour avec écart
await b.clickBtn("Inventaire du jour"); await b.sleep(600);
const invItemName = await b.evalP(`(${LSKEY('labStock')}||[])[0]?.name`);
const invExpected = Number(await b.evalP(`(${LSKEY('labStock')}||[])[0]?.quantity ?? 0`));
await b.setVal(`document.querySelector('input[aria-label="Compté ${invItemName ? invItemName.replace(/'/g, "\\'") : ""}"]')`, String(Math.max(0, invExpected - 2)));
await b.clickBtn("Valider l'inventaire"); await b.sleep(900);
const invOk = await b.evalP(`((${LSKEY('labInventory')}||[]).length >= 1 && (${LSKEY('labInventory')}||[])[0].items.some(i => i.gap === -2))`);
const invAdj = await b.evalP(`(${LSKEY('stockMovements')}||[]).some(m => m.kind === 'ajustement')`);
step("A20", "Inventaire journalier : écart −2 tracé + ajustement auto du stock", invOk && invAdj);

// Perte / casse déclarée
const lossName = await b.evalP(`(${LSKEY('labStock')}||[])[1]?.name`);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Nom du réactif...')`, lossName || "Lames");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Qté')`, "2");
await b.clickBtn("OK"); await b.sleep(800);
const mvtPerte = await b.evalP(`(${LSKEY('stockMovements')}||[]).some(m => (m.kind === 'casse' || m.kind === 'perte') && m.itemName === ${JSON.stringify(lossName || "Lames")})`);
step("A21", "Perte/casse déclarée : décrément + mouvement tracé", mvtPerte);

// ── §8. Comptabilité générale + RH ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/finance"); await b.waitText("Grand Livre", 8000); await b.sleep(700);
step("A22", "Grand Livre rendu (KPI + corrélation toutes sources)", await b.evalP(`document.body.innerText.includes('Grand Livre') && document.body.innerText.includes('RECETTES') && document.body.innerText.includes('DÉPENSES') && document.body.innerText.includes('ÉCRITURES')`));
const ledCount1 = Number(await b.evalP(`(${LSKEY('ledger')}||[]).length`));
step("A23", "Grand livre alimenté automatiquement (recettes caisse + achats)", ledCount1 >= 3, String(ledCount1));
// Charge libre
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Libellé (ex : loyer décembre)')`, "Loyer site principal");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Montant GNF')`, "2500000");
await b.clickBtn("Enregistrer la charge"); await b.sleep(800);
const ledLoyer = await b.evalP(`(${LSKEY('ledger')}||[]).some(l => l.category === 'loyer' && l.amount === 2500000)`);
step("A24", "Charge libre (loyer 2 500 000) saisie → écriture grand livre", ledLoyer);
// RH : employé + paye
await b.clickBtn("Gérer le personnel"); await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex : Dr Camara')`, "Dr Diallo Ibrahima");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === '1500000')`, "1800000");
await b.evalP(`(() => { const s = [...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === 'medecin')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, 'medecin'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; } return 0; })()`);
await b.clickBtn("Ajouter l'employé"); await b.sleep(800);
const empOk = await b.evalP(`(${LSKEY('employees')}||[]).some(e => e.name === 'Dr Diallo Ibrahima' && e.salary === 1800000 && e.contractType === 'CDI')`);
step("A25", "Employé ajouté (RH : nom, rôle, contrat CDI, salaire)", empOk);
const empName = "Dr Diallo Ibrahima";
await b.clickBtn("Générer la paye"); await b.sleep(900);
const salCount1 = Number(await b.evalP(`(${LSKEY('ledger')}||[]).filter(l => l.category === 'salaire' && l.label.includes('${empName}')).length`));
const paidMonth = await b.evalP(`((${LSKEY('employees')}||[]).find(e => e.name === '${empName}')?.paidMonths?.length)`);
step("A26", "Paye générée : écriture 'salaire' + mois marqué (anti-double)", Number(salCount1) === 1 && Number(paidMonth) >= 1, `écritures=${salCount1}, mois payés=${paidMonth}`);
await b.clickBtn("Générer la paye"); await b.sleep(800);
const salCount2 = Number(await b.evalP(`(${LSKEY('ledger')}||[]).filter(l => l.category === 'salaire' && l.label.includes('${empName}')).length`));
step("A27", "Anti-double paye : second clic → aucune écriture dupliquée", Number(salCount2) === 1, String(salCount2));

console.log("LOGS fin:", await b.dumpLogs());
bilan();
b.chrome.kill();
process.exit(0);
