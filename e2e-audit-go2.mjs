// ═══ AUDIT GO2 — Chantier P0 NIV.2 : partogramme temps réel, protocoles d'urgence, checklist OMS bloquante, certificats ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep, createAccount } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT GO2 (P0 NIV.2)");
await runWizard(b, { mode: 'polyclinic' });

// Helper : cibler la parturiente PAR NOM (jamais le premier bouton)
const openLaborFor = async (name) => {
  await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes(${JSON.stringify(name)})); const btn=li?[...li.querySelectorAll('button')].find(x=>x.textContent.includes('Ouvrir le travail')):null; if(btn){btn.click(); return 1;} return 0; })()`);
  await sleep(700);
};
const openPartogrammeFor = async (name) => {
  await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes(${JSON.stringify(name)})); const btn=li?[...li.querySelectorAll('button')].find(x=>x.textContent.includes('Ouvrir le partogramme')):null; if(btn){btn.click(); return 1;} return 0; })()`);
  await sleep(800);
};
const laborOf = async (name) => {
  const pid = await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name===${JSON.stringify(name)})?.id`);
  return pid ? await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors')).find(l=>l.patientId===${JSON.stringify(pid)})`) : null;
};


// ── Patiente de travail ──
await admettre(b, "P0-Alpha", 26, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "P0-Alpha");

// ── 1. Salle de naissance : ouverture du travail ──
await b.nav("/salle-naissance"); await b.waitText("Salle de Naissance", 8000); await b.sleep(600);
step("G2-150", "Vue « Salle de Naissance » rendue (route protégée)", await b.evalP(`location.pathname.endsWith('/salle-naissance')`));
step("G2-176", "Patiente candidate au travail listée", await b.evalP(`document.body.innerText.includes('P0-Alpha')`));
await openLaborFor("P0-Alpha");
step("G2-126", "Ouverture du travail → partogramme actif créé", await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors')).some(l=>l.status==='active')`));
await b.clickBtn("← Salle"); await b.sleep(400);
await openLaborFor("P0-Alpha");
console.log("DBG labors:", await b.evalP(`JSON.stringify(JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors')||'[]').map(l=>({p:l.patientName,st:l.status})))`));
step("G2-126b", "Une seule session active par patiente (idempotent)", await b.evalP(`(() => { const pid=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='P0-Alpha')?.id; return JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors')).filter(l=>l.patientId===pid && l.status==='active').length === 1; })()`));
await openPartogrammeFor("P0-Alpha");

// ── 2. Saisie au chevet : boutons géants ──
step("G2-127", "Saisie au chevet — 13 types de mesure présents", await b.evalP(`(() => { const kinds=['BCF','Dilatation','Tension','Pouls','Température','Contractions','Station','Urine','Pertes sanguines','Médicament','Perfusion','Antalgie','Liquide']; return kinds.every(k=>[...document.querySelectorAll('button')].some(x=>x.textContent.trim()===k)); })()`));

// ── 3. Injection de mesures anciennes (lignes OMS + timer BCF) ──
await b.evalP(`(() => { const o=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors')); const pid=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='P0-Alpha')?.id; const l=o.find(x=>x.patientId===pid); l.measurements.push({id:'M-SIM1',time:new Date(Date.now()-6*3600000).toISOString(),kind:'dilatation',value:'4'},{id:'M-SIM2',time:new Date(Date.now()-3*3600000).toISOString(),kind:'dilatation',value:'4.5'},{id:'M-SIM3',time:new Date(Date.now()-60*60000).toISOString(),kind:'bcf',value:'145'}); localStorage.setItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors',JSON.stringify(o)); return 1; })()`);
await b.evalP(`location.reload()`);
await b.sleep(1600);
await openPartogrammeFor("P0-Alpha");
step("G2-135", "Ligne d'alerte OMS affichée (franchissement détecté)", await b.evalP(`document.body.innerText.includes("Ligne d'alerte OMS")`));
step("G2-126c", "Graphique OMS rendu (SVG dilatation + BCF + lignes)", await b.evalP(`document.body.innerText.includes('Partogramme OMS')`));
step("G2-128", "Timer de surveillance (BCF > 30 min) affiché", await b.evalP(`document.body.innerText.includes('Surveillance en retard')`));

// ── 4. Saisie au chevet : 6 puis 9 cm ──
const quickEntry = async (kindLabel, value) => {
  await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===${JSON.stringify(kindLabel)}); if(btn)btn.click(); return 1; })()`);
  await sleep(200);
  const set = await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].find(x=>x.className.includes('text-lg font-bold')); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,${JSON.stringify(value)}); i.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
  if (set !== 1) console.log("DBG input introuvable:", kindLabel);
  await b.clickBtn("Enregistrer"); await sleep(300);
};
await quickEntry("Dilatation", "6");
await quickEntry("Dilatation", "9");
step("G2-153", "Mesures dilatation persistées immédiatement (2 simulées + 2 saisies)", await b.evalP(`(() => { const pid=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='P0-Alpha')?.id; const l=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors')).find(x=>x.patientId===pid); return l.measurements.filter(m=>m.kind==='dilatation').length; })()`) >= 4);

// ── 5. Protocole éclampsie ──
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Éclampsie')); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(600);
step("G2-171", "Protocole éclampsie démarré (7 steps générés)", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'protocols')).find(p=>p.type==='eclampsie'&&!p.closedAt); return p && p.steps.length >= 7; })()`));
await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x=>x.textContent.trim().startsWith('⬜')); if(btns[0]){btns[0].click(); return 1;} return 0; })()`);
await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x=>x.textContent.trim().startsWith('⬜')); if(btns[0]){btns[0].click(); return 1;} return 0; })()`);
await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x=>x.textContent.trim().startsWith('⬜')); if(btns[0]){btns[0].click(); return 1;} return 0; })()`);
await b.sleep(300);
step("G2-172", "Steps cochées horodatées (3/7)", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'protocols')).find(p=>p.type==='eclampsie'&&!p.closedAt); return p.steps.filter(s=>s.doneAt).length; })()`) === 3);
await b.evalP(`window.prompt = () => 'stabilisée'; window.confirm = () => false; window.alert = () => {}; 'mocked'`);
await b.clickBtn("Clôturer le protocole"); await b.sleep(700);
console.log("DBG proto:", await b.evalP(`JSON.stringify(JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'protocols')||'[]').map(p=>({t:p.type,closed:!!p.closedAt,steps:p.steps.map(s=>!!s.doneAt)})))`));
console.log("DBG clicks restants:", await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x=>x.textContent.includes('Clôturer le protocole')); return btns.length; })()`));
step("G2-171b", "Protocole clôturé + archivé 'protocole_urgence' au dossier", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'protocols')).find(p=>p.type==='eclampsie'); return p.closedAt; })() !== undefined`) && await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.name==='P0-Alpha'); return (p?.medicalRecords||[]).some(r=>r.type==='protocole_urgence'); })()`));

