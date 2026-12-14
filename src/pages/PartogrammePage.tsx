import React, { useEffect, useMemo, useState } from 'react';
import { useApp, generateId, Labor, LaborMeasurementKind, LABOR_MEASUREMENT_LABELS, OBSTETRIC_PACKAGES } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/Dialog';
import { useToast } from '../components/Toast';
import {
  dilatationPoints, checkWhoLines, overdueMeasurements, phaseDurations,
  laborDurationMin, lastMeasurement, formatDuration, PROTOCOL_LABELS,
} from '../lib/partogramme';
import { Activity, HeartPulse, Clock, Baby, AlertTriangle, Thermometer, Waves, Droplets, Syringe, Timer, Users, Printer } from 'lucide-react';

/**
 * Audit GO — Salle de Naissance (NIV.2 S6, G2-126→160) :
 * partogramme temps réel complet. Vue multi-parturientes + saisie au chevet
 * < 5 s, graphique OMS avec lignes d'alerte/action, timers de surveillance,
 * clôture avec CR accouchement pré-rempli + bébé lié + forfait.
 */

/** Boutons de saisie au chevet (moins de 5 s par mesure). */
const QUICK_ENTRY: { kind: LaborMeasurementKind; numeric: boolean; placeholder: string }[] = [
  { kind: 'bcf', numeric: true, placeholder: 'ex: 140' },
  { kind: 'dilatation', numeric: true, placeholder: 'cm' },
  { kind: 'ta', numeric: false, placeholder: 'ex: 120/80' },
  { kind: 'pulse', numeric: true, placeholder: 'bpm' },
  { kind: 'temp', numeric: true, placeholder: '°C' },
  { kind: 'contractions', numeric: true, placeholder: '/10 min' },
  { kind: 'station', numeric: false, placeholder: 'ex: -2' },
  { kind: 'urine', numeric: true, placeholder: 'ml' },
  { kind: 'perteSang', numeric: true, placeholder: 'ml' },
  { kind: 'mec', numeric: false, placeholder: 'clair / méconial' },
  { kind: 'med', numeric: false, placeholder: 'ex: Ocytocine 5 UI' },
  { kind: 'iv', numeric: false, placeholder: 'ex: Ringer 500 ml' },
  { kind: 'pain', numeric: false, placeholder: 'ex: Spasmalgon' },
];

const WHO_ALERT_COLOR = '#fb7185';
const WHO_ACTION_COLOR = '#ef4444';
const DIL_COLOR = '#4f46e5';
const BCF_COLOR = '#0891b2';

