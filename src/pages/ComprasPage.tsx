import React, { useEffect, useState } from 'react';
import { CheckCircle2, FilePlus, PackagePlus, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { Acreedor, AlbaranCompra, Articulo, FacturaAcreedor, FacturaCompra, Proveedor, SugerenciaCompra } from '../types';
import { useApp } from '../context/AppContext';

export const ComprasPage: React.FC = () => {
  const { series, refreshGlobal, showToast } = useApp();
  const [tab, setTab] = useState<'albaranes' | 'facturas' | 'acreedores' | 'sugerencias'>('albaranes');

  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [acreedores, setAcreedores] = useState<Acreedor[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [albaranes, setAlbaranes] = useState<AlbaranCompra[]>([]);
  const [facturasCompra, setFacturasCompra] = useState<FacturaCompra[]>([]);
  const [facturasAcr, setFacturasAcr] = useState<FacturaAcreedor[]>([]);
  const [sugerencias, setSugerencias] = useState<SugerenciaCompra[]>([]);

  // Form Albarán
  const [albProvId, setAlbProvId] = useState(0);
  const [albSerieId, setAlbSerieId] = useState(0);
  const [albLineas, setAlbLineas] = useState<Array<{ articulo_id: number; articulo_nombre: string; cantidad: number; precio_coste: number; iva: number }>>([]);
  const [selArtId, setSelArtId] = useState(0);
  const [selCant, setSelCant] = useState(5);
  const [selCoste, setSelCoste] = useState(0);

  // Form Factura Compra (desde Albaranes)
  const [fcProvId, setFcProvId] = useState(0);
  const [fcSerieId, setFcSerieId] = useState(0);
  const [fcNumProv, setFcNumProv] = useState('');
  const [fcAlbIds, setFcAlbIds] = useState<number[]>([]);

  // Form Factura Acreedor
  const [faAcrId, setFaAcrId] = useState(0);
  const [faSerieId, setFaSerieId] = useState(0);
  const [faConcepto, setFaConcepto] = useState('');
  const [faNumAcr, setFaNumAcr] = useState('');
  const [faBase, setFaBase] = useState('');
  const [faIva, setFaIva] = useState(21);

  const cargar = async () => {
    const [p, ac, ar, al, fc, fa, su] = await Promise.all([
      api.get<Proveedor[]>('/proveedores'),
      api.get<Acreedor[]>('/acreedores'),
      api.get<Articulo[]>('/articulos'),
      api.get<AlbaranCompra[]>('/albaranes'),
      api.get<FacturaCompra[]>('/facturas-compra'),
      api.get<FacturaAcreedor[]>('/facturas-acreedores'),
      api.get<SugerenciaCompra[]>('/sugerencias-compra'),
    ]);
    setProveedores(p); if (p.length && !albProvId) { setAlbProvId(p[0].id); setFcProvId(p[0].id); }
    setAcreedores(ac); if (ac.length && !faAcrId) setFaAcrId(ac[0].id);
    setArticulos(ar); if (ar.length && !selArtId) { setSelArtId(ar[0].id); setSelCoste(ar[0].precio_coste); }
    setAlbaranes(al);
    setFacturasCompra(fc);
    setFacturasAcr(fa);
    setSugerencias(su);
  };

  useEffect(() => { cargar(); }, []);

  useEffect(() => {
    const sA = series.find((s) => s.tipo === 'ALBARAN_COMPRA');
    const sF = series.find((s) => s.tipo === 'FACTURA_COMPRA');
    const sAc = series.find((s) => s.tipo === 'FACTURA_ACREEDOR');
    if (sA) setAlbSerieId(sA.id);
    if (sF) setFcSerieId(sF.id);
    if (sAc) setFaSerieId(sAc.id);
  }, [series]);

  const addLineaAlb = () => {
    const art = articulos.find((a) => a.id === selArtId);
    if (!art) return;
    setAlbLineas((prev) => [...prev, { articulo_id: art.id, articulo_nombre: art.nombre, cantidad: selCant, precio_coste: selCoste || art.precio_coste, iva: art.iva }]);
  };

  const guardarAlbaran = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!albLineas.length) return showToast('Añade líneas al albarán', 'err');
    const prov = proveedores.find((p) => p.id === albProvId);
    const res = await api.post<{ numero_completo: string }>('/albaranes', {
      serie_id: albSerieId,
      proveedor_id: albProvId,
      proveedor_nombre: prov?.nombre || '',
      lineas: albLineas,
    });
    setAlbLineas([]);
    await cargar();
    refreshGlobal();
    showToast(`Albarán ${res.numero_completo} registrado y stock actualizado`);
  };

  const guardarFacturaCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fcAlbIds.length) return showToast('Selecciona al menos un albarán pendiente', 'err');
    const prov = proveedores.find((p) => p.id === fcProvId);
    const res = await api.post<{ numero_completo: string }>('/facturas-compra', {
      serie_id: fcSerieId,
      proveedor_id: fcProvId,
      proveedor_nombre: prov?.nombre || '',
      numero_factura_proveedor: fcNumProv,
      albaranes_ids: fcAlbIds,
    });
    setFcAlbIds([]);
    setFcNumProv('');
    await cargar();
    showToast(`Factura de Compra ${res.numero_completo} emitida`);
  };

  const guardarFacturaAcreedor = async (e: React.FormEvent) => {
    e.preventDefault();
    const acr = acreedores.find((a) => a.id === faAcrId);
    const res = await api.post<{ numero_completo: string }>('/facturas-acreedores', {
      serie_id: faSerieId,
      acreedor_id: faAcrId,
      acreedor_nombre: acr?.nombre || '',
      concepto: faConcepto,
      numero_factura_acreedor: faNumAcr,
      base_imponible: Number(faBase),
      iva_pct: faIva,
    });
    setFaConcepto(''); setFaNumAcr(''); setFaBase('');
    await cargar();
    showToast(`Factura Acreedor ${res.numero_completo} registrada`);
  };

  const albaranesPendientesProv = albaranes.filter((a) => a.proveedor_id === fcProvId && a.estado === 'pendiente_facturar');

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Compras, Albaranes y Acreedores</h2>
          <p className="text-sm text-slate-400">Todos los documentos llevan su serie delante (AL, FC, AC) y actualizan el stock automáticamente</p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'albaranes', label: '1. Albaranes de Compra' },
          { id: 'facturas', label: '2. Facturas de Compra' },
          { id: 'acreedores', label: '3. Facturas de Acreedores' },
          { id: 'sugerencias', label: `4. Sugerencias Cocina/Barra (${sugerencias.filter((s) => s.estado === 'pendiente').length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 border ${
              tab === t.id ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'albaranes' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form onSubmit={guardarAlbaran} className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit">
            <h3 className="font-bold text-white text-sm flex items-center gap-2"><PackagePlus className="w-4 h-4 text-orange-400" /> Nuevo Albarán (Entrada Stock)</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={albSerieId} onChange={(e) => setAlbSerieId(Number(e.target.value))} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                {series.filter((s) => s.tipo === 'ALBARAN_COMPRA').map((s) => <option key={s.id} value={s.id}>{s.prefijo}</option>)}
              </select>
              <select value={albProvId} onChange={(e) => setAlbProvId(Number(e.target.value))} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-2">
              <select value={selArtId} onChange={(e) => { const id = Number(e.target.value); setSelArtId(id); const a = articulos.find((x) => x.id === id); if (a) setSelCoste(a.precio_coste); }} className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white">
                {articulos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" step="0.1" value={selCant} onChange={(e) => setSelCant(Number(e.target.value))} placeholder="Cant" className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white" />
                <input type="number" step="0.01" value={selCoste} onChange={(e) => setSelCoste(Number(e.target.value))} placeholder="Coste €" className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white" />
                <button type="button" onClick={addLineaAlb} className="rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">+ Línea</button>
              </div>
            </div>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {albLineas.map((l, i) => (
                <div key={i} className="flex justify-between text-xs bg-slate-950 px-3 py-1.5 rounded-lg">
                  <span>{l.cantidad}x {l.articulo_nombre}</span>
                  <span className="font-bold">{(l.cantidad * l.precio_coste).toFixed(2)} €</span>
                </div>
              ))}
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm">Guardar Albarán y Sumar Stock</button>
          </form>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <h3 className="font-bold text-white text-sm">Albaranes Registrados</h3>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {albaranes.map((a) => (
                <div key={a.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-bold text-white">{a.numero_completo} — {a.proveedor_nombre}</div>
                    <div className="text-slate-400">Fecha: {a.fecha} · Estado: <span className={a.estado === 'facturado' ? 'text-emerald-400' : 'text-amber-400'}>{a.estado}</span></div>
                  </div>
                  <div className="font-black text-sm text-white">{a.total.toFixed(2)} €</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'facturas' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form onSubmit={guardarFacturaCompra} className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit">
            <h3 className="font-bold text-white text-sm flex items-center gap-2"><FilePlus className="w-4 h-4 text-orange-400" /> Factura de Compra (Relacionar Albaranes)</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={fcSerieId} onChange={(e) => setFcSerieId(Number(e.target.value))} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                {series.filter((s) => s.tipo === 'FACTURA_COMPRA').map((s) => <option key={s.id} value={s.id}>{s.prefijo}</option>)}
              </select>
              <select value={fcProvId} onChange={(e) => { setFcProvId(Number(e.target.value)); setFcAlbIds([]); }} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
            <input value={fcNumProv} onChange={(e) => setFcNumProv(e.target.value)} placeholder="Nº Factura del Proveedor" className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
            <div className="space-y-1.5">
              <div className="text-xs text-slate-400">Albaranes pendientes de este proveedor:</div>
              {albaranesPendientesProv.length === 0 ? <p className="text-xs text-slate-500">No hay albaranes pendientes.</p> : albaranesPendientesProv.map((a) => (
                <label key={a.id} className="flex items-center justify-between bg-slate-950 px-3 py-2 rounded-xl border border-slate-800 text-xs cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input type="checkbox" checked={fcAlbIds.includes(a.id)} onChange={(e) => setFcAlbIds((prev) => e.target.checked ? [...prev, a.id] : prev.filter((x) => x !== a.id))} />
                    {a.numero_completo} ({a.fecha})
                  </span>
                  <span className="font-bold">{a.total.toFixed(2)} €</span>
                </label>
              ))}
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm">Emitir Factura de Compra</button>
          </form>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <h3 className="font-bold text-white text-sm">Facturas de Compra</h3>
            {facturasCompra.map((f) => (
              <div key={f.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                <div>
                  <div className="font-bold text-white">{f.numero_completo} — {f.proveedor_nombre}</div>
                  <div className="text-slate-400">Ref. Prov: {f.numero_factura_proveedor || '-'} · {f.fecha}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-black text-sm text-white">{f.total.toFixed(2)} €</span>
                  <button
                    onClick={async () => { await api.put(`/facturas-compra/${f.id}`, { estado_pago: f.estado_pago === 'pagada' ? 'pendiente' : 'pagada' }); cargar(); }}
                    className={`px-2.5 py-1 rounded-lg font-bold ${f.estado_pago === 'pagada' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}
                  >
                    {f.estado_pago}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'acreedores' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form onSubmit={guardarFacturaAcreedor} className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit">
            <h3 className="font-bold text-white text-sm">Nueva Factura de Acreedor (Gastos / Suministros)</h3>
            <div className="grid grid-cols-2 gap-2">
              <select value={faSerieId} onChange={(e) => setFaSerieId(Number(e.target.value))} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                {series.filter((s) => s.tipo === 'FACTURA_ACREEDOR').map((s) => <option key={s.id} value={s.id}>{s.prefijo}</option>)}
              </select>
              <select value={faAcrId} onChange={(e) => setFaAcrId(Number(e.target.value))} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                {acreedores.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </div>
            <input required value={faConcepto} onChange={(e) => setFaConcepto(e.target.value)} placeholder="Concepto (ej. Recibo Luz Noviembre)" className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
            <input value={faNumAcr} onChange={(e) => setFaNumAcr(e.target.value)} placeholder="Nº Factura Acreedor" className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input required type="number" step="0.01" value={faBase} onChange={(e) => setFaBase(e.target.value)} placeholder="Base Imponible €" className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <input type="number" value={faIva} onChange={(e) => setFaIva(Number(e.target.value))} placeholder="IVA %" className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm">Registrar Factura Acreedor</button>
          </form>

          <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <h3 className="font-bold text-white text-sm">Facturas de Acreedores</h3>
            {facturasAcr.map((f) => (
              <div key={f.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                <div>
                  <div className="font-bold text-white">{f.numero_completo} — {f.acreedor_nombre}</div>
                  <div className="text-slate-400">{f.concepto} · {f.fecha}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-black text-sm text-white">{f.total.toFixed(2)} €</span>
                  <button
                    onClick={async () => { await api.put(`/facturas-acreedores/${f.id}`, { estado_pago: f.estado_pago === 'pagada' ? 'pendiente' : 'pagada' }); cargar(); }}
                    className={`px-2.5 py-1 rounded-lg font-bold ${f.estado_pago === 'pagada' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}
                  >
                    {f.estado_pago}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sugerencias' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
          <h3 className="font-bold text-white text-sm flex items-center gap-2"><Sparkles className="w-4 h-4 text-amber-400" /> Sugerencias y Previsiones desde Cocina y Barra</h3>
          <div className="grid md:grid-cols-2 gap-3">
            {sugerencias.map((s) => (
              <div key={s.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">{s.origen}</span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-300">{s.prioridad}</span>
                  </div>
                  <div className="font-bold text-sm text-white mt-1">{s.cantidad_sugerida}x {s.articulo_nombre}</div>
                  <div className="text-xs text-slate-400">{s.motivo} · {s.empleado_nombre}</div>
                </div>
                <button
                  onClick={async () => { await api.put(`/sugerencias-compra/${s.id}`, { estado: s.estado === 'pendiente' ? 'pedida' : 'pendiente' }); cargar(); refreshGlobal(); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 ${s.estado === 'pedida' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200'}`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> {s.estado}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
