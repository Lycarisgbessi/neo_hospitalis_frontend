import React, { useState } from 'react';
import { Input } from './ui/Input';
import { useToast } from './Toast';
import { pepWindowHours, SGBV_STEPS, infertilityFactor } from '../lib/programmes';
import { Lock } from 'lucide-react';

/**
 * P2 (G2-241→250) : SGBV — protocole de prise en charge des violences sexuelles.
 * Panneau confidentiel avec checklist 7 étapes + timer PEP 72 h.
 */
export function SgbvPanel({ patientName, patientId, onClose }: {
  patientName: string;
  patientId: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const [dateViol, setDateViol] = useState('');
  const [steps, setSteps] = useState<Record<string, boolean>>({});

  const hours = dateViol ? pepWindowHours(dateViol) : null;

  return (
    <div className="px-6 py-4 bg-violet-50 border-b-2 border-violet-300 space-y-3">
      <p className="text-sm font-bold text-violet-900 flex items-center justify-between">
        <span className="flex items-center gap-1.5"><Lock className="w-4 h-4" /> SGBV — Prise en charge des violences sexuelles</span>
        <button type="button" className="text-xs text-slate-400 underline" onClick={onClose}>Fermer</button>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="sgbv-date" className="text-xs font-semibold text-violet-600 block mb-1">Date des faits</label>
          <Input id="sgbv-date" type="date" value={dateViol} onChange={e => setDateViol(e.target.value)} className="bg-white" />
        </div>
        <div>
          <label className="text-xs font-semibold text-violet-600 block mb-1">Fenêtre PEP</label>
          {hours === null
            ? <p className="text-xs text-slate-400">Saisir la date des faits</p>
            : hours > 0
              ? <p className="text-xs font-bold text-emerald-700">⏱️ PEP possible — {hours} h restantes</p>
              : <p className="text-xs font-bold text-red-700">⚠️ Fenêtre 72 h dépassée</p>}
        </div>
      </div>
      <div className="space-y-1">
        <p className="text-xs font-semibold text-violet-800">Checklist de prise en charge :</p>
        {SGBV_STEPS.map(st => {
          const done = steps[st.key as string];
          return (
            <button key={st.key as string} type="button"
              onClick={() => setSteps(prev => ({ ...prev, [st.key as string]: !prev[st.key as string] }))}
              className={`w-full text-left text-xs px-3 py-1.5 rounded-lg border transition-colors ${done ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-white border-violet-200 text-slate-700 hover:bg-violet-50'}`}>
              {done ? '✅' : '⬜'} {st.label}
            </button>
          );
        })}
      </div>
      <p className="text-[10px] text-violet-500">🔒 Dossier {patientName} ({patientId}) à marquer CONFIDENTIEL — accès restreint.</p>
    </div>
  );
}

/**
 * P2 (G2-263→275) : Infertilité — bilan de couple avec identification du facteur.
 */
export function InfertilityPanel() {
  const [type, setType] = useState<'primaire' | 'secondaire'>('primaire');
  const [duree, setDuree] = useState('');
  const [hsg, setHsg] = useState('');
  const [sperm1, setSperm1] = useState('');

  const factor = hsg && sperm1
    ? infertilityFactor({ dureeMois: parseInt(duree) || 0, type, hsg, spermogramme1: sperm1 })
    : null;

  return (
    <div className="mt-3 p-3 bg-white rounded-lg border border-violet-200 space-y-2">
      <h4 className="text-xs font-bold text-violet-900">Bilan d'infertilité</h4>
      <div className="grid grid-cols-2 gap-2">
        <select value={type} onChange={e => setType(e.target.value as 'primaire' | 'secondaire')} className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-sm">
          <option value="primaire">Primaire</option><option value="secondaire">Secondaire</option>
        </select>
        <Input type="number" value={duree} onChange={e => setDuree(e.target.value)} placeholder="Durée (mois)" className="bg-white text-sm" />
      </div>
      <Input value={hsg} onChange={e => setHsg(e.target.value)} placeholder="HSG : perméabilité tubaire" className="bg-white text-sm" />
      <Input value={sperm1} onChange={e => setSperm1(e.target.value)} placeholder="Spermogramme" className="bg-white text-sm" />
      {factor && (
        <p className="text-xs font-semibold px-2 py-1.5 rounded bg-violet-50 text-violet-700">
          🔍 Facteur identifié : {factor}
        </p>
      )}
    </div>
  );
}

// Réimport pour le composant
