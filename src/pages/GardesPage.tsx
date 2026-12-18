import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { useToast } from '../components/Toast';
import { CalendarDays, AlertTriangle, Plus, CheckCircle2, XCircle, Trash2, Clock } from 'lucide-react';
import { hasShiftConflict, coverageForDate, monthSummary, weekDates, SHIFT_LABELS, isWeekend } from '../lib/planning';
import type { ShiftKind } from '../lib/planning';

/**
 * PLANNING DE GARDES 24/7 — maternité : grille hebdomadaire jour/nuit/24 h,
 * contrôle de conflit (une garde 24 h couvre jour+nuit), alarmes de couverture
 * (nuit sans sage-femme), résumé mensuel par staff (base des primes de garde).
 * Édition réservée au super_admin ; les autres rôles consultent et marquent.
 */
export default function GardesPage() {
  const { gardes, addGarde, updateGarde, removeGarde, users, employees, currentUser } = useApp();
  const toast = useToast();

  const [weekAnchor, setWeekAnchor] = useState(new Date().toISOString().slice(0, 10));
  const [staffId, setStaffId] = useState('');
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState('sage_femme');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState<ShiftKind>('nuit');
  const [note, setNote] = useState('');

  const canManage = currentUser?.role === 'super_admin';
  const days = weekDates(weekAnchor);
  const month = date.slice(0, 7);

  // Roster : comptes actifs (medecin/sage_femme/infirmier) ∪ employés RH de ces rôles — dédupliqués par nom
  const staffOptions = (() => {
    const seen = new Set<string>();
    const out: { id: string; name: string; role: string }[] = [];
    for (const u of users.filter(u => ['medecin', 'sage_femme', 'infirmier'].includes(u.role))) {
      if (seen.has(u.name.toLowerCase())) continue;
      seen.add(u.name.toLowerCase());
      out.push({ id: u.id, name: u.name, role: u.role });
    }
    for (const e of employees.filter(e => e.active && ['medecin', 'sage_femme', 'infirmier'].includes(e.role))) {
      if (seen.has(e.name.toLowerCase())) continue;
      seen.add(e.name.toLowerCase());
      out.push({ id: e.id, name: e.name, role: e.role });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  })();

  const handleAdd = () => {
    if (!staffId || !staffName) { toast.error('Sélectionnez un membre du personnel.'); return; }
    if (hasShiftConflict(gardes, { staffId, date, shift })) {
      toast.error('Conflit : ce membre a déjà une garde ce jour-là (une garde 24 h couvre jour et nuit).');
      return;
    }
    addGarde({ staffId, staffName, role: staffRole, date, shift, status: 'planifie', note: note.trim() || undefined });
    setNote('');
    toast.success(`Garde ${SHIFT_LABELS[shift]} enregistrée pour ${staffName}.`);
  };

  const summary = monthSummary(gardes, month);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center">
            <CalendarDays className="w-8 h-8 mr-3 text-indigo-600" /> Planning de Gardes 24/7
          </h1>
          <p className="text-slate-500 mt-1">Maternité — jour / nuit / garde 24 h · alarmes de couverture · résumé pour primes.</p>
        </div>
        {!canManage && <Badge variant="outline" className="text-xs">Consultation — édition réservée à l'administration</Badge>}
      </div>

      {/* Formulaire d'ajout (super_admin) */}
      {canManage && (
        <Card className="border-indigo-200 shadow-sm">
          <CardHeader className="bg-indigo-50/50 border-b border-indigo-100">
            <CardTitle className="text-lg flex items-center"><Plus className="w-5 h-5 text-indigo-600" /> Planifier une garde</CardTitle>
          </CardHeader>
          <CardContent className="p-4 flex flex-wrap gap-2 items-end">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Personnel</label>
              <select value={staffId} onChange={e => {
                setStaffId(e.target.value);
                const s = staffOptions.find(x => x.id === e.target.value);
                if (s) { setStaffName(s.name); setStaffRole(s.role); }
              }} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm min-w-[200px]">
                <option value="">Sélectionner…</option>
                {staffOptions.map(s => <option key={s.id} value={s.id}>{s.name} ({s.role.replace('_', ' ')})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Shift</label>
              <select value={shift} onChange={e => setShift(e.target.value as ShiftKind)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">
                {Object.entries(SHIFT_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Note (optionnel)</label>
              <input value={note} onChange={e => setNote(e.target.value)} placeholder="Ex : renfort post-natal…" className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
            </div>
            <Button onClick={handleAdd} className="bg-indigo-600 hover:bg-indigo-700 h-9">
              <Plus className="w-4 h-4 mr-1" /> Ajouter la garde
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Grille hebdomadaire */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="bg-slate-50/60 border-b border-slate-100">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-lg">Semaine du {days[0].split('-').reverse().slice(0, 2).join('/')}</CardTitle>
              <CardDescription>Couverture jour/nuit — alarmes selon la norme maternité (nuit avec sage-femme obligatoire)</CardDescription>
            </div>
            <div className="flex gap-1.5">
              <Button variant="outline" size="sm" onClick={() => { const d = new Date(weekAnchor); d.setDate(d.getDate() - 7); setWeekAnchor(d.toISOString().slice(0, 10)); }}>← Semaine précédente</Button>
              <Button variant="outline" size="sm" onClick={() => setWeekAnchor(new Date().toISOString().slice(0, 10))}>Aujourd'hui</Button>
              <Button variant="outline" size="sm" onClick={() => { const d = new Date(weekAnchor); d.setDate(d.getDate() + 7); setWeekAnchor(d.toISOString().slice(0, 10)); }}>Semaine suivante →</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4 grid grid-cols-1 md:grid-cols-7 gap-3">
          {days.map(day => {
            const cov = coverageForDate(gardes, day);
            const dayGardes = gardes.filter(g => g.date === day);
            const isToday = day === new Date().toISOString().slice(0, 10);
            return (
              <div key={day} className={`p-2.5 rounded-xl border min-h-[150px] ${isToday ? 'border-indigo-400 bg-indigo-50/40' : isWeekend(day) ? 'border-amber-200 bg-amber-50/30' : 'border-slate-200 bg-white'}`}>
                <p className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1">
                  {new Date(day + 'T00:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}
                  {isToday && <span className="text-[9px] bg-indigo-600 text-white px-1 rounded">AUJ.</span>}
                </p>
                {cov.alarmes.length > 0 && (
                  <div className="mb-1.5 space-y-0.5">
                    {cov.alarmes.map(a => (
                      <p key={a} className="text-[9px] font-bold text-red-700 bg-red-50 border border-red-200 rounded px-1 py-0.5 flex items-center gap-0.5">
                        <AlertTriangle className="w-2.5 h-2.5 shrink-0" /> {a}
                      </p>
                    ))}
                  </div>
                )}
                <div className="space-y-1">
                  {dayGardes.length === 0 && <p className="text-[10px] text-slate-400 italic">—</p>}
                  {dayGardes.map(g => (
                    <div key={g.id} className={`text-[10px] rounded-md px-1.5 py-1 border ${g.status === 'absent' ? 'bg-slate-100 border-slate-200 text-slate-400 line-through' : g.shift === 'nuit' ? 'bg-indigo-50 border-indigo-200 text-indigo-900' : g.shift === 'garde_24h' ? 'bg-purple-50 border-purple-200 text-purple-900' : 'bg-emerald-50 border-emerald-200 text-emerald-900'}`}>
                      <p className="font-bold truncate" title={g.staffName}>{g.staffName}</p>
                      <p className="flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" /> {g.shift === 'garde_24h' ? '24 h' : g.shift}
                        {g.status === 'effectue' && ' ✓'}
                        {g.status === 'absent' && ' (abs.)'}
                      </p>
                      {canManage && (
                        <div className="flex gap-0.5 mt-0.5">
                          {g.status === 'planifie' && (
                            <>
                              <button type="button" title="Marquer effectuée" onClick={() => updateGarde(g.id, { status: 'effectue' })} className="text-emerald-600 hover:text-emerald-800"><CheckCircle2 className="w-3 h-3" /></button>
                              <button type="button" title="Marquer absente" onClick={() => updateGarde(g.id, { status: 'absent' })} className="text-amber-600 hover:text-amber-800"><XCircle className="w-3 h-3" /></button>
                            </>
                          )}
                          <button type="button" title="Supprimer" onClick={() => removeGarde(g.id)} className="text-red-500 hover:text-red-700 ml-auto"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                {!canManage && dayGardes.some(g => g.status === 'planifie') && currentUser?.role !== 'directeur_financier' && (
                  <button type="button" onClick={() => dayGardes.filter(g => g.status === 'planifie' && g.staffId === currentUser?.id).forEach(g => updateGarde(g.id, { status: 'effectue' }))} className="text-[9px] text-indigo-600 hover:underline font-semibold mt-1">Marquer mes gardes effectuées</button>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Résumé mensuel */}
      <Card className="border-teal-200 shadow-sm">
        <CardHeader className="bg-teal-50/60 border-b border-teal-100">
          <CardTitle className="text-lg text-teal-800">Résumé mensuel — {month}</CardTitle>
          <CardDescription>Volume par staff (base des primes de garde : nuit / week-end / 24 h)</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {summary.length === 0 ? (
            <p className="p-6 text-center text-slate-500 italic">Aucune garde planifiée ce mois.</p>
          ) : (
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] text-slate-500 uppercase bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="px-3 py-2 font-semibold">Staff</th>
                  <th className="px-3 py-2 font-semibold">Rôle</th>
                  <th className="px-3 py-2 font-semibold text-center">Jour</th>
                  <th className="px-3 py-2 font-semibold text-center">Nuit</th>
                  <th className="px-3 py-2 font-semibold text-center">24 h</th>
                  <th className="px-3 py-2 font-semibold text-center">Week-end</th>
                  <th className="px-3 py-2 font-semibold text-center">Effectuées</th>
                  <th className="px-3 py-2 font-semibold text-center">Absences</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.map(s => (
                  <tr key={s.staffId} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold text-slate-800">{s.staffName}</td>
                    <td className="px-3 py-2 capitalize text-slate-500">{s.role.replace('_', ' ')}</td>
                    <td className="px-3 py-2 text-center font-bold">{s.jour}</td>
                    <td className="px-3 py-2 text-center font-bold text-indigo-700">{s.nuit}</td>
                    <td className="px-3 py-2 text-center font-bold text-purple-700">{s.garde24h}</td>
                    <td className="px-3 py-2 text-center font-bold text-amber-700">{s.weekend}</td>
                    <td className="px-3 py-2 text-center text-emerald-700 font-bold">{s.effectuees}</td>
                    <td className="px-3 py-2 text-center text-red-600 font-bold">{s.absences}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
