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

  const target = maternitePatients.find(p => p.id === targetId);
  const forfaitCesarienne = targetId ? orders.find(o => o.patientId === targetId && o.type === 'forfait') : null;

  const handleSave = () => {
    if (!target || !intervention.trim() || !operateur.trim()) {
      toast.info('Patiente, intervention et opérateur sont obligatoires.');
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
                      <Button size="sm" className="bg-cyan-600 hover:bg-cyan-700" onClick={() => { setTargetId(p.id); setOpen(true); }}>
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
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
          <Button className="bg-cyan-600 hover:bg-cyan-700" onClick={handleSave}>
            <Scissors className="w-4 h-4 mr-2" /> Archiver l'intervention
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
