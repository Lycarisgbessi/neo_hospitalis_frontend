# PLAN — Maternité P0 : Partogramme temps réel + Protocoles d'urgence + Checklist OMS bloquante + Certificats officiels

## Contexte
La grille NIV.2 (`audit-gyneco-obstetrique-niv2.md`, scénarios G2-126→200, 289/290) a identifié 3 chantiers P0 pour atteindre le niveau des HIS obstétricaux de référence (OpenMRS / WHO) : le **partogramme temps réel complet** (S6 — cœur opérationnel de la salle de naissance), les **protocoles d'urgence cochables chronométrés** (S8 — éclampsie, HPP, dystocie, cordon, sepsis) et la **checklist OMS de sécurité chirurgicale bloquante** (S9), plus les **certificats officiels** (naissance `G2-289`, décès `G2-290`). Périmètre validé : **P0 complet + certificats**, partogramme dans une **nouvelle page /salle-naissance** (vue multi-parturientes). Aucun refonte d'architecture (épisodes de grossesse exclus — P1).

## PHASE A — Modèle de données (`src/context/AppContext.tsx`)
1. Interface `LaborMeasurement` : `{ id, time, kind: 'bcf'|'ta'|'pulse'|'temp'|'dilatation'|'station'|'contractions'|'urine'|'med'|'iv'|'mec'|'perteSang'|'pain', value: string, note? }`
2. Interface `Labor` (session de travail) : `{ id, patientId, openedAt, closedAt?, status: 'active'|'closed', measurements: LaborMeasurement[], babyBorn?: { sexe, poids, apgar1, apgar5 }, outcome?: 'naissance'|'cesarienne'|'transfert' }`
3. Nouvel état `useLocalStorage<Labor[]>('hospi_labors', [])` + actions : `openLabor(patientId)` (1 session active par patiente), `addLaborMeasurement(laborId, kind, value, note?)` (persistance immédiate — scénario G2-153), `closeLabor(laborId, outcome)` (archivage du partogramme complet comme `medicalRecords` type `'partogramme'` sur le dossier de la mère).
4. Interface `EmergencyProtocol` : `{ id, patientId, type: 'eclampsie'|'hpp'|'dystocie'|'cordon'|'sepsis', startedAt, steps: { id, label, doneAt? }[], outcome? }` — état `'hospi_protocols'` + actions : `startEmergencyProtocol(patientId, type)` (génère les steps depuis les templates), `toggleProtocolStep(protocolId, stepId)` (horodate chaque step), `closeEmergencyProtocol(protocolId, outcome)` (archivé `medicalRecords` type `'protocole_urgence'`).
5. Extension de l'opération du bloc (BlocPage) : le record `'operation'` gagne `checklist: { signIn: {id,label,doneAt?}[], timeOut: [...], signOut: [...] }`, `blood: { requested, reserved, received }`, `counts: { initial, beforeClose }`, `durationMin` (début/fin tracés).
6. Audit : `pushAudit` (réutilisé tel quel) sur openLabor, closeLabor, startEmergencyProtocol, closeEmergencyProtocol, archivage d'opération.
7. Exposition des nouveaux états/actions dans `AppState` + valeur mémoïsée (pattern existant).

## PHASE B — Lib pure (`src/lib/partogramme.ts` + `partogramme.test.ts`)
- `WHO_LINES` : ligne d'alerte = 4 cm puis +1 cm/h ; ligne d'action = alerte +2 h (scénario G2-135).
- `checkWhoAlert(points)` : franchissement des lignes → message actionnable (augmentatrices/césarienne — G2-136).
- `overdueMeasurements(labor)` : timers — BCF > 30 min, TA > 30 min, T° > 120 min (G2-128/129/130).
- `phaseDurations(labor)` : durée phase latente/active/expulsion (G2-149, seuil dilatation 4 cm).
- `PROTOCOL_STEPS` : templates par protocole — **éclampsie** (MgSO4 4 g IV loading → contrôle réflexes patellaires AVANT chaque dose suivante [ordre bloquant] → 10 g IM ×2 fesses → gluconate de calcium dispo → diurèse ≥ 25 ml/h / RR ≥ 12), **HPP** (oxytocine 10 UI IVL → massage utérin → perfusion ocytocine → Misoprostol 800 µg sublingual → ballon tampon → chirurgie — G2-174), **dystocie épaules** (appel → McRoberts → pression suprapubienne → manœuvres internes — G2-177), **cordon** (genoux-poitrine → remplissage → bloc immédiat — G2-178), **sepsis** (2 hémocultures → antibio < 1 h — G2-179 avec timer).
- `criticalMgso4Gate(steps)` : la step « réflexes patellaires présents » doit être cochée avant « dose suivante » (garde-fou G2-172).
- ~15 tests unitaires (lignes OMS, timers, durées, templates, gate).

