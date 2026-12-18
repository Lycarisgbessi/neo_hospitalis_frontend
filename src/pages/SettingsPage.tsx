import React, { useRef, useState } from 'react';
import { useApp, ModuleType, ServiceBudgets, HospitalProfile, UserRole, generateId, hashPassword, PRICING_CATALOG } from '../context/AppContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';
import { Settings, SwitchCamera, Activity, Power, Coins, Trash2, Building2, Users, UserPlus, ShieldCheck, Download, Upload, GitMerge, Archive, Link2, BedDouble, Plus } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/Dialog';
import { useToast } from '../components/Toast';

/** Rôles que le super_admin peut attribuer depuis Paramètres (jamais super_admin lui-même). */
const STAFF_ROLES: { id: UserRole; label: string }[] = [
  { id: 'medecin', label: 'Médecin' },
  { id: 'infirmier', label: 'Infirmier/ère' },
  { id: 'sage_femme', label: 'Sage-femme' },
  { id: 'pharmacien', label: 'Pharmacien' },
  { id: 'technicien_labo', label: 'Technicien Laboratoire' },
  { id: 'technicien_imagerie', label: 'Technicien Imagerie' },
  { id: 'receptionniste', label: 'Réceptionniste' },
  { id: 'caissier', label: 'Caissier' },
  { id: 'comptable', label: 'Comptable' },
  { id: 'directeur_financier', label: 'Directeur financier' },
];

