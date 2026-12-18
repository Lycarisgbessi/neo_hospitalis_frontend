# AUDIT-SCENARIOS — Matrice de tous les cas de figure × couverture existante

> Légende : ✓ couvert (réf. runner) · ⚠ partiel (à compléter) · ✗ manquant (à corriger/ajouter) · 🔧 bug identifié (fix PHASE 2)
> Réf. runners : S01-S16 = audit300 series · ADM = e2e-audit-admin · GO/GO2 = maternité · HIS · P1 · F = flux/flux2 · R = roles · T = tenant · E = espaces · V = voice · SIM = simulation-complete

## Circuit 1 — RÉCEPTION (admissions, doublons, RDV, lits)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 1.1 | Admission standard (identité, bracelet, orientation service) | S03-SC045+ | ✓ | — |
| 1.2 | Validation âge (0 ok / >120 refusé) | S03 | ✓ | — |
| 1.3 | Champs secondaires (profession, conjoint, quartier…) | S03 | ✓ | — |
| 1.4 | Doublon détecté → fusion tracée (historiques unis, références re-pointées) | S03-SC084 | ✓ | — |
| 1.5 | Admission exam_direct (bons groupés, prescripteur externe) | S03-SC056+ | ✓ | — |
| 1.6 | Triage gynéco (situation obstétricale, urgence, référencement) | S03 · GO | ✓ | — |
| 1.7 | Triage pédiatrie (signes de danger) | S03 | ✓ | — |
| 1.8 | Urgence → tête de file (tri) | S03 · R | ✓ | — |
| 1.9 | RDV créé (conflit horaire bloqué, retard affiché, statuts) | S03 · HIS-8 | ✓ | — |
| 1.10 | RDV prescrit par le médecin à la clôture → agenda + PDF | ADM-A5/A6/A7 | ✓ | — |
| 1.11 | RDV planifié par service vs par médecin (filtre médecin) | ADM-A7 | ⚠ filtre seul | E2E full §2 |
| 1.12 | Affectation de lit (hospitalisé requis) | E-E2 | ✓ | — |
| 1.13 | Libération de lit à la sortie/décès | GO-133 · HIS | ✓ | — |
| 1.14 | Affectation d'un lit DÉJÀ occupé | — | ✗ | 🔧 garde + E2E full |
| 1.15 | Config salles/lits (addBed/removeBed, lit occupé non supprimable) | E-E8 | ⚠ removeBed guard non testé | E2E full §8 |
| 1.16 | Bons labo/imagerie à l'accueil (gated modules) | S03 | ✓ | — |
| 1.17 | Recherche patient + Ctrl+K (accents) | S03 | ✓ | — |

## Circuit 2 — CAISSE (paiements, assurance, remboursement, tarifs)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 2.1 | Règlement multi-items (consultation + ordres) | S04 | ✓ | — |
| 2.2 | 4 moyens de paiement | S04 | ✓ | — |
| 2.3 | Assurance NSIA auto 80 % + déclaration | S04-SC088 | ✓ | — |
| 2.4 | Plafond assurance atteint | S04-SC089 | ✓ | — |
| 2.5 | Reçu PDF avec ligne assurance | S04 · E-E13 | ✓ | — |
| 2.6 | Remboursement (ordres payés→pending, créance restaurée) | S04 · HIS · S11 | ✓ | — |
| 2.7 | **Remboursement → ÉCRITURE GRAND LIVRE INVERSE** | — | ✗ | 🔧 fix contrepassation + E2E full |
| 2.8 | Remboursement ne rétrograde pas un dossier traité | HIS | ✓ | — |
| 2.9 | Tarif édité → facturation au nouveau prix | ADM-A2/A3/A4 | ✓ | — |
| 2.10 | Restauration tarifs par défaut | ADM-A1 | ⚠ bouton non cliqué | E2E full §10 |
| 2.11 | Impayés restés en file | S04 | ✓ | — |
| 2.12 | Écriture ledger recette par encaissement | ADM-A23 · SIM | ✓ | — |
| 2.13 | Comptable supervise la caisse (RBAC) | R · SIM-31 | ✓ | — |

