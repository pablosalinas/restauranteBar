import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { api } from '../services/api';
import { Configuracion, DashboardResumen, Empleado, RolEmpleado, SaasEstadoEmpresa, SerieDocumento } from '../types';

interface AppContextType {
  empleado: Empleado | null;
  setEmpleado: (e: Empleado | null) => void;
  empresaId: number;
  setEmpresaId: (id: number) => void;
  saasEstado: SaasEstadoEmpresa | null;
  soloConsulta: boolean;
  logout: (motivo?: string) => void;
  timeoutMinutos: number;
  segundosRestantes: number | null;
  config: Configuracion | null;
  series: SerieDocumento[];
  resumen: DashboardResumen | null;
  refreshGlobal: () => Promise<void>;
  toast: { msg: string; type: 'ok' | 'err' } | null;
  showToast: (msg: string, type?: 'ok' | 'err') => void;
}

const DEFAULT_TIMEOUTS: Record<RolEmpleado, number> = {
  superusuario: 30,
  web_admin: 25,
  web_usuario: 20,
  saas_admin: 20,
  saas_usuario: 15,
  admin: 20,
  camarero: 10,
  cocinero: 60,
  barra: 15,
  cajero: 10,
};

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [empleado, setEmpleadoState] = useState<Empleado | null>(() => {
    try {
      if (localStorage.getItem('rb_session_ver') !== '2') {
        localStorage.removeItem('rb_empleado');
        localStorage.removeItem('rb_last_activity');
        return null;
      }
      const saved = localStorage.getItem('rb_empleado');
      const lastAct = Number(localStorage.getItem('rb_last_activity') || '0');
      if (!saved || !lastAct) return null;
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });
  const [empresaId, setEmpresaIdState] = useState<number>(() => Number(localStorage.getItem('rb_empresa_id') || '1'));
  const [config, setConfig] = useState<Configuracion | null>(null);
  const [series, setSeries] = useState<SerieDocumento[]>([]);
  const [resumen, setResumen] = useState<DashboardResumen | null>(null);
  const [saasEstado, setSaasEstado] = useState<SaasEstadoEmpresa | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(Number(localStorage.getItem('rb_last_activity') || Date.now()));

  const showToast = useCallback((msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const getTimeoutForRole = useCallback(
    (rol?: RolEmpleado): number => {
      if (!rol) return 15;
      const key = `timeout_${rol}` as keyof Configuracion;
      const val = config ? Number(config[key]) : NaN;
      return !isNaN(val) && val > 0 ? val : DEFAULT_TIMEOUTS[rol] || 15;
    },
    [config]
  );

  const timeoutMinutos = getTimeoutForRole(empleado?.rol);

  const setEmpleado = useCallback((e: Empleado | null) => {
    setEmpleadoState(e);
    if (e) {
      const now = Date.now();
      lastActivityRef.current = now;
      localStorage.setItem('rb_session_ver', '2');
      localStorage.setItem('rb_empleado', JSON.stringify(e));
      localStorage.setItem('rb_last_activity', String(now));
    } else {
      localStorage.removeItem('rb_session_ver');
      localStorage.removeItem('rb_empleado');
      localStorage.removeItem('rb_last_activity');
      setSegundosRestantes(null);
    }
  }, []);

  const setEmpresaId = useCallback((id: number) => {
    setEmpresaIdState(id);
    localStorage.setItem('rb_empresa_id', String(id));
  }, []);

  const logout = useCallback(
    (motivo?: string) => {
      setEmpleado(null);
      if (motivo) showToast(motivo, 'err');
    },
    [setEmpleado, showToast]
  );

  const refreshGlobal = useCallback(async () => {
    try {
      const [cfg, ser, res, st] = await Promise.all([
        api.get<Configuracion>('/configuracion'),
        api.get<SerieDocumento[]>('/series'),
        api.get<DashboardResumen>('/dashboard'),
        api.get<SaasEstadoEmpresa>('/saas/estado-empresa'),
      ]);
      setConfig(cfg);
      setSeries(ser);
      setResumen(res);
      setSaasEstado(st);
    } catch {
      // Silencioso en polling
    }
  }, []);

  useEffect(() => {
    refreshGlobal();
    const t = setInterval(refreshGlobal, 8000);
    return () => clearInterval(t);
  }, [refreshGlobal]);

  // Monitor de actividad e inactividad por rol
  useEffect(() => {
    if (!empleado) return;

    const markActivity = () => {
      const now = Date.now();
      lastActivityRef.current = now;
      localStorage.setItem('rb_last_activity', String(now));
    };

    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActivity, { passive: true }));

    const timer = setInterval(() => {
      const limitMs = timeoutMinutos * 60 * 1000;
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingSec = Math.max(0, Math.ceil((limitMs - elapsed) / 1000));
      setSegundosRestantes(remainingSec);
      if (elapsed >= limitMs) {
        logout(`Sesión cerrada automáticamente tras ${timeoutMinutos} min de inactividad`);
      }
    }, 5000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      clearInterval(timer);
    };
  }, [empleado, timeoutMinutos, logout]);

  const soloConsulta = Boolean(saasEstado?.demo_expirada && empleado?.rol !== 'superusuario');

  return (
    <AppContext.Provider
      value={{
        empleado,
        setEmpleado,
        empresaId,
        setEmpresaId,
        saasEstado,
        soloConsulta,
        logout,
        timeoutMinutos,
        segundosRestantes,
        config,
        series,
        resumen,
        refreshGlobal,
        toast,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-2xl font-medium text-sm border transition-all ${
            toast.type === 'err'
              ? 'bg-red-950/95 border-red-500 text-red-100'
              : 'bg-emerald-950/95 border-emerald-500 text-emerald-100'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
};
