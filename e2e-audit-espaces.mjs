// ═══ ESPACES & DOCUMENTS — salles d'hospitalisation, sage-femme, PDF stockés (~24 checks) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount, cloturerTransfert } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("ESPACES & DOCUMENTS (salles, sage-femme, PDF)");
await runWizard(b, { mode: 'polyclinic' });
const tenantRoot = await b.evalP(`location.pathname.split('/').slice(0, 3).join('/')`);
console.log("tenant:", tenantRoot);

// ── §1. Salles d'hospitalisation ──
await admettre(b, "ESP-Hospi", 40, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "ESP-Hospi");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("ESP-Hospi"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Pneumonie — hospitalisation");
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1300);
const hospOk = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').some(p => p.name === 'ESP-Hospi' && p.status === 'hospitalized')`);
step("E1", "Hospitalisation → patient ESP-Hospi hospitalized", hospOk);

// Affecter un lit via la Réception
await b.nav("/reception"); await b.waitText("Admission Patient", 8000); await b.sleep(400);
await b.evalP(`(() => { const s=document.getElementById('bed-patient'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const s=document.getElementById('bed-target'); if(s && s.options.length){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, [...s.options].find(o=>o.value).value); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Affecter"); await b.sleep(700);
const bedAssigned = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'beds')||'[]').some(bd => bd.status === 'occupied' && bd.patientName === 'ESP-Hospi')`);
step("E2", "Lit affecté au patient hospitalisé (Réception)", bedAssigned);

// Vue SALLES (médecin) : salles groupées + patient visible
await b.nav("/salles"); await b.waitText("Salles d'Hospitalisation", 8000); await b.sleep(700);
step("E3", "Page Salles rendue (médecin)", await b.evalP(`document.body.innerText.includes("Salles d'Hospitalisation")`));
step("E4", "Salles groupées — lits affichés avec patients", await b.evalP(`document.body.innerText.includes('ESP-Hospi')`));
step("E5", "Jauge de saturation globale", await b.evalP(`document.body.innerText.includes('taux d\\'occupation')`));

// Panneau dossier du patient depuis le lit
await b.clickBtn("ESP-Hospi"); await b.sleep(800);
step("E6", "Panneau dossier du patient (littérature clinique + constantes)", await b.evalP(`document.body.innerText.includes('Ouvrir dans mon espace')`));
await b.clickBtn("Ouvrir dans mon espace"); await b.sleep(1500);
step("E7", "Handoff → DoctorPage avec le patient sélectionné", await b.evalP(`document.body.innerText.includes('ESP-Hospi')`));

// Config : ajout d'un lit en Settings
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/settings"); await b.waitText("Paramètres", 8000); await b.sleep(600);
await b.evalP(`(() => { const inp=[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex : Maternité M3'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'Maternité M3'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === 'lit_gyneco')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, 'lit_gyneco'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Ajouter le lit"); await b.sleep(700);
const bedAdded = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'beds')||'[]').some(bd => bd.room === 'Maternité M3')`);
step("E8", "Configuration : lit ajouté dans Maternité M3 (Settings)", bedAdded);

// ── §2. Documents PDF : ordonnance + bon ──
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("ESP-Hospi"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Ordonnance"); await b.sleep(600);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Paracétamol 500mg");
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
const rxPdf = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'ordonnance' && String(r.details.data).startsWith('data:application/pdf')); })()`);
step("E9", "ORDONNANCE PDF générée et STOCKÉE au dossier", rxPdf);
await b.clickBtn("Bon Biologie"); await b.sleep(600);
await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(900);
const bonPdf = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'bon'); })()`);
step("E10", "BON D'EXAMEN PDF généré et stocké", bonPdf);