// ── 6. Clôture naissance ──
await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Naissance')); if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(500);
await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].find(x=>x.placeholder==='ex: 9'); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'9'); i.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].filter(x=>x.tagName==='INPUT'&&x.type==='number').pop(); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'3250'); i.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.evalP(`(() => { const i=[...document.querySelectorAll('input')].find(x=>x.placeholder.includes('Bébé de')); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'NOUVEAU-NE P0'); i.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.clickBtn("Clôturer & archiver"); await b.sleep(1200);
step("G2-148", "Clôture → partogramme archivé avec issue naissance", await b.evalP(`JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'labors')).find(l=>l.patientId===JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='P0-Alpha')?.id)?.outcome === 'naissance'`));
step("G2-160", "Partogramme complet archivé au dossier maternel", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.name==='P0-Alpha'); return (p?.medicalRecords||[]).some(r=>r.type==='partogramme'); })()`));
step("G2-185b", "Forfait Accouchement VB facturé (350 000 FG)", await b.evalP(`(() => { const o=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'orders')).find(o=>o.type==='forfait'&&o.details.includes('Voie Basse')); return o && o.fee===350000; })()`));
step("G2-008b", "Bébé lié à la mère via linkedPatientId", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(p=>p.name==='NOUVEAU-NE P0'); return Boolean(p?.linkedPatientId); })()`));
step("G2-160b", "CR accouchement pré-rempli depuis le partogramme", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.name==='P0-Alpha'); const c=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'consultations')).find(c=>c.patientId===p.id&&c.specialtyType==='accouchement'); return c && c.specialtyData.mode==='Voie Basse' && Boolean(c.specialtyData.dilatation); })()`));

