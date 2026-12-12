import fs from 'node:fs';
import path from 'node:path';

const TOKEN = JSON.parse(fs.readFileSync(process.env.USERPROFILE + '/AppData/Roaming/xdg.data/com.vercel.cli/auth.json', 'utf8')).token;
const H = { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' };

// Réinitialise les réglages du projet : pas de build, pas d'install, output statique
await fetch('https://api.vercel.com/v9/projects/neo-hospitalis-frontend', {
  method: 'PATCH',
  headers: H,
  body: JSON.stringify({ framework: null, buildCommand: null, installCommand: null, outputDirectory: null }),
});
console.log('Projet configuré en statique pur ✓');

const files = [];
const walk = (dir, base = '') => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? base + '/' + e.name : e.name;
    if (e.isDirectory()) walk(path.join(dir, e.name), rel);
    else files.push({ file: rel, data: fs.readFileSync(path.join(dir, e.name)).toString('base64'), encoding: 'base64' });
  }
};
walk('dist');
// Exclure vercel.json du walk et le ré-ajouter avec UNIQUEMENT les rewrites
const filtered = files.filter(f => f.file !== 'vercel.json');
files.length = 0;
files.push(...filtered);
// Rewrites SPA — config minimale sans buildCommand
files.push({
  file: 'vercel.json',
  data: Buffer.from(JSON.stringify({ rewrites: [{ source: '/(.*)', destination: '/index.html' }] })).toString('base64'),
  encoding: 'base64',
});

console.log('Fichiers :', files.length);
const res = await fetch('https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1', {
  method: 'POST',
  headers: H,
  body: JSON.stringify({
    name: 'neo-hospitalis-frontend',
    target: 'production',
    files,
    projectSettings: { framework: null, buildCommand: null, installCommand: null, outputDirectory: null },
  }),
});
const dep = await res.json();
if (!res.ok) { console.error('ERR:', JSON.stringify(dep).slice(0, 300)); process.exit(1); }
console.log('Déploiement :', dep.id);

for (let i = 0; i < 40; i++) {
  await new Promise(r => setTimeout(r, 3000));
  const s = await (await fetch('https://api.vercel.com/v13/deployments/' + dep.id, { headers: H })).json();
  process.stdout.write('\r' + s.readyState + '   ');
  if (s.readyState === 'READY') { console.log('\n✓ DÉPLOYÉ'); break; }
  if (['ERROR', 'CANCELED'].includes(s.readyState)) { console.error('\nÉCHEC:', s.errorMessage); process.exit(1); }
}

// Vérification
const root = await fetch('https://neo-hospitalis-frontend.vercel.app/');
console.log('/ :', root.status);
const rec = await fetch('https://neo-hospitalis-frontend.vercel.app/reception');
console.log('/reception :', rec.status, rec.status === 200 ? '✓ fallback OK' : '✗');
