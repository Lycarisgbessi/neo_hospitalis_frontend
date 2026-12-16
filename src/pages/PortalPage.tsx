import React from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useApp, Tenant } from '../context/AppContext';
import { Building2, MapPin, ArrowRight, Plus, ShieldPlus, Clock } from 'lucide-react';

/**
 * Multi-établissements : PORTAIL public — liste les établissements créés sur
 * ce navigateur. Chaque carte ouvre le lien dédié de l'établissement
 * (/c/<slug>) où ses comptes et ses données vivent isolés.
 */
export default function PortalPage() {
  const { tenants } = useApp();
  const navigate = useNavigate();

  // Aucun établissement enregistré → directement la création
  if (tenants.length === 0) {
    return <Navigate to="/setup" replace />;
  }

  const openTenant = (t: Tenant) => {
    // Rechargement complet : le provider re-scope le stockage au montage
    window.location.href = `/c/${t.slug}`;
  };

  return (
    <div className="min-h-screen bg-mesh flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-3xl space-y-8">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 mx-auto rounded-[1.25rem] bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 grid place-items-center shadow-[0_16px_50px_-12px_rgba(59,130,246,0.5)]">
            <ShieldPlus className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold tracking-tighter text-slate-900">Hospitalis</h1>
          <p className="text-slate-500">Sélectionnez votre établissement — chaque établissement possède son espace dédié, ses comptes et ses données.</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          {tenants.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => openTenant(t)}
              className="group text-left p-5 rounded-2xl border-2 border-slate-200 bg-white/80 backdrop-blur-sm hover:border-blue-400 hover:shadow-lg transition-all animate-in fade-in slide-in-from-bottom-2 duration-300"
            >
              <div className="flex items-start justify-between mb-2">
                <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600/15 to-violet-600/15 grid place-items-center">
                  <Building2 className="w-5 h-5 text-blue-600" />
                </span>
                <span className="w-8 h-8 rounded-full bg-blue-600 text-white grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
              <p className="font-bold text-slate-900 text-lg">{t.name}</p>
              <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                <MapPin className="w-3 h-3" /> {t.city || '—'} · {t.mode === 'clinic' ? 'Clinique' : 'Polyclinique'}
              </p>
              <p className="text-[10px] text-slate-400 font-mono mt-2 truncate">/c/{t.slug}</p>
            </button>
          ))}
        </div>

        <div className="text-center space-y-3">
          <button
            type="button"
            onClick={() => navigate('/setup')}
            className="inline-flex items-center gap-2 px-6 h-12 rounded-2xl font-bold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 hover:brightness-110 shadow-[0_12px_40px_-8px_rgba(59,130,246,0.5)] transition-all"
          >
            <Plus className="w-5 h-5" /> Créer un établissement
          </button>
          <p className="text-xs text-slate-400 flex items-center justify-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Les établissements listés ont été créés sur ce navigateur.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Lien /c/<slug> inconnu — l'établissement n'existe pas (ou pas sur ce
 * navigateur). Propose le retour au portail ou la création.
 */
export function TenantNotFound() {
  return (
    <div className="min-h-screen bg-mesh flex flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md space-y-5">
        <div className="w-16 h-16 mx-auto rounded-[1.25rem] bg-slate-100 grid place-items-center">
          <Building2 className="w-8 h-8 text-slate-400" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Établissement introuvable</h1>
        <p className="text-slate-500 text-sm">
          Ce lien ne correspond à aucun établissement enregistré sur ce navigateur.
          Vérifiez le lien auprès de votre établissement, ou retournez au portail.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <a href="/" className="px-5 h-11 inline-flex items-center rounded-xl border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 transition-colors">
            Retour au portail
          </a>
          <a href="/setup" className="px-5 h-11 inline-flex items-center rounded-xl font-semibold text-white bg-gradient-to-r from-blue-600 to-violet-600 hover:brightness-110 transition-all">
            Créer un établissement
          </a>
        </div>
      </div>
    </div>
  );
}
