# 🏥✨ HOSPITALIS MATERNITÉ — Grille NIV.2 : 300 scénarios « logiciels les plus complets »

> Grille construite en confrontant l'application aux **référentiels et logiciels obstétricaux
> les plus complets existants** : **OpenMRS** (Programs = épisodes de grossesse, partogramme
> électronique), **DHIS2** (rapportage agrégé HMIS), **WHO ANC 2016** (modèle 8 contacts à
> 12/20/26/30/34/36/38/40 SA), **Partogramme OMS**, **Classification de Robson**, **Score de
> Bishop**, **Ballard / Silverman / LATCH / Kangaroo**, **PTME**, **MDSR** (revue des décès
> maternels), **checklist OMS de sécurité chirurgicale**, codification **ICD-10** (chapitre
> O00-O99 / P00-P96) et **LOINC**.
>
> Légende : ✅ l'app couvre déjà · 🔧 **écart** : capacité présente dans les HIS les plus
> complets, absente de l'app · chaque écart est un chantier priorisé.

---

## Feuille de score

| Section | Plage | ✅ | 🔧 |
|---|---|---|---|
| 1. Identité patient & épisodes de grossesse (MPI) | G2-001 → 020 | | |
| 2. ANC OMS 2016 — modèle 8 contacts | G2-021 → 055 | | |
| 3. Préventions & interventions ANC | G2-056 → 085 | | |
| 4. Antécédents obstétricaux structurés & risque | G2-086 → 105 | | |
| 5. Échographie obstétricale structurée | G2-106 → 125 | | |
| 6. Partogramme OMS complet | G2-126 → 160 | | |
| 7. Score de Bishop & déclenchement | G2-161 → 170 | | |
| 8. Protocoles d'urgence obstétricale | G2-171 → 185 | | |
| 9. Bloc : checklist OMS + banque de sang | G2-186 → 200 | | |
| 10. Néonat avancée | G2-201 → 225 | | |
| 11. PTME complète | G2-226 → 240 | | |
| 12. SGBV / violences sexuelles | G2-241 → 250 | | |
| 13. PF avancée | G2-251 → 262 | | |
| 14. Infertilité complète | G2-263 → 275 | | |
| 15. Oncologie gynécologique | G2-276 → 285 | | |
| 16. Codification ICD-10/LOINC, certificats, HMIS, MDSR | G2-286 → 300 | | |
| **TOTAL** | **300** | | |

---

## SECTION 1 — Identité patient & épisodes de grossesse (MPI — modèle OpenMRS Programs)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-001 | Patient = Personne ≠ Visite | 🔧 Séparer Personne (MRN permanent) des Visites (encounters) | Une identité unique ; chaque grossesse = un **Program/Épisode** | ____ | ☐ |
| G2-002 | Détection de doublons floue | 🔧 Fuzzy matching (nom phonétique + âge ±2 + quartier) à l'admission | Alerte « doublon probable » avec score de confiance | ____ | ☐ |
| G2-003 | Fusion conservant l'ID le plus ancien | 🔧 La fusion conserve le MRN le plus ancien (pas celui choisi à l'aveugle) | Historique des MRN fusionnés conservé (aliasing) | ____ | ☐ |
| G2-004 | Numéro de dossier national | 🔧 Champ MRN externe (carnet de santé papier) réconcilié | Recherche par numéro de carnet | ____ | ☐ |
| G2-005 | Épisode « grossesse » ouvert à CPN1 | 🔧 La grossesse devient un objet daté (DPA, issue) | Tous les CPN/échés/accouchement rattachés à l'épisode | ____ | ☐ |
| G2-006 | Clôture d'épisode avec issue | 🔧 Issue de grossesse : accouchement, avortement, GEU, mort fœtale, transfert | L'épisode se clôt automatiquement à l'accouchement | ____ | ☐ |
| G2-007 | Grossesses successives | 🔧 Historique des épisodes de la personne | Vue « grossesse 1, 2, 3… » avec issues | ____ | ☐ |
| G2-008 | Lien mère-enfant par épisode | 🔧 L'accouchement crée automatiquement les dossiers enfants liés à l'épisode | Bébés rattachés à la grossesse (pas seulement à la personne) | ____ | ☐ |
| G2-009 | Gémellité : ordre de naissance | 🔧 Champ birth order (1er/2e jumeau) + chorionicité | Distinction J1/J2 partout | ____ | ☐ |
| G2-010 | Transfert de dossier entre établissements | 🔧 Export/import du dossier de maternité complet (standard ouvert) | Reprise de suivi sans ressaisie | ____ | ☐ |
| G2-011 | Identité incertaine (urgence) | 🔧 Admission «identité provisoire» + complétion ultérieure sans duplication | Merge contrôlé après identification | ____ | ☐ |
| G2-012 | Consentement de soin | 🔧 Trace du consentement par acte (césarienne, transfusion, ligation) | Document daté + signataire | ____ | ☐ |
| G2-013 | Mineure / adolescente | 🔧 Statut mineur + tuteur légal + règles de confidentialité renforcées | Accès aux données restreint selon rôle | ____ | ☐ |
| G2-014 | Confidentialité par marquage | 🔧 Flag « dossier confidentiel » (adolescente, SGBV) — masquage aux rôles non autorisés | Journal des accès au dossier confidentiel | ____ | ☐ |
| G2-015 | Langue / niveau d'éducation | 🔧 Champs socio-démographiques complets (utilisé pour les conseils) | Affichés aux CPN | ____ | ☐ |
| G2-016 | Téléphone relais | 🔧 Deux numéros (propre + relais) avec consentement de contact | Appel de rappel CPN possible via relais | ____ | ☐ |
| G2-017 | Suivi communautaire | 🔧 Affectation à un agent de santé communautaire (ASC) pour relance | Liste ASC + patients à relancer | ____ | ☐ |
| G2-018 | Profession à risque | 🔧 Champ occupation avec alertes métier (portefaix, agriculture) | Conseils adaptés | ____ | ☐ |
| G2-019 | Historique des modifications | 🔧 Chaque champ modifié garde l'ancienne valeur (audit par champ, pas seulement par action) | Diff visible pour les données cliniques | ____ | ☐ |
| G2-020 | Suppression légitime | 🔧 Droit à l'effacement RGPD-like : purge contrôlée sous double authentification | Traçabilité de la purge sans contenu | ____ | ☐ |

---

