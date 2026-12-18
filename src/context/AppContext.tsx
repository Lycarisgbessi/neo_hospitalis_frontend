import { plannedContactDate, type EpisodeIssue } from '../lib/pregnancy';
import { bedAcceptsService } from '../lib/his';
import { PROTOCOL_STEPS } from '../lib/partogramme';
import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';

// Déclaration pour le drapeau anti-spam du garde de quota (fix B2)
declare global {
  interface Window {
    __hospiQuotaWarned__?: boolean;
  }
}

// === CONSTANTS & CATALOGS ===
export const PRICING_CATALOG: Record<string, number> = {
  general: 15000,
  cardiologie: 50000,
  gynecologie: 40000,
  pediatrie: 30000,
  chirurgie: 60000,
  pharmacy: 0, 
  lab: 100000,
  imagerie: 250000,
  hospitalisation: 50000,
  nursing: 20000,
};

/**
 * Audit GO : forfaits obstétricaux (facturation réelle d'une maternité).
 * Créés comme ordres de type 'forfait' aux étapes clés du parcours.
 */
export const OBSTETRIC_PACKAGES: Record<string, { label: string; fee: number }> = {
  cpn: { label: 'Forfait Consultation Prénatale (CPN)', fee: 25000 },
  accouchementVb: { label: 'Forfait Accouchement — Voie Basse', fee: 350000 },
  cesarienne: { label: 'Forfait Césarienne', fee: 1200000 },
  cpon: { label: 'Forfait Consultation Post-Natale (CPoN)', fee: 20000 },
  nouveauNeSup: { label: 'Forfait Nouveau-né supplémentaire (gémellité)', fee: 150000 },
};

export const INSURANCE_CATALOG: Record<string, number> = {
  'NSIA': 80,
  'SAHAM': 70,
  'UGAR': 100,
  'SOGAM': 80,
  'SUNU': 60
};

/** Fix #11 : références des valeurs normales par paramètre de biologie (ISO 15189). */
export const LAB_REFERENCE_RANGES: Record<string, { unit: string; range: string; min?: number; max?: number }> = {
  'Hémoglobine': { unit: 'g/dL', range: '12.0 - 16.0', min: 12, max: 16 },
  'Leucocytes': { unit: '/mm³', range: '4000 - 10000', min: 4000, max: 10000 },
  'Plaquettes': { unit: '/mm³', range: '150000 - 400000', min: 150000, max: 400000 },
  'Glycémie à jeun': { unit: 'g/dL', range: '0.70 - 1.10', min: 0.7, max: 1.1 },
  'Créatininémie': { unit: 'mg/L', range: '7 - 13', min: 7, max: 13 },
  'Urée': { unit: 'g/L', range: '0.20 - 0.45', min: 0.2, max: 0.45 },
  'ASAT': { unit: 'UI/L', range: '10 - 40', min: 10, max: 40 },
  'ALAT': { unit: 'UI/L', range: '10 - 40', min: 10, max: 40 },
  'Bilan ferrique': { unit: 'µg/dL', range: '60 - 170', min: 60, max: 170 },
  'Calcémie': { unit: 'mmol/L', range: '2.20 - 2.60', min: 2.2, max: 2.6 },
  'Natrémie': { unit: 'mmol/L', range: '136 - 145', min: 136, max: 145 },
  'Kalémie': { unit: 'mmol/L', range: '3.5 - 5.0', min: 3.5, max: 5.0 },
  'CRP': { unit: 'mg/L', range: '< 5', max: 5 },
  'TP': { unit: '%', range: '70 - 100', min: 70, max: 100 },
  'Goutte épaisse': { unit: '', range: 'Négative' },
  'Test de grossesse (β-HCG)': { unit: '', range: 'Négatif ou Positif' },
  'Sérologie VIH': { unit: '', range: 'Négatif' },
  'Albumine': { unit: 'g/L', range: '35 - 50', min: 35, max: 50 },
  'Triglycérides': { unit: 'g/L', range: '0.45 - 1.50', min: 0.45, max: 1.5 },
  'Cholestérol total': { unit: 'g/L', range: '1.50 - 2.00', min: 1.5, max: 2.0 },
};

/** Fix #7 : catalogue des médicaments de la pharmacie interne avec prix unitaire. */
export const DRUG_CATALOG: Record<string, { price: number; unit: string; category: string }> = {
  'Paracétamol 500mg': { price: 50, unit: 'comprimé', category: 'Antalgique' },
  'Paracétamol 1000mg': { price: 100, unit: 'comprimé', category: 'Antalgique' },
  'Ibuprofène 400mg': { price: 75, unit: 'comprimé', category: 'AINS' },
  'Diclofénac 50mg': { price: 100, unit: 'comprimé', category: 'AINS' },
  'Amoxicilline 500mg': { price: 150, unit: 'gélule', category: 'Antibiotique' },
  'Amoxicilline 1g': { price: 250, unit: 'gélule', category: 'Antibiotique' },
  'Azithromycine 250mg': { price: 400, unit: 'comprimé', category: 'Antibiotique' },
  'Ciprofloxacine 500mg': { price: 200, unit: 'comprimé', category: 'Antibiotique' },
  'Métronidazole 250mg': { price: 80, unit: 'comprimé', category: 'Antibiotique' },
  'Artéméther-Luméfantrine 20/120': { price: 350, unit: 'dose', category: 'Antipaludique' },
  'Quinine 400mg': { price: 120, unit: 'comprimé', category: 'Antipaludique' },
  'Artésunate injectable': { price: 1500, unit: 'flacon', category: 'Antipaludique' },
  'Fer + Acide folique': { price: 60, unit: 'comprimé', category: 'Supplément' },
  'Vitamine C 500mg': { price: 40, unit: 'comprimé', category: 'Supplément' },
  'Omeprazole 20mg': { price: 150, unit: 'gélule', category: 'IPP' },
  'Diazépam 5mg': { price: 90, unit: 'comprimé', category: 'Anxiolytique' },
  'Amlodipine 5mg': { price: 180, unit: 'comprimé', category: 'Antihypertenseur' },
  'Furosémide 40mg': { price: 100, unit: 'comprimé', category: 'Diurétique' },
  'Insuline rapide': { price: 2500, unit: 'flacon', category: 'Antidiabétique' },
  'Metformine 500mg': { price: 200, unit: 'comprimé', category: 'Antidiabétique' },
  'Sérum glucosé 5% 500ml': { price: 500, unit: 'poche', category: 'Perfusion' },
  'NaCl 0.9% 500ml': { price: 450, unit: 'poche', category: 'Perfusion' },
  'Ringer Lactate 500ml': { price: 500, unit: 'poche', category: 'Perfusion' },
  'ORS (SRO)': { price: 25, unit: 'sachet', category: 'Réhydratation' },
  'Vitamine A 200000 UI': { price: 80, unit: 'capsule', category: 'Supplément' },
  // ── Maternité : urgences obstétricales (audit GO) ──
  'Ocytocine 5 UI/1ml injectable': { price: 1200, unit: 'ampoule', category: 'Urgence Obstétricale' },
  'Ocytocine 10 UI ampoule': { price: 1800, unit: 'ampoule', category: 'Urgence Obstétricale' },
  'Sulfate de Magnésium 50% 10ml': { price: 2500, unit: 'ampoule', category: 'Urgence Obstétricale' },
  'Misoprostol 200 µg': { price: 3000, unit: 'comprimé', category: 'Urgence Obstétricale' },
  'Dexaméthasone 4mg/1ml': { price: 900, unit: 'ampoule', category: 'Corticoïde' },
  'Diazépam injectable 10mg/2ml': { price: 1100, unit: 'ampoule', category: 'Urgence Obstétricale' },
  'Sérum Ringer + Ocytocine perfusion': { price: 2200, unit: 'flacon', category: 'Perfusion' },
  // ── Maternité : PTME / IST ──
  'ARV TDF+3TC+DTG (combiné)': { price: 0, unit: 'flacon 30 cp', category: 'PTME' },
  'Benzathine Pénicilline 1.2 M UI': { price: 3500, unit: 'flacon', category: 'IST' },
  'Cotrimoxazole 480mg': { price: 60, unit: 'comprimé', category: 'IST' },
  'Névirapine sirop 10mg/ml': { price: 2200, unit: 'flacon', category: 'PTME' },
  // ── Maternité : Planification familiale ──
  'Pilule combinée (Microgynon)': { price: 1500, unit: 'plaquette 1 mois', category: 'Contraception' },
  'Pilule progestative (Microval)': { price: 1200, unit: 'plaquette 1 mois', category: 'Contraception' },
  'Injectable Dexpédra 150mg/1ml': { price: 3500, unit: 'ampoule 3 mois', category: 'Contraception' },
  'Implant contraceptif (Jadelle)': { price: 25000, unit: 'kit', category: 'Contraception' },
  'DIU cuivre TCu380A': { price: 12000, unit: 'unité', category: 'Contraception' },
  'Préservatifs (boîte 144)': { price: 4000, unit: 'boîte', category: 'Contraception' },
  'Levonorgestrel (contraception urgence)': { price: 1000, unit: 'plaquette', category: 'Contraception' },
  // ── Maternité : néonat ──
  'Vitamine K1 injectable 2mg': { price: 850, unit: 'ampoule', category: 'Néonat' },
  'Sérum antitétanique (SAT)': { price: 5000, unit: 'ampoule', category: 'Vaccination' },
};

/** Fix #12 : classes d'allergies croisées — alerte si prescription contient un allergène connu du patient. */
export const ALLERGY_CROSS_REACTIONS: Record<string, string[]> = {
  'pénicilline': ['amoxicilline', 'ampicilline', 'oxacilline', 'pipéracilline', 'ticarcilline'],
  'sulfamides': ['sulfaméthoxazole', 'cotrimoxazole', 'sulfadiazine'],
  'AINS (aspirine)': ['ibuprofène', 'diclofénac', 'aspirine', 'kétoprofène', 'naproxène'],
  'quinine': ['quinidine', 'artéméther'],
  'iodés': ['produits de contraste iodés', 'povidone iodée'],
};

/** Audit HIS : retrouve un médicament du catalogue par correspondance tolérante (casse, partielle). */
/** Normalisation « médicamenteuse » : milligrammes → mg, microgrammes → µg, espaces réduits. */
export const normalizeDrugName = (v: string): string =>
  v.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/milligrammes?/g, 'mg').replace(/microgrammes?/g, 'µg').replace(/\s+/g, ' ').trim();

export const findCatalogDrug = (name: string): { price: number; unit: string; catalogName: string } | null => {
  const q0 = name.trim().toLowerCase();
  if (!q0) return null;
  const q = normalizeDrugName(q0);
  const exact = Object.entries(DRUG_CATALOG).find(([k]) => normalizeDrugName(k) === q);
  if (exact) return { price: exact[1].price, unit: exact[1].unit, catalogName: exact[0] };
  const partial = Object.entries(DRUG_CATALOG).find(([k]) => {
    const nk = normalizeDrugName(k);
    return nk.includes(q) || q.includes(nk.split(' ')[0]);
  });
  return partial ? { price: partial[1].price, unit: partial[1].unit, catalogName: partial[0] } : null;
};

export const generateId = (prefix: string) => {
  return `${prefix}-${crypto.randomUUID().split('-')[0].toUpperCase()}`;
};

/**
 * Hachage de démonstration (NON SÉCURISÉ — algorithme djb2).
 * Ce logiciel est un prototype front-end sans backend : les mots de passe ne sont
 * jamais censés être de vrais secrets. Ne réutilisez jamais cette approche en production.
 */
export function hashPassword(password: string): string {
  let hash = 5381;
  for (let i = 0; i < password.length; i++) {
    hash = ((hash << 5) + hash + password.charCodeAt(i)) >>> 0;
  }
  return `djb2$${hash.toString(16)}`;
}

export type ArchitectureMode = 'clinic' | 'polyclinic';
export type ModuleType = 'cardiologie' | 'gynecologie' | 'pediatrie' | 'chirurgie' | 'pharmacie' | 'laboratoire' | 'imagerie' | 'bloc';

export type UserRole = 
  | 'super_admin'
  | 'medecin' 
  | 'infirmier' 
  | 'pharmacien' 
  | 'technicien_labo' 
  | 'technicien_imagerie'
  | 'sage_femme'
  | 'receptionniste' 
  | 'caissier' 
  | 'comptable' 
  | 'directeur_financier';

export interface User {
  id: string;
  name: string;
  volet: 'medical' | 'administratif' | 'administration';
  role: UserRole;
  service?: string;
  /** Hachage de démonstration (jamais le mot de passe en clair). */
  passwordHash: string;
  createdAt: string;
}

export interface VitalSigns {
  temperature?: string;
  bloodPressure?: string;
  heartRate?: string;
  respiratoryRate?: string;
  o2Saturation?: string;
  weight?: string;
  height?: string;
  /** Indice de masse corporelle (consultations générales). */
  bmi?: string;
  /** Périmètre crânien (pédiatrie). */
  pc?: string;
}

export interface HistoryCards {
  medical?: string;
  surgical?: string;
  family?: string;
  allergies?: string;
  lifestyle?: string;
  histoireMaladie?: string;
  modeGarde?: string;
}

export interface PhysicalExam {
  inspection?: string;
  palpation?: string;
  percussion?: string;
  auscultation?: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  date: string;
  doctorId: string;
  vitals: VitalSigns;
  chiefComplaint: string;
  historyCards: HistoryCards;
  generalSigns: string;
  functionalSigns: string;
  physicalExam: PhysicalExam;
  anamnese: string;
  differentialDiagnosis: string;
  finalDiagnosis: string;
  status: 'draft' | 'completed';
  specialtyType?: string;
  /** Données structurées propres à la spécialité (gynéco, CPN, vaccination...). */
  specialtyData?: Record<string, unknown>;
}

export type OrderType = 'pharmacy' | 'lab' | 'imagerie' | 'nursing' | 'hospitalization' | 'forfait';

/**
 * Fix #8 : rendez-vous planifiés (suivi chronique, contrôle post-op, CPN…).
 * Le patient est un dossier existant ; le statut suit le cycle scheduled →
 * done | missed | cancelled.
 */
export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  /** Planning par médecin : nom du praticien attendu. */
  doctorName?: string;
  service: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  reason: string;
  status: 'scheduled' | 'done' | 'missed' | 'cancelled';
  createdBy: string;
}

/**
 * Fix #9 : gestion des lits d'hospitalisation. Un lit est affecté à un patient
 * hospitalisé ; il est libéré automatiquement à la sortie (dischargePatient).
 */
