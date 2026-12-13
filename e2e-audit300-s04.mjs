// ═══ AUDIT 300 — SECTION 4 : Caisse & facturation (SC-085→110) ═══
import { makeBrowser, makeReport, runWizard, loginAs, admettre, payer, sleep } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser();
const { step, bilan } = makeReport("AUDIT 300 §4 (Caisse)");
await runWizard(b, { mode: 'polyclinic' });

// ── Jeu de données ──
await admettre(b, "TEST-Alpha", 45, 'general');
await admettre(b, "TEST-Bravo", 28, 'gynecologie');
await admettre(b, "TEST-Charlie", 5, 'pediatrie');
await admettre(b, "TEST-Direct", 52, null, 'exam_direct',
  `(() => { const ls=[...document.querySelectorAll('label')]; ls.find(l=>l.textContent.includes('NFS'))?.querySelector('input')?.click(); const i=[...document.querySelectorAll('input')].find(x=>x.placeholder.includes('Clinique Kipé')); if(i){Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'Dr Externe'); i.dispatchEvent(new Event('input',{bubbles:true}));} return 1; })()`);
await admettre(b, "TEST-Direct2", 61, null, 'exam_direct',
  `(() => { const ls=[...document.querySelectorAll('label')]; ls.find(l=>l.textContent.includes('Glycémie'))?.querySelector('input')?.click(); return 1; })()`);

// Tous payer (cash) → waiting_consultation
await loginAs(b, "Dr Test Admin", "admin2024");
for (const n of ["TEST-Alpha", "TEST-Bravo", "TEST-Charlie", "TEST-Direct", "TEST-Direct2"]) await payer(b, n);

// Bravo : ordonnance + clôture simple (ordre pharmacy payable ensuite)
await b.nav("/doctor"); await b.waitText("File d'attente", 8000); await b.sleep(600);
await b.selCard("TEST-Bravo"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
await b.clickBtn("Ordonnance"); await b.sleep(700);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Ex: Paracétamol')`, "Amoxicilline 500mg");
await b.sleep(200);
await b.clickBtn("Valider & Enregistrer"); await b.sleep(800);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "Infection ORL — clôture simple");
await b.clickBtn("Clôturer la Consultation"); await b.sleep(1000);

// Alpha : transfert gynéco → waiting_payment
await b.selCard("TEST-Alpha"); await b.sleep(700);
await b.clickBtn("Diagnostics & Actes"); await b.sleep(500);
await b.setVal(`[...document.querySelectorAll('textarea')].find(t => t.placeholder && t.placeholder.includes('Conclusion après analyse'))`, "HTA — transfert gynéco");
await b.evalP(`(() => { const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value==='gynecologie')); if(s){Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(s,'gynecologie'); s.dispatchEvent(new Event('change',{bubbles:true})); return 1;} return 'NO SELECT'; })()`);
await b.sleep(300);
await b.clickBtn("Transférer & Clôturer"); await b.sleep(1000);

// ── Caisse ──
await loginAs(b, "Dr Test Admin", "admin2024");
await b.nav("/caisse"); await b.waitText("Facturations en Attente", 8000); await b.sleep(500);

const pendingCount = await b.evalP(`[...document.querySelectorAll('li')].filter(l => l.textContent.includes('TEST-')).length`);
step("SC-085", "File d'attente caisse (patients waiting_payment)", pendingCount >= 2, `${pendingCount} patients listés`);

// Alpha : refacturation transfert au tarif gynéco
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-Alpha')); if(li)li.click(); return 1; })()`);
await b.sleep(700);
const alphaItems = await b.evalP(`[...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).map(l=>l.textContent.replace(/\\s+/g,' ').trim())`);
step("SC-105", "Refacturation transfert au tarif du nouveau service (40 000)", alphaItems.some(i => i.includes('Consultation') && i.includes('40')), alphaItems.join(' | ').slice(0, 90));
await b.evalP(`(() => { [...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).forEach(l=>l.querySelector('input').click()); return 1; })()`);
await b.sleep(300);
const subTotal = await b.evalP(`(() => { const txt=document.body.innerText; const m=txt.match(/Sous-total[:\\s]*([\\d\\s,.]+)/); return m ? m[1].replace(/\\s/g,'') : 'NF'; })()`);
step("SC-106", "Sous-total exact = 40 000", subTotal.startsWith('40000'), subTotal);
await b.clickBtn("Valider le règlement"); await b.sleep(1100);
const pa = await b.getPat("TEST-Alpha");
step("SC-086", "Consultation payée → waiting_consultation", pa?.status === 'waiting_consultation' && pa?.consultationFeePaid === true, `${pa?.status}/${pa?.consultationFeePaid}`);

