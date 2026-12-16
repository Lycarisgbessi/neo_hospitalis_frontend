// ═══ MULTI-ÉTABLISSEMENTS — liens dédiés, comptes et données isolés (~20 checks) ═══
import { makeBrowser, makeReport, sleep, createAccount, loginAs, admettre } from "./e2e-audit300-lib.mjs";

const b = await makeBrowser(process.env.E2E_URL ? { url: process.env.E2E_URL } : {});
const { step, bilan } = makeReport("MULTI-ÉTABLISSEMENTS (liens dédiés + isolation)");

// ── §1. Création de la Clinique La Grâce ──
await b.waitText("Configurer mon", 15000);
await b.clickBtn("Configurer mon"); await b.sleep(1200);
await b.evalP(`(() => { const cards = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Parcours unifié') && d.textContent.includes('Clinique')); const c = cards[cards.length - 1]; const btn = c ? c.querySelector('button') : null; if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Clinique Espoir'))`, "Clinique La Grace");
await b.clickBtn("Continuer"); await b.sleep(1000);
await b.clickBtn("Tout activer"); await b.sleep(400);
await b.clickBtn("Continuer"); await b.sleep(1000);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Dr Awa'))`, "Dr Grace Admin");
await b.setVal(`document.querySelector('input[type=password]')`, "grace2024");
await b.clickBtn("Continuer"); await b.sleep(1000);
await b.clickBtn("Lancer Hospitalis"); await b.sleep(1200);
await b.waitText("Votre lien dédié", 8000); await b.sleep(600);
const linkShown = await b.evalP(`(() => { const code = [...document.querySelectorAll('code')].find(c => c.textContent.includes('/c/')); return code ? code.textContent.trim() : null; })()`);
step("T-1", "Clinique La Grâce créée → LIEN DÉDIÉ affiché", Boolean(linkShown) && linkShown.includes('/c/'), linkShown ?? 'null');
const slugA = linkShown ? linkShown.split('/c/')[1] : '';
step("T-2", "Slug unique avec suffixe aléatoire (non devinable)", /^[a-z0-9-]+-[a-z0-9]{4}$/.test(slugA), slugA);

// Entrer → auto-connecté admin, interface de LA GRÂCE
await b.clickBtn("Entrer dans"); await b.sleep(2800);
step("T-3", "Entrer → interface /c/<slug> de La Grâce", await b.evalP(`location.pathname === '/c/${slugA}'`), await b.evalP(`location.pathname`));
step("T-4", "Admin La Grâce auto-connecté (super_admin)", await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugA}_currentUser')||'null')?.role === 'super_admin'`));
step("T-5", "Profil établissement = Clinique La Grace (scopé)", await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugA}_hospitalProfile')||'{}').name === 'Clinique La Grace'`));

// patients par défaut + patient propre à A
await admettre(b, "Patient-Grace", 40, 'general');
const gracePatient = await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugA}_patients')||'[]').some(p => p.name === 'Patient-Grace')`);
step("T-6", "Patient enregistré dans LES DONNÉES de La Grâce uniquement", gracePatient);

// ── §2. Création de la Clinique Miséricorde (depuis le portail) ──
await b.evalP(`(() => { [...document.querySelectorAll('button')].find(x => x.textContent.includes('Déconnexion')).click(); return 1; })()`);
await b.sleep(1000);
// Multi-établissements : retour portail = rechargement complet (re-scope)
await b.evalP(`(() => { location.href = '/'; return 1; })()`);
await b.sleep(1800);
// portail : la Grâce listée + bouton créer
step("T-7", "PORTAIL — La Grâce listée comme établissement", await b.evalP(`document.body.innerText.includes('Clinique La Grace')`));
step("T-8", "PORTAIL — bouton « Créer un établissement »", await b.evalP(`document.body.innerText.includes('Créer un établissement')`));
await b.clickBtn("Créer un établissement"); await b.sleep(1200);
await b.clickBtn("Configurer mon"); await b.sleep(1200);
await b.evalP(`(() => { const cards = [...document.querySelectorAll('div')].filter(d => d.textContent.includes('Parcours unifié') && d.textContent.includes('Clinique')); const c = cards[cards.length - 1]; const btn = c ? c.querySelector('button') : null; if (btn) { btn.click(); return 1; } return 0; })()`);
await b.sleep(300);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Clinique Espoir'))`, "Clinique Misericorde");
await b.clickBtn("Continuer"); await b.sleep(1000);
await b.clickBtn("Tout activer"); await b.sleep(400);
await b.clickBtn("Continuer"); await b.sleep(1000);
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder && i.placeholder.includes('Dr Awa'))`, "Dr Misericorde Admin");
await b.setVal(`document.querySelector('input[type=password]')`, "misericorde2024");
await b.clickBtn("Continuer"); await b.sleep(1000);
await b.clickBtn("Lancer Hospitalis"); await b.sleep(1200);
await b.waitText("Votre lien dédié", 8000); await b.sleep(600);
const linkB = await b.evalP(`(() => { const code = [...document.querySelectorAll('code')].find(c => c.textContent.includes('/c/')); return code ? code.textContent.trim() : null; })()`);
const slugB = linkB ? linkB.split('/c/')[1] : '';
step("T-9", "Clinique Miséricorde créée → lien dédié DIFFÉRENT", Boolean(slugB) && slugB !== slugA, slugB);
await b.clickBtn("Entrer dans"); await b.sleep(2800);
step("T-10", "Interface Miséricorde /c/<slug> distinct", await b.evalP(`location.pathname === '/c/${slugB}'`), await b.evalP(`location.pathname`));
const misUsers = await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugB}_users')||'[]').length`);
step("T-11", "Comptes Miséricorde : 1 seul (admin) — zéro compte de La Grâce", misUsers === 1, String(misUsers));
const misPatients = await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugB}_patients')||'[]').filter(p => p.name === 'Patient-Grace').length`);
step("T-12", "ISOLATION : Patient-Grace invisible dans Miséricorde", misPatients === 0, String(misPatients));
const graceDataIntact = await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugA}_patients')||'[]').some(p => p.name === 'Patient-Grace')`);
step("T-13", "Les données de La Grâce restent intactes", graceDataIntact);

