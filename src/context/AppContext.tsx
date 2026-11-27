import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';
import { Configuracion, DashboardResumen, Empleado, SerieDocumento } from '../types';

interface AppContextType {
  empleado: Empleado | null;
  setEmpleado: (e: Empleado | null) => void;
  config: Configuracion | null;
  series: SerieDocumento[];
  resumen: DashboardResumen | null;
  refreshGlobal: () => Promise<void>;
  toast: { msg: string; type: 'ok' | 'err' } | null;
  showToast: (msg: string, type?: 'ok' | 'err') => void;
}

const AppContext = createContext<AppContextType | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [empleado, setEmpleado] = useState<Empleado | null>(() => {
    const saved = localStorage.getItem('rb_empleado');
    return saved ? JSON.parse(saved) : { id: 1, nombre: 'Pablo (Admin)', rol: 'admin', pin: '1234', telefono: '', email: '', activo: 1 };
  });
  const [config, setConfig] = useState<Configuracion | null>(null);
  const [series, setSeries] = useState<SerieDocumento[]>([]);
  const [resumen, setResumen] = useState<DashboardResumen | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);

  const showToast = useCallback((msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const updateEmpleado = (e: Empleado | null) => {
    setEmpleado(e);
    if (e) localStorage.setItem('rb_empleado', JSON.stringify(e));
    else localStorage.removeItem('rb_empleado');
  };

  const refreshGlobal = useCallback(async () => {
    try {
      const [cfg, ser, res] = await Promise.all([
        api.get<Configuracion>('/configuracion'),
        api.get<SerieDocumento[]>('/series'),
        api.get<DashboardResumen>('/dashboard'),
      ]);
      setConfig(cfg);
      setSeries(ser);
      setResumen(res);
    } catch {
      // Silencioso en polling
    }
  }, []);

  useEffect(() => {
    refreshGlobal();
    const t = setInterval(refreshGlobal, 8000);
    return () => clearInterval(t);
  }, [refreshGlobal]);

  return (
    <AppContext.Provider value={{ empleado, setEmpleado: updateEmpleado, config, series, resumen, refreshGlobal, toast, showToast }}>
      {children}
      {toast && (
        <div className={`fixed bottom-20 md:bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-2xl font-medium text-sm border transition-all ${
          toast.type === 'err' ? 'bg-red-950/95 border-red-500 text-red-100' : 'bg-emerald-950/95 border-emerald-500 text-emerald-100'
        }`}>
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
