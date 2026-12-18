# PLAN — Compléter la clinique gynécologique : gémellités, post-natal OMS, carnet CPN, dashboard maternité, gardes 24/7

## Contexte
L'audit a confirmé que le cœur gynéco-obstétrique est complet (CPN OMS 8 contacts, partogramme, bloc, urgences, certificats). 5 manques bloquent une exploitation « parfaite » d'une clinique spécialisée : ① naissances gémellaires impossibles, ② pas de planning de gardes 24/7, ③ pas de calendrier post-natal OMS (CPoN J1/J3/J7/S6) alors que le forfait 20 k existe sans workflow, ④ pas de carnet de grossesse imprimable, ⑤ pas de tableau de bord maternité dédié. Exploration faite : tous les points d'ancrage sont identifiés au niveau de ligne.

## PHASE A — Socle de données (AppContext.tsx + nouveau lib)
1. **Modèle gémellité** : `Labor` (AppContext:365-375) — ajouter champ optionnel `babies?: { sexe: 'M'|'F'; poids: string; apgar1: string; apgar5: string; name?: string; babyId?: string }[]` (compat : tous les lecteurs utiliseront `babies ?? (babyBorn ? [babyBorn] : [])` — aucune migration nécessaire, les tenants existants gardent `babyBorn`).
2. **Forfait gémellité** : `OBSTETRIC_PACKAGES` (AppContext:29-34) — ajouter `nouveauNeSup: { label: 'Forfait Nouveau-né supplémentaire (gémellité)', fee: 150000 }` + brancher le forfait `cpon` (20 k, défini mais jamais utilisé) à la phase C.
3. **Modèle Garde** : `export interface Garde { id, staffId, staffName, role: string, date: 'YYYY-MM-DD', shift: 'jour'|'nuit'|'garde_24h', status: 'planifie'|'effectue'|'absent', note?, createdBy }` — état `hospi_gardes` via `useLocalStorage` + suffixe `'gardes'` dans `TENANT_SCOPED_SUFFIXES` (AppContext:867-874) + AppState/actions `addGarde`, `updateGarde`, `removeGarde`.
4. **Nouveau `src/lib/planning.ts`** (pure, testée) : `SHIFT_LABELS`, `hasShiftConflict(gardes, {staffId, date, shift})` (même staff même jour ; garde_24h couvre jour+nuit — modèle `hasAppointmentConflict` de his.ts:40-50), `coverageForDate(gardes, date)` → `{ jour: {medecin, sage_femme, infirmier}, nuit: {...}, alarmes: string[] }` (alarme si nuit sans sage_femme — norme maternité), `monthSummary(gardes, 'YYYY-MM')` → par staff : nb gardes jour/nuit/24h/week-end. **Tests `src/lib/planning.test.ts`** (conflits, 24h, alarmes, résumé).

