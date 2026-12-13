# 🏥 AUDIT EN SITUATION RÉELLE — Grille de test complète (300 scénarios)

> **Hospitalis** — prototype de gestion hospitalière. Chaque scénario est numéroté, suit
> l'ordre chronologique d'une vraie journée d'hôpital et indique le **résultat attendu exact**
> du comportement de l'application. À cocher case par case pendant le test.

---

## 🧪 Protocole de test

| Élément | Recommandation |
|---|---|
| Navigateur | Chrome/Edge à jour + 1 fenêtre **privée** dédiée au test (localStorage vierge) |
| Postes simulés | **2 onglets** du même navigateur (un par rôle actif) — *un poste = un onglet actif* |
| Chrono | Chronomètre pour le verrouillage session (SC-027 : 15 min) |
| Micro | Autoriser le micro pour la dictée (et tester le refus en SC-146) |
| Réseau | Tester normalement, puis en mode avion pour les cas hors ligne (SC-289, SC-293) |
| Jeu de données | Préfixer tous les patients test : `TEST-Alpha`, `TEST-Bravo`, `TEST-Charlie`… |
| Notation | ☐ = à faire · **O** conforme · **N** non conforme (noter l'écart dans « Observé ») |

**Feuille de score globale** (à remplir en fin d'audit) :

| Section | Plage | Conformes | Non conformes |
|---|---|---|---|
| 1. Wizard de configuration | SC-001 → 012 | /12 | |
| 2. Authentification, session, RBAC | SC-013 → 044 | /32 | |
| 3. Réception, admissions, agenda, fusion | SC-045 → 084 | /40 | |
| 4. Caisse & facturation | SC-085 → 110 | /26 | |
| 5. Consultations & dossier médical | SC-111 → 162 | /52 | |
| 6. Dictée vocale & IA | SC-163 → 184 | /22 | |
| 7. Laboratoire | SC-185 → 196 | /12 | |
| 8. Imagerie | SC-197 → 204 | /8 | |
| 9. Pharmacie & stock | SC-205 → 218 | /14 | |
| 10. Soins infirmiers | SC-219 → 224 | /6 | |
| 11. Multi-postes & notifications | SC-225 → 234 | /10 | |
| 12. Finance & comptabilité | SC-235 → 246 | /12 | |
| 13. Tableau de bord & épidémiologie | SC-247 → 258 | /12 | |
| 14. Données, sauvegarde, archivage | SC-259 → 270 | /12 | |
| 15. UI/UX, thème, impression, PWA | SC-271 → 294 | /24 | |
| 16. Résilience & limites | SC-295 → 300 | /6 | |
| **TOTAL** | **300** | **/300** | |

---

## SECTION 1 — Wizard de configuration (SC-001 → 012)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-001 | Premier accès | Ouvrir l'URL dans un navigateur vierge | Écran de configuration (wizard), pas l'auth | ____ | ☐ |
| SC-002 | Reload avant config | F5 pendant le wizard | Le wizard reste, aucune donnée perdue | ____ | ☐ |
| SC-003 | Nom d'établissement vide | Étape 1 sans nom → « Continuer » | Bouton désactivé tant que le nom est vide | ____ | ☐ |
| SC-004 | Mode Clinique | Carte « Clinique » | Carte sélectionnée (bordure+coche) ; récap « Parcours unifié » | ____ | ☐ |
| SC-005 | Mode Polyclinique | Carte « Polyclinique — Services cloisonnés » | Récap « Polyclinique (services cloisonnés) » | ____ | ☐ |
| SC-006 | Navigation Retour | « Retour » entre chaque étape | Retour à l'étape précédente, données conservées | ____ | ☐ |
| SC-007 | Toggle module | Étape Services : activer/désactiver un module | État persiste jusqu'au lancement | ____ | ☐ |
| SC-008 | Défauts des modules | Ne rien toucher à l'étape Services | Cardiologie/Gynéco/Pédiatrie/Pharmacie/Labo/Imagerie actifs, Chirurgie/Bloc inactifs | ____ | ☐ |
| SC-009 | Mot de passe trop court | 3 caractères à l'étape Administrateur | « Continuer » bloqué (4 caractères minimum) | ____ | ☐ |
| SC-010 | Mot de passe valide | 4+ caractères | « Continuer » activé | ____ | ☐ |
| SC-011 | Exactitude du récapitulatif | Étape finale : nom, mode, services, admin | Toutes les valeurs saisies affichées à l'identique | ____ | ☐ |
| SC-012 | Lancement | « Lancer Hospitalis » | Confettis, redirection vers `/` après ~2,6 s, super admin auto-connecté | ____ | ☐ |

---

## SECTION 2 — Authentification, session, RBAC (SC-013 → 044)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-013 | Inscription compte public | Créer un compte Réceptionniste | Compte créé + auto-connecté | ____ | ☐ |
| SC-014 | Inscription médecin (mode Clinique) | Créer un compte Médecin | **Pas de sélecteur de service** en mode Clinique | ____ | ☐ |
| SC-015 | Inscription médecin (mode Polyclinique) | Créer un compte Médecin | Sélecteur « Service d'affectation » visible (Cardiologie, Gynéco, Pédiatrie, Chirurgie, Médecine Générale) | ____ | ☐ |
| SC-016 | super_admin à l'inscription | Chercher « Super Administrateur » dans les cartes | **Absent** (seul le wizard le crée) | ____ | ☐ |
| SC-017 | Nom de compte déjà pris | Inscrire un nom existant | Détection « un compte existe déjà » proposant la connexion | ____ | ☐ |
| SC-018 | Mauvais mot de passe | Connexion mdp erroné | Message d'erreur, pas de connexion | ____ | ☐ |
| SC-019 | Utilisateur inconnu | Connexion nom non enregistré | Message d'erreur, pas de connexion | ____ | ☐ |
| SC-020 | Session persistée | F5 après connexion | Session conservée, même page | ____ | ☐ |
| SC-021 | Déconnexion desktop | Bouton sidebar « Déconnexion » | Retour à l'auth, currentUser vidé | ____ | ☐ |
| SC-022 | Déconnexion mobile | Via le menu burger | Idem | ____ | ☐ |
| SC-023 | Œil afficher/masquer mdp | Icône œil sur champ mot de passe | Bascule text↔password | ____ | ☐ |
| SC-024 | Changement mdp — ancien faux | Ancien erroné | Refus | ____ | ☐ |
| SC-025 | Changement mdp — confirmation ≠ | Nouveau ≠ confirmation | Refus | ____ | ☐ |
| SC-026 | Changement mdp — succès | Tout valide | Toast succès | ____ | ☐ |
| SC-027 | Verrouillage auto (15 min) | Inactivité totale 15 min | Overlay « Session verrouillée » plein écran | ____ | ☐ |
| SC-028 | Avertissement T-2 min | Surveiller à 13-14 min d'inactivité | Bandeau ambre « verrouillée dans X min » en bas à gauche | ____ | ☐ |
| SC-029 | Activité réinitialise le minuteur | Bouger la souris pendant le compte à rebours | Bandeau disparaît, retour à 15 min | ____ | ☐ |
| SC-030 | Déverrouillage mauvais mdp | Mdp erroné dans l'overlay | « Mot de passe incorrect », toujours verrouillé | ____ | ☐ |
| SC-031 | Déverrouillage bon mdp | Mdp correct | Overlay fermé, session reprise, minuteur reset | ____ | ☐ |
| SC-032 | Touche Entrée au déverrouillage | Mdp puis Enter | Même effet que le bouton | ____ | ☐ |
| SC-033 | Déconnexion depuis le verrouillage | « Se déconnecter » dans l'overlay | Retour à l'auth | ____ | ☐ |
| SC-034 | RBAC réceptionniste | URL directe `/doctor` | Redirection `/` | ____ | ☐ |
| SC-035 | RBAC caissier | URL directe `/reception` | Redirection `/` | ____ | ☐ |
| SC-036 | RBAC pharmacien | URL directe `/labo` | Redirection `/` | ____ | ☐ |
| SC-037 | RBAC technicien labo | URL directe `/pharmacie` | Redirection `/` | ____ | ☐ |
| SC-038 | RBAC infirmier | URL directe `/reception` | Redirection `/` | ____ | ☐ |
| SC-039 | RBAC comptable | URL directe `/settings` | Redirection `/` | ____ | ☐ |
| SC-040 | Cloisonnement spécialiste | Médecin cardiologue → `/gyneco` | Panneau « Consultation réservée au service Gynécologie-Obstétrique » | ____ | ☐ |
| SC-041 | Généraliste voit tout | Médecin service general → `/gyneco` + `/pediatrie` | Files visibles (polyvalence) | ____ | ☐ |
| SC-042 | Sage-femme | Login sage_femme → `/gyneco` | Accès « Maternité (DPU) », file visible | ____ | ☐ |
| SC-043 | Module désactivé | Désactiver Laboratoire → URL `/labo` même super admin | Redirection `/` | ____ | ☐ |
| SC-044 | Menu par rôle | Connecter chaque rôle et compter les entrées | super_admin:**12** · réceptionniste:2 · caissier:2 · médecin:2-4 · infirmier:2 · pharmacien:1 · labo:1 · imagerie:1 · finance:3 | ____ | ☐ |

---

## SECTION 3 — Réception, admissions, agenda, fusion (SC-045 → 084)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-045 | Admission standard complète | Identité + service Général → Enregistrer | Écran succès ; `waiting_payment` ; visible dans la liste du jour | ____ | ☐ |
| SC-046 | Champs requis vides | Soumettre sans nom ni âge | Bloqué (validation HTML5) | ____ | ☐ |
| SC-047 | Âge 0 (nouveau-né) | Âge = 0 | Accepté | ____ | ☐ |
| SC-048 | Âge hors borne | Âge = 150 | **Soumission bloquée par la validation HTML5 (max=120)** ; le clamp applicatif reste un second filet | ____ | ☐ |
| SC-049 | Âge négatif | Âge = -5 | **Soumission bloquée par la validation HTML5 (min=0)** | ____ | ☐ |
| SC-050 | Genre | Créer une patiente (F) | Genre persisté, affiché « Féminin » | ____ | ☐ |
| SC-051 | Champs secondaires | Père, mère, quartier, ville, groupe sanguin, accompagnateur | Persistés, visibles dans la fiche recherche globale | ____ | ☐ |
| SC-052 | Doublon — annuler | 2ᵉ admission même nom+âge → Annuler | Aucun dossier créé | ____ | ☐ |
| SC-053 | Doublon — créer quand même | Confirmer | Dossier créé (2 IDs distincts) | ____ | ☐ |
| SC-054 | Examen direct sans acte | Mode exam direct, 0 case → Enregistrer | Toast « Sélectionnez au moins un examen » ; rien créé | ____ | ☐ |
| SC-055 | Examen direct NFS+Glycémie | 2 analyses + prescripteur | Dossier `exam_direct` ; **1 ordre labo groupé** 100 000 FG (tarif par bon) ; pas de frais consultation | ____ | ☐ |
| SC-056 | Examen direct 2 imageries | 3 libellés Échographie cochés | **1 ordre PAR examen coché** au tarif catalogue (250 000 FG chacun) | ____ | ☐ |
| SC-057 | Prescripteur externe personnalisé | Saisir « Dr Keita cabinet Kipé » | Enregistré ; affiché dans la liste et le dossier | ____ | ☐ |
| SC-058 | Prescripteur par défaut | Laisser vide | « Prescription externe » par défaut | ____ | ☐ |
| SC-059 | Triage gynéco complet | Motif, situation « Grossesse en cours », G/P, âge gestationnel | Tout enregistré dans `gynecoTriage` | ____ | ☐ |
| SC-060 | Triage gynéco urgence | Cocher urgence + motif | `urgence: true` ; patient **en tête** de file gynéco | ____ | ☐ |
| SC-061 | Patiente référée | Cocher « Patientée référée » + centre | Champ obligatoire du centre affiché et enregistré | ____ | ☐ |
| SC-062 | Triage pédiatrie | Fièvre, poids, temp, nutrition | `pediatrieTriage` complet | ____ | ☐ |
| SC-063 | Signes de danger pédiatrie | « Ne boit pas / Ne tète pas » | Enregistré + alerte visible au dossier | ____ | ☐ |
| SC-064 | Reset « Nouveau patient » | Après une admission → « Nouveau patient » | Formulaire **entièrement** vierge : mode consultation, examens directs vidés, triages reset, service Général | ____ | ☐ |
| SC-065 | Succès auto-dismiss | Laisser l'écran succès 6 s | Disparaît seul, formulaire revient | ____ | ☐ |
| SC-066 | Re-admission d'un traité | Ré-admettre un patient déjà `treated` | Nouveau dossier distinct (confirm doublon si même âge) | ____ | ☐ |
| SC-067 | Recherche interne réception | Champ « Rechercher un dossier… » | Filtrage instantané du tableau | ____ | ☐ |
| SC-068 | Toggle historique/jour | « Voir tout l'historique » | Bascule registre complet ↔ jour actif | ____ | ☐ |
| SC-069 | Ticket d'admission | Détails patient → Imprimer le Ticket | Ticket imprimable propre : identité, heure, service, statut, aucun bouton | ____ | ☐ |
| SC-070 | Bracelet patient | Bouton « Bracelet » | Fenêtre d'impression : nom, âge/sexe, n° dossier, service, code barre texte, trou de perforation | ____ | ☐ |
| SC-071 | Bracelet avec allergies | Patient ayant des allergies consignées | Bandeau rouge « ALLERGIES : … » sur le bracelet | ____ | ☐ |
| SC-072 | Bracelet popup bloqué | Bloquer les popups → Bracelet | Rien ne se passe (limitation : pas de message — noter) | ____ | ☐ |
| SC-073 | Recherche globale Ctrl+K | Ctrl+K → taper « Aissatou » | Modale ; accents ignorés ; nom, âge, service, badge statut | ____ | ☐ |
| SC-074 | Recherche par ID/téléphone | Taper l'ID ou le téléphone | Correspondance | ____ | ☐ |
| SC-075 | Recherche par nom de mère | Taper le nom de la mère | Correspondance | ____ | ☐ |
| SC-076 | Recherche vide | Ouvrir Ctrl+K sans taper | 8 premiers patients affichés + total du registre | ____ | ☐ |
| SC-077 | Recherche 0 résultat | Taper une chaîne inconnue | « Aucun patient ne correspond à … » | ____ | ☐ |
| SC-078 | Limite résultats | Registre > 12 correspondances | 12 maximum affichés | ____ | ☐ |
| SC-079 | Fiche depuis recherche | Cliquer un résultat | Statut temps réel, service, consultation payée ?, ordres actifs, paiements, dernier diagnostic, contacts | ____ | ☐ |
| SC-080 | RDV — création | Patient + date/heure + motif → Planifier | RDV dans « à venir », tri chronologique, créateur enregistré | ____ | ☐ |
| SC-081 | RDV — champs manquants | Sans date ni heure | « Patient, date et heure sont obligatoires. » | ____ | ☐ |
| SC-082 | RDV — cycle de statut | Effectué / Absent / Annuler | Badges Effectué/Absent/Annulé ; sortie des « à venir » ; entrée historique | ____ | ☐ |
| SC-083 | RDV — cas limites | RDV hier + 2 RDV même créneau | Listés tant que `scheduled` (pas de contrainte de date ni d'unicité — comportement attendu à valider) | ____ | ☐ |
| SC-084 | Fusion de doublons | Paramètres → conserver + doublon → confirmer | Doublon supprimé ; consultations/ordres/paiements/historique/contacts rattachés ; entrée « Fusion de dossier » ; ordres actifs gardent leur statut ; sélection identique impossible | ____ | ☐ |

---

## SECTION 4 — Caisse & facturation (SC-085 → 110)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-085 | File d'attente caisse | Ouvrir /caisse | Tous les `waiting_payment` avec leurs items | ____ | ☐ |
| SC-086 | Paiement consultation générale | Cocher consultation → Valider | `waiting_consultation` ; 15 000 FG | ____ | ☐ |
| SC-087 | Tarif par service | Payer consultation gynéco puis pédiatrie | 40 000 FG puis 30 000 FG | ____ | ☐ |
| SC-088 | Assurance NSIA 70 % | Choisir NSIA + 70 % | Part assurance 70 % / patient 30 %, affichées séparément | ____ | ☐ |
| SC-089 | Plafond assurance | Saisir > plafond contrat | Borné au plafond catalogue | ____ | ☐ |
| SC-090 | Sans assurance | Laisser « Sans assurance » | Déduction 0, total = sous-total | ____ | ☐ |
| SC-091 | Assurance 0 % | Couverture 0 | Déduction 0 | ____ | ☐ |
| SC-092 | Catalogue assureurs | Ouvrir la liste | NSIA, SAHAM, UGAR, SOGAM, SUNU | ____ | ☐ |
| SC-093 | Modes de paiement | Cash / Orange Money / Mobile Money / Visa | Enregistré et affiché sur le reçu | ____ | ☐ |
| SC-094 | Reçu imprimable | Ouvrir le reçu d'un paiement | Items, sous-total, ligne assurance rouge, total, mode, caissier ; impression sans boutons | ____ | ☐ |
| SC-095 | Bouton Sinistre | Paiement assuré dans l'historique | Visible seulement si assurance + non remboursé | ____ | ☐ |
| SC-096 | Document sinistre | Ouvrir + imprimer | N° SIN-…, assuré, organisme, taux, tableau actes, « Part assurance — remboursement demandé » | ____ | ☐ |
| SC-097 | Sinistre sur paiement remboursé | Chercher le bouton après remboursement | Absent | ____ | ☐ |
| SC-098 | Remboursement complet | Rembourser → confirmer | « Remboursé » ; ordres payés non exécutés → `pending` ; `consultationFeePaid` false ; entrée annulation au dossier ; recettes exclues | ____ | ☐ |
| SC-099 | Remboursement partiel | Paiement avec 1 ordre exécuté + 1 en attente | Seul l'ordre **non exécuté** repasse `pending` ; l'exécuté reste `completed` | ____ | ☐ |
| SC-100 | Affichage remboursé | Historique | Montant barré + badge « Remboursé » ; bouton Rembourser absent | ____ | ☐ |
| SC-101 | Paiement multi-actes | Consultation + ordonnance + labo + imagerie | Un seul paiement ; tous les ordres `paid` | ____ | ☐ |
| SC-102 | Examen direct à la caisse | Payer un patient exam_direct | **Aucun item consultation** — seulement les ordres | ____ | ☐ |
| SC-103 | Patient sans items | Sélectionner un patient déjà réglé | État vide propre | ____ | ☐ |
| SC-104 | Ordres annulés à la caisse | Annuler un ordre puis ouvrir la caisse | L'ordre annulé n'apparaît plus | ____ | ☐ |
| SC-105 | Refacturation transfert | Payer la consultation d'un patient transféré cardiologie | Item « Frais de Consultation » au tarif du **nouveau** service (40 000) | ____ | ☐ |
| SC-106 | Sous-total exact | Vérifier avant validation | Somme exacte des items cochés | ____ | ☐ |
| SC-107 | Montant négatif | (via dictée/E2E) saisir -5 000 000 | Montant borné à 0 | ____ | ☐ |
| SC-108 | Double-clic Valider | Cliquer 2× vite sur « Valider le règlement » | **Un seul** paiement créé (exploratoire — noter le comportement) | ____ | ☐ |
| SC-109 | Détails ordonnance à la caisse | Regarder le libellé de l'item | « Acte/Prescription (pharmacy) » + extrait du détail | ____ | ☐ |
| SC-110 | Déconnexion caissier en cours de saisie | Se déconnecter puis se reconnecter | Aucun paiement fantôme, file cohérente | ____ | ☐ |

---

## SECTION 5 — Consultations & dossier médical (SC-111 → 162)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-111 | File du médecin | /doctor connecté | Patients **payés** du service uniquement | ____ | ☐ |
| SC-112 | Non-payés exclus | Patient `waiting_payment` dans la file | Absent | ____ | ☐ |
| SC-113 | Tri de la file | Urgence + patients normaux | Urgence en tête, puis arrivée chronologique | ____ | ☐ |
| SC-114 | Badge « en consultation » | Sélectionner un patient | Badge visible pour les autres postes (fix #6) | ____ | ☐ |
| SC-115 | Badge hospitalisé | Patient `hospitalized` avec `hospitalizedAt` | « Hospitalisé Xj » dans la file | ____ | ☐ |
| SC-116 | En-tête patient sélectionné | Cliquer une carte | Nom, ID, âge, sexe, téléphone, service, badge statut, bouton Dicter | ____ | ☐ |
| SC-117 | Vitals complètes | Temp, TA, pouls, fréq resp, SpO2, poids, taille | Enregistrées dans la consultation | ____ | ☐ |
| SC-118 | IMC automatique | Poids 80 / taille 175 | IMC calculé | ____ | ☐ |
| SC-119 | Cartes d'antécédents | Médical, chirurgical, familial, allergies, mode de vie | Enregistrées et re-lues dans les consultations suivantes | ____ | ☐ |
| SC-120 | Signes général/fonctionnel | Textes libres | Enregistrés | ____ | ☐ |
| SC-121 | Examen physique | Inspection, palpation, percussion, auscultation | Enregistrés | ____ | ☐ |
| SC-122 | Anamnèse libre | Texte | Enregistrée | ____ | ☐ |
| SC-123 | Diagnostic différentiel | Texte | Enregistré | ____ | ☐ |
| SC-124 | Diagnostic final requis | Clôturer sans diagnostic | Validation bloquante avec message | ____ | ☐ |
| SC-125 | Autocomplétion catalogue | Taper « Amo » dans l'ordonnance | Datalist catalogue complet (26 médicaments, catégories + prix) | ____ | ☐ |
| SC-126 | Prix par ligne | Choisir « Amoxicilline 500mg » Qté 1 | « 150 FG — Catalogue : Amoxicilline 500mg — 150 FG/gélule » | ____ | ☐ |
| SC-127 | Quantité multiple | Qté 3 | Ligne = 450 FG ; total estimé recalculé | ____ | ☐ |
| SC-128 | Hors catalogue | Nom inconnu | Aucun prix affiché ; validation possible sans prix | ____ | ☐ |
| SC-129 | Total estimé | 3 médicaments | Somme des lignes ; badge « ≈ X FG (auto) » | ____ | ☐ |
| SC-130 | Tarif manuel prioritaire | Saisir 25 000 | Utilisé tel quel ; badge « (saisi) » | ____ | ☐ |
| SC-131 | Allergie croisée | Antécédent « pénicilline » + amoxicilline | Bandeau rouge d'alerte nominatif | ____ | ☐ |
| SC-132 | Pas d'alerte hors pharmacie | Allergie + bon labo | Aucun bandeau (alerte réservée aux ordonnances) | ____ | ☐ |
| SC-133 | Aperçu ordonnance | Remplir 2 médicaments | Rx. formatée : posologie, quantités + unités catalogue, notes, total estimé, en-tête établissement, signature | ____ | ☐ |
| SC-134 | Supprimer une ligne | Corbeille sur un médicament | Ligne retirée, total recalculé | ____ | ☐ |
| SC-135 | Bon de biologie | NFS + CRP → Valider | Ordre `pending` 100 000 FG dans « Prescriptions générées » | ____ | ☐ |
| SC-136 | Autres analyses | Texte libre du bon | Inclus dans le détail de l'ordre | ____ | ☐ |
| SC-137 | Bon d'imagerie | Modalité Échographie + région + indication | Ordre `pending` 250 000 FG | ____ | ☐ |
| SC-138 | Soins infirmiers | Texte de soins | Ordre `pending` | ____ | ☐ |
| SC-139 | Annulation d'ordre | « Annuler » sur un ordre pending | Confirm ; `cancelled` ; disparu des files services et de la caisse ; entrée « Annulation » au dossier | ____ | ☐ |
| SC-140 | Renouvellement chronique | Ordonnance pharmacie **exécutée** → « Traitements chroniques » → Renouveler | Nouvel ordre `pending` « [Renouvellement] … » ; entrée « Renouvellement d'ordonnance » au dossier ; visible en pharmacie | ____ | ☐ |
| SC-141 | Pas de renouvellement sur pending | Chercher le bloc de renouvellement | Uniquement sur ordres `completed` de type pharmacie | ____ | ☐ |
| SC-142 | Clôture simple | Diagnostic → Clôturer | Patient `treated` ; états purgés ; consultation au dossier | ____ | ☐ |
| SC-143 | Clôture transfert | Orientation cardiologie → Transférer & Clôturer | `waiting_payment` + `consultationFeePaid false` + `targetService cardiologie` | ____ | ☐ |
| SC-144 | Transfert même service | Orienter vers le service du médecin | Ignoré (pas de boucle) — clôture simple | ____ | ☐ |
| SC-145 | Options de transfert | Ouvrir le sélecteur | Modules actifs proposés ; le module courant est exclu ; « Médecine Générale » toujours proposée | ____ | ☐ |
| SC-146 | Hospitalisation | Cocher « Hospitaliser » → Hospitaliser & Clôturer | `hospitalized` + `hospitalizedAt` **horodaté** | ____ | ☐ |
| SC-147 | Affectation lit | Réception → Gestion des Lits → patient + lit libre | Lit `occupied` avec nom, date « Depuis le … » | ____ | ☐ |
| SC-148 | Libération manuelle | « Libérer » sur un lit occupé | Confirm ; lit `free` | ____ | ☐ |
| SC-149 | Libération auto à la sortie | Sortir le patient hospitalisé | Lit automatiquement libre | ____ | ☐ |
| SC-150 | Saturation des lits | 12 hospitalisations affectées | 0 lit libre ; liste vide, bouton désactivé | ____ | ☐ |
| SC-151 | Garde lit | Tenter un patient non hospitalisé | Impossible (liste ne montre que les hospitalisés) | ____ | ☐ |
| SC-152 | Sortie d'hospitalisation | « Sortir de l'hôpital » + note | `treated` ; entrée « Hospitalisation » avec admission/sortie/**durée**/note | ____ | ☐ |
| SC-153 | Sortie sans date d'admission | Patient hospitalisé sans `hospitalizedAt` (donnée ancienne) | Durée « — », pas de crash | ____ | ☐ |
| SC-154 | Types de lits | Grille | Lits A (Standard), G (Maternité), P (Pédiatrie), R (Réanimation) libellés | ____ | ☐ |
| SC-155 | Dossier immuable | Rouvrir un patient traité | Consultations passées non modifiables | ____ | ☐ |
| SC-156 | Historique ordre inverse | 3 consultations | La plus récente en premier | ____ | ☐ |
| SC-157 | Export PDF dossier | Historique → « Exporter le dossier » | A4 : identité, triage, consultations, résultats ISO 15189 | ____ | ☐ |
| SC-158 | PDF dossier vierge | Patient sans consultation | Tirets « — », pas d'erreur | ____ | ☐ |
| SC-159 | Pièce jointe valide | Joindre PDF 1 Mo | Entrée « Pièce jointe » + bouton Ouvrir (télécharge) | ____ | ☐ |
| SC-160 | Pièce jointe > 2 Mo | Joindre 3 Mo | « Document trop volumineux — 2 Mo maximum » | ____ | ☐ |
| SC-161 | Pièce jointe type refusé | Tentative .docx (via drag-drop) | Filtre accept .pdf/.jpg/.png (exploratoire hors dialog) | ____ | ☐ |
| SC-162 | Blocs spécialité gynéco/pédiatrie | CPN, accouchement, PF, croissance, néonat | Données `specialtyData` enregistrées et affichées dans l'historique | ____ | ☐ |

---

## SECTION 6 — Dictée vocale & IA (SC-163 → 184)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-163 | Ouverture modale | Bouton « Dicter » (patient sélectionné) | Modale « Dictée Médicale » avec guide des champs à gauche | ____ | ☐ |
| SC-164 | Bouton Dicter absent | Patient non sélectionné ou `treated` | Bouton invisible | ____ | ☐ |
| SC-165 | Permission micro refusée | Bloquer le micro → enregistrer | Message explicite, pas de blocage permanent | ____ | ☐ |
| SC-166 | Barres audio stables | Pendant l'enregistrement | Hauteurs stables (pas de re-randomisation au rendu) | ____ | ☐ |
| SC-167 | Annulation sans transcription | Enregistrer puis fermer | Rien appliqué, aucun ordre | ____ | ☐ |
| SC-168 | Transcription Groq | Enregistrer une dictée claire | Phase transcription → texte retranscrit dans la zone | ____ | ☐ |
| SC-169 | Échec transcription | Fichier/clé invalide | « Transcription IA échouée (…) » avec motif HTTP | ____ | ☐ |
| SC-170 | Analyse IA | Analyser la dictée texte | Aperçu structuré (vitals, histoire, diagnostic, actes) ; si lent, modèle de secours | ____ | ☐ |
| SC-171 | Timeout IA | Réseau très lent | Message timeout (30 s texte / 60 s audio), pas de blocage infini | ____ | ☐ |
| SC-172 | JSON sous markdown | (interne) Réponse IA encapsulée ```json``` | Extraction correcte (`extractJsonObject`) — vérifié par tests unitaires | ____ | ☐ |
| SC-173 | Application partielle | Décocher 2 éléments → Appliquer | Seuls les cochés sont appliqués/créés | ____ | ☐ |
| SC-174 | Application complète | Tout cocher → Appliquer | Vitals + antécédents + diagnostic remplis ; labels des actes appliqués affichés | ____ | ☐ |
| SC-175 | Ordonnance dictée | « Je prescris du paracétamol 1000 mg… » | Ordre pharmacie créé, format formatMedication | ____ | ☐ |
| SC-176 | Bon labo dicté | « Je demande une NFS et une goutte épaisse » | 1 ordre labo groupé, tarif catalogue | ____ | ☐ |
| SC-177 | Imagerie dictée | « Je demande une échographie abdominale pour… » | Ordre imagerie avec type/région/indication | ____ | ☐ |
| SC-178 | Soins dictés | « Pansement quotidien… » | Ordre nursing | ____ | ☐ |
| SC-179 | Orientation dictée | « orientation cardiologie » | Transfert appliqué à la clôture | ____ | ☐ |
| SC-180 | Hospitalisation dictée | « hospitaliser oui » (prioritaire sur orientation) | Hospitalisation appliquée | ____ | ☐ |
| SC-181 | Échec réseau Analyse | Mode avion → Analyser | Message d'erreur clair, formulaire intact, réessai possible | ____ | ☐ |
| SC-182 | Assistant IA — contexte | Ouvrir l'assistant flottant | Page courante détectée (contexte enregistré à l'entrée) | ____ | ☐ |
| SC-183 | Assistant IA — remplissage | Demander une saisie réception/consultation | Champs remplis via payload structuré | ____ | ☐ |
| SC-184 | Assistant IA — changement de page | Naviguer | Contexte bascule, pas de fuite de l'ancienne page | ____ | ☐ |

---

## SECTION 7 — Laboratoire (SC-185 → 196)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-185 | File labo | /labo connecté technicien | Uniquement bons **payés** | ____ | ☐ |
| SC-186 | Pending invisibles | Ordonnance non payée dans la file | Absente | ____ | ☐ |
| SC-187 | Cancelled invisibles | Ordre annulé | Absent | ____ | ☐ |
| SC-188 | Saisie des résultats | « Saisir les résultats » → param/valeur | Lignes ajoutées dynamiquement | ____ | ☐ |
| SC-189 | Références catalogue | Regarder les références d'un paramètre | Plages issues de `LAB_REFERENCE_RANGES` (20 paramètres) | ____ | ☐ |
| SC-190 | Flags | Normal / bas / haut | Drapeau enregistré par ligne | ____ | ☐ |
| SC-191 | Signature | « Signer & Transmettre » (confirm) | Ordre `completed` | ____ | ☐ |
| SC-192 | Résultats au dossier | Ouvrir le dossier du patient | Entrée `lab_result` avec tableau ISO 15189 | ____ | ☐ |
| SC-193 | Résultats dans la fiche recherche | Fiche patient (Ctrl+K) | Dernier diagnostic visible ; results dans PDF | ____ | ☐ |
| SC-194 | Bons enchaînés | Signer 2 bons de suite | Le second bon devient saisissable, aucune confusion d'ID | ____ | ☐ |
| SC-195 | Accès direct auto-clôture | Dernier examen d'un patient exam_direct | Patient passe automatiquement `treated` | ____ | ☐ |
| SC-196 | File purgée | Après signature | Le bon signé disparaît de la file | ____ | ☐ |

---

## SECTION 8 — Imagerie (SC-197 → 204)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-197 | File imagerie | /imagerie connecté | Bons payés uniquement | ____ | ☐ |
| SC-198 | Modalités | Ouvrir le sélecteur | RX Standard, Échographie, Scanner (TDM), IRM | ____ | ☐ |
| SC-199 | Région + indication | Saisir | Enregistrés, multi-lignes conservées | ____ | ☐ |
| SC-200 | Compte-rendu | Saisir + transmettre | Ordre `completed` + `imagerie_result` au dossier | ____ | ☐ |
| SC-201 | CR dans la chronologie | Regarder le dossier | Section « Compte-Rendu d'Imagerie » lisible | ____ | ☐ |
| SC-202 | CR dans le PDF | Exporter le dossier | Section résultats complète | ____ | ☐ |
| SC-203 | Accès direct imagerie | Exécuter le dernier examen direct imagerie | Patient auto-`treated` | ____ | ☐ |
| SC-204 | File purgée | Après CR | Ordre sorti de la file | ____ | ☐ |

---

## SECTION 9 — Pharmacie & stock (SC-205 → 218)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-205 | File pharmacie | /pharmacie connecté | Ordonnances **payées** uniquement | ____ | ☐ |
| SC-206 | Délivrance | Délivrer une ordonnance | Ordre `completed` ; entrée « Dispensation » au dossier | ____ | ☐ |
| SC-207 | Décrément stock | Médicament catalogue dispensé | Quantité stock diminuée | ____ | ☐ |
| SC-208 | Hors catalogue | Délivrer un médicament absent du stock | Pas de décrément, jamais de stock négatif | ____ | ☐ |
| SC-209 | Valorisation | Regarder le bandeau | Somme (prix catalogue × quantité) en FG | ____ | ☐ |
| SC-210 | Alerte stock faible | Stock sous seuil | Alerte visuelle sur la ligne | ____ | ☐ |
| SC-211 | Édition stock | Modifier une quantité manuellement | Persistée après reload | ____ | ☐ |
| SC-212 | Bon de commande | Créer un achat fournisseur | Bon `pending`, montant en finance | ____ | ☐ |
| SC-213 | Réception commande | Réceptionner le bon | Stock incrémenté ; dépense comptabilisée | ____ | ☐ |
| SC-214 | Ordonnance renouvelée | Après SC-140 | Visible dans la file pharmacie avec « [Renouvellement] » | ____ | ☐ |
| SC-215 | Détails multi-lignes | Ordonnance 3 médicaments | Détail complet lisible | ____ | ☐ |
| SC-216 | Cancelled invisibles | Ordonnance annulée | Absente de la file | ____ | ☐ |
| SC-217 | Catalogue médicaments | Vérifier la liste | **25 médicaments** au catalogue (prix + catégorie) ; stock par défaut = 8 articles | ____ | ☐ |
| SC-218 | Exécuté badge | Ordre délivré vu côté médecin | Badge « Exécuté ✓ » | ____ | ☐ |

---

## SECTION 10 — Soins infirmiers (SC-219 → 224)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-219 | File soins | /infirmier connecté infirmier | Soins **payés** uniquement | ____ | ☐ |
| SC-220 | Exécution soin | Exécuter | Ordre `completed` | ____ | ☐ |
| SC-221 | Au dossier | Ouvrir le dossier | Entrée « Soin Infirmier » avec détails | ____ | ☐ |
| SC-222 | Soins multi-lignes | Détail sur plusieurs lignes | Intégralement archivé | ____ | ☐ |
| SC-223 | Cancelled exclus | Soin annulé | Absent de la file | ____ | ☐ |
| SC-224 | Accès sage-femme | Sage-femme → /infirmier | RBAC : redirigée (page réservée infirmier) | ____ | ☐ |

---

## SECTION 11 — Multi-postes & notifications (SC-225 → 234)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-225 | Toast inter-onglets | Onglet A (médecin) prescrit ; onglet B (pharmacie) | Toast « Ordonnance Pharmaceutique — [patient] : nouvelle demande reçue du médecin » | ____ | ☐ |
| SC-226 | Libellés par type | Prescrire labo, imagerie, soins | « Bon de Biologie » / « Bon d'Imagerie » / « Bon de Soins Infirmiers » | ____ | ☐ |
| SC-227 | Notification navigateur | Autoriser les notifications | Notification OS en plus du toast | ____ | ☐ |
| SC-228 | Notification refusée | Refuser la permission | Toast seul, aucune erreur | ____ | ☐ |
| SC-229 | Pas d'auto-notification | Regarder l'onglet émetteur | Aucun toast chez l'émetteur (canal = autres postes) | ____ | ☐ |
| SC-230 | Anti-doublon | Deux ordres successifs | 2 notifications distinctes (tag = ID ordre) | ____ | ☐ |
| SC-231 | Sync des listes (⚠️ limite) | Admission onglet A ; onglet B sur /reception sans F5 | **Patient absent** jusqu'au rechargement (limitation localStorage — attendu) | ____ | ☐ |
| SC-232 | Protocole un poste = un onglet | Même dossier modifié depuis 2 onglets | Dernière écriture gagnante au reload (attendu) | ____ | ☐ |
| SC-233 | BroadcastChannel indisponible | (navigateur ancien) | Silencieux, app fonctionnelle | ____ | ☐ |
| SC-234 | Verrouillage pendant confirm | Confirm natif ouvert à l'expiration | Overlay au-dessus ; après déverrouillage le dialog reste utilisable | ____ | ☐ |

---

## SECTION 12 — Finance & comptabilité (SC-235 → 246)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-235 | Recettes nettes | /finance après paiements + remboursement | Recettes = paiements **non remboursés** | ____ | ☐ |
| SC-236 | Colonne remboursements | Regarder le détail | Remboursements visibles séparément | ____ | ☐ |
| SC-237 | Dépenses achats | Après réception d'un bon de commande | Dépense comptabilisée | ____ | ☐ |
| SC-238 | Dépenses maintenance | Devis maintenance | Montant visible en dépenses | ____ | ☐ |
| SC-239 | Statuts devis | Créer/valider un devis | Cycle de statuts cohérent | ____ | ☐ |
| SC-240 | Budgets par service | Modifier un budget dans Paramètres | Persisté ; défaut 50 000 000 GNF | ____ | ☐ |
| SC-241 | Formats monétaires | Tous les montants | `fr-GN` avec séparateurs (100 000 FG) | ____ | ☐ |
| SC-242 | Supervision caisse | Comptable → /caisse | Accès autorisé (supervision) | ____ | ☐ |
| SC-243 | Recettes vs caisse | Comparer finance et caisse | Cohérence des totaux | ____ | ☐ |
| SC-244 | Bilan du jour vs cumul | Vérifier les 2 agrégats | Distincts et corrects | ____ | ☐ |
| SC-245 | Remboursement → finance | Rembourser un paiement | Recette retranchée immédiatement | ____ | ☐ |
| SC-246 | État vide finance | Compte neuf | Écrans vides propres, pas d'erreur | ____ | ☐ |

---

## SECTION 13 — Tableau de bord & épidémiologie (SC-247 → 258)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-247 | Tuiles temps réel | Comparer après chaque opération | Admissions du jour, recettes, file, hospitalisés exacts | ____ | ☐ |
| SC-248 | Tendances vs hier | Comparer avec la veille | Flèche hausse/baisse/stable cohérente | ____ | ☐ |
| SC-249 | Compteurs animés | Ouvrir le dashboard | Interpolation cubique vers la valeur | ____ | ☐ |
| SC-250 | Sparklines | Regarder les tuiles | Graphes de tendance rendus | ____ | ☐ |
| SC-251 | Hero personnalisé | Regarder le bandeau | « Bonjour [utilisateur] » + nom établissement + mode | ____ | ☐ |
| SC-252 | Badge hospitalisés | ≥ 1 hospitalisé | Badge rouge dans le hero | ____ | ☐ |
| SC-253 | Flux d'activité | Regarder la chronologie | Admissions/paiements/consultations/exécutions triés du plus récent | ____ | ☐ |
| SC-254 | Modules opérationnels | Regarder la grille | Modules actifs uniquement avec icônes | ____ | ☐ |
| SC-255 | Épidémio — top diagnostics | Après consultations palu/HTA/TB | Classement par fréquence avec barres proportionnelles | ____ | ☐ |
| SC-256 | Épidémio — notifiables | Compteurs Paludisme/TB/Rougeole/Choléra | Comptes corrects ; cardes rouges si > 0 | ____ | ☐ |
| SC-257 | Épidémio — volume 7 jours | Mini-graphique | 7 barres, jour courant en surbrillance | ____ | ☐ |
| SC-258 | Épidémio — état vide | Aucune consultation classable | Message « Aucun diagnostic classable » propre | ____ | ☐ |

---

## SECTION 14 — Données, sauvegarde, archivage (SC-259 → 270)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-259 | Persistance totale | F5 après une journée complète | Patients, consultations, ordres, paiements, RDV, lits, thème, sidebar : tout conservé | ____ | ☐ |
| SC-260 | Version de schéma | Inspecter `hospi_schemaVersion` | = 2, migration sans perte | ____ | ☐ |
| SC-261 | Export sauvegarde | Paramètres → Exporter | JSON horodaté avec toutes les clés `hospi_*` | ____ | ☐ |
| SC-262 | Restauration vierge | Importer sur un navigateur neuf | Données rechargées à l'identique | ____ | ☐ |
| SC-263 | Restauration corrompue | Importer un fichier non JSON | Erreur gérée, données existantes intactes | ____ | ☐ |
| SC-264 | Archivage — rien à faire | Seuil 90 j sans dossier ancien | « Aucun dossier clôturé antérieur au seuil » | ____ | ☐ |
| SC-265 | Archivage — purge | Dossiers traités anciens → Exporter & purger | JSON d'archive téléchargé ; dossiers+consultations+ordres+paiements retirés | ____ | ☐ |
| SC-266 | Archivage — périmètre | Patient hospitalisé ou en cours | **Non archivé** (seuls les `treated` le sont) | ____ | ☐ |
| SC-267 | Archivage — traçabilité | Vérifier le JSON d'archive | Horodatage + seuil + comptes de chaque collection | ____ | ☐ |
| SC-268 | Réinitialisation complète | Zone sensible → tout effacer | Retour au wizard, localStorage vidé | ____ | ☐ |
| SC-269 | Volume (50 patients) | Créer 50 patients + ordres | Listes, recherche et dashboard restent fluides | ____ | ☐ |
| SC-270 | Clés de persistance | Inspecter localStorage | Seulement des clés `hospi_*` (pas de résidu) | ____ | ☐ |

---

## SECTION 15 — UI/UX, thème, impression, PWA (SC-271 → 294)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-271 | Toggle thème sombre | Bouton sidebar | Bascule instantanée, libellé alterné Thème sombre/clair | ____ | ☐ |
| SC-272 | Dark persisté | F5 | Thème conservé (pas de flash clair) | ____ | ☐ |
| SC-273 | Dark toutes pages | Parcourir les 13 pages | Surfaces, textes, bordures sombres cohérents partout | ____ | ☐ |
| SC-274 | Dark formulaires | Inputs, selects, textareas | Lisibles (color-scheme dark) | ____ | ☐ |
| SC-275 | Dark badges | Badges colorés | Lisibles, contrastes conservés | ____ | ☐ |
| SC-276 | Dark toasts & modales | Déclencher un toast + ouvrir une modale | Lisibles en sombre | ____ | ☐ |
| SC-277 | Impression en dark | Imprimer un reçu en thème sombre | Sortie **claire** (blanc/noir) | ____ | ☐ |
| SC-278 | Sidebar repliée | Cliquer la poignée | 76↔256 px animé ; tooltips en réduit ; état persisté | ____ | ☐ |
| SC-279 | Menu burger mobile | < 768 px | Slide-over complet avec nav + déconnexion | ____ | ☐ |
| SC-280 | Tableaux scrollables | Mobile + tableaux larges | Scroll horizontal, pas de débordement de page | ____ | ☐ |
| SC-281 | Bouton recherche flottant | Toutes les pages | Visible, « Rechercher un patient » + kbd Ctrl K | ____ | ☐ |
| SC-282 | Ctrl+K / Escape | Ouvrir puis fermer | Modale ouvre/ferme proprement, focus dans le champ | ____ | ☐ |
| SC-283 | Impression ticket | Imprimer | Contenu seul, aucun bouton/nav | ____ | ☐ |
| SC-284 | Impression ordonnance (aperçu) | Aperçu PrescriptionBuilder | En-tête, watermark, Rx, total, signature — sans UI | ____ | ☐ |
| SC-285 | Impression bracelet | cf. SC-070 | Bande seule centrée | ____ | ☐ |
| SC-286 | Impression sinistre | cf. SC-096 | Document complet sans UI | ____ | ☐ |
| SC-287 | Impression dossier PDF | cf. SC-157 | A4 complet sans UI | ____ | ☐ |
| SC-288 | Manifest PWA | Inspecter /manifest.webmanifest | Nom, couleurs, icône SVG, start_url / | ____ | ☐ |
| SC-289 | Offline coque | Mode avion → recharger / | App servie depuis le cache (index + assets) | ____ | ☐ |
| SC-290 | Deep link offline | Mode avion → /reception | Coque servie puis routeur affiche la page | ____ | ☐ |
| SC-291 | SW et appels IA | Dictée hors ligne | Les appels IA ne sont **pas** interceptés par le cache → erreur réseau claire | ____ | ☐ |
| SC-292 | Installabilité | Icône d'installation du navigateur | Proposée (manifest + SW actifs) | ____ | ☐ |
| SC-293 | Animations réduites | Activer prefers-reduced-motion (OS) | Transitions quasi instantanées | ____ | ☐ |
| SC-294 | Accessibilité champs | Tabulation des formulaires | Chaque champ a son label associé (Field/htmlFor) ; focus visible | ____ | ☐ |

---

## SECTION 16 — Résilience & limites (SC-295 → 300)

| N° | Cas de figure | Étapes | Résultat attendu | Observé | O/N |
|---|---|---|---|---|---|
| SC-295 | ErrorBoundary | Provoquer/découvrir une erreur JS | Écran « Une erreur inattendue s'est produite » ; localStorage intact ; F5 récupère | ____ | ☐ |
| SC-296 | Route inconnue | URL `/nimporte-quoi` | Comportement à noter (pas d'écran blanc non géré attendu — redirection ou page propre) | ____ | ☐ |
| SC-297 | Bouton retour navigateur | Naviguer puis « Précédent » | Page précédente rendue, RBAC toujours appliqué | ____ | ☐ |
| SC-298 | Fuseau horaire | Admission à 23h50 puis dashboard « du jour » | Jour calculé UTC+0 (Guinée) : le patient compte dans « aujourd'hui » | ____ | ☐ |
| SC-299 | Quota localStorage | (optionnel) saturer le stockage | Event `hospi:quota-exceeded` → toast persistant avec action sauvegarde | ____ | ☐ |
| SC-300 | Charge rapide | Enchaîner 10 ordres + dictées en 2 min | Aucune perte d'ordre, aucun état incohérent, notifications toutes délivrées | ____ | ☐ |

---

## ✅ Critères de validation globale

| Niveau | Seuil |
|---|---|
| 🟢 Vert | 290+/300 conformes — prêt pour démonstration réelle |
| 🟡 Acceptable | 270-289 — corriger les N bloquants métier (caisse, consultation, sécurité) |
| 🔴 Retour correctifs | < 270 — toute la section concernée à retravailler |

**Sections non négociables** (un seul échec = correctif immédiat) : Sécurité/RBAC (§2), Caisse (§4), Clôture & hospitalisation (§5), Persistance (§14).

*Grille générée le 2026-12-12 — alignée sur le code du commit `b3f28d5`.*
