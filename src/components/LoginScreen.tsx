import React, { useEffect, useState } from 'react';
import { Lock, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { api } from '../services/api';
import { Empleado } from '../types';
import { useApp } from '../context/AppContext';

interface CaptchaData {
  a: number;
  b: number;
  ts: number;
  token: string;
}

export const LoginScreen: React.FC<{ onClienteWeb?: () => void }> = ({ onClienteWeb }) => {
  const { setEmpleado, config, showToast } = useApp();
  const [identificador, setIdentificador] = useState('');
  const [pin, setPin] = useState('');
  const [captcha, setCaptcha] = useState<CaptchaData | null>(null);
  const [captchaResp, setCaptchaResp] = useState('');
  const [loading, setLoading] = useState(false);

  const cargarCaptcha = async () => {
    try {
      const c = await api.get<CaptchaData>('/auth/captcha');
      setCaptcha(c);
      setCaptchaResp('');
    } catch {
      // Fallback visual si API está arrancando
    }
  };

  useEffect(() => {
    cargarCaptcha();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captcha) return showToast('Cargando captcha de seguridad...', 'err');
    if (Number(captchaResp) !== captcha.a + captcha.b) {
      showToast('La suma de verificación (captcha) no es correcta', 'err');
      cargarCaptcha();
      return;
    }
    setLoading(true);
    try {
      const emp = await api.post<Empleado>('/empleados/login', {
        identificador,
        pin,
        captcha_a: captcha.a,
        captcha_b: captcha.b,
        captcha_ts: captcha.ts,
        captcha_token: captcha.token,
        captcha_respuesta: captchaResp,
      });
      setEmpleado(emp);
      showToast(`Bienvenido/a, ${emp.nombre} (${emp.rol})`);
    } catch (err: any) {
      showToast(err.message || 'Credenciales incorrectas', 'err');
      cargarCaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl space-y-5">
        <div className="text-center space-y-2">
          <img
            src={config?.logo_url || './logo-moratalla-restaurante.jpg'}
            alt="moratalla-murcia.com Restaurante y Bar"
            className="w-24 h-24 rounded-2xl mx-auto object-cover shadow-lg border border-orange-500/40"
          />
          <h1 className="text-lg font-bold text-white">{config?.nombre_local || 'Restaurante y Bar Moratalla'}</h1>
          <p className="text-xs text-slate-400">
            Acceso restringido. Identifícate con tus credenciales de usuario.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Usuario, Email o Teléfono (opcional si usas PIN único)</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                placeholder="Ej. Dueño (Superusuario) o teléfono"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:border-orange-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">PIN / Contraseña de Acceso</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                required
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Introduce tu contraseña o PIN"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm tracking-widest text-white focus:border-orange-500 outline-none"
                autoFocus
              />
            </div>
          </div>

          {/* Captcha Anti-Bots (Suma de 2 números de 1 dígito) */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300 font-semibold">Verificación anti-robot (Captcha)</span>
              <button type="button" onClick={cargarCaptcha} className="text-xs text-orange-400 hover:text-orange-300 flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5" /> Cambiar
              </button>
            </div>
            <div className="flex items-center gap-3">
              <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-orange-500/40 font-mono text-base font-black text-orange-400 tracking-wider select-none">
                {captcha ? `${captcha.a} + ${captcha.b} = ?` : '...'}
              </div>
              <input
                required
                type="number"
                inputMode="numeric"
                value={captchaResp}
                onChange={(e) => setCaptchaResp(e.target.value)}
                placeholder="Resultado"
                className="flex-1 px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm font-bold text-white focus:border-orange-500 outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white font-bold text-sm shadow-lg shadow-orange-600/20 flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            {loading ? 'Verificando...' : 'Iniciar Sesión'}
          </button>
        </form>

        <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-[11px] text-slate-400 space-y-1">
          <div className="font-semibold text-slate-300">Credenciales demo (contraseñas encriptadas en BD):</div>
          <div>Superusuario (Dueño): PIN <b className="text-orange-400">9999</b> · Admin: <b className="text-white">1234</b></div>
          <div>Camarero: <b className="text-white">1111</b> · Cocina: <b className="text-white">2222</b> · Barra: <b className="text-white">3333</b></div>
        </div>

        {onClienteWeb && (
          <button
            type="button"
            onClick={onClienteWeb}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
          >
            Acceso Clientes — Carta Digital y Pedidos Web
          </button>
        )}
      </div>
    </div>
  );
};