export default function SettingsPage() {
  const { architectureMode, activeModules, clearStaffServices, setArchitectureMode, setActiveModules, serviceBudgets, setServiceBudgets, resetAllData, hospitalProfile, setHospitalProfile, users, currentUser, registerUser, deleteAccount, exportBackup, importBackup, patients, mergePatients, archiveOldData, changePassword, auditLog, tenants, tenant, tenantSlug , beds, addBed, removeBed, getPricing, setPricing } = useApp();
  const toast = useToast();
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState<ServiceBudgets>(serviceBudgets);
  const [linkCopied, setLinkCopied] = useState(false);
  const [newBedRoom, setNewBedRoom] = useState('');
  const [newBedType, setNewBedType] = useState<'lit_standard' | 'lit_gyneco' | 'lit_pediatrie' | 'lit_reanimation'>('lit_standard');
  const [profileDraft, setProfileDraft] = useState<HospitalProfile>(hospitalProfile);
  // Tarifs éditables : brouillon par clé (sinon valeur courante getPricing)
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({});
  const PRICE_LABELS: Record<string, string> = {
    general: 'Consultation — Médecine Générale',
    cardiologie: 'Consultation — Cardiologie',
    gynecologie: 'Consultation — Gynécologie',
    pediatrie: 'Consultation — Pédiatrie',
    chirurgie: 'Consultation — Chirurgie',
    pharmacy: 'Pharmacie (fonctionnement)',
    lab: 'Laboratoire (par examen)',
    imagerie: 'Imagerie (par acte)',
    nursing: 'Acte de soins infirmiers',
    hospitalisation: 'Hospitalisation (forfait admission)',
  };
  // Sécurité du compte : changement de mot de passe par l'utilisateur connecté
  const [pwdOld, setPwdOld] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [pwdError, setPwdError] = useState('');

  const handleChangePassword = () => {
    if (pwdNew.length < 4) { setPwdError('Le nouveau mot de passe doit faire au moins 4 caractères.'); return; }
    if (pwdNew !== pwdConfirm) { setPwdError('La confirmation ne correspond pas au nouveau mot de passe.'); return; }
    if (!currentUser) return;
    const ok = changePassword(currentUser.id, pwdOld, pwdNew);
    if (ok === false) {
      setPwdError('L\'ancien mot de passe est incorrect.');
      return;
    }
    setPwdOld(''); setPwdNew(''); setPwdConfirm(''); setPwdError('');
    toast.success('Mot de passe modifié avec succès.');
  };

  // ── Gestion des comptes (fix A1) ──
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole | ''>('');
  const [newService, setNewService] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [accountError, setAccountError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  // Fix #15 : fusion des dossiers patients en doublon
  const [mergeKeep, setMergeKeep] = useState('');
  const [mergeDup, setMergeDup] = useState('');
  const [showMergeConfirm, setShowMergeConfirm] = useState(false);
  // Fix #23 : archivage des dossiers clôturés
  const [archiveDays, setArchiveDays] = useState('90');
  const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Sauvegarde (fix B2) ──
  const handleExportBackup = () => {
    const json = exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hospitalis-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Sauvegarde téléchargée — conservez-la précieusement.');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        importBackup(reader.result as string);
        // importBackup recharge la page en cas de succès
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Fichier de sauvegarde invalide.');
      }
    };
    reader.readAsText(file);
  };

  const handleAddAccount = () => {
    setAccountError('');
    if (!newName.trim()) { setAccountError('Nom complet requis.'); return; }
    if (!newRole) { setAccountError('Choisissez un rôle.'); return; }
    if (newPwd.length < 4) { setAccountError('Mot de passe : 4 caractères minimum.'); return; }
    if (users.some(u => u.name.trim().toLowerCase() === newName.trim().toLowerCase())) {
      setAccountError('Un compte existe déjà à ce nom.');
      return;
    }
    registerUser({
      id: generateId('USR'),
      name: newName.trim(),
      volet: 'administration',
      role: newRole as UserRole,
      service: newService || undefined,
      passwordHash: hashPassword(newPwd),
      createdAt: new Date().toISOString(),
    });
    setShowAddAccount(false);
    setNewName(''); setNewRole(''); setNewService(''); setNewPwd('');
    toast.success(`Compte « ${newName.trim()} » créé.`);
  };

  const confirmDeleteAccount = () => {
    if (!deleteTarget) return;
    const target = users.find(u => u.id === deleteTarget);
    deleteAccount(deleteTarget);
    setDeleteTarget(null);
    toast.success(`Compte « ${target?.name ?? ''} » supprimé.`);
  };

  const toggleModule = (moduleKey: keyof typeof activeModules) => {
    setActiveModules({
      ...activeModules,
      [moduleKey]: !activeModules[moduleKey]
    });
  };

  const handleModeChange = () => {
    const next = architectureMode === 'clinic' ? 'polyclinic' : 'clinic';
    setArchitectureMode(next);
    // Logique polyclinique : en mode Clinique (parcours unifié), les affectations
    // de service des médecins sont effacées pour ne pas cloisonner les files.
    if (next === 'clinic') clearStaffServices();
  };

  const handleBudgetChange = (service: string, value: string) => {
    const parsed = Math.max(0, parseInt(value) || 0);
    setBudgetDraft(prev => ({ ...prev, [service]: parsed }));
  };

  const saveBudgets = () => {
    setServiceBudgets(budgetDraft);
  };

  const moduleLabels: Record<ModuleType, string> = {
    cardiologie: 'Cardiologie',
    gynecologie: 'Gynécologie',
    pediatrie: 'Pédiatrie',
    chirurgie: 'Chirurgie',
    pharmacie: 'Pharmacie Interne',
    laboratoire: 'Laboratoire',
    imagerie: 'Centre d\'Imagerie',
    bloc: 'Bloc Opératoire',
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('fr-GN', { style: 'currency', currency: 'GNF', maximumFractionDigits: 0 }).format(amount);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
           <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex items-center">
            <Settings className="w-8 h-8 mr-3 text-slate-700" />
            Paramètres du Système
          </h1>
          <p className="text-slate-500 mt-1">Configuration de l'architecture, des modules et des budgets.</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <Card className="border-0 shadow-sm ring-1 ring-slate-200">
           <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg flex items-center">
              <SwitchCamera className="w-5 h-5 mr-2 text-blue-600" />
              Architecture de l'Établissement
            </CardTitle>
            <CardDescription>Basculez entre le mode Clinique et Polyclinique.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
             <div className="flex items-center justify-between p-4 border border-slate-200 rounded-xl bg-white">
                <div>
                  <h3 className="font-bold text-slate-900">Mode {architectureMode === 'clinic' ? 'Clinique' : 'Polyclinique'}</h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-sm">
                    {architectureMode === 'clinic' 
                      ? 'Parcours unifié. Les patients ne sont pas fortement segmentés par service (parfait pour les petits cabinets).'
                      : 'Parcours segmenté. La réception doit choisir un service cible (Géné, Pédiatrie...) à chaque accueil.'}
                  </p>
                </div>
                <Button onClick={handleModeChange} variant="outline" className="shrink-0 bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100">
                   Changer de Mode
                </Button>
             </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm ring-1 ring-slate-200">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100">
            <CardTitle className="text-lg flex items-center">
              <Activity className="w-5 h-5 mr-2 text-green-600" />
              Activation des Modules
            </CardTitle>
            <CardDescription>Activez ou désactivez les services spécialisés.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-slate-100">
              {(Object.keys(activeModules) as ModuleType[]).map(key => (
                  <li key={key} className="flex items-center justify-between p-4 hover:bg-slate-50">
                  <div className="font-medium text-slate-800">
                      {moduleLabels[key]}
                  </div>
                  <Button 
                    onClick={() => toggleModule(key)}
                    variant={activeModules[key] ? 'default' : 'outline'}
                    className={activeModules[key] ? 'bg-green-600 hover:bg-green-700' : 'text-slate-500 hover:bg-slate-100'}
                    size="sm"
                  >
                    {activeModules[key] ? (
                      <><Power className="w-4 h-4 mr-2" /> Actif</>
                    ) : (
                       <><Power className="w-4 h-4 mr-2" /> Inactif</>
                    )}
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="border-blue-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-blue-900">
              <Link2 className="w-5 h-5" /> Lien dédié de l'établissement
            </CardTitle>
            <CardDescription>Communiquez ce lien à vos équipes : chaque acteur (médecin, infirmier, pharmacien, laborantin…) crée son compte depuis ce lien. Les comptes et les données appartiennent exclusivement à {hospitalProfile.name}.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-sm font-mono text-blue-900 truncate">
                {typeof window !== 'undefined' ? window.location.origin : ''}/c/{tenantSlug}
              </code>
              <Button
                onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/c/${tenantSlug}`).then(() => { setLinkCopied(true); window.setTimeout(() => setLinkCopied(false), 2000); }).catch(() => {}); }}
                className="bg-blue-600 hover:bg-blue-700 shrink-0"
              >
                {linkCopied ? '✓ Copié' : 'Copier le lien'}
              </Button>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              {tenants.length} établissement(s) enregistré(s) sur ce navigateur{tenant ? ` — vous gérez « ${tenant.name} »` : ''}.
            </p>
          </CardContent>
        </Card>

<Card className="border-amber-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-900">
              <Coins className="w-5 h-5" /> Tarifs de l&apos;établissement
            </CardTitle>
            <CardDescription>Prix appliqués à la caisse, aux ordonnances, bons d&apos;examen et actes de soins — modifiables à tout moment.</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-3">
            {Object.keys(PRICING_CATALOG).map(key => {
              const current = priceDraft[key] !== undefined ? priceDraft[key] : String(getPricing(key));
              const edited = priceDraft[key] !== undefined && parseInt(priceDraft[key], 10) !== getPricing(key);
              return (
                <div key={key} className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 bg-white">
                  <span className="text-sm font-medium text-slate-700">{PRICE_LABELS[key] || key} <span className="text-[10px] text-slate-400 font-mono">({key})</span></span>
                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      min={0}
                      value={current}
                      onChange={e => setPriceDraft(prev => ({ ...prev, [key]: e.target.value }))}
                      className="h-9 w-36 rounded-md border border-slate-300 bg-white px-3 text-sm text-right font-semibold"
                      aria-label={`Tarif ${key}`}
                    />
                    <span className="text-xs text-slate-400 font-bold">GNF</span>
                    <Button size="sm" disabled={!edited} onClick={() => {
                      setPricing(key, parseInt(priceDraft[key], 10) || 0);
                      setPriceDraft(prev => { const n = { ...prev }; delete n[key]; return n; });
                      toast.success(`Tarif « ${PRICE_LABELS[key] || key} » mis à jour.`);
                    }} className={edited ? 'bg-amber-600 hover:bg-amber-700' : ''}>
                      Enregistrer
                    </Button>
                  </div>
                </div>
              );
            })}
            <div className="pt-2 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => {
                for (const k of Object.keys(PRICING_CATALOG)) setPricing(k, PRICING_CATALOG[k]);
                setPriceDraft({});
                toast.success('Tarifs par défaut restaurés.');
              }}>Restaurer les tarifs par défaut</Button>
            </div>
          </CardContent>
        </Card>

<Card className="border-indigo-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-indigo-900">
              <BedDouble className="w-5 h-5" /> Salles & Lits d'hospitalisation
            </CardTitle>
            <CardDescription>Configurés ici — visibles dans « Salles d'Hospi » par le médecin et les infirmiers.</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-3">
            {(() => {
              const rooms: string[] = [];
              for (const b of beds) if (!rooms.includes(b.room)) rooms.push(b.room);
              return rooms.map(room => {
                const roomBeds = beds.filter(b => b.room === room);
                return (
                  <div key={room} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60">
                    <p className="text-sm font-bold text-slate-800 mb-2">{room} <span className="text-xs font-normal text-slate-400">({roomBeds.length} lit(s))</span></p>
                    <div className="flex flex-wrap gap-2">
                      {roomBeds.map(b => (
                        <span key={b.id} className="inline-flex items-center gap-2 text-xs bg-white border border-slate-200 rounded-full px-3 py-1">
                          {b.id} · {b.status === 'free' ? 'libre' : 'occupé'}
                          {b.status === 'free' && (
                            <button type="button" className="text-red-500 hover:text-red-700 font-bold"
                              onClick={() => removeBed(b.id)} aria-label={'Supprimer le lit ' + b.id}>×</button>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              });
            })()}
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[180px]">
                <label className="text-xs font-semibold text-slate-600 block mb-1">Salle (existante ou nouvelle)</label>
                <input
                  list="rooms-list"
                  value={newBedRoom}
                  onChange={e => setNewBedRoom(e.target.value)}
                  placeholder="Ex : Maternité M3"
                  className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
                />
                <datalist id="rooms-list">
                  {(() => { const rooms: string[] = []; for (const b of beds) if (!rooms.includes(b.room)) rooms.push(b.room); return rooms.map(r => <option key={r} value={r} />); })()}
                </datalist>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Type</label>
                <select value={newBedType} onChange={e => setNewBedType(e.target.value as typeof newBedType)} className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm">
                  <option value="lit_standard">Standard</option>
                  <option value="lit_gyneco">Maternité</option>
                  <option value="lit_pediatrie">Pédiatrie</option>
                  <option value="lit_reanimation">Réanimation</option>
                </select>
              </div>
              <Button
                disabled={!newBedRoom.trim()}
                onClick={() => {
                  const id = 'LIT-' + newBedRoom.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() + '-' + Math.random().toString(36).slice(2, 5).toUpperCase();
                  addBed({ id, room: newBedRoom.trim(), type: newBedType, status: 'free' });
                  setNewBedRoom('');
                }}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Ajouter le lit
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <Building2 className="w-5 h-5 mr-2 text-blue-600" />
            Identité de l'établissement
          </CardTitle>
          <CardDescription>Affichée sur la sidebar, les reçus de caisse et les ordonnances.</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="f-settingspage-215" className="text-micro block mb-1.5">Nom</label>
              <Input id="f-settingspage-215" value={profileDraft.name} onChange={e => setProfileDraft({ ...profileDraft, name: e.target.value })} className="h-10" />
            </div>
            <div>
              <label htmlFor="f-settingspage-219" className="text-micro block mb-1.5">Ville</label>
              <Input id="f-settingspage-219" value={profileDraft.city} onChange={e => setProfileDraft({ ...profileDraft, city: e.target.value })} className="h-10" />
            </div>
            <div>
              <label htmlFor="f-settingspage-223" className="text-micro block mb-1.5">Téléphone</label>
              <Input id="f-settingspage-223" value={profileDraft.phone} onChange={e => setProfileDraft({ ...profileDraft, phone: e.target.value })} className="h-10" />
            </div>
          </div>
          <div className="flex justify-end mt-4">
            <Button
              onClick={() => setHospitalProfile(profileDraft)}
              disabled={JSON.stringify(profileDraft) === JSON.stringify(hospitalProfile) || !profileDraft.name.trim()}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110"
            >
              Enregistrer l'identité
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <Coins className="w-5 h-5 mr-2 text-indigo-600" />
            Budgets Mensuels par Service (GNF)
          </CardTitle>
          <CardDescription>
            Enveloppe allouée à chaque service logistique, consommée par les bons de commande et devis validés en comptabilité.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(budgetDraft).map(([service, amount]) => (
              <div key={service} className="p-4 border border-slate-200 rounded-xl bg-white space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold capitalize text-slate-700">{service}</span>
                  <Badge variant="outline" className="text-[10px]">{formatCurrency(amount)}</Badge>
                </div>
                <Input
                  type="number"
                  min="0"
                  step="1000000"
                  value={amount}
                  onChange={e => handleBudgetChange(service, e.target.value)}
                  className="bg-white"
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end mt-4">
            <Button onClick={saveBudgets} disabled={JSON.stringify(budgetDraft) === JSON.stringify(serviceBudgets)} className="bg-indigo-600 hover:bg-indigo-700">
              Enregistrer les budgets
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <Users className="w-5 h-5 mr-2 text-indigo-600" />
            Gestion des Comptes ({users.length})
          </CardTitle>
          <CardDescription>
            Créez les comptes du personnel ici — l'inscription publique n'expose plus le rôle Super Administrateur (fix sécurité A1).
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 space-y-4">
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {users.map(u => (
              <li key={u.id} className="flex items-center justify-between p-3.5 hover:bg-slate-50">
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-9 h-9 rounded-full grid place-items-center font-bold shrink-0 ${u.role === 'super_admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-stone-100 text-stone-600'}`}>
                    {u.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900 text-sm truncate">{u.name}</p>
                    <p className="text-xs text-stone-500 capitalize">{u.role.replace('_', ' ')}{u.service ? ` · ${u.service}` : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {u.id === currentUser?.id && <Badge variant="info">Vous</Badge>}
                  {u.role === 'super_admin' && <Badge variant="purple">Admin</Badge>}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    disabled={u.id === currentUser?.id}
                    onClick={() => setDeleteTarget(u.id)}
                    title={u.id === currentUser?.id ? 'Impossible de supprimer votre propre compte' : 'Supprimer ce compte'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </li>
            ))}
            {users.length === 0 && <li className="p-4 text-sm text-stone-400 italic">Aucun compte enregistré.</li>}
          </ul>
          <Button onClick={() => setShowAddAccount(true)} className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:brightness-110">
            <UserPlus className="w-4 h-4 mr-2" /> Ajouter un compte
          </Button>
        </CardContent>
      </Card>

      {/* Sécurité du compte : changement de mot de passe par l'utilisateur connecté */}
      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <ShieldCheck className="w-5 h-5 mr-2 text-emerald-600" />
            Mon mot de passe
          </CardTitle>
          <CardDescription>
            Connecté en tant que <strong>{currentUser?.name}</strong> — modifiez votre mot de passe personnel.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label htmlFor="pwd-old" className="text-xs font-semibold text-slate-500 block mb-1">Mot de passe actuel *</label>
            <Input id="pwd-old" type="password" value={pwdOld} onChange={e => { setPwdOld(e.target.value); setPwdError(''); }} />
          </div>
          <div>
            <label htmlFor="pwd-new" className="text-xs font-semibold text-slate-500 block mb-1">Nouveau mot de passe *</label>
            <Input id="pwd-new" type="password" value={pwdNew} onChange={e => { setPwdNew(e.target.value); setPwdError(''); }} />
          </div>
          <div>
            <label htmlFor="pwd-confirm" className="text-xs font-semibold text-slate-500 block mb-1">Confirmation *</label>
            <Input id="pwd-confirm" type="password" value={pwdConfirm} onChange={e => { setPwdConfirm(e.target.value); setPwdError(''); }} />
          </div>
          <Button onClick={handleChangePassword} className="bg-emerald-600 hover:bg-emerald-700" disabled={!pwdOld || !pwdNew || !pwdConfirm}>
            <ShieldCheck className="w-4 h-4 mr-2" /> Modifier
          </Button>
          {pwdError && <p className="md:col-span-4 text-xs font-semibold text-red-600">{pwdError}</p>}
        </CardContent>
      </Card>

      {/* Fix #15 : fusion des dossiers patients en doublon */}
      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <GitMerge className="w-5 h-5 mr-2 text-orange-600" />
            Fusion de dossiers patients (doublons)
          </CardTitle>
          <CardDescription>
            Deux dossiers pour le même patient ? Rattachez consultations, ordres, paiements et contacts du doublon vers le dossier conservé — le doublon est supprimé et l'opération est tracée au dossier.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="merge-keep" className="text-xs font-semibold text-slate-500 block mb-1">Dossier conservé</label>
            <select id="merge-keep" value={mergeKeep} onChange={e => setMergeKeep(e.target.value)} className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm">
              <option value="">Sélectionner…</option>
              {patients.map(p => <option key={p.id} value={p.id}>{p.name} — {p.age} ans ({p.id})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="merge-dup" className="text-xs font-semibold text-slate-500 block mb-1">Doublon à fusionner (sera supprimé)</label>
            <select id="merge-dup" value={mergeDup} onChange={e => setMergeDup(e.target.value)} className="w-full h-9 rounded-md border border-slate-300 bg-white px-3 text-sm">
              <option value="">Sélectionner…</option>
              {patients.filter(p => p.id !== mergeKeep).map(p => <option key={p.id} value={p.id}>{p.name} — {p.age} ans ({p.id})</option>)}
            </select>
          </div>
          <Button
            disabled={!mergeKeep || !mergeDup || mergeKeep === mergeDup}
            onClick={() => setShowMergeConfirm(true)}
            className="rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-40"
          >
            <GitMerge className="w-4 h-4 mr-2" /> Fusionner
          </Button>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <Download className="w-5 h-5 mr-2 text-emerald-600" />
            Sauvegarde & Restauration
          </CardTitle>
          <CardDescription>
            Exportez toutes les données locales (patients, consultations, paiements, comptes) dans un fichier JSON — restaurez-les sur ce navigateur ou un autre.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 flex flex-col sm:flex-row gap-3">
          <Button variant="outline" onClick={handleExportBackup} className="rounded-xl">
            <Download className="w-4 h-4 mr-2" /> Exporter une sauvegarde
          </Button>
          <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="rounded-xl">
            <Upload className="w-4 h-4 mr-2" /> Restaurer depuis un fichier
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) handleImportBackup(file);
              e.target.value = '';
            }}
          />
        </CardContent>
      </Card>

      {/* Audit HIS : piste d'audit immuable (append-only) */}
      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <ShieldCheck className="w-5 h-5 mr-2 text-slate-600" />
            Piste d'audit ({auditLog.length})
          </CardTitle>
          <CardDescription>
            Journal immuable des actions sensibles : paiements, remboursements, décès, fusions, annulations. Chaque entrée est horodatée et signée de l'utilisateur — aucune modification ni suppression possible.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {auditLog.length === 0 ? (
            <p className="p-6 text-sm text-stone-400 italic">Aucune action sensible enregistrée pour l'instant.</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
              {[...auditLog].reverse().slice(0, 50).map(a => (
                <li key={a.id} className="px-6 py-3 text-sm flex items-center gap-3">
                  <Badge variant="outline" className="shrink-0 capitalize">{a.action}</Badge>
                  <span className="text-slate-700 flex-1 truncate">{a.detail}</span>
                  <span className="text-xs text-slate-400 shrink-0">{new Date(a.date).toLocaleString('fr-FR')}</span>
                  <span className="text-xs font-semibold text-slate-500 shrink-0">{a.user}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Fix #23 : archivage / rotation des dossiers clôturés */}
      <Card className="border-0 shadow-sm ring-1 ring-slate-200">
        <CardHeader className="bg-slate-50/50 border-b border-slate-100">
          <CardTitle className="text-lg flex items-center">
            <Archive className="w-5 h-5 mr-2 text-violet-600" />
            Archivage des dossiers clôturés
          </CardTitle>
          <CardDescription>
            Exporte un fichier JSON des dossiers traités/sortis antérieurs au seuil choisi (avec leurs consultations, ordres et paiements) puis les purge de l'application active — allège le stockage local et préserve les archives.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6 flex flex-col sm:flex-row gap-3 items-end">
          <div>
            <label htmlFor="archive-days" className="text-xs font-semibold text-slate-500 block mb-1">Archiver les dossiers clôturés de plus de…</label>
            <div className="flex items-center gap-2">
              <Input id="archive-days" type="number" min="1" value={archiveDays} onChange={e => setArchiveDays(e.target.value)} className="w-24" />
              <span className="text-sm text-slate-500">jours</span>
            </div>
          </div>
          <Button variant="outline" onClick={() => setShowArchiveConfirm(true)} className="rounded-xl">
            <Archive className="w-4 h-4 mr-2" /> Exporter & purger
          </Button>
        </CardContent>
      </Card>

      <Card className="border-red-200 shadow-sm ring-1 ring-red-100">
        <CardHeader className="bg-red-50/50 border-b border-red-100">
          <CardTitle className="text-lg flex items-center text-red-700">
            <Trash2 className="w-5 h-5 mr-2" />
            Zone Sensible — Réinitialisation
          </CardTitle>
          <CardDescription>Efface définitivement toutes les données locales (patients, consultations, paiements, comptes, configuration).</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <Button variant="destructive" onClick={() => setShowResetConfirm(true)}>
            <Trash2 className="w-4 h-4 mr-2" /> Réinitialiser toutes les données
          </Button>
        </CardContent>
      </Card>

      <Dialog open={showResetConfirm} onOpenChange={setShowResetConfirm}>
        <DialogHeader>
          <DialogTitle>Confirmer la réinitialisation complète ?</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-3">
          <p className="text-sm text-slate-600">
            Cette action va <strong>effacer toutes les données</strong> stockées dans ce navigateur :
            patients, consultations, ordonnances, paiements, comptes utilisateurs, modules et budgets.
            L'application redémarrera ensuite comme au premier jour (écran de configuration initiale).
          </p>
          <p className="text-sm font-medium text-red-700">Cette action est irréversible.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowResetConfirm(false)}>Annuler</Button>
          <Button variant="destructive" onClick={resetAllData}>
            Oui, tout effacer
          </Button>
        </DialogFooter>
      </Dialog>
      <Dialog open={showArchiveConfirm} onOpenChange={setShowArchiveConfirm}>
        <DialogHeader>
          <DialogTitle>Archiver les dossiers clôturés ?</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-3">
          <p className="text-sm text-slate-600">
            Les dossiers <strong>traités/sortis</strong> arrivés il y a plus de <strong>{archiveDays} jour(s)</strong> seront exportés dans un fichier JSON puis retirés de l'application active.
          </p>
          <p className="text-sm text-slate-600">Téléchargez et conservez précieusement le fichier d'archive — l'opération n'est pas réversible depuis l'interface.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowArchiveConfirm(false)}>Annuler</Button>
          <Button
            className="bg-violet-600 hover:bg-violet-700"
            onClick={() => {
              const result = archiveOldData(parseInt(archiveDays) || 90);
              setShowArchiveConfirm(false);
              if (!result) {
                toast.info('Aucun dossier clôturé antérieur au seuil — rien à archiver.');
                return;
              }
              const blob = new Blob([result.json], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `hospitalis-archive-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
              toast.success(`Archivé : ${result.patients} dossier(s), ${result.consultations} consultation(s), ${result.orders} ordre(s), ${result.payments} paiement(s).`);
            }}
          >
            <Archive className="w-4 h-4 mr-2" /> Exporter & purger
          </Button>
        </DialogFooter>
      </Dialog>
      <Dialog open={showMergeConfirm} onOpenChange={setShowMergeConfirm}>
        <DialogHeader>
          <DialogTitle>Confirmer la fusion des dossiers ?</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-3">
          <p className="text-sm text-slate-600">
            Le dossier de <strong>{patients.find(p => p.id === mergeDup)?.name}</strong> ({mergeDup}) sera fusionné
            dans <strong>{patients.find(p => p.id === mergeKeep)?.name}</strong> ({mergeKeep}) :
            consultations, ordres, paiements, historique et contacts seront rattachés au dossier conservé.
          </p>
          <p className="text-sm font-medium text-red-700">Le dossier doublon sera supprimé — action irréversible.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowMergeConfirm(false)}>Annuler</Button>
          <Button
            className="bg-orange-600 hover:bg-orange-700"
            onClick={() => {
              mergePatients(mergeKeep, mergeDup);
              setShowMergeConfirm(false);
              setMergeKeep('');
              setMergeDup('');
              toast.success('Dossiers fusionnés — le parcours complet est rattaché au dossier conservé.');
            }}
          >
            <GitMerge className="w-4 h-4 mr-2" /> Fusionner définitivement
          </Button>
        </DialogFooter>
      </Dialog>
      <Dialog open={showAddAccount} onOpenChange={setShowAddAccount}>
        <DialogHeader>
          <DialogTitle>Ajouter un compte du personnel</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-4">
          <div>
            <label htmlFor="f-settingspage-394" className="text-micro block mb-1.5">Nom complet *</label>
            <Input id="f-settingspage-394" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ex : Dr Fatoumata Barry" />
          </div>
          <div>
            <label htmlFor="f-settingspage-398" className="text-micro block mb-1.5">Rôle *</label>
            <select id="f-settingspage-398"
              className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm"
              value={newRole}
              onChange={e => setNewRole(e.target.value as UserRole | '')}
            >
              <option value="" disabled>Sélectionner…</option>
              {STAFF_ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
            </select>
          </div>
          {newRole === 'medecin' && architectureMode === 'polyclinic' && (
            <div>
              <label htmlFor="f-settingspage-410" className="text-micro block mb-1.5">Service d'affectation</label>
              <select id="f-settingspage-410"
                className="w-full h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm"
                value={newService}
                onChange={e => setNewService(e.target.value)}
              >
                <option value="">Médecine Générale</option>
                {activeModules.cardiologie && <option value="cardiologie">Cardiologie</option>}
                {activeModules.gynecologie && <option value="gynecologie">Gynécologie-Obstétrique</option>}
                {activeModules.pediatrie && <option value="pediatrie">Pédiatrie</option>}
                {activeModules.chirurgie && <option value="chirurgie">Chirurgie</option>}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="f-settingspage-425" className="text-micro block mb-1.5">Mot de passe *</label>
            <Input id="f-settingspage-425" type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="4 caractères minimum" />
          </div>
          {accountError && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{accountError}</p>
          )}
          <div className="flex items-start text-xs text-stone-500 bg-stone-50 rounded-lg p-3">
            <ShieldCheck className="w-4 h-4 mr-2 text-indigo-600 shrink-0 mt-0.5" />
            Communiquez le mot de passe directement au membre du personnel. Il apparaîtra sur l'écran de connexion avec son rôle.
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { setShowAddAccount(false); setAccountError(''); }}>Annuler</Button>
          <Button onClick={handleAddAccount} className="bg-gradient-to-r from-indigo-600 to-violet-600">
            <UserPlus className="w-4 h-4 mr-2" /> Créer le compte
          </Button>
        </DialogFooter>
      </Dialog>

      <Dialog open={deleteTarget !== null} onOpenChange={open => !open && setDeleteTarget(null)}>
        <DialogHeader>
          <DialogTitle>Supprimer ce compte ?</DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-3">
          <p className="text-sm text-stone-600">
            Le compte <strong>« {users.find(u => u.id === deleteTarget)?.name} »</strong> ne pourra plus se connecter.
            Les consultations déjà attribuées à son nom le restent (traçabilité médicale).
          </p>
          <p className="text-sm font-medium text-red-700">Cette action est irréversible.</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>Annuler</Button>
          <Button variant="destructive" onClick={confirmDeleteAccount}>Supprimer le compte</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