## SECTION 2 — ANC OMS 2016 : modèle 8 contacts (G2-021 → 055)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-021 | Calendrier des 8 contacts | 🔧 Contacts recommandés à 12, 20, 26, 30, 34, 36, 38, 40 SA | Le calendrier personnel est calculé à la CPN1 | ____ | ☐ |
| G2-022 | Contact 1 < 12 SA | 🔧 Toute CPN1 doit être avant 12 SA | Alerte si CPN1 tardive + comptage « CPN1 précoce » | ____ | ☐ |
| G2-023 | Contact à risque supplémentaire | 🔧 Contacts additionnels automatiques si facteur de risque (HTA, anémie…) | Calendrier ajusté dynamiquement | ____ | ☐ |
| G2-024 | Retard de contact | 🔧 Contact non honoré à SA+2 sem → liste « perdues de vue » | Relance ASC + badge de retard | ____ | ☐ |
| G2-025 | Recall automatique | 🔧 Génération du RDV du contact suivant à chaque CPN | Date du contact suivant pré-calculée selon le calendrier | ____ | ☐ |
| G2-026 | Checklist par contact | 🔧 Contenu normatif par contact (ex : contact 3 = TIAC + Hb + ASA) | Checklist affichée à la CPN correspondante | ____ | ☐ |
| G2-027 | Éducation aux signes de danger | 🔧 Champ « éducation signes de danger » à CHAQUE contact | Comptage pour l'indicateur ANC | ____ | ☐ |
| G2-028 | Plan de naissance | 🔧 Document « plan de naissance » dès CPN2 (lieu, transport, accompagnant, donneur de sang) | Plan éditable/imprimable, revu à chaque contact | ____ | ☐ |
| G2-029 | Préparation du donneur de sang | 🔧 Identification d'un donneur potentiel (partenaire/famille) au plan de naissance | Groupe du donneur enregistré | ____ | ☐ |
| G2-030 | Mesures : poids, TA, HU à chaque contact | 🔧 Série chronologique graphée (courbe de poids, courbe HU vs âge) | Graphiques de tendance | ____ | ☐ |
| G2-031 | Test de grossesse confirmé | 🔧 La confirmation β-HCG ouvre l'épisode | Traçabilité du test d'entrée | ____ | ☐ |
| G2-032 | DDR incertaine | 🔧 Mode « DPA par écho de datation » prioritaire si DDR inconnue | Source de la DPA tracée (DDR vs écho) | ____ | ☐ |
| G2-033 | Divergence DDR/écho > 7 j | 🔧 Alerte divergence → DPA corrigée par l'écho | Historique des corrections de DPA | ____ | ☐ |
| G2-034 | SA calculée automatiquement partout | 🔧 SA dérivée à chaque contact (déjà partiellement implémenté) | SA affichée et archivée à chaque CPN | ____ | ☐ |
| G2-035 | Grossesse multiple → calendrier renforcé | 🔧 Gémellaire : contacts plus fréquents à partir de 28 SA | Calendrier adapté | ____ | ☐ |
| G2-036 | Adolescentes : contacts ciblés | 🔧 Recommandations spécifiques < 19 ans (anémie, prééclampsie) | Facteurs de risque adolescents cochés | ____ | ☐ |
| G2-037 | TAS — thérapie antirétrovirale? | 🔧 TSA = Travail en Salaire… non : TAS = Test Antigénique Sphère… — ici : **TAS = Traitement AntiSyphilitique** (Benzathine 3 doses) | Calendrier TAS suivi comme le VAT | ____ | ☐ |
| G2-038 | Dépistage anémie par jugement clinique | 🔧 Champs anémie clinique (paumes/palais) + Hb de confirmation | Croisement clinique/lab | ____ | ☐ |
| G2-039 | Statut vaccinal complet | 🔧 VAT + TAS + COVID/autres selon contexte | Un seul écran « immunisations de la mère » | ____ | ☐ |
| G2-040 | Nutrition & micronutriments | 🔧 Conseils nutritionnels structurés + supplémentation (fer/folates déjà au catalogue) | Dose prescrite + adherence | ____ | ☐ |
| G2-041 | Activité physique | 🔧 Conseils activité physique par contact (WHO 2016) | Traçabilité | ____ | ☐ |
| G2-042 | Consommation substances | 🔧 Tabac/alcool/stupéfiants — dépistage par contact | Alertes + conseils | ____ | ☐ |
| G2-043 | Violence conjugale — dépistage | 🔧 Question de dépistage discret à 2 contacts | Référencement SGBV (cf. §12) | ____ | ☐ |
| G2-044 | Santé mentale maternelle | 🔧 Dépistage dépression (WHO SRQ-20 simplifié) en post-partum | Score enregistré + référencement | ____ | ☐ |
| G2-045 | Bilan complet CPN1 | 🔧 Bundle CPN1 : GSS, Hb, syphilis, VIH, groupe, protéinurie — une seule action « lancer le bundle » | Les 6 ordres créés en un clic | ____ | ☐ |
| G2-046 | Résultats du bundle re-liés au contact | 🔧 Les résultats s'affichent dans la CPN suivante automatiquement | Rappel des résultats à l'interprétation | ____ | ☐ |
| G2-047 | Prise en charge des symptômes courants | 🔧 Nausées, pyrosis, lombalgie : protocoles WHO 2016 en conseils pré-rédigés | Conseils insérés en un clic | ____ | ☐ |
| G2-048 | Mise à jour du carnet papier | 🔧 Impression d'un résumé de contact pour le carnet papier de la patiente | Format carnet compatible | ____ | ☐ |
| G2-049 | Interop DHIS2 | 🔧 Export mensuel des indicateurs ANC (ANC1, ANC4, ANC8) au format DHIS2 | Fichier agrégé prêt | ____ | ☐ |
| G2-050 | Échographie de datation offerte | 🔧 Si DDR incertaine → prescription écho de datation générée | Lien direct vers l'ordre | ____ | ☐ |
| G2-051 | Prochaine CPN selon SA réelle | 🔧 Le RDV suivant se calcule depuis la SA réelle (pas un gabarit fixe) | Dates précises du modèle 8 contacts | ____ | ☐ |
| G2-052 | Double grossesse non documentée | 🔧 Si gémellaire détectée à l'écho → champs spécifiques ouverts | chorionicité, présentations ×2 | ____ | ☐ |
| G2-053 | Consultations à distance (téléphone) | 🔧 Contact téléphonique tracé comme contact « virtuel » | Compté différemment dans les indicateurs | ____ | ☐ |
| G2-054 | Recherche d'un contact par SA | 🔧 Filtrer l'historique obstétrical par SA | Navigation rapide du suivi | ____ | ☐ |
| G2-055 | Compteur de contacts vs norme | 🔧 Indicateur par patiente : « X/8 contacts » | Vue dans la fiche et le tableau de bord maternité | ____ | ☐ |

---

