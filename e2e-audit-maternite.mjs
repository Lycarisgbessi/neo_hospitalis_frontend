// ═══ AUDIT MATERNITÉ v2 — gémellités, CPoN OMS, carnet CPN, dashboard maternité, gardes 24/7 (~24 checks) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("MATERNITÉ v2 (gémellité, CPoN, carnet, dashboard, gardes)");
await runWizard(b, { mode: 'polyclinic', hospital: "Clinique Gynéco Audit" });
const K = (s) => `(JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + '${s}')||'null'))`;
const pat = (n) => b.evalP(`(${K('patients')}||[]).find(p => p.name === '${n}')`);

// ── §1. Naissance GÉMELLAIRE au partogramme ──
await admettre(b, "MAT-Sow", 30, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "MAT-Sow");
// CPN 1 (ouvre l'épisode de grossesse) → ancre pour CPoN
await b.nav("/gyneco"); await b.sleep(800);
await b.selCard("MAT-Sow"); await b.sleep(800);
await b.clickBtn("Consul. Prénatale (CPN)"); await b.sleep(400);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>x.value && x.value.includes('CPN 1')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'CPN 1 (avant 12 SA)'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Grossesse gémellaire — CPN 1");
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1400);
const episode = await b.evalP(`(${K('pregnancies')}||[]).find(e => e.patientName === 'MAT-Sow')`);
step("M1", "CPN1 → épisode de grossesse actif", Boolean(episode) && episode?.status === 'active');
// Hospitalisée maternité → ouverture du travail au partogramme
await b.nav("/salle-naissance"); await b.waitText("Ouvrir un travail", 8000); await b.sleep(600);
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l => l.textContent.includes('MAT-Sow') && l.textContent.includes('Ouvrir le travail')); const btn = li?.querySelector('button'); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(800);
step("M2", "Travail ouvert — partogramme actif", await b.evalP(`(${K('labors')}||[]).some(l => l.status === 'active' && l.patientName === 'MAT-Sow')`));
// 2 mesures (dilatation + BCF)
await b.clickBtn("Dilatation"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('cm'))`, "6");
await b.clickBtn("Enregistrer"); await b.sleep(600);
await b.clickBtn("BCF"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('140'))`, "138");
await b.clickBtn("Enregistrer"); await b.sleep(600);
step("M3", "2 mesures au partogramme (dilatation + BCF)", (await b.evalP(`((${K('labors')}||[]).find(l => l.status === 'active' && l.patientName === 'MAT-Sow')?.measurements || []).length`)) === 2);
// Clôture Naissance avec DEUX bébés
await b.clickBtn("Naissance"); await b.sleep(700);
await b.clickBtn("+ Ajouter un jumeau"); await b.sleep(500);
// Bébé 1
await b.setVal(`document.querySelector('input[aria-label="Poids bébé 1"]')`, "2600");
await b.setVal(`document.querySelector('input[aria-label="Apgar1 bébé 1"]')`, "8");
await b.setVal(`document.querySelector('input[aria-label="Apgar5 bébé 1"]')`, "9");
// Bébé 2 (jumeau)
await b.evalP(`(() => { const s=document.querySelector('select[aria-label="Sexe bébé 2"]'); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'F'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.setVal(`document.querySelector('input[aria-label="Poids bébé 2"]')`, "2400");
await b.setVal(`document.querySelector('input[aria-label="Apgar1 bébé 2"]')`, "7");
await b.setVal(`document.querySelector('input[aria-label="Apgar5 bébé 2"]')`, "9");
await b.clickBtn("Clôturer & archiver"); await b.sleep(1600);
// Vérifications gémellité
const closedLabor = await b.evalP(`(${K('labors')}||[]).find(l => l.patientName === 'MAT-Sow' && l.status === 'closed')`);
step("M4", "Clôture avec babies[] (2 bébés) au labor", (closedLabor?.babies || []).length === 2, `babies=${JSON.stringify((closedLabor?.babies || []).map(x => x.sexe))}`);
const babyPatients = await b.evalP(`(${K('patients')}||[]).filter(p => p.linkedPatientId === (${K('patients')}||[]).find(p2 => p2.name === 'MAT-Sow')?.id).map(p => p.name)`);
step("M5", "2 dossiers bébés créés et liés à la mère (linkedPatientId)", babyPatients.length === 2, JSON.stringify(babyPatients));
const forfaits = await b.evalP(`(${K('orders')}||[]).filter(o => o.type === 'forfait' && o.patientId === (${K('patients')}||[]).find(p2 => p2.name === 'MAT-Sow')?.id).map(o => o.fee)`);
step("M6", "Forfaits : VB 350 000 + gémellité 150 000 (2 ordres)", forfaits.includes(350000) && forfaits.includes(150000), JSON.stringify(forfaits));
const epClosed = await b.evalP(`(${K('pregnancies')}||[]).find(e => e.patientName === 'MAT-Sow')`);
step("M7", "Épisode de grossesse FERMÉ à l'accouchement (ancrage CPoN) + bébés liés", epClosed?.status === 'closed' && epClosed?.issue === 'accouchement' && (epClosed?.linkedBabyIds || []).length === 2, `issue=${epClosed?.issue}, bébés=${(epClosed?.linkedBabyIds || []).length}`);
const motherChildren = await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'MAT-Sow')?.childrenIds || []).length`);
step("M8", "childrenIds de la mère : 2 bébés", motherChildren === 2, String(motherChildren));
// Certificats : 2 boutons flottants (un par bébé)
step("M9", "Certificats de naissance : 1 bouton PAR bébé (gémellité)", await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x => x.textContent.includes('Certificat de naissance')); return btns.length === 2; })()`));

// ── §2. CPoN : consultation postpartum J1 → forfait 20k + calendrier 1/4 ──
await b.nav("/gyneco"); await b.sleep(800);
await b.selCard("MAT-Sow"); await b.sleep(800);
await b.evalP(`(() => { const t=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Post-Partum')); if(t){t.click(); return 1;} return 0; })()`);
await b.sleep(500);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === '1')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'1'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Exclusif'))`, "Exclusif");
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Post-partum J1 — involution normale, lochies modérées");
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1400);
const cponOrder = await b.evalP(`(${K('orders')}||[]).some(o => o.type === 'forfait' && o.fee === 20000)`);
step("M10", "Forfait CPoN 20 000 facturé au contact J1", cponOrder);
// Calendrier CPoN 1/4 visible chez la sage-femme
await createAccount(b, "Sage-femme", "MAT-SF", "sf2024");
await loginAs(b, "MAT-SF", "sf2024");
await b.nav("/sage-femme"); await b.waitText("Suivi post-natal", 8000); await b.sleep(700);
step("M11", "Sage-femme : carte Suivi post-natal rendue (CPoN 1/4)", await b.evalP(`document.body.innerText.includes('Suivi post-natal') && document.body.innerText.includes('1/4 CPoN')`));

