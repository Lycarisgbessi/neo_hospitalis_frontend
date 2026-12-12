# PLAN — CORRECTION COMPLÈTE DES 10 DÉFAUTS (objectif 10/10 sur tous les axes)

## Contexte

L'audit complet en 7 axes a révélé 10 défauts classés (3 critiques sécurité, 4 majeurs fiabilité/performance, 3 majeurs métier/maintenabilité). Deux découvertes d'audit ont déjà été corrigées et poussées (commit `97c3fb9`) : bouton PDF mort + fallback SPA en production. Ce plan corrige **la totalité des 10 défauts restants**, en 6 phases avec vérification après chaque phase. Le principe directeur : chaque phase se termine par `tsc --noEmit` 0 erreur + `npm run build` OK, et l'ensemble par les **63 assertions E2E** + les nouveaux tests unitaires au vert.

Choix d'architecture assumés (décisions métier) :
- Fix 6 : **hook partagé** plutôt que fusion monolithique des 3 pages (risque de régression bien moindre, déduplication équivalente)
- Fix 8 : **3 contextes par domaine** avec hooks dédiés + facade `useApp()` conservée pour compatibilité
- Consultations clôturées : **immuables par conception** (intégrité du dossier médical — pas d'édition a posteriori, conformément à la pratique médicale), seule l'annulation d'ordre/remboursement est ajoutée (fix 5)

---

## PHASE A — SÉCURITÉ (fix 1 + audits associés)

### A1. Fermer l'élévation de privilèges super_admin
**Fichier : `src/pages/AuthPage.tsx`**
- Retirer `{ id: 'super_admin', ... }` du tableau `ADMIN_ROLES` → l'inscription publique ne propose plus le rôle Super Administrateur
- Le super admin initial est déjà créé par le wizard (`SetupPage.tsx` étape 3)

**Fichier : `src/pages/SettingsPage.tsx`** (nouvelle carte « Gestion des comptes »)
- Liste des comptes existants (`users`) : nom, rôle, date de création
- Formulaire d'ajout de compte personnel (nom + rôle parmi les rôles staff + mot de passe) appelant `registerUser` — accessible uniquement au super_admin (la page l'est déjà)
- Suppression de compte (sauf soi-même), avec confirmation

### A2. Rôle fantôme `responsable_rh`
- `src/context/AppContext.tsx` : retirer `'responsable_rh'` de l'union `UserRole` (vérifier par grep qu'aucune page ne l'utilise — l'audit confirme qu'il n'apparaît ni dans les cartes d'inscription ni dans les routes)

### A3. Vulnérabilités npm (10 trouvées dont 7 high)
- `npm audit fix` (non-breaking) puis vérifier que `npm run build` et les runners passent encore
- Si des vulnérabilités subsistent en breaking (esbuild dev-only, react-router RSC), documenter leur statut : esbuild est dev-only (non exposé en prod), le CSRF RSC ne s'applique pas (pas de server actions)

### A4. RBAC : fermer les accès par URL
**Fichier : `src/App.tsx`** — `ProtectedRoute` : ajouter un prop optionnel `requiredModule?: ModuleType` ; si fourni et `!activeModules[requiredModule]` → rediriger vers `/`. Appliquer sur `/gyneco`, `/pediatrie`, `/pharmacie`, `/labo`, `/imagerie` (les modules activables/désactivables)

**Fichier : `src/layouts/DashboardLayout.tsx`** — ajouter l'entrée « Tableau de bord » au nav des rôles `infirmier` et `sage_femme` (la route `/` leur est déjà ouverte)

---

## PHASE B — FIABILITÉ (fix 2, 3, 10 + découvertes)

### B1. Timeout + AbortController sur les appels IA
**Fichier : `src/lib/ai.ts`**
- Ajouter un helper interne `fetchWithTimeout(url, options, ms)` : crée un `AbortController`, `setTimeout` → `abort()`, nettoie le timer dans `finally`
- Appliquer à : `openRouterChat` (30 s), `transcribeAudio` Groq (60 s, payload plus lourd), `transcribeAudio` OpenRouter audio (60 s)
- Le message d'erreur sur abort : « L'IA n'a pas répondu dans les 30 s (connexion lente). Réessayez. »

