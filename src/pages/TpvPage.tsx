import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banknote, CreditCard, Plus, Smartphone, Split, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { Articulo, Cliente, Comanda, DocumentoVenta, DocumentoVentaLinea, Familia, MetodoPago } from '../types';
import { useApp } from '../context/AppContext';
import { PaymentGatewayModal } from '../components/PaymentGatewayModal';
import { PrintModal } from '../components/PrintModal';
import { DividirCuentaModal } from '../components/DividirCuentaModal';

export const TpvPage: React.FC = () => {
  const [params] = useSearchParams();
  const { empleado, series, refreshGlobal, showToast } = useApp();

  const [familias, setFamilias] = useState<Familia[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [comandas, setComandas] = useState<Comanda[]>([]);

  const [famActiva, setFamActiva] = useState(0);
  const [lineas, setLineas] = useState<DocumentoVentaLinea[]>([]);
  const [comandaId, setComandaId] = useState<number | null>(null);
  const [tipoDoc, setTipoDoc] = useState<'TICKET' | 'FACTURA_VENTA'>('TICKET');
  const [serieId, setSerieId] = useState<number>(0);
  const [clienteId, setClienteId] = useState<number>(0);
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('efectivo');
  const [efectivoEntregado, setEfectivoEntregado] = useState<string>('');
  const [lineaLibre, setLineaLibre] = useState({ descripcion: '', precio: '' });

  const [pasarelaOpen, setPasarelaOpen] = useState(false);
  const [dividirOpen, setDividirOpen] = useState(false);
  const [docImprimir, setDocImprimir] = useState<DocumentoVenta | null>(null);

  const cargar = async () => {
    const [f, a, c, cmds] = await Promise.all([
      api.get<Familia[]>('/familias'),
      api.get<Articulo[]>('/articulos'),
      api.get<Cliente[]>('/clientes'),
      api.get<Comanda[]>('/comandas'),
    ]);
    setFamilias(f);
    setArticulos(a);
    setClientes(c);
    setComandas(cmds);

    const mesaParam = Number(params.get('mesa') || 0);
    if (mesaParam) {
      const cmd = cmds.find((x) => x.elemento_plano_id === mesaParam);
      if (cmd) cargarComanda(cmd);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  useEffect(() => {
    const s = series.find((x) => x.tipo === tipoDoc && x.predeterminada === 1) || series.find((x) => x.tipo === tipoDoc);
    if (s) setSerieId(s.id);
  }, [tipoDoc, series]);

  const cargarComanda = (cmd: Comanda) => {
    setComandaId(cmd.id);
    if (cmd.cliente_id) setClienteId(cmd.cliente_id);
    setLineas(
      cmd.lineas.map((l) => ({
        articulo_id: l.articulo_id,
        descripcion: l.articulo_nombre,
        cantidad: l.cantidad,
        precio_unitario: l.precio_unitario,
        iva: l.iva,
        descuento_pct: l.descuento_pct,
        subtotal: Math.round(l.cantidad * l.precio_unitario * (1 - l.descuento_pct / 100) * 100) / 100,
      }))
    );
  };

  const addArticulo = (art: Articulo) => {
    setLineas((prev) => {
      const idx = prev.findIndex((l) => l.articulo_id === art.id && l.descuento_pct === 0);
      if (idx >= 0) {
        const copy = [...prev];
        const cant = copy[idx].cantidad + 1;
        copy[idx] = { ...copy[idx], cantidad: cant, subtotal: Math.round(cant * copy[idx].precio_unitario * 100) / 100 };
        return copy;
      }
      return [
        ...prev,
        {
          articulo_id: art.id,
          descripcion: art.nombre,
          cantidad: 1,
          precio_unitario: art.precio_venta,
          iva: art.iva,
          descuento_pct: 0,
          subtotal: art.precio_venta,
        },
      ];
    });
  };

  const addLineaLibre = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(lineaLibre.precio);
    if (!lineaLibre.descripcion || isNaN(p) || p <= 0) return;
    setLineas((prev) => [
      ...prev,
      { articulo_id: null, descripcion: lineaLibre.descripcion, cantidad: 1, precio_unitario: p, iva: 10, descuento_pct: 0, subtotal: p },
    ]);
    setLineaLibre({ descripcion: '', precio: '' });
  };

  const total = Math.round(lineas.reduce((s, l) => s + l.subtotal, 0) * 100) / 100;
  const entregadoNum = efectivoEntregado ? Number(efectivoEntregado) : total;
  const cambio = Math.max(0, Math.round((entregadoNum - total) * 100) / 100);

  const emitirVenta = async (refPasarela = '') => {
    if (!lineas.length) return showToast('No hay líneas en el TPV', 'err');
    if (!serieId) return showToast('Selecciona una serie de documento', 'err');
    const cli = clientes.find((c) => c.id === clienteId);

    try {
      const doc = await api.post<DocumentoVenta>('/ventas', {
        serie_id: serieId,
        tipo: tipoDoc,
        comanda_id: comandaId,
        cliente_id: cli?.id || null,
        cliente_nombre: cli?.nombre || 'Cliente Contado',
        cliente_nif: cli?.nif || '',
        empleado_id: empleado?.id || null,
        empleado_nombre: empleado?.nombre || '',
        metodo_pago: metodoPago,
        transaccion_pasarela: refPasarela,
        efectivo_entregado: metodoPago === 'efectivo' ? entregadoNum : total,
        cambio: metodoPago === 'efectivo' ? cambio : 0,
        lineas,
      });
      showToast(`${tipoDoc === 'TICKET' ? 'Ticket' : 'Factura'} ${doc.numero_completo} emitido`);
      setLineas([]);
      setComandaId(null);
      setEfectivoEntregado('');
      setDocImprimir(doc);
      await cargar();
      refreshGlobal();
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const handleCobrar = () => {
    if (!lineas.length) return showToast('Añade artículos antes de cobrar', 'err');
    if (metodoPago === 'tarjeta') {
      setPasarelaOpen(true);
    } else {
      emitirVenta();
    }
  };

  const filtrados = famActiva === 0 ? articulos : articulos.filter((a) => a.familia_id === famActiva);
  const seriesDisponibles = series.filter((s) => s.tipo === tipoDoc);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto">
      <div className="grid lg:grid-cols-12 gap-5">
        {/* Izquierda: Comandas abiertas + Catálogo TPV */}
        <div className="lg:col-span-7 space-y-4">
          {comandas.length > 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3">
              <div className="text-xs font-bold text-slate-400 mb-2">Comandas abiertas listas para cobrar / ampliar:</div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar">
                {comandas.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => cargarComanda(c)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 border ${
                      comandaId === c.id ? 'bg-orange-600 border-orange-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-200'
                    }`}
                  >
                    {c.mesa_nombre} ({c.codigo})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            <button onClick={() => setFamActiva(0)} className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 border ${famActiva === 0 ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>
              Todos
            </button>
            {familias.map((f) => (
              <button key={f.id} onClick={() => setFamActiva(f.id)} className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 border ${famActiva === f.id ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>
                {f.nombre}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {filtrados.map((art) => (
              <button
                key={art.id}
                onClick={() => addArticulo(art)}
                className="bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-orange-500/60 rounded-xl p-3 text-left transition"
              >
                <div className="font-semibold text-sm text-white line-clamp-2">{art.nombre}</div>
                <div className="text-orange-400 font-black text-sm mt-2">{art.precio_venta.toFixed(2)} €</div>
              </button>
            ))}
          </div>

          {/* Línea libre rápida en el momento de la venta */}
          <form onSubmit={addLineaLibre} className="bg-slate-900 border border-slate-800 rounded-2xl p-3 flex flex-wrap gap-2">
            <input
              value={lineaLibre.descripcion}
              onChange={(e) => setLineaLibre({ ...lineaLibre, descripcion: e.target.value })}
              placeholder="Añadir línea libre / concepto rápido..."
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <input
              type="number"
              step="0.01"
              value={lineaLibre.precio}
              onChange={(e) => setLineaLibre({ ...lineaLibre, precio: e.target.value })}
              placeholder="Precio €"
              className="w-24 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
            />
            <button type="submit" className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1">
              <Plus className="w-4 h-4" /> Añadir
            </button>
          </form>
        </div>

        {/* Derecha: Ticket / Factura y Cobro */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setTipoDoc('TICKET')}
                className={`py-2 rounded-xl text-xs font-bold border ${tipoDoc === 'TICKET' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}
              >
                Ticket Simplificado
              </button>
              <button
                onClick={() => setTipoDoc('FACTURA_VENTA')}
                className={`py-2 rounded-xl text-xs font-bold border ${tipoDoc === 'FACTURA_VENTA' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}
              >
                Factura Servicios
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] text-slate-400">Serie Documento</label>
                <select value={serieId} onChange={(e) => setSerieId(Number(e.target.value))} className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                  {seriesDisponibles.map((s) => (
                    <option key={s.id} value={s.id}>{s.prefijo} ({s.descripcion})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Cliente</label>
                <select value={clienteId} onChange={(e) => setClienteId(Number(e.target.value))} className="w-full mt-1 px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                  <option value={0}>Cliente Contado</option>
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre} ({c.nif})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border-t border-b border-slate-800 py-2 max-h-60 overflow-y-auto space-y-1.5">
              {lineas.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">TPV vacío. Añade consumiciones o carga una mesa.</p>
              ) : (
                lineas.map((l, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs bg-slate-950 px-2.5 py-2 rounded-xl border border-slate-800">
                    <div className="min-w-0 flex-1 pr-2">
                      <div className="font-semibold text-white truncate">{l.descripcion}</div>
                      <div className="text-slate-400">{l.cantidad} x {l.precio_unitario.toFixed(2)} €</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{l.subtotal.toFixed(2)} €</span>
                      <button onClick={() => setLineas((p) => p.filter((_, i) => i !== idx))} className="text-red-400"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-end">
              <span className="text-sm text-slate-400">TOTAL A COBRAR</span>
              <span className="text-3xl font-black text-emerald-400">{total.toFixed(2)} €</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => setMetodoPago('efectivo')} className={`flex flex-col items-center py-2.5 rounded-xl border text-xs font-bold ${metodoPago === 'efectivo' ? 'bg-emerald-600 border-emerald-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                <Banknote className="w-4 h-4 mb-1" /> Efectivo
              </button>
              <button onClick={() => setMetodoPago('tarjeta')} className={`flex flex-col items-center py-2.5 rounded-xl border text-xs font-bold ${metodoPago === 'tarjeta' ? 'bg-blue-600 border-blue-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                <CreditCard className="w-4 h-4 mb-1" /> Tarjeta
              </button>
              <button onClick={() => setMetodoPago('bizum')} className={`flex flex-col items-center py-2.5 rounded-xl border text-xs font-bold ${metodoPago === 'bizum' ? 'bg-cyan-600 border-cyan-400 text-white' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                <Smartphone className="w-4 h-4 mb-1" /> Bizum
              </button>
            </div>

            {metodoPago === 'efectivo' && total > 0 && (
              <div className="flex items-center gap-3 bg-slate-950 p-2.5 rounded-xl border border-slate-800">
                <div className="flex-1">
                  <label className="text-[11px] text-slate-400">Entregado €</label>
                  <input
                    type="number"
                    step="0.01"
                    value={efectivoEntregado}
                    onChange={(e) => setEfectivoEntregado(e.target.value)}
                    placeholder={total.toFixed(2)}
                    className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-sm text-white"
                  />
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">Cambio</div>
                  <div className="text-base font-bold text-amber-400">{cambio.toFixed(2)} €</div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={handleCobrar}
                className="sm:col-span-2 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm shadow-lg shadow-emerald-600/20"
              >
                {metodoPago === 'tarjeta' ? 'Pasarela Tarjeta y Cobrar' : `Cobrar e Imprimir ${tipoDoc === 'TICKET' ? 'Ticket' : 'Factura'}`}
              </button>
              <button
                type="button"
                disabled={!lineas.length}
                onClick={() => setDividirOpen(true)}
                className="py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-700"
              >
                <Split className="w-4 h-4 text-orange-400" /> Dividir Cuenta
              </button>
            </div>
          </div>
        </div>
      </div>

      {pasarelaOpen && (
        <PaymentGatewayModal
          importe={total}
          onClose={() => setPasarelaOpen(false)}
          onSuccess={(ref) => {
            setPasarelaOpen(false);
            emitirVenta(ref);
          }}
        />
      )}

      {dividirOpen && (
        <DividirCuentaModal
          comandaId={comandaId}
          comandaCodigo={comandas.find((c) => c.id === comandaId)?.codigo}
          lineas={lineas}
          clientes={clientes}
          series={series}
          onClienteCreado={cargar}
          onDone={async () => {
            setLineas([]);
            setComandaId(null);
            await cargar();
            refreshGlobal();
          }}
          onClose={() => setDividirOpen(false)}
        />
      )}

      {docImprimir && <PrintModal doc={docImprimir} onClose={() => setDocImprimir(null)} />}
    </div>
  );
};
