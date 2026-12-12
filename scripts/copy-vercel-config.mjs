// Copie vercel.json dans dist/ après le build — sans lui, le fallback SPA
// disparaît des déploiements (les routes profondes comme /reception → 404).
import { copyFileSync, existsSync } from 'node:fs';
if (existsSync('vercel.json')) {
  copyFileSync('vercel.json', 'dist/vercel.json');
  console.log('✓ vercel.json copié dans dist/ (fallback SPA préservé)');
} else {
  console.warn('⚠️ vercel.json introuvable à la racine');
}
