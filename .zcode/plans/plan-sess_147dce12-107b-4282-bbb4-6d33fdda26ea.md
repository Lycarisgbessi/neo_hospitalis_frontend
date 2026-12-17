# PLAN — Couche administrative complète : ambulatoire/RDV, tarifs, plan de suivi infirmier, pharmacie complète, labo kits+inventaire, RH, et comptabilité générale corrélée

## Contexte
Compléter la partie administrative de bout en bout :
1. **Ambulatoire** : patient traité sans hospitalisation → **tout ce qui a été demandé sorti en papier** (dossier + ordonnance + bons PDF téléchargeables/imprimables) — il fait les examens ici (infos déjà au labo/pharmacie/imagerie, il paie à la caisse) **ou ailleurs** (documents papier emportés) ; et un **RDV futur prescrit par le médecin** à la clôture, transmis à la réception.
2. **Réception/Planning** : gestion des RDV de l'hôpital et de tous les médecins ; les retours programmés sont pris en compte.
3. **Tarifs** : renseigner/modifier les prix de toutes les actions (PRICING_CATALOG est en dur, non éditable).
4. **Salles d'hospitalisation** : ce sont les **infirmiers qui ont la main** — le médecin leur donne des **objectifs de soins** par patient hospitalisé, le type de suivi à faire, tout répertorié pour voir l'évolution ; traçabilité complète dans le dossier (constantes, médicaments, soins).
5. **Pharmacie** : gestion complète — stock, **fournisseurs**, commandes selon ruptures/péremptions anticipées, budget alloué (consommé), comptabilité pharmacie (achats vs encaissements).
6. **Laboratoire** : **kits de réactifs par examen** (NFS → liste réactifs/matériel) décrémentés à chaque examen, **inventaire journalier** (corrélation inventaire ↔ documentation), **pertes/casses/expirations** tracées, comptabilité = dépenses uniquement (réactifs + maintenance), budget alloué.
7. **Imagerie** : comptabilité = dépenses (maintenance, réactifs/films, appareils).
8. **Comptabilité générale** : corrélation dépenses/recettes/budgets de tous les modules + **masse salariale** + charges libres (loyer, électricité…) — flexible, par période.
9. **Module RH** : effectif par rôle, contrats, salaires, modalités et échéances de paye — relié à la comptabilité.

### Constats d'exploration (l'existant à réutiliser/étendre)
- **Budgets** : `ServiceBudgets` (Record<service, number>, défaut 50M GNF ×4), consommation = PO+devis `approved` uniquement, cumul sans filtre mensuel (FinancePage:29-36)
- **PO** : `items` texte libre, `status: pending→approved/rejected` (FinancePage:11), **`completed` jamais utilisé**, pas de réception → stock, pas de fournisseur
- **Devis maintenance** : LabPage:204/ImageriePage:164 → FinancePage:15 ; `completed` jamais utilisé
- **Appointment** : modèle complet (statuts, conflit, retard) mais créé **uniquement par la Réception**, planifié par service sans `doctorId`, jamais prescrit depuis une consultation
- **PRICING_CATALOG** en dur (AppContext:13-23) — consommé par CashierPage:75, useConsultationWorkflow:110/118/128, DoctorPage:415, GynecoPage:665, PediatriePage:491, ReceptionPage:310
- **Stock pharmacie** : StockItem sans `costPrice` ; FEFO ✓ ; péremption affichée mais jamais retirée ; réassort simulé `threshold*5` sans traçabilité
- **Labo/imagerie** : AUCUN stock, aucun kit (grep `kit` = unité de vente uniquement), aucun inventaire, aucun fournisseur ; PO texte libre
- **DoctorPage processCloturer** : pas de champ RDV ; PDF ambulatoires déjà générés par prescription (buildOrdonnancePdf/buildBonExamenPdf → storePatientPdf) — il manque le **paquet complet à la clôture**
- **NursePage** : constantes hospitalisés ✓ + actes nursing ✓ ; **pas d'objectifs de soins** ; `OrderType 'hospitalization'` défini mais jamais instancié
- **Users sans salaire** ; aucun Employee ; FinancePage sans grand livre ni périodes ni charges libres

---

## PHASE A — Socle de données : tarifs éditables, fournisseurs, mouvements de stock, ledger

