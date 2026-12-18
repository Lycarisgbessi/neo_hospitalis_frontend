import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider, useApp, UserRole } from './context/AppContext';
import SetupPage from './pages/SetupPage';
import AuthPage from './pages/AuthPage';
import DashboardLayout from './layouts/DashboardLayout';
import GeneralDashboard from './pages/GeneralDashboard';
import ReceptionPage from './pages/ReceptionPage';
import CashierPage from './pages/CashierPage';
import DoctorPage from './pages/DoctorPage';
import PharmacyPage from './pages/PharmacyPage';
import LabPage from './pages/LabPage';
import SettingsPage from './pages/SettingsPage';
import FinancePage from './pages/FinancePage';
import NursePage from './pages/NursePage';
import ImageriePage from './pages/ImageriePage';
import GynecoPage from './pages/GynecoPage';
import PediatriePage from './pages/PediatriePage';
import BlocPage from './pages/BlocPage';
import PartogrammePage from './pages/PartogrammePage';
import SallesPage from './pages/SallesPage';
import SageFemmePage from './pages/SageFemmePage';
import MaterniteDashboard from './pages/MaterniteDashboard';
import GardesPage from './pages/GardesPage';
import { AIProvider } from './context/AIContext';
import { ToastProvider, useToast } from './components/Toast';
import { ModuleType } from './context/AppContext';
import PortalPage, { TenantNotFound } from './pages/PortalPage';

/**
 * Fix B2 : écoute le dépassement de quota localStorage. Au premier dépassement :
 * toast d'alerte + téléchargement automatique d'une sauvegarde complète, pour
 * qu'aucune donnée médicale ne soit perdue silencieusement.
 */
function QuotaGuard() {
  const toast = useToast();
  const { exportBackup } = useApp();

  React.useEffect(() => {
    const onQuotaExceeded = () => {
      toast.error(
        '⚠️ Stockage navigateur plein ! Les dernières modifications peuvent ne pas être sauvegardées. ' +
        'Une sauvegarde complète vient d\'être téléchargée automatiquement — libérez de l\'espace ou exportez vos données régulièrement.'
      );
      try {
        const json = exportBackup();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hospitalis-SAUVEGARDE-URGENCE-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } catch (err) {
        console.error('[QuotaGuard] Échec de la sauvegarde automatique :', err);
      }
    };
    window.addEventListener('hospi:quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('hospi:quota-exceeded', onQuotaExceeded);
  }, [toast, exportBackup]);

  return null;
}

function ProtectedRoute({ children, reverse = false, allowedRoles, requiredModule }: { children: React.ReactNode, reverse?: boolean, allowedRoles?: UserRole[], requiredModule?: ModuleType }) {
  const { currentUser, isSetup, activeModules } = useApp();

  if (!isSetup && reverse) return <SetupPage />;
  if (!isSetup) return <Navigate to="/setup" replace />;

  if (reverse) {
    if (currentUser) return <Navigate to="/" replace />;
  } else {
    if (!currentUser) return <Navigate to="/auth" replace />;
    if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
      return <Navigate to="/" replace />;
    }
    // Fix A4 : une route liée à un module désactivé est fermée même par URL —
    // le nav masquait le lien mais laissait la route ouverte.
    if (requiredModule && !activeModules[requiredModule]) {
      return <Navigate to="/" replace />;
    }
  }

  return <>{children}</>;
}

// Multi-établissements : basename dynamique — dans un établissement
// (/c/<slug>) toute l'arborescence existante fonctionne inchangée.
const BASENAME = (() => {
  const m = window.location.pathname.match(/^\/c\/([^/]+)/);
  return m ? `/c/${decodeURIComponent(m[1])}` : '';
})();

/** Garde-fou : le slug de l'URL doit correspondre à un établissement du registre. */
/** Dans un tenant : /setup n'est accessible QUE si l'établissement n'est pas configuré (après réinitialisation). */
function SetupGate() {
  const { isSetup } = useApp();
  return isSetup ? <Navigate to="/" replace /> : <SetupPage />;
}

function TenantGate({ children }: { children: React.ReactNode }) {
  const { tenant } = useApp();
  if (!tenant) return <TenantNotFound />;
  return <>{children}</>;
}

