# 👶 HOSPITALIS MATERNITÉ — Grille d'audit complète Gynécologie-Obstétrique (300 scénarios)

> Grille spécialisée pour une **clinique de gynécologie-obstétrique au complet** :
> consultations prénatales, suivi de grossesse, urgences obstétricales, travail &
> accouchement, césarienne, post-partum, nouveau-né, planification familiale,
> gynécologie générale, et le support (labo, imagerie, pharmacie, facturation).
>
> ✅ = l'application couvre le scénario (résultat attendu = comportement réel du code)
> 🔧 = **écart identifié** : capacité indispensable en maternité non couverte par l'app — à implémenter

---

## 🧪 Protocole

| Élément | Recommandation |
|---|---|
| Rôles sollicités | Super admin · **Sage-femme** (/gyneco « Maternité DPU ») · Gynécologue · Infirmier·ère · Pédiatre (nouveau-né) · Caissier · Techniciens labo/imagerie · Pharmacien |
| Comptes de test | TEST-Sage (sage_femme), TEST-Gyneco (medecin/service gynecologie), TEST-Pediatrie (medecin/service pediatrie) |
| Patients de test | Mères : GO-Alpha, GO-Bravo… · Bébés : NOUVEAU-NÉ-… |
| Mode | **Polyclinique** (cloisonnement des services), lits Maternité M1/M2 actifs |
| Notation | ☐ à faire · **O** conforme · **N** non conforme · 🔧 écart → correctif |

**Feuille de score** :

| Section | Plage | Conformes | Écarts 🔧 |
|---|---|---|---|
| 1. Configuration maternité | G-001 → 015 | /15 | |
| 2. Triage obstétrical & admissions | G-016 → 050 | /35 | |
| 3. Consultations prénatales (CPN 1→4) | G-051 → 085 | /35 | |
| 4. Suivi de grossesse & complications | G-086 → 115 | /30 | |
| 5. Urgences obstétricales | G-116 → 140 | /25 | |
| 6. Travail & accouchement | G-141 → 170 | /30 | |
| 7. Césarienne & bloc opératoire | G-171 → 185 | /15 | |
| 8. Post-partum & suites de couches | G-186 → 205 | /20 | |
| 9. Nouveau-né & néonatologie | G-206 → 230 | /25 | |
| 10. Planification familiale & contraception | G-231 → 250 | /20 | |
| 11. Gynécologie générale | G-251 → 270 | /20 | |
| 12. Laboratoire de maternité | G-271 → 280 | /10 | |
| 13. Imagerie obstétricale | G-281 → 286 | /6 | |
| 14. Pharmacie de maternité | G-287 → 292 | /6 | |
| 15. Facturation & statistiques GO | G-293 → 296 | /4 | |
| 16. Traçabilité & sécurité | G-297 → 300 | /4 | |
| **TOTAL** | **300** | **/300** | |

---

