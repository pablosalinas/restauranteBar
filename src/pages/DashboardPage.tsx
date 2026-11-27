import React from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, ChefHat, CreditCard, Map, ShoppingCart, TrendingUp, Utensils } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';

export const DashboardPage: React.FC = () => {
  const { resumen, refreshGlobal, showToast } = useApp();

  const marcarServido = async (lineaId: number) => {
    try {
      await api.put(`/comandas/lineas/${lineaId}/estado`, { estado: 'servido' });
      showToast('Plato marcado como servido');
      refreshGlobal();
    } catch (e: any) {
      showToast(e.message, 'err');
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Panel de Control</h2>
          <p className="text-sm text-slate-400">Estado en tiempo real de sala, barra, cocina y facturación</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/tpv" className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-semibold text-sm">
            <ShoppingCart className="w-4 h-4" /> Abrir TPV
          </Link>
          <Link to="/comandas" className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm border border-slate-700">
            <Utensils className="w-4 h-4" /> Nueva Comanda
          </Link>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Ventas Hoy</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">{(resumen?.ventas_hoy || 0).toFixed(2)} €</div>
          <div className="text-xs text-slate-500 mt-1">{resumen?.tickets_hoy || 0} tickets/facturas</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Mesas Ocupadas</span>
            <Map className="w-4 h-4 text-orange-400" />
          </div>
          <div className="text-2xl font-black text-white">
            {resumen?.mesas_ocupadas || 0} / {resumen?.mesas_totales || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">Control en plano de sala</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Comandas Activas</span>
            <ChefHat className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-white">{resumen?.comandas_activas || 0}</div>
          <div className="text-xs text-slate-500 mt-1">En cocina y barra</div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
            <span>Sugerencias Compra</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400">{resumen?.sugerencias_pendientes || 0}</div>
          <div className="text-xs text-slate-500 mt-1">Desde cocina/barra</div>
        </div>
      </div>

      {/* Avisos para Camareros */}
      {resumen && resumen.avisos_camareros.length > 0 && (
        <div className="bg-emerald-950/40 border border-emerald-500/40 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-emerald-300 font-bold text-sm">
            <Bell className="w-4 h-4 animate-bounce" /> Avisos de Cocina y Barra — Listo para Servir
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {resumen.avisos_camareros.map((a) => (
              <div key={a.linea_id} className="bg-slate-900 border border-emerald-500/30 rounded-xl p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-emerald-400 uppercase">{a.mesa_nombre} · {a.destino}</div>
                  <div className="text-sm font-semibold text-white">{a.cantidad}x {a.articulo_nombre}</div>
                </div>
                <button
                  onClick={() => marcarServido(a.linea_id)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0"
                >
                  Servido
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Alertas de Stock Bajo */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" /> Alertas de Stock Mínimo
            </h3>
            <Link to="/compras" className="text-xs text-orange-400 hover:underline">Ir a Compras</Link>
          </div>
          {resumen?.articulos_bajo_stock?.length ? (
            <div className="space-y-2">
              {resumen.articulos_bajo_stock.map((art) => (
                <div key={art.id} className="flex items-center justify-between bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800 text-sm">
                  <div>
                    <div className="font-medium text-white">{art.nombre}</div>
                    <div className="text-xs text-slate-400">{art.familia_nombre}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-red-400 font-bold">{art.stock_actual} {art.unidad}</span>
                    <div className="text-[11px] text-slate-500">Mín: {art.stock_minimo}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Todos los artículos tienen stock suficiente.</p>
          )}
        </div>

        {/* Top Artículos + Accesos */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-orange-400" /> Artículos Más Vendidos
          </h3>
          {resumen?.top_articulos?.length ? (
            <div className="space-y-2">
              {resumen.top_articulos.map((t, i) => (
                <div key={i} className="flex items-center justify-between bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800 text-sm">
                  <span className="font-medium text-white">{t.nombre}</span>
                  <div className="text-right">
                    <span className="font-bold text-emerald-400">{t.total.toFixed(2)} €</span>
                    <span className="text-xs text-slate-400 ml-2">({t.cantidad} ud)</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Aún no hay ventas registradas hoy.</p>
          )}
        </div>
      </div>
    </div>
  );
};
