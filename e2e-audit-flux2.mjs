// ═══ FLUX 2 — Refonte des flux métier : continuation/hospitalisation, automatisation
// pharmacie·labo·imagerie, traçabilité médecin, épisodes de soins (~28 checks) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount, cloturerGueri, cloturerTransfert } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("FLUX 2 (refonte métier)");
await runWizard(b, { mode: 'polyclinic' });

// ── §1. Hospitalisation SANS diagnostic + épisode de soins ──
await admettre(b, "FL2-Hospi", 45, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "FL2-Hospi");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FL2-Hospi"); await b.sleep(600);
// épisode ouvert à la sélection du dossier
const epActive = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'episodes')||'[]').find(e => e.status === 'active')`);
step("F2-1", "Sélection du dossier → épisode de soins actif ouvert", Boolean(epActive), epActive?.id ?? 'aucun');
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
// PAS de diagnostic saisi — hospitaliser directement
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1300);
const hospiPat = await b.getPat("FL2-Hospi");
step("F2-2", "Hospitalisation SANS diagnostic → status hospitalized", hospiPat.status === 'hospitalized', hospiPat.status);
const admConsult = await b.evalP(`(() => { const cs = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'consultations')); const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); return p.history.length ? cs.find(c => c.id === p.history[p.history.length - 1]) : null; })()`);
step("F2-3", "Consultation d'admission enregistrée (« En cours d'investigation »)", admConsult?.finalDiagnosis === "En cours d'investigation", admConsult?.finalDiagnosis);
const epAfter = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'episodes')||'[]').find(e => e.status === 'active')`);
step("F2-4", "Épisode actif contient la consultation d'admission", Boolean(epAfter) && epAfter.consultationIds.includes(admConsult.id), JSON.stringify(epAfter?.consultationIds?.length ?? 0));

// ── §2. Poursuite des soins : ordres pendant l'hospitalisation ──
await b.selCard("FL2-Hospi"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Ordonnance"); await b.sleep(600);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Paracétamol 500mg");
await b.clickBtn("Valider & Enregistrer"); await b.sleep(700);
const ordAfter = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); return JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).filter(o => o.patientId === p.id && o.status === 'pending').length; })()`);
step("F2-5", "Ordonnance posée pendant l'hospitalisation (continuation)", ordAfter >= 1, String(ordAfter));

// ── §3. Labo : catalogue + flag auto + critique ──
await createAccount(b, "Technicien Laboratoire", "FL2-Labo", "demo1234");
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FL2-Hospi"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Bon Biologie"); await b.sleep(500);
await b.evalP(`(() => { const l=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()==='NFS'); if(l)l.querySelector('input').click(); return 1; })()`);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(700);
await payer(b, "FL2-Hospi");
await loginAs(b, "FL2-Labo", "demo1234");
await b.nav("/labo"); await b.sleep(700);
await b.clickBtn("Saisir les résultats"); await b.sleep(700);
// paramètre libre 'NFS' → remplacer par Hémoglobine (auto unit/référence)
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Paramètre libre')`, "Hémoglobine");
await b.sleep(300);
const autoRef = await b.evalP(`(() => { const i=[...document.querySelectorAll('div')].find(d => d.textContent.includes('12.0 - 16.0')); return Boolean(i); })()`);
step("F2-6", "Auto-fill référence normale du catalogue (Hémoglobine → 12.0-16.0)", autoRef);
// valeur normale → flag N
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "13.5");
await b.sleep(300);
const flagN = await b.evalP(`(() => { const f=[...document.querySelectorAll('select')].find(x => x.getAttribute('aria-label') === 'Flag'); return f ? f.value : '?'; })()`);
step("F2-7", "Flag calculé AUTOMATIQUEMENT : 13.5 → normal (N)", flagN === 'normal', flagN);
// valeur critique → flag bas + bandeau
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Valeur')`, "6");
await b.sleep(300);
const flagL = await b.evalP(`(() => { const f=[...document.querySelectorAll('select')].find(x => x.getAttribute('aria-label') === 'Flag'); return f ? f.value : '?'; })()`);
const banner = await b.evalP(`document.body.innerText.includes('Valeurs critiques')`);
step("F2-8", "Flag calculé : 6 → low (L) + bandeau valeurs critiques", flagL === 'low' && banner, `${flagL}, banner=${banner}`);
await b.clickBtn("Signer & Transmettre"); await b.sleep(900);
const labRecord = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'lab_result'); })()`);
step("F2-9", "Résultat labo transmis au dossier du patient", labRecord);

// ── §4. Imagerie : titre auto depuis la prescription ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FL2-Hospi"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Bon Imagerie"); await b.sleep(600);
// Refonte flux : la modalité se choisit dans le builder — le titre du CR sera déduit automatiquement
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value === 'Échographie')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s, 'Échographie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 0; })()`);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Thorax'))`, "Abdomen");
await b.sleep(300);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(700);
await payer(b, "FL2-Hospi");
await createAccount(b, "Technicien Imagerie", "FL2-Imag", "demo1234");
await loginAs(b, "FL2-Imag", "demo1234");
await b.nav("/imagerie"); await b.sleep(700);
await b.clickBtn("Rédiger le CR"); await b.sleep(700);
const titleAuto = await b.evalP(`(() => { const d = document.getElementById('f-imageriepage-279'); return d && d.tagName !== 'INPUT' ? d.textContent.trim() : 'EDITABLE'; })()`);
step("F2-10", "Titre du CR AUTOMATIQUE depuis la prescription (non retapé)", titleAuto !== 'EDITABLE' && titleAuto.length > 3, titleAuto);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.toLowerCase().includes('conclusion'))`, "Foie normal, vésicule saine.");
await b.clickBtn("Signer le CR & Transmettre"); await b.sleep(900);
const imaRecord = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'imagerie_result'); })()`);
step("F2-11", "CR imagerie transmis au dossier", imaRecord);

