import React from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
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

export function App() {
  return (
    <AppProvider>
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
    </AppProvider>
  );
}

export default App;