1. **Tarifs éditables par établissement** :
   - État `hospi_<slug>_pricing` (`Record<string, number>`, défaut = PRICING_CATALOG) + action `getPricing()` / `setPricing(key, value)` dans AppContext
   - Tous les consommateurs passent par `getPricing(key)` : CashierPage:75, useConsultationWorkflow:110/118/128, DoctorPage:415, GynecoPage:665, PediatriePage:491, ReceptionPage:310/318
   - **SettingsPage** : nouvelle carte « Tarifs de l'établissement » — liste éditable (consultations par service, lab, imagerie, nursing, forfaits obstétriques) + restauration des défauts
2. **Fournisseurs** : `hospi_<slug>_suppliers` — `Supplier { id, name, phone?, category: 'pharmacie'|'laboratoire'|'imagerie'|'general' }` + actions CRUD ; gestion dans PharmacyPage (carte fournisseurs) ; PO gains `supplierId?/supplierName?`
3. **Mouvements de stock** : `hospi_<slug>_stockMovements` — `StockMovement { id, date, service: 'pharmacie'|'laboratoire'|'imagerie', itemId, itemName, kind: 'entree'|'sortie'|'perte'|'casse'|'peremption'|'ajustement', qty, note?, by }` + action `recordStockMovement(m)` (écrite à chaque décrément/entrée/ajustement)
4. **Grand livre** : `hospi_<slug>_ledger` — `LedgerEntry { id, date, category: 'recette'|'achat'|'maintenance'|'salaire'|'loyer'|'energie'|'eau'|'divers'|'transport', source: 'caisse'|'pharmacie'|'laboratoire'|'imagerie'|'rh'|'direction', label, amount (positif=décaissé pour les dépenses), ref?, by }` + action `addLedgerEntry(e)`
5. **TENANT_SCOPED_SUFFIXES** : ajouter `suppliers, stockMovements, ledger, labStock, labKits, labInventory, employees, pricing, payroll`
6. **PDF RDV** : `buildRdvPdf` (documents.ts) — petite carte RDV imprimable (patient, date/heure, service, motif)

## PHASE B — Ambulatoire : paquet papier + RDV prescrit