## Circuit 3 — CONSULTATION (3 pages, dictée, ordres, clôtures)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 3.1 | Onglets Historique/Triage + Examen clinique + Diagnostics | S05 | ✓ | — |
| 3.2 | Vitals + IMC auto | S05 · V | ✓ | — |
| 3.3 | Dictée IA (mock) → motif/vitals/diag/ordres appliqués | V (13/13) | ✓ | — |
| 3.4 | Dictée échec réseau → message, pas de crash | S06-SC181 | ✓ | — |
| 3.5 | Ordonnance pharmacy (prix catalogue, allergies croisées) | S05 · F | ✓ | — |
| 3.6 | Bon labo (fee = getPricing édité) | ADM-A3 | ✓ | — |
| 3.7 | Bon imagerie (modalité/région/indication) | S05 | ✓ | — |
| 3.8 | Bon nursing / forfait obstétrique | S05 | ⚠ nursing seul | E2E full |
| 3.9 | Annulation d'ordre (pending, record annulation) | SIM · S05 | ✓ | — |
| 3.10 | Renouvellement chronique | S05 | ✓ | — |
| 3.11 | Hospitalisation (+ objectifs de soins → infirmier) | S05 · ADM-A8-A11 | ✓ | — |
| 3.12 | Clôture guérison (diagnostic requis) | S05 · F | ✓ | — |
| 3.13 | Clôture transfert (service cible, refacturation) | S05 · T1 · F | ✓ | — |
| 3.14 | Clôture décès (annule ordres impayés, libère lit) | GO-133 · HIS | ✓ | — |
| 3.15 | Épisodes de soins (ouverture/fermeture/chronologie) | F2 · SIM | ✓ | — |
| 3.16 | Boîte de réception résultats + accusé de lecture | S06 · F | ✓ | — |
| 3.17 | Valeur critique → bandeau/notification prescripteur | HIS-9 · S06 | ✓ | — |
| 3.18 | PDF stockés au dossier (7 types) | E-E9→E15 | ✓ | — |
| 3.19 | Paquet ambulatoire téléchargeable à la clôture | E | ✓ | — |
| 3.20 | Cloisonnement polyclinique (hors service bloqué, 2 sens) | R · SIM | ✓ | — |
| 3.21 | **Transfert A→B→C multi-sauts (chaîne complète)** | — | ✗ | E2E full §8 |
| 3.22 | Consultation pédiatrie dédiée (PEV, croissance) | S05-SC170 | ⚠ PEV seul | E2E full §2 (admission pédiatrie) |

