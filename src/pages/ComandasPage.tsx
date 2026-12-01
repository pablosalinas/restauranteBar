import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, CheckCircle2, ClipboardList, Minus, Plus, Search, Send, Trash2, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { Articulo, Comanda, ElementoPlano, Familia } from '../types';
import { useApp } from '../context/AppContext';

interface DraftLinea {
  articulo: Articulo;
  cantidad: number;
  notas: string;
}

export const ComandasPage: React.FC = () => {
  const [params] = useSearchParams();
  const { empleado, resumen, refreshGlobal, showToast } = useApp();
  const [mesas, setMesas] = useState<ElementoPlano[]>([]);
  const [familias, setFamilias] = useState<Familia[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [comandas, setComandas] = useState<Comanda[]>([]);

  const [mesaId, setMesaId] = useState<number>(Number(params.get('mesa') || 0));
  const [comensales, setComensales] = useState<number>(2);
  const [famActiva, setFamActiva] = useState<number>(0);
  const [busqueda, setBusqueda] = useState('');
  const [carrito, setCarrito] = useState<DraftLinea[]>([]);
  const [notaGeneral, setNotaGeneral] = useState('');
  const [drawerMobile, setDrawerMobile] = useState(false);

  const cargar = async () => {
    const [m, f, a, c] = await Promise.all([
      api.get<ElementoPlano[]>('/plano'),
      api.get<Familia[]>('/familias'),
      api.get<Articulo[]>('/articulos'),
      api.get<Comanda[]>('/comandas'),
    ]);
    const servibles = m.filter((x) => x.tipo !== 'cocina');
    setMesas(servibles);
    if (!mesaId && servibles.length) setMesaId(servibles[0].id);
    setFamilias(f);
    setArticulos(a);
    setComandas(c);
  };

  useEffect(() => {
    cargar();
  }, []);

  const mesaActual = mesas.find((m) => m.id === mesaId);
  const comandaActiva = comandas.find((c) => c.elemento_plano_id === mesaId);

  const addLinea = (art: Articulo) => {
    setCarrito((prev) => {
      const idx = prev.findIndex((x) => x.articulo.id === art.id && !x.notas);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], cantidad: copy[idx].cantidad + 1 };
        return copy;
      }
      return [...prev, { articulo: art, cantidad: 1, notas: '' }];
    });
  };

  const cantidadEnBorrador = (artId: number) =>
    carrito.filter((x) => x.articulo.id === artId).reduce((s, x) => s + x.cantidad, 0);

  const totalBorrador = carrito.reduce((s, x) => s + x.cantidad * x.articulo.precio_venta, 0);
  const totalUnidades = carrito.reduce((s, x) => s + x.cantidad, 0);

  const enviarComanda = async () => {
    if (!carrito.length) return showToast('Añade al menos un producto', 'err');
    const payloadLineas = carrito.map((c) => ({
      articulo_id: c.articulo.id,
      articulo_nombre: c.articulo.nombre,
      cantidad: c.cantidad,
      precio_unitario: c.articulo.precio_venta,
      iva: c.articulo.iva,
      destino: c.articulo.destino,
      notas: c.notas,
    }));

    try {
      if (comandaActiva) {
        await api.post(`/comandas/${comandaActiva.id}/lineas`, { lineas: payloadLineas });
        showToast(`Nuevas líneas enviadas a Cocina/Barra (${mesaActual?.nombre})`);
      } else {
        await api.post('/comandas', {
          elemento_plano_id: mesaId || null,
          mesa_nombre: mesaActual?.nombre || 'Barra / Directa',
          origen: 'camarero',
          empleado_id: empleado?.id,
          empleado_nombre: empleado?.nombre || 'Camarero',
          comensales,
          notas: notaGeneral,
          lineas: payloadLineas,
        });
        showToast('Comanda creada y enviada a Cocina y Barra');
      }
      setCarrito([]);
      setNotaGeneral('');
      setDrawerMobile(false);
      await cargar();
      refreshGlobal();
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const marcarServido = async (lineaId: number) => {
    await api.put(`/comandas/lineas/${lineaId}/estado`, { estado: 'servido' });
    await cargar();
    refreshGlobal();
    showToast('Marcado como servido');
  };

  const filtrados = articulos.filter((a) => {
    const matchFam = famActiva === 0 || a.familia_id === famActiva;
    const matchText = !busqueda.trim() || a.nombre.toLowerCase().includes(busqueda.toLowerCase());
    return matchFam && matchText;
  });

  const panelComanda = (
    <div className="space-y-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-white text-sm">
            Borrador ({mesaActual?.nombre || 'Mesa'})
          </h3>
          <span className="text-sm font-black text-orange-400">{totalBorrador.toFixed(2)} €</span>
        </div>

        {carrito.length === 0 ? (
          <p className="text-xs text-slate-500 py-5 text-center">
            Toca los productos para añadirlos a la comanda.
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {carrito.map((item, idx) => (
              <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white leading-tight">{item.articulo.nombre}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => setCarrito((p) => p.map((x, i) => (i === idx ? { ...x, cantidad: Math.max(1, x.cantidad - 1) } : x)))}
                      className="w-8 h-8 rounded-lg bg-slate-800 active:bg-slate-700 text-white flex items-center justify-center"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-sm font-bold w-6 text-center">{item.cantidad}</span>
                    <button
                      onClick={() => setCarrito((p) => p.map((x, i) => (i === idx ? { ...x, cantidad: x.cantidad + 1 } : x)))}
                      className="w-8 h-8 rounded-lg bg-slate-800 active:bg-slate-700 text-white flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setCarrito((p) => p.filter((_, i) => i !== idx))}
                      className="w-8 h-8 rounded-lg bg-red-950/60 text-red-400 flex items-center justify-center ml-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <input
                  value={item.notas}
                  onChange={(e) => setCarrito((p) => p.map((x, i) => (i === idx ? { ...x, notas: e.target.value } : x)))}
                  placeholder="Nota cocina/barra (ej. al punto, sin hielo)..."
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-200"
                />
              </div>
            ))}
          </div>
        )}

        <input
          value={notaGeneral}
          onChange={(e) => setNotaGeneral(e.target.value)}
          placeholder="Observación general de la mesa..."
          className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
        />
        <button
          onClick={enviarComanda}
          disabled={!carrito.length}
          className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 active:scale-[0.99] disabled:opacity-40 text-white font-bold text-sm shadow-lg shadow-orange-600/20"
        >
          <Send className="w-4 h-4" /> Enviar a Cocina y Barra ({totalUnidades})
        </button>
      </div>

      {comandaActiva && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-white text-sm">En Curso — {comandaActiva.codigo}</h3>
            <span className="text-xs font-bold text-orange-400">
              {comandaActiva.lineas.reduce((s, l) => s + l.cantidad * l.precio_unitario, 0).toFixed(2)} €
            </span>
          </div>
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {comandaActiva.lineas.map((l) => (
              <div key={l.id} className="flex items-center justify-between text-xs bg-slate-950 px-3 py-2.5 rounded-xl border border-slate-800">
                <div>
                  <span className="font-bold text-white">{l.cantidad}x {l.articulo_nombre}</span>
                  {l.notas && <span className="block text-amber-400 text-[11px]">{l.notas}</span>}
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  l.estado === 'listo' ? 'bg-emerald-500/20 text-emerald-300' :
                  l.estado === 'preparando' ? 'bg-amber-500/20 text-amber-300' :
                  l.estado === 'servido' ? 'bg-slate-700 text-slate-300' : 'bg-sky-500/20 text-sky-300'
                }`}>
                  {l.estado}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="p-3 md:p-6 space-y-4 max-w-7xl mx-auto pb-28 lg:pb-6">
      {/* Avisos listos para servir */}
      {resumen && resumen.avisos_camareros.length > 0 && (
        <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-2xl p-3 flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-emerald-300 font-bold text-xs uppercase">
            <Bell className="w-4 h-4 animate-bounce" /> Listos:
          </span>
          {resumen.avisos_camareros.map((a) => (
            <button
              key={a.linea_id}
              onClick={() => marcarServido(a.linea_id)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 active:bg-emerald-500 text-white text-xs font-bold"
            >
              <span>{a.mesa_nombre}: {a.cantidad}x {a.articulo_nombre}</span>
              <CheckCircle2 className="w-3.5 h-3.5" />
            </button>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Izquierda: Selección Mesa + Buscador + Carta Táctil */}
        <div className="lg:col-span-7 min-w-0 w-full space-y-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[170px]">
              <label className="text-[11px] text-slate-400 block">Mesa o Barra</label>
              <select
                value={mesaId}
                onChange={(e) => setMesaId(Number(e.target.value))}
                className="w-full mt-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm font-semibold text-white"
              >
                {mesas.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} ({m.zona}) — {m.estado.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400 flex items-center gap-1"><Users className="w-3 h-3" /> Comensales</label>
              <div className="flex items-center gap-1.5 mt-1">
                <button
                  type="button"
                  onClick={() => setComensales((c) => Math.max(1, c - 1))}
                  className="w-9 h-10 rounded-xl bg-slate-800 text-white font-bold flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-bold text-white text-sm">{comensales}</span>
                <button
                  type="button"
                  onClick={() => setComensales((c) => c + 1)}
                  className="w-9 h-10 rounded-xl bg-slate-800 text-white font-bold flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Buscador rápido */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar plato, bebida, vino..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:border-orange-500 outline-none"
            />
          </div>

          {/* Familias */}
          <div className="flex flex-wrap gap-2 pb-1">
            <button
              onClick={() => setFamActiva(0)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                famActiva === 0 ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              Todas
            </button>
            {familias.map((f) => (
              <button
                key={f.id}
                onClick={() => setFamActiva(f.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                  famActiva === f.id ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                {f.nombre}
              </button>
            ))}
          </div>

          {/* Productos táctiles */}
          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filtrados.map((art) => {
              const cant = cantidadEnBorrador(art.id);
              return (
                <button
                  key={art.id}
                  onClick={() => addLinea(art)}
                  className={`min-w-0 w-full relative bg-slate-900 active:scale-[0.98] border rounded-2xl p-3 text-left transition flex flex-col justify-between min-h-[104px] ${
                    cant > 0 ? 'border-orange-500 ring-1 ring-orange-500/40' : 'border-slate-800 hover:border-orange-500/50'
                  }`}
                >
                  {cant > 0 && (
                    <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-orange-600 text-white text-xs font-black flex items-center justify-center shadow">
                      {cant}
                    </span>
                  )}
                  <div>
                    <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${
                      art.destino === 'cocina' ? 'bg-rose-500/20 text-rose-300' : 'bg-indigo-500/20 text-indigo-300'
                    }`}>
                      {art.destino}
                    </span>
                    <div className="font-semibold text-sm text-white mt-1.5 leading-snug">{art.nombre}</div>
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/80">
                    <span className="font-black text-orange-400 text-sm">{art.precio_venta.toFixed(2)} €</span>
                    <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-200">
                      <Plus className="w-4 h-4" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Derecha Desktop: Panel fijo */}
        <div className="hidden lg:block lg:col-span-5">
          {panelComanda}
        </div>
      </div>

      {/* Barra Flotante Móvil / Tablet */}
      <div className="lg:hidden fixed bottom-16 inset-x-3 z-20">
        <button
          onClick={() => setDrawerMobile(true)}
          className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white shadow-2xl shadow-orange-950/80 border border-orange-400/40"
        >
          <span className="flex items-center gap-2 font-bold text-sm">
            <ClipboardList className="w-5 h-5" />
            {totalUnidades > 0 ? `${totalUnidades} productos en borrador` : `Ver Comanda (${mesaActual?.nombre || 'Mesa'})`}
          </span>
          <span className="font-black text-base">{totalBorrador.toFixed(2)} €</span>
        </button>
      </div>

      {/* Drawer Móvil */}
      {drawerMobile && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/80 flex flex-col justify-end">
          <div className="bg-slate-950 border-t border-slate-800 rounded-t-3xl p-4 max-h-[88vh] overflow-y-auto space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <span className="font-bold text-white text-sm">Resumen de Comanda</span>
              <button onClick={() => setDrawerMobile(false)} className="p-2 rounded-xl bg-slate-900 text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            {panelComanda}
          </div>
        </div>
      )}
    </div>
  );
};
