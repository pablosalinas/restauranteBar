import React from 'react';
import { Printer, X } from 'lucide-react';
import { DocumentoVenta } from '../types';
import { useApp } from '../context/AppContext';

interface Props {
  doc: DocumentoVenta;
  onClose: () => void;
}

export const PrintModal: React.FC<Props> = ({ doc, onClose }) => {
  const { config, soloConsulta } = useApp();
  const isFactura = doc.tipo === 'FACTURA_VENTA';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl">
        <div className="p-4 border-b border-slate-800 flex justify-between items-center no-print">
          <h3 className="font-bold text-white">
            Vista Previa de {isFactura ? 'Factura' : 'Ticket'} — {doc.numero_completo}
          </h3>
          <div className="flex items-center gap-2">
            {soloConsulta ? (
              <span className="text-xs text-red-400 font-bold">Demo finalizada: impresión deshabilitada</span>
            ) : (
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm"
              >
                <Printer className="w-4 h-4" /> Imprimir
              </button>
            )}
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="p-6 bg-slate-800 flex justify-center">
          <div
            id="print-area"
            className={`bg-white text-black p-6 shadow-md ${isFactura ? 'w-full max-w-lg text-xs' : 'w-[300px] font-mono text-xs'}`}
          >
            <div className="text-center border-b border-dashed border-gray-400 pb-3 mb-3">
              {config?.logo_url && (
                <img src={config.logo_url} alt="Logo" className="h-12 mx-auto mb-1.5 object-contain" />
              )}
              <div className="font-bold text-base uppercase">{config?.nombre_local || 'Restaurante y Bar'}</div>
              {config?.nombre_fiscal && (
                <div className="text-[11px] font-semibold">{config.nombre_fiscal}</div>
              )}
              <div>CIF: {config?.cif}</div>
              <div>{config?.direccion}</div>
              <div>Tel: {config?.telefono}</div>
              {config?.eslogan && <div className="italic text-[10px] mt-1">"{config.eslogan}"</div>}
            </div>

            <div className="mb-3 space-y-0.5">
              <div className="flex justify-between font-bold">
                <span>{isFactura ? 'FACTURA:' : 'TICKET:'}</span>
                <span>{doc.numero_completo}</span>
              </div>
              <div className="flex justify-between">
                <span>Fecha emisión:</span>
                <span>{doc.fecha}</span>
              </div>
              {config?.mostrar_fechas_comanda_ticket !== '0' && doc.fecha_inicio_comanda && (
                <>
                  <div className="flex justify-between text-[10px]">
                    <span>Inicio comanda:</span>
                    <span>{doc.fecha_inicio_comanda}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span>Fin / Cobro:</span>
                    <span>{doc.fecha_fin_comanda || doc.fecha}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span>Cliente:</span>
                <span>{doc.cliente_nombre} {doc.cliente_nif ? `(${doc.cliente_nif})` : ''}</span>
              </div>
              {config?.mostrar_camarero_ticket !== '0' && (doc.camarero_inicial || doc.empleado_nombre) && (
                <div className="flex justify-between">
                  <span>Camarero inicial:</span>
                  <span>{doc.camarero_inicial || doc.empleado_nombre}</span>
                </div>
              )}
            </div>

            <table className="w-full border-t border-b border-dashed border-gray-400 py-2 mb-3">
              <thead>
                <tr className="text-left border-b border-gray-300">
                  <th className="py-1">Cant</th>
                  <th className="py-1">Descripción</th>
                  <th className="py-1 text-right">Importe</th>
                </tr>
              </thead>
              <tbody>
                {(doc.lineas || []).map((l, idx) => (
                  <tr key={idx}>
                    <td className="py-1 align-top">{l.cantidad}</td>
                    <td className="py-1">
                      {l.descripcion}
                      {l.descuento_pct > 0 && <span className="block text-[10px]">Dto {l.descuento_pct}%</span>}
                    </td>
                    <td className="py-1 text-right align-top">{l.subtotal.toFixed(2)} €</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 text-right">
              <div className="flex justify-between">
                <span>Base Imponible:</span>
                <span>{doc.base_imponible.toFixed(2)} €</span>
              </div>
              <div className="flex justify-between">
                <span>IVA:</span>
                <span>{doc.total_iva.toFixed(2)} €</span>
              </div>
              <div className="flex justify-between font-bold text-base border-t border-gray-400 pt-1">
                <span>TOTAL:</span>
                <span>{doc.total.toFixed(2)} €</span>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-dashed border-gray-400 space-y-0.5">
              <div className="flex justify-between">
                <span>Forma de pago:</span>
                <span className="uppercase font-bold">{doc.metodo_pago}</span>
              </div>
              {doc.metodo_pago === 'efectivo' && (
                <>
                  <div className="flex justify-between"><span>Entregado:</span><span>{doc.efectivo_entregado.toFixed(2)} €</span></div>
                  <div className="flex justify-between"><span>Cambio:</span><span>{doc.cambio.toFixed(2)} €</span></div>
                </>
              )}
              {doc.transaccion_pasarela && (
                <div className="text-[10px]">Ref. Pasarela: {doc.transaccion_pasarela}</div>
              )}
            </div>

            {doc.verifactu_estado && doc.verifactu_estado !== 'no_aplica' && (
              <div className="mt-3 pt-2 border-t border-dashed border-gray-400 text-center space-y-1">
                <div className="font-bold text-[10px]">QR VERI*FACTU — AEAT</div>
                {doc.verifactu_qr_url && (
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(doc.verifactu_qr_url)}`}
                    alt="QR VERI*FACTU"
                    className="w-20 h-20 mx-auto border border-gray-300"
                  />
                )}
                <div className="text-[9px] break-all text-gray-700">
                  Huella: {doc.verifactu_hash?.slice(0, 20)}...
                </div>
                <div className="text-[9px] font-semibold">
                  {doc.verifactu_estado === 'aceptado'
                    ? `Factura verificable AEAT (CSV: ${doc.verifactu_csv})`
                    : 'Factura verificable en sede electrónica AEAT (VERI*FACTU)'}
                </div>
              </div>
            )}

            <div className="text-center mt-4 pt-2 border-t border-dashed border-gray-400 text-[11px] space-y-1.5">
              <div>{config?.pie_ticket || '¡Gracias por su visita!'}</div>
              {config?.texto_proteccion_datos && (
                <div className="text-[9px] text-gray-600 leading-tight">{config.texto_proteccion_datos}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
