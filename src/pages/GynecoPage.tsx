import React, { useState, useEffect, useMemo } from 'react';
import { useApp, Consultation, Order, Patient, generateId, PRICING_CATALOG } from '../context/AppContext';
import { useAI } from '../context/AIContext';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Badge } from '../components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/Tabs';
import { PrescriptionBuilder } from '../components/PrescriptionBuilder';
import { ResultsInboxCard } from '../components/ResultsInboxCard';
import { PatientDocuments } from '../components/PatientDocuments';
import { buildBonTransfertPdf, buildRdvPdf } from '../lib/documents';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/Dialog';
import { MedicalDictation, DictatedOrders, formatMedication } from '../components/MedicalDictation';
import { useConsultationWorkflow, extractOrientation } from '../hooks/useConsultationWorkflow';
import { computeCpnAlerts, computeAccouchementAlerts, computeDpaFromDdr, computeSaFromDdr, buildPartogramme, checkPartogrammeAlert, nextVatDose, VAT_CALENDAR } from '../lib/maternite';
import { OBSTETRIC_PACKAGES } from '../context/AppContext';
import { PROTOCOL_LABELS } from '../lib/partogramme';
import { useToast } from '../components/Toast';
import { buildContactSchedule, countDoneContacts, nextContact, lostToFollowUp, buildPostnatalSchedule, countDoneCpon, nextCpon } from '../lib/pregnancy';
import { searchIcd10, type Icd10Code, ptmeOrders, prophylaxieNourrisson, PTME_BABY_SCHEDULE, cervicalRecommendation, cervicalRescreenInterval, PF_METHODS } from '../lib/programmes';
import { SgbvPanel, InfertilityPanel } from '../components/SgbvPanel';
import { RecordsTimeline, RecordsSectionTitle } from '../components/RecordsTimeline';
import { ConsultationSpecialtyDetails } from '../components/ConsultationSpecialtyDetails';
import { PatientRecordPDF } from '../components/PatientRecordPDF';
import { Clock, User, ClipboardList, Send, FileText, Pill, TestTube, Crosshair, Syringe, Activity, HeartPulse, Search, Stethoscope, Baby, Users, AlertCircle, History, Mic, X, ShieldAlert, CheckCircle2, AlertTriangle, Hospital } from 'lucide-react';

/** Champs communs à toutes les consultations gynéco-obstétricales. */
const GYNECO_COMMON: Record<string, string> = {
  motif: "Motif principal de la venue",
  atcd_medicaux: "Antécédents médicaux",
  atcd_chirurgicaux: "Antécédents chirurgicaux (césarienne, myomectomie...)",
  tension: "Tension artérielle (ex: 120/80)",
  poids: "Poids en kg",
  pouls: "Pouls en bpm",
  temperature: "Température en °C",
  diagnostic_differentiel: "Diagnostics différentiels / hypothèses envisagées",
  diagnostic_final: "Diagnostic retenu / conclusion",
  // Audit F1 : orientation du patient pilotable à la voix
  orientation: "Service de transfert dicté : general (médecine générale), cardiologie, pediatrie ou chirurgie — UNIQUEMENT si explicitement dicté",
  hospitalisation: "Décision d'hospitaliser : 'oui' ou 'non' — UNIQUEMENT si explicitement dictée",
};

/** Schémas de dictée spécifiques au type d'évaluation gynéco. */
const GYNECO_SCHEMAS: Record<string, Record<string, string>> = {
  generale: { ...GYNECO_COMMON },
  gyneco: {
    ...GYNECO_COMMON,
    douleurs: "Douleurs pelviennes",
    saignements: "Saignements / pertes génitales",
    troubles_du_cycle: "Troubles du cycle",
    speculum: "Examen au spéculum",
    tv: "Toucher vaginal (TV)",
    mammaire: "Examen mammaire et frottis",
  },
  cpn: {
    ...GYNECO_COMMON,
    sa: "Âge gestationnel en semaines d'aménorrhée (SA)",
    hu: "Hauteur utérine en cm",
    bcf: "Bruits du cœur fœtal en bpm",
    maf: "Mouvements actifs du fœtus",
    presentation: "Présentation fœtale (céphalique, siège...)",
    proteines: "Protéinurie",
    oedemes: "Œdèmes",
    echo: "Compte-rendu échographique",
  },
  suivi: {
    ...GYNECO_COMMON,
    sa: "Âge gestationnel en semaines d'aménorrhée (SA)",
    hu: "Hauteur utérine en cm",
    bcf: "Bruits du cœur fœtal en bpm",
    maf: "Mouvements actifs du fœtus",
    presentation: "Présentation fœtale (céphalique, siège...)",
    proteines: "Protéinurie",
    oedemes: "Œdèmes",
    echo: "Compte-rendu échographique",
  },
  accouchement: {
    ...GYNECO_COMMON,
    dilatation: "Dilatation cervicale en cm",
    membranes: "État des membranes (intactes, rompues...)",
    mode: "Mode d'accouchement (voie basse, césarienne...)",
    date_naissance: "Date et heure de naissance",
    sexe: "Sexe du nouveau-né",
    poids_naissance: "Poids de naissance en grammes",
    apgar: "Score d'Apgar",
    delivrance: "Délivrance et suites (complications, hémorragie...)",
  },
  pf: {
    ...GYNECO_COMMON,
    desir_enfant: "Désir d'enfant / objectif de la consultante",
    methode_anterieure: "Méthodes contraceptives antérieures",
    methode_choisie: "Méthode contraceptive choisie",
  },
  postpartum: {
    ...GYNECO_COMMON,
    involution: "Involution utérine",
    lochies: "Lochies",
    cicatrice: "Cicatrice / périnée",
    allaitement: "Allaitement (exclusif, mixte...)",
  },
};