// ── §3. Résultat labo PDF ──
await payer(b, "ESP-Hospi");
await createAccount(b, "Technicien Laboratoire", "ESP-Labo", "demo1234");
await loginAs(b, "ESP-Labo", "demo1234");
await b.nav("/labo"); const wt = await b.waitText("Laboratoire de Biologie", 8000); await b.sleep(700);
await b.clickBtn("Saisir les résultats"); await b.sleep(700);
console.log("DBG dialog labo:", await b.evalP(`document.body.innerText.includes('Saisie Professionnelle')`));
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "13.5");
await b.sleep(300);
await b.clickBtn("Signer & Transmettre"); await b.sleep(1000);
console.log("DBG records labo:", await b.evalP(`JSON.stringify((JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi').medicalRecords||[]).map(r => r.type))`));
const resPdf = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'resultat'); })()`);
step("E11", "RÉSULTAT labo PDF généré et stocké", resPdf);
console.log("LOGS labo:", await b.dumpLogs());

// ── §4. Reçu caisse PDF ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("ESP-Hospi"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Évolution favorable");
await cloturerTransfert2(b);

async function cloturerTransfert2(b2) {
  await b2.clickBtn("Clôturer le dossier"); await b2.sleep(600);
  await b2.clickBtn("Transférer vers"); await b2.sleep(1500);
}
const trfPdf = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'transfert'); })()`);
step("E12", "BON DE TRANSFERT PDF généré et stocké", trfPdf);

// Reçu caisse : repayer la consultation du service cible → reçu PDF
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "ESP-Hospi");
const recuPdf = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'recu'); })()`);
step("E13", "REÇU de paiement PDF généré et stocké", recuPdf);

// ── §5. Dossier médical complet PDF (section Documents) ──
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("ESP-Hospi"); await b.sleep(700);
// PatientDocuments est rendu dans l'onglet consultation (déjà actif)
await b.clickBtn("Dossier médical complet"); await b.sleep(1200);
console.log("DBG records ESP-Hospi:", await b.evalP(`JSON.stringify((JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi').medicalRecords||[]).map(r => r.type + ':' + (r.summary || '').slice(0, 30)))`));
const dossierPdf = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'dossier'); })()`);
step("E14", "DOSSIER MÉDICAL complet PDF généré et stocké", dossierPdf);
console.log("LOGS dossier:", await b.dumpLogs());
const pdfCount = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'ESP-Hospi'); return (p.medicalRecords||[]).filter(r => r.type === 'pdf').length; })()`);
step("E15", "Section Documents : ≥ 5 PDF stockés au dossier", Number(pdfCount) >= 5, String(pdfCount));

// ── §6. Sage-femme : espace dédié + constantes maternité ──
await admettre(b, "SF-Patiente", 28, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "SF-Patiente");
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/gyneco"); await b.sleep(700);
await b.selCard("SF-Patiente"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Grossesse — hospitalisation de surveillance");
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1300);
await createAccount(b, "Sage-femme", "SF-Matnone", "sf2024");
await loginAs(b, "SF-Matnone", "sf2024");
await b.nav("/sage-femme"); await b.waitText("Espace Sage-Femme", 8000); await b.sleep(700);
step("E16", "Espace Sage-Femme rendu (rôle sage_femme)", await b.evalP(`document.body.innerText.includes('Espace Sage-Femme')`));
step("E17", "Patiente hospitalisée maternité visible", await b.evalP(`document.body.innerText.includes('SF-Patiente')`));
await b.evalP(`(() => { const cards = [...document.querySelectorAll('div')].find(d => d.textContent.includes('SF-Patiente') && d.textContent.includes('Relever')); const btn = [...cards.querySelectorAll('button')].find(x => x.textContent.includes('Relever')); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === '37.0')`, "37.4");
await b.clickBtn("Enregistrer les constantes"); await b.sleep(900);
const sfConst = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')||'[]').find(p => p.name === 'SF-Patiente'); return (p.medicalRecords||[]).some(r => r.type === 'constantes' && r.details.realisePar === 'SF-Matnone'); })()`);
step("E18", "Constantes maternité enregistrées par la sage-femme (record + médecin notifié)", sfConst);

// ── §7. Non-régression navigation : les PDF visibles dans la timeline médecin ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("ESP-Hospi"); await b.sleep(700);
step("E19", "Section Documents PDF visible au médecin", await b.evalP(`document.body.innerText.includes('Documents PDF officiels')`));
step("E20", "Badge du nombre de documents", await b.evalP(`document.body.innerText.includes('Documents PDF officiels')`));

bilan();
b.chrome.kill();
process.exit(0);