function MainApp() {
  // ── Table TENANT (lien dédié /c/<slug>) : arborescence applicative inchangée ──
  if (BASENAME) {
    return (
      <>
        <QuotaGuard />
        <Routes>
          <Route path="/auth" element={<TenantGate><ProtectedRoute reverse><AuthPage /></ProtectedRoute></TenantGate>} />
          <Route path="/setup" element={<TenantGate><SetupGate /></TenantGate>} />
          <Route path="/" element={<TenantGate><ProtectedRoute><DashboardLayout /></ProtectedRoute></TenantGate>}>
        <Route index element={<GeneralDashboard />} />
        <Route path="reception" element={<ProtectedRoute allowedRoles={['receptionniste', 'super_admin']}><ReceptionPage /></ProtectedRoute>} />
        <Route path="doctor" element={<ProtectedRoute allowedRoles={['medecin', 'super_admin']}><DoctorPage /></ProtectedRoute>} />
        <Route path="gyneco" element={<ProtectedRoute allowedRoles={['medecin', 'sage_femme', 'super_admin']} requiredModule="gynecologie"><GynecoPage /></ProtectedRoute>} />
        <Route path="pediatrie" element={<ProtectedRoute allowedRoles={['medecin', 'super_admin']} requiredModule="pediatrie"><PediatriePage /></ProtectedRoute>} />
        <Route path="bloc" element={<ProtectedRoute allowedRoles={['medecin', 'super_admin']}><BlocPage /></ProtectedRoute>} />
        <Route path="salle-naissance" element={<ProtectedRoute allowedRoles={['medecin', 'sage_femme', 'super_admin']}><PartogrammePage /></ProtectedRoute>} />
        <Route path="salles" element={<ProtectedRoute allowedRoles={['medecin', 'infirmier', 'sage_femme', 'super_admin']}><SallesPage /></ProtectedRoute>} />
        <Route path="sage-femme" element={<ProtectedRoute allowedRoles={['sage_femme', 'super_admin']}><SageFemmePage /></ProtectedRoute>} />
        <Route path="maternite" element={<ProtectedRoute allowedRoles={['medecin', 'sage_femme', 'super_admin']} requiredModule="gynecologie"><MaterniteDashboard /></ProtectedRoute>} />
        <Route path="gardes" element={<ProtectedRoute allowedRoles={['super_admin', 'medecin', 'sage_femme', 'directeur_financier']}><GardesPage /></ProtectedRoute>} />
        <Route path="caisse" element={<ProtectedRoute allowedRoles={['caissier', 'comptable', 'super_admin']}><CashierPage /></ProtectedRoute>} />
        <Route path="pharmacie" element={<ProtectedRoute allowedRoles={['pharmacien', 'super_admin']} requiredModule="pharmacie"><PharmacyPage /></ProtectedRoute>} />
        <Route path="labo" element={<ProtectedRoute allowedRoles={['technicien_labo', 'super_admin']} requiredModule="laboratoire"><LabPage /></ProtectedRoute>} />
        <Route path="imagerie" element={<ProtectedRoute allowedRoles={['technicien_imagerie', 'super_admin']} requiredModule="imagerie"><ImageriePage /></ProtectedRoute>} />
        <Route path="finance" element={<ProtectedRoute allowedRoles={['directeur_financier', 'comptable', 'super_admin']}><FinancePage /></ProtectedRoute>} />
        <Route path="infirmier" element={<ProtectedRoute allowedRoles={['infirmier', 'super_admin']}><NursePage /></ProtectedRoute>} />
        <Route path="settings" element={<ProtectedRoute allowedRoles={['super_admin']}><SettingsPage /></ProtectedRoute>} />
        <Route path="*" element={<div className="p-8">En cours de développement...</div>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
}

// ── Table PORTAIL (hors établissement) : liste des établissements + création ──
function PortalApp() {
  return (
    <>
      <QuotaGuard />
      <Routes>
        <Route path="/" element={<PortalPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter basename={BASENAME}>
        <ToastProvider>
          <AIProvider>
            {BASENAME ? <MainApp /> : <PortalApp />}
          </AIProvider>
        </ToastProvider>
      </BrowserRouter>
    </AppProvider>
  );
}
