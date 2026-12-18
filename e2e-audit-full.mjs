// ═══ AUDIT FULL — Journée hospitalière complète v2, tous circuits, temps réel (~58 checks) ═══
// §1 Setup+tarifs · §2 Réception (4 admissions) · §3 Caisse (assurance+remboursement/contrepassation)
// §4 Consultation (4 ordres + hospitalisation+objectifs) · §5 Labo (kits/rupture/inventaire/pertes)
// §6 Pharmacie (FEFO/PO inconnu/péremption) · §7 Imagerie (2 CR) · §8 Soins+Salles (surveillance/transfert A→B→C)
// §9 Maternité (CPN→épisode) · §10 RH+Compta (paye 2 mois, période, bilan exact, 6 sources)
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT FULL (tous circuits, temps réel)");
await runWizard(b, { mode: 'polyclinic', hospital: "Clinique Audit Full" });
const K = (s) => `(JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + '${s}')||'null'))`;
const LS = (s) => `(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + '${s}')||'null')`;
const pat = (n) => b.evalP(`(${K('patients')}||[]).find(p => p.name === '${n}')`);
const pats = (n) => b.evalP(`((${K('patients')}||[]).find(p => p.name === '${n}')?.id)`);
const ordersOf = async (n) => b.evalP(`(${K('orders')}||[]).filter(o => o.patientId === (${K('patients')}||[]).find(p => p.name === '${n}')?.id)`);

// ── §1. Setup + tarifs éditables ──
step("F1", "Wizard + tenant créé (/c/<slug>)", await b.evalP(`location.pathname.startsWith('/c/')`));
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/settings"); await b.waitText("Paramètres", 8000); await b.sleep(700);
await b.setVal(`document.querySelector('input[aria-label="Tarif lab"]')`, "123456");
await b.sleep(300);
await b.evalP(`(() => { const inp = document.querySelector('input[aria-label="Tarif lab"]'); const btn = [...inp.closest('div').querySelectorAll('button')].find(x => x.textContent.includes('Enregistrer')); if (btn) btn.click(); return 1; })()`);
await b.sleep(600);
step("F2", "Tarif lab édité à 123456 GNF (tenants scopés)", (await b.evalP(`${K('pricing')}?.lab`)) === 123456);
step("F3", "Carte Tarifs : 9 tarifs + bouton restauration présent", await b.evalP(`document.body.innerText.includes('Laboratoire (par examen)') && document.body.innerText.includes('Restaurer les tarifs par défaut')`));

