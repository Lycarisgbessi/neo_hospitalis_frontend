import React from 'react';
import { Inbox, CheckCheck } from 'lucide-react';
import { Patient, useApp } from '../context/AppContext';
import { RecordsTimeline } from './RecordsTimeline';
import { Button } from './ui/Button';

/**
 * Refonte flux : boîte de réception des résultats du médecin — les entrées du
 * dossier (labo, imagerie, constantes infirmières, dispensations) postérieures
 * à la dernière vue du médecin, avec badge et accusé de lecture.
 * Traçabilité : tout ce que les intervenants exécutent arrive ici, formalisé.
 */
export function ResultsInboxCard({ patient }: { patient: Patient }) {
  const { updatePatient } = useApp();
  const seenAt = patient.resultsSeenAt ? new Date(patient.resultsSeenAt).getTime() : 0;
  const newRecords = (patient.medicalRecords || []).filter(r => new Date(r.date).getTime() > seenAt);
  const totalRecords = (patient.medicalRecords || []).length;

  const markSeen = () => {
    updatePatient(patient.id, { resultsSeenAt: new Date().toISOString() });
  };

  if (totalRecords === 0) return null;

  return (
    <div className="bg-white rounded-xl border-2 border-indigo-200 shadow-sm overflow-hidden">
      <div className="px-5 py-3 bg-indigo-50/60 border-b border-indigo-100 flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm font-bold text-indigo-900 flex items-center gap-2">
          <Inbox className="w-4 h-4" /> Résultats & Suivi — transmissions des intervenants
          {newRecords.length > 0 && (
            <span className="text-[11px] font-bold bg-indigo-600 text-white px-2 py-0.5 rounded-full">
              {newRecords.length} nouveau{newRecords.length > 1 ? 'x' : ''}
            </span>
          )}
        </p>
        {newRecords.length > 0 && (
          <Button size="sm" variant="outline" className="rounded-lg border-indigo-300 text-indigo-700 hover:bg-indigo-50" onClick={markSeen}>
            <CheckCheck className="w-4 h-4 mr-1.5" /> Marquer comme vu
          </Button>
        )}
      </div>
      <div className="p-4 max-h-[420px] overflow-y-auto">
        {newRecords.length === 0 ? (
          <p className="text-sm text-slate-500 italic">Aucun nouveau résultat — les {totalRecords} entrée(s) du dossier ont été consultée(s).</p>
        ) : (
          <RecordsTimeline records={newRecords} />
        )}
      </div>
    </div>
  );
}