export interface Bed {
  id: string;
  room: string;
  type: 'lit_standard' | 'lit_gyneco' | 'lit_pediatrie' | 'lit_reanimation';
  status: 'free' | 'occupied';
  patientId?: string;
  patientName?: string;
  since?: string;
}

/** Lits par défaut : 4 services, capacité modeste d'un CHU de district. */
export const DEFAULT_BEDS: Bed[] = [
  { id: 'LIT-A1', room: 'Salle A1', type: 'lit_standard', status: 'free' },
  { id: 'LIT-A2', room: 'Salle A1', type: 'lit_standard', status: 'free' },
  { id: 'LIT-A3', room: 'Salle A2', type: 'lit_standard', status: 'free' },
  { id: 'LIT-A4', room: 'Salle A2', type: 'lit_standard', status: 'free' },
  { id: 'LIT-G1', room: 'Maternité M1', type: 'lit_gyneco', status: 'free' },
  { id: 'LIT-G2', room: 'Maternité M1', type: 'lit_gyneco', status: 'free' },
  { id: 'LIT-G3', room: 'Maternité M2', type: 'lit_gyneco', status: 'free' },
  { id: 'LIT-P1', room: 'Pédiatrie P1', type: 'lit_pediatrie', status: 'free' },
  { id: 'LIT-P2', room: 'Pédiatrie P1', type: 'lit_pediatrie', status: 'free' },
  { id: 'LIT-P3', room: 'Pédiatrie P2', type: 'lit_pediatrie', status: 'free' },
  { id: 'LIT-R1', room: 'Réanimation', type: 'lit_reanimation', status: 'free' },
  { id: 'LIT-R2', room: 'Réanimation', type: 'lit_reanimation', status: 'free' },
];

export const BED_TYPE_LABELS: Record<Bed['type'], string> = {
  lit_standard: 'Standard',
  lit_gyneco: 'Maternité',
  lit_pediatrie: 'Pédiatrie',
  lit_reanimation: 'Réanimation',
};

/**
 * P1 — Épisode de grossesse (modèle OpenMRS Programs) : la grossesse est un
 * objet daté avec DPA, calendrier 8 contacts OMS 2016, plan de naissance et issue.
 */
export interface PregnancyEpisode {
  id: string;
  patientId: string;
  patientName: string;
  openedAt: string;
  ddr?: string;
  dpa?: string;
  status: 'active' | 'closed';
  issue?: EpisodeIssue;
  closedAt?: string;
  birthPlan?: { lieu?: string; transport?: string; accompagnant?: string; donneurSang?: string; donneurSangGroupe?: string };
  linkedBabyIds: string[];
}

/** Audit GO (partogramme OMS) : une mesure ponctuelle du travail. */
export type LaborMeasurementKind =
  | 'bcf' | 'ta' | 'pulse' | 'temp' | 'dilatation' | 'station'
  | 'contractions' | 'urine' | 'med' | 'iv' | 'mec' | 'perteSang' | 'pain';

export const LABOR_MEASUREMENT_LABELS: Record<LaborMeasurementKind, { label: string; unit?: string }> = {
  bcf: { label: 'BCF', unit: 'bpm' },
  ta: { label: 'Tension', unit: 'mmHg' },
  pulse: { label: 'Pouls', unit: 'bpm' },
  temp: { label: 'Température', unit: '°C' },
  dilatation: { label: 'Dilatation', unit: 'cm' },
  station: { label: 'Station', unit: '' },
  contractions: { label: 'Contractions', unit: '/10 min' },
  urine: { label: 'Urine', unit: 'ml' },
  med: { label: 'Médicament', unit: '' },
  iv: { label: 'Perfusion', unit: '' },
  mec: { label: 'Liquide', unit: '' },
  perteSang: { label: 'Pertes sanguines', unit: 'ml' },
  pain: { label: 'Antalgie', unit: '' },
};

/** P2 (G2-251→262) : épisode PF par méthode. */
export interface PfEpisode {
  id: string;
  patientId: string;
  patientName: string;
  methode: string;
  startedAt: string;
  nextReminder?: string;
  sideEffects?: string;
  discontinued?: { reason: string; date: string };
}

export interface LaborMeasurement {
  id: string;
  time: string;
  kind: LaborMeasurementKind;
  value: string;
  note?: string;
}

/**
 * Audit GO (partogramme OMS — G2-126→160) : session de travail temps réel.
 * Une session = une parturiente en travail ; toutes les mesures du partogramme
 * s'y accumulent avec horodatage immédiat (persistance à chaque saisie).
 */
export interface Labor {
  id: string;
  patientId: string;
  patientName: string;
  openedAt: string;
  closedAt?: string;
  status: 'active' | 'closed';
  measurements: LaborMeasurement[];
  babyBorn?: { sexe: 'M' | 'F'; poids: string; apgar1: string; apgar5: string; babyId?: string };
  /** Naissance gémellaire : liste des nouveau-nés (préférée à babyBorn — compat rétro). */
  babies?: { sexe: 'M' | 'F'; poids: string; apgar1: string; apgar5: string; name?: string; babyId?: string }[];
  outcome?: 'naissance' | 'cesarienne' | 'transfert';
}

/**
 * Audit GO (protocoles d'urgence — G2-171→185) : session de protocole
 * chronométré, steps cochables avec heure d'exécution.
 */
export interface EmergencyProtocol {
  id: string;
  patientId: string;
  patientName: string;
  type: 'eclampsie' | 'hpp' | 'dystocie' | 'cordon' | 'sepsis';
  startedAt: string;
  steps: { id: string; label: string; doneAt?: string }[];
  closedAt?: string;
  outcome?: string;
}

export interface Order {
  id: string;
  patientId: string;
  type: OrderType;
  details: string;
  status: 'pending' | 'paid' | 'completed' | 'cancelled';
  fee: number;
  date: string;
  prescribedBy: string;
}

export interface Payment {
  id: string;
  patientId: string;
  items: { type: 'consultation' | 'order'; id: string; name: string; amount: number }[];
  subtotal: number;
  insuranceProvider?: string;
  insuranceCoveragePercentage: number;
  insuranceDeduction: number;
  totalPaid: number;
  paymentMethod: 'cash' | 'orange_money' | 'mobile_money' | 'visa';
  /** Fix C2 : remboursement avec traçabilité. */
  refunded?: boolean;
  refundedAt?: string;
  date: string;
  cashierId: string;
}

/** Ligne de résultat biologique (format ISO 15189 simplifié). */
export interface LabResultRow {
  param: string;
  result: string;
  unit: string;
  reference: string;
  flag: 'normal' | 'high' | 'low';
}

/** Entrée du dossier médical longitudinal (labo, imagerie, soins, CPN...). */
export interface MedicalRecord {
  id: string;
  date: string;
  type: string;
  summary: string;
  details: Record<string, unknown> & { results?: LabResultRow[]; notes?: string };
}

/**
 * Épisode de soins : regroupe les consultations d'une même prise en charge.
 * Un épisode s'ouvre à la 1re consultation (ou ré-consultation) et se ferme à
 * l'aboutissement (guérison, décès, transfert). Le suivi long terme d'une
 * pathologie = plusieurs consultations dans le MÊME épisode ; le retour du
 * patient plus tard pour une autre pathologie = un NOUVEL épisode.
 */
export interface CareEpisode {
  id: string;
  patientId: string;
  openedAt: string;
  closedAt?: string;
  status: 'active' | 'closed';
  outcome?: 'gueri' | 'deces' | 'transfert' | 'encours';
  consultationIds: string[];
  note?: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: 'M' | 'F';
  phone?: string;
  fatherName?: string;
  motherName?: string;
  neighborhood?: string;
  city?: string;
  bloodGroup?: string;
  rhFactor?: string;
  profession?: string;
  companionName?: string;
  companionPhone?: string;
  arrivalTime?: string;
  status: 'registered' | 'waiting_payment' | 'waiting_consultation' | 'consultation' | 'treated' | 'hospitalized' | 'deceased';
  targetService: string;
  consultationFeePaid: boolean;
  /** Audit GO : urgence vitale — la consultation démarre avant paiement (dû recouvré ensuite à la caisse). */
  paymentDeferred?: boolean;
  /** Audit GO : situation matrimoniale (Marié(e) / Célibataire / Veuve / Divorcé(e)). */
  maritalStatus?: string;
  /** Audit GO : nom du conjoint. */
  spouseName?: string;
  /** Audit GO : lien mère ↔ nouveau-né — sur le BÉBÉ, l'id du dossier de la mère. */
  linkedPatientId?: string;
  /** Audit GO : sur la MÈRE, les ids des dossiers des nouveau-nés (gémellité possible). */
  childrenIds?: string[];
  /** Audit GO : calendrier VAT de la femme enceinte (VAT 1 → 5). */
  vatDoses?: { dose: 'VAT 1' | 'VAT 2' | 'VAT 3' | 'VAT 4' | 'VAT 5'; date: string }[];
  /** Audit GO : déclaration de décès (maternel, mort-né…). */
  deceasedAt?: string;
  deceasedType?: 'maternel' | 'mort-ne' | 'autre';
  deceasedNote?: string;
  /** P2-G : données SGBV persistées — checklist 7 étapes + date des faits (confidentiel). */
  sgbv?: { dateViol: string; steps: Record<string, boolean>; markedAt: string };
  /** P2-H : bilan d'infertilité de couple + courbe thermique (mesures BBT). */
  infertility?: {
    type: 'primaire' | 'secondaire';
    dureeMois: number;
    hsg: string;
    sperm1: string;
    factor: string;
    temps?: { date: string; value: number }[];
  };
  /** Fix C1 : date d'admission en hospitalisation (sortie via dischargePatient). */
  hospitalizedAt?: string;
  /**
   * Mode d'admission :
   * - 'consultation'  : parcours standard (caisse → consultation → actes).
   * - 'exam_direct'   : accès direct aux examens (patient externe adressé par un
   *   prescripteur extérieur) — pas de frais de consultation, les ordres sont
   *   créés dès l'enregistrement, le dossier se clôt automatiquement une fois
   *   tous les examens exécutés.
   */
  admissionType?: 'consultation' | 'exam_direct';
  /** Médecin/prescripteur externe à l'origine des examens (accès direct). */
  externalPrescriber?: string;
  /** Refonte flux : dernière date à laquelle le médecin a consulté les résultats du dossier (badge « nouveaux résultats »). */
  resultsSeenAt?: string;
  assignedDoctorId?: string;
  history: string[]; // consultation IDs
  gynecoTriage?: {
    motifPrincipal: string; // Consultation gynecologique / Consultation prenatale / Suivi de grossesse / Planification familiale / Procreation medicalement assistee / Urgence obstetricale / Post-partum / Autre
    situationObstetricale: string; // Pas de grossesse en cours / Grossesse en cours / Post-partum / Infertilite / Non concernee
    grossessesAnterieures: number; // 0 à 20
    parites: number; // 0 à 20
    ageGestationnel?: string; // 1er trimestre / 2eme trimestre / 3eme trimestre + nombre de semaines d'amenorrhee
    urgence: boolean;
    urgenceDesc?: string;
    referee: boolean;
    refereeDesc?: string;
    typeAdmission: string; // Consultation externe / Hospitalisation programmee / Urgence / Transfert inter-etablissement
  };
  pediatrieTriage?: {
    motif: string;
    poidsEstime?: string;
    tempEstimee?: string;
    nutrition: string;
    urgence: boolean;
    urgenceDesc?: string;
    signesDanger: string;
    referee: boolean;
    refereeDesc?: string;
  };
  medicalRecords?: MedicalRecord[];
}

export interface PurchaseOrder {
  id: string;
  service: ModuleType;
  items: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  date: string;
  createdBy: string;
}

export interface MaintenanceQuote {
  id: string;
  service: ModuleType;
  equipment: string;
  issue: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  date: string;
  createdBy: string;
}

/** Article du stock de la pharmacie interne. */
export interface StockItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  /** Seuil d'alerte de stock bas. */
  threshold: number;
  /** Audit HIS : date de péremption (AAAA-MM-JJ) — alertes expiré / expiring < 30 j, FEFO. */
  expiry?: string;
  /** Prix d'achat fournisseur (coût) — pour la comptabilité pharmacie. */
  costPrice?: number;
}

export type ServiceBudgets = Record<string, number>;

/** Identité de l'établissement (configurée au premier démarrage, éditable dans les Paramètres). */
export interface HospitalProfile {
  name: string;
  city: string;
  phone: string;
}

/** Libellés d'affichage des types d'entrées du dossier médical longitudinal. */
export const RECORD_TYPE_LABELS: Record<string, string> = {
  lab_result: 'Résultats Laboratoire',
  imagerie_result: 'Compte-Rendu d\'Imagerie',
  soin_infirmier: 'Soin Infirmier',
  dispensation: 'Dispensation Pharmacie',
  constantes: 'Constantes (surveillance)',
  cpn1: 'CPN 1',
  suivi: 'Suivi de Grossesse',
  vaccination: 'Vaccination',
  croissance: 'Suivi de Croissance',
  accouchement: 'Accouchement',
  hospitalisation: 'Hospitalisation',
  deces: 'Décès',
  operation: 'Intervention au bloc',
  protocole_urgence: 'Protocole d\'urgence',
  episode_grossesse: 'Épisode de grossesse',
  partogramme: 'Partogramme',
  annulation: 'Annulation',
  renouvellement: 'Renouvellement d\'ordonnance',
  fusion: 'Fusion de dossier',
  document: 'Pièce jointe',
  pdf: 'Document PDF',
}