## SECTION 3 — Préventions & interventions ANC (G2-056 → 085)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-056 | TPI-TPlamud (IPTp-SP) doses 1→3+ | 🔧 Compteur de doses TPI (SP) — doses 1 à 3 minimum, espacées ≥ 1 mois | Grille de doses comme le VAT | ____ | ☐ |
| G2-057 | TPI : intervalle < 1 mois bloqué | 🔧 Deux doses TPI espacées de moins de 28 j → blocage | Raison clinique exigée pour exception | ____ | ☐ |
| G2-058 | LLIN distribué | 🔧 Champ « moustiquaire imprégnée remise » | Indicateur LLIN pour HMIS | ____ | ☐ |
| G2-059 | Fer/folates : adherence | 🔧 Suivi d'observance (bonne/irrégulière/arrêtée + raison) | Indicateur d'observance | ____ | ☐ |
| G2-060 | Calcium haute dose (prééclampsie) | 🔧 Recommandation calcium 1,5-2 g/j si apport faible | Prescription calcium au catalogue | ____ | ☐ |
| G2-061 | ASA faible dose (prééclampsie prévention) | 🔧 Si facteurs de risque → aspirine 75-150 mg recommandée | Alerte + ordre | ____ | ☐ |
| G2-062 | Dépistage syphilis + traitement 3 doses | 🔧 Si TPHA+ → Benzathine ×3 espacées 7 j | Calendrier TAS | ____ | ☐ |
| G2-063 | Traitement partenaire syphilis | 🔧 Champ « partenaire traité OUI/NON » | Indicateur partenaire | ____ | ☐ |
| G2-064 | VIH : statut à CPN1 | 🔧 Test VIH obligatoire contact 1 | Si + → PTME auto (cf. §11) | ____ | ☐ |
| G2-065 | VIH re-test au 3e trimestre | 🔧 Retest systématique à 34 SA si − au T1 | Ordre de retest auto-généré | ____ | ☐ |
| G2-066 | Tuberculose — dépistage symptomatique | 🔧 Toux ≥ 2 sem → ordre TZI/examen crachats | Référencement TB | ____ | ☐ |
| G2-067 | Anémie sévère → action | 🔧 Hb < 7 → hospitalisation + transfusion préparée | Alerte + actions déjà existantes (HIS-9) + ordre transfusion | ____ | ☐ |
| G2-068 | Hb de contrôle post-fer | 🔧 Hb re-check 4 sem après début fer | RDV labo auto | ____ | ☐ |
| G2-069 | Groupe sanguin + Rh à CPN1 | 🔧 Obligatoire ; si Rh− → alerte anti-D | Anti-D post-accouchement tracé | ____ | ☐ |
| G2-070 | Protéinurie par bandette à chaque contact | 🔧 Test urine structuré (protéines/glucose) | Tendance graphée | ____ | ☐ |
| G2-071 | Poids : alerte prise rapide | 🔧 > 1 kg/semaine au 3e trimestre → alerte (prééclampsie/œdèmes) | Croisée TA/protéinurie | ____ | ☐ |
| G2-072 | Hauteur utérine hors courbe | 🔧 HU vs SA attendue — alerte déviation ± 4 cm | Renvoi écho | ____ | ☐ |
| G2-073 | TPI + fer même jour tracé | 🔧 Les doses du jour regroupées dans une « boîte du contact » | Résumé de ce qui a été donné | ____ | ☐ |
| G2-074 | Stock des consommables ANC | 🔧 Chaque dose TPI/fer remise décrémente le stock maternité | Lien stock réel | ____ | ☐ |
| G2-075 | Rupture de stock TPI | 🔧 Si SP à 0 → alerte + registre des patientes à rattraper | Liste d'attente de rattrapage | ____ | ☐ |
| G2-076 | Consentement VIH | 🔧 Consentement au test VIH tracé (pré-test/post-test) | Document daté | ____ | ☐ |
| G2-077 | Conseils préservatifs pendant grossesse | 🔧 Champ conseillé + remise | Indicateur | ____ | ☐ |
| G2-078 | Dépistage glycémie si facteurs | 🔧 Facteurs (obésité, ATCD familial, macrosomie antérieure) → glycémie prescrite | Alerte ciblée | ____ | ☐ |
| G2-079 | Vaccination COVID/grippe grossesse | 🔧 Champs immunisations supplémentaires avec dates | Trace complète | ____ | ☐ |
| G2-080 | Dépistage protéinurie quantifiée | 🔧 Si bandette + → protéinurie/24h prescrite | Chaîne de soin complète | ____ | ☐ |
| G2-081 | PTB prevention : corticoïdes readiness | 🔧 Si MAP < 34 SA → rappel Dexaméthasone protocole (déjà au catalogue) | Alerte protocole | ____ | ☐ |
| G2-082 | Circonférence abdominale maternelle | 🔧 Mesure nutritionnelle supplémentaire optionnelle | Traçabilité | ____ | ☐ |
| G2-083 | Éducation allaitement précoce | 🔧 Champ éducation allaitement à CPN3+ | Indicateur counseled | ____ | ☐ |
| G2-084 | Antécédent d'hémorragie → stock sang | 🔧 Si ATCD HPP → plan de naissance renforcé (2 donneurs) | Flag au dossier | ____ | ☐ |
| G2-085 | Checklist « prêt pour accoucher » | 🔧 À 36 SA : checklist complète (dossier, sang, transport, kit) | Statut « prête » ou items manquants listés | ____ | ☐ |

---

## SECTION 4 — Antécédents obstétricaux structurés & stratification de risque (G2-086 → 105)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-086 | Registre des grossesses antérieures | 🔧 Liste par grossesse : année, issue, poids de l'enfant, complications | Tableau complet plutôt que G/P seuls | ____ | ☐ |
| G2-087 | Issue codée par grossesse | 🔧 AB (avortement), VBAT, CÉSAR, MFIU, GEU, môle | Statistiques possibles | ____ | ☐ |
| G2-088 | Précédente césarienne → risque auto | 🔧 Si ≥1 césarienne antérieure → flag risque + protocole travail cicatriciel | Alerte automatique (déjà partiellement en HIS-9) | ____ | ☐ |
| G2-089 | ≥ 2 césariennes → césarienne programmée | 🔧 Alerte « Césarienne itérative recommandée » | Protocole différent | ____ | ☐ |
| G2-090 | Précédent PPH → plan renforcé | 🔧 Flag PPH antérieure + protocole préventif (oxytocine prophylaxie) | Alerte à l'admission travail | ____ | ☐ |
| G2-091 | Précédent mort-né → surveillance renforcée | 🔧 Flag MFIU antérieure + BMP (bien-être fœtal) renforcée | Alerte | ____ | ☐ |
| G2-092 | Précédent prématurité → risque PTB | 🔧 Flag + surveillances dédiées | Alerte | ____ | ☐ |
| G2-093 | Précédente prééclampsie → ASA auto | 🔧 Recommandation ASA auto-déclenchée | Prescription conseillée | ____ | ☐ |
| G2-094 | Précédent enfant macrosome | 🔧 Poids > 4 kg antérieur → dépistage diabète renforcé | Alerte glycémie | ____ | ☐ |
| G2-095 | ≥ 5 parité (grand multipare) | 🔧 Grand multipare → flag risque (HPP, presentation) | Alerte + monitoring | ____ | ☐ |
| G2-096 | Âge ≥ 35 ans (grossesse tardive) | 🔧 Flag + dépistages supplémentaires | Alerte | ____ | ☐ |
| G2-097 | Interval inter-génésique < 12 mois | 🔧 Calculé depuis les épisodes → flag risque | Conseil PF | ____ | ☐ |
| G2-098 | Score de risque global | 🔧 Stratification basse/moyenne/haute risque calculée automatiquement | Couleur du dossier (vert/orange/rouge) | ____ | ☐ |
| G2-099 | Grossesse à haut risque → suivi dédié | 🔧 Route vers consultation « grossesse à haut risque » (GHR) | Calendrier renforcé + référent | ____ | ☐ |
| G2-100 | Antécédents familiaux structurés | 🔧 Diabète, HTA, prééclampsie familiale, malformations | Auto-risque | ____ | ☐ |
| G2-101 | Registre malformations congénitales | 🔧 Enregistrement RCPNN des anomalies (standard MINSAN) | Fiche registre | ____ | ☐ |
| G2-102 | utérus cicatriciel + présentation siège | 🔧 Combinaison → césarienne quasi certaine | Recommandation affichée | ____ | ☐ |
| G2-103 | Rh− sensibilisée (ATCD anti-D absent) | 🔧 Alerte gestion anti-D pendant la grossesse | Protocole | ____ | ☐ |
| G2-104 | Mort fœtale in utero antérieure | 🔧 Date + circonstances enregistrées | Impact surveillance | ____ | ☐ |
| G2-105 | Vue « fiche obstétricale synthétique » | 🔧 Résumé 1 page : G/P, issues, risques, plan — imprimable | Disponible pour la salle de naissance | ____ | ☐ |