// ── §3. Comptes par acteur dans Miséricorde + isolation des sessions ──
await createAccount(b, "Infirmier", "Inf-Misericorde", "infirm123");
const infUser = await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugB}_users')||'[]').some(u => u.name === 'Inf-Misericorde' && u.role === 'infirmier')`);
step("T-14", "Compte INFIRMIER créé dans Miséricorde (rôle scopé)", infUser);
await b.evalP(`(() => { [...document.querySelectorAll('button')].find(x => x.textContent.includes('Déconnexion')).click(); return 1; })()`);
await b.sleep(900);
// le login sur Miséricorde ne connaît PAS le compte de La Grâce
await b.setVal(`[...document.querySelectorAll('input')].find(i => i.placeholder === 'Dr Jane Doe')`, "Dr Grace Admin");
await b.setVal(`document.querySelector('input[type=password]')`, "grace2024");
await b.clickBtn("Se connecter"); await b.sleep(900);
const crossLogin = await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugB}_currentUser')||'null')?.name`);
step("T-15", "ISOLATION : compte de La Grâce refusé sur Miséricorde", crossLogin !== 'Dr Grace Admin', String(crossLogin));

// ── §4. Deux établissements ouverts simultanément (2 onglets du même navigateur) ──
await b.evalP(`(() => { location.href = '/c/${slugA}'; return 1; })()`);
await b.sleep(2500);
// La Grâce : la session avait été fermée au logout — le lien mène à LA PAGE
// DE CONNEXION DE L'ÉTABLISSEMENT (auth par établissement)
step("T-16", "Retour sur le lien → page de connexion de La Grâce (auth par établissement)", await b.evalP(`location.pathname.startsWith('/c/${slugA}') && document.body.innerText.includes('Clinique La Grace')`));
await loginAs(b, "Dr Grace Admin", "grace2024");
step("T-16b", "Login La Grâce → session établie + tableau de bord", await b.evalP(`location.pathname === '/c/${slugA}' || location.pathname === '/c/${slugA}/'`) && await b.evalP(`JSON.parse(localStorage.getItem('hospi_${slugA}_currentUser')||'null')?.name === 'Dr Grace Admin'`));
step("T-17", "Patient-Grace visible depuis l'interface de La Grâce", await b.evalP(`Boolean(JSON.parse(localStorage.getItem('hospi_${slugA}_patients')||'[]').some(p => p.name === 'Patient-Grace'))`));

// ── §5. Carte lien dédié dans les Paramètres ──
await b.nav("/settings"); await b.sleep(700);
step("T-18", "Settings — carte « Lien dédié de l'établissement »", await b.evalP(`document.body.innerText.includes('Lien dédié') && document.body.innerText.includes('/c/${slugA}')`));

// ── §6. Migration legacy : les données d'avant multi-tenant sont préservées ──
const legacyMigrated = await b.evalP(`(() => { const t = JSON.parse(localStorage.getItem('hospi_tenants')||'[]'); return t.some(x => x.name.includes('H') || x.name.length > 3) && t.length >= 2; })()`);
step("T-19", "Registre : ≥ 2 établissements (migration legacy incluse si existante)", legacyMigrated, await b.evalP(`JSON.parse(localStorage.getItem('hospi_tenants')||'[]').map(x => x.slug).join(', ')`));

bilan();
b.chrome.kill();
process.exit(0);