## PHASE B — Gémellités (PartogrammePage.tsx)
1. **Dialog de clôture** (PartogrammePage:533-589) : remplacer les 5 scalars (states lignes 53-59) par un tableau répétable `babiesDraft` — bloc par bébé (Sexe, Poids g, Apgar 1, Apgar 5, Nom) avec **« + Ajouter un jumeau »** et bouton × (min 1 bloc). Placeholder nom : `Bébé {n} de {mère}`.
2. **`handleCloseLabor`** (143-217) : pour CHAQUE bébé du draft — créer le patient bébé (`addPatient` idem pattern 193-211 : `linkedPatientId` mère, `targetService: 'pediatrie'`, age 0), accumuler `childrenIds` ; **1 ordre forfait VB 350 k (par travail) + (N−1) ordres `nouveauNeSup` 150 k** ; consultation accouchement avec `specialtyData.babies[]` (conserver les champs simples du 1ᵉʳ bébé pour compat : `sexe`, `poidsNouveauNe`, `apgar`) ; `closeLabor(laborId, outcome, { babies })` ; **fermer l'épisode de grossesse actif** (`closePregnancyEpisode(issue: 'accouchement')` — corrige aussi la pollution PDLV) et **`linkBabyToPregnancy` pour chaque bébé** (fonctions existantes AppContext:1861-1894 jamais appelées par le partogramme).
3. **Certificat de naissance** (`printBirthCertificate` 220-252) : corriger la date (utiliser `labor.closedAt` stocké, pas `new Date()` au moment de l'impression) + bouton par bébé (`babies.map` → un certificat par nouveau-né avec ses données).
4. **Record partogramme** (AppContext closeLabor 1775-1799) : `details.babies` (fallback `babyBorn`).

## PHASE C — Post-natal OMS (lib + GynecoPage + SageFemmePage)
1. **`src/lib/pregnancy.ts`** : ajouter `POSTNATAL_CONTACTS = [{ contact: 'CPoN 1', day: 1 }, { contact: 'CPoN 2', day: 3 }, { contact: 'CPoN 3', day: 7 }, { contact: 'CPoN 4', day: 42 }]` (OMS : 24 h, J3, J7, 6 semaines) + `PostnatalRow { contact, day, plannedDate, doneAt?, status }` + `buildPostnatalSchedule(birthDate, cponConsults)` (done si une consult `postpartum` avec `specialtyData.cponDay` correspond, sinon dérivation par écart de dates ±1 j ; late si dépassée >14 j) + `countDoneCpon` + `nextCpon`. **Tests ajoutés à pregnancy.test.ts.**
2. **Ancrage date de naissance** : résolution `episode.closedAt` (issue accouchement, fonctionnel après PHASE B) sinon `labors.find(outcome='naissance').closedAt`.
3. **GynecoPage** : le formulaire `postpartum` existant (type à 201/295/491, champs 1611-1620 : involution, lochies, cicatrice, périnée, allaitement, contraception) — ajouter un champ **« Contact post-natal » (J1/J3/J7/S6)** dans `postPartum` state (~226) qui alimente `specialtyData.cponDay` ; à l'enregistrement : **ordre forfait CPoN 20 k** (branche OBSTETRIC_PACKAGES.cpon) + **RDV pré-rempli du contact suivant** (pattern RDV de clôture existant, optionnel).
4. **Tables de suivi** : dans GynecoPage (à côté de la table CPN 1322-1349) et SageFemmePage (à côté du badge X/8, 135-153) : table **CPoN X/4 contacts** (J1/J3/J7/S6 avec dates planifiées/réalisées, statut late/upcoming) + badge « Prochaine : CPoN n (Jx) — date ».

## PHASE D — Carnet de suivi de grossesse imprimable (documents.ts + PatientDocuments)
1. **`buildCarnetCpnPdf(input)`** dans documents.ts — pattern multi-page de `buildDossierPdf` (196-290 : `doc.addPage()` quand y>240) :
   - Page 1 : en-tête charte (`drawHeader`), identité (`drawPatient`), antécédents obstétricaux (G = grossessesAnterieures, P = parités — `gynecoTriage`), groupe/Rhésus, DDR/DPA/SA, allergies VAT (`vatDoses`)
   - Calendrier des 8 contacts OMS (table `ContactScheduleRow[]` de pregnancy.ts : contact, SA, date planifiée, réalisée, statut done/late/upcoming)
   - 1 page par CPN réalisée : tous les champs `specialtyData` (typeCpn, SA, HU, présentation, BCF, MAF, œdèmes, protéines urinaires, anémie, vaccins, supplémentation, conseils, écho) — `drawFields` + `wrapLines`
   - Section plan de naissance (lieu/transport/accompagnant/donneur+groupe) ; si épisode clos avec accouchement : résumé de naissance (date, issue, bébés sexe/poids/Apgar)
   - `drawSignature` ; `finalize(doc, 'carnet', ref, patient.name)` — docNumberFor préfixe `CAR`
2. **PatientDocuments.tsx** : bouton « 📔 Carnet CPN (grossesse) » dans la `buttons` array (36-81) — visible seulement si une épisode de grossesse existe pour la patiente ; consommer `pregnancies, consultations` du contexte ; assembler les données comme GynecoPage:179-186 ; `storePatientPdf(..., docType: 'carnet_cpn')`. **Test ajouté à documents.test.ts.**

## PHASE E — Tableau de bord Maternité (/maternite)
1. **Extraire `StatCard` + `useCountUp`** de GeneralDashboard (102-156) vers `src/components/ui/StatCard.tsx` (réutilisés par les 2 dashboards — GeneralDashboard modifié en import).
2. **Nouvelle page `src/pages/MaterniteDashboard.tsx`** :
   - KPI (StatCards) : naissances du mois (VB/césarienne — pattern GeneralDashboard:221-222 sur consultations `specialtyType==='accouchement'` + ordres forfait), **taux de césarienne avec cible OMS 10-15 %**, mortalité maternelle, mort-nés, occupation lits `lit_gyneco`
   - **12 indicateurs HMIS** via `computeHmisIndicators` (programmes.ts:269) affichés en grille
   - **Classification de Robson** des césariennes (programmes.ts:246) — barres
   - **Suivi prénatal** : grossesses actives, moyenne contacts X/8, liste PDLV (`lostToFollowUp` pregnancy.ts:145)
   - **Suivi post-natal** : naissances < 60 j avec CPoN faites/manquantes (données PHASE C)
   - **Temps réel** : travails actifs (labors status active), protocoles d'urgence ouverts
   - Volumes 12 mois (barres, pattern GeneralDashboard:294-310)
3. **Route + nav** : `/maternite` — `allowedRoles={['medecin','sage_femme','super_admin']} requiredModule="gynecologie"` (App.tsx table MainApp, à côté de /sage-femme ligne 124) ; nav dans les 3 branches de `getNavItems` (DashboardLayout: super_admin ~160, medecin gyneco ~179, sage_femme ~195).

## PHASE F — Planning de gardes (/gardes)
1. **Page `src/pages/GardesPage.tsx`** :
   - Sélecteur de semaine + grille 7 jours × shifts (jour/nuit/24h) avec les gardes par staff
   - **Formulaire d'ajout** : staff (dérivé de `users` filtrés medecin/sage_femme/infirmier ∪ `employees` — dédupliqué par nom), date, shift, note → garde refusée si `hasShiftConflict` (toast erreur)
   - **Couverture** : par jour/shift, compteurs par rôle + **alarmes rouges** (« nuit sans sage-femme », « garde 24 h sans médecin ») via `coverageForDate`
   - Marquer **effectué/absent** (+ note) — traçabilité ; supprimer (super_admin)
   - **Résumé mensuel** par staff (jour/nuit/24 h/week-end via `monthSummary`) — base pour primes de paye
2. **Route + nav** : `/gardes` — `allowedRoles={['super_admin','medecin','sage_femme','directeur_financier']}` ; édition réservée super_admin dans la page (gated par `currentUser.role`, pattern FinancePage showRH) ; nav super_admin + medecin gyneco + sage_femme.

## PHASE G — Vérification
1. `npx tsc --noEmit` par phase ; `npm test` (173 + ~15 nouveaux : planning ×8, postnatal ×4, carnet ×1, pack gémellité ×2)
2. **Nouveau runner `e2e-audit-maternite.mjs` (~22 checks)** : gémellité (clôture avec 2 bébés → 2 patients liés + 2 forfaits + épisode fermé accouchement + 2 certificats imprimables), CPoN (postpartum J1 → forfait 20 k + calendrier X/4 fait + RDV suivant), carnet CPN PDF généré (docType carnet_cpn au dossier), /maternite rendu (taux césarienne + PDLV + travails actifs), /gardes (ajout, conflit bloqué, alarme « nuit sans sage-femme », marquer effectué)
3. **Non-régression** : les 21 runners existants (points sensibles : GO/GO2 partogramme clôture — le nouveau dialog doit garder le flux mono-bébé par défaut ; P1 épisodes — fermeture d'épisode au partogramme change les listes PDLV attendues, ajuster si besoin)
4. Push GitHub + `npx vercel --prod` + smoke production + mise à jour AUDIT-INVENTAIRE.md/SCENARIOS.md

## Ordre et dépendances
A (socle) → B (gémellités, ferme les épisodes → ancre CPoN) → C (post-natal, dépend B) → D (carnet, indépendant dès A) → E (dashboard, dépend C pour le suivi post-natal) → F (gardes, dépend A) → G. Séquence réelle : A → B → C → D → E → F → G.

## Fichiers clés
**Modifiés** : `AppContext.tsx` (Labor.babies, OBSTETRIC_PACKAGES.nouveauNeSup, Garde + actions + scoping), `PartogrammePage.tsx` (dialog multi-bébés + fermeture épisode + certificats), `GynecoPage.tsx` (postpartum cponDay + table CPoN + forfait), `SageFemmePage.tsx` (table CPoN), `documents.ts` (buildCarnetCpnPdf), `PatientDocuments.tsx` (bouton carnet), `GeneralDashboard.tsx` (StatCard extrait), `App.tsx` + `DashboardLayout.tsx` (2 routes + nav), `pregnancy.ts` (+postnatal), `AUDIT-INVENTAIRE.md`/`AUDIT-SCENARIOS.md`
**Nouveaux** : `src/lib/planning.ts` + test, `src/pages/MaterniteDashboard.tsx`, `src/pages/GardesPage.tsx`, `src/components/ui/StatCard.tsx`, `e2e-audit-maternite.mjs`, tests pregnancy/documents étendus
**Réutilisés** : `buildContactSchedule`/`lostToFollowUp` (pregnancy.ts), `computeHmisIndicators`/`robsonClassification` (programmes.ts), `drawHeader/drawPatient/drawFields/wrapLines` (documents.ts), `storePatientPdf`, `hasAppointmentConflict` (his.ts, modèle), `OBSTETRIC_PACKAGES`, pattern `paidMonths` anti-double (FinancePage), charte StatCard (GeneralDashboard)