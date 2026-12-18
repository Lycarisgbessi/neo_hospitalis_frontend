import React from 'react';
import { FileDown, FileText, Loader2 } from 'lucide-react';
import { useApp, Patient } from '../context/AppContext';
import {
  buildDossierPdf, buildOrdonnancePdf, buildBonExamenPdf, buildResultatPdf, buildCarnetCpnPdf,
} from '../lib/documents';
import { buildContactSchedule, buildPostnatalSchedule } from '../lib/pregnancy';

/**
 * Documentation officielle : section « Documents PDF » du dossier patient —
 * liste des documents générés (téléchargeables) + génération à la demande :
 * dossier médical complet, dernière ordonnance, dernier bon d'examen,
 * dernier résultat, carnet de suivi de grossesse. Chaque PDF est STOCKÉ au
 * dossier avec traçabilité.
 */
export function PatientDocuments({ patient }: { patient: Patient }) {
  const { orders, consultations, storePatientPdf, hospitalProfile, currentUser, pregnancies, labors } = useApp();
  const [busy, setBusy] = React.useState<string | null>(null);

  const pdfs = (patient.medicalRecords || []).filter(r => r.type === 'pdf');
  const myOrders = orders.filter(o => o.patientId === patient.id);
  const lastRx = [...myOrders].reverse().find(o => o.type === 'pharmacy');
  const lastExam = [...myOrders].reverse().find(o => ['lab', 'imagerie', 'nursing'].includes(o.type));
  const lastResult = (patient.medicalRecords || []).find(r => r.type === 'lab_result' || r.type === 'imagerie_result');

  // Carnet CPN : épisode de grossesse de la patiente (actif OU clôturé avec accouchement)
  const episode = pregnancies.find(e => e.patientId === patient.id && (e.status === 'active' || e.issue === 'accouchement'));
  const cpnContacts = episode
    ? (patient.history || [])
        .map(id => consultations.find(c => c.id === id))
        .filter(c => c && (c.specialtyType === 'cpn' || c.specialtyType === 'suivi'))
        .sort((a, b) => new Date(a!.date).getTime() - new Date(b!.date).getTime())
    : [];
  const cpnSchedule = episode ? buildContactSchedule(episode.dpa || '', cpnContacts.map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }))) : [];
  const birthLabor = labors.find(l => l.patientId === patient.id && l.outcome === 'naissance' && l.status === 'closed');
  const birthInfo = episode && episode.status === 'closed' && episode.issue === 'accouchement'
    ? {
        date: episode.closedAt || birthLabor?.closedAt || new Date().toISOString(),
        outcome: 'Accouchement',
        babies: (birthLabor?.babies?.map(b => ({ sexe: b.sexe, poids: b.poids, apgar: `${b.apgar1}/${b.apgar5}`, nom: b.name }))
          ?? (birthLabor?.babyBorn ? [{ sexe: birthLabor.babyBorn.sexe, poids: birthLabor.babyBorn.poids, apgar: `${birthLabor.babyBorn.apgar1}/${birthLabor.babyBorn.apgar5}` }] : [])),
      }
    : undefined;

  const generate = (kind: string, fn: () => void) => {
    setBusy(kind);
    // Laisser le spinner s'afficher (la génération est rapide mais synchrone)
    window.setTimeout(() => {
      try {
        fn();
      } finally {
        setBusy(null);
      }
    }, 60);
  };

  const buttons: { key: string; label: string; disabled?: boolean; run: () => void }[] = [
    {
      key: 'dossier',
      label: 'Dossier médical complet',
      run: () => {
        const doc = buildDossierPdf({
          patient,
          profile: hospitalProfile,
          consultations: consultations.filter(c => patient.history.includes(c.id)),
          records: patient.medicalRecords || [],
          doctorName: currentUser?.name,
        });
        storePatientPdf(patient.id, { docType: 'dossier', ref: 'DOS', filename: doc.filename, dataUrl: doc.dataUrl, sizeBytes: doc.sizeBytes });
      },
    },
    {
      key: 'ordonnance',
      label: 'Ordonnance (dernière)',
      disabled: !lastRx,
      run: () => {
        if (!lastRx) return;
        const doc = buildOrdonnancePdf({ order: lastRx, patient, profile: hospitalProfile, prescriber: lastRx.prescribedBy });
        storePatientPdf(patient.id, { docType: 'ordonnance', ref: lastRx.id, filename: doc.filename, dataUrl: doc.dataUrl, sizeBytes: doc.sizeBytes });
      },
    },
    {
      key: 'bon',
      label: 'Bon d\'examen (dernier)',
      disabled: !lastExam,
      run: () => {
        if (!lastExam) return;
        const doc = buildBonExamenPdf({ order: lastExam, patient, profile: hospitalProfile, prescriber: lastExam.prescribedBy });
        storePatientPdf(patient.id, { docType: 'bon', ref: lastExam.id, filename: doc.filename, dataUrl: doc.dataUrl, sizeBytes: doc.sizeBytes });
      },
    },
    {
      key: 'resultat',
      label: 'Résultat (dernier)',
      disabled: !lastResult,
      run: () => {
        if (!lastResult) return;
        const doc = buildResultatPdf({ record: lastResult, patient, profile: hospitalProfile, realisePar: currentUser?.name });
        storePatientPdf(patient.id, { docType: 'resultat', ref: lastResult.id, filename: doc.filename, dataUrl: doc.dataUrl, sizeBytes: doc.sizeBytes });
      },
    },
    {
      key: 'carnet_cpn',
      label: '📔 Carnet CPN (grossesse)',
      disabled: !episode,
      run: () => {
        if (!episode) return;
        const postnatalConsults = (patient.history || [])
          .map(id => consultations.find(c => c.id === id))
          .filter(c => c && c.specialtyType === 'postpartum')
          .map(c => ({ date: c!.date, specialtyType: c!.specialtyType, specialtyData: c!.specialtyData }));
        const birth = birthInfo ?? (birthLabor && birthLabor.outcome === 'naissance' ? {
          date: birthLabor.closedAt || new Date().toISOString(),
          outcome: 'Accouchement — Voie Basse',
          babies: birthLabor.babies?.map(b => ({ sexe: b.sexe, poids: b.poids, apgar: `${b.apgar1}/${b.apgar5}`, nom: b.name }))
            ?? (birthLabor.babyBorn ? [{ sexe: birthLabor.babyBorn.sexe, poids: birthLabor.babyBorn.poids, apgar: `${birthLabor.babyBorn.apgar1}/${birthLabor.babyBorn.apgar5}` }] : []),
        } : undefined);
        const doc = buildCarnetCpnPdf({
          patient,
          profile: hospitalProfile,
          episode: { ddr: episode.ddr, dpa: episode.dpa, openedAt: episode.openedAt, status: episode.status, issue: episode.issue, closedAt: episode.closedAt },
          schedule: cpnSchedule.map(r => ({ contact: r.contact, sa: r.sa, plannedDate: r.plannedDate, doneAt: r.doneAt, status: r.status })),
          contacts: cpnContacts.map(c => ({ date: c!.date, specialtyData: c!.specialtyData })),
          gravida: patient.gynecoTriage?.grossessesAnterieures,
          para: patient.gynecoTriage?.parites,
          vatDoses: patient.vatDoses,
          birth,
          doctorName: currentUser?.name,
        });
        storePatientPdf(patient.id, { docType: 'carnet_cpn', ref: episode.id, filename: doc.filename, dataUrl: doc.dataUrl, sizeBytes: doc.sizeBytes });
      },
    },
  ];

  return (
    <div className="bg-white rounded-xl border-2 border-amber-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3 bg-amber-50/60 border-b border-amber-100 flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm font-bold text-amber-900 flex items-center gap-2">
          <FileText className="w-4 h-4" /> Documents PDF officiels — {hospitalProfile.name}
          {pdfs.length > 0 && <span className="text-[11px] font-bold bg-amber-600 text-white px-2 py-0.5 rounded-full">{pdfs.length}</span>}
        </p>
      </div>

      {/* Génération à la demande */}
      <div className="p-4 border-b border-slate-100 flex flex-wrap gap-2">
        {buttons.map(b => (
          <button
            key={b.key}
            type="button"
            disabled={Boolean(b.disabled) || busy !== null}
            onClick={() => generate(b.key, b.run)}
            className="text-xs font-bold px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            {busy === b.key ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileDown className="w-3.5 h-3.5" />}
            {b.label}
          </button>
        ))}
      </div>

      {/* Documents générés — téléchargeables */}
      {pdfs.length === 0 ? (
        <p className="text-xs text-slate-400 italic p-4">
          Aucun document généré pour l'instant — utilisez les boutons ci-dessus : chaque PDF est stocké au dossier et reste téléchargeable.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {[...pdfs].reverse().map(rec => {
            const data = String(rec.details?.data || '');
            return (
              <li key={rec.id} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 truncate">{rec.summary}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(rec.date).toLocaleString('fr-FR')} · {(Number(rec.details?.size || 0) / 1024).toFixed(0)} Ko
                    {rec.details?.docType ? ` · ${String(rec.details.docType)}` : ''}
                  </p>
                </div>
                <a
                  href={data}
                  download={rec.summary}
                  className="text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-700 shrink-0 flex items-center gap-1.5 no-underline"
                >
                  <FileDown className="w-3.5 h-3.5" /> Télécharger
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
