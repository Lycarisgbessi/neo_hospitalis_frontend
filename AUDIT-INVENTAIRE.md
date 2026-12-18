# AUDIT-INVENTAIRE — Hospitalis : tous les composants, rôles et attributs à 100 %

> Document de référence généré pour l'audit ultra complet. Date : 2026-12-18. Base de code : `main` @ `5b51741`.
> Plateforme front-end React 19 + TypeScript strict + Vite 6 + Tailwind 4, persistance localStorage **multi-établissements** (`hospi_<slug>_*`), PDF jsPDF, IA GLM/OpenRouter, temps réel BroadcastChannel.

---

## §1. Architecture générale

| Élément | Détail |
|---|---|
| Multi-tenant | URL `/c/<slug>` → `BASENAME` dynamique ; 31 clés données scopées `hospi_<slug>_<suffix>` ; registre global `hospi_tenants` ; migration legacy auto (`migrateLegacyToTenants`) ; `TenantGate` → page introuvable si slug inconnu |
| Portail public | `/` liste les établissements ; `/setup` wizard de création (Clinique = max 2 spécialités, `MAX_SPECIALTIES_CLINIC` ; Polyclinique = illimité) |
| RBAC route | `ProtectedRoute` (App.tsx) : `allowedRoles` par route + `requiredModule` (route fermée même en URL directe — Fix A4) ; reverse-guard sur `/auth`/`/setup` |
| RBAC nav | `DashboardLayout.getNavItems()` — if/else par rôle, entrées gated par `activeModules` |
| Cloisonnement service | `medecinHorsService` dans GynecoPage/PediatriePage : médecin affecté à un autre service → file vide + bandeau « Consultation réservée au service… » (sage_femme/super_admin bypass) |
| Verrouillage | Inactivité 15 min → écran de verrouillage (warning 2 min), déblocage par mot de passe |
| Temps réel | BroadcastChannel `hospi_events_<slug>` — kinds `new-order` (addOrder) et `result-ready` (pushPatientRecord, flag `critical` → toast erreur) ; toast + Notification navigateur |
| Quota | `useLocalStorage` → CustomEvent `hospi:quota-exceeded` (1×/session) → bandeau QuotaGuard |
| Persistance | `hospi_schemaVersion` = 2 (normalisation patients/budgets/stock au chargement) ; export/import JSON scopé tenant |
| IA | `lib/ai.ts` : OpenRouter GLM principal, Gemini/Groq secours ; dictée vocale + assistant contextuel par page (`AIContext.registerPage`) ; clés côté client (documenté demo) |

---

## §2. Matrice RBAC — 11 rôles × 20 routes

### Rôles (`UserRole`)
`super_admin` · `medecin` · `infirmier` · `sage_femme` · `pharmacien` · `technicien_labo` · `technicien_imagerie` · `receptionniste` · `caissier` · `comptable` · `directeur_financier`

### Route → rôles autorisés (+ module requis)

| Route | Page | Rôles autorisés | Module requis |
|---|---|---|---|
| `/` | GeneralDashboard | **tous** (index ouvert volontairement) | — |
| `/auth` | AuthPage | reverse (déconnecté uniquement) | — |
| `/setup` | SetupGate→SetupPage | si `!isSetup` | — |
| `/reception` | ReceptionPage | receptionniste, super_admin | — |
| `/doctor` | DoctorPage | medecin, super_admin | — |
| `/gyneco` | GynecoPage | medecin, sage_femme, super_admin | gynecologie |
| `/pediatrie` | PediatriePage | medecin, super_admin | pediatrie |
| `/bloc` | BlocPage | medecin, super_admin | — |
| `/salle-naissance` | PartogrammePage | medecin, sage_femme, super_admin | — |
| `/salles` | SallesPage | medecin, infirmier, sage_femme, super_admin | — |
| `/sage-femme` | SageFemmePage | sage_femme, super_admin | — |
| `/caisse` | CashierPage | caissier, comptable, super_admin | — |
| `/pharmacie` | PharmacyPage | pharmacien, super_admin | pharmacie |
| `/labo` | LabPage | technicien_labo, super_admin | laboratoire |
| `/imagerie` | ImageriePage | technicien_imagerie, super_admin | imagerie |
| `/finance` | FinancePage | directeur_financier, comptable, super_admin | — |
| `/infirmier` | NursePage | infirmier, super_admin | — |
| `/settings` | SettingsPage | **super_admin uniquement** | — |
| `*` (layout) | page « En cours de développement » | — | — |
| `*` (hors layout) | redirect `/` | — | — |