### B2. Sauvegarde/restauration des données (protection contre la perte silencieuse)
**Fichier : `src/context/AppContext.tsx`**
- Dans `useLocalStorage` : sur `QuotaExceededError` au moment de la persistance, déclencher un event custom `hospi:quota-exceeded` (une seule fois par session) au lieu d'un `console.error` silencieux
- Ajouter au contexte deux fonctions : `exportBackup(): string` (sérialise toutes les clés `hospi_*` en JSON horodaté) et `importBackup(json: string): void` (valide le schéma minimal puis réécrit les clés et recharge)

**Fichier : `src/components/Toast.tsx` + `src/main.tsx`** (ou un petit composant `QuotaGuard`)
- Écouter `hospi:quota-exceeded` → toast persistant d'erreur avec action « Télécharger la sauvegarde »

**Fichier : `src/pages/SettingsPage.tsx`** (nouvelle carte « Sauvegarde & Restauration »)
- Bouton « Exporter une sauvegarde » (download JSON), bouton « Restaurer » (file picker + `importBackup`)

### B3. Closure périmée de `completeOrder` (découverte agent)
**Fichier : `src/context/AppContext.tsx`** — réécrire `completeOrder` sans lire `orders`/`patients` de la closure : passer par les setters fonctionnels (`setOrders(prev => ...)` en calculant l'état restant à l'intérieur de l'update, idem patients)

### B4. Purge des `console.log` en production
**Fichier : `vite.config.ts`** — ajouter `esbuild: { pure: ['console.log'] }` (les `console.error`/`warn` légitimes sont conservés ; les 10 `console.log` de debug disparaissent du bundle)

### B5. Tests unitaires Vitest (fix 10)
- `npm i -D vitest` + script `"test": "vitest run"` + `vitest.config.ts` (environnement node, include `src/**/*.test.ts`)
- **`src/lib/ai.test.ts`** : `extractJsonObject` (JSON pur, entouré de markdown, JSON multiple → premier, invalide → null, vide) ; si `parseOrders`/`formatMedication` exportés depuis `MedicalDictation.tsx`, les tester (médicament complet, partiel, string simple, imagerie objet/string)
- **`src/context/appContext.test.ts`** : `hashPassword` (déterminisme, format), `generateId` (préfixe, unicité), logique de migration v2 (extraire la fonction de migration en pure function `migrateSchema(store)` testable)
- **`src/components/medicalDictation.test.ts`** : exporter `parseOrders` et `formatMedication` (les rendre exportés) et tester les cas limites

---

## PHASE C — MÉTIER (fix 4, 5)

### C1. Sortie d'hospitalisation (fix 4)
**Fichier : `src/context/AppContext.tsx`**
- `Patient` : ajouter `hospitalizedAt?: string`
- Clôture avec hospitalisation (3 pages via le hook partagé de la phase D) : renseigner `hospitalizedAt`
- Nouvelle action `dischargePatient(id, note?)` : `status → 'treated'`, ajoute une entrée `medicalRecords` type `'hospitalisation'` avec { dateAdmission, dateSortie, durée, note }, remet `hospitalizedAt: undefined`
- `RECORD_TYPE_LABELS` : ajouter `hospitalisation: 'Hospitalisation'`

**Fichiers : `src/pages/DoctorPage.tsx`, `GynecoPage.tsx`, `PediatriePage.tsx`** (via le hook partagé)
- Dans l'en-tête patient : si `status === 'hospitalized'`, afficher un bouton « Sortir de l'hôpital » (dialog de confirmation avec champ note optionnel) appelant `dischargePatient`
- Badge « Hospitalisé depuis X jours » dans la file (calcul depuis `hospitalizedAt`)

### C2. Annulations avec traçabilité (fix 5)
**Fichier : `src/context/AppContext.tsx`**
- `Order.status` : ajouter `'cancelled'` à l'union
- `Payment` : ajouter `refunded?: boolean`, `refundedAt?: string`
- Nouvelle action `cancelOrder(id)` : `status → 'cancelled'` (uniquement depuis `pending`)
- Nouvelle action `refundPayment(id)` : marque le paiement `refunded`, restaure les statuts des ordres payés par ce paiement (`paid → pending`) et remet `consultationFeePaid: false` si le paiement incluait la consultation, ajoute une entrée `medicalRecords` type `'annulation'` si un patient est concerné
- Filtres à mettre à jour partout : services (labo/imagerie/pharmacie/soins) n'affichent plus les `cancelled` ; caisse exclut `cancelled` ; FinancePage : recettes = paiements non remboursés + colonne remboursements ; dashboard : paiements filtrés

**Fichiers UI :**
- `DoctorPage/GynecoPage/PediatriePage` (via hook) : sur chaque ordre `pending` de la liste « Prescriptions générées », bouton « Annuler » (confirm) → `cancelOrder`
- `CashierPage.tsx` : dans « Historique Récent », bouton « Rembourser » (confirm) sur les paiements non remboursés → `refundPayment` ; badge « Remboursé » sur les paiements remboursés

---

## PHASE D — PERFORMANCE & MAINTENABILITÉ (fix 6, 7, 8 + nettoyages)

### D1. Hook partagé de consultation (fix 6 + 7)
**Nouveau fichier : `src/hooks/useConsultationWorkflow.ts`**
Extrait la logique **strictement identique** dupliquée dans les 3 pages (identifiée par l'audit : ~300 lignes × 3) :
- `myPatients` en `useMemo` (filtre payé/service + tri urgences/traités/arrivée) (fix 7)
- `selectedPatient` en `useMemo`
- `activePatientOrders` en `useMemo` (incluant badge Exécuté)
- `applyDictatedOrders(orders)` : création des 4 types d'ordres aux tarifs catalogue (41 lignes × 3 → 1×)
- `submitOrder(details, fee)` : fallback tarif catalogue
- `getOrderTitle(type)`
- `availableServices` en `useMemo` (exclut le service courant)
- Cœur de clôture : `processCloturerCore({ finalDiagnosis, transferTarget, hospitalize, specialtyData, specialtyType, extraFields })` — validation, construction `Consultation` (generateId), `updatePatient` (hospitalisé/transfert/treated), purge
- `resetCore()` : purge commune (transfert, hospitalisation, dictée, ordre, erreur)

**Modifications : `src/components/MedicalDictation.tsx`** — exporter `parseOrders` et `formatMedication` (pour tests + réutilisation)

**Les 3 pages** (`DoctorPage.tsx`, `GynecoPage.tsx`, `PediatriePage.tsx`) : consomment le hook, conservent leurs blocs de spécialité uniques (gynéco : CPN/accouchement/PF/post-partum ; pédiatrie : croissance/vaccination/néonat) — chacune passe de ~950-1150 lignes à ~450-650 lignes. Comportement 100% préservé, vérifié par les runners E2E.

### D2. Découpage du contexte (fix 8)
**Fichier : `src/context/AppContext.tsx`** restructuré en 3 contextes dans le même dossier :
- `ConfigContext` : isSetup, architectureMode, activeModules, hospitalProfile, serviceBudgets, users, currentUser (+ auth/login/logout/registerUser, resetAllData)
- `ClinicalContext` : patients, consultations, orders, pharmacyStock (+ toutes les actions patients/ordres/stock, completeOrder, dischargePatient, cancelOrder)
- `FinanceContext` : payments, purchaseOrders, maintenanceQuotes (+ refundPayment, validations)
- Chaque Provider : `value` en `useMemo` sur ses propres états → un changement de paiements ne re-rend plus les pages de consultation
- **Facade conservée** : `useApp()` lit les 3 contextes (compatibilité pour `PatientRecordPDF`, `DashboardLayout`, etc.) ; les pages migrent vers les hooks dédiés (`useConfig()`, `useClinical()`, `useFinance()`) selon leurs besoins réels — migration mécanique fichier par fichier
- Le hook de consultation (D1) utilise les hooks dédiés directement

### D3. Nettoyages (découverts par l'agent architecture)
- Supprimer `src/components/ui/Label.tsx` (fichier mort)
- `npm uninstall motion` (doublon de framer-motion, 0 import) + retirer de `vendor-motion` dans `vite.config.ts`
- `PatientRecordPDF.tsx` : fusionner le double `useApp()`, supprimer `doctorName` inutilisé, déplacer l'import `Stethoscope` en tête, supprimer le commentaire périméré
- `AppContext.tsx` : `LabResultRow.flag` → union sans `\| string` (`'normal' | 'high' | 'low'`)
- `MedicalDictation.tsx` : barres audio → hauteurs figées dans un `useMemo` (plus de `Math.random()` au rendu) ; réparer les deps de l'useEffect de fermeture
- `tsconfig.json` : retirer `experimentalDecorators` et `allowJs` (inutilisés)
- Extraire la fonction de migration en pure function (testable, cf. B5)

---

## PHASE E — ACCESSIBILITÉ (fix 9)

### E1. Labels associés aux champs
- Créer `src/components/ui/Field.tsx` : composant `{ label, children, hint? }` générant un `id` via `React.useId()`, rendant `<label htmlFor={id}>` + clone de l'input enfant avec cet id
- Codemod script `scripts/fix-labels.cjs` : balaye les pages, détecte les patterns `<label ...>TEXT</label>` suivis d'un `<Input/>`/`<select>`/`<textarea>` adjacents, les remplace par `<Field label="TEXT">…</Field>` ; cas non automatisables listés et corrigés à la main (les ~10 patterns atypiques)
- Cible : 0 label orphelin (vérifié par grep `htmlFor`/`Field` vs comptage de `<label`)

### E2. Contraste
- Balayer les 39 usages `text-stone-400`/`text-slate-400` : le **contenu informatif** passe en `text-stone-500` minimum ; `text-micro` dans `index.css` passe à `#78716C` (stone-500) ; les 400 restants ne concernent que du décoratif (placeholders, séparateurs)

### E3. npm audit (complément A3)
- `npm audit fix` et rapport final des vulnérabilités résiduelles avec justification (dev-only ou non applicable)

---

## PHASE F — VÉRIFICATION GLOBALE + DÉPLOIEMENT

1. `npx tsc --noEmit` → 0 erreur
2. `npm run build` → OK (vérifier la purge des console.log dans le bundle dist)
3. `npm test` (Vitest) → tous verts
4. Les 4 runners E2E : `node e2e-audit1.mjs` (16) + `e2e-audit1-flux.mjs` (18) + `e2e-audit1-roles.mjs` (16) + `e2e-audit2-voice.mjs` (13) → **63/63 PASS** (adaptation mineure attendue : la carte super_admin n'existe plus à l'inscription — le runner roles utilise déjà le wizard pour le super admin initial ; vérifier `P2a` qui compte les users)
5. Ajouter script `"test:e2e"` dans package.json lançant les 4 runners en séquence
6. Commit + push GitHub (`Lycarisgbessi/neo_hospitalis_frontend`)
7. Déploiement Vercel API (`neo-hospitalis-frontend`, production) + vérification : `/` 200, `/reception` 200 (fallback), bundle sans console.log, présence du nouveau build
8. Mise à jour de `task.md` (cycle 17) et README si nécessaire

---

## Ordre d'exécution et points de contrôle

| Phase | Contenu | Vérification de sortie |
|---|---|---|
| A | Sécurité (A1→A4) | tsc + build |
| B | Fiabilité (B1→B5) | tsc + build + `npm test` |
| C | Métier (C1, C2) | tsc + build |
| D | Perf/Maintenabilité (D1→D3) | tsc + build + runners E2E |
| E | Accessibilité (E1→E3) | tsc + build + grep sweep |
| F | Vérification globale + déploiement | 63/63 E2E + tests unitaires + prod 200 |

Risque principal : la phase D (refactor consultation + contexts). Mitigation : le hook partagé préserve le JSX des pages (moins de surface de régression), les runners E2E valident le comportement après D1 et après D2, et chaque phase est commitée séparément pour pouvoir isoler toute régression.

Fichiers clés touchés : `src/context/AppContext.tsx` (restructuré), `src/hooks/useConsultationWorkflow.ts` (nouveau), `src/components/ui/Field.tsx` (nouveau), `src/lib/ai.ts`, `src/pages/DoctorPage.tsx`, `GynecoPage.tsx`, `PediatriePage.tsx`, `CashierPage.tsx`, `SettingsPage.tsx`, `AuthPage.tsx`, `App.tsx`, `DashboardLayout.tsx`, `MedicalDictation.tsx`, `PatientRecordPDF.tsx`, `vite.config.ts`, `package.json`, `src/index.css` + nouveaux tests `src/**/*.test.ts`.