export default function GynecoPage() {
  const { patients, updatePatient, addPatient, currentUser, activeModules, addConsultation, addOrder, consultations, orders, users, dischargePatient, declareDeath, startConsultation, hospitalProfile, emergencyProtocols, labors, startEmergencyProtocol, toggleProtocolStep, closeEmergencyProtocol, pregnancies, openPregnancyEpisode, updateBirthPlan, closePregnancyEpisode, linkBabyToPregnancy, pfEpisodes, startPfEpisode, discontinuePf, hospitalizePatient, openCareEpisode, closeCareEpisode, attachConsultationToEpisode, episodes, storePatientPdf, addAppointment, addCareObjectives, getPricing } = useApp();
  const { registerPage, unregisterPage } = useAI();
  const toast = useToast();

  // ── Audit F3a : enregistrement auprès de l'assistant vocal (page muette avant) ──
  useEffect(() => {
    registerPage(
      'Gynécologie-Obstétrique',
      {
        motif: "Motif principal de la visite",
        atcd_medicaux: "Antécédents médicaux",
        tension: "Tension artérielle",
        poids: "Poids en kg",
        pouls: "Pouls en bpm",
        temperature: "Température en °C",
        diagnostic_final: "Diagnostic retenu",
        dictee: "Mettre 'oui' pour ouvrir la fenêtre de dictée médicale complète",
      },
      (action) => {
        if (action.type === 'fill_form' && action.payload) {
          const payload = action.payload as Record<string, unknown>;
          if (payload.dictee === 'oui' || payload.dictee === true) { setShowDictation(true); return; }
          if (typeof payload.motif === 'string' && payload.motif) setChiefComplaint(payload.motif);
          if (typeof payload.atcd_medicaux === 'string') setHistoryCards(h => ({ ...h, medical: payload.atcd_medicaux as string }));
          if (typeof payload.tension === 'string') setVitals(v => ({ ...v, bloodPressure: payload.tension as string }));
          if (typeof payload.poids === 'string') setVitals(v => ({ ...v, weight: payload.poids as string }));
          if (typeof payload.pouls === 'string') setVitals(v => ({ ...v, heartRate: payload.pouls as string }));
          if (typeof payload.temperature === 'string') setVitals(v => ({ ...v, temperature: payload.temperature as string }));
          if (typeof payload.diagnostic_final === 'string' && payload.diagnostic_final) setFinalDiagnosis(payload.diagnostic_final);
        }
      }
    );
    return () => unregisterPage();
  }, [registerPage, unregisterPage]);
  
  // Audit W1 : cloisonnement polyclinique — un médecin affecté à un autre service
  // (hors généralistes) ne consulte pas en gynéco ; sage-femmes et super_admin y
  // ont pleinement accès.
  // Fix 7 : file spécialisée mémoïsée (urgence > actives > traitées > arrivée)
  const medecinHorsService =
    currentUser?.role === 'medecin' &&
    Boolean(currentUser.service) &&
    currentUser.service !== 'general' &&
    currentUser.service !== 'gynecologie';

  const myPatients = useMemo(
    () => medecinHorsService ? [] : patients
      .filter(p =>
        p.targetService === 'gynecologie' &&
        p.status !== 'waiting_payment' &&
        // Consultation réglée obligatoire (transférés non payés → caisse) ;
        // les patientes traitées restent visibles pour l'historique (audit B1).
        p.consultationFeePaid
      )
      // Urgences obstétricales du triage en priorité, puis patientes actives avant
      // dossiers clôturés (audit R2), puis ordre d'arrivée
      .sort((a, b) =>
        Number(b.gynecoTriage?.urgence ?? 0) - Number(a.gynecoTriage?.urgence ?? 0) ||
        Number(a.status === 'treated') - Number(b.status === 'treated') ||
        (a.arrivalTime ?? '').localeCompare(b.arrivalTime ?? '')
      ),
    [patients, medecinHorsService]
  );

  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  // Fix 6/7 : logique partagée mémoïsée (hook dédié — la file gynéco reste locale)
  const workflow = useConsultationWorkflow(selectedPatientId);
  const { selectedPatient, activePatientOrders, renewableOrders, availableServices, createDictatedOrders, cancelOrder, renewOrder } = workflow;

  // P1 : épisode actif de la patiente sélectionnée
  const activeEpisode = selectedPatient ? pregnancies.find(e => e.patientId === selectedPatient.id && e.status === 'active') : undefined;

  // P1 : calendrier 8 contacts OMS 2016 de l episode actif (G2-021→055)
  const contactSchedule = useMemo(() => {
    if (!activeEpisode?.dpa || !selectedPatient) return [];
    const cpnContacts = (selectedPatient.history || [])
      .map(id => consultations.find(c => c.id === id))
      .filter(c => c && ['cpn', 'suivi'].includes(c.specialtyType ?? ''))
      .map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }));
    return buildContactSchedule(activeEpisode.dpa, cpnContacts);
  }, [activeEpisode?.dpa, selectedPatient, consultations]);
  const contactsDone = countDoneContacts(contactSchedule);
  const nextCpn = nextContact(contactSchedule);

  // P1 : perdues de vue (G2-024)
  const pdlv = useMemo(() => lostToFollowUp(
    pregnancies.filter(e => e.status === 'active'),
    patients.map(p => ({ id: p.id, name: p.name }))
  ), [pregnancies, patients]);

  // Triage Gyneco Data
  const gynecoTriage = selectedPatient?.gynecoTriage;

  const [activeTab, setActiveTab] = useState('consultation');
  const [isNewConsultationEnabled, setIsNewConsultationEnabled] = useState(false);
  type ConsultType = 'generale' | 'gyneco' | 'cpn' | 'suivi' | 'accouchement' | 'postpartum' | 'pf';
  const [consultType, setConsultType] = useState<ConsultType>('generale'); // generale, gyneco, cpn, suivi, pf, accouchement, postpartum
  // Refonte flux : dialog des issues de clôture (guérison / transfert / décès)
  const [showClotureDialog, setShowClotureDialog] = useState(false);
  // Ambulatoire : RDV futur prescrit + objectifs de soins
  const [rdvDate, setRdvDate] = useState('');
  const [rdvTime, setRdvTime] = useState('08:00');
  const [rdvReason, setRdvReason] = useState('');
  const [carePlanText, setCarePlanText] = useState('');

  // Common Form State
  const [vitals, setVitals] = useState({ temperature: '', bloodPressure: '', heartRate: '', respiratoryRate: '', o2Saturation: '', weight: '', height: '', bmi: '' });
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [historyCards, setHistoryCards] = useState({ medical: '', surgical: '', family: '', allergies: '', lifestyle: '' });
  const [differentialDiagnosis, setDifferentialDiagnosis] = useState('');
  const [finalDiagnosis, setFinalDiagnosis] = useState('');
  const [formError, setFormError] = useState('');

  // Gyneco Specific State
  const [gyneco, setGyneco] = useState({ douleurs: '', saignements: '', pertes: '', demangeaisons: '', troublesCycle: '', speculum: '', tv: '', mammaire: '', frottis: '', echo: '', biopsie: '' });
  
  // CPN & Suivi State
  const [cpn, setCpn] = useState({ typeCpn: 'CPN 1', ddr: '', dpa: '', sa: '', hu: '', presentation: '', bcf: '', maf: '', oedemes: '', proteinesUrine: '', anemie: '', vaccins: '', supplementation: '', conseils: '', echo: '' });
  
  // Accouchement State
  const [accouchement, setAccouchement] = useState({ dateAdmission: '', motif: '', membranes: '', dilatation: '', hauteur: '', contractions: '', bcfInitial: '', mode: '', dateNaissance: '', sexe: '', poidsNouveauNe: '', apgar: '', delivrance: '', soins: '', episiotomie: '', dechirure: '' });
  // Audit GO : protocoles d'urgence (S8)
  const [showProtoDialog, setShowProtoDialog] = useState(false);
  // P2 : PTME — statut VIH de la patiente et suivi
  const [vihStatut, setVihStatut] = useState<'pos' | 'neg' | 'inconnu'>('inconnu');
  const [ptmeRegimen, setPtmeRegimen] = useState('');
  const [ptmeCv, setPtmeCv] = useState('');
  const [ptmeAllaitement, setPtmeAllaitement] = useState(true);
  // P2 : PF avancée — méthode et suivi
  const [pfMethodeId, setPfMethodeId] = useState('');
  // P2 : oncologie — screening col
  const [screeningResult, setScreeningResult] = useState('');
  const [showSgbv, setShowSgbv] = useState(false);
  // P1 : plan de naissance (G2-028)
  const [bpLieu, setBpLieu] = useState('');
  const [bpTransport, setBpTransport] = useState('');
  const [bpAccompagnant, setBpAccompagnant] = useState('');
  const [bpDonneur, setBpDonneur] = useState('');
  const [bpDonneurGroupe, setBpDonneurGroupe] = useState('');
  // P2 : codification ICD-10
  const [icdCode, setIcdCode] = useState('');
  const [icdLabel, setIcdLabel] = useState('');
  const [showIcdList, setShowIcdList] = useState(false);
  // Audit GO : création du dossier nouveau-né lié
  const [newbornName, setNewbornName] = useState('');
  const [newbornGender, setNewbornGender] = useState<'M' | 'F'>('M');

  // Audit GO (G2-289) : certificat de naissance imprimable
  const printBirthCertificate = () => {
    if (!selectedPatient) return;
    const win = window.open('', '_blank', 'width=620,height=800');
    if (!win) return;
    win.document.write(`<html lang="fr"><head><meta charset="utf-8"><title>Certificat de naissance</title><style>body{font-family:Georgia,serif;padding:40px;color:#1e293b}.head{text-align:center;border-bottom:3px double #1e293b;padding-bottom:12px;margin-bottom:28px}.head h1{margin:4px 0;font-size:22px;letter-spacing:2px;text-transform:uppercase}h2{text-align:center;font-size:18px;margin:20px 0 26px;letter-spacing:3px;text-transform:uppercase}.field{display:flex;justify-content:space-between;border-bottom:1px solid #cbd5e1;padding:8px 2px;font-size:15px}.field b{font-weight:700}.foot{margin-top:50px;display:flex;justify-content:space-between;font-size:13px}.sig{border-top:1px solid #1e293b;width:220px;text-align:center;padding-top:4px}</style></head><body><div class="head"><h1>${hospitalProfile.name}</h1><div>${hospitalProfile.city} — République de Guinée</div></div><h2>Certificat de Naissance</h2><div class="field"><span>Mère</span><b>${selectedPatient.name}</b></div><div class="field"><span>Dossier maternel</span><b>${selectedPatient.id}</b></div><div class="field"><span>Date et heure de naissance</span><b>${accouchement.dateNaissance ? new Date(accouchement.dateNaissance).toLocaleString('fr-FR') : '—'}</b></div><div class="field"><span>Sexe de l'enfant</span><b>${accouchement.sexe === 'M' ? 'Masculin' : accouchement.sexe === 'F' ? 'Féminin' : accouchement.sexe || '—'}</b></div><div class="field"><span>Poids de naissance</span><b>${accouchement.poidsNouveauNe || '—'} g</b></div><div class="field"><span>Score d'Apgar</span><b>${accouchement.apgar || '—'}</b></div><div class="field"><span>Mode d'accouchement</span><b>${accouchement.mode || '—'}</b></div><div class="field"><span>Lieu de naissance</span><b>${hospitalProfile.name}, ${hospitalProfile.city}</b></div><div class="field"><span>Déclarant(e)</span><b>${currentUser?.name ?? ''}</b></div><div class="foot"><div>Fait à ${hospitalProfile.city}, le ${new Date().toLocaleDateString('fr-FR')}</div><div class="sig">Signature et cachet</div></div><script>window.onload=()=>{window.print();}</script></body></html>`);
    win.document.close();
  };

  // Audit GO : création du dossier du nouveau-né, LIÉ à la mère (linkedPatientId + childrenIds)
  const createBabyRecord = () => {
    if (!selectedPatient) return;
    const name = newbornName.trim() || `Bébé de ${selectedPatient.name}`;
    const baby: Patient = {
      id: generateId(`PAT-${new Date().getFullYear()}`),
      name,
      age: 0,
      gender: newbornGender,
      arrivalTime: accouchement.dateNaissance || new Date().toISOString(),
      status: 'waiting_payment',
      targetService: 'pediatrie',
      consultationFeePaid: false,
      admissionType: 'consultation',
      linkedPatientId: selectedPatient.id,
      history: [],
    };
    addPatient(baby);
    updatePatient(selectedPatient.id, {
      childrenIds: [...(selectedPatient.childrenIds || []), baby.id],
    });
    // P1 : lier le bébé à l'ÉPISODE de grossesse actif
    const activeEp = pregnancies.find(e => e.patientId === selectedPatient.id && e.status === 'active');
    if (activeEp) {
      linkBabyToPregnancy(activeEp.id, baby.id);
    }
    setNewbornName('');
  };
  
  // PF State
  const [pf, setPf] = useState({ desirDEnfant: '', methodeAnterieure: '', methodeChoisie: '', prescriptions: '' });
  
  // Post-Partum State
  const [postpartum, setPostpartum] = useState({ involution: '', lochies: '', cicatrice: '', perinee: '', allaitement: '', contraception: '', cponDay: '' });
  // Audit GO : alertes cliniques obstétricales temps réel (CPN/suivi + accouchement)
  const cpnAlerts = useMemo(() => computeCpnAlerts({
    bcf: cpn.bcf,
    proteinesUrine: cpn.proteinesUrine,
    oedemes: cpn.oedemes,
    maf: cpn.maf,
    tension: vitals.bloodPressure,
  }), [cpn.bcf, cpn.proteinesUrine, cpn.oedemes, cpn.maf, vitals.bloodPressure]);

  const accouchementAlerts = useMemo(() => computeAccouchementAlerts({
    dilatation: accouchement.dilatation,
    apgar: accouchement.apgar,
    poidsNouveauNe: accouchement.poidsNouveauNe,
    delivrance: accouchement.delivrance,
    membranes: accouchement.membranes,
    atcdChirurgicaux: historyCards.surgical ?? '',
  }), [accouchement.dilatation, accouchement.apgar, accouchement.poidsNouveauNe, accouchement.delivrance, accouchement.membranes, historyCards.surgical]);

  // Audit GO : partogramme OMS — points de dilatation de toutes les consultations d'accouchement
  const partogramme = useMemo(() => {
    if (!selectedPatient) return { points: [], alert: null };
    const cons = (selectedPatient.history || [])
      .map(id => consultations.find(c => c.id === id))
      .filter(c => c?.specialtyType === 'accouchement')
      .map(c => ({ date: c!.date, specialtyData: c!.specialtyData }));
    const points = buildPartogramme(cons);
    return { points, alert: checkPartogrammeAlert(points) };
  }, [selectedPatient, consultations]);


  // Modals & Transfer state
  const [orderType, setOrderType] = useState<'pharmacy' | 'lab' | 'imagerie' | 'nursing' | null>(null);
  const [transferTarget, setTransferTarget] = useState('');
  // Hospitalisation après clôture (prioritaire sur le transfert)
  const [hospitalize, setHospitalize] = useState(false);

  // Dictée médicical
  const [showDictation, setShowDictation] = useState(false);
  const [showPDFExport, setShowPDFExport] = useState(false);
  const [dictatedSections, setDictatedSections] = useState<string[]>([]);
  const dictationSchema = GYNECO_SCHEMAS[consultType] ?? GYNECO_COMMON;

  /** Applique les champs validés + crée les actes dictés (contrôle vocal total). */
  const applyDictation = (rawFields: Record<string, string>, orders: DictatedOrders) => {
    const applied: string[] = [];
    const f = { ...rawFields };

    // ── Audit F1 : orientation dictée (hook partagé, hospitalisation prioritaire) ──
    const { remainingFields, orientation: orient } = extractOrientation(f, selectedPatient?.targetService);
    if (orient.hospitalize) {
      setHospitalize(true);
      setTransferTarget('');
      applied.push(orient.label!);
    } else if (orient.transferTarget) {
      setTransferTarget(orient.transferTarget);
      applied.push(orient.label!);
    }
    const f2 = remainingFields;

    if (f2.motif) { setChiefComplaint(f2.motif); applied.push('Motif'); }

    if (f2.atcd_medicaux || f2.atcd_chirurgicaux) {
      setHistoryCards(h => ({
        ...h,
        ...(f2.atcd_medicaux ? { medical: f2.atcd_medicaux } : {}),
        ...(f2.atcd_chirurgicaux ? { surgical: f2.atcd_chirurgicaux } : {}),
      }));
      applied.push('Antécédents');
    }

    if (f2.tension || f2.poids || f2.pouls || f2.temperature) {
      setVitals(v => ({
        ...v,
        ...(f2.tension ? { bloodPressure: f2.tension } : {}),
        ...(f2.poids ? { weight: f2.poids } : {}),
        ...(f2.pouls ? { heartRate: f2.pouls } : {}),
        ...(f2.temperature ? { temperature: f2.temperature } : {}),
      }));
      applied.push('Constantes');
    }

    if (consultType === 'gyneco' && (f2.douleurs || f2.saignements || f2.troubles_du_cycle || f2.speculum || f2.tv || f2.mammaire)) {
      setGyneco(g => ({
        ...g,
        ...(f2.douleurs ? { douleurs: f2.douleurs } : {}),
        ...(f2.saignements ? { saignements: f2.saignements } : {}),
        ...(f2.troubles_du_cycle ? { troublesCycle: f2.troubles_du_cycle } : {}),
        ...(f2.speculum ? { speculum: f2.speculum } : {}),
        ...(f2.tv ? { tv: f2.tv } : {}),
        ...(f2.mammaire ? { mammaire: f2.mammaire } : {}),
      }));
      applied.push('Examen gynéco');
    }

    if ((consultType === 'cpn' || consultType === 'suivi') && (f2.sa || f2.hu || f2.bcf || f2.maf || f2.presentation || f2.proteines || f2.oedemes || f2.echo)) {
      setCpn(c => ({
        ...c,
        ...(f2.sa ? { sa: f2.sa } : {}),
        ...(f2.hu ? { hu: f2.hu } : {}),
        ...(f2.bcf ? { bcf: f2.bcf } : {}),
        ...(f2.maf ? { maf: f2.maf } : {}),
        ...(f2.presentation ? { presentation: f2.presentation } : {}),
        ...(f2.proteines ? { proteinesUrine: f2.proteines } : {}),
        ...(f2.oedemes ? { oedemes: f2.oedemes } : {}),
        ...(f2.echo ? { echo: f2.echo } : {}),
      }));
      applied.push('Suivi de grossesse');
    }

    if (consultType === 'accouchement' && (f2.dilatation || f2.membranes || f2.mode || f2.date_naissance || f2.sexe || f2.poids_naissance || f2.apgar || f2.delivrance)) {
      setAccouchement(a => ({
        ...a,
        ...(f2.dilatation ? { dilatation: f2.dilatation } : {}),
        ...(f2.membranes ? { membranes: f2.membranes } : {}),
        ...(f2.mode ? { mode: f2.mode } : {}),
        ...(f2.date_naissance ? { dateNaissance: f2.date_naissance } : {}),
        ...(f2.sexe ? { sexe: f2.sexe } : {}),
        ...(f2.poids_naissance ? { poidsNouveauNe: f2.poids_naissance } : {}),
        ...(f2.apgar ? { apgar: f2.apgar } : {}),
        ...(f2.delivrance ? { delivrance: f2.delivrance } : {}),
      }));
      applied.push('Accouchement');
    }

    if (consultType === 'pf' && (f2.desir_enfant || f2.methode_anterieure || f2.methode_choisie)) {
      setPf(p => ({
        ...p,
        ...(f2.desir_enfant ? { desirDEnfant: f2.desir_enfant } : {}),
        ...(f2.methode_anterieure ? { methodeAnterieure: f2.methode_anterieure } : {}),
        ...(f2.methode_choisie ? { methodeChoisie: f2.methode_choisie } : {}),
      }));
      applied.push('Planification familiale');
    }

    if (consultType === 'postpartum' && (f2.involution || f2.lochies || f2.cicatrice || f2.allaitement)) {
      setPostpartum(p => ({
        ...p,
        ...(f2.involution ? { involution: f2.involution } : {}),
        ...(f2.lochies ? { lochies: f2.lochies } : {}),
        ...(f2.cicatrice ? { cicatrice: f2.cicatrice } : {}),
        ...(f2.allaitement ? { allaitement: f2.allaitement } : {}),
      }));
      applied.push('Post-partum');
    }

    if (f2.diagnostic_differentiel) { setDifferentialDiagnosis(f2.diagnostic_differentiel); applied.push('Diagnostic différentiel'); }
    if (f2.diagnostic_final) { setFinalDiagnosis(f2.diagnostic_final); applied.push('Diagnostic final'); }

    // Actes & prescriptions issus de la même dictée
    const actes = createDictatedOrders(orders);
    setDictatedSections([...applied, ...actes]);
  };


  const handlePatientSelect = (id: string) => {
    // Audit R1 : purge complète avant d'ouvrir un autre dossier
    resetForms();
    setSelectedPatientId(id);
    // Fix #6 : marquer le patient comme en cours de consultation par ce médecin
    if (startConsultation) startConsultation(id);
    // Refonte flux : un épisode de soins actif est ouvert/réutilisé dès la sélection
    openCareEpisode(id);
    setIsNewConsultationEnabled(false);
    const p = patients.find(patient => patient.id === id);
    if (p?.status === 'treated') {
      setActiveTab('history');
    } else {
      setActiveTab('consultation');
      // Pre-fill chief complaint with triage data
      if (p?.gynecoTriage?.motifPrincipal) {
        setChiefComplaint(p.gynecoTriage.motifPrincipal);
      }
      // Refonte flux : type d'évaluation déduit AUTOMATIQUEMENT du triage
      const mapped = TRIAGE_TYPE_MAP[p?.gynecoTriage?.motifPrincipal ?? ''];
      if (mapped) setConsultType(mapped);
    }
  };

  const startNewConsultation = () => {
    setIsNewConsultationEnabled(true);
    setActiveTab('consultation');
  };

  // Refonte flux : sauvegarde partagée de la consultation spécialisée — utilisée
  // par processHospitaliser ET processCloturer. Contient les effets de bord
  // métier attachés à la SAUVEGARDE (pas à l'aboutissement) : épisode de
  // grossesse (CPN 1 / accouchement) + forfait obstétrique.
  const saveSpecialtyConsultation = (diagnosisValue: string): Consultation | null => {
    if (!selectedPatientId || !currentUser) return null;

    let specialtyData: Record<string, unknown> = {};
    if (consultType === 'gyneco') specialtyData = gyneco;
    else if (consultType === 'cpn' || consultType === 'suivi') specialtyData = cpn;
    else if (consultType === 'accouchement') specialtyData = accouchement;
    else if (consultType === 'pf') specialtyData = pf;
    else if (consultType === 'postpartum') specialtyData = postpartum;
    // Fix faille : l'ICD-10 s'ajoute AU-DESSUS des données de spécialité —
    // l'ancien `else if` perdait les formulaires pf/postpartum dès qu'un code ICD-10 était saisi.
    if (icdCode.trim()) { specialtyData.icd10 = icdCode.trim(); specialtyData.icd10Label = icdLabel; }
    // P2-F/J : persistance PTME + screening col (sinon perdus à la clôture)
    if (vihStatut !== 'inconnu' || ptmeCv || ptmeRegimen) {
      specialtyData.ptme = {
        statutVih: vihStatut,
        ...(ptmeCv ? { chargeVirale: ptmeCv } : {}),
        ...(ptmeRegimen ? { regimenTar: ptmeRegimen } : {}),
        ...(vihStatut === 'pos' ? { prophylaxieBebe: prophylaxieNourrisson(!ptmeCv || parseInt(ptmeCv) > 50, ptmeAllaitement) } : {}),
      };
    }
    if (screeningResult) specialtyData.screeningCol = screeningResult;

    const newConsultation: Consultation = {
      id: generateId('CONS-GYN'),
      patientId: selectedPatientId,
      date: new Date().toISOString(),
      doctorId: currentUser.id,
      vitals,
      chiefComplaint,
      historyCards,
      generalSigns: '',
      functionalSigns: '',
      physicalExam: { inspection: '', palpation: '', percussion: '', auscultation: '' },
      anamnese: '',
      differentialDiagnosis,
      finalDiagnosis: diagnosisValue,
      status: 'completed',
      specialtyType: consultType,
      specialtyData
    };

    addConsultation(newConsultation);
    attachConsultationToEpisode(selectedPatientId, newConsultation.id);

    // P1-D : épisode de grossesse — ouverture auto à la CPN 1
    if (consultType === 'cpn' && cpn.typeCpn.startsWith('CPN 1')) {
      const hasEp = pregnancies.some(e => e.patientId === selectedPatientId && e.status === 'active');
      if (!hasEp) {
        const epId = openPregnancyEpisode(selectedPatientId, cpn.ddr, cpn.dpa);
        if (epId) toast.success('Épisode de grossesse ouvert — calendrier OMS 8 contacts généré.');
      }
    }
    // P1-D : clôture de l'épisode à l'accouchement (issue codée)
    if (consultType === 'accouchement') {
      const activeEp = pregnancies.find(e => e.patientId === selectedPatientId && e.status === 'active');
      if (activeEp) closePregnancyEpisode(activeEp.id, 'accouchement');
    }

    // Audit GO : forfait obstétrique à l'enregistrement d'un accouchement (VB ou césarienne)
    if (consultType === 'accouchement') {
      const mode = (accouchement.mode || '').toLowerCase();
      const isCesarean = mode.includes('césarienne') || mode.includes('cesarienne');
      const pkg = isCesarean ? OBSTETRIC_PACKAGES.cesarienne : OBSTETRIC_PACKAGES.accouchementVb;
      addOrder({
        id: generateId('ORD'),
        patientId: selectedPatientId,
        type: 'forfait',
        details: pkg.label,
        fee: pkg.fee,
        status: 'pending',
        date: new Date().toISOString(),
        prescribedBy: currentUser?.name || 'Maternité',
      });
    }

    // Calendrier post-natal OMS : forfait CPoN à chaque contact postpartum réalisé
    if (consultType === 'postpartum' && postpartum.cponDay) {
      const pkg = OBSTETRIC_PACKAGES.cpon;
      addOrder({
        id: generateId('ORD'),
        patientId: selectedPatientId,
        type: 'forfait',
        details: `${pkg.label} — ${postpartum.cponDay === '42' ? 'S6 (6e semaine)' : 'J' + postpartum.cponDay}`,
        fee: pkg.fee,
        status: 'pending',
        date: new Date().toISOString(),
        prescribedBy: currentUser?.name || 'Maternité',
      });
    }

    return newConsultation;
  };

  // Refonte flux : hospitalisation DÉCOUPLÉE de la clôture — diagnostic
  // facultatif, les soins continuent, l'aboutissement viendra plus tard.
  const processHospitaliser = () => {
    if (!selectedPatientId || !currentUser) return;
    setFormError('');

    const newConsultation = saveSpecialtyConsultation(finalDiagnosis || 'En cours d\'investigation');
    if (!newConsultation) return;
    hospitalizePatient(selectedPatientId);
    updatePatient(selectedPatientId, {
      history: [...(selectedPatient?.history || []), newConsultation.id]
    });
    // Plan de suivi infirmier : une ligne = un objectif de soin
    if (carePlanText.trim()) {
      addCareObjectives(selectedPatientId, selectedPatient?.name || '', carePlanText.split(String.fromCharCode(10)).map(l => l.replace(/^[-•\*\s]+/, '').trim()).filter(Boolean));
    }
    resetForms();
    setIsNewConsultationEnabled(false);
    setActiveTab('history');
  };

  // Refonte flux : clôture = ABOUTISSEMENT (guérison ou transfert ; décès via
  // declareDeath). Diagnostic requis uniquement pour la guérison. Pour une
  // patiente hospitalisée, la sortie passe par dischargePatient (lit + résumé).
  const processCloturer = (outcome: 'gueri' | 'transfert') => {
    if (!selectedPatientId || !currentUser) return;

    // Audit Y3 : validation inline (plus d'alert() bloquant, cohérent avec DoctorPage)
    if (outcome === 'gueri' && !finalDiagnosis.trim()) {
      setFormError("Le diagnostic retenu est requis pour clôturer en guérison. Sinon, hospitalisez la patiente pour poursuivre les soins.");
      return;
    }
    setFormError('');

    const newConsultation = saveSpecialtyConsultation(finalDiagnosis || 'Transfert en cours de prise en charge');
    if (!newConsultation) return;

    // Ambulatoire : RDV futur prescrit → agenda Réception + PDF carte RDV
    if (outcome === 'gueri' && rdvDate && selectedPatient) {
      addAppointment({
        id: generateId('RDV'), patientId: selectedPatientId, patientName: selectedPatient.name,
        doctorName: currentUser.name, service: selectedPatient.targetService || 'gynecologie',
        date: rdvDate, time: rdvTime || '08:00', reason: rdvReason || `Contrôle — ${finalDiagnosis || ''}`.slice(0, 120),
        status: 'scheduled', createdBy: `${currentUser.name} (consultation)`,
      });
      try {
        const rdvDoc = buildRdvPdf({ patient: selectedPatient, profile: hospitalProfile, date: rdvDate, time: rdvTime || '08:00', service: selectedPatient.targetService, reason: rdvReason, doctorName: currentUser.name });
        storePatientPdf(selectedPatientId, { docType: 'rdv', ref: 'RDV', filename: rdvDoc.filename, dataUrl: rdvDoc.dataUrl, sizeBytes: rdvDoc.sizeBytes });
      } catch (err) { console.error('[Documents] Carte RDV échouée :', err); }
    }
    const wasHospitalized = selectedPatient?.status === 'hospitalized';
    if (wasHospitalized) {
      // Sortie d'hospitalisation tracée (lit + résumé + épisode fermé)
      dischargePatient(selectedPatientId, undefined, { issue: outcome, diagnosis: finalDiagnosis });
    } else {
      closeCareEpisode(
        episodes.find(e => e.patientId === selectedPatientId && e.status === 'active')?.id ?? '',
        outcome
      );
    }

    // Documentation officielle : BON DE TRANSFERT PDF stocké au dossier
    if (outcome === 'transfert' && selectedPatient) {
      try {
        const docPdf = buildBonTransfertPdf({ patient: selectedPatient, fromService: selectedPatient.targetService, toService: transferTarget, diagnosis: finalDiagnosis, profile: hospitalProfile, prescriber: currentUser.name });
        storePatientPdf(selectedPatientId, { docType: 'transfert', ref: 'TRF', filename: docPdf.filename, dataUrl: docPdf.dataUrl, sizeBytes: docPdf.sizeBytes });
      } catch (err) { console.error('[Documents] Bon de transfert échoué :', err); }
    }

    updatePatient(selectedPatientId, {
      // Transfert → retour à la caisse (waiting_payment) pour refacturation ;
      // guérison → sortie (treated).
      status: outcome === 'transfert' ? 'waiting_payment' : 'treated',
      ...(outcome === 'transfert' ? { targetService: transferTarget, consultationFeePaid: false } : {}),
      history: [...(selectedPatient?.history || []), newConsultation.id]
    });

    setHospitalize(false);

    resetForms();
    setIsNewConsultationEnabled(false);
    setActiveTab('history');
  };

  // Refonte flux : issue décès depuis le dialog de clôture — délègue au flux
  // declareDeath existant (prompt type, certificat, traçabilité).
  const processDeces = () => {
    if (!selectedPatientId) return;
    const type = window.prompt('Type de décès — saisir exactement : maternel, mort-ne, ou autre', 'maternel');
    if (!type) return;
    const note = window.prompt('Cause / note du décès (optionnel) :', '') ?? '';
    declareDeath(selectedPatientId, type === 'maternel' ? 'maternel' : type === 'mort-ne' ? 'mort-ne' : 'autre', note);
    resetForms();
    setIsNewConsultationEnabled(false);
    setActiveTab('history');
  };

  const resetForms = () => {
    setVitals({ temperature: '', bloodPressure: '', heartRate: '', respiratoryRate: '', o2Saturation: '', weight: '', height: '', bmi: '' });
    setChiefComplaint('');
    setHistoryCards({ medical: '', surgical: '', family: '', allergies: '', lifestyle: '' });
    setDifferentialDiagnosis('');
    setFinalDiagnosis('');
    setGyneco({ douleurs: '', saignements: '', pertes: '', demangeaisons: '', troublesCycle: '', speculum: '', tv: '', mammaire: '', frottis: '', echo: '', biopsie: '' });
    setCpn({ typeCpn: 'CPN 1', ddr: '', dpa: '', sa: '', hu: '', presentation: '', bcf: '', maf: '', oedemes: '', proteinesUrine: '', anemie: '', vaccins: '', supplementation: '', conseils: '', echo: '' });
    setAccouchement({ dateAdmission: '', motif: '', membranes: '', dilatation: '', hauteur: '', contractions: '', bcfInitial: '', mode: '', dateNaissance: '', sexe: '', poidsNouveauNe: '', apgar: '', delivrance: '', soins: '', episiotomie: '', dechirure: '' });
    setPf({ desirDEnfant: '', methodeAnterieure: '', methodeChoisie: '', prescriptions: '' });
    setPostpartum({ involution: '', lochies: '', cicatrice: '', perinee: '', allaitement: '', contraception: '', cponDay: '' });
    // Audit R1 : purge également orientation/hospitalisation/dictée pour
    // qu'aucune décision d'un patient ne se reporte sur un autre.
    setTransferTarget('');
    setHospitalize(false);
    setDictatedSections([]);
    setShowDictation(false);
    setOrderType(null);
    setConsultType('generale');
    setFormError('');
  };

  const submitOrder = (details: string, fee: number) => {
    if (!selectedPatientId || !currentUser || !orderType) return;
    
    // Si aucun tarif n'est saisi, on applique le tarif officiel du catalogue
    // (plus jamais de montant aléatoire inventé par le système).
    const generatedFee = (!fee || isNaN(fee) || fee <= 0)
      ? getPricing(orderType)
      : fee;

    const newOrder: Order = {
      id: generateId('ORD'),
      patientId: selectedPatientId,
      type: orderType,
      details: details,
      fee: generatedFee,
      status: 'pending',
      date: new Date().toISOString(),
      prescribedBy: currentUser.name
    };

    addOrder(newOrder);
    setOrderType(null);
  };

  const getOrderTitle = (type: string) => {
    switch (type) {
      case 'pharmacy': return 'Ordonnance';
      case 'lab': return 'Examens Biologiques';
      case 'imagerie': return 'Imagerie / Échographie';
      case 'nursing': return 'Soins Infirmiers';
      default: return 'Prescription';
    }
  };


  const renderHistoryDetails = (cons: Consultation) => (
    // Audit X1 : rendu partagé — lisible depuis toutes les pages de consultation
    <ConsultationSpecialtyDetails cons={cons} />
  );

  // Refonte flux : chaque type d'évaluation porte SON usage — le médecin voit
  // quand le choisir et sait que seuls les champs du type choisi sont demandés.
  const consultTypes: { id: ConsultType; label: string; desc: string; when: string }[] = [
    { id: 'generale', label: 'Consultation Générale', desc: 'Examen gynécologique général (douleurs, saignements, pertes, sein...).', when: 'Patiente venue pour un problème gynécologique sans lien avec une grossesse (ex : douleur pelvienne, infection, bilan).' },
    { id: 'gyneco', label: 'Gynécologique', desc: 'Examen gynécologique complet : speculum, TV, seins, frottis, écho.', when: 'Consultation gynécologique dédiée (dépistage, infection, pathologie gynécologique, bilan d\'infertilité).' },
    { id: 'cpn', label: 'Consul. Prénatale (CPN)', desc: 'Consultation prénatale : DDR/DPA, SA, BCF, MAF, œdèmes, protéinurie.', when: '1ʳᵉ consultation ou CPN d\'une grossesse en cours — ouvre le calendrier OMS 8 contacts à la CPN 1.' },
    { id: 'suivi', label: 'Suivi de Grossesse', desc: 'Consultations de suivi : mêmes champs que la CPN, hors CPN 1.', when: 'La grossesse est déjà suivie (CPN 1 faite) — rendez-vous de suivi du calendrier.' },
    { id: 'accouchement', label: 'Accouchement', desc: 'Admission en travail et naissance : dilatation, mode, Apgar, délivrance.', when: 'Patiente en travail ou accouchement à documenter (le partogramme temps réel vit dans la Salle de Naissance).' },
    { id: 'postpartum', label: 'Post-Partum', desc: 'Suite de couches : involution utérine, lochies, cicatrice, allaitement.', when: 'Patiente ayant accouché — contrôle du post-partum immédiat ou de la période des suites.' },
    { id: 'pf', label: 'Planification Familiale', desc: 'Contraception : choix de méthode (10 méthodes), épisodes PF, rappels.', when: 'Patiente venue pour contraception / planification familiale — PAS pour un problème gynécologique.' },
  ];

  // Refonte flux : mapping triage → type d'évaluation (pré-remplissage auto)
  const TRIAGE_TYPE_MAP: Record<string, ConsultType> = {
    'Consultation gynecologique': 'gyneco',
    'Consultation prenatale': 'cpn',
    'Suivi de grossesse': 'suivi',
    'Planification familiale': 'pf',
    'Procreation medicalement assistee': 'gyneco',
    'Urgence obstetricale': 'accouchement',
    'Post-partum': 'postpartum',
  };

  // P2-I : registre statistique oncologique — tous les screenings col enregistrés
  // (source : consultations gynéco dont specialtyData.screeningCol est renseigné)
  const screeningRegister = useMemo(() => {
    return consultations
      .filter(c => typeof c.specialtyData?.screeningCol === 'string' && (c.specialtyData.screeningCol as string))
      .map(c => {
        const result = c.specialtyData?.screeningCol as string;
        const interval = cervicalRescreenInterval(result as never);
        const d = new Date(c.date);
        const nextDate = interval ? new Date(d.getFullYear() + interval, d.getMonth(), d.getDate()).toISOString() : null;
        return {
          id: c.id,
          patientName: patients.find(p => p.id === c.patientId)?.name || c.patientId,
          date: c.date,
          result,
          nextDate,
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [consultations, patients]);

  // P2-J : dashboard PTME — dernier statut PTME connu par patiente
  const ptmeDashboard = useMemo(() => {
    const byPatient = new Map<string, { name: string; statut: string; tar: string; cv: string; prophylaxie: string; date: string }>();
    for (const c of [...consultations].sort((a, b) => a.date.localeCompare(b.date))) {
      const ptme = c.specialtyData?.ptme as { statutVih?: string; regimenTar?: string; chargeVirale?: string; prophylaxieBebe?: string } | undefined;
      if (ptme?.statutVih) {
        byPatient.set(c.patientId, {
          name: patients.find(p => p.id === c.patientId)?.name || c.patientId,
          statut: ptme.statutVih,
          tar: ptme.regimenTar || '—',
          cv: ptme.chargeVirale || '—',
          prophylaxie: ptme.prophylaxieBebe || '—',
          date: c.date,
        });
      }
    }
    return Array.from(byPatient.entries()).map(([patientId, v]) => ({ patientId, ...v })).sort((a, b) => a.name.localeCompare(b.name));
  }, [consultations, patients]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-6">
      <div className="w-full md:w-1/3 lg:w-1/4 flex flex-col space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 flex items-center">
            <Clock className="w-5 h-5 mr-2 text-rose-600" />
            File Gynécologie
          </h2>
          <Badge variant="outline">{myPatients.length}</Badge>
        </div>
          {/* P1 : perdues de vue (G2-024) — relance des CPN en retard */}
          {pdlv.length > 0 && (
            <div className='p-3 bg-red-50 border border-red-200 rounded-xl space-y-1.5'>
              <p className="text-xs font-bold text-red-800">⚠ Perdues de vue — CPN à relancer ({pdlv.length})</p>
              {pdlv.slice(0, 5).map(l => (
                <p key={l.patientId} className='text-xs text-red-700 font-medium truncate'>
                  {l.patientName} — {l.lateDays} j de retard
                </p>
              ))}
            </div>
          )}
        
        <div className="space-y-3 overflow-y-auto max-h-[calc(100vh-140px)] pr-2">
          {medecinHorsService ? (
            <div className="p-8 text-center border border-amber-200 bg-amber-50 rounded-xl space-y-2">
              <ShieldAlert className="w-10 h-10 mx-auto text-amber-500" />
              <p className="font-semibold text-amber-900">Consultation réservée au service Gynécologie-Obstétrique</p>
              <p className="text-sm text-amber-800">
                Vous êtes affecté au service « {currentUser?.service} » — en mode polyclinique cloisonnée,
                ce module est accessible aux praticiens de gynécologie, aux sage-femmes et au super administrateur.
              </p>
            </div>
          ) : myPatients.length === 0 ? (
            <div className="p-8 text-center text-slate-500 border border-dashed rounded-xl">
              Aucune patiente en attente.
            </div>
          ) : (
            myPatients.map((p, index) => (
              <div 
                key={p.id}
                style={{ animationDelay: `${Math.min(index * 70, 560)}ms` }}
                onClick={() => handlePatientSelect(p.id)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handlePatientSelect(p.id); } }}
                tabIndex={0}
                role="button"
                aria-label={`Ouvrir le dossier de ${p.name}`}
                className={`p-4 rounded-xl border cursor-pointer transition-all animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-1 ${selectedPatientId === p.id ? 'border-rose-500 bg-rose-50 ring-1 ring-rose-500 shadow-sm' : 'border-slate-200 bg-white hover:border-rose-300 shadow-sm'}`}
              >
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h3 className="font-semibold text-slate-900 line-clamp-1">{p.name}</h3>
                    <p className="text-xs text-slate-500">{p.age} ans • {p.gender} • ID: {p.id}</p>
                  </div>
                  {p.status === 'hospitalized' ? (
                    <Badge variant="destructive">Hospitalisé{p.hospitalizedAt ? ` ${Math.max(1, Math.round((Date.now() - new Date(p.hospitalizedAt).getTime()) / 86400000))}j` : ''}</Badge>
                  ) : p.status === 'treated' ? (
                    <Badge variant="success">Traitée</Badge>
                  ) : (
                    <Badge variant="warning">En attente</Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="w-full md:w-2/3 lg:w-3/4">
        {selectedPatient ? (
          <Card className="h-full border-slate-200 shadow-sm flex flex-col">
            <CardHeader className="bg-slate-50/50 border-b border-slate-100 rounded-t-xl py-4 shrink-0">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-lg">
                    {selectedPatient.name.charAt(0)}
                  </div>
                  <div>
                    <CardTitle className="text-xl">{selectedPatient.name}</CardTitle>
                    <p className="text-sm text-slate-500">
                      ID: {selectedPatient.id} • {selectedPatient.age} ans • Tél: {selectedPatient.phone || 'Non renseigné'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <Badge variant="outline" className="bg-white text-rose-700 border-rose-200">Gynécologie/Obstétrique</Badge>
                  {selectedPatient.status === 'treated' && <Badge variant="success">Dossier Clôturé</Badge>}
                  {selectedPatient.status !== 'treated' && (
                    <Button type="button" onClick={() => setShowDictation(true)} size="sm" className="btn-sheen bg-gradient-to-r from-indigo-600 to-violet-600 shadow-glow rounded-xl">
                      <Mic className="w-4 h-4 mr-1.5" /> Dicter
                    </Button>
                  )}
                    {selectedPatient.status === 'hospitalized' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        onClick={() => {
                          if (window.confirm("Confirmer la sortie d'hospitalisation de " + selectedPatient.name + " ? Un résumé de séjour sera archivé au dossier.")) {
                            dischargePatient(selectedPatient.id);
                          }
                        }}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1.5" /> Sortir de l'hôpital
                      </Button>
                    )}
                    {/* Audit GO : protocoles d'urgence (S8) */}
                    {selectedPatient.status !== 'deceased' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-red-300 text-red-700 hover:bg-red-50 font-bold"
                        onClick={() => setShowProtoDialog(v => !v)}
                      >
                        <AlertTriangle className="w-4 h-4 mr-1.5" /> Protocole d'urgence
                      </Button>
                    )}
                    {/* Audit GO : déclaration de décès (maternel / mort-né) */}
                    {selectedPatient.status !== 'deceased' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-slate-400 text-slate-700 hover:bg-slate-100"
                        onClick={() => {
                          const type = window.prompt("Type de décès — saisir exactement : maternel, mort-ne, ou autre", "maternel");
                          if (!type) return;
                          const norm = type.trim().toLowerCase();
                          if (!['maternel', 'mort-ne', 'autre'].includes(norm)) { window.alert("Type invalide : maternel, mort-ne ou autre."); return; }
                          const note = window.prompt("Note / cause (optionnel) :", "");
                          if (window.confirm("Déclarer le décès de " + selectedPatient.name + " (" + norm + ") ? Action tracée au dossier.")) {
                            declareDeath(selectedPatient.id, norm as 'maternel' | 'mort-ne' | 'autre', note ?? undefined);
                            // Audit GO (G2-290) : certificat de décès imprimable
                            const w = window.open('', '_blank', 'width=620,height=800');
                            if (w) {
                              w.document.write(`<html lang="fr"><head><meta charset="utf-8"><title>Certificat de décès</title><style>body{font-family:Georgia,serif;padding:40px;color:#1e293b}.head{text-align:center;border-bottom:3px double #1e293b;padding-bottom:12px;margin-bottom:28px}.head h1{margin:4px 0;font-size:22px;letter-spacing:2px;text-transform:uppercase}h2{text-align:center;font-size:18px;margin:20px 0 26px;letter-spacing:3px;text-transform:uppercase}.field{display:flex;justify-content:space-between;border-bottom:1px solid #cbd5e1;padding:8px 2px;font-size:15px}.field b{font-weight:700}.foot{margin-top:50px;display:flex;justify-content:space-between;font-size:13px}.sig{border-top:1px solid #1e293b;width:220px;text-align:center;padding-top:4px}</style></head><body><div class="head"><h1>${hospitalProfile.name}</h1><div>${hospitalProfile.city} — République de Guinée</div></div><h2>Certificat de Décès</h2><div class="field"><span>Nom du/de la défunt(e)</span><b>${selectedPatient.name}</b></div><div class="field"><span>Dossier</span><b>${selectedPatient.id}</b></div><div class="field"><span>Type de décès</span><b>${norm === 'maternel' ? 'Décès maternel' : norm === 'mort-ne' ? 'Mort-né' : 'Autre'}</b></div><div class="field"><span>Date et heure</span><b>${new Date().toLocaleString('fr-FR')}</b></div><div class="field"><span>Cause / note</span><b>${note || '—'}</b></div><div class="field"><span>Médecin déclarant</span><b>${currentUser?.name ?? ''}</b></div><div class="foot"><div>Fait à ${hospitalProfile.city}, le ${new Date().toLocaleDateString('fr-FR')}</div><div class="sig">Signature et cachet</div></div><script>window.onload=()=>{window.print();}</script></body></html>`);
                              w.document.close();
                            }
                          }
                        }}
                      >
                        <AlertTriangle className="w-4 h-4 mr-1.5" /> Déclarer le décès
                      </Button>
                    )}
                    {/* P2 : SGBV */}
                    {selectedPatient.status !== 'deceased' && (
                      <Button type="button" variant="outline" size="sm" className="rounded-xl border-violet-300 text-violet-700 hover:bg-violet-50" onClick={() => setShowSgbv(!showSgbv)}>
                        SGBV
                      </Button>
                    )}
                </div>
              </div>
            </CardHeader>

            {/* P1 : bandeau épisode de grossesse + compteur OMS */}
            {activeEpisode && (
              <div className="px-6 py-3 bg-purple-600 text-white flex flex-wrap items-center gap-3">
                <span className="text-sm font-bold">🤰 Épisode de grossesse actif</span>
                <span className='text-xs bg-white/20 px-2 py-0.5 rounded-full'>DPA : {activeEpisode.dpa ? new Date(activeEpisode.dpa).toLocaleDateString('fr-FR') : '—'}</span>
                <span className='text-xs bg-white/20 px-2 py-0.5 rounded-full'>{contactsDone}/8 contacts OMS</span>
                {nextCpn && nextCpn.plannedDate && (
                  <span className='text-xs bg-white/20 px-2 py-0.5 rounded-full'>Prochain : contact {nextCpn.contact} ({nextCpn.sa} SA) — {new Date(nextCpn.plannedDate).toLocaleDateString('fr-FR')}</span>
                )}
              </div>
            )}

            {/* Audit GO : choix du protocole d'urgence */}
            {showProtoDialog && (
              <div className="px-6 py-3 bg-red-50 border-b-2 border-red-200 space-y-2">
                <p className="text-sm font-bold text-red-800">Démarrer un protocole d'urgence pour {selectedPatient.name} :</p>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(PROTOCOL_LABELS) as ('eclampsie' | 'hpp' | 'dystocie' | 'cordon' | 'sepsis')[]).map(t => (
                    <button key={t} type="button"
                      className="px-3 py-2 rounded-xl border-2 border-red-300 bg-white text-red-700 text-sm font-bold hover:bg-red-100 transition-colors"
                      onClick={() => { startEmergencyProtocol(selectedPatient.id, t); setShowProtoDialog(false); }}>
                      🚨 {PROTOCOL_LABELS[t]}
                    </button>
                  ))}
                </div>
                <button type="button" className="text-xs text-slate-400 underline" onClick={() => setShowProtoDialog(false)}>Annuler</button>
              </div>
            )}

            {/* Audit GO : bandeau protocole actif */}
            {(() => {
              const activeProtos = emergencyProtocols.filter(p => p.patientId === selectedPatient.id && !p.closedAt);
              if (activeProtos.length === 0) return null;
              return (
                <div className="px-6 py-3 bg-red-600 text-white animate-pulse">
                  <p className="text-sm font-bold flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-2" />
                    PROTOCOLE ACTIF — {activeProtos.map(p => `${PROTOCOL_LABELS[p.type]} (${Math.round((Date.now() - new Date(p.startedAt).getTime()) / 60000)} min)`).join(' • ')}
                  </p>
                  {activeProtos.map(p => (
                    <div key={p.id} className="mt-2 space-y-1">
                      {p.steps.map(st => (
                        <button key={st.id} type="button"
                          onClick={() => toggleProtocolStep(p.id, st.id)}
                          className={`w-full text-left text-xs px-3 py-1.5 rounded-lg border transition-colors ${st.doneAt ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-red-500 border-red-300 text-white hover:bg-red-400'}`}>
                          {st.doneAt ? '✅' : '⬜'} {st.label} {st.doneAt && <span className="opacity-70">({new Date(st.doneAt).toLocaleTimeString('fr-FR')})</span>}
                        </button>
                      ))}
                      <button type="button"
                        onClick={() => {
                          const outcome = window.prompt('Résultat du protocole (ex : stabilisée, transférée, near-miss, décès) :', 'stabilisée');
                          if (outcome) {
                            closeEmergencyProtocol(p.id, outcome);
                            const cert = window.confirm('Imprimer le certificat / trace du protocole ?');
                            if (cert) {
                              const w = window.open('', '_blank', 'width=620,height=700');
                              if (w) {
                                w.document.write(`<html><head><title>Protocole ${p.type}</title><style>body{font-family:Georgia,serif;padding:40px} .step{margin:6px 0;font-size:14px} .done{color:#047857}</style></head><body><h2>Protocole — ${PROTOCOL_LABELS[p.type]}</h2><p><b>Patient(e) :</b> ${p.patientName}</p><p><b>Début :</b> ${new Date(p.startedAt).toLocaleString('fr-FR')}</p><p><b>Résultat :</b> ${outcome}</p><hr>${p.steps.map(st => `<p class="step ${st.doneAt ? 'done' : ''}">${st.doneAt ? '✅' : '⬜'} ${st.label} ${st.doneAt ? '— ' + new Date(st.doneAt).toLocaleTimeString('fr-FR') : ''}</p>`).join('')}<hr><p><b>Opérateur :</b> ${currentUser?.name ?? ''}</p></body></html>`);
                                w.document.close();
                              }
                            }
                          }
                        }}
                        className="w-full mt-2 text-xs font-bold bg-white text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-50">
                        Clôturer le protocole
                      </button>
                    </div>
                  ))}
                </div>
              );
            })()}

            <CardContent className="p-0 flex-1 flex flex-col">
            {/* P2 : SGBV */}
            {showSgbv && selectedPatient && (
              <SgbvPanel
                patientName={selectedPatient.name}
                patientId={selectedPatient.id}
                initial={selectedPatient.sgbv}
                onSave={data => updatePatient(selectedPatient.id, { sgbv: { ...data, markedAt: new Date().toISOString() } })}
                onClose={() => setShowSgbv(false)}
              />
            )}
              <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
                <div className="px-6 pt-4 border-b border-slate-100 shrink-0">
                  <TabsList className="w-full sm:w-auto grid w-full grid-cols-3">
                    <TabsTrigger value="history">Historique & Triage</TabsTrigger>
                    <TabsTrigger value="consultation" disabled={selectedPatient.status === 'treated' && !isNewConsultationEnabled}>Examen Clinique</TabsTrigger>
                    <TabsTrigger value="diagnosis" disabled={selectedPatient.status === 'treated' && !isNewConsultationEnabled}>Diagnostics & Actes</TabsTrigger>
                  </TabsList>
                </div>

                <div className="p-6 overflow-y-auto flex-1 h-[calc(100vh-280px)]">
                  <TabsContent value="history" className="mt-0 space-y-6">
                    {gynecoTriage && (
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-rose-50 rounded-xl border border-rose-100 relative">
                        <div className="md:col-span-4 pb-2 border-b border-rose-100 font-semibold text-rose-800 flex items-center">
                           <Activity className="w-4 h-4 mr-2" /> Triage Réception
                        </div>
                        <div><p className="text-xs text-rose-500 uppercase tracking-wider font-bold">Motif</p><p className="font-medium text-slate-800">{gynecoTriage.motifPrincipal}</p></div>
                        <div><p className="text-xs text-rose-500 uppercase tracking-wider font-bold">Situation</p><p className="font-medium text-slate-800">{gynecoTriage.situationObstetricale}</p></div>
                        <div><p className="text-xs text-rose-500 uppercase tracking-wider font-bold">Gravida/Para</p><p className="font-medium text-slate-800">G{gynecoTriage.grossessesAnterieures} P{gynecoTriage.parites}</p></div>
                        <div><p className="text-xs text-rose-500 uppercase tracking-wider font-bold">Age Gestationnel</p><p className="font-medium text-slate-800">{gynecoTriage.ageGestationnel || '-'}</p></div>
                        {gynecoTriage.urgence && (
                          <div className="md:col-span-4 mt-2 p-3 bg-red-100 text-red-800 border border-red-200 rounded-lg text-sm font-semibold flex items-center">
                            <AlertCircle className="w-4 h-4 mr-2" /> Urgence Signalée : {gynecoTriage.urgenceDesc}
                          </div>
                        )}
                      </div>
                    )}
                    
                    <div className="flex justify-between items-center">
                      <h3 className="text-lg font-semibold flex items-center"><History className="w-5 h-5 mr-2 text-slate-500"/> Historique Gynéco-Obstétrical</h3>
                        {/* Export PDF du dossier complet (audit : bouton était manquant) */}
                        {selectedPatient && (
                          <Button onClick={() => setShowPDFExport(true)} variant="outline" size="sm" className="rounded-xl shrink-0">
                            <FileText className="w-4 h-4 mr-1.5" /> Exporter le dossier
                          </Button>
                        )}
                      {selectedPatient.status === 'treated' && !isNewConsultationEnabled && (
                        <Button onClick={startNewConsultation} size="sm" className="bg-rose-600 hover:bg-rose-700">
                          <Stethoscope className="w-4 h-4 mr-2" />
                          Nouvelle Consultation
                        </Button>
                      )}
                    </div>

                    {(!selectedPatient.history || selectedPatient.history.length === 0) ? (
                      <p className="text-slate-500 italic text-sm p-4 bg-slate-50 rounded-xl border border-dashed">Aucun historique disponible pour ce patient.</p>
                    ) : (
                      <div className="relative border-l-2 border-slate-200 ml-4 pl-6 space-y-6">
                        {selectedPatient.history.map((consultId, idx) => {
                          const cons = consultations.find(c => c.id === consultId);
                          if (!cons) return null;
                          return (
                            <div key={cons.id} className="relative p-5 border border-slate-200 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow">
                              <div className="absolute -left-[35px] top-5 w-4 h-4 rounded-full bg-rose-500 border-4 border-white shadow-sm" />
                              <div className="flex justify-between items-start pb-3 border-b border-slate-100 mb-3">
                                <div>
                                  <div className="font-bold text-slate-800">
                                    {new Date(cons.date).toLocaleDateString()}
                                  </div>
                                  <div className="text-xs text-rose-600 font-semibold uppercase tracking-wider mt-1 flex items-center">
                                    <Activity className="w-3 h-3 mr-1" /> {cons.specialtyType || 'Consultation'}
                                  </div>
                                </div>
                                <div className="text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full font-medium">
                                  Dr. {users.find(u => u.id === cons.doctorId)?.name || 'Consultant'}
                                </div>
                              </div>
                              
                              <div className="text-sm space-y-3">
                                <div><span className="font-semibold text-slate-700">📌 Motif:</span> {cons.chiefComplaint || '-'}</div>
                                <div className="grid grid-cols-4 gap-2 text-xs py-2 bg-slate-50 rounded-lg px-3 border border-slate-100">
                                  <div><span className="font-semibold text-slate-600">Temp:</span> {cons.vitals?.temperature || '-'}</div>
                                  <div><span className="font-semibold text-slate-600">TA:</span> {cons.vitals?.bloodPressure || '-'}</div>
                                  <div><span className="font-semibold text-slate-600">Pouls:</span> {cons.vitals?.heartRate || '-'}</div>
                                  <div><span className="font-semibold text-slate-600">Poids:</span> {cons.vitals?.weight || '-'}</div>
                                </div>
                                {renderHistoryDetails(cons)}
                                {cons.finalDiagnosis && (
                                  <div className="pt-2 border-t border-slate-50 text-indigo-700 bg-indigo-50/50 p-2 rounded-lg mt-2 font-medium">
                                    <span className="text-indigo-900">Conclusion:</span> {cons.finalDiagnosis}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        }).reverse()}
                      </div>
                    )}

                    {/* Dossier longitudinal : résultats labo, imagerie, soins (audit B2) */}
                    <div>
                      <RecordsSectionTitle count={selectedPatient.medicalRecords?.length || 0} />
                      <RecordsTimeline records={selectedPatient.medicalRecords} />
                    </div>
                  </TabsContent>

                  <TabsContent value="consultation" className="mt-0 space-y-8">
                    <form id="consultation-form" onSubmit={(e) => { e.preventDefault(); setShowClotureDialog(true); }} className="space-y-8">
                      {/* Refonte flux : réception formalisée des transmissions des intervenants */}
                      {selectedPatient && <ResultsInboxCard patient={selectedPatient} />}
                      {selectedPatient && <PatientDocuments patient={selectedPatient} />}
                      {/* Dictée médicale : remplissage vocal du formulaire */}
                      <div className="rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/50 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div className="flex items-start">
                          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center mr-3 shrink-0">
                            <Mic className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-slate-900">Dictez votre examen</h3>
                            <p className="text-sm text-slate-600 mt-0.5">
                              Parlez librement : l'IA transcrit et remplit les champs du formulaire pour vous.
                              Vous validez avant application.
                            </p>
                          </div>
                        </div>
                        <Button type="button" onClick={() => setShowDictation(true)} size="lg" className="bg-rose-600 hover:bg-rose-700 shadow-md shrink-0">
                          <Mic className="w-5 h-5 mr-2" /> Dicter l'examen
                        </Button>
                      </div>

                      {dictatedSections.length > 0 && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex items-start justify-between gap-3 animate-in fade-in duration-300">
                          <div className="flex items-start text-sm text-emerald-900">
                            <Activity className="w-5 h-5 mr-3 mt-0.5 shrink-0 text-emerald-600" />
                            <div>
                              <strong>{dictatedSections.length} section{dictatedSections.length > 1 ? 's' : ''} remplie{dictatedSections.length > 1 ? 's' : ''} par dictée</strong> : {dictatedSections.join(', ')}.
                              <span className="text-emerald-700"> Relisez et ajustez librement les champs ci-dessous avant de clôturer.</span>
                            </div>
                          </div>
                          <button onClick={() => setDictatedSections([])} className="text-emerald-400 hover:text-emerald-700 shrink-0" title="Masquer">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                      
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <label className="text-sm font-semibold text-slate-800 mb-3 block">Type d'Évaluation <span className="text-rose-500">*</span></label>
                        <div className="flex flex-wrap gap-2">
                          {consultTypes.map(type => (
                            <button
                              key={type.id}
                              type="button"
                              onClick={() => setConsultType(type.id)}
                              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                                consultType === type.id 
                                  ? 'bg-rose-600 text-white shadow-md ring-2 ring-rose-200 ring-offset-2' 
                                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {type.label}
                            </button>
                          ))}
                        </div>
                        {/* Refonte flux : guide du type sélectionné — à quoi ça sert,
                            quand le choisir, et rappel que seuls ces champs sont requis */}
                        {(() => {
                          const sel = consultTypes.find(t => t.id === consultType);
                          if (!sel) return null;
                          return (
                            <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200">
                              <p className="text-xs font-bold text-rose-900">{sel.desc}</p>
                              <p className="text-xs text-rose-700 mt-1"><span className="font-semibold">Quand le choisir :</span> {sel.when}</p>
                              <p className="text-[11px] text-rose-500 mt-1">Seuls les champs de ce type d'évaluation sont demandés — vous n'avez pas à remplir les autres sections.</p>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        {/* LEFT COLUMN: BASE INFO */}
                        <div className="space-y-8 border-r border-slate-100 pr-0 lg:pr-8">
                          <div>
                            <h3 className="text-md font-semibold mb-4 flex items-center text-slate-800"><AlertCircle className="w-5 h-5 mr-2 text-slate-400"/> Motif et Antécédents</h3>
                            <div className="space-y-4">
                              <div>
                                <label htmlFor="f-gynecopage-722" className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">Motif Principal</label>
                                <Input id="f-gynecopage-722" value={chiefComplaint} onChange={e => setChiefComplaint(e.target.value)} placeholder="Raison de la venue..." className="bg-white" />
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">ATCD Médicaux</label>
                                  <Textarea value={historyCards.medical} onChange={e => setHistoryCards({...historyCards, medical: e.target.value})} placeholder="Diabète, HTA..." className="min-h-[60px] bg-white"/>
                                </div>
                                <div>
                                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">ATCD Chirurgicaux</label>
                                  <Textarea value={historyCards.surgical} onChange={e => setHistoryCards({...historyCards, surgical: e.target.value})} placeholder="Césarienne, myomectomie..." className="min-h-[60px] bg-white"/>
                                </div>
                              </div>
                            </div>
                          </div>

                          <div>
                            <h3 className="text-md font-semibold mb-4 flex items-center text-slate-800"><HeartPulse className="w-5 h-5 mr-2 text-slate-400"/> Constantes Vitales</h3>
                            <div className="grid grid-cols-2 gap-3">
                              <div><label htmlFor="f-gynecopage-741" className="text-xs font-semibold text-slate-500 block mb-1">Tension (TA)</label><Input value={vitals.bloodPressure} onChange={e => setVitals({...vitals, bloodPressure: e.target.value})} placeholder="ex: 120/80" className="bg-white h-9"/></div>
                              <div><label htmlFor="f-gynecopage-742" className="text-xs font-semibold text-slate-500 block mb-1">Poids (kg)</label><Input id="f-gynecopage-741" value={vitals.weight} onChange={e => setVitals({...vitals, weight: e.target.value})} placeholder="ex: 65" className="bg-white h-9"/></div>
                              <div><label htmlFor="f-gynecopage-743" className="text-xs font-semibold text-slate-500 block mb-1">Pouls (bpm)</label><Input id="f-gynecopage-742" value={vitals.heartRate} onChange={e => setVitals({...vitals, heartRate: e.target.value})} placeholder="ex: 80" className="bg-white h-9"/></div>
                              <div><label className="text-xs font-semibold text-slate-500 block mb-1">Temp. (°C)</label><Input id="f-gynecopage-743" value={vitals.temperature} onChange={e => setVitals({...vitals, temperature: e.target.value})} placeholder="ex: 37.2" className="bg-white h-9"/></div>
                            </div>
                          </div>
                        </div>

                        {/* RIGHT COLUMN: DYNAMIC SPECIALTY FIELDS */}
                        <div className="space-y-8">
                          
                          {consultType === 'generale' && (
                            <div className="bg-white p-6 rounded-xl border border-slate-200">
                               <h3 className="text-md font-semibold mb-4 flex items-center text-slate-800">Consultation Générale</h3>
                               <p className="text-sm text-slate-500 mb-4">Utilisez ce module pour documenter une évaluation générale avant d'orienter vers une prise en charge spécifique si nécessaire.</p>
                               <div className="space-y-4">
                                  <div>
                                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">Examen Physique Général</label>
                                    <Textarea placeholder="Inspection, palpation, auscultation..." className="min-h-[120px]" />
                                  </div>
                               </div>
                            </div>
                          )}

                          {consultType === 'gyneco' && (
                            <div className="bg-rose-50/50 p-6 rounded-xl border border-rose-100 space-y-4">
                               <h3 className="text-md font-semibold mb-4 flex items-center text-rose-800"><User className="w-5 h-5 mr-2"/>Gynécologie</h3>
                               <div className="grid grid-cols-2 gap-4">
                                  <div><label htmlFor="f-gynecopage-769" className="text-xs font-semibold text-slate-500 block mb-1">Douleurs pelviennes</label><Input value={gyneco.douleurs} onChange={e=>setGyneco({...gyneco, douleurs: e.target.value})} className="bg-white"/></div>
                                  <div><label htmlFor="f-gynecopage-770" className="text-xs font-semibold text-slate-500 block mb-1">Saignements/Pertes</label><Input id="f-gynecopage-769" value={gyneco.saignements} onChange={e=>setGyneco({...gyneco, saignements: e.target.value})} className="bg-white"/></div>
                               </div>
                               <div><label className="text-xs font-semibold text-slate-500 block mb-1">Troubles du cycle</label><Input id="f-gynecopage-770" value={gyneco.troublesCycle} onChange={e=>setGyneco({...gyneco, troublesCycle: e.target.value})} className="bg-white"/></div>
                               
                               <div className="pt-2 border-t border-rose-100">
                                  <h4 className="text-sm font-semibold text-slate-700 mb-3">Examen Gynécologique</h4>
                                  <div className="space-y-3">
                                    <div><label className="text-xs font-semibold text-slate-500 block mb-1">Examen au Spéculum</label><Textarea value={gyneco.speculum} onChange={e=>setGyneco({...gyneco, speculum: e.target.value})} className="min-h-[60px] bg-white"/></div>
                                    <div><label className="text-xs font-semibold text-slate-500 block mb-1">Toucher Vaginal (TV)</label><Textarea value={gyneco.tv} onChange={e=>setGyneco({...gyneco, tv: e.target.value})} className="min-h-[60px] bg-white"/></div>
                                    <div><label className="text-xs font-semibold text-slate-500 block mb-1">Examen Mammaire & Frottis</label><Textarea value={gyneco.mammaire} onChange={e=>setGyneco({...gyneco, mammaire: e.target.value})} className="min-h-[60px] bg-white"/></div>
                                  </div>

                                  {/* P2 : screening cancer du col */}
                                  <div className="mt-3 p-3 bg-white rounded-lg border border-teal-200 space-y-2">
                                    <h4 className="text-xs font-bold text-teal-900">Screening cancer du col</h4>
                                    <div className="flex flex-wrap gap-1.5">
                                      {(['iva_neg', 'iva_pos', 'pap_normal', 'pap_ascus', 'pap_lsil', 'pap_hsil', 'hpv_neg', 'hpv_pos'] as const).map(r => (
                                        <button key={r} type="button"
                                          onClick={() => setScreeningResult(screeningResult === r ? '' : r)}
                                          className={`text-[11px] font-bold px-2 py-1 rounded-md border transition-colors ${screeningResult === r ? 'bg-teal-600 text-white border-teal-600' : 'bg-white text-teal-700 border-teal-200 hover:bg-teal-50'}`}>
                                          {r.replace('pap_', 'Pap ').replace('iva_', 'IVA ').replace('hpv_', 'HPV ').replace('_', ' ')}
                                        </button>
                                      ))}
                                    </div>
                                    {screeningResult && (
                                      <p className={`text-xs font-semibold px-2 py-1.5 rounded ${screeningResult.includes('pos') || screeningResult.includes('hsil') ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                                        📋 {cervicalRecommendation(screeningResult as never)}
                                      </p>
                                    )}
                                  </div>
                                  <InfertilityPanel
                                    initial={selectedPatient.infertility}
                                    onSave={data => { if (updatePatient) updatePatient(selectedPatient.id, { infertility: data }); }}
                                  />
                               </div>
                            </div>
                          )}

                          {(consultType === 'cpn' || consultType === 'suivi') && (
                            <div className="bg-purple-50/50 p-6 rounded-xl border border-purple-100 space-y-4">
                               <h3 className="text-md font-semibold mb-4 flex items-center text-purple-800"><Baby className="w-5 h-5 mr-2"/>{consultType === 'cpn' ? 'Consultation Prénatale' : 'Suivi de Grossesse'}</h3>
                               
                               {consultType === 'cpn' && (
                                 <select className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm mb-2" value={cpn.typeCpn} onChange={e=>setCpn({...cpn, typeCpn: e.target.value})}>
                                    <option>CPN 1 (avant 12 SA)</option><option>CPN 2 (16-24 SA)</option><option>CPN 3 (28-32 SA)</option><option>CPN 4 (34-36 SA)</option><option>CPN Supplémentaire</option>
                                 </select>
                               )}

                               <div className="grid grid-cols-2 gap-3">
                                  <div><label htmlFor="f-gynecopage-796" className="text-xs font-semibold text-slate-500 block mb-1">DDR</label><Input type="date" value={cpn.ddr} onChange={e=>{ const ddr=e.target.value; const dpa=computeDpaFromDdr(ddr); const sa=computeSaFromDdr(ddr); setCpn(c=>({...c, ddr, dpa: dpa ?? c.dpa, sa: sa ?? c.sa })); }} className="bg-white"/></div>
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">DPA (auto)</label><Input type="date" value={cpn.dpa} onChange={e=>setCpn({...cpn, dpa: e.target.value})} className="bg-white"/></div>
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">SA Actuel (auto)</label><Input id="f-gynecopage-796" value={cpn.sa} onChange={e=>setCpn({...cpn, sa: e.target.value})} placeholder="ex: 24 SA" className="bg-white"/></div>
                               </div>

                               <div className="grid grid-cols-3 gap-3">
                                  <div><label htmlFor="f-gynecopage-801" className="text-xs font-semibold text-slate-500 block mb-1">HA (cm)</label><Input value={cpn.hu} onChange={e=>setCpn({...cpn, hu: e.target.value})} className="bg-white"/></div>
                                  <div><label htmlFor="f-gynecopage-802" className="text-xs font-semibold text-slate-500 block mb-1">BCF (bpm)</label><Input id="f-gynecopage-801" value={cpn.bcf} onChange={e=>setCpn({...cpn, bcf: e.target.value})} className="bg-white"/></div>
                                  <div><label htmlFor="f-gynecopage-803" className="text-xs font-semibold text-slate-500 block mb-1">MAF</label><Input id="f-gynecopage-802" value={cpn.maf} onChange={e=>setCpn({...cpn, maf: e.target.value})} placeholder="Présent" className="bg-white"/></div>
                               </div>

                               <div><label className="text-xs font-semibold text-slate-500 block mb-1">Présentation fœtale</label><Input id="f-gynecopage-803" value={cpn.presentation} onChange={e=>setCpn({...cpn, presentation: e.target.value})} placeholder="Céphalique..." className="bg-white"/></div>

                               <div className="pt-2 border-t border-purple-100">
                                  <h4 className="text-sm font-semibold text-slate-700 mb-3">Dépistage & Bilan</h4>
                                  <div className="grid grid-cols-2 gap-3">
                                    <div><label htmlFor="f-gynecopage-811" className="text-xs font-semibold text-slate-500 block mb-1">Protéinurie</label><Input value={cpn.proteinesUrine} onChange={e=>setCpn({...cpn, proteinesUrine: e.target.value})} className="bg-white"/></div>
                                    <div><label className="text-xs font-semibold text-slate-500 block mb-1">Œdèmes</label><Input id="f-gynecopage-811" value={cpn.oedemes} onChange={e=>setCpn({...cpn, oedemes: e.target.value})} className="bg-white"/></div>
                                  </div>
                                  <div className="mt-3"><label className="text-xs font-semibold text-slate-500 block mb-1">Compte-rendu Écho</label><Textarea value={cpn.echo} onChange={e=>setCpn({...cpn, echo: e.target.value})} className="min-h-[60px] bg-white"/></div>
                               </div>

                               {/* P1 : calendrier 8 contacts OMS 2016 (G2-021) */}
                               {activeEpisode && contactSchedule.length > 0 && (
                                 <div className="p-4 bg-white rounded-lg border border-purple-200 space-y-2">
                                   <h4 className="text-sm font-bold text-purple-900 flex items-center justify-between">
                                     <span>Calendrier OMS 2016 — 8 contacts</span>
                                     <span className="text-xs font-semibold text-purple-700">{contactsDone}/8 contacts</span>
                                   </h4>
                                   <div className="overflow-x-auto">
                                     <table className="w-full text-xs">
                                       <thead>
                                         <tr className="text-left text-slate-500 border-b border-slate-200">
                                           <th className="py-1 pr-2 font-semibold">Contact</th>
                                           <th className="py-1 pr-2 font-semibold">SA</th>
                                           <th className="py-1 pr-2 font-semibold">Date prévue</th>
                                           <th className="py-1 font-semibold">Statut</th>
                                         </tr>
                                       </thead>
                                       <tbody>
                                         {contactSchedule.map(r => (
                                           <tr key={r.contact} className="border-b border-slate-100 last:border-0">
                                             <td className="py-1 pr-2 font-bold text-purple-800">CPN {r.contact}</td>
                                             <td className="py-1 pr-2">{r.sa} SA</td>
                                             <td className='py-1 pr-2'>{r.plannedDate ? new Date(r.plannedDate).toLocaleDateString('fr-FR') : '—'}</td>
                                             <td className="py-1">
                                             {r.status === 'done' && <span className='text-emerald-700 font-semibold'>✓ Honorée</span>}
                                             {r.status === 'late' && <span className='text-red-600 font-bold'>⚠ En retard</span>}
                                             {r.status === 'upcoming' && <span className='text-sky-600 font-medium'>À venir</span>}
                                             </td>
                                           </tr>
                                         ))}
                                       </tbody>
                                     </table>
                                   </div>
                                 </div>
                               )}

                               {/* Calendrier post-natal OMS (CPoN X/4) — ancré à la naissance */}
                               {(() => {
                                 const closedEp = pregnancies.find(e => e.patientId === selectedPatientId && e.status === 'closed' && e.issue === 'accouchement');
                                 const birthLabor = labors.find(l => l.patientId === selectedPatientId && l.outcome === 'naissance' && l.status === 'closed');
                                 const birthDate = closedEp?.closedAt || birthLabor?.closedAt;
                                 if (!birthDate) return null;
                                 const postnatalConsults = (selectedPatient?.history || [])
                                   .map(id => consultations.find(c => c.id === id))
                                   .filter(c => c && c.specialtyType === 'postpartum')
                                   .map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }));
                                 const rows = buildPostnatalSchedule(birthDate, postnatalConsults);
                                 const done = countDoneCpon(rows);
                                 const next = nextCpon(rows);
                                 return (
                                   <div className="p-4 bg-orange-50 rounded-lg border border-orange-200 space-y-2">
                                     <h4 className="text-sm font-bold text-orange-900 flex items-center justify-between">
                                       <span>Calendrier post-natal (OMS)</span>
                                       <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${done === 4 ? 'bg-emerald-600 text-white' : 'bg-orange-200 text-orange-800'}`}>{done}/4 contacts</span>
                                     </h4>
                                     {next && <p className="text-xs text-orange-800">Prochaine : <b>{next.contact}</b> (J{next.day}) — prévue le {new Date(next.plannedDate).toLocaleDateString('fr-FR')}{next.status === 'late' && ' — ⚠ en retard'}</p>}
                                     <table className="w-full text-xs">
                                       <thead><tr className="text-left text-orange-800 border-b border-orange-200">
                                         <th className="py-1 pr-2 font-semibold">Contact</th>
                                         <th className="py-1 pr-2 font-semibold">Jour</th>
                                         <th className="py-1 pr-2 font-semibold">Date prévue</th>
                                         <th className="py-1 pr-2 font-semibold">Réalisée</th>
                                         <th className="py-1 font-semibold">Statut</th>
                                       </tr></thead>
                                       <tbody>
                                         {rows.map(r => (
                                           <tr key={r.contact} className="border-b border-orange-100 last:border-0">
                                             <td className="py-1 pr-2 font-bold text-orange-800">{r.contact}</td>
                                             <td className="py-1 pr-2">J{r.day}</td>
                                             <td className="py-1 pr-2">{new Date(r.plannedDate).toLocaleDateString('fr-FR')}</td>
                                             <td className="py-1 pr-2">{r.doneAt ? new Date(r.doneAt).toLocaleDateString('fr-FR') : '—'}</td>
                                             <td className="py-1">
                                               {r.status === 'done' && <span className="text-emerald-700 font-semibold">✓ Honorée</span>}
                                               {r.status === 'late' && <span className="text-red-600 font-bold">⚠ En retard</span>}
                                               {r.status === 'upcoming' && <span className="text-sky-600 font-medium">À venir</span>}
                                             </td>
                                           </tr>
                                         ))}
                                       </tbody>
                                     </table>
                                   </div>
                                 );
                               })()}

                               {/* P1 : plan de naissance (G2-028) */}
                               {activeEpisode && (
                                 <div className="p-4 bg-amber-50 rounded-lg border border-amber-200 space-y-2">
                                   <h4 className="text-sm font-bold text-amber-900 flex items-center justify-between">
                                     <span>Plan de naissance</span>
                                     <button type='button' className='text-[11px] font-semibold text-amber-700 hover:text-amber-900 underline'
                                       onClick={() => {
                                         if (!activeEpisode) return;
                                         updateBirthPlan(activeEpisode.id, {
                                           lieu: bpLieu || activeEpisode.birthPlan?.lieu,
                                           transport: bpTransport || activeEpisode.birthPlan?.transport,
                                           accompagnant: bpAccompagnant || activeEpisode.birthPlan?.accompagnant,
                                           donneurSang: bpDonneur || activeEpisode.birthPlan?.donneurSang,
                                           donneurSangGroupe: bpDonneurGroupe || activeEpisode.birthPlan?.donneurSangGroupe,
                                         });
                                         setBpLieu(''); setBpTransport(''); setBpAccompagnant(''); setBpDonneur(''); setBpDonneurGroupe('');
                                       }}>
                                       Enregistrer le plan
                                     </button>
                                   </h4>
                                   <div className="grid grid-cols-2 gap-2">
                                     <Input value={bpLieu} onChange={e => setBpLieu(e.target.value)} placeholder='Lieu souhaité' className='bg-white text-sm' />
                                     <Input value={bpTransport} onChange={e => setBpTransport(e.target.value)} placeholder='Transport' className='bg-white text-sm' />
                                     <Input value={bpAccompagnant} onChange={e => setBpAccompagnant(e.target.value)} placeholder='Accompagnant(e)' className='bg-white text-sm' />
                                     <div className="flex gap-1">
                                       <Input value={bpDonneur} onChange={e => setBpDonneur(e.target.value)} placeholder='Donneur de sang' className='bg-white text-sm' />
                                       <Input value={bpDonneurGroupe} onChange={e => setBpDonneurGroupe(e.target.value)} placeholder="Groupe" className="bg-white text-sm w-24" />
                                     </div>
                                   </div>
                                 </div>
                               )}

                               {/* P2 : PTME (G2-226→240) — gestion VIH+ pendant la grossesse */}
                               <div className="p-4 bg-white rounded-lg border border-cyan-200 space-y-2">
                                 <h4 className="text-sm font-bold text-cyan-900 flex items-center justify-between">
                                   <span>🧬 PTME — Prévention de la Transmission Mère-Enfant</span>
                                 </h4>
                                 <div className="flex flex-wrap gap-2">
                                   {(['neg', 'pos', 'inconnu'] as const).map(st => (
                                     <button key={st} type="button"
                                       onClick={() => setVihStatut(st)}
                                       className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${vihStatut === st ? 'bg-cyan-600 text-white border-cyan-600' : 'bg-white text-cyan-700 border-cyan-200 hover:bg-cyan-50'}`}>
                                       {st === 'pos' ? 'VIH+' : st === 'neg' ? 'VIH−' : 'Inconnu'}
                                     </button>
                                   ))}
                                 </div>
                                 {vihStatut === 'pos' && (
                                   <div className="pt-2 space-y-2">
                                     <p className="text-xs font-bold text-cyan-800">Ordres PTME auto-générés :</p>
                                     <div className="flex flex-wrap gap-1">
                                       {ptmeOrders('pos').map(ord => (
                                         <span key={ord} className="text-xs bg-cyan-50 text-cyan-700 px-2 py-0.5 rounded border border-cyan-200">{ord}</span>
                                       ))}
                                     </div>
                                     <div className="grid grid-cols-2 gap-2">
                                       <Input value={ptmeCv} onChange={e => setPtmeCv(e.target.value)} placeholder="Charge virale (copies/ml)" className="bg-white text-sm" />
                                       <Input value={ptmeRegimen} onChange={e => setPtmeRegimen(e.target.value)} placeholder="TAR: TDF+3TC+DTG" className="bg-white text-sm" />
                                     </div>
                                     <div>
                                       <label className="text-xs font-semibold text-slate-500 block mb-1">Prophylaxie du nourrisson</label>
                                       <p className="text-xs bg-cyan-50 px-2 py-1.5 rounded border border-cyan-200 text-cyan-800 font-medium">
                                         {prophylaxieNourrisson(!ptmeCv || parseInt(ptmeCv) > 50, ptmeAllaitement)}
                                       </p>
                                     </div>
                                     <div className="overflow-x-auto">
                                       <p className="text-xs font-semibold text-cyan-800 mb-1">Suivi du nourrisson :</p>
                                       <div className="flex flex-wrap gap-1">
                                         {PTME_BABY_SCHEDULE.map(t => (
                                           <span key={t.age} className="text-xs bg-slate-50 text-slate-600 px-2 py-0.5 rounded border border-slate-200">{t.label} — {t.age}</span>
                                         ))}
                                       </div>
                                     </div>
                                   </div>
                                 )}
                               </div>

                               {/* Audit GO : alertes cliniques obstétricales temps réel */}
                               {cpnAlerts.length > 0 && (
                                 <div className="p-4 bg-red-50 border-2 border-red-300 rounded-xl space-y-1.5 animate-in fade-in duration-200">
                                   <p className="font-bold text-red-800 text-sm flex items-center"><AlertTriangle className="w-4 h-4 mr-2"/>Alertes obstétricales</p>
                                   {cpnAlerts.map((a, i) => (
                                     <p key={i} className={`text-sm font-semibold ${a.level === 'critical' ? 'text-red-700' : 'text-amber-700'}`}>{a.message}</p>
                                   ))}
                                 </div>
                               )}

                               {/* Audit GO : calendrier VAT de la femme enceinte */}
                               <div className="p-4 bg-white rounded-lg border border-purple-200 space-y-2">
                                 <h4 className="text-sm font-bold text-purple-900 flex items-center"><Syringe className="w-4 h-4 mr-2"/>Calendrier VAT (vaccin antitétanique)</h4>
                                 <div className="flex flex-wrap gap-2">
                                   {VAT_CALENDAR.map(v => {
                                     const done = (selectedPatient?.vatDoses || []).some(d => d.dose === v.dose);
                                     return (
                                       <button key={v.dose} type="button"
                                         onClick={() => {
                                           if (!selectedPatient || !updatePatient) return;
                                           const doses = (selectedPatient.vatDoses || []).some(d => d.dose === v.dose)
                                             ? (selectedPatient.vatDoses || []).filter(d => d.dose !== v.dose)
                                             : [...(selectedPatient.vatDoses || []), { dose: v.dose, date: new Date().toISOString().slice(0,10) }];
                                           updatePatient(selectedPatient.id, { vatDoses: doses });
                                         }}
                                         className={`text-xs font-bold px-3 py-1.5 rounded-lg border transition-colors ${done ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'}`}
                                         title={v.label}>
                                         {v.dose}{done ? ' ✓' : ''}
                                       </button>
                                     );
                                   })}
                                 </div>
                                 <p className="text-xs text-slate-500">
                                   {(selectedPatient?.vatDoses || []).length === 0
                                     ? 'Prochaine dose : VAT 1 dès ce contact'
                                     : nextVatDose(selectedPatient?.vatDoses).complete
                                       ? '✓ Carnet complet (5 doses) — immunité à vie'
                                       : `Prochaine dose : ${nextVatDose(selectedPatient?.vatDoses).next}`}
                                 </p>
                               </div>
                            </div>
                          )}

                          {consultType === 'accouchement' && (
                            <div className="bg-indigo-50/50 p-6 rounded-xl border border-indigo-100 space-y-4">
                               <h3 className="text-md font-semibold mb-4 flex items-center text-indigo-800"><Activity className="w-5 h-5 mr-2"/>Accouchement / Partogramme</h3>
                               
                               <div className="grid grid-cols-2 gap-3">
                                  <div><label htmlFor="f-gynecopage-824" className="text-xs font-semibold text-slate-500 block mb-1">Dilatation (cm)</label><Input type="number" value={accouchement.dilatation} onChange={e=>setAccouchement({...accouchement, dilatation: e.target.value})} className="bg-white"/></div>
                                  <div><label htmlFor="f-gynecopage-825" className="text-xs font-semibold text-slate-500 block mb-1">Membranes</label>
                                    <select id="f-gynecopage-824" className="w-full h-9 rounded-md border border-slate-300 bg-white px-2 text-sm" value={accouchement.membranes} onChange={e=>setAccouchement({...accouchement, membranes: e.target.value})}>
                                      <option></option><option>Intactes</option><option>Rompues (Clair)</option><option>Rompues (Méconial)</option>
                                    </select>
                                  </div>
                               </div>
                               
                               <div className="grid grid-cols-2 gap-3">
                                  <div><label htmlFor="f-gynecopage-833" className="text-xs font-semibold text-slate-500 block mb-1">Mode d'Accouch.</label>
                                    <select id="f-gynecopage-833" className="w-full h-9 rounded-md border border-slate-300 bg-white px-2 text-sm" value={accouchement.mode} onChange={e=>setAccouchement({...accouchement, mode: e.target.value})}>
                                      <option></option><option>Voie Basse Spontanée</option><option>Instrumentale</option><option>Césarienne</option>
                                    </select>
                                  </div>
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">Date/Heure Naissance</label><Input type="datetime-local" value={accouchement.dateNaissance} onChange={e=>setAccouchement({...accouchement, dateNaissance: e.target.value})} className="bg-white text-sm"/></div>
                               </div>

                               <div className="grid grid-cols-3 gap-3">
                                  <div><label htmlFor="f-gynecopage-842" className="text-xs font-semibold text-slate-500 block mb-1">Sexe</label><Input value={accouchement.sexe} onChange={e=>setAccouchement({...accouchement, sexe: e.target.value})} className="bg-white"/></div>
                                  <div><label htmlFor="f-gynecopage-843" className="text-xs font-semibold text-slate-500 block mb-1">Poids (g)</label><Input id="f-gynecopage-842" value={accouchement.poidsNouveauNe} onChange={e=>setAccouchement({...accouchement, poidsNouveauNe: e.target.value})} className="bg-white"/></div>
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">Apgar</label><Input id="f-gynecopage-843" value={accouchement.apgar} onChange={e=>setAccouchement({...accouchement, apgar: e.target.value})} placeholder="ex: 9/10" className="bg-white"/></div>
                               </div>

                               <div><label className="text-xs font-semibold text-slate-500 block mb-1">Délivrance / Suites</label><Textarea value={accouchement.delivrance} onChange={e=>setAccouchement({...accouchement, delivrance: e.target.value})} placeholder="Complication, hémorragie..." className="min-h-[60px] bg-white"/></div>

                               {/* Audit GO : épisiotomie / déchirure / périnée */}
                               <div className="grid grid-cols-2 gap-3">
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">Épisiotomie</label>
                                    <select value={accouchement.episiotomie} onChange={e=>setAccouchement({...accouchement, episiotomie: e.target.value})} className="w-full h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                                      <option></option><option>Non</option><option>Oui — médio-latérale</option><option>Oui — médiane</option>
                                    </select>
                                  </div>
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">Déchirure</label>
                                    <select value={accouchement.dechirure} onChange={e=>setAccouchement({...accouchement, dechirure: e.target.value})} className="w-full h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                                      <option></option><option>Non</option><option>1er degré</option><option>2e degré</option><option>3e degré</option><option>4e degré</option>
                                    </select>
                                  </div>
                               </div>

                               {/* Audit GO : alertes cliniques accouchement */}
                               {accouchementAlerts.length > 0 && (
                                 <div className="p-4 bg-red-50 border-2 border-red-300 rounded-xl space-y-1.5 animate-in fade-in duration-200">
                                   <p className="font-bold text-red-800 text-sm flex items-center"><AlertTriangle className="w-4 h-4 mr-2"/>Alertes — salle de naissance</p>
                                   {accouchementAlerts.map((a, i) => (
                                     <p key={i} className={`text-sm font-semibold ${a.level === 'critical' ? 'text-red-700' : 'text-amber-700'}`}>{a.message}</p>
                                   ))}
                                 </div>
                               )}

                               {/* Audit GO : partogramme OMS graphique */}
                               {partogramme.points.length > 0 && (
                                 <div className="p-4 bg-white rounded-lg border border-indigo-200 space-y-2">
                                   <h4 className="text-sm font-bold text-indigo-900">Partogramme OMS — dilatation dans le temps</h4>
                                   <svg viewBox="0 0 320 140" className="w-full h-36">
                                     {[0,2,4,6,8,10].map(d => (
                                       <g key={d}>
                                         <line x1="30" y1={130 - d*12} x2="310" y2={130 - d*12} stroke="#e2e8f0" strokeWidth="1"/>
                                         <text x="22" y={133 - d*12} fontSize="9" fill="#64748b">{d}</text>
                                       </g>
                                     ))}
                                     <text x="8" y="80" fontSize="9" fill="#475569" transform="rotate(-90 12 80)">Dilat. (cm)</text>
                                     <polyline fill="none" stroke="#4f46e5" strokeWidth="2.5" points={partogramme.points.map((p, i) => `${30 + (i / Math.max(partogramme.points.length - 1, 1)) * 280},${130 - p.dilatation * 12}`).join(' ')}/>
                                     {partogramme.points.map((p, i) => (
                                       <circle key={i} cx={30 + (i / Math.max(partogramme.points.length - 1, 1)) * 280} cy={130 - p.dilatation * 12} r="3.5" fill="#4f46e5"/>
                                     ))}
                                   </svg>
                                   {partogramme.alert && <p className="text-xs font-semibold text-amber-700">{partogramme.alert}</p>}
                                   <p className="text-[11px] text-slate-400">Chaque point = une consultation d'accouchement enregistrée (dilatation + heure).</p>
                                 </div>
                               )}

                               {/* Audit GO : création du dossier nouveau-né lié à la mère */}
                               {accouchement.dateNaissance && (
                                 <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200 space-y-2">
                                   <h4 className="text-sm font-bold text-emerald-900 flex items-center"><Baby className="w-4 h-4 mr-2"/>Dossier du nouveau-né</h4>
                                   <div className="grid grid-cols-3 gap-2">
                                     <Input value={newbornName} onChange={e=>setNewbornName(e.target.value)} placeholder="Nom du bébé" className="bg-white text-sm"/>
                                     <select value={newbornGender} onChange={e=>setNewbornGender(e.target.value as 'M' | 'F')} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                                       <option value="M">Masculin</option><option value="F">Féminin</option>
                                     </select>
                                     <Button type="button" size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={createBabyRecord}>Créer le dossier</Button>
                                     <Button type="button" size="sm" variant="outline" className="border-emerald-300 text-emerald-700 hover:bg-emerald-50" onClick={printBirthCertificate}>Certificat de naissance</Button>
                                   </div>
                                   <p className="text-[11px] text-slate-500">Le bébé est lié à {selectedPatient?.name} (linkedPatientId) et orienté vers la Pédiatrie.</p>
                                   {(selectedPatient?.childrenIds || []).length > 0 && (
                                     <p className="text-xs font-semibold text-emerald-700">Bébé(s) lié(s) : {(selectedPatient?.childrenIds || []).length}</p>
                                   )}
                                 </div>
                               )}
                            </div>
                          )}

                          {consultType === 'pf' && (
                            <div className="bg-teal-50/50 p-6 rounded-xl border border-teal-100 space-y-4">
                               <h3 className="text-md font-semibold mb-4 flex items-center text-teal-800"><Users className="w-5 h-5 mr-2"/>Planification Familiale</h3>
                               <div><label htmlFor="f-gynecopage-854" className="text-xs font-semibold text-slate-500 block mb-1">Désir d'enfant / Objectif</label><Input value={pf.desirDEnfant} onChange={e=>setPf({...pf, desirDEnfant: e.target.value})} className="bg-white"/></div>
                               <div><label htmlFor="f-gynecopage-855" className="text-xs font-semibold text-slate-500 block mb-1">Méthodes antérieures</label><Input id="f-gynecopage-854" value={pf.methodeAnterieure} onChange={e=>setPf({...pf, methodeAnterieure: e.target.value})} className="bg-white"/></div>
                               <div><label htmlFor="f-gynecopage-856" className="text-xs font-semibold text-slate-500 block mb-1">Méthode Choisie</label>
                                  <select id="f-gynecopage-855" className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm" value={pf.methodeChoisie} onChange={e=>setPf({...pf, methodeChoisie: e.target.value})}>
                                    <option></option>
                                    {PF_METHODS.map(m => (
                                      <option key={m.id} value={m.label}>{m.label}{m.durationYears ? ` (${m.durationYears} ans)` : ''}{m.reminderDays ? ` (rappel ${m.reminderDays}j)` : ''}</option>
                                    ))}
                                  </select>
                               </div>
                               {selectedPatient && pf.methodeChoisie && (
                                 <div className="mt-2 flex gap-2">
                                   <Button type="button" size="sm" className="bg-teal-600 hover:bg-teal-700"
                                     onClick={() => { startPfEpisode(selectedPatient.id, pf.methodeChoisie); toast.success(`Méthode ${pf.methodeChoisie} démarrée.`); }}>
                                     Démarrer cette méthode
                                   </Button>
                                   {pfEpisodes.filter(e => e.patientId === selectedPatient.id && !e.discontinued).length > 0 && (
                                     <Button type="button" size="sm" variant="outline" onClick={() => {
                                       const active = pfEpisodes.filter(e => e.patientId === selectedPatient.id && !e.discontinued);
                                       const reason = window.prompt('Raison :', 'Effets secondaires');
                                       if (reason && active[0]) discontinuePf(active[0].id, reason);
                                     }}>Abandonner</Button>
                                   )}
                                 </div>
                               )}
                               {(pfEpisodes.filter(e => e.patientId === selectedPatient.id)).length > 0 && (
                                 <div className="mt-2 space-y-1">
                                   <p className="text-xs font-semibold text-slate-500">Historique PF :</p>
                                   {pfEpisodes.filter(e => e.patientId === selectedPatient.id).map(e => (
                                     <div key={e.id} className="text-xs flex items-center gap-2 text-slate-600">
                                       <Badge variant={e.discontinued ? 'outline' : 'success'} className="shrink-0">{e.methode}</Badge>
                                       <span className="truncate">{new Date(e.startedAt).toLocaleDateString('fr-FR')}{e.discontinued ? ` → abandonné (${e.discontinued.reason})` : ' → en cours'}</span>
                                     </div>
                                   ))}
                                 </div>
                               )}
                            </div>
                          )}

                          {consultType === 'postpartum' && (
                            <div className="bg-orange-50/50 p-6 rounded-xl border border-orange-100 space-y-4">
                               <h3 className="text-md font-semibold mb-4 flex items-center text-orange-800"><User className="w-5 h-5 mr-2"/>Suivi Post-Partum</h3>
                               <div className="grid grid-cols-2 gap-3">
                                  <div><label htmlFor="f-gynecopage-868" className="text-xs font-semibold text-slate-500 block mb-1">Involution Utérine</label><Input value={postpartum.involution} onChange={e=>setPostpartum({...postpartum, involution: e.target.value})} className="bg-white"/></div>
                                  <div><label htmlFor="f-gynecopage-869" className="text-xs font-semibold text-slate-500 block mb-1">Lochies</label><Input id="f-gynecopage-868" value={postpartum.lochies} onChange={e=>setPostpartum({...postpartum, lochies: e.target.value})} className="bg-white"/></div>
                               </div>
                               <div className="grid grid-cols-2 gap-3">
                                  <div><label htmlFor="f-gynecopage-872" className="text-xs font-semibold text-slate-500 block mb-1">Cicatrice / Périnée</label><Input id="f-gynecopage-869" value={postpartum.cicatrice} onChange={e=>setPostpartum({...postpartum, cicatrice: e.target.value})} className="bg-white"/></div>
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">Allaitement</label><Input id="f-gynecopage-872" value={postpartum.allaitement} onChange={e=>setPostpartum({...postpartum, allaitement: e.target.value})} placeholder="Exclusif / Mixte..." className="bg-white"/></div>
                               </div>
                               <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs font-semibold text-slate-500 block mb-1">Contact post-natal OMS <span className="text-red-500">*</span></label>
                                    <select value={postpartum.cponDay} onChange={e=>setPostpartum({...postpartum, cponDay: e.target.value})} className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm">
                                      <option value="">Sélectionner le contact…</option>
                                      <option value="1">CPoN 1 — J1 (24 h)</option>
                                      <option value="3">CPoN 2 — J3</option>
                                      <option value="7">CPoN 3 — J7</option>
                                      <option value="42">CPoN 4 — S6 (6ᵉ semaine)</option>
                                    </select>
                                  </div>
                                  <div><label className="text-xs font-semibold text-slate-500 block mb-1">Contraception</label><Input value={postpartum.contraception} onChange={e=>setPostpartum({...postpartum, contraception: e.target.value})} placeholder="Méthode adoptée…" className="bg-white"/></div>
                               </div>
                            </div>
                          )}

                        </div>
                      </div>
                    </form>
                  </TabsContent>

                  <TabsContent value="diagnosis" className="mt-0">
                    {/* Dictée depuis Diagnostics (contrôle vocal total) */}
                    <div className="rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50/40 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
                      <div className="flex items-start">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-600 to-violet-600 text-white flex items-center justify-center mr-3 shrink-0">
                          <Mic className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-stone-900">Tout dicter — diagnostics, prescriptions, transfert</h3>
                          <p className="text-sm text-stone-500 mt-0.5">
                            Dictez d'un seul coup : examen, diagnostic, ordonnances, hospitalisation, orientation…
                          </p>
                        </div>
                      </div>
                      <Button type="button" onClick={() => setShowDictation(true)} size="lg" className="btn-sheen bg-gradient-to-r from-rose-600 to-violet-600 shadow-glow shrink-0 rounded-xl">
                        <Mic className="w-5 h-5 mr-2" /> Dicter maintenant
                      </Button>
                    </div>
                    <div className="space-y-8">
                       <div>
                        <h3 className="text-lg font-semibold mb-4 flex items-center text-slate-800"><Activity className="w-5 h-5 mr-2 text-orange-500"/> Diagnostics et Conclusions</h3>
                        <div className="space-y-4">
                          <div>
                            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">Diagnostic Différentiel / Hypothèses</label>
                            <Textarea 
                              value={differentialDiagnosis}
                              onChange={e => setDifferentialDiagnosis(e.target.value)}
                              placeholder="..."
                              className="min-h-[80px]"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">Diagnostic Retenu <span className="text-rose-500">*</span></label>
                            <Textarea 
                              required
                              form="consultation-form"
                              value={finalDiagnosis}
                              onChange={e => setFinalDiagnosis(e.target.value)}
                              placeholder="Conclusion après analyse..."
                              className="min-h-[80px] border-orange-200 focus-visible:ring-orange-500"
                            />
                          {/* P2 : codification ICD-10 (G2-286) */}
                          <div className="pt-2">
                            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 block">Codification ICD-10 (optionnel)</label>
                            <Input value={icdCode} onChange={e => { setIcdCode(e.target.value); setShowIcdList(e.target.value.length > 0); }} placeholder="Ex: O14, prééclampsie..." className="max-w-xs" />
                            {showIcdList && searchIcd10(icdCode).length > 0 && (
                              <ul className="mt-1 border border-slate-200 rounded-lg overflow-hidden max-h-32 overflow-y-auto">
                                {searchIcd10(icdCode).map((c: Icd10Code) => (
                                  <li key={c.code}>
                                    <button type="button" className="w-full text-left px-3 py-1.5 text-sm hover:bg-indigo-50 flex items-center gap-2" onClick={() => { setIcdCode(c.code); setIcdLabel(c.label); setShowIcdList(false); }}>
                                      <span className="font-mono font-bold text-indigo-600">{c.code}</span>
                                      <span className="text-slate-600">{c.label}</span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                            {icdLabel && <p className="text-xs text-indigo-600 font-medium mt-1">✓ {icdCode} — {icdLabel}</p>}
                          </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-6 border-t border-slate-100">
                        <h3 className="text-lg font-semibold mb-4 flex items-center text-slate-800"><FileText className="w-5 h-5 mr-2 text-indigo-500"/> Prescriptions & Actes</h3>
                        <p className="text-sm text-slate-500 mb-4">Générez des ordonnances et des bons d'examens qui seront transmis automatiquement.</p>
                        
                        <div className="flex gap-3 mb-6 flex-wrap">
                          {activeModules.pharmacie && (
                            <Button type="button" onClick={() => setOrderType('pharmacy')} variant="outline" className="text-blue-700 bg-blue-50/50 border-blue-200 hover:bg-blue-100 ring-0">
                              <Pill className="w-4 h-4 mr-2" /> Ordonnance Méd.
                            </Button>
                          )}
                          {activeModules.laboratoire && (
                            <Button type="button" onClick={() => setOrderType('lab')} variant="outline" className="text-purple-700 bg-purple-50/50 border-purple-200 hover:bg-purple-100 ring-0">
                              <TestTube className="w-4 h-4 mr-2" /> Bon Laboratoire
                            </Button>
                          )}
                          {activeModules.imagerie && (
                            <Button type="button" onClick={() => setOrderType('imagerie')} variant="outline" className="text-cyan-700 bg-cyan-50/50 border-cyan-200 hover:bg-cyan-100 ring-0">
                              <Crosshair className="w-4 h-4 mr-2" /> Échographie / Imagerie
                            </Button>
                          )}
                           <Button type="button" onClick={() => setOrderType('nursing')} variant="outline" className="text-rose-700 bg-rose-50/50 border-rose-200 hover:bg-rose-100 ring-0">
                             <Syringe className="w-4 h-4 mr-2" /> Soins Infirmiers
                           </Button>
                        </div>

                        {activePatientOrders.length > 0 && (
                          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                            <h4 className="font-semibold text-slate-800 text-sm">Prescriptions actées</h4>
                            <div className="space-y-2">
                              {activePatientOrders.map(o => (
                                <div key={o.id} className="flex justify-between items-center text-sm p-3 bg-white rounded-lg border border-slate-200 shadow-sm">
                                   <div className="flex flex-col">
                                     <span className="font-semibold text-slate-700">{getOrderTitle(o.type)}</span>
                                     <span className="text-slate-500 text-xs mt-0.5 line-clamp-1">{o.details}</span>
                                   </div>
                                   <div className="flex items-center space-x-3 ml-4 shrink-0">
                                     <Badge variant="outline" className="bg-slate-50">{o.fee.toLocaleString('fr-GN')} GNF</Badge>
                                     {o.status === 'pending' ? (
                                       <button
                                         type="button"
                                         className="text-[11px] font-semibold text-red-500 hover:text-red-700 hover:bg-red-50 border border-red-200 rounded-md px-2 py-0.5 transition-colors"
                                         onClick={() => {
                                           if (window.confirm("Annuler cet ordre ? Il disparaîtra des files des services concernés.")) {
                                             cancelOrder(o.id);
                                           }
                                         }}
                                       >
                                         Annuler
                                       </button>
                                     ) : o.status === 'completed' ? <Badge variant="success">Exécuté ✓</Badge> : <Badge variant="success">Payé</Badge>}
                                   </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Fix #10 : renouvellement des traitements chroniques */}
                        {renewableOrders.length > 0 && (
                          <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl space-y-3 mt-4">
                            <h4 className="font-semibold text-sky-900 text-sm flex items-center">
                              <Pill className="w-4 h-4 mr-2" /> Traitements chroniques — renouvellement
                            </h4>
                            <p className="text-xs text-sky-700">Recréez une ordonnance identique pour ce patient sans refaire la saisie (maladie chronique suivie).</p>
                            <div className="space-y-2">
                              {renewableOrders.map(o => (
                                <div key={o.id} className="flex justify-between items-center text-sm p-3 bg-white rounded-lg border border-sky-200 shadow-sm">
                                   <div className="flex flex-col min-w-0">
                                     <span className="font-semibold text-slate-700 text-xs line-clamp-1">{o.details}</span>
                                     <span className="text-slate-400 text-[11px] mt-0.5">Exécutée le {new Date(o.date).toLocaleDateString('fr-FR')}</span>
                                   </div>
                                   <button
                                     type="button"
                                     className="ml-4 shrink-0 text-[11px] font-semibold text-sky-700 hover:text-sky-900 hover:bg-sky-100 border border-sky-300 rounded-md px-2.5 py-1 transition-colors"
                                     onClick={() => {
                                       if (window.confirm("Renouveler cette ordonnance ? Un nouvel ordre sera envoyé à la pharmacie.")) {
                                         renewOrder(o.id);
                                       }
                                     }}
                                   >
                                     Renouveler
                                   </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="pt-6 mt-6 border-t border-slate-100 space-y-4">
                        {formError && (
                          <div className="p-4 bg-red-50 text-red-700 rounded-lg text-sm font-medium flex items-start border border-red-200">
                            <AlertCircle className="w-5 h-5 mr-3 shrink-0" />
                            {formError}
                          </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {/* Refonte flux : hospitaliser ≠ clôturer */}
                          <Button type="button" onClick={() => processHospitaliser()} size="lg" className="w-full bg-indigo-600 hover:bg-indigo-700 shadow-md">
                            <Hospital className="w-4 h-4 mr-2" />
                            🏥 Hospitaliser & poursuivre les soins
                          </Button>
                          <Button type="button" onClick={() => setShowClotureDialog(true)} size="lg" className="w-full bg-rose-600 hover:bg-rose-700 shadow-md">
                            <Send className="w-4 h-4 mr-2" />
                            Clôturer le dossier
                          </Button>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Hospitaliser : admission immédiate en maternité sans diagnostic final requis — les soins et examens continuent.
                          Clôturer : aboutissement du dossier (guérison, transfert ou décès) — le diagnostic est requis pour la guérison.
                        </p>
                      </div>
                    </div>
                  </TabsContent>
                </div>
              </Tabs>
            </CardContent>
          </Card>
        ) : (
          <div className="h-full min-h-[500px] flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl text-slate-400 bg-slate-50/50">
            <ClipboardList className="w-16 h-16 mb-4 text-slate-300" />
            <p className="text-lg font-medium text-slate-500">Sélectionnez une patiente dans la file d'attente</p>
            <p className="text-sm mt-2">Son dossier médical s'affichera ici.</p>
          </div>
        )}
      </div>
      </div>

      {/* P2-I/J : registres agrégés — oncologie (registre statistique) + PTME (dashboard dédié) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="border-teal-200">
          <CardHeader className="py-3 bg-teal-50/50 border-b border-teal-100">
            <CardTitle className="text-sm font-bold text-teal-900">📊 Registre statistique — Screening cancer du col ({screeningRegister.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-3">
            {screeningRegister.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">Aucun screening enregistré — les résultats IVA/Pap/HPV saisis en consultation gynécologique apparaîtront ici.</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-teal-800 border-b border-teal-100">
                    <th className="text-left py-1 font-semibold">Patiente</th>
                    <th className="text-left py-1 font-semibold">Date</th>
                    <th className="text-left py-1 font-semibold">Résultat</th>
                    <th className="text-left py-1 font-semibold">Prochain contrôle</th>
                  </tr>
                </thead>
                <tbody>
                  {screeningRegister.slice(0, 8).map(r => (
                    <tr key={r.id} className="border-b border-slate-50">
                      <td className="py-1.5 font-medium text-slate-800">{r.patientName}</td>
                      <td className="py-1.5 text-slate-500">{new Date(r.date).toLocaleDateString('fr-FR')}</td>
                      <td className="py-1.5">
                        <span className={`px-1.5 py-0.5 rounded font-bold ${r.result.includes('pos') || r.result.includes('hsil') ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {r.result.replace('iva_', 'IVA ').replace('pap_', 'Pap ').replace('hpv_', 'HPV ').replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-1.5 text-slate-600">{r.nextDate ? new Date(r.nextDate).toLocaleDateString('fr-FR') : 'Traitement requis'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
        <Card className="border-cyan-200">
          <CardHeader className="py-3 bg-cyan-50/50 border-b border-cyan-100">
            <CardTitle className="text-sm font-bold text-cyan-900">🧬 Dashboard PTME — patientes suivies ({ptmeDashboard.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-3">
            {ptmeDashboard.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">Aucun statut PTME enregistré — le statut VIH saisi en CPN apparaît ici.</p>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-cyan-800 border-b border-cyan-100">
                    <th className="text-left py-1 font-semibold">Patiente</th>
                    <th className="text-left py-1 font-semibold">VIH</th>
                    <th className="text-left py-1 font-semibold">TAR</th>
                    <th className="text-left py-1 font-semibold">CV (copies/ml)</th>
                    <th className="text-left py-1 font-semibold">Prophylaxie bébé</th>
                  </tr>
                </thead>
                <tbody>
                  {ptmeDashboard.slice(0, 8).map(r => (
                    <tr key={r.patientId} className="border-b border-slate-50">
                      <td className="py-1.5 font-medium text-slate-800">{r.name}</td>
                      <td className="py-1.5">
                        <span className={`px-1.5 py-0.5 rounded font-bold ${r.statut === 'pos' ? 'bg-red-50 text-red-700' : r.statut === 'neg' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                          {r.statut === 'pos' ? 'VIH+' : r.statut === 'neg' ? 'VIH−' : 'Inconnu'}
                        </span>
                      </td>
                      <td className="py-1.5 text-slate-600">{r.tar}</td>
                      <td className="py-1.5 text-slate-600">{r.cv}</td>
                      <td className="py-1.5 text-slate-600">{r.prophylaxie}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Refonte flux : dialog des issues de clôture — guérison, transfert, décès */}
      <Dialog open={showClotureDialog} onOpenChange={(open) => { if (!open) setShowClotureDialog(false); }}>
        <DialogHeader>
          <DialogTitle>Clôturer le dossier — {selectedPatient?.name || ''}</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-3">
          <p className="text-sm text-slate-600">La clôture est un <strong>aboutissement</strong> : la prise en charge est terminée (guérison), la patiente est transférée, ou décédée.</p>
          <button type="button" className="w-full text-left p-4 rounded-xl border-2 border-emerald-200 bg-emerald-50 hover:bg-emerald-100 transition-colors"
            onClick={() => { setShowClotureDialog(false); processCloturer('gueri'); }}>
            <p className="font-bold text-emerald-900">✅ Guérison — traitement abouti</p>
            <p className="text-xs text-emerald-700 mt-1">Le diagnostic retenu est requis ({selectedPatient?.status === 'hospitalized' ? 'clôture aussi l\'hospitalisation en cours' : 'dossier marqué traité'}).</p>
          </button>
          <div>
            <button type="button" className="w-full text-left p-4 rounded-xl border-2 border-amber-200 bg-amber-50 hover:bg-amber-100 transition-colors"
              onClick={() => { setShowClotureDialog(false); processCloturer('transfert'); }}>
              <p className="font-bold text-amber-900">🔀 Transférer vers un autre service</p>
              <p className="text-xs text-amber-700 mt-1">Diagnostic facultatif — retour à la caisse pour la consultation du service cible{selectedPatient?.status === 'hospitalized' ? ' + sortie d\'hospitalisation' : ''}.</p>
            </button>
            <select
              value={transferTarget}
              onChange={(e) => setTransferTarget(e.target.value)}
              className="mt-2 w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
              aria-label="Service cible du transfert"
            >
              {availableServices.map(s => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </div>
          <button type="button" className="w-full text-left p-4 rounded-xl border-2 border-slate-300 bg-slate-50 hover:bg-slate-100 transition-colors"
            onClick={() => { setShowClotureDialog(false); processDeces(); }}>
            <p className="font-bold text-slate-800">🕯️ Décès de la patiente</p>
            <p className="text-xs text-slate-500 mt-1">Statut décédé, certificat au dossier, ordres en attente annulés, lit libéré.</p>
          </button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowClotureDialog(false)}>Annuler</Button>
        </DialogFooter>
      </Dialog>

      <PrescriptionBuilder
        type={orderType}
        onClose={() => setOrderType(null)}
        onSubmit={submitOrder}
        patientName={selectedPatient?.name || ''}
        patientAge={selectedPatient?.age?.toString() || ''}
        patientGender={selectedPatient?.gender || ''}
      />

      {/* Export PDF du dossier patient complet */}
      {showPDFExport && selectedPatient && (
        <div className="fixed inset-0 z-[110] bg-stone-950/70 backdrop-blur-md overflow-y-auto p-4 md:p-8">
          <div className="flex items-center justify-between max-w-[210mm] mx-auto mb-4 no-print">
            <h2 className="text-lg font-bold text-white">Dossier Patient — {selectedPatient.name}</h2>
            <div className="flex gap-2">
              <Button onClick={() => window.print()} className="btn-sheen bg-gradient-to-r from-indigo-600 to-violet-600 rounded-xl">
                <FileText className="w-4 h-4 mr-2" /> Imprimer / PDF
              </Button>
              <Button variant="outline" onClick={() => setShowPDFExport(false)} className="rounded-xl bg-white/10 text-white border-white/20">
                Fermer
              </Button>
            </div>
          </div>
          <PatientRecordPDF patient={selectedPatient} />
        </div>
      )}

      {/* Dictée médicale : transcription vocale → structuration IA → validation */}
      <MedicalDictation
        open={showDictation}
        onClose={() => setShowDictation(false)}
        pageName={`Gynécologie-Obstétrique (${consultType})`}
        schema={dictationSchema}
        enableOrders
        onApply={applyDictation}
      />
    </div>
  );
}