interface AppState {
  isSetup: boolean;
  architectureMode: ArchitectureMode;
  activeModules: Record<ModuleType, boolean>;
  currentUser: User | null;
  users: User[];
  patients: Patient[];
  consultations: Consultation[];
  orders: Order[];
  purchaseOrders: PurchaseOrder[];
  maintenanceQuotes: MaintenanceQuote[];
  payments: Payment[];
  /** Fix #8 : agenda des rendez-vous. */
  appointments: Appointment[];
  /** Fix #9 : lits d'hospitalisation. */
  beds: Bed[];
  /** Audit HIS : piste d'audit immuable (lecture). */
  auditLog: AuditEntry[];
  /** Audit GO : sessions de travail (partogrammes temps réel). */
  labors: Labor[];
  /** Audit GO : protocoles d'urgence actifs/clos. */
  emergencyProtocols: EmergencyProtocol[];
  /** Audit GO : ouvre une session de travail (une seule active par patiente). */
  openLabor: (patientId: string) => string | null;
  /** Audit GO : ajoute une mesure au partogramme (persistance immédiate). */
  addLaborMeasurement: (laborId: string, kind: LaborMeasurementKind, value: string, note?: string) => void;
  /** Audit GO : clôture le travail — archivé au dossier maternel comme 'partogramme'. */
  closeLabor: (laborId: string, outcome: 'naissance' | 'cesarienne' | 'transfert', babyBorn?: Labor['babyBorn'], babies?: Labor['babies']) => void;
  /** Audit GO : démarre un protocole d'urgence chronométré (steps depuis PROTOCOL_STEPS). */
  startEmergencyProtocol: (patientId: string, type: EmergencyProtocol['type']) => string;
  /** Audit GO : coche/décoche une étape du protocole (horodatage). */
  toggleProtocolStep: (protocolId: string, stepId: string) => void;
  /** Audit GO : ferme le protocole avec un résultat — archivé au dossier. */
  closeEmergencyProtocol: (protocolId: string, outcome: string) => void;
  /** P1 : épisodes de grossesse (Program OpenMRS). */
  pregnancies: PregnancyEpisode[];
  /** P1 : ouvre un épisode de grossesse (une seule active par patiente). */
  openPregnancyEpisode: (patientId: string, ddr?: string, dpa?: string) => string | null;
  /** P1 : met à jour le plan de naissance de l'épisode actif. */
  updateBirthPlan: (episodeId: string, plan: PregnancyEpisode['birthPlan']) => void;
  /** P1 : clôt l'épisode avec une issue codée. */
  closePregnancyEpisode: (episodeId: string, issue: EpisodeIssue) => void;
  pfEpisodes: PfEpisode[];
  startPfEpisode: (patientId: string, methode: string) => void;
  discontinuePf: (episodeId: string, reason: string) => void;
  /** P1 : lie un bébé à l'épisode. */
  linkBabyToPregnancy: (episodeId: string, babyId: string) => void;
  serviceBudgets: ServiceBudgets;
  pharmacyStock: StockItem[];
  hospitalProfile: HospitalProfile;
  setHospitalProfile: (profile: HospitalProfile) => void;

  setSetup: (isSetup: boolean) => void;
  setArchitectureMode: (mode: ArchitectureMode) => void;
  toggleModule: (module: ModuleType) => void;
  setActiveModules: (modules: Record<ModuleType, boolean>) => void;
  login: (user: User) => void;
  logout: () => void;
  /** Crée un compte utilisateur dans le registre (et connecte celui-ci). */
  registerUser: (user: User) => void;
  /** Récupère un utilisateur inscrit par nom (insensible à la casse). */
  findUserByName: (name: string) => User | undefined;
  /** Récupère un utilisateur inscrit par ID (attribution des consultations). */
  getUserById: (id: string) => User | undefined;
  /** Supprime un compte du registre (super_admin uniquement — déconnexion si c'est le sien). */
  deleteAccount: (id: string) => void;
  /** Fix #6 : marque le patient comme en cours de consultation par le médecin connecté. */
  startConsultation: (patientId: string) => void;
  /** Fix #19 : changement de mot de passe par l'utilisateur connecté. */
  changePassword: (userId: string, oldPwd: string, newPwd: string) => boolean;
  clearStaffServices: () => void;
  /** Fix C1 : sortie d'hospitalisation — status treated + entrée de séjour au dossier. */
  dischargePatient: (id: string, note?: string, opts?: { issue?: 'gueri' | 'transfert'; diagnosis?: string }) => void;
  /** Refonte flux : hospitalise SANS clôturer — la consultation continue, diagnostic à venir. */
  hospitalizePatient: (patientId: string) => void;
  /** Refonte flux : enregistre une entrée au dossier médical + notifie result-ready (canal hospi_events). */
  pushPatientRecord: (patientId: string, record: Omit<MedicalRecord, 'id' | 'date'>) => void;
  /** Refonte flux : épisodes de soins — ouvre (ou réutilise) l'épisode actif du patient. */
  openCareEpisode: (patientId: string, note?: string) => string;
  /** Refonte flux : ferme l'épisode avec son aboutissement. */
  closeCareEpisode: (episodeId: string, outcome: 'gueri' | 'deces' | 'transfert' | 'encours') => void;
  /** Refonte flux : rattache une consultation finalisée à l'épisode actif du patient. */
  attachConsultationToEpisode: (patientId: string, consultId: string) => void;
  /** Refonte flux : épisodes de soins (chronologie du dossier). */
  episodes: CareEpisode[];
  /** Couche administrative : tarifs éditables, fournisseurs, mouvements, ledger, labo, RH, objectifs. */
  pricing: PricingCatalog;
  getPricing: (key: string) => number;
  setPricing: (key: string, value: number) => void;
  suppliers: Supplier[];
  addSupplier: (sup: Omit<Supplier, 'id'>) => void;
  removeSupplier: (id: string) => void;
  stockMovements: StockMovement[];
  recordStockMovement: (m: Omit<StockMovement, 'id' | 'date' | 'by'> & { by?: string }) => void;
  ledger: LedgerEntry[];
  addLedgerEntry: (e: Omit<LedgerEntry, 'id' | 'date' | 'by'> & { by?: string }) => void;
  labStock: LabStockItem[];
  setLabStock: React.Dispatch<React.SetStateAction<LabStockItem[]>>;
  labKits: LabKit[];
  saveLabKit: (kit: LabKit) => void;
  removeLabKit: (id: string) => void;
  consumeLabKit: (examName: string) => void;
  labInventory: InventoryEntry[];
  addLabInventory: (entry: Omit<InventoryEntry, 'id' | 'date' | 'by'> & { by?: string }) => void;
  declareLabLoss: (item: { name: string }, qty: number, kind: 'perte' | 'casse' | 'peremption', note?: string) => void;
  employees: Employee[];
  setEmployees: React.Dispatch<React.SetStateAction<Employee[]>>;
  gardes: Garde[];
  addGarde: (g: Omit<Garde, 'id' | 'createdBy'> & { createdBy?: string }) => void;
  updateGarde: (id: string, patch: Partial<Garde>) => void;
  removeGarde: (id: string) => void;
  careObjectives: CareObjective[];
  addCareObjectives: (patientId: string, patientName: string, labels: string[]) => void;
  completeCareObjective: (id: string, note?: string) => void;
  /** Multi-établissements : registre global des établissements (clé non scopée). */
  tenants: Tenant[];
  /** Multi-établissements : établissement courant (selon le lien /c/<slug>), null hors tenant. */
  tenant: Tenant | null;
  /** Multi-établissements : slug du tenant courant ('' hors tenant). */
  tenantSlug: string;
  /** Documentation : génère un PDF (lib/documents) et le STOCKE au dossier du patient (traçabilité + notification). */
  storePatientPdf: (patientId: string, input: { docType: string; ref: string; filename: string; dataUrl: string; sizeBytes: number }) => void;
  /** Multi-établissements : crée un établissement complet et retourne le slug du lien dédié. */
  createTenant: (input: { profile: { name: string; city: string; phone: string }; mode: ArchitectureMode; modules: Record<ModuleType, boolean>; admin: { name: string; passwordHash: string } }, existingSlug?: string) => string;
  /** Audit GO : déclaration de décès (maternel, mort-né) — statut deceased + certificat au dossier. */
  declareDeath: (id: string, type: 'maternel' | 'mort-ne' | 'autre', note?: string) => void;
  /** Fix C2 : annule un ordre en attente (traçabilité au dossier si patient lié). */
  cancelOrder: (id: string) => void;
  /** Fix #10 : renouvelle un ordre pharmacie exécuté (traitement chronique) — recrée un ordre en attente. */
  renewOrder: (id: string) => void;
  /** Fix #15 : fusionne un doublon dans le dossier conservé (historique, ordres, paiements, contacts). */
  mergePatients: (keepId: string, duplicateId: string) => void;
  /** Fix #8 : crée un rendez-vous dans l'agenda. */
  addAppointment: (appt: Appointment) => void;
  /** Fix #8 : met à jour le statut d'un rendez-vous (done / missed / cancelled). */
  updateAppointment: (id: string, updates: Partial<Appointment>) => void;
  /** Configuration : ajoute un lit dans une salle (super_admin) — traçabilité. */
  addBed: (bed: Bed) => void;
  /** Configuration : supprime un lit LIBRE (super_admin). */
  removeBed: (bedId: string) => void;
  /** Fix #9 : affecte un patient hospitalisé à un lit libre. */
  assignBed: (bedId: string, patientId: string) => void;
  /** Fix #9 : libère un lit occupé (sortie manuelle du service d'hospitalisation). */
  releaseBed: (bedId: string) => void;
  /** Fix #23 : exporte puis purge les dossiers clôturés antérieurs à N jours. */
  archiveOldData: (days: number) => { patients: number; consultations: number; orders: number; payments: number; json: string } | null;
  /** Fix C2 : rembourse un paiement, restaure les ordres et la consultation due. */
  refundPayment: (id: string) => void;
  /** Sérialise toutes les données locales (hospi_*) en JSON horodaté. */
  exportBackup: () => string;
  /** Restaure une sauvegarde JSON (valide le format minimal puis recharge). */
  importBackup: (json: string) => void;
  addPatient: (patient: Patient) => void;
  updatePatient: (id: string, updates: Partial<Patient>) => void;
  addConsultation: (consultation: Consultation) => void;
  addOrder: (order: Order) => void;
  updateOrder: (id: string, updates: Partial<Order>) => void;
  /**
   * Passe un ordre à 'completed' ET clôture automatiquement le dossier du
   * patient en accès direct ('exam_direct') lorsque tous ses examens sont
   * exécutés (transition waiting_consultation → treated).
   */
  completeOrder: (id: string) => void;
  addPurchaseOrder: (po: PurchaseOrder) => void;
  updatePurchaseOrder: (id: string, updates: Partial<PurchaseOrder>) => void;
  addMaintenanceQuote: (mq: MaintenanceQuote) => void;
  updateMaintenanceQuote: (id: string, updates: Partial<MaintenanceQuote>) => void;
  addPayment: (payment: Payment) => void;
  setServiceBudgets: (budgets: ServiceBudgets) => void;
  updateStockItem: (id: string, updates: Partial<StockItem>) => void;
  setPharmacyStock: (items: StockItem[]) => void;
  /** Efface toutes les données locales (retour aux valeurs d'usine). */
  resetAllData: () => void;
}

const defaultModules: Record<ModuleType, boolean> = {
  cardiologie: true,
  gynecologie: true,
  pediatrie: true,
  chirurgie: false,
  pharmacie: true,
  laboratoire: true,
  imagerie: true,
  bloc: false,
};

/** Version du schéma de persistance localStorage. Incrémenter à chaque rupture de compatibilité. */
const SCHEMA_VERSION = 2;
const SCHEMA_VERSION_KEY = 'hospi_schemaVersion';

const DEFAULT_SERVICE_BUDGET = 50_000_000; // 50 millions GNF

const defaultServiceBudgets: ServiceBudgets = {
  pharmacie: DEFAULT_SERVICE_BUDGET,
  laboratoire: DEFAULT_SERVICE_BUDGET,
  imagerie: DEFAULT_SERVICE_BUDGET,
  bloc: DEFAULT_SERVICE_BUDGET,
};

const defaultHospitalProfile: HospitalProfile = {
  name: "HÔPITAL CENTRAL",
  city: "Conakry",
  phone: "+224 622 00 00 00",
};

const defaultPharmacyStock: StockItem[] = [
  { id: 'STK-PARACET', name: 'Paracétamol 500mg', quantity: 85, unit: 'comprimés', threshold: 10, expiry: '2028-06-30' },
  { id: 'STK-AMOX', name: 'Amoxicilline 1g', quantity: 12, unit: 'comprimés', threshold: 10, expiry: '2027-11-30' },
  { id: 'STK-DOLI', name: 'Doliprane 1000mg', quantity: 0, unit: 'comprimés', threshold: 10, expiry: '2027-03-31' },
  { id: 'STK-ARTHE', name: 'Artémether-Luméfantrine', quantity: 40, unit: 'comprimés', threshold: 15, expiry: '2027-09-30' },
  { id: 'STK-QUIN', name: 'Quinine 400mg', quantity: 25, unit: 'comprimés', threshold: 10, expiry: '2027-01-31' },
  { id: 'STK-ORS', name: 'SRO ( sachets )', quantity: 60, unit: 'sachets', threshold: 20, expiry: '2029-01-31' },
  { id: 'STK-METRO', name: 'Métronidazole 250mg', quantity: 30, unit: 'comprimés', threshold: 10, expiry: '2027-05-31' },
  { id: 'STK-VITK', name: 'Vitamine K injectable', quantity: 8, unit: 'ampoules', threshold: 5, expiry: '2026-12-31' },
  { id: 'STK-FER', name: 'Fer + Acide folique', quantity: 60, unit: 'comprimés', threshold: 20, expiry: '2028-03-31' },
  // Audit HIS : lots proches péremption / expirés pour tester les alertes FEFO
  { id: 'STK-OCYT-A', name: 'Ocytocine 10 UI ampoule', quantity: 6, unit: 'ampoules', threshold: 5, expiry: '2027-02-28' },
  { id: 'STK-MGSO4', name: 'Sulfate de Magnésium 50% 10ml', quantity: 10, unit: 'ampoules', threshold: 5, expiry: '2028-01-31' },
  { id: 'STK-OCYT-EXP', name: 'Ocytocine 5 UI/1ml injectable', quantity: 4, unit: 'ampoules', threshold: 3, expiry: '2025-06-30' },
];

/** Audit HIS : piste d'audit immuable (append-only) des actions sensibles. */
export interface AuditEntry {
  id: string;
  date: string;
  user: string;
  action: string;
  detail: string;
}

// Stock laboratoire par défaut (réactifs/consommables) — décrément par kits
const defaultLabStock: LabStockItem[] = [
  { id: 'LAB-EDTA', name: 'Tubes EDTA', quantity: 150, unit: 'tubes', threshold: 40, expiry: '2027-06-30', costPrice: 350 },
  { id: 'LAB-KITNFS', name: 'Kit réactif NFS', quantity: 40, unit: 'kits', threshold: 10, expiry: '2027-03-31', costPrice: 4500 },
  { id: 'LAB-GLU', name: 'Bandelettes glycémie', quantity: 100, unit: 'bandes', threshold: 30, expiry: '2026-12-31', costPrice: 200 },
  { id: 'LAB-GE', name: 'Lames goutte épaisse', quantity: 80, unit: 'lames', threshold: 25, expiry: '2028-01-31', costPrice: 150 },
  { id: 'LAB-VACU', name: 'Tubes secs (biochimie)', quantity: 120, unit: 'tubes', threshold: 40, expiry: '2027-09-30', costPrice: 300 },
];

