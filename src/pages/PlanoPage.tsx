import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit3, Plus, Printer, QrCode, Save, ShoppingCart, Trash2, Users, Utensils, X } from 'lucide-react';
import { api } from '../services/api';
import { Comanda, ElementoPlano } from '../types';
import { useApp } from '../context/AppContext';

export const PlanoPage: React.FC = () => {
  const navigate = useNavigate();
  const { empresaId, config, showToast, refreshGlobal } = useApp();
  const [elementos, setElementos] = useState<ElementoPlano[]>([]);
  const [comandas, setComandas] = useState<Comanda[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [zonaFiltro, setZonaFiltro] = useState<string>('Todas');
  const [selected, setSelected] = useState<ElementoPlano | null>(null);
  const [qrMesas, setQrMesas] = useState<ElementoPlano[] | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [nuevoModal, setNuevoModal] = useState(false);
  const [form, setForm] = useState({
    nombre: '', tipo: 'mesa', zona: 'Salón', capacidad: 4, forma: 'cuadrada', w: 95, h: 95,
  });

  const cargar = async () => {
    const [p, c] = await Promise.all([
      api.get<ElementoPlano[]>('/plano'),
      api.get<Comanda[]>('/comandas'),
    ]);
    setElementos(p);
    setComandas(c);
  };

  useEffect(() => {
    cargar();
  }, []);

  const zonas = ['Todas', ...Array.from(new Set(elementos.map((e) => e.zona)))];
  const visibles = zonaFiltro === 'Todas' ? elementos : elementos.filter((e) => e.zona === zonaFiltro);

  const handleMouseDown = (e: React.MouseEvent, el: ElementoPlano) => {
    if (!editMode) return;
    const rect = (e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect();
    setDraggingId(el.id);
    setDragOffset({ x: e.clientX - rect.left - el.x, y: e.clientY - rect.top - el.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!editMode || draggingId === null) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = Math.max(0, Math.round(e.clientX - rect.left - dragOffset.x));
    const y = Math.max(0, Math.round(e.clientY - rect.top - dragOffset.y));
    setElementos((prev) => prev.map((item) => (item.id === draggingId ? { ...item, x, y } : item)));
  };

  const handleMouseUp = async () => {
    if (!editMode || draggingId === null) return;
    const el = elementos.find((x) => x.id === draggingId);
    setDraggingId(null);
    if (el) {
      await api.put(`/plano/${el.id}`, { x: el.x, y: el.y });
      showToast(`Posición de ${el.nombre} guardada`);
    }
  };

  const crearElemento = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/plano', { ...form, x: 40, y: 40 });
      setNuevoModal(false);
      setForm({ nombre: '', tipo: 'mesa', zona: 'Salón', capacidad: 4, forma: 'cuadrada', w: 95, h: 95 });
      await cargar();
      showToast('Elemento añadido al plano');
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const eliminarLogico = async (id: number) => {
    await api.softDelete(`/plano/${id}`);
    setSelected(null);
    await cargar();
    showToast('Elemento desactivado del plano');
  };

  const cambiarEstado = async (el: ElementoPlano, estado: string, comensales?: number) => {
    await api.put(`/plano/${el.id}`, { estado, comensales_actuales: comensales ?? el.comensales_actuales });
    setSelected(null);
    await cargar();
    refreshGlobal();
    showToast(`${el.nombre} -> ${estado}`);
  };

  const colorElemento = (el: ElementoPlano) => {
    if (el.tipo === 'cocina') return 'bg-rose-950/90 border-rose-500 text-rose-100';
    if (el.tipo === 'barra') return 'bg-indigo-950/90 border-indigo-500 text-indigo-100';
    if (el.estado === 'ocupada') return 'bg-orange-600/90 border-orange-300 text-white';
    if (el.estado === 'cuenta') return 'bg-amber-500/90 border-amber-200 text-slate-950';
    if (el.estado === 'reservada') return 'bg-sky-700/90 border-sky-300 text-white';
    return 'bg-emerald-900/80 border-emerald-500 text-emerald-100';
  };

  const comandaDe = (elId: number) => comandas.find((c) => c.elemento_plano_id === elId);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Plano del Restaurante, Barras y Cocina</h2>
          <p className="text-sm text-slate-400">
            {editMode ? 'Arrastra los elementos para ubicarlos en el plano' : 'Pulsa sobre una mesa o barra para gestionar su comanda o cobro'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setEditMode(!editMode)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition ${
              editMode ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-800 border-slate-700 text-slate-200'
            }`}
          >
            {editMode ? <><Save className="w-4 h-4" /> Terminar Edición</> : <><Edit3 className="w-4 h-4" /> Editar Plano</>}
          </button>
          <button
            onClick={() => setQrMesas(elementos.filter((e) => e.tipo !== 'cocina'))}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-semibold"
          >
            <QrCode className="w-4 h-4 text-orange-400" /> Imprimir QRs Mesas
          </button>
          <button
            onClick={() => setNuevoModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Añadir Mesa/Barra
          </button>
        </div>
      </div>

      {/* Filtros de zona + leyenda */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {zonas.map((z) => (
            <button
              key={z}
              onClick={() => setZonaFiltro(z)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                zonaFiltro === z ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {z}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-slate-300">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Libre</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-orange-600 inline-block" /> Ocupada</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-500 inline-block" /> Pide Cuenta</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-sky-600 inline-block" /> Reservada</span>
        </div>
      </div>

      {/* Lienzo del Plano */}
      <div
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        className="relative w-full h-[520px] bg-slate-900/90 border-2 border-slate-800 rounded-2xl overflow-auto select-none"
        style={{
          backgroundImage: 'radial-gradient(rgba(148,163,184,0.15) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div className="relative min-w-[800px] min-h-[480px]">
          {visibles.map((el) => {
            const cmd = comandaDe(el.id);
            const totalCmd = cmd ? cmd.lineas.reduce((s, l) => s + l.cantidad * l.precio_unitario, 0) : 0;
            return (
              <div
                key={el.id}
                onMouseDown={(e) => handleMouseDown(e, el)}
                onClick={() => !editMode && setSelected(el)}
                style={{
                  left: el.x,
                  top: el.y,
                  width: el.w,
                  height: el.h,
                }}
                className={`absolute border-2 flex flex-col items-center justify-center p-2 text-center shadow-lg transition-shadow ${
                  el.forma === 'redonda' ? 'rounded-full' : 'rounded-2xl'
                } ${colorElemento(el)} ${editMode ? 'cursor-move hover:ring-2 ring-white' : 'cursor-pointer hover:scale-[1.02]'}`}
              >
                <div className="font-bold text-xs leading-tight">{el.nombre}</div>
                {el.tipo !== 'cocina' && (
                  <div className="text-[11px] opacity-90 flex items-center gap-1 mt-0.5">
                    <Users className="w-3 h-3" /> {el.comensales_actuales || 0}/{el.capacidad}
                  </div>
                )}
                {cmd && (
                  <div className="mt-1 px-1.5 py-0.5 rounded bg-black/30 text-[10px] font-bold">
                    {totalCmd.toFixed(2)} €
                  </div>
                )}
                {editMode && (
                  <button
                    onClick={(e) => { e.stopPropagation(); eliminarLogico(el.id); }}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow"
                    title="Desactivar"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Acción Mesa/Barra */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-md space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">{selected.nombre}</h3>
                <p className="text-xs text-slate-400">Zona: {selected.zona} · Capacidad: {selected.capacidad} comensales</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            {selected.tipo !== 'cocina' ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => navigate(`/comandas?mesa=${selected.id}`)}
                    className="flex items-center justify-center gap-2 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm"
                  >
                    <Utensils className="w-4 h-4" /> Tomar Comanda
                  </button>
                  <button
                    onClick={() => navigate(`/tpv?mesa=${selected.id}`)}
                    className="flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm"
                  >
                    <ShoppingCart className="w-4 h-4" /> Cobrar en TPV
                  </button>
                </div>
                <button
                  onClick={() => { setQrMesas([selected]); setSelected(null); }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs"
                >
                  <QrCode className="w-4 h-4 text-orange-400" /> Generar e Imprimir QR de {selected.nombre}
                </button>

                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">Cambiar estado rápido:</div>
                  <div className="grid grid-cols-4 gap-2">
                    {(['libre', 'ocupada', 'cuenta', 'reservada'] as const).map((est) => (
                      <button
                        key={est}
                        onClick={() => cambiarEstado(selected, est, est === 'libre' ? 0 : selected.comensales_actuales || 2)}
                        className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold capitalize text-slate-200 border border-slate-700"
                      >
                        {est}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <button
                onClick={() => navigate('/cocina')}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm"
              >
                Abrir Pantalla de Cocina (KDS)
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal Nuevo Elemento */}
      {nuevoModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={crearElemento} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-md space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-white">Nuevo Elemento en Plano</h3>
              <button type="button" onClick={() => setNuevoModal(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs text-slate-400">Nombre</label>
                <input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. Mesa 7 / Barra VIP" className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs text-slate-400">Tipo</label>
                <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white">
                  <option value="mesa">Mesa</option>
                  <option value="barra">Barra</option>
                  <option value="cocina">Cocina</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">Zona</label>
                <input value={form.zona} onChange={(e) => setForm({ ...form, zona: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs text-slate-400">Capacidad (comensales)</label>
                <input type="number" min={0} value={form.capacidad} onChange={(e) => setForm({ ...form, capacidad: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs text-slate-400">Forma</label>
                <select value={form.forma} onChange={(e) => setForm({ ...form, forma: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white">
                  <option value="cuadrada">Cuadrada</option>
                  <option value="redonda">Redonda</option>
                  <option value="rectangular">Rectangular</option>
                </select>
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm">
              Crear en Plano
            </button>
          </form>
        </div>
      )}

      {/* Modal Impresión QR de Mesa(s) */}
      {qrMesas && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl my-auto">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center no-print">
              <h3 className="font-bold text-white flex items-center gap-2">
                <QrCode className="w-5 h-5 text-orange-400" /> Códigos QR para Mesas — {config?.nombre_local || 'Restaurante'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm"
                >
                  <Printer className="w-4 h-4" /> Imprimir
                </button>
                <button onClick={() => setQrMesas(null)} className="p-2 text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
              </div>
            </div>
            <div className="p-6 bg-slate-800 max-h-[75vh] overflow-y-auto">
              <div id="print-area" className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {qrMesas.map((m) => {
                  const baseUrl = `${window.location.origin}${window.location.pathname}`;
                  const qrTarget = `${baseUrl}#/carta-web?establecimiento=${empresaId}&mesa=${m.id}`;
                  return (
                    <div key={m.id} className="bg-white text-black rounded-2xl p-6 border-2 border-gray-300 text-center space-y-3 break-inside-avoid">
                      {config?.logo_url && (
                        <img src={config.logo_url} alt="Logo" className="h-12 mx-auto object-contain" />
                      )}
                      <div>
                        <div className="font-black text-lg uppercase">{config?.nombre_local || 'Restaurante y Bar'}</div>
                        <div className="text-sm font-bold text-sky-700 mt-0.5">{m.nombre} · {m.zona}</div>
                      </div>
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrTarget)}`}
                        alt={`QR ${m.nombre}`}
                        className="w-44 h-44 mx-auto border border-gray-200 p-1 rounded-xl"
                      />
                      <div className="text-xs font-semibold text-gray-700">
                        Escanea el QR con tu móvil para ver la carta y pedir tu comanda en {m.nombre}
                      </div>
                      <div className="text-[10px] text-gray-400 break-all">{qrTarget}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
