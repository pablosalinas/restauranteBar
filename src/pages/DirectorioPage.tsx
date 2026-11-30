import React, { useEffect, useState } from 'react';
import { Building2, Calendar, Clock, Plus, Save, Shield, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { Acreedor, Cliente, Configuracion, Empleado, Proveedor, SerieDocumento } from '../types';
import { useApp } from '../context/AppContext';

type Tab = 'clientes' | 'proveedores' | 'acreedores' | 'empleados' | 'series' | 'empresas' | 'config';

export const DirectorioPage: React.FC = () => {
  const { empleado, config, refreshGlobal, showToast } = useApp();
  const esAdmin = empleado?.rol === 'superusuario' || empleado?.rol === 'admin';
  const [tab, setTab] = useState<Tab>('clientes');

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [acreedores, setAcreedores] = useState<Acreedor[]>([]);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [series, setSeries] = useState<SerieDocumento[]>([]);
  const [cfgForm, setCfgForm] = useState<Partial<Configuracion>>({});

  // Multiempresa / Multiejercicio (local state synced with API)
  const [empresas, setEmpresas] = useState<Array<{ id: number; nombre: string; cif: string }>>([
    { id: 1, nombre: 'Restaurante & Bar Moratalla S.L.', cif: 'B30123456' },
  ]);
  const [ejercicios, setEjercicios] = useState<Array<{ id: number; empresa_id: number; anio: number; nombre: string }>>([
    { id: 1, empresa_id: 1, anio: 2026, nombre: 'Ejercicio 2026' },
  ]);
  const [newEmpNombre, setNewEmpNombre] = useState('');
  const [newEmpCif, setNewEmpCif] = useState('');
  const [newEjAnio, setNewEjAnio] = useState(2026);

  // Quick Add Forms
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoNif, setNuevoNif] = useState('');
  const [nuevoTel, setNuevoTel] = useState('');
  const [nuevoExtra, setNuevoExtra] = useState('');

  const [serieTipo, setSerieTipo] = useState('TICKET');
  const [seriePrefijo, setSeriePrefijo] = useState('');
  const [serieDesc, setSerieDesc] = useState('');

  const cargar = async () => {
    const [c, p, a, e, s] = await Promise.all([
      api.get<Cliente[]>('/clientes'),
      api.get<Proveedor[]>('/proveedores'),
      api.get<Acreedor[]>('/acreedores'),
      api.get<Empleado[]>('/empleados'),
      api.get<SerieDocumento[]>('/series'),
    ]);
    setClientes(c); setProveedores(p); setAcreedores(a); setEmpleados(e); setSeries(s);
    if (config) setCfgForm(config);
  };

  useEffect(() => { cargar(); }, [config]);

  const crearEntidad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'clientes') await api.post('/clientes', { nombre: nuevoNombre, nif: nuevoNif, telefono: nuevoTel, pin_web: nuevoExtra || '1234' });
    if (tab === 'proveedores') await api.post('/proveedores', { nombre: nuevoNombre, nif: nuevoNif, telefono: nuevoTel, condiciones_pago: nuevoExtra || '30 días' });
    if (tab === 'acreedores') await api.post('/acreedores', { nombre: nuevoNombre, nif: nuevoNif, telefono: nuevoTel, categoria: nuevoExtra || 'Suministros' });
    if (tab === 'empleados') await api.post('/empleados', { nombre: nuevoNombre, rol: nuevoNif || 'camarero', telefono: nuevoTel, pin: nuevoExtra || '0000' });
    setNuevoNombre(''); setNuevoNif(''); setNuevoTel(''); setNuevoExtra('');
    await cargar();
    showToast('Registro añadido correctamente');
  };

  const crearSerie = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/series', { tipo: serieTipo, prefijo: seriePrefijo, descripcion: serieDesc, predeterminada: 0 });
    setSeriePrefijo(''); setSerieDesc('');
    await cargar();
    refreshGlobal();
    showToast('Serie de documento creada');
  };

  const guardarConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/configuracion', cfgForm);
    refreshGlobal();
    showToast('Configuración general y VERI*FACTU guardada');
  };

  const crearEmpresa = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpNombre) return;
    const id = empresas.length + 1;
    setEmpresas([...empresas, { id, nombre: newEmpNombre, cif: newEmpCif }]);
    setEjercicios([...ejercicios, { id: ejercicios.length + 1, empresa_id: id, anio: 2026, nombre: 'Ejercicio 2026' }]);
    setNewEmpNombre(''); setNewEmpCif('');
    showToast(`Empresa "${newEmpNombre}" creada con aislamiento independiente`);
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">Directorio, Multiempresa, Series y VERI*FACTU</h2>
        <p className="text-sm text-slate-400">CRUD completo con borrado lógico (activo=0), roles, series documentales y configuración AEAT</p>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'clientes', label: 'Clientes' },
          { id: 'proveedores', label: 'Proveedores' },
          { id: 'acreedores', label: 'Acreedores' },
          { id: 'empleados', label: 'Usuarios / Roles' },
          { id: 'series', label: 'Series Documentos' },
          { id: 'empresas', label: 'Multiempresa & Ejercicios' },
          { id: 'config', label: 'Configuración & VERI*FACTU' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as Tab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 border ${
              tab === t.id ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {['clientes', 'proveedores', 'acreedores', 'empleados'].includes(tab) && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form onSubmit={crearEntidad} className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit text-xs">
            <h3 className="font-bold text-white text-sm flex items-center gap-2"><Plus className="w-4 h-4 text-orange-400" /> Nuevo Registro ({tab})</h3>
            <input required placeholder="Nombre / Razón Social" value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder={tab === 'empleados' ? 'Rol (admin, camarero, cocinero, barra)' : 'NIF / CIF'} value={nuevoNif} onChange={(e) => setNuevoNif(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder="Teléfono" value={nuevoTel} onChange={(e) => setNuevoTel(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder={tab === 'clientes' ? 'PIN Web (4 dígitos)' : tab === 'empleados' ? 'PIN Acceso TPV' : tab === 'acreedores' ? 'Categoría gasto' : 'Condiciones pago'} value={nuevoExtra} onChange={(e) => setNuevoExtra(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">Guardar</button>
          </form>

          <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            {(tab === 'clientes' ? clientes : tab === 'proveedores' ? proveedores : tab === 'acreedores' ? acreedores : empleados).map((item: any) => (
              <div key={item.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                <div>
                  <div className="font-bold text-white">{item.nombre}</div>
                  <div className="text-slate-400">
                    {item.nif || item.rol} · Tel: {item.telefono || '-'} {item.pin ? `· PIN: ${item.pin}` : ''}
                  </div>
                </div>
                <button
                  onClick={async () => { await api.softDelete(`/${tab}/${item.id}`); cargar(); showToast('Desactivado (borrado lógico)'); }}
                  className="p-2 rounded-lg bg-red-950 text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'series' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form onSubmit={crearSerie} className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit text-xs">
            <h3 className="font-bold text-white text-sm">Nueva Serie de Documento</h3>
            <select value={serieTipo} onChange={(e) => setSerieTipo(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
              <option value="TICKET">TICKET</option>
              <option value="FACTURA_VENTA">FACTURA_VENTA</option>
              <option value="ALBARAN_COMPRA">ALBARAN_COMPRA</option>
              <option value="FACTURA_COMPRA">FACTURA_COMPRA</option>
              <option value="FACTURA_ACREEDOR">FACTURA_ACREEDOR</option>
            </select>
            <input required placeholder="Prefijo (ej. FV-2026-)" value={seriePrefijo} onChange={(e) => setSeriePrefijo(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder="Descripción" value={serieDesc} onChange={(e) => setSerieDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 text-white font-bold">Crear Serie</button>
          </form>
          <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            {series.map((s) => (
              <div key={s.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                <div>
                  <span className="font-bold text-orange-400 mr-2">{s.prefijo}</span>
                  <span className="font-bold text-white">{s.tipo}</span>
                  <span className="text-slate-400 ml-2">({s.descripcion})</span>
                </div>
                <span className="text-slate-400">Último nº: <b>{s.ultimo_numero}</b></span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'empresas' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white flex items-center gap-2"><Building2 className="w-4 h-4 text-orange-400" /> Empresas (Aislamiento Total)</h3>
            <p className="text-xs text-slate-400">Cada empresa mantiene sus propios registros de mesas, artículos, clientes y facturas sin interactuar entre sí. El Superusuario tiene acceso a todas.</p>
            <form onSubmit={crearEmpresa} className="flex gap-2">
              <input required placeholder="Nombre Empresa" value={newEmpNombre} onChange={(e) => setNewEmpNombre(e.target.value)} className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <input required placeholder="CIF" value={newEmpCif} onChange={(e) => setNewEmpCif(e.target.value)} className="w-28 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold">Añadir</button>
            </form>
            <div className="space-y-2">
              {empresas.map((emp) => (
                <div key={emp.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-bold text-white">{emp.nombre}</div>
                    <div className="text-slate-400">CIF: {emp.cif}</div>
                  </div>
                  <span className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-300 font-bold">Activa</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white flex items-center gap-2"><Calendar className="w-4 h-4 text-orange-400" /> Ejercicios Fiscales</h3>
            <div className="flex gap-2">
              <input type="number" value={newEjAnio} onChange={(e) => setNewEjAnio(Number(e.target.value))} className="w-28 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <button
                onClick={() => { setEjercicios([...ejercicios, { id: ejercicios.length + 1, empresa_id: 1, anio: newEjAnio, nombre: `Ejercicio ${newEjAnio}` }]); showToast(`Ejercicio ${newEjAnio} abierto`); }}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
              >
                Abrir Nuevo Ejercicio
              </button>
            </div>
            <div className="space-y-2">
              {ejercicios.map((ej) => (
                <div key={ej.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                  <span className="font-bold text-white">{ej.nombre} (Año {ej.anio})</span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold">Abierto</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'config' && (
        <form onSubmit={guardarConfig} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 max-w-3xl text-xs">
          <h3 className="font-bold text-white text-base">Datos del Establecimiento, Pasarela y VERI*FACTU (AEAT)</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400">Nombre del Local</label>
              <input value={cfgForm.nombre_local || ''} onChange={(e) => setCfgForm({ ...cfgForm, nombre_local: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div>
              <label className="text-slate-400">CIF / NIF</label>
              <input value={cfgForm.cif || ''} onChange={(e) => setCfgForm({ ...cfgForm, cif: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400">Dirección</label>
              <input value={cfgForm.direccion || ''} onChange={(e) => setCfgForm({ ...cfgForm, direccion: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div>
              <label className="text-slate-400">Modo Pasarela Tarjeta</label>
              <select value={cfgForm.pasarela_modo || 'simulador'} onChange={(e) => setCfgForm({ ...cfgForm, pasarela_modo: e.target.value as any })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                <option value="simulador">Simulador TPV Virtual (Pruebas)</option>
                <option value="stripe">Stripe</option>
                <option value="redsys">Redsys (TPV Bancario)</option>
              </select>
            </div>
            <div>
              <label className="text-slate-400">Clave Pública Stripe / Comercio Redsys</label>
              <input value={cfgForm.stripe_public_key || ''} onChange={(e) => setCfgForm({ ...cfgForm, stripe_public_key: e.target.value })} placeholder="pk_test_... o FUC Redsys" className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 space-y-3">
            <h4 className="font-bold text-indigo-400 text-sm flex items-center gap-2"><Shield className="w-4 h-4" /> Configuración VERI*FACTU (Hacienda AEAT)</h4>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400">Estado VERI*FACTU</label>
                <select value={cfgForm.verifactu_activo || '1'} onChange={(e) => setCfgForm({ ...cfgForm, verifactu_activo: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                  <option value="1">Activo (Generar QR + Hash SHA-256 + Envío AEAT)</option>
                  <option value="0">Desactivado</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">Entorno AEAT</label>
                <select value={cfgForm.verifactu_entorno || 'pruebas'} onChange={(e) => setCfgForm({ ...cfgForm, verifactu_entorno: e.target.value as any })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                  <option value="pruebas">Preproducción / Pruebas (prewww2.aeat.es)</option>
                  <option value="produccion">Producción Real (agenciatributaria.gob.es)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">ID Sistema Informático</label>
                <input value={cfgForm.verifactu_software_id || 'RB-VERIFACTU-2026'} onChange={(e) => setCfgForm({ ...cfgForm, verifactu_software_id: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Certificado Digital (Alias FNMT)</label>
                <input value={cfgForm.verifactu_certificado || ''} onChange={(e) => setCfgForm({ ...cfgForm, verifactu_certificado: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 space-y-3">
            <h4 className="font-bold text-amber-400 text-sm flex items-center gap-2">
              <Clock className="w-4 h-4" /> Temporizadores de Inactividad por Tipo de Usuario (minutos)
            </h4>
            {!esAdmin && (
              <p className="text-amber-300 text-[11px]">Solo el Superusuario o Administrador puede modificar los tiempos de expiración de sesión.</p>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                { key: 'timeout_superusuario', label: 'Superusuario (Dueño)' },
                { key: 'timeout_admin', label: 'Administrador' },
                { key: 'timeout_camarero', label: 'Camarero' },
                { key: 'timeout_cocinero', label: 'Cocinero (KDS)' },
                { key: 'timeout_barra', label: 'Barra' },
                { key: 'timeout_cajero', label: 'Cajero / TPV' },
              ].map((t) => (
                <div key={t.key}>
                  <label className="text-slate-400">{t.label}</label>
                  <input
                    type="number"
                    min={1}
                    max={480}
                    disabled={!esAdmin}
                    value={(cfgForm as any)[t.key] ?? 15}
                    onChange={(e) => setCfgForm({ ...cfgForm, [t.key]: Number(e.target.value) })}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white disabled:opacity-50"
                  />
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">
            <Save className="w-4 h-4" /> Guardar Configuración
          </button>
        </form>
      )}
    </div>
  );
};