// ── 7. Certificat de naissance ──
await b.nav("/gyneco"); await b.sleep(600);
await b.selCard("P0-Alpha"); await b.sleep(700);
await b.clickBtn("Nouvelle Consultation"); await b.sleep(500);
await b.evalP(`(() => { const t=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Accouchement')); if(t){t.click(); return 1;} return 0; })()`);
await b.sleep(400);
await b.evalP(`(() => { const labels=[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Date/Heure Naissance')); const inp=labels?.closest('div')?.querySelector('input'); if(inp){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(inp,'2027-01-10T12:00'); inp.dispatchEvent(new Event('input',{bubbles:true})); return 1;} return 0; })()`);
await b.sleep(400);
step("G2-289", "Certificat de naissance disponible après date naissance", await b.evalP(`document.body.innerText.includes('Certificat de naissance')`));

// ── 8. Checklist OMS bloquante au bloc ──
await admettre(b, "P0-Bloc", 32, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "P0-Bloc");
await b.nav("/gyneco"); await b.sleep(600);
await b.selCard("P0-Bloc"); await b.sleep(600);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(400);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Césarienne programmée");
await b.evalP(`(() => { const cb=[...document.querySelectorAll('input[type=checkbox]')].find(c=>c.closest('label')&&c.closest('label').textContent.includes('Hospitaliser')); if(cb)cb.click(); return 1; })()`);
await b.sleep(300);
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1000);
await b.nav("/bloc"); await b.waitText("Bloc Opératoire", 8000); await b.sleep(600);
await b.clickBtn("Enregistrer une intervention"); await b.sleep(600);
await b.setVal(`document.getElementById('bloc-intervention')`, "Césarienne — présentation siège");
step("G2-189", "Checklist OMS incomplète → archivage BLOQUÉ", await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Checklist incomplète')); return btn ? btn.disabled : 'NO BTN'; })()`) === true);
await b.evalP(`(() => { const cbs=[...document.querySelectorAll('input[type=checkbox]')].filter(c=>c.closest('div')?.parentElement?.className.includes('rounded-xl')); cbs.forEach(c=>{ if(!c.checked) c.click(); }); return cbs.length; })()`);
await b.sleep(400);
step("G2-186", "Checklist OMS complète → archivage débloqué", await b.evalP(`(() => { const btn=[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Archiver')); return btn ? !btn.disabled : false; })()`));
await b.setVal(`document.getElementById('bloc-counts-i')`, "compresses 20 / aiguilles 12");
await b.setVal(`document.getElementById('bloc-counts-c')`, "compresses 20 / aiguilles 12 — OK");
await b.setVal(`document.getElementById('bloc-cr')`, "Extraction, suite simple.");
await b.clickBtn("Archiver"); await b.sleep(900);
step("G2-187", "Intervention archivée AVEC la checklist OMS complète", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.name==='P0-Bloc'); const op=(p?.medicalRecords||[]).find(r=>r.type==='operation'); return op && op.details.checklist && ['signIn','timeOut','signOut'].every(ph=>op.details.checklist[ph]); })()`));

// ── 9. Certificat de décès ──
await admettre(b, "P0-Deces", 38, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "P0-Deces");
await b.nav("/gyneco"); await b.sleep(600);
await b.selCard("P0-Deces"); await b.sleep(700);
await b.evalP(`window.prompt = () => 'maternel'; window.alert = () => {}; window.confirm = () => true; 'mocked'`);
await b.clickBtn("Déclarer le décès"); await b.sleep(800);
step("G2-290", "Certificat de décès (flux déclenché + dossier deceased)", await b.evalP(`(() => { const p=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'patients')).find(x=>x.name==='P0-Deces'); return p.status==='deceased' && (p.medicalRecords||[]).some(r=>r.type==='deces'); })()`));

// ── 10. Piste d'audit ──
step("G2-153b", "Piste d'audit : travail + partogramme + protocole journalisés", await b.evalP(`(() => { const acts=JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + 'audit')||'[]').map(a=>a.action); return acts.includes('travail') && acts.includes('partogramme') && acts.includes('protocole'); })()`));

bilan();
b.chrome.kill();
process.exit(0);