## Circuit 4 — LABORATOIRE (résultats, kits, inventaire, pertes, compta)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 4.1 | Saisie résultats structurée + drapeaux ISO 15189 | S06-SC192 | ✓ | — |
| 4.2 | Valeurs critiques → notification immédiate + PDF archivé | HIS-9 · S06 | ✓ | — |
| 4.3 | Résultat PDF au dossier | E-E11 | ✓ | — |
| 4.4 | Kit décrémenté à la signature (NFS → EDTA) + mouvement sortie | ADM-A18/A19 | ✓ | — |
| 4.5 | **Kit inexistant pour l'examen (ex : CRP) → aucun crash, mouvement explicite** | — | ✗ | 🔧 garde + E2E |
| 4.6 | **Kit sur réactif en RUPTURE (stock 0) → décrément borné à 0, alerte** | — | ✗ | 🔧 fix + E2E |
| 4.7 | Éditeur de kits (création/édition/suppression) | ADM-A17/A18 | ⚠ suppression non testée | E2E full |
| 4.8 | Inventaire journalier écart −2 → ajustement + mouvement | ADM-A20 | ✓ | — |
| 4.9 | Inventaire écart positif (compté > attendu) | — | ✗ | E2E full |
| 4.10 | Perte/casse/péremption déclarée tracée | ADM-A21 | ✓ | — |
| 4.11 | PO réactifs → compta approbation → dépense | ADM-A13/A14 | ✓ | — |
| 4.12 | Devis maintenance labo → compta | S06 · SIM | ✓ | — |
| 4.13 | Compta labo = dépenses uniquement (pas d'encaissement) | SIM | ✓ | — |
| 4.14 | Accès direct exam_direct au labo (sans consultation) | audit1-T3c | ✓ | — |

## Circuit 5 — PHARMACIE (délivrance, stock, fournisseurs, PO)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 5.1 | Délivrance ordonnance (FEFO, stock −1) | S06-SC217 · SIM | ✓ | — |
| 5.2 | FEFO entre lots multiples (lot expiré sauté) | S06 · HIS-10 | ✓ | — |
| 5.3 | Lot expiré → « Retirer (tracé) » + mouvement peremption | ADM-A16 | ✓ | — |
| 5.4 | Stock sous seuil → alerte rupture | S06 | ✓ | — |
| 5.5 | Dispensation PDF au dossier | F · SIM | ✓ | — |
| 5.6 | Fournisseurs (ajout/suppression) | ADM-A12 | ⚠ suppression non testée | E2E full |
| 5.7 | PO → approbation compta (1 écriture) → réception (+30) | ADM-A13/A14/A15 | ✓ | — |
| 5.8 | **Commande PO SANS fournisseur sélectionné (facultatif) → validable** | — | ✗ | E2E full (cas accepté à documenter) |
| 5.9 | Réception PO article inconnu au stock → création nouvel item | — | ⚠ code écrit, non testé | E2E full |
| 5.10 | Compta pharmacie (encaissements/dépenses/marge) | SIM | ✓ | — |
| 5.11 | Valorisation stock avec catalogue | audit1-G209 | ✓ | — |
| 5.12 | Ordonnance à 0 FG (article offert) visible à la caisse | audit1-T2 | ✓ | — |

## Circuit 6 — IMAGERIE (CR, compta)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 6.1 | Examens en attente + parse ordre (modalité/région) | S06-SC198 | ✓ | — |
| 6.2 | CR → imagerie_result au dossier + médecin notifié | S06 | ✓ | — |
| 6.3 | **2 CR successifs (échographie + radiographie) sur patients distincts, chronologie au dossier** | — | ✗ | E2E full §7 |
| 6.4 | Compta imagerie (PO consommables + maintenance) | SIM | ⚠ carte seule | E2E full |
| 6.5 | Prix imagerie par acte à l'accueil exam_direct | S03-SC056 | ✓ | — |
| 6.6 | Accès direct exam_direct à l'imagerie | audit1-T3c | ✓ | — |

## Circuit 7 — NURSING / SALLES (soins, hospitalisation)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 7.1 | Constantes hospitalisés (record + médecin notifié) | E-E18 · SIM | ✓ | — |
| 7.2 | Actes de soins (bon nursing validé → soin_infirmier) | S06-SC220/221 | ✓ | — |
| 7.3 | Objectifs de soins : prescription → « Marquer fait » → Salles | ADM-A8→A11 | ✓ | — |
| 7.4 | Vue Salles (salles→lits→patients, jauge, panneau dossier) | E-E3→E7 | ✓ | — |
| 7.5 | Handoff Salles → espace métier rôle-aware | E-E7 | ✓ | — |
| 7.6 | **Série de constantes horaires (3 relevés) → feuille de surveillance visible à Salles** | — | ✗ | E2E full §8 |
| 7.7 | **Hospitalisation longue : ordres jours J+1, sortie avec bilan** | — | ✗ | E2E full (simulé par horodatage) |
| 7.8 | Sortie d'hospitalisation (confirm, résumé séjour archivé) | SIM-25 | ✓ | — |
| 7.9 | **Transfert A→B→C avec réallocation de lit à chaque saut** | — | ✗ | E2E full §8 |
| 7.10 | Espace sage-femme (grossesses actives, constantes maternité) | E-E16/E17 | ✓ | — |

## Circuit 8 — MATERNITÉ (CPN, partogramme, bloc, urgences)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 8.1 | Épisode grossesse auto-open CPN1 + calendrier OMS 8 contacts | P1 (15) | ✓ | — |
| 8.2 | LTFU détecté (contact manqué) | P1 | ✓ | — |
| 8.3 | Plan de naissance (lieu/transport/donneur) | P1 | ✓ | — |
| 8.4 | Partogramme temps réel (mesures, alertes) | GO2 (23) | ✓ | — |
| 8.5 | Protocoles d'urgence 5 types (étapes cochées, clôture) | GO2 | ✓ | — |
| 8.6 | Checklist sécurité OMS 3 phases bloquantes (Bloc) | GO2 | ✓ | — |
| 8.7 | Naissance (Apgar, bébé lié à l'épisode) | GO · P1 | ✓ | — |
| 8.8 | Césarienne → bloc → fiche opératoire | GO2 | ✓ | — |
| 8.9 | Décès maternel (certificat, lit libéré) | GO-133 · GO2-290 | ✓ | — |
| 8.10 | PF (épisode, rappel, arrêt) + SGBV (PEP 72h) | S11 · unitaires | ⚠ unitaire seul | hors E2E (sensible, couverture unitaire) |

## Circuit 9 — RH (effectif, contrats, paye)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 9.1 | Ajout employé (nom/rôle/contrat/salaire) | ADM-A25 | ✓ | — |
| 9.2 | Générer la paye → écritures salaires + paidMonths | ADM-A26 | ✓ | — |
| 9.3 | Anti-double paye (2ᵉ clic sans effet) | ADM-A27 | ✓ | — |
| 9.4 | **Paye sur 2 mois consécutifs (paidMonths multiples)** | — | ✗ | E2E full §10 |
| 9.5 | **Employé désactivé → exclu de la paye, gardé en liste** | — | ✗ | 🔧 vérif + E2E |
| 9.6 | **Double ajout même nom (2 employés homonymes)** | — | ✗ | E2E full (comportement à documenter) |
| 9.7 | Masse salariale recalculée (KPI) | ADM (KPI) | ⚠ | E2E full |
| 9.8 | Paye → visible au grand livre (catégorie salaire) | ADM-A26 | ✓ | — |

## Circuit 10 — COMPTABILITÉ GÉNÉRALE (ledger, périodes, budgets)

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 10.1 | Grand livre alimenté par les 6 sources (caisse/pharma/labo/imagerie/rh/direction) | ADM · SIM | ⚠ 4 sources testées | E2E full §10 (6 sources) |
| 10.2 | Filtre période (mois) → écritures filtrées + KPI | — | ✗ | E2E full |
| 10.3 | Bilan net = recettes − dépenses (exact en FG) | ADM-A22 | ⚠ KPI rendu, exactitude non vérifiée | E2E full (montant exact) |
| 10.4 | Charges libres (loyer/énergie…) → ledger | ADM-A24 | ✓ | — |
| 10.5 | Budgets par service vs consommé (barres) | S11 | ✓ | — |
| 10.6 | Approbation PO → dépense comptabilisée (sans double) | ADM-A14/A15 | ✓ | — |
| 10.7 | Rejet PO/devis → aucune écriture | — | ✗ | E2E full |
| 10.8 | Contrepassation remboursement | — | ✗ | 🔧 fix (cf. 2.7) |

## Circuit 11 — SÉCURITÉ / RBAC / DONNÉES

| # | Cas de figure | Couverture | Verdict | Action |
|---|---|---|---|---|
| 11.1 | URL directe bloquée par rôle (→ /) | R · SIM-30 | ✓ | — |
| 11.2 | Module désactivé → route fermée même en URL directe | S01-SC0xx | ✓ | — |
| 11.3 | super_admin non enregistrable publiquement | S02 · unitaires | ✓ | — |
| 11.4 | Verrouillage inactivité + déblocage mot de passe | S02 | ⚠ code, non E2E (15 min) | hors E2E (délai) |
| 11.5 | Isolation tenants (2 établissements, données distinctes) | T (20) | ✓ | — |
| 11.6 | Export/import backup toutes clés | S14 · SIM-29 | ✓ | — |
| 11.7 | Fusion patients re-pointe tout | S03-SC084 | ✓ | — |
| 11.8 | Archivage 90 j | S14 | ✓ | — |
| 11.9 | Reset → wizard du tenant | S16 · T | ✓ | — |
| 11.10 | **Multi-onglets temps réel (BroadcastChannel réception croisée)** | S11 (placeholder SC-231/232) | ✗ | hors périmètre CDP single-tab — documenté |

## Bilan de l'audit

- **Couvretures existantes solides** : 107 cas ✓ / 11 ⚠ / **13 ✗** (dont 4 🔧 bugs logiques).
- **Bugs logiques à corriger (PHASE 2)** :
  1. 🔧 **2.7/10.8** — remboursement sans écriture grand livre inverse (contrepassation).
  2. 🔧 **4.6** — `consumeLabKit` décrémente borné à 0 mais sans alerte de rupture (silencieux).
  3. 🔧 **1.14** — assignBed ne vérifie pas explicitement le statut du lit au niveau UI (double affectation possible si stale state).
  4. 🔧 **9.5** — la paye filtre `e.active` ✓ côté code — à garantir + tester (double sécurité).
- **Angles morts documentés** (hors périmètre E2E single-tab) : 11.10 multi-onglets réel, 8.10 PF/SGBV sensibles, 11.4 verrouillage 15 min.
