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

const AppRoutes: React.FC = () => {
  const { empleado } = useApp();
  const [modoClientePublico, setModoClientePublico] = useState(false);

  if (!empleado) {
    if (modoClientePublico) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100">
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
          <Route index element={<DashboardPage />} />
          <Route path="plano" element={<PlanoPage />} />
          <Route path="tpv" element={<TpvPage />} />
          <Route path="comandas" element={<ComandasPage />} />
          <Route path="cocina" element={<CocinaBarraPage destino="cocina" />} />
          <Route path="barra" element={<CocinaBarraPage destino="barra" />} />
          <Route path="carta-web" element={<CartaWebPage />} />
          <Route path="compras" element={<ComprasPage />} />
          <Route path="facturacion" element={<FacturacionPage />} />
          <Route path="catalogo" element={<CatalogoPage />} />
          <Route path="directorio" element={<DirectorioPage />} />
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