---

## SECTION 5 — Échographie obstétricale structurée (G2-106 → 125)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-106 | Formulaire biométrie structuré | 🔧 BPD, PC (HC), PA (AC), LF (FL) — champs numériques | Calculs automatiques | ____ | ☐ |
| G2-107 | Estimation de poids fœtal (EFW) | 🔧 Formule Hadlock calculée automatiquement depuis BPD/PA/LF | EFW g ± percentiles | ____ | ☐ |
| G2-108 | Datation : LCC < 84 mm | 🔧 Si < 14 SA : datation par LCC | DPA corrigée depuis LCC | ____ | ☐ |
| G2-109 | Activité cardiaque fœtale | 🔧 Champ oui/non + fréquence | Present/absent structuré | ____ | ☐ |
| G2-110 | Nombre d'embons/fétus | 🔧 1/2/3+ avec chorionicité si multiple | Champs dédiés | ____ | ☐ |
| G2-111 | Liquide amniotique quantifié | 🔧 AFI (4 quadrant) ou poche la plus profonde (SLPP) | Valeurs normales 5-25 cm | ____ | ☐ |
| G2-112 | Placenta : localisation | 🔧 Antérieur/postérieur/fundique + distance au col en mm | Si < 20 mm à 32 SA → placenta praevia alerte | ____ | ☐ |
| G2-113 | Présentation fœtale par écho | 🔧 Céphalique/siège/transverse codée | Lien avec les CPN suivantes | ____ | ☐ |
| G2-114 | Courbes de croissance percentile | 🔧 EFW tracé sur courbe percentile (intergrowth) | Graphique + alerte RCIU (< 10e) | ____ | ☐ |
| G2-115 | Macrosomie suspectée | 🔧 EFW > 90e percentile → alerte + dépistage diabète | Recommandation | ____ | ☐ |
| G2-116 | Écho morphologique checklist | 🔧 Checklist organes (cœur 4 cavités, colonne, face, membres…) | Checklist cochable | ____ | ☐ |
| G2-117 | Anomalie détectée | 🔧 Compte-rendu structuré + référencement échographique expert | Registre malformations | ____ | ☐ |
| G2-118 | Écho Doppler ombilical | 🔧 Si RCIU → IP ombilical, absence EDV | Champs Doppler | ____ | ☐ |
| G2-119 | Doppler artère cérébrale moyenne | 🔧 Si anémie suspectée → PicMCA | Référencement | ____ | ☐ |
| G2-120 | Comparaison inter-échos | 🔧 Deux échos : croissance interpolée automatiquement | Tableau comparatif | ____ | ☐ |
| G2-121 | Photo/de document écho attaché | 🔧 Attachement d'images au compte-rendu (déjà possible via pièces jointes) | Affichage dans le CR | ____ | ☐ |
| G2-122 | CR écho signé par l'opérateur | 🔧 Nom + qualification de l'opérateur | Traçabilité signataire | ____ | ☐ |
| G2-123 | CR écho → DPA corrigée | 🔧 Si datation → proposition de correction de DPA validée par le gynéco | Modification tracée | ____ | ☐ |
| G2-124 | Synthèse écho dans la CPN | 🔧 Le dernier CR écho résumé dans la vue CPN | Contexte immédiat | ____ | ☐ |
| G2-125 | Registre échos par opérateur | 🔧 Statistiques par opérateur (volume, anomalies détectées) | Assurance qualité | ____ | ☐ |

---

