import React, { useEffect, useState } from 'react';
import { AlertTriangle, BellRing, Check, Clock, Flame, Plus, Wine } from 'lucide-react';
import { api } from '../services/api';
import { Articulo, Comanda, DestinoPreparacion } from '../types';
import { useApp } from '../context/AppContext';

interface Props {
  destino: 'cocina' | 'barra';
}

export const CocinaBarraPage: React.FC<Props> = ({ destino }) => {
  const { empleado, refreshGlobal, showToast } = useApp();
  const [comandas, setComandas] = useState<Comanda[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [modalSug, setModalSug] = useState(false);
  const [sugForm, setSugForm] = useState({
    articulo_id: 0,
    articulo_nombre: '',
    cantidad_sugerida: 5,
    prioridad: 'alta',
    motivo: 'Carencia / Stock crítico',
  });

  const cargar = async () => {
    const [cmds, arts] = await Promise.all([
      api.get<Comanda[]>('/comandas'),
      api.get<Articulo[]>('/articulos'),
    ]);
    setComandas(cmds);
    setArticulos(arts);
  };

  useEffect(() => {
    cargar();
    const t = setInterval(cargar, 5000);
    return () => clearInterval(t);
  }, [destino]);

  const cambiarEstadoLinea = async (lineaId: number, estado: string) => {
    await api.put(`/comandas/lineas/${lineaId}/estado`, { estado });
    if (estado === 'listo') {
      showToast('Aviso enviado a los camareros: ¡Listo para servir!');
    }
    await cargar();
    refreshGlobal();
  };

  const enviarSugerencia = async (e: React.FormEvent) => {
    e.preventDefault();
    const art = articulos.find((a) => a.id === sugForm.articulo_id);
    await api.post('/sugerencias-compra', {
      origen: destino,
      articulo_id: art?.id || null,
      articulo_nombre: art ? art.nombre : sugForm.articulo_nombre,
      cantidad_sugerida: sugForm.cantidad_sugerida,
      prioridad: sugForm.prioridad,
      motivo: sugForm.motivo,
      empleado_nombre: empleado?.nombre || destino,
    });
    setModalSug(false);
    setSugForm({ articulo_id: 0, articulo_nombre: '', cantidad_sugerida: 5, prioridad: 'alta', motivo: 'Carencia / Stock crítico' });
    refreshGlobal();
    showToast('Sugerencia de compra enviada a Administración');
  };

  const comandasFiltradas = comandas
    .map((c) => ({
      ...c,
      lineas: c.lineas.filter((l) => l.destino === destino && l.estado !== 'servido'),
    }))
    .filter((c) => c.lineas.length > 0);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-2xl ${destino === 'cocina' ? 'bg-rose-600/20 text-rose-400' : 'bg-indigo-600/20 text-indigo-400'}`}>
            {destino === 'cocina' ? <Flame className="w-6 h-6" /> : <Wine className="w-6 h-6" />}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white capitalize">Monitor de {destino} (Tiempo Real)</h2>
            <p className="text-sm text-slate-400">Seguimiento de comandas, avisos a camareros y control de carencias</p>
          </div>
        </div>
        <button
          onClick={() => setModalSug(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm"
        >
          <AlertTriangle className="w-4 h-4" /> Sugerir Compra / Falta Material
        </button>
      </div>

      {comandasFiltradas.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400">
          No hay comandas pendientes en {destino} en este momento.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {comandasFiltradas.map((cmd) => (
            <div key={cmd.id} className="bg-slate-900 border-2 border-slate-800 rounded-2xl overflow-hidden flex flex-col">
              <div className="bg-slate-800/80 px-4 py-3 flex justify-between items-center">
                <div>
                  <span className="font-black text-white text-base">{cmd.mesa_nombre}</span>
                  <span className="ml-2 text-xs text-slate-400">{cmd.codigo} · {cmd.origen}</span>
                </div>
                <span className="flex items-center gap-1 text-xs text-amber-300 font-semibold">
                  <Clock className="w-3.5 h-3.5" /> {cmd.fecha_creacion.slice(11, 16)}
                </span>
              </div>
              {cmd.notas && (
                <div className="bg-amber-950/50 border-b border-amber-500/30 px-4 py-1.5 text-xs text-amber-200">
                  Nota mesa: {cmd.notas}
                </div>
              )}
              <div className="p-3 space-y-2 flex-1">
                {cmd.lineas.map((l) => (
                  <div key={l.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="font-bold text-sm text-white">
                          <span className="text-orange-400 mr-1.5">{l.cantidad}x</span>
                          {l.articulo_nombre}
                        </div>
                        {l.notas && <div className="text-xs text-amber-400 mt-0.5">Obs: {l.notas}</div>}
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        l.estado === 'listo' ? 'bg-emerald-500/20 text-emerald-300' :
                        l.estado === 'preparando' ? 'bg-amber-500/20 text-amber-300' : 'bg-sky-500/20 text-sky-300'
                      }`}>
                        {l.estado}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      <button
                        onClick={() => cambiarEstadoLinea(l.id, 'preparando')}
                        className={`py-1.5 rounded-lg text-[11px] font-bold ${
                          l.estado === 'preparando' ? 'bg-amber-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        Preparando
                      </button>
                      <button
                        onClick={() => cambiarEstadoLinea(l.id, 'listo')}
                        className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-bold ${
                          l.estado === 'listo' ? 'bg-emerald-600 text-white' : 'bg-slate-800 hover:bg-emerald-700 text-slate-200'
                        }`}
                      >
                        <BellRing className="w-3 h-3" /> Listo
                      </button>
                      <button
                        onClick={() => cambiarEstadoLinea(l.id, 'servido')}
                        className="flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold"
                      >
                        <Check className="w-3 h-3" /> Servido
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalSug && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={enviarSugerencia} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-md space-y-4">
            <h3 className="font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" /> Sugerencia de Compra ({destino})
            </h3>
            <div>
              <label className="text-xs text-slate-400">Artículo del Catálogo (opcional)</label>
              <select
                value={sugForm.articulo_id}
                onChange={(e) => setSugForm({ ...sugForm, articulo_id: Number(e.target.value) })}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
              >
                <option value={0}>-- Otro material / ingrediente --</option>
                {articulos.map((a) => (
                  <option key={a.id} value={a.id}>{a.nombre} (Stock: {a.stock_actual})</option>
                ))}
              </select>
            </div>
            {sugForm.articulo_id === 0 && (
              <div>
                <label className="text-xs text-slate-400">Nombre del producto / material</label>
                <input
                  required
                  value={sugForm.articulo_nombre}
                  onChange={(e) => setSugForm({ ...sugForm, articulo_nombre: e.target.value })}
                  placeholder="Ej. Limones, Aceite de oliva, Servilletas..."
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white"
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-slate-400">Cantidad sugerida</label>
                <input type="number" min={1} value={sugForm.cantidad_sugerida} onChange={(e) => setSugForm({ ...sugForm, cantidad_sugerida: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs text-slate-400">Prioridad</label>
                <select value={sugForm.prioridad} onChange={(e) => setSugForm({ ...sugForm, prioridad: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white">
                  <option value="alta">Alta (Urgente)</option>
                  <option value="media">Media (Previsión)</option>
                  <option value="baja">Baja</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs text-slate-400">Motivo / Previsión</label>
              <input value={sugForm.motivo} onChange={(e) => setSugForm({ ...sugForm, motivo: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setModalSug(false)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-sm font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold flex items-center justify-center gap-1">
                <Plus className="w-4 h-4" /> Enviar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