### Nav par rôle (DashboardLayout)
- **super_admin** : Dashboard, Configuration, Réception, Salles d'Hospi, Médecin Général, Gynéco*, Salle de Naissance, Pédiatrie*, Infirmier, Bloc, Pharmacie*, Labo*, Imagerie*, Caisse, Comptabilité (* si module actif).
- **medecin** — branché sur `currentUser.service` : `gynecologie` → Gynéco, Consult. Générales, Salle de Naissance, Bloc, Salles · `pediatrie` → Pédiatrie, Consult. Générales, Salles · autre/general → Consultations, Gynéco*, Pédiatrie*, Salles.
- **sage_femme** : Espace Sage-Femme, Maternité (DPU), Salle de Naissance, Salles.
- **infirmier** : Soins Infirmiers, Salles d'Hospi.
- **receptionniste** : Réception. **caissier** : Caisse. **comptable/directeur_financier** : Finances + Caisse (supervision).
- **pharmacien / technicien_labo / technicien_imagerie** : uniquement leur service (pas de lien dashboard).

### Auth (AuthPage)
- Rôles médicaux créables : medecin, infirmier, sage_femme (module gynéco), pharmacien (module pharmacie), technicien_labo (module labo), technicien_imagerie (module imagerie).
- Rôles administratifs : receptionniste, caissier, comptable, directeur_financier.
- **super_admin jamais enregistrable publiquement** (wizard ou Settings seulement — Fix A1).
- Service requis à l'inscription uniquement pour `medecin` en mode Polyclinique ; options selon `activeModules`.
- Mot de passe : min 4 caractères, hash **djb2** (documenté démo). Volet dérivé : medical / administratif / administration.

---

## §3. Les 22 pages (sections UI, actions consommées, circuits)

### Portail & configuration
1. **PortalPage** (`/`) — grille des établissements (nom, ville, mode, lien `/c/<slug>`), ouverture par reload complet ; exporte `TenantNotFound`. → *circuit : entrée*
2. **SetupPage** (`/setup`) — wizard 5 étapes cinématique : type (Clinique/Polyclinique) → plateau modules → compte admin → lien dédié copiable (+ confettis) ; `createTenant` écrit le namespace complet + compte super_admin auto-login.
3. **AuthPage** (`/auth`) — connexion/inscription, détection par nom exact, rôles filtrés par modules actifs.

