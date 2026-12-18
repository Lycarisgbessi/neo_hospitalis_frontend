import { makeBrowser, runWizard, loginAs, admettre, payer } from "./e2e-audit300-lib.mjs";
const b = await makeBrowser({ url: process.env.E2E_URL || "http://localhost:3001/" });
await runWizard(b, { mode: 'polyclinic' });
const K = (s) => `(JSON.parse(localStorage.getItem((location.pathname.startsWith('/c/') ? 'hospi_' + location.pathname.split('/')[2] + '_' : 'hospi_') + '${s}')||'null'))`;
await admettre(b, "PRB-Sow", 30, 'gynecologie');
await loginAs(b, "Dr Test Admin", "admin2024");
await payer(b, "PRB-Sow");
await b.nav("/gyneco"); await b.sleep(700);
await b.selCard("PRB-Sow"); await b.sleep(700);
await b.clickBtn("Hospitaliser & poursuivre"); await b.sleep(1400);
await b.nav("/salle-naissance"); await b.waitText("Ouvrir un travail", 8000); await b.sleep(600);
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l => l.textContent.includes('PRB-Sow') && l.textContent.includes('Ouvrir le travail')); const btn = li?.querySelector('button'); if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(800);
console.log("X1 labor actif:", await b.evalP(`(${K('labors')}||[]).some(l => l.status === 'active')`));
// Mesure dilatation : dump des boutons + placeholder
console.log("X2 boutons mesures:", await b.evalP(`JSON.stringify([...document.querySelectorAll('button')].filter(x => ['BCF','Dilatation','Tension','Pouls'].some(t => x.textContent.trim() === t)).map(x => x.textContent.trim()))`));
await b.clickBtn("Dilatation"); await b.sleep(400);
console.log("X3 input valeur:", await b.evalP(`JSON.stringify([...document.querySelectorAll('input')].map(i => i.placeholder).filter(Boolean))`));
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('cm'))`, "6");
await b.clickBtn("Enregistrer"); await b.sleep(600);
console.log("X4 mesures après dilat:", await b.evalP(`JSON.stringify(((${K('labors')}||[]).find(l => l.status === 'active')?.measurements || []).map(m => m.kind + ':' + m.value))`));
// Clôture 2 bébés
await b.clickBtn("Naissance"); await b.sleep(700);
await b.clickBtn("+ Ajouter un jumeau"); await b.sleep(500);
await b.setVal(`document.querySelector('input[aria-label="Poids bébé 1"]')`, "2600");
await b.setVal(`document.querySelector('input[aria-label="Poids bébé 2"]')`, "2400");
await b.clickBtn("Clôturer & archiver"); await b.sleep(2000);
console.log("X5 labor closed babies:", await b.evalP(`JSON.stringify((${K('labors')}||[]).find(l => l.status === 'closed')?.babies || 'ABSENT')`));
console.log("X6 boutons certificat:", await b.evalP(`[...document.querySelectorAll('button')].filter(x => x.textContent.includes('Certificat de naissance')).map(x => x.textContent.trim())`));
console.log("X7 newborn panel:", await b.evalP(`document.body.innerText.includes('Certificat de naissance')`));
// Dashboard
await b.nav("/maternite"); await b.waitText("Tableau de bord Maternité", 8000); await b.sleep(1200);
console.log("X8 issues card:", await b.evalP(`document.body.innerText.includes('Issues des accouchements')`), "| gémellités:", await b.evalP(`document.body.innerText.includes('Gémellités')`));
console.log("X9 logs:", await b.dumpLogs());
b.chrome.kill();
process.exit(0);