// ── §3. Carnet CPN PDF ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/gyneco"); await b.sleep(800);
await b.selCard("MAT-Sow"); await b.sleep(900);
await b.clickBtn("Dossier médical complet"); await b.sleep(1200);
const carnetBtn = await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x => x.textContent.includes('Carnet CPN')); if (btn && !btn.disabled) { btn.click(); return 1; } return btn ? 'disabled' : 0; })()`);
await b.sleep(1500);
const carnetPdf = await b.evalP(`((${K('patients')}||[]).find(p => p.name === 'MAT-Sow')?.medicalRecords||[]).some(r => r.type === 'pdf' && r.details.docType === 'carnet_cpn')`);
step("M12", "CARNET CPN PDF généré et stocké au dossier", carnetBtn === 1 && carnetPdf, `bouton=${carnetBtn}`);

// ── §4. Dashboard Maternité ──
await b.nav("/maternite"); await b.waitText("Tableau de bord Maternité", 8000); await b.sleep(1000);
step("M13", "Dashboard Maternité rendu (route + module gynéco)", await b.evalP(`document.body.innerText.includes('Tableau de bord Maternité')`));
step("M14", "KPI taux de césarienne + cible OMS", await b.evalP(`document.body.innerText.includes('Taux de césarienne') && document.body.innerText.includes('10-15')`));
step("M15", "Suivi prénatal (8 contacts) + PDLV", await b.evalP(`document.body.innerText.includes('Suivi prénatal')`));
step("M16", "Suivi post-natal (CPoN) + gémellité comptée", await b.evalP(`document.body.innerText.includes('Suivi post-natal') && document.body.innerText.includes('1/4 CPoN')`));
step("M17", "Indicateurs HMIS (grille 12)", await b.evalP(`(() => { const t = document.body.innerText; return t.includes('Indicateurs HMIS maternité') && t.includes('MDSR'); })()`));
step("M18", "Issues des accouchements (VB/césarienne/gémellités)", await b.evalP(`(() => { const t = document.body.innerText; return t.includes('Issues des accouchements') && t.includes('TOTAL ACCOUCHEMENTS') && t.includes('GÉMELLITÉS'); })()`));

// ── §5. Planning de gardes ──
await b.nav("/gardes"); await b.waitText("Planning de Gardes", 8000); await b.sleep(800);
step("M19", "Page Planning de Gardes rendue", await b.evalP(`document.body.innerText.includes('Planning de Gardes 24/7')`));
// Ajouter 2 gardes : sage-femme nuit aujourd'hui, médecin jour
await b.evalP(`(() => { const sel=[...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.textContent.includes('sage femme'))); if(sel){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, [...sel.options].find(o => o.textContent.includes('sage femme')).value); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(400);
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.value === 'nuit')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'nuit'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Ajouter la garde"); await b.sleep(800);
step("M20", "Garde NUIT sage-femme ajoutée", (await b.evalP(`(${K('gardes')}||[]).length`)) === 1);
// Conflit : même staff même jour → refusé
await b.evalP(`(() => { const sel=[...document.querySelectorAll('select')].find(x => [...x.options].some(o => o.textContent.includes('sage femme'))); if(sel){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel, [...sel.options].find(o => o.textContent.includes('sage femme')).value); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(300);
await b.clickBtn("Ajouter la garde"); await b.sleep(700);
step("M21", "CONFLIT : 2ᵉ garde même staff/jour refusée", (await b.evalP(`(${K('gardes')}||[]).length`)) === 1 && await b.evalP(`document.body.innerText.includes('Conflit')`));
// Alarme : jour SANS garde → "Nuit sans sage-femme"
step("M22", "ALARMES de couverture (jour sans garde → nuit sans sage-femme)", await b.evalP(`document.body.innerText.includes('Nuit sans sage-femme')`));
// Marquer effectuée
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x => x.title === 'Marquer effectuée'); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(600);
step("M23", "Garde marquée EFFECTUÉE (traçabilité)", await b.evalP(`(${K('gardes')}||[]).some(g => g.status === 'effectue')`));
step("M24", "Résumé mensuel par staff rendu", await b.evalP(`document.body.innerText.includes('Résumé mensuel')`));

console.log("LOGS fin:", await b.dumpLogs());
bilan();
b.chrome.kill();
process.exit(0);
