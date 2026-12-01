import React, { useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { LoginScreen } from './components/LoginScreen';
import { DashboardPage } from './pages/DashboardPage';
import { PlanoPage } from './pages/PlanoPage';
import { TpvPage } from './pages/TpvPage';
import { ComandasPage } from './pages/ComandasPage';
import { CocinaBarraPage } from './pages/CocinaBarraPage';
import { CartaWebPage } from './pages/CartaWebPage';
import { ComprasPage } from './pages/ComprasPage';
import { FacturacionPage } from './pages/FacturacionPage';
import { CatalogoPage } from './pages/CatalogoPage';
import { DirectorioPage } from './pages/DirectorioPage';
import { SaasGestionPage } from './pages/SaasGestionPage';
import { AdminWebPage } from './pages/AdminWebPage';
import { tieneAcceso } from './utils/permisos';

const RequirePerm: React.FC<{ permKey: string; children: React.ReactNode }> = ({ permKey, children }) => {
  const { empleado } = useApp();
  if (!tieneAcceso(empleado, permKey)) {
    return (
      <div className="p-8 max-w-lg mx-auto mt-12 bg-slate-900 border border-red-500/40 rounded-2xl text-center space-y-2">
        <h2 className="text-lg font-bold text-red-400">Acceso Restringido</h2>
        <p className="text-xs text-slate-400">Tu perfil de usuario no tiene permisos para acceder a esta sección ({permKey}).</p>
      </div>
    );
  }
  return <>{children}</>;
};

const isPublicRestaurantUrl = () => {
  const hash = window.location.hash || '';
  const search = new URLSearchParams(window.location.search);
  return (
    hash.includes('carta-web') ||
    hash.startsWith('#/r/') ||
    search.has('r') ||
    search.has('establecimiento')
  );
};

const AppRoutes: React.FC = () => {
  const { empleado } = useApp();
  const [modoClientePublico, setModoClientePublico] = useState(isPublicRestaurantUrl);

  if (!empleado) {
    if (modoClientePublico) {
      return (
        <div className="min-h-screen w-full overflow-x-hidden bg-slate-950 text-slate-100">
          <div className="p-3 bg-slate-900 border-b border-slate-800 flex justify-between items-center">
            <span className="font-bold text-sm text-orange-400">Carta Digital para Clientes</span>
            <button
              onClick={() => setModoClientePublico(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
            >
              Volver al Acceso Empleados
            </button>
          </div>
          <CartaWebPage />
        </div>
      );
    }
    return <LoginScreen onClienteWeb={() => setModoClientePublico(true)} />;
  }

  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<RequirePerm permKey="resumen"><DashboardPage /></RequirePerm>} />
          <Route path="plano" element={<RequirePerm permKey="plano"><PlanoPage /></RequirePerm>} />
          <Route path="tpv" element={<RequirePerm permKey="tpv"><TpvPage /></RequirePerm>} />
          <Route path="comandas" element={<RequirePerm permKey="comandas"><ComandasPage /></RequirePerm>} />
          <Route path="cocina" element={<RequirePerm permKey="cocina"><CocinaBarraPage destino="cocina" /></RequirePerm>} />
          <Route path="barra" element={<RequirePerm permKey="barra"><CocinaBarraPage destino="barra" /></RequirePerm>} />
          <Route path="carta-web" element={<RequirePerm permKey="carta-web"><CartaWebPage /></RequirePerm>} />
          <Route path="r/:slug" element={<CartaWebPage />} />
          <Route path="compras" element={<RequirePerm permKey="compras"><ComprasPage /></RequirePerm>} />
          <Route path="facturacion" element={<RequirePerm permKey="facturacion"><FacturacionPage /></RequirePerm>} />
          <Route path="catalogo" element={<RequirePerm permKey="catalogo"><CatalogoPage /></RequirePerm>} />
          <Route path="directorio" element={<RequirePerm permKey="directorio"><DirectorioPage /></RequirePerm>} />
          <Route path="saas" element={<SaasGestionPage />} />
          <Route path="admin-web" element={<AdminWebPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  );
}

export default App;
