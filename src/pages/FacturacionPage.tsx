import React, { useEffect, useState } from 'react';
import { Printer, Send, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { DocumentoVenta } from '../types';
import { PrintModal } from '../components/PrintModal';
import { useApp } from '../context/AppContext';
import { puedeAccion } from '../utils/permisos';

export const FacturacionPage: React.FC = () => {
  const { empleado, showToast } = useApp();
  const puedeImprimir = puedeAccion(empleado, 'facturacion', 'imprimir');
  const [docs, setDocs] = useState<DocumentoVenta[]>([]);
  const [docImprimir, setDocImprimir] = useState<DocumentoVenta | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<'TODOS' | 'TICKET' | 'FACTURA_VENTA'>('TODOS');

  const cargar = async () => {
    const d = await api.get<DocumentoVenta[]>('/ventas');
    setDocs(d);
  };

  useEffect(() => { cargar(); }, []);

  const enviarVerifactu = async (id: number) => {
    try {
      const res = await api.post<{ verifactu_csv: string }>(`/ventas/${id}/verifactu`, {});
      showToast(`Enviado a AEAT VERI*FACTU (CSV: ${res.verifactu_csv})`);
      cargar();
    } catch (e: any) {
      showToast(e.message, 'err');
    }
  };

  const enviarTodosPendientes = async () => {
    const pendientes = docs.filter((d) => d.verifactu_estado === 'pendiente');
    if (!pendientes.length) return showToast('No hay documentos pendientes de enviar a AEAT');
    for (const p of pendientes) {
      await api.post(`/ventas/${p.id}/verifactu`, {});
    }
    showToast(`${pendientes.length} documentos enviados y aceptados en VERI*FACTU`);
    cargar();
  };

  const filtrados = filtroTipo === 'TODOS' ? docs : docs.filter((d) => d.tipo === filtroTipo);

  const hoy = new Date().toISOString().slice(0, 10);
  const docsHoy = docs.filter((d) => d.fecha.startsWith(hoy));
  const sumBy = (m: string) => docsHoy.filter((d) => d.metodo_pago === m).reduce((s, d) => s + d.total, 0);
  const totalHoy = docsHoy.reduce((s, d) => s + d.total, 0);

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Facturación, Cierre de Caja y VERI*FACTU</h2>
          <p className="text-sm text-slate-400">Tickets y Facturas con series, huella SHA-256 encadenada y envío a Hacienda (AEAT)</p>
        </div>
        <button
          onClick={enviarTodosPendientes}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm"
        >
          <ShieldCheck className="w-4 h-4" /> Enviar Pendientes a VERI*FACTU (AEAT)
        </button>
      </div>

      {/* Arqueo de Caja Hoy */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Total Caja Hoy</div>
          <div className="text-xl font-black text-emerald-400 mt-1">{totalHoy.toFixed(2)} €</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Efectivo Hoy</div>
          <div className="text-xl font-black text-white mt-1">{sumBy('efectivo').toFixed(2)} €</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Tarjeta (Pasarela)</div>
          <div className="text-xl font-black text-blue-400 mt-1">{sumBy('tarjeta').toFixed(2)} €</div>
        </div>
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs text-slate-400">Bizum Hoy</div>
          <div className="text-xl font-black text-cyan-400 mt-1">{sumBy('bizum').toFixed(2)} €</div>
        </div>
      </div>

      <div className="flex gap-2">
        {(['TODOS', 'TICKET', 'FACTURA_VENTA'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setFiltroTipo(t)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
              filtroTipo === t ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            {t === 'TODOS' ? 'Todos' : t === 'TICKET' ? 'Tickets' : 'Facturas de Venta'}
          </button>
        ))}
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3">Serie / Nº</th>
              <th className="p-3">Fecha</th>
              <th className="p-3">Cliente</th>
              <th className="p-3">Pago</th>
              <th className="p-3">Total</th>
              <th className="p-3">VERI*FACTU (AEAT)</th>
              <th className="p-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {filtrados.map((d) => (
              <tr key={d.id} className="hover:bg-slate-800/40">
                <td className="p-3 font-bold text-white">{d.numero_completo}</td>
                <td className="p-3 text-slate-400">{d.fecha}</td>
                <td className="p-3">{d.cliente_nombre}</td>
                <td className="p-3 uppercase">{d.metodo_pago}</td>
                <td className="p-3 font-bold text-emerald-400">{d.total.toFixed(2)} €</td>
                <td className="p-3">
                  {d.verifactu_estado === 'aceptado' ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                      Aceptado ({d.verifactu_csv})
                    </span>
                  ) : d.verifactu_estado === 'pendiente' ? (
                    <button
                      onClick={() => enviarVerifactu(d.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                    >
                      <Send className="w-3 h-3" /> Enviar AEAT
                    </button>
                  ) : (
                    <span className="text-slate-500">No aplica</span>
                  )}
                </td>
                <td className="p-3 text-right">
                  {puedeImprimir && (
                    <button
                      onClick={() => setDocImprimir(d)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold"
                    >
                      <Printer className="w-3.5 h-3.5" /> Imprimir
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {docImprimir && <PrintModal doc={docImprimir} onClose={() => setDocImprimir(null)} />}
    </div>
  );
};
