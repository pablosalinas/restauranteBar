import React, { useState } from 'react';
import { CreditCard, Lock, ShieldCheck, X } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';

interface Props {
  importe: number;
  onSuccess: (ref: string, info: string) => void;
  onClose: () => void;
}

function luhnCheck(num: string): boolean {
  const digits = num.replace(/\D/g, '');
  if (digits.length < 13) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export const PaymentGatewayModal: React.FC<Props> = ({ importe, onSuccess, onClose }) => {
  const { config, showToast } = useApp();
  const [numero, setNumero] = useState('');
  const [titular, setTitular] = useState('');
  const [caducidad, setCaducidad] = useState('');
  const [cvv, setCvv] = useState('');
  const [loading, setLoading] = useState(false);
  const [paso3ds, setPaso3ds] = useState(false);

  const formatCard = (val: string) => {
    const clean = val.replace(/\D/g, '').slice(0, 16);
    return clean.replace(/(.{4})/g, '$1 ').trim();
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = numero.replace(/\D/g, '');
    if (!luhnCheck(clean)) {
      showToast('Número de tarjeta inválido (validación Luhn)', 'err');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(caducidad) || cvv.length < 3) {
      showToast('Revisa la fecha MM/AA y el CVV', 'err');
      return;
    }
    setPaso3ds(true);
    setLoading(true);
    setTimeout(async () => {
      try {
        const res = await api.post<{ ok: boolean; referencia: string; ultimos_4: string; marca: string }>('/pasarela/cobrar', {
          numero_tarjeta: clean,
          titular: titular || 'CLIENTE',
          caducidad,
          cvv,
          importe,
          modo: config?.pasarela_modo || 'simulador',
        });
        onSuccess(res.referencia, `${res.marca} **** ${res.ultimos_4}`);
      } catch (err: any) {
        showToast(err.message, 'err');
        setPaso3ds(false);
      } finally {
        setLoading(false);
      }
    }, 900);
  };

  const fillTestCard = (num: string) => {
    setNumero(formatCard(num));
    setTitular('PABLO SALINAS');
    setCaducidad('12/28');
    setCvv('123');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 p-4 flex justify-between items-center text-white">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-sm">Pasarela de Pago Segura ({config?.pasarela_modo?.toUpperCase() || 'TPV VIRTUAL'})</h3>
              <p className="text-xs text-blue-100">Importe a cobrar: <b>{importe.toFixed(2)} €</b></p>
            </div>
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white"><X className="w-5 h-5" /></button>
        </div>

        {paso3ds ? (
          <div className="p-8 text-center space-y-4">
            <ShieldCheck className="w-14 h-14 text-emerald-400 mx-auto animate-pulse" />
            <h4 className="font-bold text-lg text-white">Verificando 3D Secure...</h4>
            <p className="text-sm text-slate-400">Autorizando operación con la entidad emisora por {importe.toFixed(2)} €</p>
          </div>
        ) : (
          <form onSubmit={handlePay} className="p-5 space-y-4">
            <div className="flex gap-2">
              <button type="button" onClick={() => fillTestCard('4532015112830366')} className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">
                Test VISA
              </button>
              <button type="button" onClick={() => fillTestCard('5425233430109903')} className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700">
                Test Mastercard
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Número de Tarjeta</label>
              <div className="relative">
                <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                <input
                  required
                  value={numero}
                  onChange={(e) => setNumero(formatCard(e.target.value))}
                  placeholder="4532 0151 1283 0366"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Titular de la Tarjeta</label>
              <input
                required
                value={titular}
                onChange={(e) => setTitular(e.target.value.toUpperCase())}
                placeholder="NOMBRE APELLIDOS"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white text-sm focus:border-blue-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Caducidad (MM/AA)</label>
                <input
                  required
                  maxLength={5}
                  value={caducidad}
                  onChange={(e) => setCaducidad(e.target.value)}
                  placeholder="12/28"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">CVV / CVC</label>
                <input
                  required
                  type="password"
                  maxLength={4}
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value.replace(/\D/g, ''))}
                  placeholder="123"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/20"
            >
              Autorizar y Cobrar {importe.toFixed(2)} €
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