// ── §5. Pharmacie : résolution auto + rupture + décrément + reçu ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FL2-Hospi"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.clickBtn("Ordonnance"); await b.sleep(600);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Ocytocine 10 UI");
await b.clickBtn("Valider & Enregistrer"); await b.sleep(700);
await payer(b, "FL2-Hospi");
await createAccount(b, "Pharmacien", "FL2-Pharma", "demo1234");
await loginAs(b, "FL2-Pharma", "demo1234");
await b.nav("/pharmacie"); await b.waitText("Comptoir", 8000); await b.sleep(700);
await b.clickBtn("Traiter l'ordonnance"); await b.sleep(800);
// les médicaments de l'ordonnance SEULS sont proposés (résolution auto)
const rows = await b.evalP(`JSON.stringify([...document.querySelectorAll('.fixed.inset-0.z-50 div')].filter(d => d.className.includes('rounded-lg border') && d.textContent.includes('Prescrit')).map(d => d.textContent.slice(0, 40)))`);
step("F2-12", "Délivrance : résolution automatique ordonnance → stock (Ocytocine proposé)", rows.includes('Ocytocine'), rows.slice(0, 80));
const qtyPre = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock')).find(s => s.name.includes('Ocytocine') && s.quantity > 0)?.quantity`);
await b.clickBtn("Confirmer la délivrance"); await b.sleep(1300);
const qtyPost = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'pharmacyStock')).find(s => s.name.includes('Ocytocine') && s.quantity >= 0)?.quantity`);
step("F2-13", "Décrément AUTOMATIQUE du stock à la confirmation", qtyPost === qtyPre - 1, `${qtyPre} → ${qtyPost}`);
const receipt = await b.evalP(`document.body.innerText.includes('Reçu de Dispensation')`);
step("F2-14", "Reçu de dispensation généré (imprimable)", receipt);
const dispRecord = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); const r = (p.medicalRecords||[]).find(r => r.type === 'dispensation' && r.details.items); return r ? JSON.stringify(r.details.items) : null; })()`);
step("F2-15", "Dispensation structurée au dossier (items nommés)", Boolean(dispRecord), (dispRecord || '').slice(0, 60));
await b.clickBtn("Fermer"); await b.sleep(400);