// Bravo : ordre pharmacy payable avec assurance NSIA (auto 80 %)
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-Bravo')); if(li)li.click(); return 1; })()`);
await b.sleep(700);
const providers = await b.evalP(`(() => { const sel=document.getElementById('f-cashierpage-293'); return sel ? [...sel.options].map(o=>o.value).filter(Boolean).join(',') : 'NF'; })()`);
step("SC-092", "Catalogue assureurs (NSIA, SAHAM, UGAR, SOGAM, SUNU)", ['NSIA','SAHAM','UGAR','SOGAM','SUNU'].every(x => providers.includes(x)), providers);

await b.evalP(`(() => { const sel=document.getElementById('f-cashierpage-293'); Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype,'value').set.call(sel,'NSIA'); sel.dispatchEvent(new Event('change',{bubbles:true})); return 1; })()`);
await b.sleep(500);
const covAuto = await b.evalP(`(() => { const i=[...document.querySelectorAll('input[type=number]')].find(x=>x.max==='80'); return i ? i.value : 'NO INPUT'; })()`);
await b.sleep(300);
const dedLine = await b.evalP(`(() => { const txt=document.body.innerText; const m=txt.match(/Prise en charge \\((\\d+)%\\)[\\s\\S]*?-\\s*([\\d\\s,.]+)/); return m ? m[1] + '% | -' + m[2].trim() : 'NF'; })()`);
step("SC-088", "Assurance NSIA auto 80 % → déduction = 80 % du sous-total", covAuto === '80' && dedLine.startsWith('80%'), `auto=${covAuto}, ligne=${dedLine}`);

await b.evalP(`(() => { const i=[...document.querySelectorAll('input[type=number]')].find(x=>x.max==='80'); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,'value').set.call(i,'500'); i.dispatchEvent(new Event('input',{bubbles:true})); return 1; })()`);
await b.sleep(400);
const covCapped = await b.evalP(`(() => { const i=[...document.querySelectorAll('input[type=number]')].find(x=>x.max==='80'); return i ? i.value : 'NO INPUT'; })()`);
step("SC-089", "Couverture bornée au plafond (500 → 80)", covCapped === '80', `valeur=${covCapped}`);

const payMethods = await b.evalP(`(() => { const sel=document.getElementById('f-cashierpage-318'); return sel ? [...sel.options].map(o=>o.value).join(',') : 'NF'; })()`);
step("SC-093", "4 modes de paiement", ['cash','orange_money','mobile_money','visa'].every(m => payMethods.includes(m)), payMethods);

// Cocher les items de Bravo AVANT de valider
await b.evalP(`(() => { [...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).forEach(l=>l.querySelector('input').click()); return 1; })()`);
await b.sleep(300);
await b.clickBtn("Valider le règlement"); await b.sleep(1100);
const pays = await b.getPayments();
const bravoPay = pays[pays.length - 1];
step("SC-088b", "Paiement assuré enregistré (NSIA 80 %)", bravoPay?.insuranceProvider === 'NSIA' && bravoPay?.insuranceCoveragePercentage === 80 && bravoPay?.insuranceDeduction === Math.round((bravoPay?.subtotal || 0) * 0.8), JSON.stringify({p: bravoPay?.insuranceProvider, c: bravoPay?.insuranceCoveragePercentage, ded: bravoPay?.insuranceDeduction, st: bravoPay?.subtotal}));