## SECTION 6 — Partogramme OMS complet (G2-126 → 160)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-126 | Ouverture du partogramme à l'admission travail | 🔧 Document temps réel dédié (pas seulement des consultations) | Une session de travail = un partogramme | ____ | ☐ |
| G2-127 | Saisie rapide au chevet | 🔧 Boutons géants tactile : dilatation, BCF, contractions | Saisie < 5 s par mesure | ____ | ☐ |
| G2-128 | BCF toutes les 30 min | 🔧 Rappel de saisie BCF si > 30 min | Timer + alerte | ____ | ☐ |
| G2-129 | TA/pouls toutes les 30 min | 🔧 Maternel : TA + pouls chronologiques | Courbe maternelle | ____ | ☐ |
| G2-130 | Température toutes les 2 h | 🔧 Maternel : T° | Courbe + alerte > 38 °C | ____ | ☐ |
| G2-131 | Urines : volume/protéines/acétone | 🔧 Mesures urinaires structurées | Traçabilité | ____ | ☐ |
| G2-132 | Contractions : fréquence/durée/intensité | 🔧 4 mesures sur 10 min : quadrants visuels | Représentation graphique des contractions | ____ | ☐ |
| G2-133 | Descente de la présentation (stations) | 🔧 Station −5 à +5 | Courbe de descente | ____ | ☐ |
| G2-134 | Moulage & caput | 🔧 Degrés de moulage/caput | Traçabilité | ____ | ☐ |
| G2-135 | Lignes d'alerte et d'action OMS | 🔧 Ligne d'alerte (4 cm + 1 cm/h) et ligne d'action (+2 h) sur le graphique | Franchissement → alerte visuelle | ____ | ☐ |
| G2-136 | Alertes partogramme actionnables | 🔧 Franchissement → protocole proposé (augmentatrices/césarienne) | Décision tracée | ____ | ☐ |
| G2-137 | Oxytocine : régime tracé | 🔧 Dose/débit d'oxytocine chronologique | Courbe sur le partogramme | ____ | ☐ |
| G2-138 | Liquides IV tracés | 🔧 Perfusions : volume/heure | Bilan entrées | ____ | ☐ |
| G2-139 | Médicaments du travail | 🔧 Toute drogue (antalgique, MgSO4, antibiotique) horodatée | Liste chronologique | ____ | ☐ |
| G2-140 | Analgésie | 🔧 Type (épidualaire, rachianesthésie, Spasmalgon…) + heure | Traçabilité | ____ | ☐ |
| G2-141 | Position de la parturiente | 🔧 Mobilité/position tracée | Recommandations OMS | ____ | ☐ |
| G2-142 | Surveillance BCF intra-partum anormal | 🔧 BCF < 110 > 10 min → alerte critique immédiate | Escalade | ____ | ☐ |
| G2-143 | Liquide teinté intra-partum | 🔧 Méconium tracé au fil du travail | Alerte naissance | ____ | ☐ |
| G2-144 | Fièvre maternelle intra-partum | 🔧 T° > 38 → alerte infection + antibio à discuter | Protocole | ____ | ☐ |
| G2-145 | Bladder care | 🔧 Sondage vésical si rétention | Traçabilité | ____ | ☐ |
| G2-146 | Impression du partogramme papier | 🔧 Impression conforme au modèle OMS papier | Format A4 | ____ | ☐ |
| G2-147 | Continuité si passage multi-femmes | 🔧 Plusieurs partogrammes actifs simultanés | Bascule rapide entre parturientes | ____ | ☐ |
| G2-148 | Clôture à la naissance | 🔧 À la naissance → partogramme clôturé + heures clés archivées | Calcul des durées (travail, dilatation→expulsion) | ____ | ☐ |
| G2-149 | Durée de chaque phase | 🔧 Latente/active/expulsion calculées | Indicateurs de durée | ____ | ☐ |
| G2-150 | Partogramme visible au tableau maternité | 🔧 Vue « salle de naissance » avec tous les partogrammes actifs | État en temps réel | ____ | ☐ |
| G2-151 | Accès hors-ligne salle de naissance | 🔧 PWA : saisie partogramme offline + sync | Données pas perdues (SW déjà en place) | ____ | ☐ |
| G2-152 | Audit d'utilisation du partogramme | 🔧 % accouchements avec partogramme complet | Indicateur qualité | ____ | ☐ |
| G2-153 | Sauvegarde auto des mesures | 🔧 Chaque mesure sauvegardée immédiatement (pas de perte si crash) | Persistance immédiate | ____ | ☐ |
| G2-154 | Historique des corrections | 🔧 Modifier une mesure : l'ancienne valeur reste auditable | Corrections tracées | ____ | ☐ |
| G2-155 | Vue sage-femme vs gynéco | 🔧 Les deux rôles saisissent le même partogramme | Co-édition cohérente | ____ | ☐ |
| G2-156 | Multi-gestation partogramme | 🔧 Gémellaire : BCF J1 + BCF J2 séparés | Deux courbes fœtales | ____ | ☐ |
| G2-157 | Naissance : horodatage unique | 🔧 Un seul champ date/heure de naissance source de vérité | Cohérence mère/bébé | ____ | ☐ |
| G2-158 | Apgar 1/5/10 min sur le partogramme | 🔧 Saisie Apgar à 1, 5, 10 min | Trois valeurs | ____ | ☐ |
| G2-159 | Perte de sang estimée en continu | 🔧 Estimation progressive (déjà au bloc accouchement) | Alerte à 500/1000 ml | ____ | ☐ |
| G2-160 | Liaison directe partogramme → compte-rendu d'accouchement | 🔧 À la clôture, le CR accouchement pré-rempli depuis le partogramme | Zéro ressaisie | ____ | ☐ |

---

## SECTION 7 — Score de Bishop & déclenchement (G2-161 → 170)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-161 | Formulaire Bishop | 🔧 5 composantes : dilatation, effacement, consistance, position, engagement | Score 0-13 calculé | ____ | ☐ |
| G2-162 | Interprétation Bishop | 🔧 < 6 : col défavorable → ripage ; ≥ 8 : favorable → déclenchement | Recommandation affichée | ____ | ☐ |
| G2-163 | Méthode de ripage | 🔧 Misoprostol / ballon / mifépristone — protocole choisi | Traçabilité | ____ | ☐ |
| G2-164 | Indication de déclenchement codée | 🔧 HTA, RPM > 41 SA, diabète, arrêt de croissance… | Liste d'indications | ____ | ☐ |
| G2-165 | Déclenchement : surveillance renforcée | 🔧 Après déclenchement → partogramme + BCF continu | Lien automatique | ____ | ☐ |
| G2-166 | Ocytocine : protocole titré | 🔧 Escalade de dose standard tracée | Courbe d'escalade | ____ | ☐ |
| G2-167 | Re-score Bishop | 🔧 Re-évaluation à 6 h → comparaison avant/après | Évolution tracée | ____ | ☐ |
| G2-168 | Échec de déclenchement | 🔧 Après X h → diagnostic « échec » → décision césarienne | Décision tracée | ____ | ☐ |
| G2-169 | Contre-indications au déclenchement | 🔧 Cicatriciel utérin avec misoprostol → alerte contre-indication | Blocage documenté | ____ | ☐ |
| G2-170 | RPM > 18 h → antibioprophylaxie | 🔧 Alerte antibio + surveillance | Protocole | ____ | ☐ |

---

## SECTION 8 — Protocoles d'urgence obstétricale (G2-171 → 185)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-171 | Protocole éclampsie en un clic | 🔧 Bouton « Éclampsie » → checklist MgSO4 (4 g IV loading + 5 g IM maintenance) horodatée | Étapes cochables en temps réel | ____ | ☐ |
| G2-172 | MgSO4 : toxicité surveillée | 🔧 Réflexes patellaires, fréq. resp ≥ 12, diurèse ≥ 25 ml/h avant chaque dose | Garde-fous | ____ | ☐ |
| G2-173 | Antidote gluconate de calcium | 🔧 Alerte antidote disponible si MgSO4 | Checklist | ____ | ☐ |
| G2-174 | Protocole HPP en escalier | 🔧 Ocytocine → Ocytocine IV → Misoprostol → ballon → chirurgie — chaque étape horodatée | Ladder visuel | ____ | ☐ |
| G2-175 | Compression aortique / ballon | 🔧 Étapes avancées HPP tracées | Chronologie | ____ | ☐ |
| G2-176 | HPP : bilan coagulation | 🔧 Ordre NFS+coagulogramme auto à HPP | Ordre auto-généré | ____ | ☐ |
| G2-177 | Dystocie des épaules | 🔧 Protocole McRoberts + manœuvres horodatées | Chronologie des manœuvres | ____ | ☐ |
| G2-178 | Prolapsus du cordon | 🔧 Protocole : genoux-poitrine + remplissage + césarienne immédiate | Minuteur urgence | ____ | ☐ |
| G2-179 | Sepsis maternel | 🔧 Critères SIRS + antibio 1 h (sepsis six) | Timer « antibio dans 1 h » | ____ | ☐ |
| G2-180 | Choc hypovolémique | 🔧 Score de choc + remplissage tracé | Chronologie | ____ | ☐ |
| G2-181 | Crise d'éclampsie récurrente | 🔧 2e dose MgSO4 tracée + réévaluation | Traçabilité | ____ | ☐ |
| G2-182 | Anesthésie générale césarienne urgente | 🔧 RSI (sequence rapide) tracée | Chronologie | ____ | ☐ |
| G2-183 | Maternal Near-Miss | 🔧 Enregistrement « near-miss » (standard OMS) | Registre near-miss | ____ | ☐ |
| G2-184 | Debriefing urgence | 🔧 Fiche de débriefing post-urgence (ce qui a bien/mal marché) | Document archivé | ____ | ☐ |
| G2-185 | Kits d'urgence prêts | 🔧 Vérification quotidienne des kits éclampsie/HPP (checklist journalière) | Statut du jour affiché | ____ | ☐ |