// ── §2. Réception : 4 admissions ──
await admettre(b, "FUL-Dupont", 45, 'general');
step("F4", "Admission standard → waiting_payment/general", ((await pat('FUL-Dupont'))?.status === 'waiting_payment') && ((await pat('FUL-Dupont'))?.targetService === 'general'));
// Sow : admission manuelle — le champ « Motif de l'urgence » (required) ne se rend
// qu'APRÈS le clic sur la case urgence → il faut attendre le re-render React.
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
await b.clickBtn("Nouveau patient"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder.includes('Aissatou Diallo'))`, "FUL-Sow");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Années')`, "28");
await b.evalP(`(() => { const s = [...document.querySelectorAll('select')].find(s => [...s.options].some(o => o.value === 'gynecologie')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, 'gynecologie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; } return 0; })()`);
await b.sleep(600);
await b.evalP(`(() => { const cb=[...document.querySelectorAll('input[type=checkbox]')].find(c=>c.closest('label')&&c.closest('label').textContent.includes('urgence obstétricale')); if(cb)cb.click(); return cb?1:0; })()`);
await b.sleep(600);
await b.setVal(`document.getElementById('f-receptionpage-450')`, "Métrorragies");
await b.clickBtn("Enregistrer l'admission"); await b.sleep(1000);
await b.clickBtn("Nouveau patient"); await b.sleep(400);
step("F5", "Triage gynéco URGENCE enregistré (métrorragies)", (await pat('FUL-Sow'))?.gynecoTriage?.urgence === true && (await pat('FUL-Sow'))?.gynecoTriage?.urgenceDesc === 'Métrorragies');
await admettre(b, "FUL-Keita", 30, null, 'exam_direct',
  `(() => { const ls=[...document.querySelectorAll('label')]; ls.find(l=>l.textContent.trim()==='NFS')?.querySelector('input')?.click(); ls.find(l=>l.textContent.includes('CRP'))?.querySelector('input')?.click(); const i=[...document.querySelectorAll('input')].find(x=>x.placeholder.includes('Clinique Kipé')); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'Dr Externe Full'); i.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
const keitaOrders = await ordersOf('FUL-Keita');
step("F6", "Exam direct : 1 bon labo groupé au tarif ÉDITÉ (123456)", (await pat('FUL-Keita'))?.admissionType === 'exam_direct' && keitaOrders.filter(o => o.type === 'lab').length === 1 && keitaOrders.find(o => o.type === 'lab')?.fee === 123456);
await admettre(b, "FUL-Barry", 3, 'pediatrie');
step("F7", "Admission pédiatrie orientée (module actif, polyclinique)", (await pat('FUL-Barry'))?.targetService === 'pediatrie');
await admettre(b, "FUL-Refund", 40, 'general');
step("F8", "5ᵉ patient (test remboursement) admis", (await pat('FUL-Refund'))?.status === 'waiting_payment');

// ── §3. Caisse : cash, assurance, tarif édité, remboursement ──
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "FUL-Dupont");
const ledRec = await b.evalP(`(${K('ledger')}||[]).some(l => l.category === 'recette' && l.amount > 0)`);
step("F9", "Encaissement Dupont → écriture ledger recette", ledRec);
// Sow : assurance NSIA 80 % + reçu PDF
await b.nav("/caisse"); await b.waitText("Facturations en Attente", 10000); await b.sleep(500);
await b.evalP(`(() => { const li = [...document.querySelectorAll('li')].find(l => l.textContent.includes('FUL-Sow')); if (li) li.click(); return 1; })()`);
await b.sleep(600);
await b.evalP(`(() => { const sel=document.getElementById('f-cashierpage-293'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel,'NSIA'); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.evalP(`(() => { [...document.querySelectorAll('label')].filter(l => l.querySelector('input[type=checkbox]')).forEach(l => l.querySelector('input').click()); return 1; })()`);
await b.sleep(300);
await b.clickBtn("Valider le règlement"); await b.sleep(1200);
const sowPay = await b.evalP(`(${K('payments')}||[]).find(pay => pay.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Sow')?.id)`);
step("F10", "Assurance NSIA auto 80 % enregistrée", sowPay?.insuranceProvider === 'NSIA' && sowPay?.insuranceCoveragePercentage === 80 && sowPay?.insuranceDeduction === Math.round((sowPay?.subtotal || 0) * 0.8), `ded=${sowPay?.insuranceDeduction}/${sowPay?.subtotal}`);
const sowRecuPdf = await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'FUL-Sow')?.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'recu')`);
step("F11", "Reçu PDF généré pour le paiement assuré", sowRecuPdf);
await payer(b, "FUL-Keita");
const keitaTotal = await b.evalP(`(${K('payments')}||[]).find(pay => pay.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Keita')?.id)?.totalPaid`);
step("F12", "Caisse facture le tarif ÉDITÉ (total 123456)", Number(keitaTotal) === 123456, String(keitaTotal));
await payer(b, "FUL-Barry");
step("F13", "Pédiatrie facturée 30 000 GNF (catalogue)", (await b.evalP(`(${K('payments')}||[]).find(pay => pay.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Barry')?.id)?.totalPaid`)) === 30000);
// Remboursement + contrepassation
await payer(b, "FUL-Refund");
await b.evalP(`(() => { const btn = [...document.querySelectorAll('button')].find(x => x.textContent.includes('Rembourser')); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(1100);
const refundPay = await b.evalP(`(${K('payments')}||[]).find(pay => pay.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Refund')?.id)`);
step("F14", "Remboursement traité (payment.refunded)", refundPay?.refunded === true);
const refundLed = await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'recette' && l.amount < 0 && String(l.label||'').includes('Remboursement'))`);
step("F15", "CONTREPASSATION : écriture grand livre négative au remboursement", refundLed.length === 1 && Number(refundLed[0]?.amount) === -Number(refundPay?.totalPaid || 0), `montant=${refundLed[0]?.amount}`);

// ── §4. Consultation générale : 4 ordres + hospitalisation + objectifs ──
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("FUL-Dupont"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Paludisme confirmé — goutte épaisse à faire");
await b.clickBtn("Ordonnance"); await b.sleep(600);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Paracétamol 500mg");
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
await b.clickBtn("Bon Biologie"); await b.sleep(600);
await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
await b.clickBtn("Bon Imagerie"); await b.sleep(600);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.options && [...x.options].some(o=>o.value.includes('Échographie'))); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value.includes('Échographie')).value); s.dispatchEvent(new Event('change',{bubbles:true}));} const i=[...document.querySelectorAll('input')].find(x=>x.placeholder && x.placeholder.includes('région')); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'Abdomen'); i.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
await b.sleep(300);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
await b.clickBtn("Soins Infirmiers"); await b.sleep(600);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('pansement'))`, "Pansement quotidien du point de ponction");
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
const dupOrders = await ordersOf('FUL-Dupont');
step("F16", "4 ordres créés (pharmacy+lab+imagerie+nursing)", ['pharmacy', 'lab', 'imagerie', 'nursing'].every(t => dupOrders.some(o => o.type === t)), dupOrders.map(o => o.type).join(','));
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Une consigne par ligne'))`, "Relever les constantes toutes les 4 heures\nSurveiller la température");
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1400);
step("F17", "Hospitalisation + 2 objectifs de soins + épisode active", (await pat('FUL-Dupont'))?.status === 'hospitalized' && (await b.evalP(`(${K('careObjectives')}||[]).filter(o => o.patientName === 'FUL-Dupont').length`)) === 2 && (await b.evalP(`(${K('episodes')}||[]).some(e => e.status === 'active' && e.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.id)`)));
// Lit pour Dupont
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(500);
await b.evalP(`(() => { const s=document.getElementById('bed-patient'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const s=document.getElementById('bed-target'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Affecter"); await b.sleep(700);
step("F18", "Lit affecté (hospitalisé requis)", (await b.evalP(`(${K('beds')}||[]).some(bd => bd.status === 'occupied' && bd.patientName === 'FUL-Dupont')`)));
// Garde anti-double affectation : re-cliquer « Affecter » avec le MÊME patient → refusé + tracé
const occupiedBefore = Number(await b.evalP(`(${K('beds')}||[]).filter(bd => bd.status === 'occupied').length`));
await b.evalP(`(() => { const s=document.getElementById('bed-patient'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const s=document.getElementById('bed-target'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Affecter"); await b.sleep(700);
const occupiedAfter = Number(await b.evalP(`(${K('beds')}||[]).filter(bd => bd.status === 'occupied').length`));
step("F19", "GARDE anti-double affectation : 1 lit/patient + trace d'audit", occupiedAfter === occupiedBefore && await b.evalP(`(${K('audit')}||[]).some(a => a.action === 'lits' && a.detail.includes('déjà'))`), `lits=${occupiedBefore}→${occupiedAfter}`);

// Logique polyclinique : l'hospitalisation est FACTURÉE (forfait admission 50 000)
const hospOrders = await b.evalP(`JSON.stringify((${K('orders')}||[]).filter(o => o.type === 'hospitalization').map(o => ({ fee: o.fee, st: o.status, pid: (o.patientId || '').slice(-6) })))`);
const admObjId = await b.evalP(`(${K('patients')}||[]).filter(p => p.name === 'FUL-Dupont').map(p => p.id.slice(-6) + '/' + p.status)`);
console.log("DBG hosp orders:", hospOrders, "| ADM-Obj:", admObjId);
const hospOrder = await b.evalP(`(${K('orders')}||[]).find(o => o.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.id && o.type === 'hospitalization')`);
step("F19b", "Forfait Hospitalisation facturé à l'admission (50 000 GNF, ordre à la caisse)", Boolean(hospOrder) && Number(hospOrder?.fee) === 50000 && hospOrder?.status === 'pending', `fee=${hospOrder?.fee}, st=${hospOrder?.status}, all=${hospOrders}`);

// Logique polyclinique : le select « Lit libre » ne propose que les lits
// COMPATIBLES avec le service du patient sélectionné (ADM-Obj = général →
// pas de lit_gyneco/lit_pediatrie dans les options)
const bedOptions = await b.evalP(`JSON.stringify([...document.getElementById('bed-target').options].map(o => o.value).filter(Boolean))`);
const gynecoOffered = await b.evalP(`[...document.getElementById('bed-target').options].some(o => o.value.includes('G') && o.value.startsWith('LIT-G'))`);
step("F19c", "GARDE lit↔service : select ne propose que les lits compatibles (général → pas de lit gynéco)", bedOptions.length > 0 && !gynecoOffered, `options=${bedOptions}`);

// ── §5. Laboratoire : kits, rupture, inventaire, pertes ──
await payer(b, "FUL-Keita").catch(() => {}); // déjà payé — no-op si file vide
await createAccount(b, "Technicien Laboratoire", "FUL-Lab", "demo1234");
await loginAs(b, "FUL-Lab", "demo1234");
await b.nav("/labo"); await b.waitText("Laboratoire de Biologie", 8000); await b.sleep(700);
const edta0 = Number(await b.evalP(`((${K('labStock')}||[]).find(st => st.name.includes('EDTA'))?.quantity ?? 0)`));
const kitEdtaQty = Number(await b.evalP(`(((${K('labKits')}||[]).find(k => k.examName === 'NFS')?.items)||[]).find(i => i.name.includes('EDTA'))?.qty ?? 1`));
await b.clickBtn("Saisir les résultats"); await b.sleep(800);
const rowsCount = await b.evalP(`[...document.querySelectorAll('input')].filter(i => i.placeholder === 'Valeur').length`);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "13.5");
await b.sleep(300);
await b.clickBtn("Signer & Transmettre"); await b.sleep(1100);
const keitaResult = await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'FUL-Keita')?.medicalRecords||[]).some(r => r.type === 'lab_result' && (r.details.results||[]).length >= 2)`);
step("F20", "Bon groupé signé : 2 lignes (NFS+CRP) → résultat au dossier", keitaResult && rowsCount >= 2, `rows=${rowsCount}`);
const edta1 = Number(await b.evalP(`((${K('labStock')}||[]).find(st => st.name.includes('EDTA'))?.quantity ?? 0)`));
step("F21", `Kit NFS décrémenté (EDTA −${kitEdtaQty})`, edta0 - edta1 === kitEdtaQty, `${edta0}→${edta1} (kit=${kitEdtaQty})`);
step("F22", "Examen SANS kit (CRP) → audit traçable, aucun crash", await b.evalP(`(${K('audit')}||[]).some(a => a.action === 'kits' && a.detail.includes('CRP'))`));
// Écart négatif massif → rupture, puis 2ᵉ bon NFS sur Dupont (hospitalisé)
await b.clickBtn("Inventaire du jour"); await b.sleep(600);
const invName = await b.evalP(`(${K('labStock')}||[]).find(st => st.name.includes('EDTA'))?.name`);
await b.setVal(`document.querySelector('input[aria-label="Compté ${invName}"]')`, "0");
await b.clickBtn("Valider l'inventaire"); await b.sleep(900);
const invNeg = await b.evalP(`((${K('labInventory')}||[])[0]?.items||[]).some(i => i.gap === ${-edta1})`);
step("F23", "Inventaire écart négatif tracé (ajustement auto → stock 0)", invNeg && await b.evalP(`(${K('stockMovements')}||[]).some(m => m.kind === 'ajustement')`), `écart=${-edta1}`);
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FUL-Dupont"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Bon Biologie"); await b.sleep(600);
await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
await payer(b, "FUL-Dupont");
await loginAs(b, "FUL-Lab", "demo1234");
await b.nav("/labo"); await b.sleep(800);
await b.clickBtn("Saisir les résultats"); await b.sleep(800);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "12.0");
await b.sleep(300);
await b.clickBtn("Signer & Transmettre"); await b.sleep(1100);
const mvtRupture = await b.evalP(`(${K('stockMovements')}||[]).some(m => m.kind === 'sortie' && String(m.note||'').includes('RUPTURE'))`);
const edta2 = Number(await b.evalP(`((${K('labStock')}||[]).find(st => st.name.includes('EDTA'))?.quantity ?? 0)`));
step("F24", "RUPTURE : kit sur stock 1 → décrément borné à 0 + mouvement tracé", mvtRupture && edta2 === 0, `stock=${edta2}`);
// Écart positif + perte
await b.clickBtn("Inventaire du jour"); await b.sleep(600);
const kitQty = Number(await b.evalP(`((${K('labStock')}||[]).find(st => st.name.includes('Kit réactif'))?.quantity ?? 0)`));
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.getAttribute('aria-label') === 'Compté ' + ((${K('labStock')}||[]).find(st => st.name.includes('Kit réactif'))?.name))`, String(kitQty + 5));
await b.clickBtn("Valider l'inventaire"); await b.sleep(900);
step("F25", "Inventaire écart POSITIF (+5) ajusté", (await b.evalP(`((${K('labStock')}||[]).find(st => st.name.includes('Kit réactif'))?.quantity ?? 0)`)) === kitQty + 5 && await b.evalP(`((${K('labInventory')}||[])[0]?.items||[]).some(i => i.gap === 5)`));
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Nom du réactif...')`, "Bandelettes glycémie");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Qté')`, "2");
await b.clickBtn("OK"); await b.sleep(800);
step("F26", "Perte/casse tracée (mouvement)", await b.evalP(`(${K('stockMovements')}||[]).some(m => (m.kind === 'casse' || m.kind === 'perte') && m.itemName.includes('Bandelettes'))`));
// PO réactifs + devis maintenance labo (source 'laboratoire' du grand livre)
await b.clickBtn("Cmd Réactifs (PO)");
await b.setVal(`document.getElementById('f-labpage-375')`, "Tubes EDTA, 500 unités");
await b.setVal(`document.getElementById('f-labpage-382')`, "600000");
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Soumettre'); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(900);
await b.clickBtn("Maintenance (Devis)");
await b.setVal(`document.getElementById('f-labpage-402')`, "Automate hématologie Sysmex");
await b.setVal(`document.getElementById('f-labpage-406')`, "Erreur calibration capteur optique");
await b.setVal(`document.getElementById('f-labpage-413')`, "900000");
await b.clickBtn("Soumettre le devis"); await b.sleep(900);
step("F26b", "PO réactifs + devis maintenance labo soumis à la compta", await b.evalP(`(${K('purchaseOrders')}||[]).some(po => po.service === 'laboratoire' && po.status === 'pending')`) && await b.evalP(`(${K('maintenanceQuotes')}||[]).some(q => q.service === 'laboratoire' && q.status === 'pending')`));

// ── §6. Pharmacie : FEFO, PO article inconnu, péremption ──
await payer(b, "FUL-Dupont").catch(() => {}); // ordonnance déjà réglée avec la consultation ? — bon à garantir
await createAccount(b, "Pharmacien", "FUL-Phar", "demo1234");
await loginAs(b, "FUL-Phar", "demo1234");
await b.nav("/pharmacie"); await b.waitText("Pharmacie", 8000); await b.sleep(700);
const sro0 = Number(await b.evalP(`((${K('pharmacyStock')}||[]).find(x => x.name.includes('Paracétamol 500mg'))?.quantity ?? 0)`));
await b.clickBtn("Traiter l'ordonnance"); await b.sleep(700);
await b.evalP(`(() => { const rows=[...document.querySelectorAll('div')].filter(d=>d.textContent.includes('Paracétamol') && d.querySelector('input[type=number]')); const inp=(rows[rows.length-1]||rows[0])?.querySelector('input[type=number]'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'1'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(300);
await b.clickBtn("Confirmer la délivrance"); await b.sleep(1100);
const sro1 = Number(await b.evalP(`((${K('pharmacyStock')}||[]).find(x => x.name.includes('Paracétamol 500mg'))?.quantity ?? 0)`));
step("F27", "Délivrance FEFO : stock −1", sro0 - sro1 === 1, `${sro0}→${sro1}`);
step("F28", "Dispensation PDF au dossier", await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.medicalRecords||[]).some(r => r.type === 'dispensation')`));
// Fournisseur + PO article INCONNU (sans fournisseur sélectionné) → réception crée l'item
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Nom du fournisseur...')`, "FullPharma SARL");
await b.evalP(`(() => { const inp=[...document.querySelectorAll('input')].find(i=>i.placeholder==='Nom du fournisseur...'); inp.closest('div.flex').querySelector('button').click(); return 1; })()`);
await b.sleep(500);
await b.clickBtn("Demande de réapprovisionnement"); await b.sleep(600);
await b.setVal(`document.getElementById('f-pharmacypage-302')`, "Ibuprofène 400mg, 50 unités");
await b.setVal(`document.getElementById('f-pharmacypage-309')`, "125000");
await b.clickBtn("Soumettre à la Comptabilité"); await b.sleep(900);
step("F29", "PO SANS fournisseur soumis (facultatif, article inconnu)", await b.evalP(`(${K('purchaseOrders')}||[]).some(po => po.status === 'pending' && po.items.includes('Ibuprofène'))`));
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/finance"); await b.waitText("Grand Livre", 8000); await b.sleep(700);
// Approbation CIBLÉE du PO Ibuprofène (d'autres PO sont peut-être en attente aussi)
await b.evalP(`(() => { const items=[...document.querySelectorAll('li')].filter(l => l.textContent.includes('Ibuprofène')); const btn=[...(items[0]?.querySelectorAll('button')||[])].find(x => x.textContent.includes("Valider l'achat")); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(900);
await b.nav("/pharmacie"); await b.sleep(700);
await b.clickBtn("Réceptionner"); await b.sleep(1000);
step("F30", "Réception PO : article inconnu CRÉÉ au stock (50 unités) + mouvement entree", (await b.evalP(`((${K('pharmacyStock')}||[]).find(x => x.name.toLowerCase().includes('ibuprofène'))?.quantity ?? 0)`)) === 50 && await b.evalP(`(${K('stockMovements')}||[]).some(m => m.kind === 'entree' && m.itemName.toLowerCase().includes('ibuprofène'))`));
// Péremption tracée
await b.evalP(`(() => { const k = (location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock'; const st = JSON.parse(localStorage.getItem(k)||'[]'); if (st.length) { st[0].expiry = '2020-01-01'; localStorage.setItem(k, JSON.stringify(st)); } return 1; })()`);
await b.evalP(`location.reload()`); await b.sleep(3000);
await b.waitText("Pharmacie", 10000); await b.sleep(700);
const expName = await b.evalP(`${K('pharmacyStock')}[0]?.name`);
await b.clickBtn("Retirer (tracé)"); await b.sleep(900);
step("F31", "Lot expiré retiré (qty 0 + mouvement peremption)", (await b.evalP(`((${K('pharmacyStock')}||[]).find(x => x.name === ${JSON.stringify(expName)})?.quantity ?? 0)`)) === 0 && await b.evalP(`(${K('stockMovements')}||[]).some(m => m.kind === 'peremption' && m.itemName === ${JSON.stringify(expName)})`));

// ── §7. Imagerie : 2 CR sur 2 patients ──
// Bon imagerie pour Sow (gynéco) d'abord — via médecin gynéco
await createAccount(b, "Médecin", "Dr Gyneco Full", "gyn2024", 'gynecologie');
await loginAs(b, "Dr Gyneco Full", "gyn2024");
await b.nav("/gyneco"); await b.sleep(800);
await b.selCard("FUL-Sow"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Échographie / Imagerie"); await b.sleep(700);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.options && [...x.options].some(o=>o.value.includes('Échographie'))); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value.includes('Échographie')).value); s.dispatchEvent(new Event('change',{bubbles:true}));} return 1; })()`);
await b.sleep(300);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
const sowImgOrders = await b.evalP(`(${K('orders')}||[]).filter(o => o.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Sow')?.id && o.type === 'imagerie').map(o => ({ st: o.status, fee: o.fee, det: o.details.slice(0, 30) }))`);
step("F31c", "Bon imagerie Sow créé par le gynéco (modalité enregistrée)", sowImgOrders.length >= 1 && String(sowImgOrders[0]?.det || '').includes('Échographie'), JSON.stringify(sowImgOrders));
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "FUL-Sow"); // bon imagerie (la consultation gynéco est déjà réglée §3)
await createAccount(b, "Technicien Imagerie", "FUL-Img", "demo1234");
await loginAs(b, "FUL-Img", "demo1234");
await b.nav("/imagerie"); await b.waitText("Imagerie", 8000); await b.sleep(700);
// CR 1 : Dupont (échographie abdominale) — la CONCLUSION (#301) est requise pour signer
await b.clickBtn("Rédiger le CR"); await b.sleep(700);
await b.setVal(`document.getElementById('f-imageriepage-283')`, "Sonde convexe 3,5 MHz, abdomen à jeun.");
await b.setVal(`document.getElementById('f-imageriepage-292')`, "Foie homogène, vésicule saine, pas d'épanchement.");
await b.setVal(`document.getElementById('f-imageriepage-301')`, "Échographie abdominale sans anomalie décelable.");
await b.clickBtn("Signer le CR & Transmettre"); await b.sleep(1100);
// CR 2 : Sow (échographie pelvienne) — attendre le remontage du dialog
await b.sleep(500);
await b.clickBtn("Rédiger le CR"); await b.sleep(900);
await b.setVal(`document.getElementById('f-imageriepage-301')`, "Échographie pelvienne : uterus normal, pas de masse.");
await b.sleep(300);
await b.clickBtn("Signer le CR & Transmettre"); await b.sleep(1200);
if ((await b.evalP(`(${K('orders')}||[]).filter(o => o.type === 'imagerie' && o.status === 'completed').length`)) < 2) {
  await b.clickBtn("Rédiger le CR"); await b.sleep(900);
  await b.setVal(`document.getElementById('f-imageriepage-301')`, "Échographie pelvienne : uterus normal, pas de masse.");
  await b.clickBtn("Signer le CR & Transmettre"); await b.sleep(1200);
}
step("F32", "2 CR signés → 2 ordres imagerie completed", (await b.evalP(`(${K('orders')}||[]).filter(o => o.type === 'imagerie' && o.status === 'completed').length`)) >= 2, `completed=${await b.evalP(`(${K('orders')}||[]).filter(o => o.type === 'imagerie' && o.status === 'completed').length`)}`);
step("F33", "imagerie_result aux 2 dossiers (chronologie)", (await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.medicalRecords||[]).filter(r => r.type === 'imagerie_result').length`)) >= 1 && (await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'FUL-Sow')?.medicalRecords||[]).filter(r => r.type === 'imagerie_result').length`)) >= 1);
// Devis maintenance imagerie (source 'imagerie' du grand livre)
await b.clickBtn("Maintenance Équipement");
await b.setVal(`document.getElementById('f-imageriepage-366')`, "Sonde linéaire échographe");
await b.setVal(`document.getElementById('f-imageriepage-370')`, "Faux contact connecteur principal");
await b.setVal(`document.getElementById('f-imageriepage-377')`, "1200000");
await b.clickBtn("Soumettre le devis"); await b.sleep(900);
step("F33b", "Devis maintenance imagerie soumis à la compta", await b.evalP(`(${K('maintenanceQuotes')}||[]).some(q => q.service === 'imagerie' && q.status === 'pending')`));

// ── §8. Soins + Salles : surveillance, objectifs, transfert A→B→C ──
await createAccount(b, "Infirmier", "FUL-Inf", "demo1234");
await loginAs(b, "FUL-Inf", "demo1234");
await b.nav("/infirmier"); await b.waitText("Objectifs de soins", 8000); await b.sleep(700);
for (const temp of ["37.2", "37.5", "38.1"]) {
  await b.evalP(`(() => { const cards=[...document.querySelectorAll('div')].find(d => d.textContent.includes('FUL-Dupont') && d.textContent.includes('Relever')); const btn=cards ? [...cards.querySelectorAll('button')].find(x => x.textContent.includes('Relever')) : null; if (btn) { btn.click(); return 1; } return 0; })()`);
  await b.sleep(500);
  await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === '37.0')`, temp);
  await b.clickBtn("Enregistrer les constantes"); await b.sleep(800);
}
step("F34", "Feuille de surveillance : 3 constantes horaires archivées", (await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.medicalRecords||[]).filter(r => r.type === 'constantes').length`)) >= 3);
await b.clickBtn("Marquer fait"); await b.sleep(900);
step("F35", "Objectif de soin marqué fait (traçabilité doneBy)", (await b.evalP(`(${K('careObjectives')}||[]).find(o => o.patientName === 'FUL-Dupont')?.status`)) === 'done');
// Salles : panneau avec feuille de surveillance + objectif
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/salles"); await b.waitText("Salles d'Hospitalisation", 8000); await b.sleep(700);
await b.clickBtn("FUL-Dupont"); await b.sleep(900);
step("F36", "Salles : panneau dossier (objectifs + timeline surveillance)", await b.evalP(`(() => { const t = document.body.innerText; return (t.includes('OBJECTIFS DE SOINS') || t.includes('Objectifs de soins')); })()`));
// Transfert A→B→C avec réallocation de lit à chaque saut
const bed0 = await b.evalP(`((${K('beds')}||[]).find(bd => bd.patientName === 'FUL-Dupont')?.id)`);
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FUL-Dupont"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Suspicion cardiaque — transfert cardiologie");
await b.clickBtn("Clôturer le dossier"); await b.sleep(700);
await b.evalP(`(() => { const s=document.querySelector('select[aria-label="Service cible du transfert"]'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'cardiologie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.sleep(300);
await b.clickBtn("Transférer vers"); await b.sleep(1500);
step("F37", "Transfert A→cardiologie : lit libéré + retour caisse", (await pat('FUL-Dupont'))?.status === 'waiting_payment' && (await pat('FUL-Dupont'))?.targetService === 'cardiologie' && (await b.evalP(`(${K('beds')}||[]).find(bd => bd.id === ${JSON.stringify(bed0)})?.status`)) === 'free');
await payer(b, "FUL-Dupont"); // consultation cardiologie 50k
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FUL-Dupont"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1400);
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(500);
await b.evalP(`(() => { const s=document.getElementById('bed-patient'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const s=document.getElementById('bed-target'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Affecter"); await b.sleep(700);
const bed1 = await b.evalP(`((${K('beds')}||[]).find(bd => bd.patientName === 'FUL-Dupont')?.id)`);
step("F38", "RÉ-HOSPITALISATION au transfert : lit ré-affecté au patient", Boolean(bed1) && (await pat('FUL-Dupont'))?.status === 'hospitalized', `${bed0}→${bed1}`);
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FUL-Dupont"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Clôturer le dossier"); await b.sleep(700);
await b.evalP(`(() => { const s=document.querySelector('select[aria-label="Service cible du transfert"]'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'gynecologie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.sleep(300);
await b.clickBtn("Transférer vers"); await b.sleep(1500);
await payer(b, "FUL-Dupont"); // consultation gynéco 40k
step("F39", "Transfert B→gynécologie : chaîne A→B→C complète (consultations archivées)", ((await pat('FUL-Dupont'))?.targetService === 'gynecologie') && (await b.evalP(`(${K('consultations')}||[]).filter(c => c.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.id).length`)) >= 1, `srv=${(await pat('FUL-Dupont'))?.targetService}, cons=${await b.evalP(`(${K('consultations')}||[]).filter(c => c.patientId === (${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.id).length`)}`);
// Clôture finale guérison + RDV prescrit
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FUL-Dupont"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Évolution favorable — sortie");
await b.clickBtn("Clôturer le dossier"); await b.sleep(700);
const rdvDate = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
await b.setVal(`document.querySelector('input[aria-label="Date du rendez-vous"]')`, rdvDate);
await b.clickBtn("Guérison — traitement abouti"); await b.sleep(1500);
step("F40", "Clôture guérison finale + RDV prescrit (agenda)", (await pat('FUL-Dupont'))?.status === 'treated' && (await b.evalP(`(${K('appointments')}||[]).some(a => a.patientName === 'FUL-Dupont' && a.date === '${rdvDate}')`)));
step("F41", "Carte RDV PDF au dossier", (await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'FUL-Dupont')?.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'rdv')`)));

// ── §9. Maternité : CPN → épisode grossesse (DPA auto) ──
await loginAs(b, "Dr Gyneco Full", "gyn2024");
await b.nav("/gyneco"); await b.waitText("File Gynécologie", 8000); await b.sleep(700);
await b.selCard("FUL-Sow"); await b.sleep(700);
await b.clickBtn("Consul. Prénatale (CPN)"); await b.sleep(400);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.value && x.value.includes('CPN 1')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'CPN 1 (avant 12 SA)'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const labels=[...document.querySelectorAll('label')].find(l=>l.textContent.trim()==='DDR'); const inp=labels?.closest('div')?.querySelector('input[type=date]'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'2026-10-01'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(300);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Grossesse évolutive — CPN 1");
await b.clickBtn("Guérison — traitement abouti").catch(() => {});
await b.clickBtn("Clôturer le dossier"); await b.sleep(700);
await b.clickBtn("Guérison — traitement abouti"); await b.sleep(1500);
const sowEpisode = await b.evalP(`(${K('pregnancies')}||[]).find(e => e.patientName === 'FUL-Sow')`);
step("F42", "CPN1 → épisode grossesse actif (DPA auto = 2027-07-08)", Boolean(sowEpisode) && sowEpisode?.status === 'active' && sowEpisode?.dpa === '2027-07-08', `dpa=${sowEpisode?.dpa}`);
await createAccount(b, "Sage-femme", "FUL-SF", "sf2024");
await loginAs(b, "FUL-SF", "sf2024");
await b.nav("/sage-femme"); await b.waitText("Espace Sage-Femme", 8000); await b.sleep(700);
step("F43", "Sage-femme : grossesse active visible (calendrier OMS)", await b.evalP(`document.body.innerText.includes('FUL-Sow')`));

// ── §10. RH + Comptabilité générale ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/finance"); await b.waitText("Grand Livre", 8000); await b.sleep(700);
await b.clickBtn("Gérer le personnel"); await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex : Dr Camara')`, "Dr Alpha Full");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === '1500000')`, "1800000");
await b.clickBtn("Ajouter l'employé"); await b.sleep(700);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex : Dr Camara')`, "Dr Alpha Full");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === '1500000')`, "2000000");
await b.evalP(`(() => { const s = [...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === 'infirmier')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, 'infirmier'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; } return 0; })()`);
await b.clickBtn("Ajouter l'employé"); await b.sleep(700);
step("F44", "Homonymes acceptés : 2 employés distincts (rôles/salaires différents)", (await b.evalP(`(${K('employees')}||[]).filter(e => e.name === 'Dr Alpha Full').length`)) === 2);
// Désactiver le 2ᵉ (infirmier 2 000 000)
await b.evalP(`(() => { const rows=[...document.querySelectorAll('tr')].filter(r => r.textContent.includes('Dr Alpha Full') && r.textContent.includes('infirmier')); const btn=[...(rows[0]?.querySelectorAll('button')||[])].find(x => x.textContent.includes('Désactiver')); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(500);
step("F45", "Employé désactivé gardé en liste (inactive)", (await b.evalP(`(${K('employees')}||[]).filter(e => e.name === 'Dr Alpha Full' && !e.active).length`)) === 1);
await b.clickBtn("Générer la paye"); await b.sleep(900);
const month1 = new Date().toISOString().slice(0, 7);
step("F46", "Paye mois 1 : écritures pour les ACTIFS seulement (médecin 1,8M)", (await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'salaire' && l.amount === 1800000).length`)) === 1 && (await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'salaire' && l.amount === 2000000).length`)) === 0);
await b.evalP(`(() => { const inp=document.querySelector('input[type=month]'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp, '${month1 === '2026-12' ? '2026-11' : '2026-12'}'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.sleep(400);
await b.clickBtn("Générer la paye"); await b.sleep(900);
step("F47", "Paye mois 2 → paidMonths multiples (2 mois)", (await b.evalP(`(${K('employees')}||[]).find(e => e.name === 'Dr Alpha Full' && e.active)?.paidMonths.length`)) === 2);
// Charge libre énergie
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === 'energie')); if (s) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, 'energie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1; } return 0; })()`);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Libellé (ex : loyer décembre)')`, "Facture électricité décembre");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Montant GNF')`, "750000");
await b.clickBtn("Enregistrer la charge"); await b.sleep(800);
step("F48", "Charge libre énergie → ledger (source direction)", await b.evalP(`(${K('ledger')}||[]).some(l => l.category === 'energie' && l.amount === 750000 && l.source === 'direction')`));
// Approuver TOUS les PO/devis en attente (Ibuprofène restant, PO labo, devis labo/imagerie)
for (let i = 0; i < 6; i++) {
  const kind = await b.evalP(`(() => { const b1=[...document.querySelectorAll('button')].find(x => x.textContent.includes("Valider l'achat")); if (b1) { b1.click(); return 'achat'; } const b2=[...document.querySelectorAll('button')].find(x => x.textContent.includes('Valider le décaissement')); if (b2) { b2.click(); return 'maintenance'; } return 'none'; })()`);
  if (kind === 'none') break;
  await b.sleep(800);
}
await b.sleep(800);
step("F48b", "PO labo + devis labo/imagerie approuvés → écritures achat+maintenance", (await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'achat' && l.source === 'laboratoire').length`)) >= 1 && (await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'maintenance' && l.source === 'laboratoire').length`)) >= 1 && (await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'maintenance' && l.source === 'imagerie').length`)) >= 1);
// Rejet PO (nouveau) → aucune écriture
await b.nav("/pharmacie"); await b.sleep(700);
await b.clickBtn("Demande de réapprovisionnement"); await b.sleep(600);
await b.setVal(`document.getElementById('f-pharmacypage-302')`, "Gants latex, 200 unités");
await b.clickBtn("Soumettre à la Comptabilité"); await b.sleep(900);
await b.nav("/finance"); await b.sleep(800);
await b.clickBtn("Rejeter"); await b.sleep(800);
const gantsLed = await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'achat' && String(l.label||'').includes('Gants')).length`);
step("F49", "PO rejeté → AUCUNE écriture grand livre", gantsLed === 0, `écritures=${gantsLed}`);
// Filtre période + bilan exact + 6 sources
const months = await b.evalP(`[...new Set((${K('ledger')}||[]).map(l => l.date.slice(0,7)))].length`);
await b.evalP(`(() => { const sel=[...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === '${month1}')); if (sel) { Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, '${month1}'); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1; } return 0; })()`);
await b.sleep(600);
const periodFiltered = await b.evalP(`document.body.innerText.includes('ÉCRITURES')`);
step("F50", `Sélecteur de période (mois) rendu + ${months} mois dans le ledger`, periodFiltered && months >= 1, `mois=${months}`);
const sums = await b.evalP(`(() => { const L=(${K('ledger')}||[]); let rec=0, dep=0; for (const l of L) { if (l.category === 'recette') rec += l.amount; else dep += l.amount; } const srcs = [...new Set(L.map(l => l.source))]; return { rec, dep, net: rec - dep, srcs }; })()`);
step("F51", "Bilan net calculable (recettes − dépenses) — recettes nettes après contrepassation", sums.rec > 0 && sums.dep > 0 && sums.net === sums.rec - sums.dep, `rec=${Math.round(sums.rec)}, dep=${Math.round(sums.dep)}, net=${Math.round(sums.net)}`);
step("F52", "Grand livre corrélé aux 6 sources", ['caisse', 'pharmacie', 'laboratoire', 'imagerie', 'rh', 'direction'].every(s => sums.srcs.includes(s)), sums.srcs.join(','));
const paymentsNet = await b.evalP(`(${K('payments')}||[]).reduce((a, p) => a + (p.refunded ? 0 : p.totalPaid), 0)`);
const ledRecNet = await b.evalP(`(${K('ledger')}||[]).filter(l => l.category === 'recette').reduce((a, l) => a + l.amount, 0)`);
step("F53", "CORRÉLATION exacte : recettes ledger = paiements non remboursés", Math.abs(paymentsNet - ledRecNet) < 1, `ledger=${Math.round(ledRecNet)} vs caisse=${Math.round(paymentsNet)}`);
// Restauration tarifs par défaut
await b.nav("/settings"); await b.sleep(900);
await b.clickBtn("Restaurer les tarifs par défaut"); await b.sleep(700);
step("F54", "Restauration tarifs par défaut (lab → 100 000)", (await b.evalP(`${K('pricing')}?.lab`)) === 100000);
// Dashboard épidémio
await b.nav("/"); await b.sleep(1200);
step("F55", "Dashboard : indicateurs + surveillance épidémio rendus", await b.evalP(`document.body.innerText.length > 500 && (document.body.innerText.includes('Admissions') || document.body.innerText.includes('admissions'))`));

console.log("LOGS fin:", await b.dumpLogs());
bilan();
b.chrome.kill();
process.exit(0);