// ── §6. Infirmier : constantes des hospitalisés ──
await createAccount(b, "Infirmier", "FL2-Inf", "demo1234");
await loginAs(b, "FL2-Inf", "demo1234");
await b.nav("/infirmier"); await b.waitText("Soins", 8000); await b.sleep(700);
const hospVisible = await b.evalP(`document.body.innerText.includes('FL2-Hospi')`);
step("F2-16", "Section hospitalisés — patient visible à l'infirmier", hospVisible);
await b.evalP(`(() => { const cards = [...document.querySelectorAll('div')].find(d => d.textContent.includes('FL2-Hospi') && d.textContent.includes('Relever')); const btn = [...cards.querySelectorAll('button')].find(x => x.textContent.includes('Relever')); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === '37.0')`, "38.2");
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === '120/80')`, "130/85");
await b.clickBtn("Enregistrer les constantes"); await b.sleep(900);
const constRecord = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'constantes' && r.details.temperature === '38.2'); })()`);
step("F2-17", "Constantes enregistrées au dossier (record 'constantes')", constRecord);

// ── §7. Médecin reçoit : boîte de réception des résultats ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/doctor"); await b.sleep(700);
await b.selCard("FL2-Hospi"); await b.sleep(700);
const inboxNew = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); const seen = p.resultsSeenAt ? new Date(p.resultsSeenAt).getTime() : 0; return (p.medicalRecords||[]).filter(r => new Date(r.date).getTime() > seen).length; })()`);
const inboxCard = await b.evalP(`document.body.innerText.includes('Résultats & Suivi')`);
step("F2-18", "Boîte de réception — nouveaux résultats non vus (labo+imagerie+constantes+dispensation)", inboxNew >= 3 && inboxCard, `${inboxNew} nouveaux, carte=${inboxCard}`);
await b.clickBtn("Marquer comme vu"); await b.sleep(700);
const seenAt = await b.evalP(`Boolean(JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi').resultsSeenAt)`);
step("F2-19", "« Marquer comme vu » → resultsSeenAt horodaté", seenAt);

// ── §8. Clôture : 3 issues ──
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Diagnostic posé après investigation — guérison attendue");
await b.clickBtn("Clôturer le dossier"); await b.sleep(600);
const dialogShown = await b.evalP(`document.body.innerText.includes('aboutissement')`);
step("F2-20", "Dialog des issues de clôture (guérison/transfert/décès)", dialogShown);
await b.clickBtn("Guérison"); await b.sleep(1500);
const closedPat = await b.getPat("FL2-Hospi");
step("F2-21", "Clôture guérison → treated + sorti d'hospitalisation", closedPat.status === 'treated', closedPat.status);
const hospRecord = await b.evalP(`(() => { const p = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p => p.name === 'FL2-Hospi'); return (p.medicalRecords||[]).some(r => r.type === 'hospitalisation' && r.details.issue === 'gueri'); })()`);
step("F2-22", "Résumé de séjour avec issue 'gueri' + diagnostic", hospRecord);
const epClosed = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'episodes')||'[]').find(e => e.patientId === ${JSON.stringify(closedPat.id)} && e.status === 'closed')`);
step("F2-23", "Épisode de soins clôturé (issue gueri)", Boolean(epClosed) && epClosed.outcome === 'gueri', epClosed?.outcome);

// ── §9. Ré-consultation → NOUVEL épisode (chronologie du dossier) ──
await admettre(b, "FL2-Retour", 50, 'general');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "FL2-Retour");
await b.nav("/doctor"); await b.sleep(600);
await b.selCard("FL2-Retour"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Première pathologie — traitée");
await cloturerGueri(b);
await b.sleep(500);
// retour du même patient → nouvelle consultation dans le MÊME dossier
await b.selCard("FL2-Retour"); await b.sleep(700);
await b.clickBtn("Nouvelle Consultation"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion'))`, "Seconde pathologie — nouvelle prise en charge");
await cloturerGueri(b);
await b.sleep(500);
const retPat = await b.getPat("FL2-Retour");
step("F2-24", "Ré-consultation → 2 consultations dans le MÊME dossier", retPat.history.length === 2, String(retPat.history.length));
const retEpisodes = await b.evalP(`(() => { const eps = JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'episodes')||'[]').filter(e => e.patientId === ${JSON.stringify(retPat.id)}); return eps.length; })()`);
step("F2-25", "2 épisodes de soins distincts (chronologie)", retEpisodes === 2, String(retEpisodes));

bilan();
b.chrome.kill();
process.exit(0);