---

## SECTION 9 — Bloc : checklist OMS + banque de sang (G2-186 → 200)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-186 | Checklist OMS — Sign In | 🔧 Avant induction : identité, site, consentement, allergie, jeûne, ASA | Checklist cochable bloquante | ____ | ☐ |
| G2-187 | Checklist OMS — Time Out | 🔧 Avant incision : équipe annoncée, antibio < 60 min, imagerie affichée | Time-out horodaté | ____ | ☐ |
| G2-188 | Checklist OMS — Sign Out | 🔧 Avant sortie salle : comptage compresses/aiguilles, spécimens, pertes | Comptage confirmé | ____ | ☐ |
| G2-189 | Blocage si checklist incomplète | 🔧 Impossible de clôturer l'intervention sans les 3 phases | Garde-fou | ____ | ☐ |
| G2-190 | Antibiothérapie prophylaxie < 60 min | 🔧 Heure d'injection tracée + alerte si > 60 min après incision | Conformité | ____ | ☐ |
| G2-191 | Demande de produits sanguins | 🔧 Cross-match : unités demandées/réservées/reçues | Statut par unité | ____ | ☐ |
| G2-192 | Transfusion : réaction tracée | 🔧 Si réaction transfusionnelle → fiche d'événement | Registre | ____ | ☐ |
| G2-193 | Comptage des instruments | 🔧 Compte initial + vérification avant fermeture | Garde-fou | ____ | ☐ |
| G2-194 | Durée d'intervention | 🔧 Heure début/fin → durée calculée | Indicateur | ____ | ☐ |
| G2-195 | Pertes sanguines per-op | 🔧 Estimation pondérée compresses | Valeur tracée | ____ | ☐ |
| G2-196 | Attributions équipe | 🔧 Opérateur/assistant/anesthésiste/infirmier bloc par intervention | Rôles tracés | ____ | ☐ |
| G2-197 | Planning bloc | 🔧 Liste des césariennes programmées par jour | Planning éditable | ____ | ☐ |
| G2-198 | Sternotomie kit stocks | 🔧 Consommables bloc décrémentés | Lien stock | ____ | ☐ |
| G2-199 | Retard bloc vs urgence | 🔧 Priorité dynamique : césarienne urgente passe devant programmée | File priorisée | ____ | ☐ |
| G2-200 | Registre des interventions | 🔧 Toutes les opérations du mois avec durées/pertes/complications | Export statistique | ____ | ☐ |

---

## SECTION 10 — Néonat avancée (G2-201 → 225)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-201 | Apgar détaillé composante par composante | 🔧 5 items × 0-2 (resp, pouls, grimace, activité, coloration) à 1/5/10 min | Score calculé automatiquement | ____ | ☐ |
| G2-202 | Ballard : âge gestationnel post-natal | 🔧 Score neuromoteur/physique | SA confirmée | ____ | ☐ |
| G2-203 | Silverman-Anderson (détresse resp) | 🔧 Score 0-10 | Alerte ≥ 4 | ____ | ☐ |
| G2-204 | Poids / SA classification | 🔧 SGA/AGA/LGA automatiques | Table de référence | ____ | ☐ |
| G2-205 | Courbe de poids néonatal | 🔧 Poids quotidien graphé (perte physiologique < 10 %) | Alerte perte excessive | ____ | ☐ |
| G2-206 | Température + hypothermie | 🔧 T° axillaire ×2/j — zones OMS (froid/chaud) | Alerte hypothermie < 36,5 | ____ | ☐ |
| G2-207 | Kangaroo (KMC) | 🔧 Sessions de soins kangourou tracées (durée) | Registre KMC | ____ | ☐ |
| G2-208 | Ictère : zones de Kramer | 🔧 Zone 1-5 + bilirubine → décision photothérapie | Décision tracée | ____ | ☐ |
| G2-209 | Photothérapie : durée tracée | 🔧 Sessions photothérapie horodatées | Cumul | ____ | ☐ |
| G2-210 | Sepsis néonatal : screening | 🔧 Critères (T°, alimentation, tonus) → antibio protocole | Alerte | ____ | ☐ |
| G2-211 | LATCH score allaitement | 🔧 5 items × 0-2 à chaque tétée | Score graphé | ____ | ☐ |
| G2-212 | Feuille d'alimentation | 🔧 Volume/heure de chaque tétée + sel/urine | Bilan 24 h | ____ | ☐ |
| G2-213 | Sortie critères néonataux | 🔧 Checklist sortie : poids ↑, T° stable, allaitement OK, BCG+polio | Sortie validée | ____ | ☐ |
| G2-214 | Suivi post-sortie prématuré | 🔧 RDV croissance/neuro à J+7, M+1, M+3 | Calendrier auto | ____ | ☐ |
| G2-215 | Registre malformations congénitales | 🔧 Fiche anomalies (déjà notée §4) + photo | Registre | ____ | ☐ |
| G2-216 | Réanimation néonatale chronométrée | 🔧 Golden minute : protocole NRN chronométré étape par étape | Chronologie précise | ____ | ☐ |
| G2-217 | Surfactant/CPAP | 🔧 Traçabilité oxygénothérapie | Trace | ____ | ☐ |
| G2-218 | Transport néonatal : warm box | 🔧 Fiche de transfert avec T° en route | Trace | ____ | ☐ |
| G2-219 | Sérologies reçues de la mère | 🔧 Le bébé hérite des sérologies maternelles de l'épisode (déjà partiellement) | Auto-héritage | ____ | ☐ |
| G2-220 | Immunoprophylaxie bébé | 🔧 Vitamine K ✓ (catalogue), BCG ✓, anti-D si Rh− mère | Checklist | ____ | ☐ |
| G2-221 | Bilan de sortie néonatal | 🔧 Examen complet de sortie structuré | Document | ____ | ☐ |
| G2-222 | Décès néonatal : certificat + registre | 🔧 Décès néonatal (0-28 j) avec cause probable | Registre + certificat | ____ | ☐ |
| G2-223 | Critère de transfert vers néonatologie | 🔧 Poids < 2000 g ou resp. → transfert | Alerte + protocole | ____ | ☐ |
| G2-224 | Suivi ictère à domicile | 🔧 RDV contrôle transcutané | RDV auto | ____ | ☐ |
| G2-225 | Vue « nursery » temps réel | 🔧 Tous les nouveau-nés actifs avec T°/poids du jour | Tableau de bord néonat | ____ | ☐ |

---

