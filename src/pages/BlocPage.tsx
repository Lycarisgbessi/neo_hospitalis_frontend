import React, { useMemo, useState } from 'react';
import { useApp, generateId } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Textarea } from '../components/ui/Textarea';
import { Badge } from '../components/ui/Badge';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/Dialog';
import { useToast } from '../components/Toast';
import { Scissors, Activity, UserCog } from 'lucide-react';

/**
 * Audit GO : Bloc opératoire — traçabilité des interventions (césariennes…).
 * Liste les patientes hospitalisées en gynécologie + enregistrement opératoire
 * (opérateur, assistant, anesthésiste, intervention, compte-rendu) archivé au
 * dossier de type 'operation'.
 */
export default function BlocPage() {
  const { patients, updatePatient, currentUser, orders } = useApp();
  const toast = useToast();

  const maternitePatients = useMemo(
    () => patients.filter(p => p.status === 'hospitalized' && p.targetService === 'gynecologie'),
    [patients]
  );

  const [targetId, setTargetId] = useState('');
  const [intervention, setIntervention] = useState('');
  const [operateur, setOperateur] = useState(currentUser?.name ?? '');
  const [assistant, setAssistant] = useState('');
  const [anesthesiste, setAnesthesiste] = useState('');
  const [crOp, setCrOp] = useState('');
  const [open, setOpen] = useState(false);
  // Audit GO (G2-186→190) : checklist OMS de sécurité chirurgicale — 3 phases bloquantes
  const WHO_CHECKLIST: Record<string, string[]> = {
    signIn: [
      'Identité, site, intervention et consentement confirmés',
      'Site marqué ou non applicable',
      'Anesthésie sécurisée et machine vérifiée',
      'Perte de sang prévue > 500 ml ? Deux voies / plan',
      'Allergies connues ?',
      'Difficultés potentielles des voies aériennes / aspiration ?',
      "Risque d'induction difficile ? Jeûne confirmé ?",
    ],
    timeOut: [
      'Équipe introduite (nom + fonction)',
      'Patiente, intervention et site confirmés verbalement',
      'Antibiothérapie prophylactique administrée < 60 min',
      'Imagerie essentielle affichée ?',
      'Événements critiques anticipés (pertes, anesthésie…)',
    ],
    signOut: [
      'Compte compresses et aiguilles confirmé',
      'Spécimens étiquetés (lecture à voix haute)',
      "Problèmes d'équipement à signaler ?",
      'Points clés de la prise en charge post-op revus',
    ],
  };
  const [checklist, setChecklist] = useState<Record<string, boolean>>({});
  const [counts, setCounts] = useState({ initial: '', beforeClose: '' });
  const [blood, setBlood] = useState({ requested: '', reserved: '', received: '' });
  const [incisionTime, setIncisionTime] = useState('');

  const toggleCheck = (phase: string, i: number) => setChecklist(c => ({ ...c, [`${phase}-${i}`]: !c[`${phase}-${i}`] }));
  const phaseComplete = (phase: string) => (WHO_CHECKLIST as Record<string, string[]>)[phase].every((_, i) => checklist[`${phase}-${i}`]);
  const allPhasesComplete = ['signIn', 'timeOut', 'signOut'].every(ph => phaseComplete(ph));

  const target = maternitePatients.find(p => p.id === targetId);
  const forfaitCesarienne = targetId ? orders.find(o => o.patientId === targetId && o.type === 'forfait') : null;

  const handleSave = () => {
    if (!target || !intervention.trim() || !operateur.trim()) {
      toast.info('Patiente, intervention et opérateur sont obligatoires.');
      return;
    }
    // Audit GO (G2-189) : checklist OMS bloquante — les 3 phases obligatoires
    if (!allPhasesComplete) {
      toast.info('Checklist OMS incomplète — les 3 phases (Sign In, Time Out, Sign Out) doivent être validées.');
      return;
    }
    const record = {
      id: generateId('OP'),
      date: new Date().toISOString(),
      type: 'operation',
      summary: `${intervention} — opérateur : ${operateur}`,
      details: {
        intervention,
        operateur,
        assistant,
        anesthesiste,
        crOp,
        bloc: 'Bloc obstétrique',
        checklist: Object.fromEntries(Object.entries(WHO_CHECKLIST).map(([phase, items]) => [
          phase,
          items.map((label, i) => ({ label, doneAt: checklist[`${phase}-${i}`] ? new Date().toISOString() : undefined })),
        ])),
        counts,
        blood,
        incisionTime,
      },
    };
    updatePatient(target.id, { medicalRecords: [...(target.medicalRecords || []), record] });
    setOpen(false);
    setIntervention(''); setAssistant(''); setAnesthesiste(''); setCrOp('');
    toast.success('Intervention archivée au dossier de la patiente.');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-mesh-dark text-white p-8 rounded-3xl shadow-2xl relative overflow-hidden">
        <div className="relative z-10">
          <h1 className="text-3xl font-bold tracking-tight flex items-center"><Scissors className="w-8 h-8 mr-3 text-cyan-400" />Bloc Opératoire</h1>
          <p className="text-indigo-200 mt-2 text-lg">Traçabilité des interventions obstétricales — césariennes, laparotomies, ligations.</p>
        </div>
      </div>

      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/80 border-b border-slate-100 pb-4">
          <CardTitle className="text-lg flex items-center"><Activity className="w-5 h-5 mr-2 text-cyan-600" />Patientes hospitalisées (maternité)</CardTitle>
          <CardDescription>{maternitePatients.length} patiente(s) actuellement hospitalisée(s) en gynécologie-obstétrique.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {maternitePatients.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">Aucune patiente hospitalisée en maternité.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {maternitePatients.map(p => {
                const hasOp = (p.medicalRecords || []).some(r => r.type === 'operation');
                return (
                  <li key={p.id} className="p-4 hover:bg-slate-50 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-slate-900">{p.name} <span className="text-xs text-slate-400 font-mono ml-1">{p.id}</span></p>
                      <p className="text-xs text-slate-500">{p.age} ans • {p.bloodGroup ?? 'groupe ?'}{p.rhFactor ?? ''} • depuis {p.hospitalizedAt ? new Date(p.hospitalizedAt).toLocaleDateString('fr-FR') : '—'}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {hasOp && <Badge variant="success">Opérée</Badge>}
                      {forfaitCesarienne && <Badge variant="info">Forfait césarienne en attente</Badge>}
                      <Button size="sm" className="bg-cyan-600 hover:bg-cyan-700" onClick={() => { setTargetId(p.id); setOpen(true); setChecklist({}); setCounts({ initial: '', beforeClose: '' }); setBlood({ requested: '', reserved: '', received: '' }); setIncisionTime(''); }}>
                        <UserCog className="w-4 h-4 mr-1.5" /> Enregistrer une intervention
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader>
          <DialogTitle>Intervention au bloc — {target?.name}</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div>
            <label htmlFor="bloc-intervention" className="text-xs font-semibold text-slate-500 block mb-1">Intervention *</label>
            <Input id="bloc-intervention" value={intervention} onChange={e => setIntervention(e.target.value)} placeholder="Ex : Césarienne — présentation siège" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="bloc-operateur" className="text-xs font-semibold text-slate-500 block mb-1">Opérateur *</label>
              <Input id="bloc-operateur" value={operateur} onChange={e => setOperateur(e.target.value)} />
            </div>
            <div>
              <label htmlFor="bloc-assistant" className="text-xs font-semibold text-slate-500 block mb-1">Assistant</label>
              <Input id="bloc-assistant" value={assistant} onChange={e => setAssistant(e.target.value)} />
            </div>
            <div>
              <label htmlFor="bloc-anesth" className="text-xs font-semibold text-slate-500 block mb-1">Anesthésiste</label>
              <Input id="bloc-anesth" value={anesthesiste} onChange={e => setAnesthesiste(e.target.value)} placeholder="Ex : Dr Keïta (rachianesthésie)" />
            </div>
          </div>
          <div>
            <label htmlFor="bloc-cr" className="text-xs font-semibold text-slate-500 block mb-1">Compte-rendu opératoire</label>
            <Textarea id="bloc-cr" value={crOp} onChange={e => setCrOp(e.target.value)} placeholder="Technique, suites immédiates, pertes sanguines, comptes…" className="min-h-[100px]" />
          </div>
        </div>
        {/* Audit GO : checklist OMS de sécurité chirurgicale — 3 phases bloquantes */}
        <div className="px-6 pb-4 space-y-3 max-h-[40vh] overflow-y-auto">
          {(['signIn', 'timeOut', 'signOut'] as const).map(phase => {
            const titles = { signIn: '✅ Sign In — avant induction', timeOut: '⏱️ Time Out — avant incision', signOut: '🏁 Sign Out — avant sortie de salle' };
            const items = (WHO_CHECKLIST as Record<string, string[]>)[phase];
            const complete = phaseComplete(phase);
            return (
              <div key={phase} className={`p-3 rounded-xl border ${complete ? 'border-emerald-300 bg-emerald-50' : 'border-amber-300 bg-amber-50'}`}>
                <p className="text-sm font-bold flex items-center justify-between">
                  <span>{titles[phase]}</span>
                  {complete ? <Badge variant="success">Validée</Badge> : <Badge variant="warning">En cours</Badge>}
                </p>
                <div className="mt-2 space-y-1">
                  {items.map((label, i) => (
                    <label key={i} className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={!!checklist[`${phase}-${i}`]} onChange={() => toggleCheck(phase, i)} className="w-4 h-4 rounded text-cyan-600" />
                      <span className={checklist[`${phase}-${i}`] ? 'line-through text-slate-400' : ''}>{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="bloc-counts-i" className="text-xs font-semibold text-slate-500 block mb-1">Compte initial</label>
              <Input id="bloc-counts-i" value={counts.initial} onChange={e => setCounts({ ...counts, initial: e.target.value })} />
            </div>
            <div>
              <label htmlFor="bloc-counts-c" className="text-xs font-semibold text-slate-500 block mb-1">Compte avant fermeture</label>
              <Input id="bloc-counts-c" value={counts.beforeClose} onChange={e => setCounts({ ...counts, beforeClose: e.target.value })} />
            </div>
            <div>
              <label htmlFor="bloc-incision" className="text-xs font-semibold text-slate-500 block mb-1">Heure d'incision</label>
              <Input id="bloc-incision" type="time" value={incisionTime} onChange={e => setIncisionTime(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="bloc-blood-r" className="text-xs font-semibold text-slate-500 block mb-1">Sang demandé</label>
              <Input id="bloc-blood-r" type="number" min="0" value={blood.requested} onChange={e => setBlood({ ...blood, requested: e.target.value })} />
            </div>
            <div>
              <label htmlFor="bloc-blood-res" className="text-xs font-semibold text-slate-500 block mb-1">Réservé</label>
              <Input id="bloc-blood-res" type="number" min="0" value={blood.reserved} onChange={e => setBlood({ ...blood, reserved: e.target.value })} />
            </div>
            <div>
              <label htmlFor="bloc-blood-rec" className="text-xs font-semibold text-slate-500 block mb-1">Transfusé</label>
              <Input id="bloc-blood-rec" type="number" min="0" value={blood.received} onChange={e => setBlood({ ...blood, received: e.target.value })} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
          <Button className="bg-cyan-600 hover:bg-cyan-700" onClick={handleSave} disabled={!allPhasesComplete}>
            <Scissors className="w-4 h-4 mr-2" /> {allPhasesComplete ? 'Archiver' : 'Checklist incomplète'}
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