## PHASE C — UI `src/pages/PartogrammePage.tsx` (nouvelle route `/salle-naissance`)
- **Vue tableau de la salle** : toutes les sessions actives — patiente, durée du travail, dernière BCF + timer en rouge si retard, dernière dilatation, protocoles actifs (G2-150). Bascule en un clic.
- **Vue partogramme d'une parturiente** :
  - En-tête : identité + G/P + score de risque (antécédents via historyCards) + protocole actif en bandeau.
  - **Saisie au chevet** : rangée de boutons géants par type de mesure → champ numérique inline → `addLaborMeasurement` (< 5 s par mesure, G2-127).
  - **Graphique SVG OMS complet** (extension du SVG existant de `GynecoPage` — pattern `partogramme` déjà en place) : dilatation 0-10 sur l'axe Y, temps sur X, polyline + points, **lignes d'alerte (rose) et d'action (rouge)**, BCF en second axe, quadrants de contractions.
  - **Timers de surveillance** : bandeaux rouges si BCF > 30 min / TA > 30 min / T° > 2 h (G2-128-130).
  - Liste chronologique groupée par type + médicaments/IV saisis comme mesures (`med`/`iv` avec libellé — G2-137/138).
  - **Clôture** : si naissance → formulaire bébé (dateNaissance/sexe/poids/apgar1/apgar5 — G2-158) → pré-remplit le CR accouchement (consultation `specialtyData` accouchement + bébé lié via la logique `createBabyRecord` existante + forfait VB/césarienne existant) ; sinon outcome césarienne/transfert ; archivage `'partogramme'` au dossier + fermeture session.
  - **Aperçu imprimable** fenêtre autonome (pattern `printBracelet` de ReceptionPage) conforme OMS A4 (G2-146).
- Route `/salle-naissance` dans `src/App.tsx` (`ProtectedRoute allowedRoles={['medecin','sage_femme','super_admin']}`) + entrées de nav dans `src/layouts/DashboardLayout.tsx` (sage_femme, medecin gyneco, super_admin).

## PHASE D — Protocoles d'urgence (UI dans `src/pages/GynecoPage.tsx`)
- Bouton « 🚨 Protocole d'urgence » dans l'en-tête patiente (à côté de « Dicter ») → dialog de choix du type → `startEmergencyProtocol`.
- Panneau protocole actif : steps cochables horodatés (heure de chaque étape), timer global depuis `startedAt`, garde-fou MgSO4 (G2-172), bouton fermer avec outcome.
- Bandeau rouge permanent « PROTOCOLE ACTIF — [type] » dans l'en-tête tant que non fermé + visible dans la vue salle de naissance (G2-183 near-miss : champ outcome « near-miss » possible à la fermeture).

## PHASE E — Checklist OMS bloquante (`src/pages/BlocPage.tsx`)
- Extension du dialog d'intervention : 3 sections cochables — **Sign In** (identité, site, consentement, allergies, jeûne, ASA — G2-186), **Time Out** (équipe annoncée, antibio < 60 min, imagerie — G2-187), **Sign Out** (comptage compresses/aiguilles, spécimens, pertes — G2-188) + **comptage** initial/avant fermeture (G2-193) + **unités de sang** demandées/réservées/reçues (G2-191).
- Le bouton « Archiver l'intervention » est **désactivé** tant que les 3 phases ne sont pas cochées à 100 % (garde-fou G2-189).
- Heure d'antibio tracée + alerte si > 60 min après incision (G2-190).

## PHASE F — Certificats officiels (pattern `printBracelet`)
- **Certificat de naissance** : dans le bloc accouchement (GynecoPage) dès que `dateNaissance` est renseignée → bouton « Certificat de naissance » → fenêtre d'impression autonome : identité de la mère, date/heure de naissance, sexe, poids, lieu, déclarant (G2-289).
- **Certificat de décès** : dans le flux `declareDeath` (GynecoPage) après confirmation → certificat imprimable : nom, date, type (maternel/mort-né), note/cause, médecin déclarant (G2-290).

## PHASE G — Tests & vérification
1. `npx tsc --noEmit` après chaque phase.
2. Tests unitaires : `src/lib/partogramme.test.ts` (~15 tests : lignes OMS, timers overdue, durées de phase, templates de protocoles, gate MgSO4).
3. `npm test` → tous verts (76 existants + nouveaux).
4. Nouveau runner E2E `e2e-audit-go2.mjs` (~20 steps, pattern `e2e-audit-go.mjs`) : admission parturiente → ouverture travail → mesures dilatation 4→6→9 → franchissement ligne OMS alertée → timer BCF → protocole éclampsie complet (gate réflexes) → clôture naissance → CR pré-rempli + bébé lié + forfait → checklist bloc bloquante (archivage refusé si incomplet, puis complet) → certificat naissance imprimable → certificat décès → entrées audit. **Objectif 20/20.**
5. Non-régression : `e2e-audit1.mjs`, `e2e-audit1-flux.mjs`, `e2e-audit300-s03/s05.mjs`, `e2e-audit-go.mjs`, `e2e-audit-his.mjs` — tous verts.
6. Mise à jour de `audit-gyneco-obstetrique-niv2.md` : scénarios G2-126→200, 289/290 marqués **✅ CORRIGÉ** dans la synthèse P0.
7. Commit final + push.

## Fichiers clés
- **Modifiés** : `src/context/AppContext.tsx`, `src/pages/GynecoPage.tsx`, `src/pages/BlocPage.tsx`, `src/App.tsx`, `src/layouts/DashboardLayout.tsx`
- **Nouveaux** : `src/pages/PartogrammePage.tsx`, `src/lib/partogramme.ts`, `src/lib/partogramme.test.ts`, `e2e-audit-go2.mjs`
- **Réutilisés tel quel** : `useLocalStorage`, `generateId`, `pushAudit`, pattern d'impression `printBracelet`, SVG partogramme existant de GynecoPage, logique `createBabyRecord`, `OBSTETRIC_PACKAGES`, pattern runner `e2e-audit300-lib.mjs`