## SECTION 11 — PTME complète (G2-226 → 240)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-226 | Épisode PTME dédié | 🔧 Programme PTME rattaché à la grossesse | Suivi spécifique | ____ | ☐ |
| G2-227 | Charge virale CPN1 | 🔧 Ordre CV systématique si VIH+ | Résultat tracé | ____ | ☐ |
| G2-228 | Régimen TAR structuré | 🔧 TDF+3TC+DTG (déjà au catalogue) — dose/jour tracée | Adhérence par contact | ____ | ☐ |
| G2-229 | CD4 à l'entrée | 🔧 Ordre CD4 | Résultat | ____ | ☐ |
| G2-230 | Prophylaxie nourrisson | 🔧 Névirapine sirop (déjà au catalogue) — durée selon risque | Calendrier prophylaxie | ____ | ☐ |
| G2-231 | Test VIH nourrisson 6 sem (PCR) | 🔧 RDV + ordre PCR | Résultat tracé | ____ | ☐ |
| G2-232 | Allaitement en PTME | 🔧 Allaitement exclusif protégé — suivi | Conseils structurés | ____ | ☐ |
| G2-233 | Sortie PTME (guérison) | 🔧 Si PCR négatifs répétés → sortie du programme | Épisode clos | ____ | ☐ |
| G2-234 | Partenaire testé | 🔧 Statut du partenaire (−/+/inconnu) + mise en treatment | Traçabilité couple | ____ | ☐ |
| G2-235 | Perte de vue PTME | 🔧 RDV manqué → liste PDLV + relance | Registre | ____ | ☐ |
| G2-236 | Transfert PTME vers autre site | 🔧 Dossier PTME portable | Export | ____ | ☐ |
| G2-237 | Co-infection TB/VIH | 🔧 Si toux → dépistage TB + TZI prophylaxie | Protocole | ____ | ☐ |
| G2-238 | Indicateurs PTME HMIS | 🔧 % transmission, % prophylaxie nourrisson | Export | ____ | ☐ |
| G2-239 | Confidentialité renforcée PTME | 🔧 Dossier marqué confidentiel (cf. G2-014) | Masquage + journal accès | ____ | ☐ |
| G2-240 | Réf. association de personnes vivantes | 🔧 Référencement communautaire tracé | Trace | ____ | ☐ |

---

## SECTION 12 — SGBV / violences sexuelles (G2-241 → 250)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-241 | Dossier SGBV confidentiel | 🔧 Ouverture dossier confidentiel (masqué + journal accès) | Confidentialité absolue | ____ | ☐ |
| G2-242 | Protocole de prise en charge du viol | 🔧 Checklist : PEP ≤ 72 h, EC ≤ 5 j, antibio, VAT, GSS | Timer sur la fenêtre 72 h | ____ | ☐ |
| G2-243 | PEP ARV 28 jours | 🔧 Ordre ARV 28 j (déjà au catalogue) + RDV suivi M1/M3 | Calendrier | ____ | ☐ |
| G2-244 | Contraception d'urgence | 🔧 Levonorgestrel (déjà au catalogue) | Trace | ____ | ☐ |
| G2-245 | Examen médicolégal | 🔧 Formulaire certificat médicolégal imprimable | Document officiel | ____ | ☐ |
| G2-246 | Prélèvements médicolégaux | 🔧 Checklist prélèvements + chaîne de conservation | Trace chaîne | ____ | ☐ |
| G2-247 | Support psychosocial | 🔧 Référencement psychologue + suivi | Trace | ____ | ☐ |
| G2-248 | Suivi PEP sérologies | 🔧 VIH à M0/M1/M3/M6 | Calendrier | ____ | ☐ |
| G2-249 | Consentement spécifique SGBV | 🔧 Consentement séparé par acte (examen, prélèvement, PEP) | Traces séparées | ____ | ☐ |
| G2-250 | Indicateurs SGBV HMIS | 🔧 Nombre de cas, délai de présentation, PEP complète | Export | ____ | ☐ |

---

## SECTION 13 — PF avancée (G2-251 → 262)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-251 | Épisode PF par méthode | 🔧 Chaque méthode = un épisode avec dates début/fin | Historique des méthodes | ____ | ☐ |
| G2-252 | Pilule : comptage de plaquettes | 🔧 Chaque remise de plaquette tracée (déjà au catalogue) | Bilan annuel | ____ | ☐ |
| G2-253 | Injectable : date de rappel calculée | 🔧 Dexpédra J+90 → RDV auto + liste des retards | RDV + retard badge (déjà) | ____ | ☐ |
| G2-254 | Implant : date de retrait calculée | 🔧 Pose → retrait à 3/5 ans calculé | RDV long terme | ____ | ☐ |
| G2-255 | DIU : contrôle annuel | 🔧 RDV de contrôle annuel + fils visibles | Suivi | ____ | ☐ |
| G2-256 | Effets secondaires tracés | 🔧 Registre des effets par méthode (mastodynie, spotting…) | Statistiques par méthode | ____ | ☐ |
| G2-257 | Abandon : raison codée | 🔧 Raison d'arrêt (désir grossesse, effet, échec…) | Statistique discontinuation | ____ | ☐ |
| G2-258 | Échec de méthode → grossesse | 🔧 Si grossesse sous méthode → tracé (échec DIU…) | Registre | ____ | ☐ |
| G2-259 | Relance rappel injectable | 🔧 SMS/appel tracé à J+80 | Trace relance | ____ | ☐ |
| G2-260 | PDLV PF | 🔧 Liste des patientes en retard de rappel | Registre | ____ | ☐ |
| G2-261 | Stock contraceptif par méthode | 🔧 Décrément par méthode remise (déjà) + alerte rupture | Lien stock | ____ | ☐ |
| G2-262 | Indicateur taux de prévalence contraceptive | 🔧 % patientes actives PF / femmes 15-49 | Export | ____ | ☐ |

---

## SECTION 14 — Infertilité complète (G2-263 → 275)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-263 | Épisode d'infertilité (durée) | 🔧 Primaire/secondaire + durée d'infertilité | Classification | ____ | ☐ |
| G2-264 | Bilan de base femme | 🔧 HSG, échographie pelvienne, profil hormonal (FSH/LH/Prolactine/TSH) | Ordres groupés | ____ | ☐ |
| G2-265 | Bilan de base homme | 🔧 Spermogramme (2 fois espacées) | Ordre | ____ | ☐ |
| G2-266 | Courbe thermique graphée | 🔧 Saisie quotidienne T° → graphique | Détection pic | ____ | ☐ |
| G2-267 | Test de LH (ovulation) | 🔧 Test urinaire tracé jour par jour | Détection | ____ | ☐ |
| G2-268 | Rapports programmés | 🔧 Calendrier de rapports tracé | Suivi | ____ | ☐ |
| G2-269 | Clomifène protocole | 🔧 Cycles clomifène J2-J6 + monitoring folliculaire | Cycle tracé | ____ | ☐ |
| G2-270 | Monitoring folliculaire écho | 🔧 Diamètre folliculaire J10/J12/J14 | Courbe | ____ | ☐ |
| G2-271 | HSG compte-rendu | 🔧 Perméabilité tubaire tracée | CR | ____ | ☐ |
| G2-272 | Facteurs identifiés | 🔧 Tubaire/ovulatoire/masculin/cervical/idiopathique | Diagnostic codé | ____ | ☐ |
| G2-273 | Référencement PMA | 🔧 Si besoin → lettre de référencement FIV | Document | ____ | ☐ |
| G2-274 | Grossesse obtenue → clôture | 🔧 Le résultat positif clôt l'épisode infertilité + ouvre épisode grossesse | Lien entre épisodes | ____ | ☐ |
| G2-275 | Statistiques infertilité | 🔧 Causes réparties, taux de grossesse par protocole | Export | ____ | ☐ |