// Kits par examen : examen → liste de réactifs/matériel consommés (décrément auto à la signature)
const defaultLabKits: LabKit[] = [
  { id: 'KIT-NFS', examName: 'NFS', items: [{ name: 'Kit réactif NFS', qty: 1, unit: 'kit' }, { name: 'Tubes EDTA', qty: 1, unit: 'tube' }] },
  { id: 'KIT-GE', examName: 'Goutte épaisse', items: [{ name: 'Lames goutte épaisse', qty: 1, unit: 'lame' }] },
  { id: 'KIT-GLY', examName: 'Glycémie à jeun', items: [{ name: 'Bandelettes glycémie', qty: 1, unit: 'bande' }, { name: 'Tubes secs (biochimie)', qty: 1, unit: 'tube' }] },
];

const AUDIT_ACTIONS_KEYED = 'hospi_audit';

// ═════════════════════════════════════════════════════════════════════════════
// MULTI-ÉTABLISSEMENTS (multi-tenant) — chaque établissement possède :
//  1. son propre LIEN  /c/<slug>  (slug dérivé du nom + suffixe aléatoire) ;
//  2. ses propres COMPTES  (hospi_<slug>_users) ;
//  3. ses propres DONNÉES (hospi_<slug>_patients, …) — isolation totale.
// Le slug est résolu UNE FOIS au chargement depuis l'URL ; les liens entre
// établissements provoquent un rechargement complet (re-scope du provider).
// ═════════════════════════════════════════════════════════════════════════════

/** Suffixes (après 'hospi_') des clés appartenant à UN établissement. */
const TENANT_SCOPED_SUFFIXES = new Set([
  'isSetup', 'architectureMode', 'activeModules', 'currentUser', 'users',
  'patients', 'consultations', 'orders', 'purchaseOrders', 'maintenanceQuotes',
  'payments', 'appointments', 'beds', 'audit', 'labors', 'protocols',
  'pregnancies', 'pfEpisodes', 'episodes', 'serviceBudgets', 'pharmacyStock',
  'hospitalProfile', 'pricing', 'suppliers', 'stockMovements', 'ledger',
  'labStock', 'labKits', 'labInventory', 'employees', 'careObjectives', 'gardes',
]);

/** Slug du tenant courant, résolu depuis l'URL (/c/<slug>) — '' hors tenant. */
const TENANT_SLUG = (() => {
  try {
    if (typeof window === 'undefined') return ''; // environnement Node (tests)
    const m = window.location.pathname.match(/^\/c\/([^/]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  } catch {
    return '';
  }
})();

/** Préfixe localStorage du tenant courant ('' hors tenant). */
const TENANT_PREFIX = TENANT_SLUG ? `hospi_${TENANT_SLUG}_` : '';

/** Normalise un nom d'établissement pour son slug (accents, ponctuation, espaces). */
export function slugifyTenantBase(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'etablissement';
}

/** Génère un slug unique : base du nom + suffixe aléatoire 4 chars (base36). */
export function slugifyTenant(name: string, existingSlugs: string[] = []): string {
  const base = slugifyTenantBase(name);
  let slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  while (existingSlugs.includes(slug)) {
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return slug;
}

/**
 * Migration multi-tenant : les données d'un établissement créées AVANT cette
 * architecture (clés hospi_* non scopées) sont déplacées dans le namespace du
 * tenant déduit du profil hôpital — les données existantes sont préservées.
 * Exécutée une fois au chargement du module, AVANT le premier rendu React.
 */
function migrateLegacyToTenants(): void {
  try {
    // Un registre VIDE ('[]' écrit par le portail) ne bloque pas la migration —
    // seul un registre contenant réellement des établissements la court-circuite.
    const rawTenants = localStorage.getItem('hospi_tenants');
    const existingTenants: unknown[] = rawTenants ? JSON.parse(rawTenants) : [];
    if (existingTenants.length > 0) return; // registre réel déjà présent
    if (localStorage.getItem('hospi_isSetup') !== 'true') return; // rien à migrer
    let profile: { name?: string; city?: string; phone?: string } = {};
    try { profile = JSON.parse(localStorage.getItem('hospi_hospitalProfile') || '{}'); } catch { /* profil absent */ }
    const name = (profile.name || 'Établissement').trim();
    const slug = slugifyTenant(name);
    const entry = {
      id: generateId('TEN'),
      slug,
      name,
      city: profile.city || '',
      phone: profile.phone || '',
      mode: localStorage.getItem('hospi_architectureMode') === 'polyclinic' ? 'polyclinic' : 'clinic',
      createdAt: new Date().toISOString(),
    };
    const moved: Record<string, string> = {};
    for (const suffix of TENANT_SCOPED_SUFFIXES) {
      const legacyKey = 'hospi_' + suffix;
      const value = localStorage.getItem(legacyKey);
      if (value !== null) {
        moved[suffix] = value;
        localStorage.removeItem(legacyKey);
      }
    }
    localStorage.setItem('hospi_tenants', JSON.stringify([entry]));
    for (const [suffix, value] of Object.entries(moved)) {
      localStorage.setItem(`hospi_${slug}_${suffix}`, value);
    }
  } catch (error) {
    console.error('[Multi-tenant] Migration legacy échouée :', error);
  }
}
migrateLegacyToTenants();

// ═════════════════════════════════════════════════════════════════════════════
// COUCHE ADMINISTRATIVE — tarifs, fournisseurs, mouvements de stock, grand
// livre, kits laboratoire, inventaires, RH (employés/paye), objectifs de soins.
// ═════════════════════════════════════════════════════════════════════════════

/** Tarifs de l'établissement (éditables — sinon fallback PRICING_CATALOG). */
export type PricingCatalog = Record<string, number>;

/** Fournisseur d'un service (pharmacie, laboratoire, imagerie…). */
export interface Supplier {
  id: string;
  name: string;
  phone?: string;
  category: 'pharmacie' | 'laboratoire' | 'imagerie' | 'general';
}

/** Mouvement de stock traçable (entrée, sortie, perte, casse, péremption, ajustement). */
export interface StockMovement {
  id: string;
  date: string;
  service: 'pharmacie' | 'laboratoire' | 'imagerie';
  itemId: string;
  itemName: string;
  kind: 'entree' | 'sortie' | 'perte' | 'casse' | 'peremption' | 'ajustement';
  qty: number;
  note?: string;
  by: string;
}

/** Écriture du grand livre de la comptabilité générale. */
export interface LedgerEntry {
  id: string;
  date: string;
  category: 'recette' | 'achat' | 'maintenance' | 'salaire' | 'loyer' | 'energie' | 'eau' | 'telecom' | 'divers';
  source: 'caisse' | 'pharmacie' | 'laboratoire' | 'imagerie' | 'rh' | 'direction';
  label: string;
  /** Montant positif : recette si category=recette, décaissement sinon. */
  amount: number;
  ref?: string;
  by: string;
}

/** Réactif/consommable du stock du laboratoire. */
export interface LabStockItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  threshold: number;
  expiry?: string;
  costPrice?: number;
}

/** Kit laboratoire : examen → liste de réactifs/matériel consommés. */
export interface LabKit {
  id: string;
  examName: string;
  items: { name: string; qty: number; unit?: string }[];
}

/** Inventaire journalier (corrélation inventaire ↔ documentation). */
export interface InventoryEntry {
  id: string;
  date: string;
  items: { name: string; expected: number; counted: number; gap: number }[];
  by: string;
  note?: string;
}

/** Employé — module RH (paye reliée à la comptabilité). */
export interface Employee {
  id: string;
  name: string;
  role: string;
  contractType: 'CDI' | 'CDD' | 'Vacataire' | 'Stage';
  salary: number;
  hiredAt: string;
  active: boolean;
  paidMonths: string[];  // clés 'YYYY-MM' déjà payées (anti-double paye)
}

/** Garde du personnel maternité — planning 24/7 (relié au RH pour les primes). */
export interface Garde {
  id: string;
  staffId: string;         // id du User (ou EMP-* si employé RH)
  staffName: string;
  role: string;            // 'medecin' | 'sage_femme' | 'infirmier' | …
  date: string;            // 'YYYY-MM-DD'
  shift: 'jour' | 'nuit' | 'garde_24h';
  status: 'planifie' | 'effectue' | 'absent';
  note?: string;
  createdBy: string;
}

/** Objectif de soin / consigne infirmière (plan de suivi par patient hospitalisé). */
export interface CareObjective {
  id: string;
  patientId: string;
  patientName: string;
  label: string;
  status: 'todo' | 'done';
  createdAt: string;
  createdBy: string;
  doneAt?: string;
  doneBy?: string;
  note?: string;
}

/** Établissement enregistré (entrée du registre global hospi_tenants). *//** Établissement enregistré (entrée du registre global hospi_tenants). */
export interface Tenant {
  id: string;
  slug: string;
  name: string;
  city: string;
  phone: string;
  mode: 'clinic' | 'polyclinic';
  createdAt: string;
}

const AppContext = createContext<AppState | undefined>(undefined);

// Helper for LocalStorage — clé scopée par établissement quand le suffixe
// appartient à TENANT_SCOPED_SUFFIXES et qu'un tenant est résolu dans l'URL.
function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T | ((val: T) => T)) => void] {
  const scopedKey = TENANT_SLUG && key.startsWith('hospi_') && TENANT_SCOPED_SUFFIXES.has(key.slice(6))
    ? `hospi_${TENANT_SLUG}_${key.slice(6)}`
    : key;
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(scopedKey);
      return item ? (JSON.parse(item) as T) : initialValue;
    } catch (error) {
      console.error(`[LocalStorage] Erreur de lecture pour "${scopedKey}":`, error);
      return initialValue;
    }
  });

  // CORRECTIF (bugs de mises à jour groupées) : la forme fonctionnelle est
  // transmise TELLE QU'ELLE à React, qui chaîne correctement les updates
  // consécutives d'un même handler (ex : création de plusieurs ordres d'un coup,
  // paiement de plusieurs articles à la caisse). L'ancienne implémentation
  // évaluait la fonction sur une valeur périmée → seule la dernière écriture
  // survivait.
  const setValue = (value: T | ((val: T) => T)) => {
    setStoredValue(prev => (value instanceof Function ? value(prev) : value));
  };

  // Persistance automatique à chaque changement d'état.
  // Multi-établissements : HORS tenant, les données d'établissement ne sont
  // jamais écrites (le portail ne doit pas polluer les namespaces).
  useEffect(() => {
    if (!TENANT_SLUG && key.startsWith('hospi_') && TENANT_SCOPED_SUFFIXES.has(key.slice(6))) return;
    try {
      window.localStorage.setItem(scopedKey, JSON.stringify(storedValue));
    } catch (error) {
      console.error(`[LocalStorage] Erreur d'écriture pour "${scopedKey}":`, error);
      // Fix B2 : dépassement de quota → alerte explicite (une seule fois par session)
      // au lieu d'une perte silencieuse. QuotaGuard (App.tsx) télécharge une sauvegarde.
      const isQuota = error instanceof DOMException &&
        (error.name === 'QuotaExceededError' || error.code === 22);
      if (isQuota && !window.__hospiQuotaWarned__) {
        window.__hospiQuotaWarned__ = true;
        window.dispatchEvent(new CustomEvent('hospi:quota-exceeded', { detail: { key: scopedKey } }));
      }
    }
  }, [scopedKey, storedValue]);

  return [storedValue, setValue];
}

const defaultPatients: Patient[] = [
  { id: 'P001', name: 'Jean Dupont', age: 45, gender: 'M', phone: '06 12 34 56 78', neighborhood: 'Almadies', city: 'Dakar', arrivalTime: new Date().toISOString(), status: 'waiting_consultation', targetService: 'general', consultationFeePaid: true, history: [] },
  { id: 'P002', name: 'Marie Curie', age: 32, gender: 'F', arrivalTime: new Date().toISOString(), status: 'waiting_payment', targetService: 'cardiologie', consultationFeePaid: false, history: [] },
  { 
    id: 'P003', name: 'Aminata Sow', age: 28, gender: 'F', arrivalTime: new Date().toISOString(), status: 'consultation', targetService: 'gynecologie', consultationFeePaid: true, history: [],
    bloodGroup: 'O', rhFactor: '+',
    gynecoTriage: { motifPrincipal: 'Suivi de grossesse', situationObstetricale: 'Grossesse en cours', grossessesAnterieures: 1, parites: 0, urgence: false, referee: false, typeAdmission: 'Consultation externe' },
    medicalRecords: [
      { id: 'M001', date: '2026-03-15T10:00:00Z', type: 'cpn1', summary: 'CPN 1 réalisée à 10 SA', details: { poids: 65, ta: '110/70', bcf: 145 } },
      { id: 'M002', date: '2026-04-12T09:30:00Z', type: 'suivi', summary: 'Suivi mensuel (14 SA)', details: { poids: 66, ta: '115/75', bcf: 140, maf: 'Présents', hu: 12 } }
    ]
  },
  { 
    id: 'P004', name: 'Leo Martin', age: 2, gender: 'M', arrivalTime: new Date().toISOString(), status: 'waiting_consultation', targetService: 'pediatrie', consultationFeePaid: true, history: [],
    companionName: 'Sophie Martin', companionPhone: '06 98 76 54 32',
    medicalRecords: [
      { id: 'M003', date: '2025-10-10T09:00:00Z', type: 'vaccination', summary: 'Vaccin ROR', details: { vaccin: 'ROR', age: '1 an', reaction: 'Aucune' } },
      { id: 'M004', date: '2026-01-20T14:00:00Z', type: 'croissance', summary: 'Visite 18 mois', details: { poids: '11 kg', taille: '80 cm', PC: '48 cm', developpement: 'Marche acquise' } }
    ]
  }
];

const defaultOrders: Order[] = [
  { id: 'ORD-001', patientId: 'P001', type: 'pharmacy', details: 'Paracetamol 500mg, Amoxicilline 1g', status: 'pending', fee: 12000, date: new Date().toISOString(), prescribedBy: 'Dr. House' }
];

