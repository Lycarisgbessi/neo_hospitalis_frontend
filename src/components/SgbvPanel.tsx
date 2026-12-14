import React, { useState } from 'react';
import { Input } from './ui/Input';
import { pepWindowHours, SGBV_STEPS, infertilityFactor, detectOvulationShift } from '../lib/programmes';
import { Lock } from 'lucide-react';

export interface SgbvPersisted {
  dateViol: string;
  steps: Record<string, boolean>;
}

/**
 * P2 (G2-241→250) : SGBV — protocole de prise en charge des violences sexuelles.
 * Panneau confidentiel avec checklist 7 étapes + timer PEP 72 h.
 * P2-G : persistance sur le dossier de la patiente via onSave (chaque coche).
 */
export function SgbvPanel({ patientName, patientId, initial, onSave, onClose }: {
  patientName: string;
  patientId: string;
  initial?: SgbvPersisted;
  onSave?: (data: SgbvPersisted) => void;
  onClose: () => void;
}) {
  const [dateViol, setDateViol] = useState(initial?.dateViol || '');
  const [steps, setSteps] = useState<Record<string, boolean>>(initial?.steps || {});

  const hours = dateViol ? pepWindowHours(dateViol) : null;

  const persist = (nextDate: string, nextSteps: Record<string, boolean>) => {
    if (onSave) onSave({ dateViol: nextDate, steps: nextSteps });
  };

  return (
    <div className="px-6 py-4 bg-violet-50 border-b-2 border-violet-300 space-y-3">
      <p className="text-sm font-bold text-violet-900 flex items-center justify-between">
        <span className="flex items-center gap-1.5"><Lock className="w-4 h-4" /> SGBV — Prise en charge des violences sexuelles</span>
        <button type="button" className="text-xs text-slate-400 underline" onClick={onClose}>Fermer</button>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="sgbv-date" className="text-xs font-semibold text-violet-600 block mb-1">Date des faits</label>
          <Input id="sgbv-date" type="date" value={dateViol}
            onChange={e => { setDateViol(e.target.value); persist(e.target.value, steps); }}
            className="bg-white" />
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
              onClick={() => {
                const next = { ...steps, [st.key as string]: !steps[st.key as string] };
                setSteps(next);
                persist(dateViol, next);
              }}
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

export interface InfertilityPersisted {
  type: 'primaire' | 'secondaire';
  dureeMois: number;
  hsg: string;
  sperm1: string;
  factor: string;
  temps?: { date: string; value: number }[];
}

/**
 * P2 (G2-263→275) : Infertilité — bilan de couple avec identification du facteur
 * + P2-H courbe thermique (BBT) avec détection de l'ovulation (règle 0,3 °C / 3 j).
 * P2-H : persistance sur le dossier via onSave.
 */
export function InfertilityPanel({ initial, onSave }: {
  initial?: InfertilityPersisted;
  onSave?: (data: InfertilityPersisted) => void;
}) {
  const [type, setType] = useState<'primaire' | 'secondaire'>(initial?.type || 'primaire');
  const [duree, setDuree] = useState(initial?.dureeMois ? String(initial.dureeMois) : '');
  const [hsg, setHsg] = useState(initial?.hsg || '');
  const [sperm1, setSperm1] = useState(initial?.sperm1 || '');
  const [temps, setTemps] = useState<InfertilityPersisted['temps']>(initial?.temps || []);
  const [tempDate, setTempDate] = useState('');
  const [tempVal, setTempVal] = useState('');

  const factor = hsg && sperm1
    ? infertilityFactor({ dureeMois: parseInt(duree) || 0, type, hsg, spermogramme1: sperm1 })
    : initial?.factor || null;

  const save = (over?: Partial<InfertilityPersisted>) => {
    if (!onSave) return;
    const next: InfertilityPersisted = {
      type,
      dureeMois: parseInt(duree) || 0,
      hsg,
      sperm1,
      factor: factor || '',
      temps,
      ...over,
    };
    onSave(next);
  };

  const addTemp = () => {
    const v = parseFloat(tempVal);
    if (!tempDate || isNaN(v) || v < 34 || v > 42) return;
    const next = [...(temps || []), { date: tempDate, value: v }]
      .sort((a, b) => a.date.localeCompare(b.date));
    setTemps(next);
    setTempDate('');
    setTempVal('');
    save({ temps: next });
  };

  // Série thermique pour la détection (valeurs ordonnées par date)
  const series = (temps || []).map(t => t.value);
  const ovulationDay = detectOvulationShift(series);
  // Courbe SVG : X = index de mesure, Y = température 35,5–38 °C
  const W = 280, H = 90, pad = 4;
  const tMin = 35.5, tMax = 38;
  const pt = (i: number, v: number) => ({
    x: series.length > 1 ? pad + (i * (W - 2 * pad)) / (series.length - 1) : W / 2,
    y: H - pad - ((v - tMin) / (tMax - tMin)) * (H - 2 * pad),
  });
  const path = series.map((v, i) => { const p = pt(i, v); return `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(' ');

  return (
    <div className="mt-3 p-3 bg-white rounded-lg border border-violet-200 space-y-2">
      <h4 className="text-xs font-bold text-violet-900">Bilan d'infertilité</h4>
      <div className="grid grid-cols-2 gap-2">
        <select value={type} onChange={e => { setType(e.target.value as 'primaire' | 'secondaire'); save({ type: e.target.value as 'primaire' | 'secondaire' }); }} className="w-full h-8 rounded-md border border-slate-300 bg-white px-2 text-sm">
          <option value="primaire">Primaire</option><option value="secondaire">Secondaire</option>
        </select>
        <Input type="number" value={duree} onChange={e => setDuree(e.target.value)} onBlur={() => save()} placeholder="Durée (mois)" className="bg-white text-sm" />
      </div>
      <Input value={hsg} onChange={e => setHsg(e.target.value)} onBlur={() => save()} placeholder="HSG : perméabilité tubaire" className="bg-white text-sm" />
      <Input value={sperm1} onChange={e => setSperm1(e.target.value)} onBlur={() => save()} placeholder="Spermogramme" className="bg-white text-sm" />
      {factor && (
        <p className="text-xs font-semibold px-2 py-1.5 rounded bg-violet-50 text-violet-700">
          🔍 Facteur identifié : {factor}
        </p>
      )}

      {/* P2-H : courbe thermique — saisie + tracé */}
      <div className="pt-1 space-y-1.5">
        <p className="text-xs font-bold text-violet-800">🌡️ Courbe thermique (température matinale)</p>
        <div className="flex gap-1.5">
          <Input type="date" value={tempDate} onChange={e => setTempDate(e.target.value)} className="bg-white text-xs flex-1" aria-label="Date de la mesure" />
          <Input type="number" step="0.01" value={tempVal} onChange={e => setTempVal(e.target.value)} placeholder="°C" className="bg-white text-xs w-20" aria-label="Température" />
          <button type="button" onClick={addTemp}
            className="px-2.5 rounded-md bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 disabled:opacity-40"
            disabled={!tempDate || !tempVal}>
            +
          </button>
        </div>
        {(temps || []).length > 0 && (
          <div className="rounded-md border border-violet-100 bg-violet-50/50 p-2">
            <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Courbe thermique">
              <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="#cbd5e1" strokeWidth="1" />
              {series.map((v, i) => { const p = pt(i, v); return <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={ovulationDay !== null && i >= ovulationDay ? '#e11d48' : '#7c3aed'} />; })}
              <path d={path} fill="none" stroke="#7c3aed" strokeWidth="1.5" />
            </svg>
            <p className="text-[11px] font-semibold mt-1">
              {ovulationDay !== null
                ? <span className="text-rose-700">🔴 Ovulation probable — jour {ovulationDay + 1} (ascension thermique ≥ 0,3 °C soutenue 3 j)</span>
                : <span className="text-slate-500">Courbe monophasique ou série insuffisante — pas d'ovulation détectée ({series.length} mesures)</span>}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