---

## SECTION 15 — Oncologie gynécologique (G2-276 → 285)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-276 | Screening cancer du col : IVA/VIA | 🔧 Test visuel acide : positif/négatif | Résultat structuré | ____ | ☐ |
| G2-277 | Pap smear : résultat Bethseda simplifié | 🔧 Classes codées | Suivi | ____ | ☐ |
| G2-278 | HPV test | 🔧 Ordre + génotype | Trace | ____ | ☐ |
| G2-279 | Positif → colposcopie | 🔧 Référencement colposcopie auto | Lien | ____ | ☐ |
| G2-280 | Biopsie → histologie | 🔧 Résultat histopathologique tracé | Registre | ____ | ☐ |
| G2-281 | Traitement cryothérapie/LEEP | 🔧 Acte tracé + RDV contrôle | Suivi | ____ | ☐ |
| G2-282 | Suivi post-traitement | 🔧 Re-test à 12 mois | RDV auto | ____ | ☐ |
| G2-283 | Masse annexielle → surveillance | 🔧 Échos de suivi avec tailles comparées | Courbe | ____ | ☐ |
| G2-284 | Cancer du sein : examen + réf | 🔧 Nodule → mammographie/échographie mammaire réf | Trace | ____ | ☐ |
| G2-285 | Registre oncologie gynéco | 🔧 Tous les cas (col, sein, ovaire, endomètre) | Statistiques | ____ | ☐ |

---

## SECTION 16 — Codification ICD-10/LOINC, certificats, HMIS, MDSR (G2-286 → 300)

| N° | Cas de figure | Détail | Attendu / Standard | Obs. | O/N |
|---|---|---|---|---|---|
| G2-286 | Codification ICD-10 des diagnostics | 🔧 Chaque diagnostic final reçoit un code O00-O99 (grossesse) / P00-P96 (périnatal) | Champ code + recherche ICD | ____ | ☐ |
| G2-287 | Codes fréquents pré-chargés | 🔧 O21 (vomissements), O24 (diabète), O40 (oligamnios), O48 (grossesse prolongée), O63 (travail prolongé)… | Autocomplete | ____ | ☐ |
| G2-288 | LOINC labo | 🔧 Chaque paramètre labo mappé LOINC | Interop future | ____ | ☐ |
| G2-289 | Certificat de naissance | 🔧 Document pour l'état civil (déclaration < 45 j) — imprimable depuis l'accouchement | Certificat officiel | ____ | ☐ |
| G2-290 | Certificat de décès maternel | 🔧 Document officiel imprimable depuis declareDeath | Certificat | ____ | ☐ |
| G2-291 | Indicateurs HMIS mensuels | 🔧 ANC1/ANC4, accouchements institutionnels, césariennes, MFIU, HPP, transfusions | Tableau mensuel | ____ | ☐ |
| G2-292 | Classification de Robson | 🔧 Chaque accouchement classé Robson 1-10 | Taux de césarienne par groupe | ____ | ☐ |
| G2-293 | Taux de césarienne OMS 10-15 % | 🔧 Alerte si taux mensuel hors bornes | Analyse par Robson | ____ | ☐ |
| G2-294 | MDSR — revue des décès maternels | 🔧 Fiche d'audit par décès (déterminants, évitabilité) | Registre MDSR | ____ | ☐ |
| G2-295 | Revue des décès néonatals | 🔧 Fiche audit néonatal | Registre | ____ | ☐ |
| G2-296 | Maternal Near-Miss registre | 🔧 Synthèse des near-miss (déjà G2-183) | Ratio near-miss/décès | ____ | ☐ |
| G2-297 | Taux d'occupation maternité | 🔧 Lits occupés/capacité par mois | Indicateur | ____ | ☐ |
| G2-298 | Durée moyenne de séjour (DMS) | 🔧 Calcul auto accouchements/césariennes | Indicateur | ____ | ☐ |
| G2-299 | Rapport mensuel maternité complet | 🔧 Un document PDF aggregant tous les indicateurs | Export prêt DHIS2 | ____ | ☐ |
| G2-300 | Traçabilité HMIS ↔ dossiers | 🔧 Chaque indicateur est cliquable → liste des dossiers sous-jacents | Auditabilité totale | ____ | ☐ |

---

## 🔧 Synthèse des chantiers par priorité (vue HIS de référence)

| Priorité | Chantier | Scénarios |
|---|---|---|
| ✅ **CORRIGÉ** | **Partogramme temps réel** (/salle-naissance) : session par parturiente, saisie chevet 13 types, graphique OMS lignes alerte/action, timers, durées de phase, clôture → CR + bébé lié + forfait | G2-126→160 |
| ✅ **CORRIGÉ** | **Protocoles d'urgence** : 5 protocoles chronométrés (éclampsie + garde MgSO4, HPP escalier, dystocie, cordon, sepsis) + bandeau actif + archivage | G2-171→185 |
| ✅ **CORRIGÉ** | **Checklist OMS bloquante** au bloc : Sign In / Time Out / Sign Out (16 items), comptage, sang, archivage refusé si incomplète | G2-186→200 |
| ✅ **CORRIGÉ** | **Certificats officiels** : naissance (depuis accouchement + partogramme) et décès — imprimables | G2-289, G2-290 |
| 🟠 P1 — continuité de suivi | Épisode de grossesse + calendrier 8 contacts (S1/S2) + PDLV + relances | G2-001→055 |
| 🟠 P1 — biométrie & risque | Écho structurée + EFW Hadlock + courbes percentiles + score de risque global (S4/S5) | G2-086→125 |
| 🟡 P2 — programmes spécifiques | PTME (S11), SGBV (S12), infertilité (S14), oncologie (S15) | |
| 🟡 P2 — interopérabilité | ICD-10/LOINC + export DHIS2 (S16) | G2-286→288, 299→300 |

**Sources de référence** : [WHO ANC 2016](https://www.who.int/publications/i/item/9789241549912) · [WHO ANC Instruction Manual](https://anc-pnc.srhr.org/WHO_ANC%20Instruction%20Manual_Final.pdf) · [Partogramme électronique OpenMRS](https://talk.openmrs.org/t/monitoring-of-labor-using-electronic-partogram/33288) · [Modélisation épisodes OpenMRS](https://talk.openmrs.org/t/how-does-openmrs-support-model-case-paradigms/37657) · [OpenMRS Add Ons](https://addons.openmrs.org/search)

*Grille NIV.2 générée le 2026-12-13 — code de référence : commit `c680d19`.*
