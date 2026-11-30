import React, { useState } from 'react';
import { Lock, ShieldCheck, User } from 'lucide-react';
import { api } from '../services/api';
import { Empleado } from '../types';
import { useApp } from '../context/AppContext';

export const LoginScreen: React.FC<{ onClienteWeb?: () => void }> = ({ onClienteWeb }) => {
  const { setEmpleado, config, showToast } = useApp();
  const [identificador, setIdentificador] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const emp = await api.post<Empleado>('/empleados/login', { identificador, pin });
      setEmpleado(emp);
      showToast(`Bienvenido/a, ${emp.nombre} (${emp.rol})`);
    } catch (err: any) {
      showToast(err.message || 'Credenciales incorrectas', 'err');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <img src={config?.logo_url || './logo-moratalla-restaurante.jpg'} alt="moratalla-murcia.com Restaurante y Bar" className="w-24 h-24 rounded-2xl mx-auto object-cover shadow-lg border border-orange-500/40" />
          <h1 className="text-lg font-bold text-white">{config?.nombre_local || 'Restaurante y Bar Moratalla'}</h1>
          <p className="text-xs text-slate-400">
            Acceso restringido. Identifícate con tus credenciales de usuario.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Usuario, Email o Teléfono (opcional si usas PIN único)</label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                placeholder="Ej. Pablo (Admin) o teléfono"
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
                placeholder="Introduce tu PIN"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm tracking-widest text-white focus:border-orange-500 outline-none"
                autoFocus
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
          <div className="font-semibold text-slate-300">Credenciales demo:</div>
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