export default function PartogrammePage() {
  const { labors, emergencyProtocols, patients, openLabor, addLaborMeasurement, closeLabor, startEmergencyProtocol, toggleProtocolStep, closeEmergencyProtocol, addConsultation, addOrder, addPatient, updatePatient, currentUser, hospitalProfile } = useApp();
  const toast = useToast();

  const [selectedLaborId, setSelectedLaborId] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [entryKind, setEntryKind] = useState<LaborMeasurementKind | null>(null);
  const [entryValue, setEntryValue] = useState('');
  const [showClose, setShowClose] = useState(false);
  const [closeOutcome, setCloseOutcome] = useState<'naissance' | 'cesarienne' | 'transfert'>('naissance');
  const [babySexe, setBabySexe] = useState<'M' | 'F'>('M');
  const [babyPoids, setBabyPoids] = useState('');
  const [babyApgar1, setBabyApgar1] = useState('');
  const [babyApgar5, setBabyApgar5] = useState('');
  const [babyName, setBabyName] = useState('');
  const [newbornOpenId, setNewbornOpenId] = useState<string | null>(null);
  const [emergencyType, setEmergencyType] = useState<'eclampsie' | 'hpp' | 'dystocie' | 'cordon' | 'sepsis' | null>(null);

  // Horloge de rafraîchissement des timers (30 s)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const activeLabors = labors.filter(l => l.status === 'active');
  const selectedLabor = labors.find(l => l.id === selectedLaborId) ?? null;
  const selectedPatient = selectedLabor ? patients.find(p => p.id === selectedLabor.patientId) : null;
  const candidatePatients = patients.filter(
    p => p.targetService === 'gynecologie' && !labors.some(l => l.patientId === p.id && l.status === 'active') && p.status !== 'deceased'
  );

  // ── Mesures dérivées ──
  const points = useMemo(() => (selectedLabor ? dilatationPoints(selectedLabor) : []), [selectedLabor]);
  const whoLines = useMemo(() => checkWhoLines(points), [points]);
  const overdue = useMemo(() => (selectedLabor ? overdueMeasurements(selectedLabor, now) : []), [selectedLabor, now]);
  const phases = useMemo(() => phaseDurations(points), [points]);
  const lastBcf = selectedLabor ? lastMeasurement(selectedLabor, 'bcf') : null;
  const lastDil = selectedLabor ? lastMeasurement(selectedLabor, 'dilatation') : null;

  // ── Graphique SVG OMS ──
  const chart = useMemo(() => {
    if (!selectedLabor) return null;
    const opened = new Date(selectedLabor.openedAt).getTime();
    const lastMin = Math.max(
      120,
      ...selectedLabor.measurements.map(m => Math.round((new Date(m.time).getTime() - opened) / 60_000))
    );
    const windowMin = Math.ceil(Math.max(lastMin, 60) / 60) * 60; // fenêtre arrondie à l'heure
    const x = (min: number) => 40 + (min / windowMin) * 300;
    const yDil = (d: number) => 130 - d * 12;
    const yBcf = (b: number) => 130 - ((b - 80) / 100) * 120;
    const minToTime = (min: number) => new Date(opened + min * 60_000).toISOString();
    // Lignes OMS : départ au premier point ≥ 4 cm, pente 1 cm/h ; action = +2 h
    const first4 = points.find(p => p.dilatation >= 4);
    const t4 = first4 ? Math.round((new Date(first4.time).getTime() - opened) / 60_000) : null;
    const alertLine = t4 !== null
      ? { x1: x(Math.max(t4, 0)), y1: yDil(4), x2: x(windowMin), y2: yDil(Math.min(10, 4 + (windowMin - Math.max(t4, 0)) / 60)) }
      : null;
    const actionLine = t4 !== null
      ? { x1: x(Math.max(t4, 0) + 120), y1: yDil(4), x2: x(windowMin), y2: yDil(Math.min(10, 4 + (windowMin - Math.max(t4, 0) - 120) / 60)) }
      : null;
    return {
      windowMin, x, yDil, yBcf, minToTime,
      dilPath: points.map((p, i) => {
        const min = Math.round((new Date(p.time).getTime() - opened) / 60_000);
        return `${i === 0 ? 'M' : 'L'}${x(min)},${yDil(p.dilatation)}`;
      }).join(' '),
      dilDots: points.map(p => ({ x: x(Math.round((new Date(p.time).getTime() - opened) / 60_000)), y: yDil(p.dilatation), t: p.time, v: p.dilatation })),
      bcfDots: selectedLabor.measurements.filter(m => m.kind === 'bcf').map(m => ({
        x: x(Math.round((new Date(m.time).getTime() - opened) / 60_000)),
        y: yBcf(parseFloat(m.value)),
        v: m.value,
      })).filter(d => !isNaN(d.y)),
      bcfPath: selectedLabor.measurements.filter(m => m.kind === 'bcf')
        .map(m => ({ min: Math.round((new Date(m.time).getTime() - opened) / 60_000), v: parseFloat(m.value) }))
        .filter(d => !isNaN(d.v))
        .sort((a, b2) => a.min - b2.min)
        .map((d, i) => `${i === 0 ? 'M' : 'L'}${x(d.min)},${yBcf(d.v)}`).join(' '),
      alertLine, actionLine,
      hourTicks: Array.from({ length: Math.floor(windowMin / 60) + 1 }, (_, i) => i * 60),
    };
  }, [selectedLabor, points]);

  // ── Actions ──
  const handleQuickEntry = (kind: LaborMeasurementKind) => {
    if (!selectedLaborId || !entryValue.trim()) return;
    addLaborMeasurement(selectedLaborId, kind, entryValue.trim());
    setEntryValue('');
    setEntryKind(null);
  };

  const handleOpenLabor = (patientId: string) => {
    const id = openLabor(patientId);
    if (id) {
      setSelectedLaborId(id);
      toast.success('Travail ouvert — partogramme démarré.');
    }
  };

  const handleCloseLabor = () => {
    if (!selectedLaborId || !selectedLabor) return;
    // 1. Consultation d'accouchement pré-remplie depuis le partogramme
    const babyBorn = closeOutcome === 'naissance'
      ? { sexe: babySexe, poids: babyPoids || 'non renseigné', apgar1: babyApgar1 || '—', apgar5: babyApgar5 || '—' }
      : undefined;
    const specialtyData = {
      dateAdmission: selectedLabor.openedAt,
      dilatation: lastDil?.value ?? '',
      mode: closeOutcome === 'cesarienne' ? 'Césarienne' : closeOutcome === 'naissance' ? 'Voie Basse' : 'Transfert',
      dateNaissance: babyBorn ? new Date().toISOString() : '',
      sexe: babyBorn?.sexe ?? '',
      poidsNouveauNe: babyBorn?.poids ?? '',
      apgar: babyBorn ? `${babyBorn.apgar1}/${babyBorn.apgar5}` : '',
      delivrance: closeOutcome === 'naissance' ? 'Délivrance dirigée (partogramme)' : '',
      soins: babyBorn ? 'Séchage, peau à peau, vitamine K' : '',
    };
    addConsultation({
      id: generateId('CONS-GYN'),
      patientId: selectedLabor.patientId,
      date: new Date().toISOString(),
      doctorId: currentUser?.id ?? '',
      vitals: { temperature: '', bloodPressure: '', heartRate: '', respiratoryRate: '', o2Saturation: '', weight: '', height: '', bmi: '' },
      chiefComplaint: 'Travail (partogramme)',
      historyCards: { medical: '', surgical: '', family: '', allergies: '', lifestyle: '' },
      generalSigns: '',
      functionalSigns: '',
      physicalExam: { inspection: '', palpation: '', percussion: '', auscultation: '' },
      anamnese: '',
      differentialDiagnosis: '',
      finalDiagnosis: `Accouchement — ${closeOutcome}`,
      status: 'completed',
      specialtyType: 'accouchement',
      specialtyData,
    });
    // 2. Forfait obstétrical
    const pkg = closeOutcome === 'cesarienne' ? OBSTETRIC_PACKAGES.cesarienne : closeOutcome === 'naissance' ? OBSTETRIC_PACKAGES.accouchementVb : null;
    if (pkg) {
      addOrder({
        id: generateId('ORD'),
        patientId: selectedLabor.patientId,
        type: 'forfait',
        details: pkg.label,
        fee: pkg.fee,
        status: 'pending',
        date: new Date().toISOString(),
        prescribedBy: currentUser?.name || 'Maternité',
      });
    }
    // 3. Bébé lié si naissance
    if (babyBorn && closeOutcome === 'naissance') {
      const baby = {
        id: generateId(`PAT-${new Date().getFullYear()}`),
        name: babyName.trim() || `Bébé de ${selectedPatient?.name}`,
        age: 0,
        gender: babySexe,
        arrivalTime: new Date().toISOString(),
        status: 'waiting_payment' as const,
        targetService: 'pediatrie',
        consultationFeePaid: false,
        admissionType: 'consultation' as const,
        linkedPatientId: selectedLabor.patientId,
        history: [],
      };
      addPatient(baby);
      updatePatient(selectedLabor.patientId, {
        childrenIds: [...(selectedPatient?.childrenIds || []), baby.id],
      });
    }
    // 4. Clôture du travail (archive le partogramme au dossier)
    closeLabor(selectedLaborId, closeOutcome, babyBorn);
    setShowClose(false);
    setSelectedLaborId(null);
    toast.success(`Travail clôturé — issue : ${closeOutcome}. Partogramme archivé au dossier.`);
  };

  // ── Certificat de naissance (fenêtre autonome) ──
  const printBirthCertificate = (labor: Labor) => {
    if (!hospitalProfile) return;
    const win = window.open('', '_blank', 'width=620,height=800');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Certificat de naissance</title>
    <style>
      body { font-family: Georgia, serif; padding: 40px; color: #1e293b; }
      .head { text-align: center; border-bottom: 3px double #1e293b; padding-bottom: 12px; margin-bottom: 28px; }
      .head h1 { margin: 4px 0; font-size: 22px; letter-spacing: 2px; text-transform: uppercase; }
      h2 { text-align: center; font-size: 18px; margin: 20px 0 26px; letter-spacing: 3px; text-transform: uppercase; }
      .field { display: flex; justify-content: space-between; border-bottom: 1px solid #cbd5e1; padding: 8px 2px; font-size: 15px; }
      .field b { font-weight: 700; }
      .foot { margin-top: 50px; display: flex; justify-content: space-between; font-size: 13px; }
      .sig { border-top: 1px solid #1e293b; width: 220px; text-align: center; padding-top: 4px; }
    </style></head><body>
    <div class="head"><h1>${hospitalProfile.name}</h1><div>${hospitalProfile.city} — République de Guinée</div></div>
    <h2>Certificat de Naissance</h2>
    <div class="field"><span>Mère</span><b>${labor.patientName}</b></div>
    <div class="field"><span>Dossier maternel</span><b>${labor.patientId}</b></div>
    <div class="field"><span>Date et heure de naissance</span><b>${labor.babyBorn ? new Date().toLocaleString('fr-FR') : new Date().toLocaleString('fr-FR')}</b></div>
    <div class="field"><span>Sexe de l'enfant</span><b>${labor.babyBorn?.sexe === 'M' ? 'Masculin' : 'Féminin'}</b></div>
    <div class="field"><span>Poids de naissance</span><b>${labor.babyBorn?.poids ?? '—'} g</b></div>
    <div class="field"><span>Score d'Apgar (1/5 min)</span><b>${labor.babyBorn?.apgar1 ?? '—'} / ${labor.babyBorn?.apgar5 ?? '—'}</b></div>
    <div class="field"><span>Lieu de naissance</span><b>${hospitalProfile.name}, ${hospitalProfile.city}</b></div>
    <div class="field"><span>Déclarant(e)</span><b>${currentUser?.name ?? ''}</b></div>
    <div class="foot">
      <div>Fait à ${hospitalProfile.city}, le ${new Date().toLocaleDateString('fr-FR')}</div>
      <div class="sig">Signature et cachet</div>
    </div>
    <script>window.onload = () => { window.print(); };</script>
    </body></html>`);
    win.document.close();
  };

  // ── Certificat de décès (fenêtre autonome) ──
  const printDeathCertificate = (name: string, patientId: string, type: string, note: string) => {
    const win = window.open('', '_blank', 'width=620,height=800');
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Certificat de décès</title>
    <style>
      body { font-family: Georgia, serif; padding: 40px; color: #1e293b; }
      .head { text-align: center; border-bottom: 3px double #1e293b; padding-bottom: 12px; margin-bottom: 28px; }
      .head h1 { margin: 4px 0; font-size: 22px; letter-spacing: 2px; text-transform: uppercase; }
      h2 { text-align: center; font-size: 18px; margin: 20px 0 26px; letter-spacing: 3px; text-transform: uppercase; }
      .field { display: flex; justify-content: space-between; border-bottom: 1px solid #cbd5e1; padding: 8px 2px; font-size: 15px; }
      .field b { font-weight: 700; }
      .foot { margin-top: 50px; display: flex; justify-content: space-between; font-size: 13px; }
      .sig { border-top: 1px solid #1e293b; width: 220px; text-align: center; padding-top: 4px; }
    </style></head><body>
    <div class="head"><h1>${hospitalProfile.name}</h1><div>${hospitalProfile.city} — République de Guinée</div></div>
    <h2>Certificat de Décès</h2>
    <div class="field"><span>Nom du/de la défunt(e)</span><b>${name}</b></div>
    <div class="field"><span>Dossier</span><b>${patientId}</b></div>
    <div class="field"><span>Type de décès</span><b>${type === 'maternel' ? 'Décès maternel' : type === 'mort-ne' ? 'Mort-né' : 'Autre'}</b></div>
    <div class="field"><span>Date et heure</span><b>${new Date().toLocaleString('fr-FR')}</b></div>
    <div class="field"><span>Cause / note</span><b>${note || '—'}</b></div>
    <div class="field"><span>Médecin déclarant</span><b>${currentUser?.name ?? ''}</b></div>
    <div class="foot">
      <div>Fait à ${hospitalProfile.city}, le ${new Date().toLocaleDateString('fr-FR')}</div>
      <div class="sig">Signature et cachet</div>
    </div>
    <script>window.onload = () => { window.print(); };</script>
    </body></html>`);
    win.document.close();
  };

  // ── Vue liste (salle de naissance) ──
  if (!selectedLaborId || !selectedLabor) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="bg-mesh-dark text-white p-8 rounded-3xl shadow-2xl relative overflow-hidden">
          <div className="relative z-10">
            <h1 className="text-3xl font-bold tracking-tight flex items-center"><Activity className="w-8 h-8 mr-3 text-rose-400" />Salle de Naissance</h1>
            <p className="text-indigo-200 mt-2 text-lg">Partogrammes temps réel — {activeLabors.length} travail(s) en cours.</p>
          </div>
        </div>

        <Card className="border-0 shadow-sm ring-1 ring-slate-200">
          <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-4">
            <CardTitle className="text-lg flex items-center"><Users className="w-5 h-5 mr-2 text-rose-600" />Travaux actifs</CardTitle>
            <CardDescription>Chaque session = un partogramme OMS complet (alerte/action, timers de surveillance).</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {activeLabors.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">Aucun travail en cours.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {activeLabors.map(l => {
                  const overdue = overdueMeasurements(l, now);
                  const dil = lastMeasurement(l, 'dilatation');
                  const bcf = lastMeasurement(l, 'bcf');
                  const activeProtos = emergencyProtocols.filter(p => p.patientId === l.patientId && !p.closedAt);
                  return (
                    <li key={l.id} className="p-4 hover:bg-slate-50 flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[180px]">
                        <p className="font-semibold text-slate-900">{l.patientName}</p>
                        <p className="text-xs text-slate-500">Travail : {formatDuration(laborDurationMin(l, now))} • Dilat. {dil?.value ?? '—'} cm • BCF {bcf?.value ?? '—'} bpm</p>
                      </div>
                      {activeProtos.length > 0 && (
                        <Badge variant="destructive">🚨 {activeProtos.map(p => PROTOCOL_LABELS[p.type]).join(', ')}</Badge>
                      )}
                      {overdue.length > 0 && (
                        <Badge variant="warning" className="animate-pulse">⏱️ {overdue[0].label} retard {formatDuration(overdue[0].overdueMin)}</Badge>
                      )}
                      <Button size="sm" className="bg-rose-600 hover:bg-rose-700" onClick={() => setSelectedLaborId(l.id)}>
                        Ouvrir le partogramme
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm ring-1 ring-slate-200">
          <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-4">
            <CardTitle className="text-lg flex items-center"><Baby className="w-5 h-5 mr-2 text-indigo-600" />Ouvrir un travail</CardTitle>
            <CardDescription>Patientes en maternité sans session de travail active.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {candidatePatients.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">Aucune patiente candidate.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {candidatePatients.slice(0, 12).map(p => (
                  <li key={p.id} className="p-4 hover:bg-slate-50 flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.age} ans • {p.gynecoTriage?.situationObstetricale ?? ''}</p>
                    </div>
                    <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={() => handleOpenLabor(p.id)}>
                      Ouvrir le travail
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  // ── Vue partogramme détaillée ──
  const activeProtocolsForPatient = emergencyProtocols.filter(p => p.patientId === selectedLabor.patientId && !p.closedAt);
  const chrono = [...selectedLabor.measurements].sort((a, b2) => b2.time.localeCompare(a.time));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* En-tête */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center">
            <HeartPulse className="w-6 h-6 mr-2 text-rose-600" />{selectedLabor.patientName}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Travail : {formatDuration(laborDurationMin(selectedLabor, now))} • {selectedPatient?.gynecoTriage?.situationObstetricale ?? ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { if (selectedLabor) { const w = window.open('', '_blank', 'width=800,height=900'); if (w) { w.document.write(`<h1>Partogramme — ${selectedLabor.patientName}</h1><pre>${JSON.stringify(selectedLabor.measurements, null, 2)}</pre>`); w.document.close(); } } }}>
            <Printer className="w-4 h-4 mr-1.5" /> Imprimer
          </Button>
          <Button variant="outline" onClick={() => setSelectedLaborId(null)}>← Salle</Button>
        </div>
      </div>

      {/* Protocoles actifs */}
      {activeProtocolsForPatient.length > 0 && (
        <div className="p-4 bg-red-50 border-2 border-red-400 rounded-xl space-y-2 animate-pulse">
          {activeProtocolsForPatient.map(p => (
            <div key={p.id}>
              <p className="font-bold text-red-800">🚨 PROTOCOLE ACTIF — {PROTOCOL_LABELS[p.type]} ({formatDuration(Math.round((now - new Date(p.startedAt).getTime()) / 60_000))})</p>
              <div className="space-y-1 mt-2">
                {p.steps.map(st => (
                  <button key={st.id} type="button"
                    onClick={() => toggleProtocolStep(p.id, st.id)}
                    className={`w-full text-left text-sm px-3 py-1.5 rounded-lg border transition-colors ${st.doneAt ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-red-200 text-slate-700 hover:bg-red-50'}`}>
                    {st.doneAt ? '✅' : '⬜'} {st.label} {st.doneAt && <span className="text-xs text-slate-400">({new Date(st.doneAt).toLocaleTimeString('fr-FR')})</span>}
                  </button>
                ))}
              </div>
              <Button size="sm" className="mt-2 bg-slate-700 hover:bg-slate-800" onClick={() => {
                const outcome = window.prompt('Résultat du protocole (ex : stabilisée, transférée, near-miss, décès) :', 'stabilisée');
                if (outcome) closeEmergencyProtocol(p.id, outcome);
              }}>Clôturer le protocole</Button>
            </div>
          ))}
        </div>
      )}

      {/* Démarrer un protocole */}
      {!emergencyType && (
        <div className="flex gap-2 flex-wrap">
          {(Object.keys(PROTOCOL_LABELS) as ('eclampsie' | 'hpp' | 'dystocie' | 'cordon' | 'sepsis')[]).map(t => (
            <Button key={t} type="button" variant="outline" size="sm" className="border-red-300 text-red-700 hover:bg-red-50"
              onClick={() => { setEmergencyType(t); startEmergencyProtocol(selectedLabor.patientId, t); setEmergencyType(null); }}>
              🚨 {PROTOCOL_LABELS[t]}
            </Button>
          ))}
        </div>
      )}

      {/* Timers de surveillance */}
      {overdue.length > 0 && (
        <div className="p-4 bg-red-50 border-2 border-red-300 rounded-xl space-y-1">
          <p className="font-bold text-red-800 text-sm flex items-center"><Timer className="w-4 h-4 mr-2" />Surveillance en retard</p>
          {overdue.map(o => (
            <p key={o.kind} className="text-sm font-semibold text-red-700">⏱️ {o.label} — retard de {formatDuration(o.overdueMin)}</p>
          ))}
        </div>
      )}

      {/* Lignes OMS */}
      {(whoLines.alert || whoLines.action) && (
        <div className="p-4 bg-amber-50 border-2 border-amber-300 rounded-xl space-y-1">
          {whoLines.alert && <p className="text-sm font-semibold text-amber-800">{whoLines.alert}</p>}
          {whoLines.action && <p className="text-sm font-bold text-red-700 animate-pulse">{whoLines.action}</p>}
        </div>
      )}

      {/* Saisie au chevet */}
      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-3">
          <CardTitle className="text-base flex items-center"><Activity className="w-4 h-4 mr-2 text-rose-600" />Saisie au chevet</CardTitle>
        </CardHeader>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {QUICK_ENTRY.map(q => (
              <button key={q.kind} type="button"
                onClick={() => { setEntryKind(entryKind === q.kind ? null : q.kind); setEntryValue(''); }}
                className={`px-3 py-2 rounded-xl border text-sm font-bold transition-colors ${entryKind === q.kind ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-slate-300 hover:bg-rose-50'}`}>
                {LABOR_MEASUREMENT_LABELS[q.kind].label}
              </button>
            ))}
          </div>
          {entryKind && (
            <div className="flex gap-2 animate-in fade-in duration-200">
              <Input value={entryValue} onChange={e => setEntryValue(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleQuickEntry(entryKind); }}
                placeholder={QUICK_ENTRY.find(q => q.kind === entryKind)?.placeholder ?? 'valeur'}
                className="max-w-xs text-lg font-bold" autoFocus />
              <Button className="bg-rose-600 hover:bg-rose-700" onClick={() => handleQuickEntry(entryKind)}>Enregistrer</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Graphique OMS */}
      {chart && (
        <Card className="border-0 shadow-sm ring-1 ring-slate-200">
          <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-3">
            <CardTitle className="text-base flex items-center"><Activity className="w-4 h-4 mr-2 text-indigo-600" />Partogramme OMS</CardTitle>
            <CardDescription>
              Durées — latente : {phases.latent !== null ? formatDuration(phases.latent) : '—'} • active : {phases.active !== null ? formatDuration(phases.active) : '—'} • fenêtre {chart.windowMin} min
            </CardDescription>
          </CardHeader>
          <CardContent className="p-4 overflow-x-auto">
            <svg viewBox="0 0 360 150" className="w-full min-w-[640px] h-56">
              {/* grille dilatation */}
              {[0, 2, 4, 6, 8, 10].map(d => (
                <g key={d}>
                  <line x1="40" y1={130 - d * 12} x2="340" y2={130 - d * 12} stroke="#e2e8f0" strokeWidth="1" />
                  <text x="26" y={133 - d * 12} fontSize="9" fill="#64748b">{d}</text>
                </g>
              ))}
              {/* ticks horaires */}
              {chart.hourTicks.map(h => (
                <text key={h} x={chart.x(h)} y="144" fontSize="8" fill="#94a3b8" textAnchor="middle">+{h / 60}h</text>
              ))}
              <text x="10" y="80" fontSize="9" fill="#475569" transform="rotate(-90 14 80)">Dilat. (cm)</text>
              {/* lignes OMS */}
              {chart.alertLine && <line {...chart.alertLine} stroke={WHO_ALERT_COLOR} strokeWidth="2" strokeDasharray="6 3" />}
              {chart.actionLine && <line {...chart.actionLine} stroke={WHO_ACTION_COLOR} strokeWidth="2.5" strokeDasharray="4 3" />}
              {/* courbe BCF */}
              {chart.bcfPath && <path d={chart.bcfPath} fill="none" stroke={BCF_COLOR} strokeWidth="1.5" opacity="0.7" />}
              {chart.bcfDots.map((d, i) => <circle key={`b${i}`} cx={d.x} cy={d.y} r="2.5" fill={BCF_COLOR} />)}
              {/* courbe dilatation */}
              {chart.dilPath && <path d={chart.dilPath} fill="none" stroke={DIL_COLOR} strokeWidth="3" />}
              {chart.dilDots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r="4" fill={DIL_COLOR} />)}
              {/* légende */}
              <g fontSize="9">
                <circle cx="250" cy="8" r="4" fill={DIL_COLOR} /><text x="258" y="11" fill="#334155">Dilatation</text>
                <circle cx="250" cy="22" r="4" fill={BCF_COLOR} /><text x="258" y="25" fill="#334155">BCF</text>
                <line x1="292" y1="8" x2="312" y2="8" stroke={WHO_ALERT_COLOR} strokeWidth="2" strokeDasharray="6 3" /><text x="315" y="11" fill="#334155">Alerte</text>
                <line x1="292" y1="22" x2="312" y2="22" stroke={WHO_ACTION_COLOR} strokeWidth="2.5" strokeDasharray="4 3" /><text x="315" y="25" fill="#334155">Action</text>
              </g>
            </svg>
          </CardContent>
        </Card>
      )}

      {/* Chronologie */}
      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-3">
          <CardTitle className="text-base flex items-center"><Clock className="w-4 h-4 mr-2 text-slate-500" />Chronologie des mesures ({chrono.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {chrono.length === 0 && <li className="p-4 text-sm text-slate-400 italic">Aucune mesure enregistrée.</li>}
            {chrono.map(m => (
              <li key={m.id} className="px-4 py-2 text-sm flex items-center gap-3">
                <span className="text-xs text-slate-400 font-mono">{new Date(m.time).toLocaleTimeString('fr-FR')}</span>
                <Badge variant="outline" className="shrink-0">{LABOR_MEASUREMENT_LABELS[m.kind].label}</Badge>
                <span className="font-semibold text-slate-800">{m.value} {LABOR_MEASUREMENT_LABELS[m.kind].unit}</span>
                {m.note && <span className="text-xs text-slate-400">{m.note}</span>}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Clôture */}
      <Card className="border-0 shadow-sm ring-1 ring-rose-200">
        <CardHeader className="bg-rose-50/60 border-b border-rose-100 pb-3">
          <CardTitle className="text-base flex items-center text-rose-800"><Waves className="w-4 h-4 mr-2" />Clôturer le travail</CardTitle>
        </CardHeader>
        <CardContent className="p-4 flex gap-2 flex-wrap">
          <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => { setCloseOutcome('naissance'); setNewbornOpenId(selectedLaborId); setShowClose(true); }}>
            <Baby className="w-4 h-4 mr-1.5" /> Naissance
          </Button>
          <Button variant="outline" onClick={() => { setCloseOutcome('cesarienne'); setShowClose(true); }}>Césarienne</Button>
          <Button variant="outline" onClick={() => { setCloseOutcome('transfert'); setShowClose(true); }}>Transfert</Button>
        </CardContent>
      </Card>

      {/* Dialog de clôture */}
      <Dialog open={showClose} onOpenChange={setShowClose}>
        <DialogHeader>
          <DialogTitle>Clôturer le travail — {selectedLabor.patientName}</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          {closeOutcome === 'naissance' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Sexe du bébé</label>
                  <select value={babySexe} onChange={e => setBabySexe(e.target.value as 'M' | 'F')} className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm">
                    <option value="M">Masculin</option><option value="F">Féminin</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Poids (g)</label>
                  <Input type="number" value={babyPoids} onChange={e => setBabyPoids(e.target.value)} />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Apgar 1 min</label>
                  <Input value={babyApgar1} onChange={e => setBabyApgar1(e.target.value)} placeholder="ex: 8" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Apgar 5 min</label>
                  <Input value={babyApgar5} onChange={e => setBabyApgar5(e.target.value)} placeholder="ex: 9" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Nom du bébé (dossier lié)</label>
                <Input value={babyName} onChange={e => setBabyName(e.target.value)} placeholder={`Bébé de ${selectedLabor.patientName}`} />
              </div>
              <p className="text-xs text-slate-500">À la clôture : consultation d'accouchement archivée, forfait facturé, bébé lié (linkedPatientId), partogramme archivé au dossier.</p>
            </>
          )}
          {closeOutcome === 'cesarienne' && <p className="text-sm text-slate-600">La césarienne se poursuit au Bloc Opératoire — forfait Césarienne facturé, partogramme archivé.</p>}
          {closeOutcome === 'transfert' && <p className="text-sm text-slate-600">Le travail est clôturé et le partogramme archivé — la patiente est transférée.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowClose(false)}>Retour</Button>
          <Button className="bg-rose-600 hover:bg-rose-700" onClick={handleCloseLabor}>Clôturer & archiver</Button>
        </DialogFooter>
      </Dialog>

      {/* Certificat de naissance (après naissance) */}
      {newbornOpenId === selectedLaborId && (
        <div className="fixed bottom-5 right-5 z-40">
          <Button className="bg-slate-900 hover:bg-slate-800 shadow-2xl" onClick={() => {
            const closed = labors.find(l => l.id === newbornOpenId);
            if (closed) printBirthCertificate(closed);
            setNewbornOpenId(null);
          }}>
            <Printer className="w-4 h-4 mr-1.5" /> Certificat de naissance
          </Button>
        </div>
      )}
    </div>
  );
}