export function AppProvider({ children }: { children: ReactNode }) {
  // Registre GLOBAL des établissements (clé non scopée — partagée par le portail).
  // Persistance manuelle : ne JAMAIS écrire un registre vide (un '[]' écrit au
  // montage du portail bloquerait la migration legacy des données existantes).
  const [tenants, setTenantsState] = useState<Tenant[]>(() => {
    try {
      const raw = window.localStorage.getItem('hospi_tenants');
      return raw ? (JSON.parse(raw) as Tenant[]) : [];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    if (tenants.length > 0) {
      window.localStorage.setItem('hospi_tenants', JSON.stringify(tenants));
    }
  }, [tenants]);
  const setTenants = (value: Tenant[] | ((prev: Tenant[]) => Tenant[])) => setTenantsState(prev => (value instanceof Function ? value(prev) : value));
  const tenant = tenants.find(t => t.slug === TENANT_SLUG) ?? null;

  // ── Couche administrative (scopée par établissement) ──
  const [pricing, setPricingState] = useLocalStorage<PricingCatalog>('hospi_pricing', { ...PRICING_CATALOG });
  const [suppliers, setSuppliers] = useLocalStorage<Supplier[]>('hospi_suppliers', []);
  const [stockMovements, setStockMovements] = useLocalStorage<StockMovement[]>('hospi_stockMovements', []);
  const [ledger, setLedger] = useLocalStorage<LedgerEntry[]>('hospi_ledger', []);
  const [labStock, setLabStock] = useLocalStorage<LabStockItem[]>('hospi_labStock', defaultLabStock);
  const [labKits, setLabKits] = useLocalStorage<LabKit[]>('hospi_labKits', defaultLabKits);
  const [labInventory, setLabInventory] = useLocalStorage<InventoryEntry[]>('hospi_labInventory', []);
  const [employees, setEmployees] = useLocalStorage<Employee[]>('hospi_employees', []);
  const [gardes, setGardes] = useLocalStorage<Garde[]>('hospi_gardes', []);
  const [careObjectives, setCareObjectives] = useLocalStorage<CareObjective[]>('hospi_careObjectives', []);

  /** Prix courant d'une action : tarif édité sinon défaut catalogue. */
  const getPricing = (key: string): number => pricing[key] ?? PRICING_CATALOG[key] ?? 0;
  const setPricing = (key: string, value: number) => setPricingState(prev => ({ ...prev, [key]: Math.max(0, value) }));

  const [isSetup, setSetup] = useLocalStorage<boolean>('hospi_isSetup', false);
  const [architectureMode, setArchitectureMode] = useLocalStorage<ArchitectureMode>('hospi_architectureMode', 'clinic');
  const [activeModules, setActiveModules] = useLocalStorage<Record<ModuleType, boolean>>('hospi_activeModules', defaultModules);
  const [currentUser, setCurrentUser] = useLocalStorage<User | null>('hospi_currentUser', null);
  const [users, setUsers] = useLocalStorage<User[]>('hospi_users', []);
  
  const [patients, setPatients] = useLocalStorage<Patient[]>('hospi_patients', defaultPatients);
  const [consultations, setConsultations] = useLocalStorage<Consultation[]>('hospi_consultations', []);
  const [orders, setOrders] = useLocalStorage<Order[]>('hospi_orders', defaultOrders);
  const [purchaseOrders, setPurchaseOrders] = useLocalStorage<PurchaseOrder[]>('hospi_purchaseOrders', []);
  const [maintenanceQuotes, setMaintenanceQuotes] = useLocalStorage<MaintenanceQuote[]>('hospi_maintenanceQuotes', []);
  const [payments, setPayments] = useLocalStorage<Payment[]>('hospi_payments', []);
  // Fix #8 : agenda des rendez-vous
  const [appointments, setAppointments] = useLocalStorage<Appointment[]>('hospi_appointments', []);
  // Fix #9 : lits d'hospitalisation
  const [beds, setBeds] = useLocalStorage<Bed[]>('hospi_beds', DEFAULT_BEDS);
  // Audit HIS : piste d'audit append-only (plafonnée à 500 entrées pour le localStorage)
  const [auditLog, setAuditLog] = useLocalStorage<AuditEntry[]>('hospi_audit', []);
  // Audit GO : partogrammes temps réel + protocoles d'urgence chronométrés
  const [labors, setLabors] = useLocalStorage<Labor[]>('hospi_labors', []);
  const [emergencyProtocols, setEmergencyProtocols] = useLocalStorage<EmergencyProtocol[]>('hospi_protocols', []);
  // P1 : épisodes de grossesse (un actif par patiente)
  const [pregnancies, setPregnancies] = useLocalStorage<PregnancyEpisode[]>('hospi_pregnancies', []);
  const [pfEpisodes, setPfEpisodes] = useLocalStorage<PfEpisode[]>('hospi_pfEpisodes', []);
  // Refonte flux : épisodes de soins (chronologie du dossier — ré-consultations, suivi long terme)
  const [episodes, setEpisodes] = useLocalStorage<CareEpisode[]>('hospi_episodes', []);
  const [serviceBudgets, setServiceBudgets] = useLocalStorage<ServiceBudgets>('hospi_serviceBudgets', defaultServiceBudgets);
  const [pharmacyStock, setPharmacyStock] = useLocalStorage<StockItem[]>('hospi_pharmacyStock', defaultPharmacyStock);
  const [hospitalProfile, setHospitalProfile] = useLocalStorage<HospitalProfile>('hospi_hospitalProfile', defaultHospitalProfile);

  // ── Migration du schéma localStorage ─────────────────────────────────────────
  // Garantit la compatibilité des données persistées entre versions de l'app :
  // normalise les collections existantes et complète les nouvelles collections
  // (users, budgets, stock) avec leurs valeurs par défaut.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SCHEMA_VERSION_KEY);
      const version = raw ? Number(raw) : 0;
      if (version >= SCHEMA_VERSION) return;

      // Session antérieure au registre d'utilisateurs (v1) : sans mot de passe
      // enregistré, elle n'est plus authentifiable → déconnexion propre.
      setCurrentUser(prev => (prev && !prev.passwordHash ? null : prev));

      // Normalisation des patients (champs ajoutés après coup).
      setPatients(prev => prev.map(p => ({
        ...p,
        history: Array.isArray(p.history) ? p.history : [],
        medicalRecords: Array.isArray(p.medicalRecords) ? p.medicalRecords : [],
      })));

      // Complète les budgets manquants sans écraser les valeurs personnalisées.
      setServiceBudgets(prev => ({ ...defaultServiceBudgets, ...prev }));

      // Complète le profil d'établissement sans écraser les valeurs personnalisées.
      setHospitalProfile(prev => ({ ...defaultHospitalProfile, ...prev }));

      // Fusion du stock : conserve les quantités existantes, ajoute les nouveaux articles.
      setPharmacyStock(prev => {
        if (!Array.isArray(prev) || prev.length === 0) return defaultPharmacyStock;
        return defaultPharmacyStock.map(def => {
          const existing = prev.find(it => it.id === def.id);
          return existing ? { ...def, quantity: existing.quantity } : def;
        });
      });

      window.localStorage.setItem(SCHEMA_VERSION_KEY, String(SCHEMA_VERSION));
      console.info(`[Hospi] Schéma localStorage migré v${version} → v${SCHEMA_VERSION}`);
    } catch (error) {
      console.error('[Hospi] Échec de la migration du schéma localStorage :', error);
    }
  // Exécuter une seule fois au démarrage.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleModule = (mod: ModuleType) => setActiveModules(prev => ({ ...prev, [mod]: !prev[mod] }));
  const login = (user: User) => setCurrentUser(user);
  const logout = () => setCurrentUser(null);

  /**
   * Multi-établissements : crée un établissement complet — entrée de registre +
   * toutes ses clés localStorage (comptes, données, configuration) sous son
   * slug, puis auto-connexion de l'administrateur. Retourne le slug du lien
   * dédié (/c/<slug>) — le SetupPage redirige vers ce lien.
   */
  const createTenant = (input: { profile: { name: string; city: string; phone: string }; mode: ArchitectureMode; modules: Record<ModuleType, boolean>; admin: { name: string; passwordHash: string } }, existingSlug = ''): string => {
    // Re-setup d'un établissement existant (après réinitialisation) : même slug,
    // entrée de registre conservée — sinon création d'une nouvelle entrée.
    const slug = existingSlug || slugifyTenant(input.profile.name, tenants.map(t => t.slug));
    const entry: Tenant = {
      id: generateId('TEN'),
      slug,
      name: input.profile.name,
      city: input.profile.city,
      phone: input.profile.phone,
      mode: input.mode,
      createdAt: new Date().toISOString(),
    };
    const adminUser: User = {
      id: generateId('USR'),
      name: input.admin.name,
      volet: 'administration',
      role: 'super_admin',
      passwordHash: input.admin.passwordHash,
      createdAt: new Date().toISOString(),
    };
    const prefix = `hospi_${slug}_`;
    const set = (suffix: string, value: unknown) => window.localStorage.setItem(prefix + suffix, JSON.stringify(value));
    set('hospitalProfile', input.profile);
    set('architectureMode', input.mode);
    set('activeModules', input.modules);
    set('users', [adminUser]);
    set('currentUser', adminUser);
    set('isSetup', true);
    set('patients', defaultPatients);
    set('consultations', []);
    set('orders', defaultOrders);
    set('purchaseOrders', []);
    set('maintenanceQuotes', []);
    set('payments', []);
    set('appointments', []);
    set('beds', DEFAULT_BEDS);
    set('audit', []);
    set('labors', []);
    set('protocols', []);
    set('pregnancies', []);
    set('pfEpisodes', []);
    set('episodes', []);
    set('serviceBudgets', defaultServiceBudgets);
    set('pharmacyStock', defaultPharmacyStock);
    if (!existingSlug) setTenants(prev => [...prev, entry]);
    return slug;
  };

  // ── Actions couche administrative ──

  /** Mouvement de stock traçable (toute opération sur un stock de service). */
  const recordStockMovement = (m: Omit<StockMovement, 'id' | 'date' | 'by'> & { by?: string }) => {
    const full: StockMovement = { ...m, id: generateId('MVT'), date: new Date().toISOString(), by: m.by || currentUser?.name || 'Système' } as StockMovement;
    setStockMovements(prev => [full, ...prev].slice(0, 800));
  };

  /** Écriture au grand livre de la comptabilité générale. */
  const addLedgerEntry = (e: Omit<LedgerEntry, 'id' | 'date' | 'by'> & { by?: string }) => {
    const full: LedgerEntry = { ...e, id: generateId('LED'), date: new Date().toISOString(), by: e.by || currentUser?.name || 'Système' } as LedgerEntry;
    setLedger(prev => [full, ...prev].slice(0, 1200));
  };

  const addSupplier = (sup: Omit<Supplier, 'id'>) => {
    setSuppliers(prev => [...prev, { ...sup, id: generateId('SUP') }]);
  };
  const removeSupplier = (id: string) => setSuppliers(prev => prev.filter(x => x.id !== id));

  /** Kits labo : ajout/édition par examName. */
  const saveLabKit = (kit: LabKit) => setLabKits(prev => [...prev.filter(k => k.id !== kit.id), kit]);
  const removeLabKit = (id: string) => setLabKits(prev => prev.filter(k => k.id !== id));

  /** Décrément d'un kit après un examen : réactifs consommés + mouvements. */
  const consumeLabKit = (examName: string) => {
    const kit = labKits.find(k => k.examName.toLowerCase() === examName.trim().toLowerCase());
    if (!kit) {
      // Audit : examen sans kit configuré — traçabilité explicite (pas de crash silencieux)
      pushAudit('kits', `Aucun kit configuré pour l'examen « ${examName} » — consommation non tracée au stock`);
      return;
    }
    for (const item of kit.items) {
      const stockItem = labStock.find(st => st.name.toLowerCase() === item.name.toLowerCase());
      if (!stockItem) {
        pushAudit('kits', `Réactif « ${item.name} » du kit ${kit.examName} absent du stock`);
        continue;
      }
      const rupture = stockItem.quantity < item.qty;
      const newQty = Math.max(0, stockItem.quantity - item.qty);
      setLabStock(prev => prev.map(st => st.id === stockItem.id ? { ...st, quantity: newQty } : st));
      recordStockMovement({
        service: 'laboratoire', itemId: stockItem.id, itemName: stockItem.name, kind: 'sortie', qty: item.qty,
        note: `Examen : ${examName}${rupture ? ` — RUPTURE (besoin ${item.qty}, stock ${stockItem.quantity})` : ''}`,
      });
    }
  };

  /** Inventaire journalier : écarts → ajustement automatique du stock + traçabilité. */
  const addLabInventory = (entry: Omit<InventoryEntry, 'id' | 'date' | 'by'> & { by?: string }) => {
    const full: InventoryEntry = { ...entry, id: generateId('INV'), date: new Date().toISOString(), by: entry.by || currentUser?.name || 'Laborantin' };
    setLabInventory(prev => [full, ...prev].slice(0, 400));
    for (const it of full.items) {
      const stockItem = labStock.find(st => st.name.toLowerCase() === it.name.toLowerCase());
      if (!stockItem || it.gap === 0) continue;
      setLabStock(prev => prev.map(st => st.name.toLowerCase() === it.name.toLowerCase() ? { ...st, quantity: it.counted } : st));
      recordStockMovement({
        service: 'laboratoire', itemId: stockItem.id, itemName: it.name,
        kind: 'ajustement', qty: Math.abs(it.gap),
        note: `Inventaire — écart ${it.gap > 0 ? 'négatif' : 'positif'} (${it.expected} attendu / ${it.counted} compté)`,
      });
    }
  };

  /** Déclaration d'une perte / casse / péremption au labo. */
  const declareLabLoss = (item: { name: string }, qty: number, kind: 'perte' | 'casse' | 'peremption', note?: string) => {
    const stockItem = labStock.find(st => st.name.toLowerCase() === item.name.toLowerCase());
    if (!stockItem) return;
    setLabStock(prev => prev.map(st => st.name.toLowerCase() === item.name.toLowerCase() ? { ...st, quantity: Math.max(0, st.quantity - qty) } : st));
    recordStockMovement({ service: 'laboratoire', itemId: stockItem.id, itemName: stockItem.name, kind, qty, note });
  };

  /** Objectifs de soins — plan de suivi infirmier prescrit par le médecin. */
  const addCareObjectives = (patientId: string, patientName: string, labels: string[]) => {
    const newOnes: CareObjective[] = labels.filter(l => l.trim()).map(l => ({
      id: generateId('OBJ'), patientId, patientName, label: l.trim(),
      status: 'todo' as const, createdAt: new Date().toISOString(),
      createdBy: currentUser?.name || 'Médecin',
    }));
    if (newOnes.length === 0) return;
    setCareObjectives(prev => [...prev, ...newOnes]);
    pushAudit('consignes', `${newOnes.length} objectif(s) de soin(s) — ${patientName}`);
  };

  // ── Planning de gardes 24/7 (maternité) ──
  const addGarde = (g: Omit<Garde, 'id' | 'createdBy'> & { createdBy?: string }) => {
    setGardes(prev => [...prev, { ...g, id: generateId('GRD'), createdBy: g.createdBy || currentUser?.name || 'Planning' }]);
    pushAudit('gardes', `Garde ${g.shift} du ${g.date} — ${g.staffName}`);
  };
  const updateGarde = (id: string, patch: Partial<Garde>) => {
    setGardes(prev => prev.map(x => x.id === id ? { ...x, ...patch } : x));
  };
  const removeGarde = (id: string) => {
    setGardes(prev => prev.filter(x => x.id !== id));
  };

  const completeCareObjective = (id: string, note?: string) => {
    setCareObjectives(prev => prev.map(o => o.id === id
      ? { ...o, status: 'done' as const, doneAt: new Date().toISOString(), doneBy: currentUser?.name || 'Infirmier(ère)', note }
      : o));
  };
  const registerUser = (user: User) => {
    setUsers(prev => [...prev.filter(u => u.id !== user.id), user]);
    setCurrentUser(user);
  };
  const findUserByName = (name: string) =>
    users.find(u => u.name.trim().toLowerCase() === name.trim().toLowerCase());
  const getUserById = (id: string) => users.find(u => u.id === id);
  // Logique polyclinique : à la bascule en mode Clinique (parcours unifié), les
  // affectations de service des médecins sont effacées — sinon le cloisonnement
  // résiduel filtrerait les files en mode clinic.
  const clearStaffServices = () => {
    setUsers(prev => prev.map(u => u.service ? { ...u, service: undefined } : u));
    setCurrentUser(prev => prev && prev.service ? { ...prev, service: undefined } : prev);
    pushAudit('architecture', 'Mode Clinique — affectations de service effacées');
  };
  // Fix A1 : suppression de compte réservée au super_admin (la page Settings l'est déjà).
  // Si le compte supprimé est celui connecté, on déconnecte proprement.
  const deleteAccount = (id: string) => {
    setUsers(prev => prev.filter(u => u.id !== id));
    if (currentUser?.id === id) logout();
  };
  // Fix B2 : sauvegarde complète de toutes les données locales en JSON horodaté.
  // Multi-établissements : scopée aux données de l'établissement courant.
  const exportBackup = () => {
    const backup: Record<string, unknown> = {
      __hospitalis_backup__: true,
      __version__: SCHEMA_VERSION,
      __exportedAt__: new Date().toISOString(),
      __tenant__: TENANT_SLUG || null,
    };
    const scope = TENANT_PREFIX || 'hospi_';
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(scope) && key !== 'hospi_tenants') {
        try {
          backup[key] = JSON.parse(window.localStorage.getItem(key) ?? 'null');
        } catch {
          backup[key] = window.localStorage.getItem(key);
        }
      }
    }
    return JSON.stringify(backup, null, 2);
  };
  // Fix B2 : restauration — validation minimale du format puis réécriture et reload.
  const importBackup = (json: string) => {
    const parsed = JSON.parse(json) as Record<string, unknown>;
    if (!parsed.__hospitalis_backup__) {
      throw new Error('Fichier de sauvegarde Hospitalis invalide (marqueur __hospitalis_backup__ absent).');
    }
    Object.entries(parsed).forEach(([key, value]) => {
      if (key.startsWith('hospi_')) {
        window.localStorage.setItem(key, JSON.stringify(value));
      }
    });
    window.localStorage.setItem(SCHEMA_VERSION_KEY, String(SCHEMA_VERSION));
    window.location.reload();
  };
  // Fix C1 : sortie d'hospitalisation — résumé de séjour archivé au dossier médical.
  // Refonte flux : `issue` distingue la clôture pour guérison d'un transfert,
  // `diagnosis` consigne le diagnostic retenu au moment de la sortie.
  const dischargePatient = (id: string, note?: string, opts?: { issue?: 'gueri' | 'transfert'; diagnosis?: string }) => {
    const patient = patients.find(p => p.id === id);
    if (!patient || patient.status !== 'hospitalized') return;
    const admitted = patient.hospitalizedAt ?? undefined;
    const duration = admitted ? Math.max(1, Math.round((Date.now() - new Date(admitted).getTime()) / 86_400_000)) : undefined;
    const issue = opts?.issue ?? 'gueri';
    const record = {
      id: generateId('HOSP-SORTIE'),
      date: new Date().toISOString(),
      type: 'hospitalisation',
      summary: admitted
        ? `Sortie d'hospitalisation — ${issue === 'transfert' ? 'transfert vers ' + (opts?.diagnosis ? 'autre service' : patient.targetService) : 'guérison'} (admission le ${new Date(admitted).toLocaleDateString('fr-FR')} — ${duration ?? '?'} jour(s))`
        : `Sortie d'hospitalisation`,
      details: {
        dateAdmission: admitted ?? 'non renseignée',
        dateSortie: new Date().toISOString(),
        dureeJours: duration ?? '—',
        issue,
        diagnosis: opts?.diagnosis ?? '',
        note: note ?? '',
      },
    };
    setPatients(prev => prev.map(p => p.id === id
      ? {
          ...p,
          status: 'treated',
          hospitalizedAt: undefined,
          medicalRecords: [...(p.medicalRecords || []), record],
        }
      : p));
    // Fix #9 : libérer automatiquement le lit occupé par le patient sortant
    setBeds(prev => prev.map(b => b.patientId === id
      ? { ...b, status: 'free' as const, patientId: undefined, patientName: undefined, since: undefined }
      : b));
    // Fermer l'épisode de soins actif avec l'aboutissement correspondant
    const ep = episodes.find(e => e.patientId === id && e.status === 'active');
    if (ep) closeCareEpisode(ep.id, issue === 'transfert' ? 'transfert' : 'gueri');
    pushAudit('hospitalisation', `Sortie — ${patient.name} — ${issue === 'transfert' ? 'transfert' : 'guérison'}`);
  };

  // Refonte flux : hospitalisation DÉCOUPLÉE de la clôture — le dossier est
  // sauvegardé (diagnostic facultatif, découverte ultérieure possible) et les
  // soins continuent. La clôture reste un aboutissement séparé.
  const hospitalizePatient = (patientId: string) => {
    const patient = patients.find(p => p.id === patientId);
    if (!patient || patient.status === 'deceased') return;
    setPatients(prev => prev.map(p => p.id === patientId
      ? { ...p, status: 'hospitalized' as const, hospitalizedAt: p.hospitalizedAt ?? new Date().toISOString() }
      : p));
    // Ouvrir l'épisode de soins s'il n'existe pas (continuité de la prise en charge)
    openCareEpisode(patientId, 'Hospitalisation');
    // Logique polyclinique : l'hospitalisation elle-même est FACTURÉE (forfait
    // admission, tarif éditable « hospitalisation ») — l'ordre part à la caisse.
    const existingHospOrder = orders.some(o => o.patientId === patientId && o.type === 'hospitalization' && ['pending', 'paid'].includes(o.status));
    if (!existingHospOrder) {
      addOrder({
        id: generateId('ORD'),
        patientId,
        type: 'hospitalization',
        details: 'Forfait Hospitalisation — admission',
        fee: getPricing('hospitalisation'),
        status: 'pending',
        date: new Date().toISOString(),
        prescribedBy: currentUser?.name || 'Hospitalisation',
      });
    }
    pushAudit('hospitalisation', `Admission — ${patient.name} — forfait ${getPricing('hospitalisation')} GNF`);
  };

  // Refonte flux : point d'entrée UNIQUE d'écriture au dossier médical
  // longitudinal — ajoute le record ET notifie les médecins (canal hospi_events,
  // événement 'result-ready') pour la traçabilité en temps réel.
  const pushPatientRecord = (patientId: string, record: Omit<MedicalRecord, 'id' | 'date'>) => {
    const patient = patients.find(p => p.id === patientId);
    const full: MedicalRecord = { ...record, id: generateId('REC'), date: new Date().toISOString() };
    setPatients(prev => prev.map(p => p.id === patientId
      ? { ...p, medicalRecords: [...(p.medicalRecords || []), full] }
      : p));
    try {
      const ch = new BroadcastChannel(TENANT_SLUG ? `hospi_events_${TENANT_SLUG}` : 'hospi_events');
      // Refonte flux : événement 'result-ready' vers les médecins — `critical`
      // déclenche une notification urgente (valeurs critiques labo).
      ch.postMessage({
        kind: 'result-ready',
        patientId,
        patientName: patient?.name || patientId,
        type: record.type,
        summary: record.summary,
        critical: (record.details as { critical?: boolean }).critical === true,
        at: new Date().toISOString(),
      });
      ch.close();
    } catch { /* canal indisponible (onglet isolé) — le record reste au dossier */ }
  };

  /** Documentation : STOCKE un PDF généré au dossier du patient (record type 'pdf'). */
  const storePatientPdf = (patientId: string, input: { docType: string; ref: string; filename: string; dataUrl: string; sizeBytes: number }) => {
    const patient = patients.find(p => p.id === patientId);
    pushPatientRecord(patientId, {
      type: 'pdf',
      summary: input.filename,
      details: {
        docType: input.docType,
        ref: input.ref,
        data: input.dataUrl,
        mime: 'application/pdf',
        size: input.sizeBytes,
        patientName: patient?.name || patientId,
      },
    });
  };

  // Refonte flux : épisodes de soins — un épisode actif unique par patient ;
  // réutilisé tant que la prise en charge n'est pas aboutie.
  const openCareEpisode = (patientId: string, note?: string): string => {
    const existing = episodes.find(e => e.patientId === patientId && e.status === 'active');
    if (existing) return existing.id;
    const ep: CareEpisode = {
      id: generateId('EPI'),
      patientId,
      openedAt: new Date().toISOString(),
      status: 'active',
      outcome: 'encours',
      consultationIds: [],
      note,
    };
    setEpisodes(prev => [...prev, ep]);
    return ep.id;
  };

  const closeCareEpisode = (episodeId: string, outcome: 'gueri' | 'deces' | 'transfert' | 'encours') => {
    setEpisodes(prev => prev.map(e => e.id === episodeId
      ? { ...e, status: 'closed' as const, closedAt: new Date().toISOString(), outcome }
      : e));
    pushAudit('épisode', `Épisode de soins clôturé — issue : ${outcome}`);
  };

  const attachConsultationToEpisode = (patientId: string, consultId: string) => {
    setEpisodes(prev => prev.map(e => e.patientId === patientId && e.status === 'active'
      ? { ...e, consultationIds: [...e.consultationIds, consultId] }
      : e));
  };

  // Audit GO : déclaration de décès — statut 'deceased', certificat tracé au dossier,
  // lit libéré automatiquement (l'information clinique reste consultable).
  const declareDeath = (id: string, type: 'maternel' | 'mort-ne' | 'autre', note?: string) => {
    const patient = patients.find(p => p.id === id);
    if (!patient || patient.status === 'deceased') return;
    const record = {
      id: generateId('DEC'),
      date: new Date().toISOString(),
      type: 'deces',
      summary: type === 'maternel'
        ? `Décès maternel déclaré${note ? ' — ' + note : ''}`
        : type === 'mort-ne'
          ? `Mort-né déclaré${note ? ' — ' + note : ''}`
          : `Décès déclaré${note ? ' — ' + note : ''}`,
      details: { type, date: new Date().toISOString(), note: note ?? '' },
    };
    setPatients(prev => prev.map(p => p.id === id
      ? {
          ...p,
          status: 'deceased' as const,
          deceasedAt: new Date().toISOString(),
          deceasedType: type,
          deceasedNote: note,
          hospitalizedAt: undefined,
          medicalRecords: [...(p.medicalRecords || []), record],
        }
      : p));
    // Libérer le lit si le patient décédé y était
    setBeds(prev => prev.map(b => b.patientId === id
      ? { ...b, status: 'free' as const, patientId: undefined, patientName: undefined, since: undefined }
      : b));
    // Refonte flux : fermer l'épisode de soins actif — aboutissement décès
    const ep = episodes.find(e => e.patientId === id && e.status === 'active');
    if (ep) closeCareEpisode(ep.id, 'deces');
    // Audit HIS : les ordres non réglés (pending) du patient décédé sont annulés
    // (les ordres déjà payés restent traçables pour le dossier).
    setOrders(prev => prev.map(o => o.patientId === id && o.status === 'pending'
      ? { ...o, status: 'cancelled' as const }
      : o));
    pushAudit('décès', `${patient.name} (${id}) — type : ${type}${note ? ' — ' + note : ''}`);
  };

  // Fix C2 : annulation d'un ordre en attente (jamais un ordre déjà payé ou exécuté).
  const cancelOrder = (id: string) => {
    const order = orders.find(o => o.id === id);
    if (!order || order.status !== 'pending') return;
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: 'cancelled' } : o));
    // Traçabilité au dossier du patient concerné
    const patient = patients.find(p => p.id === order.patientId);
    if (patient) {
      const record = {
        id: generateId('ANN'),
        date: new Date().toISOString(),
        type: 'annulation',
        summary: `Ordre annulé : ${order.type} — ${order.details.slice(0, 60)}`,
        details: {
          orderId: order.id,
          type: order.type,
          details: order.details,
          prescripteur: order.prescribedBy,
        },
      };
      setPatients(prev => prev.map(p => p.id === patient.id
        ? { ...p, medicalRecords: [...(p.medicalRecords || []), record] }
        : p));
    }
  };

  // Fix #10 : renouvellement d'un traitement chronique — recrée un ordre pharmacie
  // en attente à partir d'un ordre déjà exécuté (traçabilité au dossier du patient).
  const renewOrder = (id: string) => {
    const order = orders.find(o => o.id === id);
    if (!order || order.type !== 'pharmacy' || order.status !== 'completed') return;
    const newOrder: Order = {
      id: generateId('ORD'),
      patientId: order.patientId,
      type: 'pharmacy',
      details: `[Renouvellement] ${order.details}`,
      status: 'pending',
      fee: order.fee,
      date: new Date().toISOString(),
      prescribedBy: currentUser?.name || order.prescribedBy,
    };
    setOrders(prev => [...prev, newOrder]);
    const patient = patients.find(p => p.id === order.patientId);
    if (patient) {
      const record = {
        id: generateId('REC'),
        date: new Date().toISOString(),
        type: 'renouvellement',
        summary: `Renouvellement d'ordonnance : ${order.details.slice(0, 60)}`,
        details: { originalOrderId: order.id, newOrderId: newOrder.id, prescripteur: newOrder.prescribedBy },
      };
      setPatients(prev => prev.map(p => p.id === patient.id
        ? { ...p, medicalRecords: [...(p.medicalRecords || []), record] }
        : p));
    }
  };

  // Fix #15 : fusion de doublons — l'ensemble du parcours (consultations, ordres,
  // paiements, historique, contacts) est rattaché au dossier conservé, le doublon
  // est supprimé. Une entrée de traçabilité est ajoutée au dossier fusionné.
  const mergePatients = (keepId: string, duplicateId: string) => {
    if (keepId === duplicateId) return;
    const keep = patients.find(p => p.id === keepId);
    const dup = patients.find(p => p.id === duplicateId);
    if (!keep || !dup) return;

    // Contacts / démographie : compléter les champs vides du dossier conservé
    const mergedPatient: Patient = {
      ...keep,
      phone: keep.phone || dup.phone,
      fatherName: keep.fatherName || dup.fatherName,
      motherName: keep.motherName || dup.motherName,
      neighborhood: keep.neighborhood || dup.neighborhood,
      city: keep.city || dup.city,
      bloodGroup: keep.bloodGroup || dup.bloodGroup,
      rhFactor: keep.rhFactor || dup.rhFactor,
      profession: keep.profession || dup.profession,
      companionName: keep.companionName || dup.companionName,
      companionPhone: keep.companionPhone || dup.companionPhone,
      // Historique de consultations : union sans doublons
      history: Array.from(new Set([...(keep.history || []), ...(dup.history || [])])),
      medicalRecords: [
        ...(keep.medicalRecords || []),
        {
          id: generateId('FUS'),
          date: new Date().toISOString(),
          type: 'fusion',
          summary: `Dossier fusionné : ${dup.name} (${dup.id}) rattaché à ce dossier.`,
          details: { mergedPatientId: dup.id, mergedPatientName: dup.name },
        },
        ...(dup.medicalRecords || []),
      ],
    };

    setPatients(prev => prev
      .map(p => p.id === keepId ? mergedPatient : p)
      .filter(p => p.id !== duplicateId));
    // Rattacher consultations, ordres et paiements au dossier conservé
    setConsultations(prev => prev.map(c => c.patientId === duplicateId ? { ...c, patientId: keepId } : c));
    setOrders(prev => prev.map(o => o.patientId === duplicateId ? { ...o, patientId: keepId } : o));
    setPayments(prev => prev.map(p => p.patientId === duplicateId ? { ...p, patientId: keepId } : p));
    // Audit HIS : rattraper TOUS les rattachements pour ne créer aucun orphelin —
    // rendez-vous, lits occupés par le doublon, bébés liés au doublon, VAT.
    setAppointments(prev => prev.map(a => a.patientId === duplicateId ? { ...a, patientId: keepId } : a));
    setBeds(prev => prev.map(b => b.patientId === duplicateId
      ? { ...b, patientId: keepId, patientName: keep.name }
      : b));
    // Les bébés qui pointaient vers le doublon sont re-liés au dossier conservé,
    // et les enfants du doublon fusionnent dans childrenIds du conservé.
    const dupChildren = dup.childrenIds || [];
    setPatients(prev => prev.map(p => {
      if (p.linkedPatientId === duplicateId) return { ...p, linkedPatientId: keepId };
      if (p.id === keepId) return { ...p, childrenIds: Array.from(new Set([...(p.childrenIds || []), ...dupChildren])) };
      return p;
    }));
    pushAudit('fusion', `${dup.name} (${dup.id}) fusionné dans ${keep.name} (${keep.id})`);
  };

  // Fix #8 : agenda des rendez-vous
  // Audit HIS : enregistre une action sensible (append-only, jamais modifiée)
  const pushAudit = (action: string, detail: string) => {
    setAuditLog(prev => [
      ...prev.slice(-499),
      { id: generateId('AUD'), date: new Date().toISOString(), user: currentUser?.name ?? 'système', action, detail },
    ]);
  };

  const addAppointment = (appt: Appointment) => setAppointments(prev => [...prev, appt]);
  const updateAppointment = (id: string, updates: Partial<Appointment>) =>
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, ...updates } : a));

  // ── Audit GO : partogramme temps réel (salle de naissance) ──
  const openLabor = (patientId: string) => {
    const patient = patients.find(p => p.id === patientId);
    if (!patient) return null;
    const existing = labors.find(l => l.patientId === patientId && l.status === 'active');
    if (existing) return existing.id;
    const labor: Labor = {
      id: generateId('LAB'),
      patientId,
      patientName: patient.name,
      openedAt: new Date().toISOString(),
      status: 'active',
      measurements: [],
    };
    setLabors(prev => {
      // Garde fonctionnelle : jamais deux sessions actives pour la même patiente
      if (prev.some(l => l.patientId === patientId && l.status === 'active')) return prev;
      return [...prev, labor];
    });
    pushAudit('travail', `Ouverture du travail — ${patient.name}`);
    return labor.id;
  };

  const addLaborMeasurement = (laborId: string, kind: LaborMeasurementKind, value: string, note?: string) => {
    setLabors(prev => prev.map(l => l.id === laborId && l.status === 'active'
      ? { ...l, measurements: [...l.measurements, { id: generateId('MES'), time: new Date().toISOString(), kind, value, note }] }
      : l));
  };

  const closeLabor = (laborId: string, outcome: 'naissance' | 'cesarienne' | 'transfert', babyBorn?: Labor['babyBorn'], babies?: Labor['babies']) => {
    const labor = labors.find(l => l.id === laborId);
    if (!labor) return;
    setLabors(prev => prev.map(l => l.id === laborId
      ? { ...l, status: 'closed' as const, closedAt: new Date().toISOString(), outcome, babyBorn, ...(babies ? { babies } : {}) }
      : l));
    // Archiver le partogramme complet au dossier maternel (gémellité : babies[])
    const record = {
      id: generateId('PARTO'),
      date: new Date().toISOString(),
      type: 'partogramme',
      summary: `Partogramme — travail ${laborDuration(labor)} min — issue : ${outcome}${babies && babies.length > 1 ? ` — gémellité (${babies.length} bébés)` : ''}`,
      details: {
        openedAt: labor.openedAt,
        closedAt: new Date().toISOString(),
        outcome,
        measurements: labor.measurements,
        babyBorn,
        babies: babies ?? (babyBorn ? [babyBorn] : undefined),
      },
    };
    setPatients(prev => prev.map(p => p.id === labor.patientId
      ? { ...p, medicalRecords: [...(p.medicalRecords || []), record] }
      : p));
    pushAudit('partogramme', `Travail clôturé — ${labor.patientName} — issue ${outcome}`);
  };

  const laborDuration = (labor: Labor): number => {
    const end = labor.closedAt ? new Date(labor.closedAt).getTime() : Date.now();
    return Math.max(0, Math.round((end - new Date(labor.openedAt).getTime()) / 60_000));
  };

  // ── Audit GO : protocoles d'urgence chronométrés ──
  const startEmergencyProtocol = (patientId: string, type: EmergencyProtocol['type']) => {
    const patient = patients.find(p => p.id === patientId);
    const steps = (PROTOCOL_STEPS[type] || []).map((label, i) => ({ id: `${type}-${i}`, label }));
    const protocol: EmergencyProtocol = {
      id: generateId('PROTO'),
      patientId,
      patientName: patient?.name ?? '?',
      type,
      startedAt: new Date().toISOString(),
      steps,
    };
    setEmergencyProtocols(prev => [...prev, protocol]);
    pushAudit('protocole', `Démarrage protocole ${type} — ${patient?.name ?? '?'}`);
    return protocol.id;
  };

  const toggleProtocolStep = (protocolId: string, stepId: string) => {
    setEmergencyProtocols(prev => prev.map(p => {
      if (p.id !== protocolId) return p;
      return {
        ...p,
        steps: p.steps.map(st => st.id === stepId
          ? (st.doneAt ? { ...st, doneAt: undefined } : { ...st, doneAt: new Date().toISOString() })
          : st),
      };
    }));
  };

  const closeEmergencyProtocol = (protocolId: string, outcome: string) => {
    const protocol = emergencyProtocols.find(p => p.id === protocolId);
    if (!protocol) return;
    setEmergencyProtocols(prev => prev.map(p => p.id === protocolId
      ? { ...p, closedAt: new Date().toISOString(), outcome }
      : p));
    const record = {
      id: generateId('PROTOC'),
      date: new Date().toISOString(),
      type: 'protocole_urgence',
      summary: `Protocole ${protocol.type} — résultat : ${outcome}`,
      details: {
        type: protocol.type,
        startedAt: protocol.startedAt,
        closedAt: new Date().toISOString(),
        outcome,
        steps: protocol.steps,
      },
    };
    setPatients(prev => prev.map(p => p.id === protocol.patientId
      ? { ...p, medicalRecords: [...(p.medicalRecords || []), record] }
      : p));
    pushAudit('protocole', `Protocole ${protocol.type} clôturé — ${protocol.patientName} — ${outcome}`);
  };

  // ── P1 : épisodes de grossesse (calendrier OMS 8 contacts) ──
  const openPregnancyEpisode = (patientId: string, ddr?: string, dpa?: string) => {
    const patient = patients.find(p => p.id === patientId);
    if (!patient) return null;
    const existing = pregnancies.find(e => e.patientId === patientId && e.status === 'active');
    if (existing) return existing.id;
    const fallbackDpa = plannedContactDate(new Date(Date.now() + 280 * 86_400_000).toISOString().slice(0, 10), 40) ?? undefined;
    const episode: PregnancyEpisode = {
      id: generateId('GRS'),
      patientId,
      patientName: patient.name,
      openedAt: new Date().toISOString(),
      ddr: ddr || undefined,
      dpa: dpa || fallbackDpa,
      status: 'active',
      linkedBabyIds: [],
    };
    setPregnancies(prev => {
      if (prev.some(e => e.patientId === patientId && e.status === 'active')) return prev;
      return [...prev, episode];
    });
    pushAudit('grossesse', `Épisode de grossesse ouvert — ${patient.name}${dpa ? ' (DPA ' + dpa + ')' : ''}`);
    return episode.id;
  };

  const updateBirthPlan = (episodeId: string, plan: PregnancyEpisode['birthPlan']) => {
    setPregnancies(prev => prev.map(e => e.id === episodeId ? { ...e, birthPlan: plan } : e));
  };

  /** P1 : lie un nouveau-né à l'épisode de grossesse. */
  const linkBabyToPregnancy = (episodeId: string, babyId: string) => {
    setPregnancies(prev => prev.map(e => e.id === episodeId
      ? { ...e, linkedBabyIds: e.linkedBabyIds.includes(babyId) ? e.linkedBabyIds : [...e.linkedBabyIds, babyId] }
      : e));
  };

  const closePregnancyEpisode = (episodeId: string, issue: EpisodeIssue) => {
    const episode = pregnancies.find(e => e.id === episodeId);
    if (!episode) return;
    setPregnancies(prev => prev.map(e => e.id === episodeId
      ? { ...e, status: 'closed' as const, issue, closedAt: new Date().toISOString() }
      : e));
    const record = {
      id: generateId('GRS-CLO'),
      date: new Date().toISOString(),
      type: 'episode_grossesse',
      summary: `Épisode de grossesse clôturé — issue : ${issue}`,
      details: { issue, openedAt: episode.openedAt, closedAt: new Date().toISOString(), babies: episode.linkedBabyIds },
    };
    setPatients(prev => prev.map(p => p.id === episode.patientId
      ? { ...p, medicalRecords: [...(p.medicalRecords || []), record] }
      : p));
    pushAudit('grossesse', `Épisode clôturé — ${episode.patientName} — issue : ${issue}`);
  };

  // P2 : PF avancée
  const startPfEpisode = (patientId: string, methode: string) => {
    const patient = patients.find(p => p.id === patientId);
    if (!patient) return;
    setPfEpisodes(prev => [...prev, { id: generateId('PF'), patientId, patientName: patient.name, methode, startedAt: new Date().toISOString() }]);
    pushAudit('pf', `${methode} démarrée — ${patient.name}`);
  };

  const discontinuePf = (episodeId: string, reason: string) => {
    setPfEpisodes(prev => prev.map(e => e.id === episodeId ? { ...e, discontinued: { reason, date: new Date().toISOString() } } : e));
    pushAudit('pf', `Méthode abandonnée — raison : ${reason}`);
  };

  // Configuration des salles/lits : ajout d'un lit (super_admin) — traçabilité.
  const addBed = (bed: Bed) => {
    setBeds(prev => [...prev, bed]);
    pushAudit('configuration', `Lit ajouté — ${bed.id} (${bed.room})`);
  };
  // Configuration : suppression d'un lit LIBRE seulement.
  const removeBed = (bedId: string) => {
    const bed = beds.find(b => b.id === bedId);
    if (!bed || bed.status !== 'free') return;
    setBeds(prev => prev.filter(b => b.id !== bedId));
    pushAudit('configuration', `Lit supprimé — ${bed.id} (${bed.room})`);
  };
  // Fix #9 : gestion des lits d'hospitalisation
  const assignBed = (bedId: string, patientId: string) => {
    const patient = patients.find(p => p.id === patientId);
    if (!patient || patient.status !== 'hospitalized') return;
    // Garde anti-double affectation : un lit non libre n'est jamais écrasé (trace explicite)
    const bed = beds.find(b => b.id === bedId);
    if (bed && bed.status !== 'free') {
      pushAudit('lits', `Affectation refusée : lit ${bed.id} (${bed.room}) déjà occupé par ${bed.patientName}`);
      return;
    }
    // Garde : un patient hospitalisé n'occupe qu'UN lit — pas de double affectation
    const alreadyInBed = beds.find(b => b.status === 'occupied' && b.patientId === patientId);
    if (alreadyInBed) {
      pushAudit('lits', `Affectation refusée : ${patient.name} occupe déjà le lit ${alreadyInBed.id} (${alreadyInBed.room})`);
      return;
    }
    // Logique polyclinique : cohérence type de lit ↔ service (lit_gyneco → gynéco,
    // lit_pediatrie → pédiatrie ; standard/réanimation accueillent tous les services)
    if (bed && !bedAcceptsService(bed.type, patient.targetService)) {
      pushAudit('lits', `Affectation refusée : lit ${bed.id} (${BED_TYPE_LABELS[bed.type] || bed.type}) incompatible avec le service ${patient.targetService} — ${patient.name}`);
      return;
    }
    setBeds(prev => prev.map(b => b.id === bedId && b.status === 'free'
      ? { ...b, status: 'occupied', patientId: patient.id, patientName: patient.name, since: new Date().toISOString() }
      : b));
  };
  const releaseBed = (bedId: string) => {
    setBeds(prev => prev.map(b => b.id === bedId
      ? { ...b, status: 'free', patientId: undefined, patientName: undefined, since: undefined }
      : b));
  };

  // Fix #23 : archivage/rotation — dossiers clôturés (treated) antérieurs au seuil.
  // Retourne un snapshot JSON téléchargeable puis purge ces entrées de l'état actif.
  const archiveOldData = (days: number) => {
    const cutoff = Date.now() - Math.max(1, days) * 86_400_000;
    const archivedPatients = patients.filter(p =>
      p.status === 'treated' && p.arrivalTime && new Date(p.arrivalTime).getTime() < cutoff
    );
    if (archivedPatients.length === 0) return null;
    const ids = new Set(archivedPatients.map(p => p.id));
    const archivedConsultations = consultations.filter(c => ids.has(c.patientId));
    const archivedOrders = orders.filter(o => ids.has(o.patientId));
    const archivedPayments = payments.filter(p => ids.has(p.patientId));
    const json = JSON.stringify({
      kind: 'hospitalis-archive',
      version: 1,
      createdAt: new Date().toISOString(),
      thresholdDays: days,
      patients: archivedPatients,
      consultations: archivedConsultations,
      orders: archivedOrders,
      payments: archivedPayments,
    }, null, 2);
    // Purge : dossiers archivés + leurs données liées quittent l'état actif
    setPatients(prev => prev.filter(p => !ids.has(p.id)));
    setConsultations(prev => prev.filter(c => !ids.has(c.patientId)));
    setOrders(prev => prev.filter(o => !ids.has(o.patientId)));
    setPayments(prev => prev.filter(p => !ids.has(p.patientId)));
    return {
      patients: archivedPatients.length,
      consultations: archivedConsultations.length,
      orders: archivedOrders.length,
      payments: archivedPayments.length,
      json,
    };
  };

  // Fix C2 : remboursement — restaure les ordres payés, la consultation due,
  // et archive l'opération au dossier du patient (traçabilité financière/médicale).
  const refundPayment = (id: string) => {
    const payment = payments.find(p => p.id === id);
    if (!payment || payment.refunded) return;

    setPayments(prev => prev.map(p => p.id === id
      ? { ...p, refunded: true, refundedAt: new Date().toISOString() }
      : p));

    // Contrepassation comptable : le remboursement annule la recette au grand livre
    // (écriture négative) — le bilan net reste exact après remboursement.
    addLedgerEntry({
      category: 'recette', source: 'caisse',
      label: `Remboursement ${payment.id} — contrepassation`,
      amount: -payment.totalPaid, ref: payment.id,
    });

    const affectedOrders: string[] = [];
    let consultationRestored = false;

    payment.items.forEach(item => {
      if (item.type === 'consultation') {
        consultationRestored = true;
      } else if (item.id) {
        const order = orders.find(o => o.id === item.id);
        // Seuls les ordres payés (pas encore exécutés) reviennent en attente
        if (order && order.status === 'paid') {
          affectedOrders.push(order.id);
          setOrders(prev => prev.map(o => o.id === item.id ? { ...o, status: 'pending' } : o));
        }
      }
    });
    if (consultationRestored) {
      // Audit HIS : le remboursement restaure la créance de consultation mais ne doit
      // JAMAIS rétrograder un statut avancé (hospitalisé, traité, décédé) vers l'attente caisse.
      const pat = patients.find(p => p.id === payment.patientId);
      const mayDowngrade = pat && ['waiting_consultation', 'consultation'].includes(pat.status);
      updatePatient(payment.patientId, {
        consultationFeePaid: false,
        ...(mayDowngrade ? { status: 'waiting_payment' as const } : {}),
      });
      pushAudit('remboursement', `Paiement ${id} — ${mayDowngrade ? 'statut restauré à waiting_payment' : 'statut avancé conservé (' + (pat?.status ?? '?') + ')'}`);
    }

    const patient = patients.find(p => p.id === payment.patientId);
    if (patient) {
      const record = {
        id: generateId('ANN'),
        date: new Date().toISOString(),
        type: 'annulation',
        summary: `Remboursement du paiement ${payment.id} (${payment.totalPaid.toLocaleString('fr-GN')} GNF)`,
        details: {
          paymentId: payment.id,
          montant: payment.totalPaid,
          ordresRestaures: affectedOrders.length,
          consultationRestored,
          caissier: payment.cashierId,
        },
      };
      setPatients(prev => prev.map(p => p.id === patient.id
        ? { ...p, medicalRecords: [...(p.medicalRecords || []), record] }
        : p));
    }
  };

  const addPatient = (patient: Patient) => setPatients(prev => [...prev, patient]);
  const updatePatient = (id: string, updates: Partial<Patient>) => setPatients(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
  const addConsultation = (consultation: Consultation) => setConsultations(prev => [...prev, consultation]);
  // Fix #28 : diffusion inter-postes — chaque nouvel ordre est annoncé aux autres
  // onglets/postes (même navigateur) via BroadcastChannel ; le composant
  // OrderNotifications les transforme en notifications visuelles/sonores.
  const addOrder = (order: Order) => {
    setOrders(prev => [...prev, order]);
    try {
      const patient = patients.find(p => p.id === order.patientId)?.name;
      const channel = new BroadcastChannel(TENANT_SLUG ? `hospi_events_${TENANT_SLUG}` : 'hospi_events');
      channel.postMessage({
        kind: 'new-order',
        orderType: order.type,
        patientName: patient,
        orderId: order.id,
        at: order.date,
      });
      channel.close();
    } catch {
      // BroadcastChannel indisponible (contexte ancien navigateur) : silencieux.
    }
  };
  const updateOrder = (id: string, updates: Partial<Order>) => setOrders(prev => prev.map(o => o.id === id ? { ...o, ...updates } : o));
  // Fix B3 : la logique de clôture lit l'état via les updates fonctionnels —
  // deux complétions d'ordres dans le même tick ne s'écrasent plus mutuellement.
  const completeOrder = (id: string) => {
    setOrders(prev => {
      const order = prev.find(o => o.id === id);
      if (!order) return prev;
      const next = prev.map(o => o.id === id ? { ...o, status: 'completed' as Order['status'] } : o);
      // Accès direct : clôture du dossier quand TOUS les examens du patient sont exécutés
      const patient = patients.find(p => p.id === order.patientId);
      if (patient?.admissionType === 'exam_direct') {
        // Audit HIS : seuls les ordres vivants (pending/paid) bloquent la clôture —
        // un ordre annulé ne doit pas figer le patient en attente pour toujours.
        const remaining = next.some(o => o.patientId === patient.id && ['pending', 'paid'].includes(o.status));
        if (!remaining) {
          // Planifié hors de l'update orders : on note la clôture à traiter juste après
          window.setTimeout(() => updatePatient(patient.id, { status: 'treated' }), 0);
        }
      }
      return next;
    });
  };
  // Fix #6 : marque le patient en cours de consultation (statut 'consultation')
  const startConsultation = (patientId: string) => {
    // Fix #6 : marque le patient « en consultation » par ce médecin — sans jamais
    // écraser un statut plus avancé (hospitalisé, traité, exam direct…).
    const p = patients.find(x => x.id === patientId);
    if (!p || p.status !== 'waiting_consultation') return;
    updatePatient(patientId, { status: 'consultation', assignedDoctorId: currentUser?.id });
  };
  // Fix #19 : changement de mot de passe par l'utilisateur connecté
  const changePassword = (userId: string, oldPwd: string, newPwd: string): boolean => {
    // Validation hors updater (une erreur jetée dans setUsers surviendrait pendant
    // la phase d'update React) ; retourne false si l'ancien mot de passe est faux.
    if (newPwd.length < 4) return false;
    const target = users.find(u => u.id === userId);
    if (!target || target.passwordHash !== hashPassword(oldPwd)) return false;
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, passwordHash: hashPassword(newPwd) } : u));
    return true;
  };
  const addPurchaseOrder = (po: PurchaseOrder) => setPurchaseOrders(prev => [...prev, po]);
  const updatePurchaseOrder = (id: string, updates: Partial<PurchaseOrder>) => {
    setPurchaseOrders(prev => prev.map(po => po.id === id ? { ...po, ...updates } : po));
    // Comptabilité générale : approbation d'un PO = DÉPENSE 'achat' au grand livre
    if (updates.status === 'approved') {
      const po = purchaseOrders.find(x => x.id === id);
      if (po) addLedgerEntry({ category: 'achat', source: po.service === 'pharmacie' ? 'pharmacie' : po.service === 'laboratoire' ? 'laboratoire' : 'imagerie', label: `Achat approuvé ${po.id} — ${po.items.slice(0, 40)}`, amount: po.amount, ref: po.id });
    }
  };
  const addMaintenanceQuote = (mq: MaintenanceQuote) => setMaintenanceQuotes(prev => [...prev, mq]);
  const updateMaintenanceQuote = (id: string, updates: Partial<MaintenanceQuote>) => {
    setMaintenanceQuotes(prev => prev.map(mq => mq.id === id ? { ...mq, ...updates } : mq));
    // Comptabilité générale : approbation d'un devis = DÉPENSE 'maintenance'
    if (updates.status === 'approved') {
      const mq = maintenanceQuotes.find(x => x.id === id);
      if (mq) addLedgerEntry({ category: 'maintenance', source: mq.service === 'laboratoire' ? 'laboratoire' : 'imagerie', label: `Maintenance approuvée ${mq.id} — ${mq.equipment.slice(0, 50)}`, amount: mq.amount, ref: mq.id });
    }
  };
  const addPayment = (payment: Payment) => {
    setPayments(prev => [...prev, payment]);
    pushAudit('paiement', `${payment.totalPaid.toLocaleString('fr-GN')} GNF — ${payment.items.length} item(s)${payment.insuranceProvider ? ' — ' + payment.insuranceProvider : ''}`);
    // Comptabilité générale : écriture de la RECETTE au grand livre
    addLedgerEntry({
      category: 'recette', source: 'caisse',
      label: `Encaissement ${payment.id} — ${payment.items.map(i => i.name).slice(0, 2).join(', ')}`,
      amount: payment.totalPaid, ref: payment.id,
    });
  };
  const updateStockItem = (id: string, updates: Partial<StockItem>) =>
    setPharmacyStock(prev => prev.map(it => it.id === id ? { ...it, ...updates } : it));
  const resetAllData = () => {
    // Multi-établissements : réinitialise UNIQUEMENT les données de
    // l'établissement courant (l'entrée du registre global est conservée).
    if (TENANT_SLUG) {
      const prefix = TENANT_PREFIX;
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(prefix)) toRemove.push(k);
      }
      toRemove.forEach(k => window.localStorage.removeItem(k));
    } else {
      const keysToRemove = [
        SCHEMA_VERSION_KEY,
        'hospi_isSetup', 'hospi_architectureMode', 'hospi_activeModules', 'hospi_currentUser', 'hospi_users',
        'hospi_patients', 'hospi_consultations', 'hospi_orders', 'hospi_purchaseOrders',
        'hospi_appointments', 'hospi_beds', 'hospi_audit', 'hospi_labors', 'hospi_protocols', 'hospi_pregnancies', 'hospi_pfEpisodes', 'hospi_episodes',
        'hospi_maintenanceQuotes', 'hospi_payments', 'hospi_serviceBudgets', 'hospi_pharmacyStock', 'hospi_hospitalProfile',
      ];
      keysToRemove.forEach(k => window.localStorage.removeItem(k));
    }
    window.location.reload();
  };

  // Fix 3.1 (audit) : valeur mémoïsée — recréée uniquement quand un état change,
  // les actions stables sont hors de la chaîne de dépendances (closure courante OK).
  const value = useMemo(() => ({
    isSetup, setSetup, architectureMode, setArchitectureMode, activeModules, toggleModule, setActiveModules,
    currentUser, users, login, logout, registerUser, findUserByName, getUserById,
    deleteAccount, exportBackup, importBackup,
    dischargePatient, declareDeath, cancelOrder, renewOrder, mergePatients, refundPayment,
    hospitalizePatient, pushPatientRecord, openCareEpisode, closeCareEpisode, attachConsultationToEpisode, episodes,
    tenants, tenant, tenantSlug: TENANT_SLUG, createTenant, storePatientPdf,
    pricing, getPricing, setPricing, suppliers, addSupplier, removeSupplier,
    stockMovements, recordStockMovement, ledger, addLedgerEntry,
    labStock, setLabStock, labKits, saveLabKit, removeLabKit, consumeLabKit, labInventory, addLabInventory, declareLabLoss,
    employees, setEmployees, gardes, addGarde, updateGarde, removeGarde,
    careObjectives, addCareObjectives, completeCareObjective,
    addAppointment, updateAppointment,
    patients, addPatient, updatePatient,
    consultations, addConsultation,
    orders, addOrder, updateOrder, completeOrder,
    purchaseOrders, addPurchaseOrder, updatePurchaseOrder,
    maintenanceQuotes, addMaintenanceQuote, updateMaintenanceQuote,
    payments, addPayment,
    appointments,
    beds, assignBed, releaseBed, addBed, removeBed, archiveOldData,
    auditLog,
    labors, emergencyProtocols,
    pregnancies,
    openLabor, addLaborMeasurement, closeLabor,
    startEmergencyProtocol, toggleProtocolStep, closeEmergencyProtocol,
    openPregnancyEpisode, updateBirthPlan, closePregnancyEpisode,
    linkBabyToPregnancy,
    pfEpisodes, startPfEpisode, discontinuePf,
    serviceBudgets, setServiceBudgets,
    pharmacyStock, updateStockItem, setPharmacyStock,
    hospitalProfile, setHospitalProfile,
    startConsultation, changePassword, clearStaffServices,
    resetAllData
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [
    isSetup, architectureMode, activeModules,
    currentUser, users,
    patients, consultations, orders,
    purchaseOrders, maintenanceQuotes, payments,
    appointments,
    beds, addBed, removeBed,
    auditLog,
    labors, emergencyProtocols, pregnancies, pfEpisodes, episodes,
    tenants, pricing,
    suppliers, stockMovements, ledger, labStock, labKits, labInventory, employees, careObjectives,
    serviceBudgets, pharmacyStock, hospitalProfile,
  ]);

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
