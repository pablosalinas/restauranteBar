import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard, Map, ShoppingCart, ClipboardList, Flame, Wine,
  Package, FileText, Users, BookOpen, Globe, Bell, UserCheck, Menu, X, LogOut, Clock, ExternalLink
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';
import { Empleado } from '../types';
import { esAdminWeb, esGestorSaas, tieneAcceso } from '../utils/permisos';

const NAV_ITEMS = [
  { key: 'resumen', to: '/', label: 'Resumen', icon: LayoutDashboard },
  { key: 'plano', to: '/plano', label: 'Plano y Mesas', icon: Map },
  { key: 'tpv', to: '/tpv', label: 'TPV Venta', icon: ShoppingCart },
  { key: 'comandas', to: '/comandas', label: 'App Comandas', icon: ClipboardList },
  { key: 'cocina', to: '/cocina', label: 'Cocina (KDS)', icon: Flame },
  { key: 'barra', to: '/barra', label: 'Barra', icon: Wine },
  { key: 'carta-web', to: '/carta-web', label: 'Web Clientes', icon: Globe },
  { key: 'compras', to: '/compras', label: 'Compras y Albaranes', icon: Package },
  { key: 'facturacion', to: '/facturacion', label: 'Facturas y Caja', icon: FileText },
  { key: 'catalogo', to: '/catalogo', label: 'Artículos y Familias', icon: BookOpen },
  { key: 'directorio', to: '/directorio', label: 'Directorio y Config', icon: Users },
];