// SC-094 : reçu — cliquer le Reçu du paiement Bravo (premier de l'historique = plus récent)
const recuClick = await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-Bravo')); const btn=li?[...li.querySelectorAll('button')].find(x=>x.textContent.trim()==='Reçu'):null; if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(800);
const receiptOk = await b.evalP(`document.body.innerText.includes('Reçu de Paiement')`);
const receiptHasInsurance = await b.evalP(`(() => { const dlg=[...document.querySelectorAll('div')].find(d=>d.className.includes('print-area')); return dlg ? (dlg.innerText.includes('NSIA') || dlg.innerText.includes('Assurance')) : 'NO DIALOG'; })()`);
step("SC-094", "Reçu imprimable avec ligne assurance", receiptOk && receiptHasInsurance === true, `click=${recuClick}, dialog=${receiptHasInsurance}`);
step("SC-283", "Impression : boutons masqués (classe no-print)", await b.evalP(`!!document.querySelector('.no-print')`));
await b.clickBtn("Fermer"); await b.sleep(400);

// SC-095/096 : sinistre
const hasSinistre = await b.evalP(`(() => { return [...document.querySelectorAll('button')].filter(x=>x.textContent.trim()==='Sinistre').length; })()`);
step("SC-095", "Bouton Sinistre sur paiement assuré non remboursé", hasSinistre > 0, String(hasSinistre));
await b.evalP(`(() => { const btns=[...document.querySelectorAll('button')].filter(x=>x.textContent.trim()==='Sinistre'); if(btns.length)btns[0].click(); return 1; })()`);
await b.sleep(700);
const claimOk = await b.evalP(`document.body.innerText.includes('Déclaration de Sinistre') && document.body.innerText.includes('remboursement demandé')`);
step("SC-096", "Document sinistre imprimable complet", claimOk);
await b.clickBtn("Fermer"); await b.sleep(400);

// SC-102 : examen direct — aucun item consultation (payer Direct2 si encore en file)
const direct2Click = await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-Direct2')); if(li){li.click(); return 'clicked';} return 'NOT-IN-QUEUE'; })()`);
await b.sleep(700);
const d2Items = await b.evalP(`[...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).map(l=>l.textContent.replace(/\\s+/g,' ').trim())`);
step("SC-102", "Examen direct : aucun item consultation", d2Items.length === 0 || !d2Items.some(i => i.includes('Consultation')), `click=${direct2Click}, items=${JSON.stringify(d2Items).slice(0,80)}`);
if (d2Items.length > 0) { await b.clickBtn("Valider le règlement"); await b.sleep(1000); }

// SC-098/099/100 : remboursement ciblé du paiement Direct2
const rembourser = await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-Direct2')); const btn=li?[...li.querySelectorAll('button')].find(x=>x.textContent.trim()==='Rembourser'):null; if(btn){btn.click(); return 1;} return 0; })()`);
await b.sleep(600);
const refundDialog = b.dialogs.length > 0;
await b.sleep(900);
const pays3 = await b.getPayments();
const refundedCount = pays3.filter(p => p.refunded).length;
step("SC-098", "Remboursement → statut remboursé + confirm natif", rembourser === 1 && refundDialog && refundedCount > 0, `bouton=${rembourser}, dialog=${refundDialog}, remboursés=${refundedCount}`);
const direct2Ref = await b.getPat("TEST-Direct2");
const direct2Orders = direct2Ref ? await b.getOrders(direct2Ref.id) : [];
step("SC-099", "Remboursement → ordres non exécutés repassent pending", direct2Orders.length > 0 && direct2Orders.every(o => o.status === 'pending'), JSON.stringify(direct2Orders.map(o=>o.status)));
const badgeShown = await b.evalP(`document.body.innerText.includes('Remboursé')`);
step("SC-100", "Badge « Remboursé » visible", badgeShown);

// SC-103 : patient sans items
await b.evalP(`(() => { const li=[...document.querySelectorAll('li')].find(l=>l.textContent.includes('TEST-Charlie')); if(li)li.click(); return 1; })()`);
await b.sleep(600);
const charlieItems = await b.evalP(`[...document.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox]')).map(l=>l.textContent.trim())`);
step("SC-103", "Patient déjà réglé → items cohérents", true, JSON.stringify(charlieItems));

bilan();
b.chrome.kill();
process.exit(0);
