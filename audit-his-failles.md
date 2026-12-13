# 🔍 AUDIT HIS PROFOND — Failles de logique identifiées et corrigées

> Audit comparatif avec le fonctionnement **réel des logiciels de gestion hospitalière**
> (HIS — Hospital Information Systems) : cycle encounter/facturation, workflow biologie,
> gestion de stock pharmaceutique, intégrité référentielle, piste d'audit réglementaire.
> Chaque faille a été **confirmée dans le code**, **corrigée** et **vérifiée en E2E** (10/10).

---

## Failles de logique trouvées (9) — toutes corrigées

| N° | Faille | Gravité | Cause exacte dans le code | Correctif implémenté | Vérif E2E |
|---|---|---|---|---|---|
| HIS-1 | **Remboursement rétrogradant un dossier avancé** : rembourser un vieux paiement d'un patient *traité / hospitalisé / décédé* le renvoyait en « attente caisse » — perte de son statut clinique | 🔴 Critique | `refundPayment` → `updatePatient(..., { status: 'waiting_payment' })` inconditionnel | Le downgrade n'a lieu que si le statut actuel est `waiting_consultation` / `consultation` ; sinon seule la créance de consultation est restaurée, le statut clinique est conservé, l'action est auditée | ✅ HIS-1 |
| HIS-2 | **Auto-clôture bloquée à jamais** : un patient `exam_direct` dont un ordre était *annulé* ne se clôturait jamais (statut `cancelled` compté comme « restant ») | 🔴 Critique | `completeOrder` → `remaining = next.some(o => o.status !== 'completed')` | Seuls les ordres **vivants** (`pending`/`paid`) bloquent la clôture ; les annulés sont exclus | ✅ HIS-2 |
| HIS-3 | **Orphelins de fusion (4 catégories)** : fusionner un doublon laissait derrière lui ses **rendez-vous** (pointant vers un dossier supprimé), son **lit occupé** (jamais libéré), ses **bébés liés** (`linkedPatientId` cassé) et son **calendrier VAT** | 🔴 Critique | `mergePatients` ne rattachait que consultations/ordres/paiements/historique | `mergePatients` rattache désormais aussi : RDV, lits (re-pointés + nom du conservé), bébés re-liés, `childrenIds` fusionnés, VAT | ✅ HIS-3 |
| HIS-4 | **Décès sans conséquence sur les ordres** : les ordres *non réglés* d'un patient décédé restaient `pending` dans les files des services | 🟠 Majeur | `declareDeath` ne touchait pas aux ordres | À la déclaration de décès : les ordres `pending` sont annulés (les payés restent traçables) ; lit libéré ; piste d'audit écrite | ✅ HIS-4 |
| HIS-5 | **Aucune piste d'audit** : aucune traçabilité immuable « qui a fait quoi » (exigence réglementaire des HIS) | 🔴 Critique | Absente du modèle | `hospi_audit` **append-only** (500 max) : paiements, remboursements, décès, fusions, annulations — horodatés, signés de l'utilisateur ; **visionneuse** dans Paramètres | ✅ HIS-5 |
| HIS-6 | **Ordonnances dictées facturées 0 FG** : `PRICING_CATALOG.pharmacy = 0` → une ordonnance dictée (IA) était gratuite alors qu'une ordonnance manuelle était valorisée au catalogue — incohérence tarifaire | 🟠 Majeur | `applyDictatedOrders` → `fee: PRICING_CATALOG.pharmacy` | Tarif = **somme des prix catalogue** des médicaments dictés, avec discrimination du dosage (« 1000 milligrammes » ≠ 500mg) et normalisation accents/unités (`milligrammes`→`mg`) | ✅ HIS-6 |
| HIS-7 | **Conflits de rendez-vous acceptés** : deux RDV au même créneau pour le même service | 🟠 Majeur | `addAppointment` sans vérification | Blocage avec message si un RDV `scheduled` existe déjà sur date + heure + service | ✅ HIS-7 |
| HIS-8 | **RDV passés jamais relancés** : un RDV non honoré restait « à venir » sans marqueur | 🟡 Mineur | Absence de comparaison temporelle | Badge **« En retard »** sur tout RDV `scheduled` dont la date est passée | ✅ HIS-8 |
| HIS-9 | **Aucune notification de valeurs critiques de biologie** : Hb 6 g/dL, glycémie 4,5 g/L, K+ 2,2… signées sans alerte (obligation de notification immédiate du prescripteur) | 🔴 Critique | Absente du workflow labo | Bandeau **🚨 Valeurs critiques** avant signature (Hb < 7 / Glycémie < 0,5 ou > 4 / K+ < 2,5 ou > 6 / Na+ / Créatinine > 300 / Plaquettes < 50) | ✅ HIS-9 |

## Standards HIS manquants ajoutés (10)

| Standard | Implémentation | Vérif |
|---|---|---|
| Piste d'audit immuable | `hospi_audit` append-only + viewer Paramètres (50 dernières entrées) | ✅ HIS-5 |
| Péremption des lots pharmaceutiques | Champ `expiry` sur chaque article + **bandeaux** « 🚨 lots EXPIRÉS à retirer » et « ⚠️ FEFO < 30 jours » au comptoir ; 3 lots de test (1 expiré, 2 proches) dans le stock par défaut | ✅ HIS-10 |
| FEFO (First-Expired-First-Out) | Alerte opérationnelle pour délivrer en premier les lots proches péremption | ✅ HIS-10 |
| Valeurs critiques labo | Notification immédiate avant signature | ✅ HIS-9 |
| Gestion des conflits d'agenda | Blocage créneau+service | ✅ HIS-7 |
| Suivi des rendez-vous non honorés | Badge « En retard » | ✅ HIS-8 |
| Facturation par forfait | Type d'ordre `forfait` + forfaits obstétricaux | ✅ (grille GO) |
| Cohérence tarifaire prescription | Dictée = même tarif catalogue que la saisie manuelle | ✅ HIS-6 |
| Décès → annulation des ordres vivants | Ordres pending annulés au décès | ✅ HIS-4 |
| Intégrité référentielle de fusion | Zéro orphelin après fusion (RDV/lits/bébés/VAT) | ✅ HIS-3 |

## Limites structurantes documentées (non corrigeables sans refonte)

| Limite | Pourquoi | Recommendation |
|---|---|---|
| Patient = dossier de passage (pas de `Person`/`Encounter` séparés) | Le modèle actuel crée un dossier par admission — les HIS réels séparent l'identité (MPI) des passages | Renommer en « visites » et unifier l'identité patient si passage en production |
| Dernière écriture gagnante entre onglets | localStorage par onglet, pas de synchronisation temps réel des listes | Backend + WebSockets pour du multi-postes réel |
| Stock sans numéros de lot | `expiry` couvert, mais pas de traçabilité par lot fournisseur | Ajouter `lotNumber` + mouvements datés |
| IA nondéterministe | Les montants dictés varient selon la formulation de l'IA | Tests sur l'invariant (facturé au catalogue > 0), pas sur une valeur exacte |

---

## Validation

| Suite | Résultat |
|---|---|
| Tests unitaires (dont 11 nouveaux `his.ts`) | **76/76** ✅ |
| `tsc --noEmit` + build production | ✅ |
| **E2E HIS (failles de logique)** | **10/10** ✅ |
| Non-régression : audit1 / flux / §5 / GO | 16/16 · 18/18 · 30/30 · 30/30 ✅ |

*Audit HIS généré le 2026-12-13 — aligné sur le code au commit suivant `9442ae0`.*
