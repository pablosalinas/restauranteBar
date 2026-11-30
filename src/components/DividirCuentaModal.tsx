import React, { useState } from 'react';
import { Printer, Split, UserPlus, X } from 'lucide-react';
import { api } from '../services/api';
import { Cliente, DocumentoVenta, DocumentoVentaLinea, MetodoPago, SerieDocumento } from '../types';
import { useApp } from '../context/AppContext';
import { PrintModal } from './PrintModal';

interface Props {
  comandaId: number | null;
  comandaCodigo?: string;
  lineas: DocumentoVentaLinea[];
  clientes: Cliente[];
  series: SerieDocumento[];
  onClienteCreado: () => Promise<void>;
  onDone: () => Promise<void>;
  onClose: () => void;
}

interface ParteSplit {
  clienteId: number;
  tipo: 'TICKET' | 'FACTURA_VENTA';
  metodoPago: MetodoPago;
  importeManual: number;
}

export const DividirCuentaModal: React.FC<Props> = ({
  comandaId,
  comandaCodigo,
  lineas,
  clientes,
  series,
  onClienteCreado,
  onDone,
  onClose,
}) => {
  const { empleado, showToast } = useApp();
  const [modoSplit, setModoSplit] = useState<'platos' | 'importe'>('importe');
  const totalGeneral = Math.round(lineas.reduce((s, l) => s + l.subtotal, 0) * 100) / 100;

  const [partes, setPartes] = useState<ParteSplit[]>([
    { clienteId: clientes[0]?.id || 0, tipo: 'FACTURA_VENTA', metodoPago: 'tarjeta', importeManual: Math.round((totalGeneral / 2) * 100) / 100 },
    { clienteId: clientes[1]?.id || clientes[0]?.id || 0, tipo: 'FACTURA_VENTA', metodoPago: 'efectivo', importeManual: Math.round((totalGeneral - Math.round((totalGeneral / 2) * 100) / 100) * 100) / 100 },
  ]);

  // Asignación por índice de línea -> índice de parte (en modo 'platos')
  const [asignacion, setAsignacion] = useState<Record<number, number>>({});
  const [nuevoCli, setNuevoCli] = useState({ nombre: '', nif: '', telefono: '' });
  const [showAlta, setShowAlta] = useState(false);
  const [docsGenerados, setDocsGenerados] = useState<DocumentoVenta[]>([]);
  const [docImprimir, setDocImprimir] = useState<DocumentoVenta | null>(null);

  const addParte = () => {
    const nueva = [...partes, { clienteId: 0, tipo: 'FACTURA_VENTA' as const, metodoPago: 'efectivo' as const, importeManual: 0 }];
    const eq = Math.round((totalGeneral / nueva.length) * 100) / 100;
    setPartes(nueva.map((p, i) => ({
      ...p,
      importeManual: i === nueva.length - 1 ? Math.round((totalGeneral - eq * (nueva.length - 1)) * 100) / 100 : eq,
    })));
  };

  const repartirIguales = () => {
    const eq = Math.round((totalGeneral / partes.length) * 100) / 100;
    setPartes(partes.map((p, i) => ({
      ...p,
      importeManual: i === partes.length - 1 ? Math.round((totalGeneral - eq * (partes.length - 1)) * 100) / 100 : eq,
    })));
  };

  const crearClienteRapido = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/clientes', { ...nuevoCli, pin_web: '1234' });
    setNuevoCli({ nombre: '', nif: '', telefono: '' });
    setShowAlta(false);
    await onClienteCreado();
    showToast('Cliente dado de alta para facturar');
  };

  const emitirDivision = async () => {
    const payloadPartes = partes.map((p, idx) => {
      const cli = clientes.find((c) => c.id === p.clienteId);
      const ser = series.find((s) => s.tipo === p.tipo && s.predeterminada === 1) || series.find((s) => s.tipo === p.tipo);
      const lineasParte =
        modoSplit === 'platos'
          ? lineas.filter((_, lIdx) => (asignacion[lIdx] ?? 0) === idx)
          : [
              {
                articulo_id: null,
                descripcion: `Servicios de restauración${comandaCodigo ? ` (Ref. Comanda ${comandaCodigo})` : ''}`,
                cantidad: 1,
                precio_unitario: p.importeManual,
                iva: 10,
                descuento_pct: 0,
                subtotal: p.importeManual,
              },
            ];
      return {
        serie_id: ser?.id || 1,
        tipo: p.tipo,
        cliente_id: cli?.id || null,
        cliente_nombre: cli?.nombre || `Comensal ${idx + 1}`,
        cliente_nif: cli?.nif || '',
        metodo_pago: p.metodoPago,
        es_resumen_servicio: modoSplit === 'importe' ? 1 : 0,
        lineas: lineasParte,
      };
    }).filter((x) => x.lineas.length > 0 && x.lineas.reduce((s, l) => s + l.subtotal, 0) > 0);

    if (!payloadPartes.length) return showToast('Asigna al menos un importe o plato', 'err');

    try {
      const res = await api.post<{ documentos: DocumentoVenta[] }>('/ventas/dividir', {
        comanda_id: comandaId,
        empleado_id: empleado?.id,
        empleado_nombre: empleado?.nombre,
        partes: payloadPartes,
      });
      setDocsGenerados(res.documentos);
      await onDone();
      showToast(`${res.documentos.length} documentos emitidos correctamente`);
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-3xl space-y-4 text-xs my-auto">
        <div className="flex justify-between items-center border-b border-slate-800 pb-3">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Split className="w-5 h-5 text-orange-400" /> Dividir Cuenta ({totalGeneral.toFixed(2)} €)
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        {docsGenerados.length > 0 ? (
          <div className="space-y-3">
            <div className="text-emerald-400 font-bold text-sm">¡Documentos generados y vinculados a la comanda!</div>
            {docsGenerados.map((d) => (
              <div key={d.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center">
                <div>
                  <div className="font-bold text-white">{d.numero_completo} — {d.cliente_nombre}</div>
                  <div className="text-slate-400">Base: {d.base_imponible.toFixed(2)} € · IVA: {d.total_iva.toFixed(2)} € · Total: <b className="text-emerald-400">{d.total.toFixed(2)} €</b></div>
                </div>
                <button onClick={() => setDocImprimir(d)} className="px-3 py-1.5 rounded-lg bg-orange-600 text-white font-bold flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" /> Imprimir
                </button>
              </div>
            ))}
            <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-slate-800 text-white font-bold">Cerrar</button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap justify-between items-center gap-2">
              <div className="flex gap-2">
                <button onClick={() => setModoSplit('importe')} className={`px-3 py-2 rounded-xl font-bold border ${modoSplit === 'importe' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                  Por Importe (Servicios de Restauración)
                </button>
                <button onClick={() => setModoSplit('platos')} className={`px-3 py-2 rounded-xl font-bold border ${modoSplit === 'platos' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                  Por Platos / Líneas
                </button>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowAlta(!showAlta)} className="px-3 py-2 rounded-xl bg-slate-800 text-white font-bold flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5" /> Alta Cliente
                </button>
                <button onClick={addParte} className="px-3 py-2 rounded-xl bg-slate-800 text-white font-bold">+ Añadir Comensal</button>
                {modoSplit === 'importe' && (
                  <button onClick={repartirIguales} className="px-3 py-2 rounded-xl bg-indigo-600 text-white font-bold">Partes Iguales</button>
                )}
              </div>
            </div>

            {showAlta && (
              <form onSubmit={crearClienteRapido} className="bg-slate-950 border border-slate-800 rounded-xl p-3 grid sm:grid-cols-4 gap-2">
                <input required placeholder="Nombre / Razón Social *" value={nuevoCli.nombre} onChange={(e) => setNuevoCli({ ...nuevoCli, nombre: e.target.value })} className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white" />
                <input required placeholder="NIF / CIF *" value={nuevoCli.nif} onChange={(e) => setNuevoCli({ ...nuevoCli, nif: e.target.value })} className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white" />
                <input placeholder="Teléfono" value={nuevoCli.telefono} onChange={(e) => setNuevoCli({ ...nuevoCli, telefono: e.target.value })} className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white" />
                <button type="submit" className="rounded-lg bg-emerald-600 text-white font-bold">Guardar Cliente</button>
              </form>
            )}

            <div className="space-y-2">
              {partes.map((p, idx) => (
                <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-3 grid sm:grid-cols-4 gap-2 items-center">
                  <select value={p.clienteId} onChange={(e) => setPartes(partes.map((x, i) => (i === idx ? { ...x, clienteId: Number(e.target.value) } : x)))} className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white">
                    <option value={0}>Comensal {idx + 1} (Contado)</option>
                    {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.nif})</option>)}
                  </select>
                  <select value={p.tipo} onChange={(e) => setPartes(partes.map((x, i) => (i === idx ? { ...x, tipo: e.target.value as any } : x)))} className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white">
                    <option value="FACTURA_VENTA">Factura</option>
                    <option value="TICKET">Ticket</option>
                  </select>
                  <select value={p.metodoPago} onChange={(e) => setPartes(partes.map((x, i) => (i === idx ? { ...x, metodoPago: e.target.value as any } : x)))} className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white">
                    <option value="tarjeta">Tarjeta</option>
                    <option value="efectivo">Efectivo</option>
                    <option value="bizum">Bizum</option>
                  </select>
                  {modoSplit === 'importe' ? (
                    <input type="number" step="0.01" value={p.importeManual} onChange={(e) => setPartes(partes.map((x, i) => (i === idx ? { ...x, importeManual: Number(e.target.value) } : x)))} className="px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white font-bold" />
                  ) : (
                    <div className="font-bold text-orange-400 text-right">
                      {lineas.filter((_, lIdx) => (asignacion[lIdx] ?? 0) === idx).reduce((s, l) => s + l.subtotal, 0).toFixed(2)} €
                    </div>
                  )}
                </div>
              ))}
            </div>

            {modoSplit === 'platos' && (
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2 max-h-52 overflow-y-auto">
                <div className="text-slate-400 font-semibold">Asigna cada plato/consumición a su comensal:</div>
                {lineas.map((l, lIdx) => (
                  <div key={lIdx} className="flex justify-between items-center gap-2 border-b border-slate-800/60 pb-1.5">
                    <span className="text-white">{l.cantidad}x {l.descripcion} ({l.subtotal.toFixed(2)} €)</span>
                    <select value={asignacion[lIdx] ?? 0} onChange={(e) => setAsignacion({ ...asignacion, [lIdx]: Number(e.target.value) })} className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white">
                      {partes.map((p, pIdx) => (
                        <option key={pIdx} value={pIdx}>
                          {clientes.find((c) => c.id === p.clienteId)?.nombre || `Comensal ${pIdx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}

            <button onClick={emitirDivision} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm">
              Emitir Documentos Divididos
            </button>
          </>
        )}

        {docImprimir && <PrintModal doc={docImprimir} onClose={() => setDocImprimir(null)} />}
      </div>
    </div>
  );
};