## SECTION 1 — Configuration maternité (G-001 → 015)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-001 | Wizard mode polyclinique | Configurer l'établissement en « Polyclinique » | Services cloisonnés ; Gynécologie active par défaut | ____ | ☐ |
| G-002 | Compte sage-femme | Créer un compte rôle `sage_femme` | Compte créé ; menu « Maternité (DPU) » + Tableau de bord uniquement | ____ | ☐ |
| G-003 | Compte gynécologue | Créer un compte Médecin service « gynecologie » | Menu « Gynéco-Obstétrique » + « Consult. Générales » | ____ | ☐ |
| G-004 | Cloisonnement sage-femme | Sage-femme → /doctor | Voit les dossiers (généraliste partagé) — cohérent avec le design | ____ | ☐ |
| G-005 | Cloisonnement inverse | Médecin généraliste → /gyneco | File visible (polyvalence générale — design actuel) | ____ | ☐ |
| G-006 | Lits maternité | Vérifier la grille des lits | 3 lits `lit_gyneco` (Maternité M1 ×2, M2 ×1) libellés « Maternité » | ____ | ☐ |
| G-007 | Capacité insuffisante | 4 hospitalisations simultanées en maternité | Le 4ᵉ ne peut pas être affecté (0 lit gynéco libre) → 🔧 écart : augmenter le parc de lits maternité par défaut (partogramme → nécessite plus de 3 lits) | ____ | ☐ |
| G-008 | Profil établissement maternité | Nom « Maternité GO-Test », ville, téléphone | Reflété dans la sidebar + documents (ordonnances, bracelet, sinistre) | ____ | ☐ |
| G-009 | Modules requis | Pharmacie/Labo/Imagerie/Pédiatrie actifs | Nouveau-né → PEV possible ; examens possibles | ____ | ☐ |
| G-010 | Bloc opératoire | Activer le module `bloc` pour les césariennes | Module actif (🔧 écart : pas de page bloc dédiée — la césarienne se trace via accouchement + nursing) | ____ | ☐ |
| G-011 | Thème sombre en salle | Basculer en sombre pendant une garde | Lisibilité nuit, impression toujours claire | ____ | ☐ |
| G-012 | Verrouillage session en garde | Inactivité 15 min en salle de naissance | Verrouillage → déverrouillage mdp correct immédiat | ____ | ☐ |
| G-013 | Recherche globale urgente | Ctrl+K → chercher une parturiente par téléphone | Résultat avec statut temps réel (urgences en tête) | ____ | ☐ |
| G-014 | Bracelet mère + bébé | Imprimer le bracelet de la mère puis du nouveau-né | Bracelet mère OK ; 🔧 écart : bracelet nouveau-né (nom de l'enfant, heure de naissance, mère) à prévoir — utiliser le dossier enfant créé | ____ | ☐ |
| G-015 | Sauvegarde avant grosse journée | Export JSON de la sauvegarde le matin | Fichier horodaté complet (patients, consultations, ordres, lits) | ____ | ☐ |

---

## SECTION 2 — Triage obstétrical & admissions (G-016 → 050)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-016 | Admission grossesse suivie | Service Gynécologie, situation « Grossesse en cours » | `gynecoTriage` complet : motif, G/P, SA | ____ | ☐ |
| G-017 | 8 motifs de triage | Dérouler « Motif principal » | 8 options : Consultation gynecologique, prénatale, Suivi de grossesse, Planification familiale, Procréation médicalement assistée, Urgence obstétricale, Post-partum, Autre | ____ | ☐ |
| G-018 | 5 situations obstétricales | Dérouler « Situation obstétricale » | Pas de grossesse en cours / Grossesse en cours / Post-partum / Infertilité / Non concernée | ____ | ☐ |
| G-019 | G/P nullipare | G=0 P=0 (primigeste) | Enregistré tel quel | ____ | ☐ |
| G-020 | G/P multipare | G=5 P=4 (4 accouchements) | Enregistré ; antécédents conservés | ____ | ☐ |
| G-021 | G/P avortements | G=4 P=2 (2 avortements) | Enregistré (🔧 écart : pas de champ dédié avortements — G−P ne le déduit pas) | ____ | ☐ |
| G-022 | Âge gestationnel libre | « 32 SA », « 2ème trimestre, 16 SA » | Texte libre enregistré | ____ | ☐ |
| G-023 | Type d'admission | 4 options | Consultation externe / Hospitalisation programmée / Urgence / Transfert inter-établissement | ____ | ☐ |
| G-024 | Urgence obstétricale | Cocher urgence + motif « Métrorragies 3e trimestre » | `urgence: true` → patient en TÊTE de file maternité | ____ | ☐ |
| G-025 | Urgence sans motif | Cocher urgence sans remplir le motif | Bloqué (champ `required`) | ____ | ☐ |
| G-026 | Patiente référée | Cocher + « Maternité rurale de Kindia — RPM » | Centre d'origine obligatoire et enregistré | ____ | ☐ |
| G-027 | Patiente référée sans centre | Cocher sans remplir | Bloqué (required) | ____ | ☐ |
| G-028 | Post-partum à l'admission | Situation « Post-partum » | Motif + situation cohérents au dossier | ____ | ☐ |
| G-029 | Infertilité | Situation « Infertilité » | Motif PMA cohérent | ____ | ☐ |
| G-030 | Accompagnante | Nom + téléphone de l'accompagnante (marie/sœur) | Persistés au dossier, visibles dans la fiche Ctrl+K | ____ | ☐ |
| G-031 | Marital | 🔧 Écart : pas de champ « nom du mari / situation matrimoniale » — souvent requis en maternité | À ajouter au formulaire | ____ | ☐ |
| G-032 | Groupe sanguin maternel | O+ / Rh− | Persisté ; visible fiche patient | ____ | ☐ |
| G-033 | Admission urgente hors heures | Admission 23h → dashboard « du jour » | Comptée dans « aujourd'hui » (UTC+0 Guinée) | ____ | ☐ |
| G-034 | Doublon parturiente | Ré-admettre même nom+âge | Confirm natif → 2 dossiers ou refus — traçabilité OK | ____ | ☐ |
| G-035 | Ticket d'admission maternité | Imprimer le ticket | Ticket avec service Gynécologie + statut | ____ | ☐ |
| G-036 | Bracelet parturiente | Bracelet | Identité + dossier + service + allergies | ____ | ☐ |
| G-037 | Statut caisse | Après admission | `waiting_payment` ; notifiée à la caisse | ____ | ☐ |
| G-038 | Urgence sans payer d'avance | Urgence → caisse ne bloque pas la consultation si payée après | Flux standard : caisse → consultation | ____ | ☐ |
| G-039 | Examen direct labo grossesse | Accès direct NFS + test de grossesse | Ordres créés sans frais de consultation ; auto-clôture après exécution | ____ | ☐ |
| G-040 | Échographie directe | Accès direct « Échographie Obstétricale » | Ordre imagerie 250 000 FG, patient externe « prescripteur externe » | ____ | ☐ |
| G-041 | File maternité tri urgences | 3 patientes dont 1 urgence | Urgence en tête, puis chronologique | ____ | ☐ |
| G-042 | Transfert materno-fœtal | Transfert d'une parturiente vers Pédiatrie (néonat) | `waiting_payment` + cible pédiatrie + refacturation | ____ | ☐ |
| G-043 | Hospitalisation maternité | Hospitaliser une prééclampsie | `hospitalized` + `hospitalizedAt` + lit gynéco affectable | ____ | ☐ |
| G-044 | Lit maternité occupé | Grille | Badge rose animé, « Depuis le … » | ____ | ☐ |
| G-045 | Sortie maternité | « Sortir de l'hôpital » + note | `treated` + séjour archivé + lit libéré | ____ | ☐ |
| G-046 | RDV CPN suivante | Planifier « CPN 3 » à J+28 | RDV dans l'agenda avec créateur ; rappel « à venir » | ____ | ☐ |
| G-047 | RDV absent CPN | Marquer la CPN « absent » | Badge « Absent » en historique — 🔧 écart : pas de relance automatique des CPN manquées | ____ | ☐ |
| G-048 | Fusion doublons materno-fœtaux | Fusionner deux dossiers de la même patiente | Parcours complet rattaché ; entrée « Fusion de dossier » | ____ | ☐ |
| G-049 | Document externe | Joindre le carnet de santé scanné (PDF) | Pièce jointe au dossier avec téléchargement | ____ | ☐ |
| G-050 | Confidentialité | La sage-femme d'un autre service ne voit pas les dossiers cardiaques | Cloisonnement : cardiologue bloqué en gynéco (et vice-versa) | ____ | ☐ |

---

## SECTION 3 — Consultations prénatales CPN 1→4 (G-051 → 085)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-051 | Onglet CPN | Sélectionner « Consul. Prénatale (CPN) » | Bloc CPN affiché : typeCpn, DDR, DPA, SA, HU, BCF, MAF, présentation, protéinurie, œdèmes, anémie, vaccins, supplémentation, conseils, écho | ____ | ☐ |
| G-052 | CPN 1 — type | typeCpn = « CPN 1 » | Enregistré ; entrée de type `cpn1` au dossier | ____ | ☐ |
| G-053 | CPN 1 — DDR/DPA | DDR 2026-08-10 → DPA calculée | 🔧 Écart : DPA saisie manuellement, pas calculée depuis la DDR (+280 j) | ____ | ☐ |
| G-054 | CPN 1 — SA | SA = 12 SA | Enregistré | ____ | ☐ |
| G-055 | CPN 1 — HU | HU = 20 cm | Enregistré | ____ | ☐ |
| G-056 | CPN 1 — BCF | BCF = 144 bpm | Enregistré ; hors plage (100–160) visible au dossier | ____ | ☐ |
| G-057 | BCF anormal | BCF = 92 bpm | Enregistré tel quel — 🔧 écart : pas d'alerte automatique BCF < 110 (bradycardie fœtale) | ____ | ☐ |
| G-058 | MAF | « Diminués depuis 24h » | Enregistré — 🔧 écart : pas d'alerte MAF diminués (red flag) | ____ | ☐ |
| G-059 | Présentation | Céphalique / Siège / Transverse | Texte libre enregistré | ____ | ☐ |
| G-060 | Protéinurie | « + » / « ++ » | Enregistré — 🔧 écart : pas d'alerte protéinurie + TA haute (prééclampsie) | ____ | ☐ |
| G-061 | Œdèmes | « Membres inférieurs » | Enregistré | ____ | ☐ |
| G-062 | Anémie CPN | « Hb estimée basse » | Enregistré ; bon NFS prescriptible dans la même consultation | ____ | ☐ |
| G-063 | Vaccins VAT | Champ vaccins = « VAT 1 » | Enregistré — 🔧 écart : pas de calendrier VAT (VAT1→VAT5) calculé comme le PEV enfant | ____ | ☐ |
| G-064 | Supplémentation | « Fer + Acide folique + TPI » | Enregistré | ____ | ☐ |
| G-065 | Prescription fer CPN | Ordonnance « Fer + Acide folique » Qté 60 | Ordre pharmacie au tarif catalogue (60 FG/unité × qté) | ____ | ☐ |
| G-066 | TPI paludisme | Dictée « TPI : 3 doses de Quinine » | 🔧 Écart : TPI = Diazepam? non — le catalogue contient Quinine ; traiter la dose | ____ | ☐ |
| G-067 | Écho CPN | Champ écho = « Biométrie normale » | Enregistré | ____ | ☐ |
| G-068 | Conseils CPN | « Allaitement, hygiène, danger signs » | Enregistré | ____ | ☐ |
| G-069 | CPN2 | typeCpn = « CPN 2 » à 24 SA | Nouvelle entrée au dossier (chronologie) | ____ | ☐ |
| G-070 | CPN3 | typeCpn = « CPN 3 » à 30 SA | Idem ; historique montre CPN1→2→3 | ____ | ☐ |
| G-071 | CPN4+ | « CPN 4 » à 36 SA | Idem — 🔧 écart : pas de verrouillage/relance du calendrier OMS (4+ visites) | ____ | ☐ |
| G-072 | Suite CPN clôturée | Clôturer sans transfert | `treated` ; consultation spécialité enregistrée | ____ | ☐ |
| G-073 | Transfert complication | CPN 3 → transfert « Médecine Générale » pour anémie sévère | Refacturation consultation générale à la caisse | ____ | ☐ |
| G-074 | Hospitalisation CPN | Hospitaliser (prééclampsie légère) | Lit maternité affecté ; sortie → séjour archivé | ____ | ☐ |
| G-075 | Dictée CPN | Dictée « patiente de 28 SA, HU 26, BCF 148, présentation céphalique » | Champs cpn remplis via le schéma dictée cpn (sa, hu, bcf, presentation) | ____ | ☐ |
| G-076 | Dictée orientation CPN | « hospitaliser oui » pendant une CPN | Hospitalisation appliquée à la clôture | ____ | ☐ |
| G-077 | Antécédents obstétricaux | ATCD chirurgicaux « 2 césariennes » | Persistés ; réaffichés aux consultations suivantes | ____ | ☐ |
| G-078 | Âges extrêmes | Patiente 15 ans / 47 ans | Admissions acceptées (vérifier RCP : grossesse adolescente) | ____ | ☐ |
| G-079 | Poids CPN | Poids = 72 kg | Enregistré ; évolution inter-CPN visible dans l'historique | ____ | ☐ |
| G-080 | TA CPN | 110/70 puis 150/100 à la CPN suivante | Enregistrés — 🔧 écart : pas d'alerte TA ≥ 140/90 en grossesse | ____ | ☐ |
| G-081 | CPN bilan complet | Prescrire NFS + groupage + sérologies depuis la CPN | 3 ordres labo payables à la caisse | ____ | ☐ |
| G-082 | Carnet CPN imprimable | Exporter le dossier patient | Toutes les CPN en chronologie + ISO 15189 pour les bilans | ____ | ☐ |
| G-083 | CPN de la patiente référée | Patiente référée sans carnet → CPN 1 | Traçabilité « référée » + CPN 1 enregistrée | ____ | ☐ |
| G-084 | Statut « en consultation » | Sage-femme sélectionne une parturiente | Badge consultation — sans écraser `hospitalized` (garde fix #6 corrigée) | ____ | ☐ |
| G-085 | Reprise CPN traitée | CPN clôturée → ré-admission CPN suivante | Nouvelle consultation sur nouveau passage, historique intact | ____ | ☐ |

---

## SECTION 4 — Suivi de grossesse & complications (G-086 → 115)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-086 | Onglet Suivi | « Suivi de Grossesse » | Mêmes champs que CPN (sa, hu, bcf, maf, presentation, echo…) | ____ | ☐ |
| G-087 | Entrée « Suivi de Grossesse » | Clôturer un suivi | Type `suivi` au dossier | ____ | ☐ |
| G-088 | Prééclampsie | TA 160/110 + protéinurie ++ + œdèmes | Enregistré ; hospitalisation → lit maternité | ____ | ☐ |
| G-089 | Éclampsie (urgence) | Urgence + convulsions | Urgence en tête ; dictée gynéco possible | ____ | ☐ |
| G-090 | Anémie sévère | Hb 6 g/dL (labo) | Résultat au dossier ; transfusion → 🔧 écart : pas d'acte transfusion dédié (passer par soins infirmiers) | ____ | ☐ |
| G-091 | Menace d'avortement | Saignements + douleurs à 10 SA | Diagnostic enregistré ; ordonnance repos | ____ | ☐ |
| G-092 | Grossesse extra-utérine | Douleurs + test de grossesse + | Suspectée ; transfert chirurgie possible | ____ | ☐ |
| G-093 | RPM | « Membranes rompues depuis 6h » à 34 SA | Enregistré ; hospitalisation | ____ | ☐ |
| G-094 | MAP | Contractions + col modifié | Enregistré ; 🔧 écart : pas de champ tocolyse dédié (ordonnance libre) | ____ | ☐ |
| G-095 | Diabète gestationnel | Glycémie à jeun 1,4 g/L (labo) | Résultat au dossier ; suivi diététique en conseils | ____ | ☐ |
| G-096 | Paludisme grave chez la gravidité | Goutte épaisse + / Artésunate | Diagnostic + ordonnance — Artésunate injectable au catalogue (1 500 FG) | ____ | ☐ |
| G-097 | Infection urinaire gravidique | ECBU 🔧 (pas d'ECBU au catalogue labo — bandettes) | 🔧 Écart : analyses « ECBU / Bandette urinaire » absentes du test direct | ____ | ☐ |
| G-098 | Grossesse gémellaire | Écho : « grossesse gémellaire bichoriale » | Texte écho enregistré | ____ | ☐ |
| G-099 | Antécédent de césarienne | ATCD « césarienne 2022 » + grossesse suivie | Utérus cicatriciel noté dans les antécédents | ____ | ☐ |
| G-100 | Mort fœtale in utero | Écho : « absence d'activité cardiaque » | Enregistré ; 🔧 écart : pas de statut dédié (déclaration, psychologue) | ____ | ☐ |
| G-101 | Hydramnios / Oligamnios | Écho : « oligamnios » | Enregistré | ____ | ☐ |
| G-102 | Basse insertion placentaire | Écho 28 SA : « placenta bas inséré » | Enregistré ; surveillance notée en conseils | ____ | ☐ |
| G-103 | Retard de croissance intra-utérin | HU stagnante à 2 CPN | Historique montre la stagnation | ____ | ☐ |
| G-104 | Sérologies grossesse | Prescrire VIH + Syphilis (labo) | Ordres 100 000 FG (tarif bon) ; résultats au dossier | ____ | ☐ |
| G-105 | VIH+ dépisté | Résultat VIH + | Au dossier ; 🔧 écart : pas de circuit PTME dédié (ARV non au catalogue) | ____ | ☐ |
| G-106 | Syphilis + | Résultat + | Au dossier ; traitement 🔧 (Benzathine absente du catalogue) | ____ | ☐ |
| G-107 | Groupage maternel | O Rh− | Au dossier ; gestion Rh 🔧 (pas d'alerte anti-D) | ____ | ☐ |
| G-108 | Hospitalisation de suite | Urgence + hospitaliser | `hospitalized` + lit + séjour | ____ | ☐ |
| G-109 | Sortie améliorée | Sortie avec note « TA stabilisée » | Séjour archivé avec durée + note | ____ | ☐ |
| G-110 | Transfert vers chirurgie | GEU → transfert chirurgie | Refacturation + cible chirurgie | ____ | ☐ |
| G-111 | Évolution inter-consultations | 3 suivis avec SA croissante | Chronologie lisible 12→24→32 SA | ____ | ☐ |
| G-112 | Dictée complication | « prééclampsie, TA 16 sur 10, protéinurie croix croix » | Champs tension + protéines remplis | ____ | ☐ |
| G-113 | Ordonnance grossesse | Paracétamol (antalgique autorisé) | Ordonnance catalogue ; 🔧 écart : pas de liste des contre-indications de grossesse (AINS alerte) | ____ | ☐ |
| G-114 | Allergie + grossesse | Pénicilline allergique + prescrire Amoxicilline | Alerte allergie croisée visible | ____ | ☐ |
| G-115 | Dossier obstétrical complet | Export PDF d'une patiente suivie | CPN + suivis + labo ISO 15189 + ordonnances en un document | ____ | ☐ |

---

## SECTION 5 — Urgences obstétricales (G-116 → 140)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-116 | Métrorragies 3ᵉ trimestre | Urgence + motif | En tête de file ; dossier complet | ____ | ☐ |
| G-117 | Placenta praevia hémorragique | Urgence + hospitalisation immédiate | Lit maternité en < 2 min de clics | ____ | ☐ |
| G-118 | Eclampsie convulsions | Urgence | 🔧 écart : pas de protocole éclampsie (MgSO4 hors catalogue) | ____ | ☐ |
| G-119 | HPP (hémorragie post-partum) | Urgence post-partum | Urgence triée ; soins infirmiers urgents prescriptibles | ____ | ☐ |
| G-120 | Avortement provoqué/incomplet | Urgence | Diagnostic + révision utérine via soins 🔧 (acte dédié absent) | ____ | ☐ |
| G-121 | MAP à 30 SA | Urgence | Hospitalisation ; corticoïdes 🔧 (absents du catalogue) | ____ | ☐ |
| G-122 | RPM à terme | Urgence | Triage + admission salle de naissance 🔧 (pas de « salle de travail » dédiée) | ____ | ☐ |
| G-123 | Présentation du cordon | Urgence extrême | Triée en tête ; 🔧 écart : pas de flag « césarienne d'urgence immédiate » à un clic | ____ | ☐ |
| G-124 | Rupture d'utérus | Urgence + ATCD cicatriciel | Diagnostic + transfert bloc 🔧 (pas d'alerte automatique utérus cicatriciel + travail) | ____ | ☐ |
| G-125 | Traumatisme gravide | Accident de voie publique | Admission + bilans | ____ | ☐ |
| G-126 | Urgence déjà hospitalisée | 2ᵉ urgence pendant hospitalisation | Statut géré : hospitalisée reste dans la file avec badge Xj | ____ | ☐ |
| G-127 | File surchargée | 5 urgences simultanées | Tri stable, aucune perte de dossier | ____ | ☐ |
| G-128 | Priorité conflit | 2 urgences → ordre d'arrivée | Tri par urgence puis arrivée — le plus ancien d'abord | ____ | ☐ |
| G-129 | Consultation urgence complète | Vitals + diagnostic + ordres | Standard : ordonnance/bons créés | ____ | ☐ |
| G-130 | Caissier absent la nuit | Urgence traitée sans paiement | 🔧 écart : pas de mode « urgence = paiement différé » (le flux exige la caisse avant consultation) | ____ | ☐ |
| G-131 | Hospitalisation urgente directe | Hospitaliser à la clôture d'une urgence | Lit + `hospitalizedAt` horodaté | ____ | ☐ |
| G-132 | Sortie contre avis | Note « sortie contre avis médical » | Séjour archivé avec la note | ____ | ☐ |
| G-133 | Décès maternel | 🔧 Écart : pas de gestion du décès (statut dédié, certificat) | À implémenter pour un CHU obstétrique | ____ | ☐ |
| G-134 | Évacuation sanitaire | Transfert inter-établissement | typeAdmission « Transfert inter-établissement » à l'entrée ; sortant 🔧 (pas de lettre d'évacuation imprimable) | ____ | ☐ |
| G-135 | Traçabilité urgences | Chronologie du dossier | Urgence → hospitalisation → sortie archivée | ____ | ☐ |
| G-136 | Notifs inter-postes en garde | Onglet pharmacien ouvert, médecin prescrit | Toast temps réel dans l'onglet pharmacie | ____ | ☐ |
| G-137 | Recherche urgente famille | Ctrl+K par téléphone de l'accompagnante | Patient retrouvé | ____ | ☐ |
| G-138 | Badge urgente visible partout | Fiche Ctrl+K de la parturiente urgente | Statut « En consultation »/« Hospitalisé » temps réel | ____ | ☐ |
| G-139 | Consultation multiple même jour | 2 consultations le même jour sur la même patiente | Deux entrées distinctes à l'historique | ____ | ☐ |
| G-140 | Archive garde de nuit | Exporter la sauvegarde en fin de garde | JSON complet incluant les urgences de la nuit | ____ | ☐ |

---

## SECTION 6 — Travail & accouchement (G-141 → 170)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-141 | Onglet Accouchement | « Accouchement » | Bloc : dateAdmission, motif, membranes, dilatation, hauteur, contractions, bcfInitial, mode, dateNaissance, sexe, poidsNouveauNe, apgar, delivrance, soins | ____ | ☐ |
| G-142 | Admission en travail | dateAdmission + motif « contractions à terme » | Enregistré | ____ | ☐ |
| G-143 | Membranes | Intactes / Rompues | Enregistré | ____ | ☐ |
| G-144 | Dilatation | 4 cm puis 8 cm (2 entrées) | Suivi de la dilatation en chronologie — 🔧 écart : pas de partogramme graphique OMS | ____ | ☐ |
| G-145 | Hauteur utérine travail | HU 32 | Enregistré | ____ | ☐ |
| G-146 | Contractions | « 3/10 min, 45 s » | Enregistré | ____ | ☐ |
| G-147 | BCF initial | 148 bpm | Enregistré | ____ | ☐ |
| G-148 | Mode voie basse | mode = « Voie basse » | Enregistré | ____ | ☐ |
| G-149 | Heure de naissance | dateNaissance « 2026-12-13T03:42 » | Enregistrée | ____ | ☐ |
| G-150 | Sexe nouveau-né | F / M | Enregistré | ____ | ☐ |
| G-151 | Poids de naissance | 3 250 g | Enregistré — 🔧 écart : pas d'alerte faible poids (< 2 500 g) | ____ | ☐ |
| G-152 | Apgar | « 9-10 » | Enregistré | ____ | ☐ |
| G-153 | Apgar bas | « 4-6 » | Enregistré ; 🔧 écart : pas d'alerte réanimation néonatale | ____ | ☐ |
| G-154 | Délivrance | « complète, sans hémorragie » | Enregistrée | ____ | ☐ |
| G-155 | HPP à la délivrance | delivrance « hémorragie 800 ml » | Enregistré ; 🔧 écart : pas d'alerte HPP (oxytocine absente du catalogue) | ____ | ☐ |
| G-156 | Soins au nouveau-né | soins = « séchage, peau à peau, vitamine K » | Enregistrés | ____ | ☐ |
| G-157 | Épisiotomie | 🔧 Écart : pas de champ épisiotomie/déchirure/périnée dans le bloc accouchement (présent en post-partum : perinee) | Noter pour enrichissement | ____ | ☐ |
| G-158 | Clôture accouchement | Clôturer après l'accouchement | Entrée `accouchement` au dossier | ____ | ☐ |
| G-159 | Création du dossier bébé | Admettre « NOUVEAU-NÉ de GO-Alpha » 0 an, service Pédiatrie | Nouveau dossier bébé (flux actuel) ; 🔧 écart : pas de lien automatique mère↔bébé | ____ | ☐ |
| G-160 | Vaccination naissance | PEV bébé : BCG + Polio 0 cochés | Calendrier PEV « ✓ Reçu » | ____ | ☐ |
| G-161 | Poids bébé suivi | Croissance bébé : poids 3 200 g | Entrée croissance | ____ | ☐ |
| G-162 | Hospitalisation bébé | Hospitaliser le nouveau-né (prématuré) | Lit pédiatrie ; mère hospitalisée en parallèle (2 lits distincts) | ____ | ☐ |
| G-163 | Sortie mère+enfant | Sortir mère puis bébé | 2 séjours archivés ; 2 lits libérés | ____ | ☐ |
| G-164 | Césarienne in utero de l'accouchement | mode = « Césarienne urgence » | Enregistré (traçabilité même sans page bloc) | ____ | ☐ |
| G-165 | Jumeaux | 2 admissions bébés même mère | 🔧 écart : pas de gestion gémellité (lien 2 bébés) | ____ | ☐ |
| G-166 | Mort-né | mode « voie basse », poids 0, Apgar 0 | Enregistré ; 🔧 écart : pas de statut déclaration décès | ____ | ☐ |
| G-167 | Dictée accouchement | « dilatation 8, membranes rompues, BCF 150 » | Champs dilatation/membranes/bcfInitial remplis | ____ | ☐ |
| G-168 | Accouchement d'une référée | Patiente référée → travail → accouchement | Traçabilité complète référée→accouchement | ____ | ☐ |
| G-169 | Facturation accouchement | Caissier encaisse les actes | 🔧 écart : pas de « forfait accouchement » (actes séparés) | ____ | ☐ |
| G-170 | Statistiques accouchements | Dashboard épidémio | 🔧 écart : pas de compteur « accouchements du mois » / taux de césarienne | ____ | ☐ |

---

## SECTION 7 — Césarienne & bloc opératoire (G-171 → 185)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-171 | Décision césarienne | Accouchement mode « Césarienne programmée » | Tracé dans la consultation | ____ | ☐ |
| G-172 | Césarienne urgence | mode « Césarienne Urgence » + hospitaliser | Hospitalisation immédiate, lit maternité | ____ | ☐ |
| G-173 | Pré-op | Soins infirmiers « préparation opératoire, rasa » | Ordre nursing créé et exécutable | ____ | ☐ |
| G-174 | Bilan pré-césarienne | NFS + groupage + test de grossesse | Bons labo payés et exécutés | ____ | ☐ |
| G-175 | Anesthésiste | 🔧 Écart : pas de rôle anesthésiste ni de fiche ASA | À implémenter si bloc réel | ____ | ☐ |
| G-176 | Intervention au bloc | 🔧 Écart : pas de page bloc opératoire (planning, dossier op) | Le module `bloc` n'a pas de page dédiée | ____ | ☐ |
| G-177 | Traçabilité opératoire | 🔧 Écart : pas de champ « opérateur / assistant / anesthésiste / compte-rendu op » | À ajouter | ____ | ☐ |
| G-178 | Post-op immédiat | Soins infirmiers « surveillance post-op » | Exécutable par l'infirmier | ____ | ☐ |
| G-179 | Antibiothérapie post-op | Ordonnance Amoxicilline 1g Qté 20 | Ordonnance + délivrance + décrément stock | ____ | ☐ |
| G-180 | Sortie post-césarienne J4 | Sortie avec note « cicatrice propre » | Séjour 4 jours archivé (durée calculée) | ____ | ☐ |
| G-181 | Ligation tubaire | PF methodeChoisie « Ligation tubaire post-partum » | Tracé en PF ; 🔧 écart : pas d'acte chirurgie dédié | ____ | ☐ |
| G-182 | Double utérus cicatriciel | ATCD 2 césariennes + hospitalisation | Antécédents visibles au dossier | ____ | ☐ |
| G-183 | Dossier op imprimable | Export PDF | 🔧 écart : pas de « compte-rendu opératoire » dans le PDF | ____ | ☐ |
| G-184 | Lit réanimation | Admission en réanimation (prééclampsie sévère) | Lit `lit_reanimation` affectable | ____ | ☐ |
| G-185 | Facturation césarienne | Caissier : consultation + nursing + ordonnances | Paiement multi-actes en 1 opération | ____ | ☐ |

---

## SECTION 8 — Post-partum & suites de couches (G-186 → 205)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-186 | Onglet Post-partum | « Post-partum » | Bloc : involution, lochies, cicatrice, périnée, allaitement, contraception | ____ | ☐ |
| G-187 | Involution utérine | « Utérus sous-ombilical, involué » | Enregistré | ____ | ☐ |
| G-188 | Lochies normales | « Lochies rouges, modérées » | Enregistrées | ____ | ☐ |
| G-189 | Lochies fétides | « Fétides + fièvre » | Enregistrées ; endométrite suspectée — 🔧 écart : pas d'alerte infection puerpérale | ____ | ☐ |
| G-190 | Cicatrice opératoire | « Cicatrice sous-ombilicale propre » | Enregistrée | ____ | ☐ |
| G-191 | Périnée | « Périnée intact / épisiotomie J2 » | Enregistré | ____ | ☐ |
| G-192 | Allaitement exclusif | « Exclusif, bonne prise » | Enregistré | ____ | ☐ |
| G-193 | Allaitement mixte | « Mixte — raisons » | Enregistré ; conseils | ____ | ☐ |
| G-194 | Contraception post-partum | contraception = « Planification à J40 » | Enregistrée ; orientation PF | ____ | ☐ |
| G-195 | CPoN J6 | Ré-admission post-partum J6 | Entrée post-partum au dossier | ____ | ☐ |
| G-196 | Dépression post-partum | Diagnostic « dépression post-partum » | 🔧 écart : pas de parcours santé mentale (référencement) | ____ | ☐ |
| G-197 | HPP tardive | Urgence J10 + métrorragies | Urgence triée ; hospitalisation | ____ | ☐ |
| G-198 | Mastite | « Douleur + rougeur sein droit » | Diagnostic ; ordonnance Amoxicilline | ____ | ☐ |
| G-199 | Sortie après CPoN | Clôturer | `treated` ; chronologie complète accouchement→CPoN | ____ | ☐ |
| G-200 | Dictée post-partum | « lochies fétides, involution correcte, allaitement exclusif » | Champs remplis via le schéma postpartum | ____ | ☐ |
| G-201 | Suivi bébé parallèle | Pédiatrie : croissance J6 | Les deux dossiers avancent en parallèle | ____ | ☐ |
| G-202 | Vitamine A mère | 🔧 Écart : vitamine A post-partum (200 000 UI) au catalogue enfant mais pas de ligne « supplément post-partum » | Utiliser Vitamine A 200000 UI | ____ | ☐ |
| G-203 | Fer post-partum | Ordonnance Fer + Acide folique Qté 30 | Ordre + délivrance | ____ | ☐ |
| G-204 | Assurance post-partum | Paiement couverture SAHAM 70 % | Sinistre imprimable | ____ | ☐ |
| G-205 | Historique obstétrical long | 4 passages (accouchement, CPoN, PF, gynéco) | Chronologie lisible et typée | ____ | ☐ |

---

## SECTION 9 — Nouveau-né & néonatologie (G-206 → 230)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-206 | Onglet Néonat (pédiatrie) | « Évaluation Néonatale » | Bloc : ATCD maternels, sérologies, déroulement grossesse, mode accouchement, liquide amniotique, etc. | ____ | ☐ |
| G-207 | ATCD maternels | « Primipare, TA normale » | Enregistré | ____ | ☐ |
| G-208 | Sérologies maternelles | « VIH−, AgHBs−, O+ » | Enregistrées | ____ | ☐ |
| G-209 | Déroulement grossesse | « Suivi régulier (3 CPN) » | Enregistré | ____ | ☐ |
| G-210 | Mode d'accouchement bébé | 4 options (VB spontanée/instrumentale, césarienne urgence/programmée) | Sélection enregistrée | ____ | ☐ |
| G-211 | Liquide amniotique | Clair / Teinté méconial / Purulent / Hémorragique | Enregistré ; 🔧 écart : pas d'alerte méconium | ____ | ☐ |
| G-212 | Prématuré | Bébé 32 SA, 1 800 g | Dossier + hospitalisation pédiatrie | ____ | ☐ |
| G-213 | Couveuse / soins | 🔧 Écart : pas de suivi incubateur (température, t°, poids quotidien) — utiliser croissance + nursing | ___ | ☐ |
| G-214 | Ictère néonatal | Diagnostic ; 🔧 écart : pas de photothérapie/acte dédié, pas de bilirubine au labo | ___ | ☐ |
| G-215 | PEV naissance | BCG & Polio 0 cochés | « ✓ Reçu » au calendrier PEV | ____ | ☐ |
| G-216 | Vitamine A / Vit K bébé | Ordonnance Vitamine K 🔧 (absente du catalogue — Vitamine A présente) | Noter l'écart catalogue | ____ | ☐ |
| G-217 | Allaitement suivi | Croissance + conseils | Traçabilité | ____ | ☐ |
| G-218 | Poids quotidien bébé | 3 entrées croissance J1/J2/J3 | Courbe de poids dans la chronologie | ____ | ☐ |
| G-219 | Infection néonatale | « Fièvre + refus de têter » | Diagnostic + hospitalisation + antibio 🔧 (posologie libre) | ____ | ☐ |
| G-220 | Transport néonatal | Transfert bébé vers structure tierce | 🔧 écart : pas de lettre de transfert imprimable | ____ | ☐ |
| G-221 | Bracelet bébé | Bracelet du dossier bébé | Identité + dossier + service pédiatrie | ____ | ☐ |
| G-222 | Lien mère-bébé | 🔧 Écart : aucun lien parent-enfant dans le modèle de données (motherName textuel seulement) | Recommandation : champ `linkedPatientId` | ____ | ☐ |
| G-223 | Bébé de mère VIH+ | Sérologies maternelles + | Traçabilité PTME 🔧 (pas de protocole dédié) | ____ | ☐ |
| G-224 | Gémellité | 🔧 Écart : 2 dossiers bébés sans lien « jumeau de » | ___ | ☐ |
| G-225 | Sortie bébé à J3 | Clôture pédiatrie + sortie | `treated` + lit pédiatrie libéré | ____ | ☐ |
| G-226 | BCF/APGAR visibles | Dossier bébé + dossier mère | Apgar sur le dossier mère (accouchement) ; état néonatal sur le dossier bébé | ____ | ☐ |
| G-227 | Dictée néonat | « Apgar 8-9, liquide clair, césarienne programmée » | Champs néonat remplis | ____ | ☐ |
| G-228 | Écho crânienne bébé | Prescription imagerie bébé | Ordre 250k ; compte-rendu archivé | ____ | ☐ |
| G-229 | Vaccination BCG retard | BCG non coché à J7 | Calendrier PEV « ⚠ En retard » | ____ | ☐ |
| G-230 | Dossier néonatal complet | Export PDF bébé | Néonat + PEV + croissance + labo | ____ | ☐ |

---

## SECTION 10 — Planification familiale & contraception (G-231 → 250)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-231 | Onglet PF | « Planification Familiale (PF) » | Bloc : desirDEnfant, methodeAnterieure, methodeChoisie, prescriptions | ____ | ☐ |
| G-232 | Désir d'enfant | « Espacement 3 ans » | Enregistré | ____ | ☐ |
| G-233 | Méthode antérieure | « Pilule combinée » | Enregistrée | ____ | ☐ |
| G-234 | Choix pilule | methodeChoisie « Pilule combinée » | Enregistrée ; ordonnance 🔧 (contraceptifs absents du catalogue — prescription libre) | ____ | ☐ |
| G-235 | Choix DIU | « DIU cuivre » | Enregistrée ; 🔧 écart : pas d'acte pose DIU (nursing générique) | ____ | ☐ |
| G-236 | Choix implant | « Implant 3 ans » | Enregistrée ; 🔧 écart : acte pose implant absent | ____ | ☐ |
| G-237 | Injectable | « Dexpédra 3 mois » | Enregistrée ; 🔧 écart : injectables absentes du catalogue | ____ | ☐ |
| G-238 | Préservatifs | Ordonnance | 🔧 écart : préservatifs absents du catalogue pharmacie | ____ | ☐ |
| G-239 | Contraception d'urgence | Consultation gynéco + méthode | 🔧 écart : levonorgestrel absent du catalogue | ____ | ☐ |
| G-240 | Ligation tubaire | « Ligation tubaire » | Enregistrée ; 🔧 écart : consentement opératoire absent | ____ | ☐ |
| G-241 | Vasectomie (couple) | 🔧 Écart : pas de prise en charge du conjoint dans la PF | À noter | ____ | ☐ |
| G-242 | Contre-indication | Tabagique 40 ans + pilule œstroprogestative | 🔧 écart : pas d'alerte contre-indication (HTA + pilule) | ____ | ☐ |
| G-243 | Rappel Injectable | RDV J+90 planifié | RDV dans l'agenda | ____ | ☐ |
| G-244 | Changement de méthode | Antérieure « DIU » → choisie « Implant » | Les deux champs persistés | ____ | ☐ |
| G-245 | Abandon méthode | « Méthode abandonnée — effets secondaires » | Enregistré en methodeAnterieure | ____ | ☐ |
| G-246 | PF post-avortement | Situation post-partum/avortement + PF | Consultation cohérente | ____ | ☐ |
| G-247 | Dictée PF | « désir espacement, choisit implant » | Champs desir + methode remplis | ____ | ☐ |
| G-248 | Stock contraceptifs | 🔧 Écart : le stock pharmacie par défaut ne contient aucune méthode contraceptive | Enrichir le catalogue | ____ | ☐ |
| G-249 | Confidentialité PF | La PF est visible dans l'historique standard | 🔧 écart : pas de flag « consultation confidentielle » (adolescentes) | ____ | ☐ |
| G-250 | Suivi PF long | 3 consultations PF (choix → suivi → maintien) | Chronologie typée lisible | ____ | ☐ |

---

## SECTION 11 — Gynécologie générale (G-251 → 270)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-251 | Onglet Gynécologie | « Gynécologie » | Bloc : douleurs, saignements, troubles du cycle, speculum, TV, mammaire | ____ | ☐ |
| G-252 | Douleurs pelviennes | « Douleurs latéralisées gauche » | Enregistrées | ____ | ☐ |
| G-253 | Saignements | « Métrorragies intercurrentes » | Enregistrées | ____ | ☐ |
| G-254 | Troubles du cycle | « Aménorrhée secondaire 3 mois » | Enregistrés | ____ | ☐ |
| G-255 | Examen au spéculum | « Col sain, pertes blanches » | Enregistré | ____ | ☐ |
| G-256 | Toucher vaginal | « Utérus antéfléchi, mobile » | Enregistré | ____ | ☐ |
| G-257 | Examen mammaire | « Seins sains, pas de nodule » | Enregistré | ____ | ☐ |
| G-258 | Frottis | mammaire/frottis + 🔧 écart : frottis n'est pas un examen labo au catalogue | Noter | ____ | ☐ |
| G-259 | Myome utérin | Diagnostic + écho | Écho ordonnée, CR archivé | ____ | ☐ |
| G-260 | Kyste ovarien | Diagnostic + écho pelvienne | Traçabilité complète | ____ | ☐ |
| G-261 | IST | Diagnostic + prescrire (syphilis/VIH labo) | Bilans au dossier ; 🔧 écart : traitement IST (Cotrimoxazole absent du catalogue) | ____ | ☐ |
| G-262 | Partenaire IST | 🔧 Écart : pas de notion de notification/partenaire | À noter | ____ | ☐ |
| G-263 | Ménopause | Diagnostic + conseils | Enregistré | ____ | ☐ |
| G-264 | Dysménorrhée | Diagnostic + antispasmodique 🔧 ( catalogue limité : Diclofénac) | Ordonnance | ____ | ☐ |
| G-265 | Fibrome hémorragique | Anémie + myome | Transfert général pour prise en charge | ____ | ☐ |
| G-266 | Bilan infertilité | Situation « Infertilité » + bilans couple | 🔧 écart : pas de bilan sperme (examen absent du labo) | ____ | ☐ |
| G-267 | Courbe de température | 🔧 Écart : pas de graphique de courbe thermique | ___ | ☐ |
| G-268 | Test de grossesse gynéco | Prescrire « Test de Grossesse (β-HCG) » | Ordre labo ; résultat au dossier | ____ | ☐ |
| G-269 | Résumé gynéco imprimable | Export PDF | Consultations gynéco + examens en chronologie | ____ | ☐ |
| G-270 | Médecin homme/femme sage-femme | Rôles multiples sur le même dossier | Badge médecin assigné (`assignedDoctorId`) — un seul « en consultation » actif | ____ | ☐ |

---

## SECTION 12 — Laboratoire de maternité (G-271 → 280)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-271 | NFS gravidique | NFS 9,8 g/dL | Résultat + référence au dossier | ____ | ☐ |
| G-272 | Groupe sanguin + Rh | « O Rh− » | Au dossier maternel — 🔧 écart : pas d'alerte Rh− (anti-D) | ____ | ☐ |
| G-273 | Test de grossesse β-HCG | Positif | Au dossier | ____ | ☐ |
| G-274 | Syphilis (TPHA/VDRL) | 🔧 Écart : test « Sérologie VIH » présent, TPHA/VDRL absent de la liste | Enrichir DIRECT_LAB_TESTS | ____ | ☐ |
| G-275 | Sérologie VIH | Négatif | Au dossier | ____ | ☐ |
| G-276 | Glycémie gravidique | 1,40 g/L | Au dossier ; flag « haut » | ____ | ☐ |
| G-277 | Protéinurie / bandette | 🔧 Écart : pas de test urinaire au catalogue (protéinurie = champ CPN texte) | ___ | ☐ |
| G-278 | Hb sévère | 6,2 g/dL | Flag bas visible ; transfert général possible | ____ | ☐ |
| G-279 | Bilan pré-césarienne complet | NFS + groupage en 1 bon puis exécution | Ordre groupé tarif unique 100 000 FG | ____ | ☐ |
| G-280 | Résultats imprimables ISO | Export dossier mère | Tableau ISO 15189 complet | ____ | ☐ |

---

## SECTION 13 — Imagerie obstétricale (G-281 → 286)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-281 | Écho de datation | Prescription « Échographie Obstétricale » | Ordre 250 000 FG | ____ | ☐ |
| G-282 | CR datation | « LCC 63 mm → 12 SA 4 j » | Archivé au dossier maternel | ____ | ☐ |
| G-283 | Écho morphologique 22 SA | CR complet | Chronologie + PDF | ____ | ☐ |
| G-284 | Écho de croissance 34 SA | CR « biométrie harmonieuse » | Archivé | ____ | ☐ |
| G-285 | Écho pelvienne gynéco | Kyste 5 cm | CR au dossier | ____ | ☐ |
| G-286 | Modalités disponibles | RX / Écho / TDM / IRM | 4 modalités dans la prescription | ____ | ☐ |

---

## SECTION 14 — Pharmacie de maternité (G-287 → 292)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-287 | Fer + Acide folique | Délivrance Qté 60 | Décrément stock | ____ | ☐ |
| G-288 | Vitamine A | Délivrance | Décrément | ____ | ☐ |
| G-289 | 🔧 Ocytocine / MgSO4 / Misoprostol | Urgences — absents du catalogue | **Enrichir DRUG_CATALOG** (indispensables maternité) | ____ | ☐ |
| G-290 | 🔧 Contraceptifs | Pilule/implant/injectable absents | **Enrichir le catalogue PF** | ____ | ☐ |
| G-291 | 🔧 ARV / Benzathine | PTME/IST absents | **Enrichir** | ____ | ☐ |
| G-292 | Alerte rupture en garde | Stock SRO à 0 | Alerte visible ; commande fournisseur possible | ____ | ☐ |

---

## SECTION 15 — Facturation & statistiques GO (G-293 → 296)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-293 | Forfaits obstétricaux | 🔧 Écart : pas de forfait CPN/accouchement/césarienne (facturation à l'acte) | Ajouter des forfaits au catalogue | ____ | ☐ |
| G-294 | Assurance maternité | Sinistre sur frais accouchement | Document imprimable | ____ | ☐ |
| G-295 | 🔧 Statistiques GO | Accouchements/mois, taux de césarienne, couverture CPN4, VAT | Ajouter une section « Maternité » au dashboard épidémio | ____ | ☐ |
| G-296 | Recettes maternité | Paiements de la journée | Cohérence finance/caisse | ____ | ☐ |

---

## SECTION 16 — Traçabilité & sécurité (G-297 → 300)

| N° | Cas de figure | Étapes | Résultat attendu | Obs. | O/N |
|---|---|---|---|---|---|
| G-297 | Dossier obstétrical chronologique | Une patiente : CPN→complication→accouchement→CPoN→PF | Chronologie typée lisible (cpn1, suivi, accouchement, etc.) | ____ | ☐ |
| G-298 | Confidentialité & RBAC | Réceptionniste ne voit pas les consultations ; technicien labo non plus | RBAC strict (routes bloquées) ; 🔧 écart : pas de masquage des données sensibles par rôle | ____ | ☐ |
| G-299 | Sauvegarde/restauration maternité | Export → restauration sur un autre poste | Dossiers mères+bébés complets | ____ | ☐ |
| G-300 | Audit trail immuable | Les consultations clôturées ne sont pas éditables | Immuabilité respectée (corriger une erreur = nouvelle entrée) | ____ | ☐ |

---

## 🔧 SYNTHÈSE DES ÉCARTS IDENTIFIÉS (à implémenter pour une maternité au complet)

| Priorité | Écart | Scénarios |
|---|---|---|
| 🔴 Critique | Catalogue pharmacie : Ocytocine, MgSO4, Misoprostol, corticoïdes, ARV, Benzathine, contraceptifs | SC 118, G-121, G-289→291 |
| 🔴 Critique | Lien automatique mère ↔ nouveau-né (linkedPatientId) | SC 159, G-222, G-224 |
| 🔴 Critique | Statut « décès maternel / mort-né » + certificats | SC 133, G-166 |
| 🟠 Majeur | Alertes cliniques : BCF < 110, TA ≥ 140/90, protéinurie, HPP, poids naissance < 2 500 g, utérus cicatriciel + travail | SC 057, G-080, G-060, G-155, G-151, G-124 |
| ✅ CORRIGÉ | Partogramme OMS graphique (SVG, ligne d'alerte progression < 1 cm/h) | G-144 |
| ✅ CORRIGÉ | Calendrier VAT 1→5 cliquable au dossier maternel (immunité à vie après 5 doses) | G-063 |
| 🟠 Majeur | Forfaits obstétricaux (CPN, accouchement VB, césarienne) + paiement différé urgences | SC 169, G-130, G-293 |
| ✅ CORRIGÉ | Calcul automatique DPA (+280 j) et SA depuis la DDR | G-053 |
| 🟡 Mineur | Champs marital / épisiotomie / notification du partenaire / courbe thermique / Frottis & TPHA au labo | SC 031, G-157, G-262, G-267, G-258, G-274 |
| 🟡 Mineur | Page bloc opératoire + compte-rendu opératoire imprimable | SC 176, G-177, G-183 |

*Grille GO générée le 2026-12-13 — alignée sur le code au commit `c27cd55`.*