### Tableau de bord
4. **GeneralDashboard** (`/`) — StatCards animées (admissions du jour, recettes, salle d'attente, consultations clôturées), surveillance épidémiologique (palu/HTA/TB par classification des diagnostics), indicateurs HMIS (`computeHmisIndicators`), grille des modules, sparklines. Consomme : patients, orders, consultations, payments, pregnancies, beds, users.

### Circuit administratif
5. **ReceptionPage** — Accueil & Enregistrement (identité complète, bracelet ID imprimable), file avec triage + orientation service, **triages spécialisés** gynéco (situation obstétricale, urgence, référencement) et pédiatrie (signes de danger), admissions exam_direct (bons groupés labo 100k / imagerie par acte 250k, prescripteur externe), doublons + **fusion tracée**, agenda RDV (conflit `hasAppointmentConflict`, retard `isAppointmentLate`, filtre par médecin), affectation de lits, bons labo/imagerie à l'accueil (gated modules). Actions : addPatient, addOrder, addAppointment, updateAppointment, assignBed, releaseBed, getPricing.
6. **CashierPage** — file « en attente de paiement », règlement multi-items (cash/orange_money/mobile_money/visa), **déclaration d'assurance** (5 opérateurs NSIA 80/SAHAM 70/UGAR 100/SOGAM 80/SUNU 60 + plafond), reçu PDF (`buildRecuPdf`), remboursement (`refundPayment`), historique. Actions : addPayment (→ **écriture ledger recette**), refundPayment, updateOrder, updatePatient, storePatientPdf, getPricing.
7. **FinancePage** (`/finance`) — KPI (recettes/dépenses/bilan), registre des encaissements, consommation des budgets par service, **bons de commande en attente** (valider/rejeter → écriture ledger achat), **devis maintenance** (valider → ledger maintenance), **GRAND LIVRE** (période, KPI par catégorie, table, charges libres), **RH** (effectif, masse salariale, liste employés, ajout, désactivation, **générer la paye du mois** anti-double). Actions : updatePurchaseOrder, updateMaintenanceQuote, addLedgerEntry, setEmployees, serviceBudgets.

### Circuit consultation (3 pages, shell 3 onglets partagé : Historique/Triage + Examen clinique + Diagnostics & Actes)
8. **DoctorPage** (`/doctor`) — file (consultations payées), dictée IA, PrescriptionBuilder, boîte de réception des résultats (`ResultsInboxCard` + accusé de lecture), timeline dossier, Documents PDF (7 générateurs), hospitalisation (+ **objectifs de soins**), épisodes de soins, décès, RDV prescrit à la clôture (+ carte RDV PDF), transfert. Actions : addConsultation, addOrder (fee = getPricing), hospitalizePatient, openCareEpisode/closeCareEpisode, declareDeath, dischargePatient, addAppointment, addCareObjectives, storePatientPdf, getPricing.
9. **GynecoPage** (`/gyneco`) — même shell + **épisodes de grossesse OMS 8 contacts** (CPN, LTFU), plan de naissance, partogramme, protocoles d'urgence (éclampsie/HPP/dystocie/cordon/sepsis), PTME/PF/SGBV (SgbvPanel 7 étapes + PEP 72h) / infertilité, calendrier VAT, dépistage cancer du col, alertes obstétricales (`lib/maternite`). ~40 actions consommées.
10. **PediatriePage** (`/pediatrie`) — même shell + calendrier PEV (`buildVaccinationCalendar`, retards), surveillance croissance (PC/poids/taille), données néonatales, bons transfert PDF.

### Circuit hospitalisation & maternité
*(V2 : gémellités supportées au partogramme — babies[] par bébé avec dossier lié + forfait supplémentaire 150 k + 2 certificats ; calendrier post-natal OMS CPoN J1/J3/J7/S6 dans GynecoPage/SageFemmePage avec forfait 20 k ; carnet de suivi de grossesse PDF (buildCarnetCpnPdf) ; dashboard maternité dédié `/maternite` (HMIS 12 indicateurs, taux césarienne OMS 10-15 %, PDLV, CPoN, travails actifs) ; planning de gardes 24/7 `/gardes` (conflits, alarmes de couverture, résumé mensuel — lib/planning.ts).*
11. **SallesPage** (`/salles`) — salles → lits → patients, jauge occupation, durée séjour, dernières constantes, panneau dossier (objectifs de soins + RecordsTimeline), handoff rôle-aware (infirmier→/infirmier, sage_femme→/sage-femme, sinon /doctor via `hospi_focusPatientId`).
12. **NursePage** (`/infirmier`) — constantes des hospitalisés (record `constantes` + médecin notifié), **plan de suivi : objectifs de soins** (todo → « Marquer fait »), ordres de soins à exécuter, soins récents (record `soin_infirmier`).
13. **SageFemmePage** (`/sage-femme`) — grossesses actives (calendrier OMS X/8 + PDLV/LTFU), hospitalisées maternité (constantes), actes de soins.
14. **PartogrammePage** (`/salle-naissance`) — travails actifs, ouverture travail, mesures au lit (13 kinds : bcf, ta, pulse, temp, dilatation, station, contractions, urine, med, iv, mec, perteSang, pain), partogramme OMS temps réel, protocoles d'urgence, clôture (naissance/césarienne/transfert + bébé Apgar).
15. **BlocPage** (`/bloc`) — patients maternité hospitalisés, fiche opératoire (opérateur/assistant/anesthésiste/intervention/CR), **checklist sécurité OMS 3 phases bloquantes**, archive `operation`.

### Circuit plateaux techniques
16. **LabPage** (`/labo`) — bons en attente, saisie résultats structurée (`LabResultRow`, drapeaux `computeLabFlag`, références ISO 15189, **valeurs critiques → notification immédiate**), résultat PDF, gestion réactifs (stock 5 seedés, **kits par examen** éditables, **inventaire journalier** avec écart ajusté, pertes/casses/péremptions), PO + devis, compta dépenses. `consumeLabKit` à la signature.
17. **PharmacyPage** (`/pharmacie`) — comptoir délivrance (ordres payés), stock 12 items seedés (FEFO `resolveStockItemas`, lot expiré « Retirer (tracé) »), réception dispensation PDF, **fournisseurs**, PO (soumission → compta), **réception de marchandise** (incrément stock + mouvement `entree`), compta (encaissements/dépenses/marge).
18. **ImageriePage** (`/imagerie`) — examens en attente (`parseImagerieOrder`), saisie CR (modalité/région/indication), imagerie_result au dossier, CR validés, gestion (PO consommables, devis maintenance), compta dépenses.

### Configuration
19. **SettingsPage** (`/settings`, super_admin) — Architecture (bascule mode), Activation modules, **Lien dédié** copiable, **Tarifs de l'établissement** (9 tarifs éditables + restauration), Salles & Lits (addBed/removeBed), Identité établissement, Budgets mensuels par service, **Gestion des comptes** (création sans super_admin, suppression), Mon mot de passe, Fusion de dossiers patients, Sauvegarde/Restauration JSON, Piste d'audit, Archivage, Zone de danger (reset).

*(+ 3 pages techniques : TenantNotFound, page « En cours de développement », redirections.)*

---

## §4. Composants partagés (17)

| Composant | Rôle | Utilisé par |
|---|---|---|
| `RecordsTimeline` | timeline longitudinale du dossier (labo ISO-15189, imagerie, soins, dispensations, CPN, vaccins, PDF) | Doctor, Gyneco, Pediatrie, Salles |
| `PatientDocuments` | section Documents PDF : liste stockés + génération à la demande | Doctor, Gyneco |
| `PrescriptionBuilder` | dialog d'ordre (pharmacy/lab/imagerie/nursing/forfait) avec catalogues | Doctor, Gyneco, Pediatrie |
| `MedicalDictation` | dictée IA (champs + ordres), aperçu → application | Doctor, Gyneco, Pediatrie |
| `ResultsInboxCard` | boîte de réception des résultats (badge + accusé de lecture) | Doctor, Gyneco, Pediatrie |
| `ConsultationSpecialtyDetails` | rendu des données de spécialité (CPN/obstétrique/vaccination/néonatal) | Doctor, Gyneco, Pediatrie |
| `PatientRecordPDF` | dossier complet imprimable (identité→triage→consultations→résultats) | Doctor, Gyneco, Pediatrie |
| `SgbvPanel` (+ InfertilityPanel) | protocole SGBV confidentiel 7 étapes + PEP 72h / bilan infertilité | Gyneco |
| `AIAssistant` | assistant IA flottant, contexte par page | layout (toutes pages) |
| `GlobalPatientSearch` | recherche globale Ctrl+K (accents gérés, Escape) | layout |
| `OrderNotifications` | toasts inter-postes (BroadcastChannel) | layout |
| `VisualFX` | Sparkline, ParticleCanvas | Dashboard, Auth |
| `Toast` | provider toasts global (`useToast`) | partout |
| `ErrorBoundary` / `SuccessCheck` / `TiltCard` | containment erreurs / micro-FX | ad hoc |
| `ui/*` | design system (Button, Card, Dialog, Input, Textarea, Badge, Tabs, Field) | partout |

---

## §5. Libs métier (10)

| Lib | Rôle | Consommateurs |
|---|---|---|
| `his.ts` | valeurs critiques labo (seuils notification immédiate) + conflits/retards RDV | LabPage, ReceptionPage |
| `automatisation.ts` | parsing ordonnances (`parseOrderMeds`), alias, **FEFO** (`resolveStockItems`), reçu dispensation, drapeaux/références labo, parsing imagerie | Pharmacy, Lab, Imagerie |
| `documents.ts` | 8 générateurs PDF à en-tête établissement (dossier, ordonnance, bon, résultat, reçu, transfert, dispensation, RDV) | toutes pages prescriptrices |
| `ai.ts` | IA GLM/OpenRouter + fallback, JSON extraction | MedicalDictation, AIContext |
| `pregnancy.ts` | épisodes grossesse + calendrier OMS 8 contacts + LTFU | AppContext, Gyneco, SageFemme |
| `maternite.ts` | alertes obstétricales, calendrier VAT, DPA/SA | Gyneco |
| `partogramme.ts` | partogramme OMS temps réel + étapes protocoles d'urgence | AppContext, Partogramme, Gyneco |
| `programmes.ts` | PTME/SGBV/PF/infertilité/oncologie gynéco, CIM-10, HMIS | Gyneco, Dashboard, SgbvPanel |
| `vaccination.ts` | calendrier PEV Guinée par âge, doses en retard | Pediatrie |
| `utils.ts` | `cn()` tailwind-merge | partout |

---

## §6. Modèles de données — TOUS les attributs

### Identité & utilisateurs
- **User** : `id, name, volet('medical'|'administratif'|'administration'), role(UserRole 11), service?, passwordHash, createdAt`
- **Tenant** : `id, slug, name, city, phone, mode('clinic'|'polyclinic'), createdAt`
- **HospitalProfile** : `name, city, phone`
- **AuditEntry** : `id, date, user, action, detail` (cap 500)

### Patient (40+ champs)
`id, name, age, gender('M'|'F'), phone?, fatherName?, motherName?, neighborhood?, city?, bloodGroup?, rhFactor?, profession?, companionName?, companionPhone?, arrivalTime?, status('registered'|'waiting_payment'|'waiting_consultation'|'consultation'|'treated'|'hospitalized'|'deceased'), targetService, consultationFeePaid, paymentDeferred?, maritalStatus?, spouseName?, linkedPatientId?, childrenIds?, vatDoses?{dose,date}[], deceasedAt?, deceasedType('maternel'|'mort-ne'|'autre')?, deceasedNote?, sgbv?{dateViol,steps,markedAt}, infertility?{type,dureeMois,hsg,sperm1,factor,temps?[]}, hospitalizedAt?, admissionType('consultation'|'exam_direct')?, externalPrescriber?, resultsSeenAt?, assignedDoctorId?, history[], gynecoTriage?{motifPrincipal, situationObstetricale, grossessesAnterieures, parites, ageGestationnel?, urgence, urgenceDesc?, referee, refereeDesc?, typeAdmission}, pediatrieTriage?{motif, poidsEstime?, tempEstimee?, nutrition, urgence, urgenceDesc?, signesDanger, referee, refereeDesc?}, medicalRecords?: MedicalRecord[]`

### Consultation & ordres
- **VitalSigns** (9 optionnels) : `temperature, bloodPressure, heartRate, respiratoryRate, o2Saturation, weight, height, bmi, pc`
- **HistoryCards** (8) : `medical, surgical, family, allergies, lifestyle, histoireMaladie, modeGarde`
- **PhysicalExam** (4) : `inspection, palpation, percussion, auscultation`
- **Consultation** : `id, patientId, date, doctorId, vitals, chiefComplaint, historyCards, generalSigns, functionalSigns, physicalExam, anamnese, differentialDiagnosis, finalDiagnosis, status('draft'|'completed'), specialtyType?, specialtyData?`
- **Order** : `id, patientId, type('pharmacy'|'lab'|'imagerie'|'nursing'|'hospitalization'|'forfait'), details, status('pending'|'paid'|'completed'|'cancelled'), fee, date, prescribedBy`
- **MedicalRecord** : `id, date, type(20 types dont pdf, fusion, annulation), summary, details` (labo : `results: LabResultRow[]`, `critical`)
- **LabResultRow** : `param, result, unit, reference, flag('normal'|'high'|'low')`

### Planification & hospitalisation
- **Appointment** : `id, patientId, patientName, doctorName?, service, date(YYYY-MM-DD), time(HH:mm), reason, status('scheduled'|'done'|'missed'|'cancelled'), createdBy`
- **Bed** : `id, room, type('lit_standard'|'lit_gyneco'|'lit_pediatrie'|'lit_reanimation'), status('free'|'occupied'), patientId?, patientName?, since?`
- **CareEpisode** : `id, patientId, openedAt, closedAt?, status('active'|'closed'), outcome('gueri'|'deces'|'transfert'|'encours')?, consultationIds[], note?`
- **CareObjective** : `id, patientId, patientName, label, status('todo'|'done'), createdAt, createdBy, doneAt?, doneBy?, note?`

### Maternité
- **PregnancyEpisode** : `id, patientId, patientName, openedAt, ddr?, dpa?, status('active'|'closed'), issue?('accouchement'|'avortement'|'geu'|'mfiu'|'transfert'), closedAt?, birthPlan?{lieu, transport, accompagnant, donneurSang, donneurSangGroupe}, linkedBabyIds[]`
- **PfEpisode** : `id, patientId, patientName, methode, startedAt, nextReminder?, sideEffects?, discontinued?{reason,date}`
- **Labor** : `id, patientId, patientName, openedAt, closedAt?, status('active'|'closed'), measurements: LaborMeasurement[]{id,time,value,kind(13 kinds),note?}, babyBorn?{sexe,poids,apgar1,apgar5,babyId?}, outcome?('naissance'|'cesarienne'|'transfert')`
- **EmergencyProtocol** : `id, patientId, patientName, type('eclampsie'|'hpp'|'dystocie'|'cordon'|'sepsis'), startedAt, steps[]{id,label,doneAt?}, closedAt?, outcome?`

### Finances & stocks
- **Payment** : `id, patientId, items[]{type('consultation'|'order'), id, name, amount}, subtotal, insuranceProvider?, insuranceCoveragePercentage, insuranceDeduction, totalPaid, paymentMethod('cash'|'orange_money'|'mobile_money'|'visa'), refunded?, refundedAt?, date, cashierId`
- **PurchaseOrder** : `id, service(ModuleType), items(texte), amount, status('pending'|'approved'|'rejected'|'completed'), date, createdBy`
- **MaintenanceQuote** : `id, service, equipment, issue, amount, status(idem), date, createdBy`
- **LedgerEntry** : `id, date, category('recette'|'achat'|'maintenance'|'salaire'|'loyer'|'energie'|'eau'|'telecom'|'divers'), source('caisse'|'pharmacie'|'laboratoire'|'imagerie'|'rh'|'direction'), label, amount, ref?, by` (cap 1200)
- **Employee** : `id, name, role, contractType('CDI'|'CDD'|'Vacataire'|'Stage'), salary, hiredAt, active, paidMonths('YYYY-MM')[]`
- **StockItem / LabStockItem** : `id, name, quantity, unit, threshold, expiry?, costPrice?`
- **StockMovement** : `id, date, service('pharmacie'|'laboratoire'|'imagerie'), itemId, itemName, kind('entree'|'sortie'|'perte'|'casse'|'peremption'|'ajustement'), qty, note?, by` (cap 800)
- **LabKit** : `id, examName, items[]{name, qty, unit?}`
- **InventoryEntry** : `id, date, items[]{name, expected, counted, gap}, by, note?` (cap 400)
- **Supplier** : `id, name, phone?, category('pharmacie'|'laboratoire'|'imagerie'|'general')`
- **ServiceBudgets / PricingCatalog** : `Record<string, number>`

---

## §7. Actions du contexte (~80, groupées par domaine)

| Domaine | Actions |
|---|---|
| Setup/config | setSetup, setArchitectureMode, toggleModule, setActiveModules, setHospitalProfile, resetAllData |
| Auth/users | login, logout, registerUser, findUserByName, getUserById, deleteAccount, changePassword |
| Patients | addPatient, updatePatient, mergePatients, dischargePatient, hospitalizePatient, startConsultation, declareDeath, archiveOldData |
| Dossiers/épisodes | pushPatientRecord, storePatientPdf, openCareEpisode, closeCareEpisode, attachConsultationToEpisode |
| Consultations/ordres | addConsultation, addOrder, updateOrder, completeOrder, cancelOrder, renewOrder |
| Paiements/compta | addPayment (→ledger), refundPayment, addLedgerEntry, setServiceBudgets, getPricing, setPricing |
| Achats/maintenance | addPurchaseOrder, updatePurchaseOrder (approved→ledger), addMaintenanceQuote, updateMaintenanceQuote (approved→ledger) |
| RDV/lits | addAppointment, updateAppointment, addBed, removeBed, assignBed, releaseBed |
| Pharmacie | updateStockItem, setPharmacyStock, recordStockMovement |
| Labo | setLabStock, saveLabKit, removeLabKit, consumeLabKit, addLabInventory (→ajustement), declareLabLoss |
| RH/fournisseurs | setEmployees, addSupplier, removeSupplier |
| Soins | addCareObjectives, completeCareObjective |
| Maternité | openLabor, addLaborMeasurement, closeLabor, startEmergencyProtocol, toggleProtocolStep, closeEmergencyProtocol, openPregnancyEpisode, updateBirthPlan, closePregnancyEpisode, linkBabyToPregnancy, startPfEpisode, discontinuePf |
| Admin/backup | createTenant, exportBackup, importBackup |

### Flux inter-modules automatiques
1. `addPayment` → LedgerEntry `recette/caisse` + audit.
2. `updatePurchaseOrder(approved)` → LedgerEntry `achat/<service>` (réception = stock uniquement, **pas de double**).
3. `updateMaintenanceQuote(approved)` → LedgerEntry `maintenance/<service>`.
4. `consumeLabKit(examName)` → décrément labStock + StockMovement `sortie`.
5. `addLabInventory` → ajustement stock + StockMovement `ajustement` (écart tracé).
6. `declareLabLoss` → décrément + StockMovement `perte|casse|peremption`.
7. `declareDeath` → statut deceased + record + **libère le lit** + ferme l'épisode (`deces`) + **annule les ordres pending**.
8. `dischargePatient` → treated + record `hospitalisation` + libère lit + ferme épisode (`gueri`/`transfert`).
9. `refundPayment` → refunded + ordres payés→pending + créance consultation restaurée (ne rétrograde jamais hospitalized/treated/deceased). ⚠ **pas d'écriture ledger inverse** (faille à corriger).
10. `cancelOrder` → statut cancelled + record `annulation` (pending uniquement).
11. `renewOrder` → nouvel ordre pending + record `renouvellement` (pharmacy completed).
12. `completeOrder` → auto-clôture exam_direct quand plus d'ordres actifs.
13. `pushPatientRecord` → broadcast `result-ready` (critical → alerte).
14. `exportBackup`/`importBackup` → JSON complet du tenant (31 clés).

---

## §8. Seed data & catalogues

| Constante | Contenu |
|---|---|
| `PRICING_CATALOG` (9) | general 15k, cardiologie 50k, gynéco 40k, pédiatrie 30k, chirurgie 60k, pharmacy 0, lab 100k, imagerie 250k, nursing 20k GNF — **éditables par tenant** |
| `OBSTETRIC_PACKAGES` (4) | CPN 25k, accouchement VB 350k, césarienne 1.2M, CPoN 20k |
| `INSURANCE_CATALOG` (5) | NSIA 80 %, SAHAM 70 %, UGAR 100 %, SOGAM 80 %, SUNU 60 % (+ plafond) |
| `LAB_REFERENCE_RANGES` (20) | plages ISO 15189 + seuils critiques (his.ts) |
| `DRUG_CATALOG` (45) | 25 base + 7 urgences obst. + 4 PTME/IST + 7 contraception + 2 néonat/vaccin |
| `ALLERGY_CROSS_REACTIONS` (5) | classes croisées (alerte PrescriptionBuilder) |
| `DEFAULT_BEDS` (12) | 4 standard, 3 gynéco, 3 pédiatrie, 2 réanimation |
| `defaultPharmacyStock` (12) | incl. lot expiré Ocytocine 2025-06-30 (test FEFO) |
| `defaultLabStock` (5) | Tubes EDTA, Kit NFS, bandelettes, lames GE, tubes secs (costPrice) |
| `defaultLabKits` (3) | NFS → EDTA+kit · Goutte épaisse → lame · Glycémie → bandes+tube |
| `defaultPatients` (4) | Jean Dupont, Marie Curie, Aminata Sow (triage gynéco+2 CPN), Leo Martin (pédiatrie+2 records) |
| `defaultServiceBudgets` (4) | pharmacie/laboratoire/imagerie/bloc × 50 M GNF |
| `defaultOrders` (1) | ORD-001 pharmacy pending 12 000 GNF |

---

## §9. Les 12 circuits métier (chaînes acteurs → états)

1. **Admission standard** : Réception (accueil, bracelet, orientation) → Caisse (consultation, assurance optionnelle, reçu) → Consultation (3 onglets) → ordres → clôture (guérison/transfert/décès) → RDV optionnel → Caisse (refacturation si transfert).
2. **Admission exam direct** : Réception (examen direct, bons groupés, prescripteur externe) → Caisse → Labo/Imagerie exécute → **auto-clôture** quand plus d'ordres actifs.
3. **Consultation → Labo** : ordre lab (fee=getPricing) → Caisse → LabPage (saisie, drapeaux ISO, critiques → notification prescripteur) → résultat PDF au dossier → boîte de réception médecin (accusé lecture). Kit décrémenté à la signature.
4. **Consultation → Pharmacie** : ordonnance (fee catalogue médicaments) → Caisse → FEFO délivrance → dispensation PDF + stock −1/mouvement `sortie` → traçabilité dossier.
5. **Consultation → Imagerie** : bon imagerie (modalité/région) → Caisse → CR → imagerie_result au dossier → médecin notifié.
6. **Hospitalisation** : consultation « Hospitaliser & poursuivre » (+ objectifs de soins) → épisode de soins ouvert → lit (Réception) → Soins (constantes/objectifs) → Salles (surveillance) → sortie (dischargePatient/confirm) ou transfert/décès.
7. **Transfert inter-services** : clôture → dialog issues → « Transférer vers » + service cible → retour Caisse (refacturation) → service cible consulte → …
8. **Maternité** : triage gynéco urgence → Caisse → Gynéco (CPN → épisode grossesse OMS 8 contacts) → DPU sage-femme → travail/partogramme → naissance (bébé lié) ou césarienne (Bloc, checklist OMS) → protocoles d'urgence.
9. **Urgence vitale** : triage urgence=true → tête de file → soins prioritaires avant paiement (exam_direct).
10. **RDV** : création Réception (conflit/retard) OU prescrit médecin à la clôture (+PDF) → agenda Réception (filtre médecin/date) → patient attendu.
11. **Comptabilité** : encaissements caisse + PO/devis approuvés + salaires + charges libres → **grand livre** (période, catégories, bilan) ; budgets par service vs consommé.
12. **RH** : employés (contrats/salaires) → paye mensuelle anti-double → écritures salaires → masse salariale.

---

## §10. Qualité — tests existants

- **Unitaires** : 11 fichiers, **217 cas** (AppContext helpers, ai, automatisation, documents, his, maternité, partogramme, pregnancy, programmes, vaccination, medicalDictation). ⚠ AppProvider (flux React) non testé unitairement.
- **E2E** : 20 runners ≈ **475 checks** (audit300 §1-16 + spécialisés GO/GO2/HIS/P1/flux/flux2/roles/tenant/espaces/voice/admin/simulation). Infra : Chrome headless CDP (`e2e-audit300-lib.mjs`), format `step(id, ok, detail)` + `bilan()`.