1. **RDV à la clôture** : dans le dialog de clôture (issue Guérison), bloc optionnel **« Prochain rendez-vous »** (date, heure, service pré-rempli = service courant, motif) → à la confirmation : `addAppointment({ ..., doctorName: currentUser.name, createdBy: 'Dr X (consultation)' })` + `buildRdvPdf` stocké au dossier — le RDV apparaît automatiquement dans l'agenda Réception
2. **`Appointment.doctorName?`** ajouté ; ReceptionPage agenda : colonne Médecin + filtre par médecin et par date ; section « Planning » groupée par date (tous les RDV scheduled de l'hôpital)
3. **Paquet ambulatoire** : dans le dialog de clôture Guérison, bloc **« Sortie ambulatoire — documents papier »** listant les PDF de l'épisode (ordonnance, bons, dossier…) avec **« Télécharger tout »** (boucle de téléchargement) — le patient repart avec tout le papier s'il fait les examens ailleurs
4. **ReceptionPage agenda** : les RDV `scheduled` du jour sont visibles dans le tableau de bord réception (accueils du jour) ; badge RDV sur les patients attendus

## PHASE C — Plan de suivi infirmier (objectifs de soins)

1. **`hospi_<slug>_careObjectives`** — `CareObjective { id, patientId, patientName, label, status: 'todo'|'done', createdAt, createdBy, doneAt?, doneBy?, note? }`
2. **Prescription par le médecin** : dans `processHospitaliser` (DoctorPage + GynecoPage), champ **« Objectifs de soins / consignes infirmières »** (textarea, une ligne = un objectif) → crée les CareObjective + toast
3. **NursePage** : nouvelle Card « Objectifs de soins — patients hospitalisés » : objectifs `todo` par patient avec **« Marquer fait »** (+ note) → status `done` + record `soin_infirmier` (traçabilité dossier) ; objectifs faits consultables
4. **SallesPage** : panneau dossier affiche les objectifs `todo`/`done` du patient (l'évolution)
5. **RecordsTimeline** : rendu `soin_objectif`? NON — la traçabilité passe par les records `soin_infirmier` existants ✓

## PHASE D — Pharmacie complète : fournisseurs, réception PO, péremption, budget

1. **StockItem gains `costPrice?: number`** (prix d'achat) ; DRUG_CATALOG gains `cost?` ; defaultPharmacyStock alimenté avec costPrice ≈ 60 % du prix de vente
2. **Carte Fournisseurs** dans PharmacyPage : liste + ajout/suppression (Supplier registry)
3. **PO enrichi** : `supplierName?` — modal PO pharmacie : select fournisseur + items texte ; FinancePage validation inchangée
4. **Réception de marchandise** (nouveau) : dans PharmacyPage, les PO `approved` gagnent un bouton **« Réceptionner »** → dialog de saisie des quantités reçues (parse `parseOrderMeds`) → pour chaque ligne : match stock (resolveStockItems) → incrément (nouveau costPrice si nouvel item) → `recordStockMovement('entree')` → `updatePurchaseOrder(id, { status: 'completed' })` → **LedgerEntry dépense 'achat' source pharmacie** (consommation budget réelle)
5. **Péremption gérée** : lots expirés → bouton **« Retirer du stock »** → quantity 0 + `recordStockMovement('peremption')` (traçabilité complète)
6. **Comptabilité pharmacie** (carte dans PharmacyPage) : **Encaissements** = Σ fees des ordres pharmacie `paid`/`completed` ; **Dépenses** = Σ PO completed + entrees valorisées au costPrice ; **Marge** = encaissements − coût ; + budget pharmacie consommé (lien FinancePage)

## PHASE E — Laboratoire : kits, décrément, inventaire, pertes, budget

1. **`hospi_<slug>_labStock`** — `LabStockItem { id, name, quantity, unit, threshold, expiry?, costPrice? }` (réactifs/consommables) — seeded avec quelques réactifs (EDTA, kits NFS base, glucose…) ; CRUD dans LabPage
2. **`hospi_<slug>_labKits`** — `LabKit { id, examName, items: { name, qty, unit }[] }` — **éditeur de kits** dans LabPage : pour chaque examen (NFS, Goutte épaisse, Glycémie…), la liste de réactifs/matériel consommés
3. **Décrément par examen** : à la signature des résultats (`handleComplete`), pour chaque test du bon → kit correspondant → décrémenter les réactifs du labStock + `recordStockMovement('sortie', service laboratoire)` (corrélation examen ↔ consommation)
4. **Inventaire journalier** : bouton « Inventaire du jour » → formulaire compté par réactif (attendu = stock théorique) → écart → **ajustement automatique** du stock + `recordStockMovement('ajustement', note écart)` ; historique des inventaires (`hospi_<slug>_labInventory` — `InventoryEntry { id, date, items: {name, expected, counted, gap}[], by, note }`)
5. **Pertes/casses/expirations** : formulaire « Déclarer une perte » (réactif, quantité, raison casse/perte/péremption) → décrément + `recordStockMovement('perte'|'casse'|'peremption')` — traçabilité entière
6. **Comptabilité laboratoire** (carte dans LabPage) : **Dépenses** = Σ PO réactifs `completed` + devis maintenance `approved` ; Budget laboratoire consommé ; PAS d'encaissement (le labo n'encaisse pas)

## PHASE F — Imagerie : comptabilité dépenses

Carte « Comptabilité Imagerie » dans ImageriePage : Dépenses = Σ PO consommables/films `completed` + devis maintenance `approved` (achat d'appareils saisi comme PO/divers) ; Budget imagerie consommé.

## PHASE G — Comptabilité générale (FinancePage v2)

1. **Écritures automatiques dans le grand livre** : `addPayment` → LedgerEntry recette caisse ; PO `approved` → dépense achat (source service) ; PO `completed` → dépense confirmée (déjà écrite à l'approbation — pas de double) ; quote `approved` → dépense maintenance ; paye RH → dépense salaire ; saisie manuelle → charges libres
2. **FinancePage v2** :
   - **Sélecteur de période** (mois/année ou « depuis l'origine ») filtrant ledger + payments
   - **KPI** : Recettes (caisse), Dépenses par catégorie (achats, maintenance, salaires, loyer/énergie/divers), Bilan
   - **Grand livre** : table complète des LedgerEntries (date, catégorie, source, libellé, montant) avec filtre catégorie
   - **Recettes par service** : agrégat des `Payment.items` par type (consultation par service, lab, imagerie, pharmacie)
   - **Budgets vs consommation** par service (existant) + **masse salariale du mois**
   - **Saisie libre de charges** : formulaire (catégorie loyer/énergie/eau/télécom/divers, montant, note) → LedgerEntry
3. Corrélation : les consommations budgets intègrent les mêmes sources que le ledger (PO/devis `completed`/`approved`)

## PHASE H — Module RH (relié à la comptabilité)

1. **`hospi_<slug>_employees`** — `Employee { id, name, role: UserRole | 'autre', contractType: 'CDI'|'CDD'|'Vacataire'|'Stage', salary: number, payDay?: number (jour du mois), hiredAt, active: boolean, paidMonths?: string[] }`
2. **Carte « Ressources Humaines » dans FinancePage** (directeur_financier/comptable/super_admin) :
   - **Effectif** : compteurs par rôle (employees actifs + users) 
   - **Liste des employés** : nom, rôle, contrat, salaire mensuel, échéance — ajout/modification/désactivation
   - **« Générer la paye du mois »** (sélecteur mois) → pour chaque employé actif : LedgerEntry `salaire` (source rh) + `paidMonths` marqué (anti-double paye) — **masse salariale du mois** affichée
3. **Liaison comptabilité** : les LedgerEntry salaire apparaissent dans le grand livre + la masse salariale du mois

## PHASE I — Vérification

1. `npx tsc --noEmit` par phase ; `npm test` (173 + ~10 tests : slugify déja fait, parseOrderMeds PO réception, ledger agrégation, kits décrément, inventory gap, payroll anti-double)
2. **Nouveau runner `e2e-audit-admin.mjs`** (~24 checks) : tarif édité en Settings → caisse facture le nouveau tarif ; RDV prescrit à la clôture → visible agenda réception + planning ; ambulatoire → paquet PDF téléchargeable ; salles → objectif de soin créé par le médecin → infirmier marque fait → traçabilité ; pharmacie : fournisseur + PO → Finance approve → réception → stock incrémenté + LedgerEntry achat ; péremption retrait ; labo : kit NFS édité → signature décrémente réactifs + mouvement ; inventaire avec écart → ajustement ; perte déclarée ; RH : employé + paye → LedgerEntry salaire ; comptabilité : KPI période + grand livre + charge libre loyer
3. **Non-régression** : les 17 runners existants (attendre : SC-217 stock 13 avec réactifs seed, éventuelles entrées nav)
4. Vérification visuelle CDP sur la production ; `npx vercel --prod` + push GitHub

## Ordre d'implémentation et dépendances
A (socle) → B (ambulatoire/RDV, indépendant) → C (objectifs, indépendant) → D (pharmacie, dépend A) → E (labo, dépend A) → F (imagerie, trivial) → G (comptabilité, dépend D/E/H partiels) → H (RH avant G pour la paye) → I. Réordonné en séquence : A → B → C → D → H (RH) → E → F → G → I.

## Fichiers clés
**Modifiés** : `AppContext.tsx` (pricing, suppliers, movements, ledger, labStock/labKits/labInventory/employees, CareObjective, Appointment.doctorName, storePatientPdf inchangé), `SettingsPage.tsx` (tarifs), `DoctorPage.tsx` (RDV + objectifs + paquet), `GynecoPage.tsx`/`PediatriePage.tsx` (RDV + objectifs), `ReceptionPage.tsx` (planning/medecin), `NursePage.tsx` (objectifs), `SallesPage.tsx` (objectifs au panneau), `PharmacyPage.tsx` (fournisseurs/réception/péremption/compta), `LabPage.tsx` (kits/stock/inventaire/pertes/compta), `ImageriePage.tsx` (compta), `FinancePage.tsx` (v2 comptabilité + RH), `useConsultationWorkflow.ts`/`CashierPage.tsx` (getPricing), `MedicalDictation.tsx` (RDV dicté — optionnel), `lib/his.ts` (conflit par médecin)
**Nouveaux** : `src/lib/comptabilite.ts` (+ tests), `src/pages/RHSection` (composant dans FinancePage), `e2e-audit-admin.mjs`
**Réutilisés** : `pushPatientRecord`, `resolveStockItems` (FEFO générique), `parseOrderMeds`, `buildRdvPdf` (pattern buildBonExamenPdf), `serviceBudgets`, `budgetConsumptions` (FinancePage:29-36), `hasAppointmentConflict/isAppointmentLate` (lib/his.ts), scoping tenant `TENANT_SCOPED_SUFFIXES`