export const Layout: React.FC = () => {
  const { empleado, setEmpleado, logout, timeoutMinutos, segundosRestantes, resumen, config, saasEstado, soloConsulta, showToast } = useApp();
  const [pinModal, setPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [mobileMenu, setMobileMenu] = useState(false);

  const avisosCount = resumen?.avisos_camareros?.length || 0;

  const handleLoginPin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cap = await api.get<{ a: number; b: number; ts: number; token: string }>('/auth/captcha');
      const emp = await api.post<Empleado>('/empleados/login', {
        pin: pinInput,
        captcha_a: cap.a,
        captcha_b: cap.b,
        captcha_ts: cap.ts,
        captcha_token: cap.token,
        captcha_respuesta: String(cap.a + cap.b),
      });
      setEmpleado(emp);
      setPinModal(false);
      setPinInput('');
      showToast(`Sesión cambiada a ${emp.nombre} (${emp.rol})`);
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-950 text-slate-100">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-slate-900 border-r border-slate-800 shrink-0">
        <div className="p-4 border-b border-slate-800 flex items-center gap-3">
          <img src={config?.logo_url || './logo-moratalla-restaurante.jpg'} alt="Logo Restaurante" className="w-10 h-10 rounded-xl object-cover shadow-lg shadow-orange-600/20 shrink-0" />
          <div className="min-w-0">
            <h1 className="font-bold text-sm truncate text-white">{config?.nombre_local || 'RestauranteBar'}</h1>
            <p className="text-[11px] text-orange-400 truncate">{config?.eslogan || 'moratalla-murcia.com'}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.filter((item) => tieneAcceso(empleado, item.key)).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-orange-600 text-white shadow-md shadow-orange-600/20'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
              {item.to === '/comandas' && avisosCount > 0 && (
                <span className="ml-auto bg-emerald-500 text-slate-950 text-xs font-bold px-2 py-0.5 rounded-full animate-pulse">
                  {avisosCount}
                </span>
              )}
              {item.to === '/compras' && (resumen?.sugerencias_pendientes || 0) > 0 && (
                <span className="ml-auto bg-amber-500 text-slate-950 text-xs font-bold px-2 py-0.5 rounded-full">
                  {resumen?.sugerencias_pendientes}
                </span>
              )}
            </NavLink>
          ))}
          {esAdminWeb(empleado) && (
            <NavLink
              to="/admin-web"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
                  isActive
                    ? 'bg-purple-600 border-purple-400 text-white'
                    : 'bg-purple-950/40 border-purple-500/40 text-purple-200 hover:bg-purple-900/50'
                }`
              }
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">Administración Web</span>
            </NavLink>
          )}
          {esGestorSaas(empleado) && (
            <NavLink
              to="/saas"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
                  isActive
                    ? 'bg-orange-600 border-orange-500 text-white'
                    : 'bg-slate-950/60 border-orange-500/30 text-orange-300 hover:bg-slate-800'
                }`
              }
            >
              <Package className="w-4 h-4 shrink-0" />
              <span className="truncate">Gestión Comercial SaaS</span>
            </NavLink>
          )}
          <a
            href="https://www.moratalla-murcia.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-orange-400 hover:bg-slate-800 transition-colors"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span className="truncate">moratalla-murcia.com</span>
          </a>
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <button
            onClick={() => setPinModal(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-800/70 hover:bg-slate-800 text-left transition"
          >
            <UserCheck className="w-4 h-4 text-orange-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">{empleado?.nombre || 'Sin usuario'}</div>
              <div className="text-[11px] text-slate-400 uppercase">{empleado?.rol || 'Cambiar PIN'}</div>
            </div>
          </button>
          <div className="flex items-center justify-between px-2 text-[11px] text-slate-400">
            <span className="flex items-center gap-1" title="Cierre automático por inactividad">
              <Clock className="w-3 h-3 text-slate-500" />
              {segundosRestantes !== null
                ? `${Math.floor(segundosRestantes / 60)}m ${String(segundosRestantes % 60).padStart(2, '0')}s`
                : `${timeoutMinutos} min`}
            </span>
            <button
              onClick={() => logout('Sesión cerrada correctamente')}
              className="flex items-center gap-1 text-red-400 hover:text-red-300 font-semibold"
            >
              <LogOut className="w-3 h-3" /> Salir
            </button>
          </div>
        </div>
      </aside>

      {/* Topbar Mobile */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800 sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <img src={config?.logo_url || './logo-moratalla-restaurante.jpg'} alt="Logo Restaurante" className="w-8 h-8 rounded-lg object-cover" />
          <span className="font-bold text-sm truncate max-w-[160px]">{config?.nombre_local || 'RestauranteBar'}</span>
        </div>
        <div className="flex items-center gap-2">
          {avisosCount > 0 && (
            <NavLink to="/comandas" className="flex items-center gap-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-1 rounded-full text-xs font-bold">
              <Bell className="w-3.5 h-3.5 animate-bounce" /> {avisosCount}
            </NavLink>
          )}
          <button onClick={() => setPinModal(true)} className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-medium text-slate-200">
            {empleado?.nombre?.split(' ')[0] || 'PIN'}
          </button>
          <button onClick={() => setMobileMenu(!mobileMenu)} className="p-1.5 rounded-lg bg-slate-800 text-slate-200">
            {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenu && (
        <div className="md:hidden fixed inset-0 z-40 bg-slate-950/95 pt-16 p-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-2">
            {NAV_ITEMS.filter((item) => tieneAcceso(empleado, item.key)).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileMenu(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 p-3 rounded-xl text-sm font-medium border ${
                    isActive ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`
                }
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            ))}
            {esAdminWeb(empleado) && (
            <NavLink
              to="/admin-web"
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors border ${
                  isActive
                    ? 'bg-purple-600 border-purple-400 text-white'
                    : 'bg-purple-950/40 border-purple-500/40 text-purple-200 hover:bg-purple-900/50'
                }`
              }
            >
              <UserCheck className="w-4 h-4 shrink-0" />
              <span className="truncate">Administración Web</span>
            </NavLink>
          )}
          {esGestorSaas(empleado) && (
              <NavLink
                to="/saas"
                onClick={() => setMobileMenu(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 p-3 rounded-xl text-sm font-medium border col-span-2 ${
                    isActive ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-orange-500/40 text-orange-300'
                  }`
                }
              >
                <Package className="w-4 h-4 shrink-0" />
                <span className="truncate">Gestión Comercial SaaS</span>
              </NavLink>
            )}
            <a
              href="https://www.moratalla-murcia.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 p-3 rounded-xl text-sm font-medium border col-span-2 bg-slate-900 border-slate-800 text-orange-400"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span className="truncate">Ir a www.moratalla-murcia.com</span>
            </a>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 md:pb-6 overflow-x-hidden">
        {empleado?.rol === 'superusuario' && (
          <div className="bg-purple-950/95 border-b border-purple-500/60 px-4 py-2 text-center text-xs font-bold text-purple-100 flex flex-wrap items-center justify-center gap-2">
            <span className="px-2 py-0.5 rounded bg-purple-600 text-white uppercase text-[10px]">Modo Superusuario</span>
            <span>Acceso total activo — Establecimiento actual: <b className="text-white">{config?.nombre_local || 'Principal'}</b></span>
          </div>
        )}
        {soloConsulta && (
          <div className="bg-red-950/90 border-b border-red-500/50 px-4 py-2.5 text-center text-xs font-bold text-red-200">
            PERIODO DE PRUEBA (DEMO) FINALIZADO ({saasEstado?.fecha_fin_demo}) — Modo SOLO CONSULTA VISUAL. No se permite guardar, modificar, borrar ni imprimir.
          </div>
        )}
        {!soloConsulta && saasEstado?.modo === 'demo' && (
          <div className="bg-amber-950/70 border-b border-amber-500/40 px-4 py-1.5 text-center text-[11px] font-semibold text-amber-200">
            Modo Prueba (DEMO): {saasEstado.dias_restantes} días restantes (hasta {saasEstado.fecha_fin_demo}).
          </div>
        )}
        <Outlet />
      </main>

      {/* Bottom Nav Mobile (accesos rápidos) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-slate-900/95 backdrop-blur border-t border-slate-800 flex justify-around py-2 z-30">
        {[
          { key: 'plano', to: '/plano', label: 'Plano', icon: Map },
          { key: 'comandas', to: '/comandas', label: 'Comandas', icon: ClipboardList },
          { key: 'tpv', to: '/tpv', label: 'TPV', icon: ShoppingCart },
          { key: 'cocina', to: '/cocina', label: 'Cocina', icon: Flame },
          { key: 'barra', to: '/barra', label: 'Barra', icon: Wine },
        ].filter((item) => tieneAcceso(empleado, item.key)).map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-col items-center text-[11px] font-medium px-2 py-1 rounded-lg ${
                isActive ? 'text-orange-400' : 'text-slate-400'
              }`
            }
          >
            <item.icon className="w-5 h-5 mb-0.5" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Modal PIN Empleado */}
      {pinModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleLoginPin} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-sm space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-white">Cambio Rápido de Usuario</h2>
              <button type="button" onClick={() => setPinModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Introduce tu PIN o contraseña"
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-center text-lg text-white focus:border-orange-500 outline-none"
              autoFocus
            />
            <button type="submit" className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-500 font-bold text-white">
              Entrar
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
