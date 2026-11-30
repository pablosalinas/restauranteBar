import React, { useEffect, useState } from 'react';
import { Building2, Calendar, Clock, Edit2, Plus, Save, Search, Shield, Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import {
  Acreedor, Cliente, Configuracion, Empleado, Empresa, PerfilUsuario, PermisoNodo, Proveedor, SerieDocumento,
} from '../types';
import { useApp } from '../context/AppContext';
import { createDefaultPermisos, EMPTY_PERMISO, MENU_TREE, puedeAccion, tieneAcceso } from '../utils/permisos';

type Tab = 'clientes' | 'proveedores' | 'acreedores' | 'empleados' | 'perfiles' | 'series' | 'empresas' | 'config';

const EMPTY_ENTITY = {
  nombre: '',
  nombre_fiscal: '',
  nif: '',
  direccion: '',
  codigo_postal: '',
  poblacion: '',
  provincia: '',
  pais: 'España',
  telefono: '',
  movil: '',
  email: '',
  web: '',
  apartado_correos: '',
  iban: '',
  notas: '',
  pin_web: '1234',
  puntos: 0,
  condiciones_pago: '30 días',
  categoria: 'Suministros',
  rol: 'camarero',
  perfil_id: 1,
  pin: '0000',
};

export const DirectorioPage: React.FC = () => {
  const { empleado, empresaId, setEmpresaId, config, refreshGlobal, showToast } = useApp();
  const esAdmin = empleado?.rol === 'superusuario' || empleado?.rol === 'admin';
  const [tab, setTab] = useState<Tab>('clientes');
  const [busqueda, setBusqueda] = useState('');

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [acreedores, setAcreedores] = useState<Acreedor[]>([]);
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [perfiles, setPerfiles] = useState<PerfilUsuario[]>([]);
  const [series, setSeries] = useState<SerieDocumento[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [cfgForm, setCfgForm] = useState<Partial<Configuracion>>({});

  // Modal CRUD unificado (clientes, proveedores, acreedores, empleados, empresas)
  const [editModal, setEditModal] = useState<{ tipo: Tab; data: any } | null>(null);
  const [perfilEdit, setPerfilEdit] = useState<Partial<PerfilUsuario> | null>(null);
  const [serieEdit, setSerieEdit] = useState<Partial<SerieDocumento> | null>(null);

  const [ejercicios, setEjercicios] = useState<Array<{ id: number; empresa_id: number; anio: number; nombre: string }>>([
    { id: 1, empresa_id: 1, anio: 2026, nombre: 'Ejercicio 2026' },
  ]);
  const [newEjAnio, setNewEjAnio] = useState(2026);

  const cargar = async () => {
    const [c, p, a, e, pf, s, emps] = await Promise.all([
      api.get<Cliente[]>('/clientes'),
      api.get<Proveedor[]>('/proveedores'),
      api.get<Acreedor[]>('/acreedores'),
      api.get<Empleado[]>('/empleados'),
      api.get<PerfilUsuario[]>('/perfiles'),
      api.get<SerieDocumento[]>('/series'),
      api.get<Empresa[]>('/empresas'),
    ]);
    setClientes(c);
    setProveedores(p);
    setAcreedores(a);
    setEmpleados(e);
    setPerfiles(pf);
    setSeries(s);
    setEmpresas(emps);
    if (config) setCfgForm(config);
  };

  useEffect(() => {
    cargar();
  }, [config]);

  const guardarEntidad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal) return;
    const { tipo, data } = editModal;
    const endpoint = `/${tipo}`;
    try {
      if (data.id) {
        await api.put(`${endpoint}/${data.id}`, data);
        showToast('Registro actualizado correctamente');
      } else {
        await api.post(endpoint, data);
        showToast('Registro creado correctamente');
      }
      setEditModal(null);
      await cargar();
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const guardarSerie = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serieEdit) return;
    if (serieEdit.id) await api.put(`/series/${serieEdit.id}`, serieEdit);
    else await api.post('/series', serieEdit);
    setSerieEdit(null);
    await cargar();
    refreshGlobal();
    showToast('Serie de documento guardada');
  };

  const guardarConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/configuracion', cfgForm);
    refreshGlobal();
    showToast('Configuración fiscal, VERI*FACTU y temporizadores guardada');
  };

  const listaActual: any[] =
    tab === 'clientes' ? clientes :
    tab === 'proveedores' ? proveedores :
    tab === 'acreedores' ? acreedores :
    tab === 'empleados' ? empleados : [];

  const listaFiltrada = listaActual.filter((item) => {
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return (
      (item.nombre || '').toLowerCase().includes(q) ||
      (item.nombre_fiscal || '').toLowerCase().includes(q) ||
      (item.nif || '').toLowerCase().includes(q) ||
      (item.telefono || '').includes(q) ||
      (item.movil || '').includes(q) ||
      (item.poblacion || '').toLowerCase().includes(q)
    );
  });

  const puedeInsertar = puedeAccion(empleado, `directorio.${tab}`, 'insertar');
  const puedeModificar = puedeAccion(empleado, `directorio.${tab}`, 'modificar');
  const puedeBorrar = puedeAccion(empleado, `directorio.${tab}`, 'borrar');

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">Directorio, Datos Fiscales, Perfiles y VERI*FACTU</h2>
        <p className="text-sm text-slate-400">
          CRUD completo de personas físicas/jurídicas, datos fiscales unificados, perfiles y configuración por restaurante
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'clientes', label: 'Clientes' },
          { id: 'proveedores', label: 'Proveedores' },
          { id: 'acreedores', label: 'Acreedores' },
          { id: 'empleados', label: 'Usuarios y Roles' },
          { id: 'perfiles', label: 'Perfiles de Usuario' },
          { id: 'series', label: 'Series Documentos' },
          { id: 'empresas', label: 'Multiempresa y Ejercicios' },
          { id: 'config', label: 'Configuración y VERI*FACTU' },
        ]
          .filter((t) => tieneAcceso(empleado, `directorio.${t.id}`))
          .map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id as Tab); setBusqueda(''); }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 border ${
                tab === t.id ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {/* CRUD CLIENTES / PROVEEDORES / ACREEDORES / EMPLEADOS */}
      {['clientes', 'proveedores', 'acreedores', 'empleados'].includes(tab) && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder={`Buscar en ${tab} (nombre, NIF, teléfono, población)...`}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:border-orange-500 outline-none"
              />
            </div>
            {puedeInsertar && (
              <button
                onClick={() => setEditModal({ tipo: tab, data: { ...EMPTY_ENTITY, perfil_id: perfiles[0]?.id || 1 } })}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
              >
                <Plus className="w-4 h-4" /> Nuevo {tab === 'clientes' ? 'Cliente' : tab === 'proveedores' ? 'Proveedor' : tab === 'acreedores' ? 'Acreedor' : 'Usuario / Empleado'}
              </button>
            )}
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">Nombre / Razón Social</th>
                  <th className="p-3">NIF / CIF</th>
                  <th className="p-3">Dirección y CP / Población</th>
                  <th className="p-3">Teléfonos / Email / Web</th>
                  <th className="p-3">{tab === 'empleados' ? 'Rol / Perfil / PIN' : tab === 'proveedores' ? 'Pago' : tab === 'acreedores' ? 'Categoría' : 'Web / Puntos'}</th>
                  <th className="p-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {listaFiltrada.map((item: any) => (
                  <tr key={item.id} className="hover:bg-slate-800/40">
                    <td className="p-3">
                      <div className="font-bold text-white">{item.nombre}</div>
                      {item.nombre_fiscal && item.nombre_fiscal !== item.nombre && (
                        <div className="text-[11px] text-slate-400">Fiscal: {item.nombre_fiscal}</div>
                      )}
                    </td>
                    <td className="p-3 font-mono text-slate-300">{item.nif || '-'}</td>
                    <td className="p-3 text-slate-300">
                      <div>{item.direccion || '-'}</div>
                      {(item.codigo_postal || item.poblacion || item.provincia) && (
                        <div className="text-[11px] text-slate-400">
                          {[item.codigo_postal, item.poblacion, item.provincia].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-slate-300">
                      <div>{[item.telefono, item.movil].filter(Boolean).join(' / ') || '-'}</div>
                      <div className="text-[11px] text-slate-400">{[item.email, item.web].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td className="p-3">
                      {tab === 'empleados' && (
                        <div>
                          <span className="uppercase font-bold text-orange-400">{item.rol}</span>
                          <div className="text-[11px] text-slate-400">
                            {perfiles.find((p) => p.id === Number(item.perfil_id))?.nombre || 'Sin perfil'} · PIN: {item.pin}
                          </div>
                        </div>
                      )}
                      {tab === 'clientes' && <span>PIN Web: {item.pin_web} · {item.puntos || 0} pts</span>}
                      {tab === 'proveedores' && <span>{item.condiciones_pago}</span>}
                      {tab === 'acreedores' && <span>{item.categoria}</span>}
                    </td>
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      {puedeModificar && (
                        <button
                          onClick={() => setEditModal({ tipo: tab, data: { ...EMPTY_ENTITY, ...item } })}
                          className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                          title="Editar"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {puedeBorrar && (
                        <button
                          onClick={async () => { await api.softDelete(`/${tab}/${item.id}`); cargar(); showToast('Registro desactivado (borrado lógico)'); }}
                          className="p-2 rounded-lg bg-red-950 text-red-400"
                          title="Desactivar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PERFILES DE USUARIO */}
      {tab === 'perfiles' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <p className="text-xs text-slate-400">
              Configura acceso y privilegios (Consulta, Inserción, Modificación, Borrado, Impresión). Si una opción principal no es accesible, sus submenús quedan bloqueados salvo que activen privilegios propios.
            </p>
            <button
              onClick={() => setPerfilEdit({ nombre: '', descripcion: '', permisos: createDefaultPermisos(false) })}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Nuevo Perfil
            </button>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {perfiles.map((pf) => (
              <div key={pf.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="font-bold text-white text-sm">{pf.nombre}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{pf.descripcion || 'Sin descripción'}</div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setPerfilEdit(pf)} className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white">
                    Configurar Privilegios
                  </button>
                  <button onClick={async () => { await api.softDelete(`/perfiles/${pf.id}`); cargar(); showToast('Perfil desactivado'); }} className="p-2 rounded-xl bg-red-950 text-red-400">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {perfilEdit && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (perfilEdit.id) await api.put(`/perfiles/${perfilEdit.id}`, perfilEdit);
                else await api.post('/perfiles', perfilEdit);
                setPerfilEdit(null);
                await cargar();
                showToast('Perfil y privilegios guardados');
              }}
              className="bg-slate-900 border border-orange-500/40 rounded-2xl p-5 space-y-4"
            >
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-white text-base">{perfilEdit.id ? `Editando Perfil: ${perfilEdit.nombre}` : 'Nuevo Perfil de Usuario'}</h3>
                <button type="button" onClick={() => setPerfilEdit(null)} className="text-xs text-slate-400 hover:text-white">Cerrar</button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <input required placeholder="Nombre del perfil" value={perfilEdit.nombre || ''} onChange={(e) => setPerfilEdit({ ...perfilEdit, nombre: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
                <input placeholder="Descripción" value={perfilEdit.descripcion || ''} onChange={(e) => setPerfilEdit({ ...perfilEdit, descripcion: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div className="overflow-x-auto border border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="p-2.5">Opción de Menú / Submenú</th>
                      <th className="p-2.5 text-center">Acceso</th>
                      <th className="p-2.5 text-center">Consulta</th>
                      <th className="p-2.5 text-center">Inserción</th>
                      <th className="p-2.5 text-center">Modificación</th>
                      <th className="p-2.5 text-center">Borrado</th>
                      <th className="p-2.5 text-center">Impresión</th>
                      <th className="p-2.5 text-center">Priv. Propios</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {MENU_TREE.map((menu) => {
                      const perms = perfilEdit.permisos || {};
                      const mainP: PermisoNodo = perms[menu.key] || { ...EMPTY_PERMISO };
                      const setNode = (k: string, patch: Partial<PermisoNodo>) => {
                        const prev = perms[k] || { ...EMPTY_PERMISO };
                        setPerfilEdit({ ...perfilEdit, permisos: { ...perms, [k]: { ...prev, ...patch } } });
                      };
                      return (
                        <React.Fragment key={menu.key}>
                          <tr className="bg-slate-900/80 font-semibold text-white">
                            <td className="p-2.5">{menu.label}</td>
                            {(['acceso', 'consultar', 'insertar', 'modificar', 'borrar', 'imprimir'] as const).map((field) => (
                              <td key={field} className="p-2.5 text-center">
                                <input type="checkbox" checked={Boolean(mainP[field])} onChange={(e) => setNode(menu.key, { [field]: e.target.checked })} />
                              </td>
                            ))}
                            <td className="p-2.5 text-center text-slate-500">—</td>
                          </tr>
                          {(menu.children || []).map((sub) => {
                            const subP: PermisoNodo = perms[sub.key] || { ...mainP, override: false };
                            const heredadoBloqueado = !mainP.acceso && !subP.override;
                            return (
                              <tr key={sub.key} className={`bg-slate-950/50 ${heredadoBloqueado ? 'opacity-45' : ''}`}>
                                <td className="p-2 pl-7 text-slate-300">↳ {sub.label}</td>
                                {(['acceso', 'consultar', 'insertar', 'modificar', 'borrar', 'imprimir'] as const).map((field) => (
                                  <td key={field} className="p-2 text-center">
                                    <input type="checkbox" disabled={heredadoBloqueado} checked={heredadoBloqueado ? false : Boolean(subP[field])} onChange={(e) => setNode(sub.key, { [field]: e.target.checked })} />
                                  </td>
                                ))}
                                <td className="p-2 text-center">
                                  <input type="checkbox" checked={Boolean(subP.override)} onChange={(e) => setNode(sub.key, { override: e.target.checked })} />
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <button type="submit" className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center gap-2">
                <Save className="w-4 h-4" /> Guardar Perfil
              </button>
            </form>
          )}
        </div>
      )}

      {/* SERIES DOCUMENTOS */}
      {tab === 'series' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => setSerieEdit({ tipo: 'TICKET', prefijo: '', descripcion: '', predeterminada: 0 })} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold">
              <Plus className="w-4 h-4" /> Nueva Serie
            </button>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            {series.map((s) => (
              <div key={s.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex justify-between items-center text-xs">
                <div>
                  <span className="font-bold text-orange-400 mr-2">{s.prefijo}</span>
                  <span className="font-bold text-white">{s.tipo}</span>
                  <span className="text-slate-400 ml-2">({s.descripcion})</span>
                  {s.predeterminada === 1 && <span className="ml-2 px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">Predeterminada</span>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-slate-400">Último nº: <b>{s.ultimo_numero}</b></span>
                  <button onClick={() => setSerieEdit(s)} className="p-1.5 rounded-lg bg-slate-800 text-white"><Edit2 className="w-3.5 h-3.5" /></button>
                  <button onClick={async () => { await api.softDelete(`/series/${s.id}`); cargar(); showToast('Serie desactivada'); }} className="p-1.5 rounded-lg bg-red-950 text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
          {serieEdit && (
            <form onSubmit={guardarSerie} className="bg-slate-900 border border-orange-500/40 rounded-2xl p-4 space-y-3 max-w-md text-xs">
              <h3 className="font-bold text-white">{serieEdit.id ? 'Editar Serie' : 'Nueva Serie'}</h3>
              <select value={serieEdit.tipo || 'TICKET'} onChange={(e) => setSerieEdit({ ...serieEdit, tipo: e.target.value as any })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                <option value="TICKET">TICKET</option>
                <option value="FACTURA_VENTA">FACTURA_VENTA</option>
                <option value="ALBARAN_COMPRA">ALBARAN_COMPRA</option>
                <option value="FACTURA_COMPRA">FACTURA_COMPRA</option>
                <option value="FACTURA_ACREEDOR">FACTURA_ACREEDOR</option>
              </select>
              <input required placeholder="Prefijo (ej. FV-2026-)" value={serieEdit.prefijo || ''} onChange={(e) => setSerieEdit({ ...serieEdit, prefijo: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <input placeholder="Descripción" value={serieEdit.descripcion || ''} onChange={(e) => setSerieEdit({ ...serieEdit, descripcion: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <label className="flex items-center gap-2 text-slate-200">
                <input type="checkbox" checked={Boolean(serieEdit.predeterminada)} onChange={(e) => setSerieEdit({ ...serieEdit, predeterminada: e.target.checked ? 1 : 0 })} />
                Marcar como predeterminada para este tipo
              </label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setSerieEdit(null)} className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold">Cancelar</button>
                <button type="submit" className="flex-1 py-2 rounded-xl bg-orange-600 text-white font-bold">Guardar</button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* MULTIEMPRESA Y EJERCICIOS */}
      {tab === 'empresas' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-white flex items-center gap-2"><Building2 className="w-4 h-4 text-orange-400" /> Restaurantes / Empresas</h3>
              {empleado?.rol === 'superusuario' && (
                <button
                  onClick={() => setEditModal({ tipo: 'empresas', data: { ...EMPTY_ENTITY } })}
                  className="px-3 py-1.5 rounded-xl bg-orange-600 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Nueva Empresa
                </button>
              )}
            </div>
            <div className="space-y-2">
              {empresas.map((emp) => (
                <div key={emp.id} className={`bg-slate-950 border rounded-xl p-3 flex justify-between items-center text-xs ${emp.id === empresaId ? 'border-orange-500' : 'border-slate-800'}`}>
                  <div>
                    <div className="font-bold text-white">{emp.nombre}</div>
                    <div className="text-slate-400">{emp.nombre_fiscal ? `${emp.nombre_fiscal} · ` : ''}CIF/NIF: {emp.nif || '-'}</div>
                    {(emp.direccion || emp.poblacion) && <div className="text-[11px] text-slate-500">{[emp.direccion, emp.codigo_postal, emp.poblacion].filter(Boolean).join(', ')}</div>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {esAdmin && (
                      <button onClick={() => setEditModal({ tipo: 'empresas', data: { ...EMPTY_ENTITY, ...emp } })} className="p-1.5 rounded-lg bg-slate-800 text-white" title="Editar datos fiscales">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {emp.id === empresaId ? (
                      <span className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-300 font-bold">Activo</span>
                    ) : empleado?.rol === 'superusuario' ? (
                      <button onClick={() => { setEmpresaId(emp.id); refreshGlobal(); showToast(`Cambiado a ${emp.nombre}`); }} className="px-2.5 py-1 rounded bg-orange-600 text-white font-bold">
                        Gestionar
                      </button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="font-bold text-white flex items-center gap-2"><Calendar className="w-4 h-4 text-orange-400" /> Ejercicios Fiscales</h3>
            <div className="flex gap-2">
              <input type="number" value={newEjAnio} onChange={(e) => setNewEjAnio(Number(e.target.value))} className="w-28 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <button onClick={() => { setEjercicios([...ejercicios, { id: ejercicios.length + 1, empresa_id: empresaId, anio: newEjAnio, nombre: `Ejercicio ${newEjAnio}` }]); showToast(`Ejercicio ${newEjAnio} abierto`); }} className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold">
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

      {/* CONFIGURACIÓN Y VERIFACTU */}
      {tab === 'config' && (
        <form onSubmit={guardarConfig} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5 max-w-3xl text-xs">
          <h3 className="font-bold text-white text-base">Identidad del Restaurante, Datos Fiscales, Tickets, Pasarela y VERI*FACTU</h3>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="text-slate-400">Nombre Comercial (Restaurante / Bar)</label>
              <input value={cfgForm.nombre_local || ''} onChange={(e) => setCfgForm({ ...cfgForm, nombre_local: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div>
              <label className="text-slate-400">Nombre Fiscal / Propietario</label>
              <input value={cfgForm.nombre_fiscal || ''} onChange={(e) => setCfgForm({ ...cfgForm, nombre_fiscal: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div>
              <label className="text-slate-400">CIF / NIF</label>
              <input value={cfgForm.cif || ''} onChange={(e) => setCfgForm({ ...cfgForm, cif: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div>
              <label className="text-slate-400">Teléfono</label>
              <input value={cfgForm.telefono || ''} onChange={(e) => setCfgForm({ ...cfgForm, telefono: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400">Dirección Fiscal Completa</label>
              <input value={cfgForm.direccion || ''} onChange={(e) => setCfgForm({ ...cfgForm, direccion: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400">Eslogan o Cita del Día</label>
              <input value={cfgForm.eslogan || ''} onChange={(e) => setCfgForm({ ...cfgForm, eslogan: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
              <label className="text-slate-300 font-semibold block">Logotipo del Restaurante (URL o subir imagen)</label>
              <div className="flex flex-wrap items-center gap-3">
                <img src={cfgForm.logo_url || './logo-moratalla-restaurante.jpg'} alt="Preview Logo" className="w-12 h-12 rounded-xl object-cover bg-slate-900 border border-slate-700" />
                <input value={cfgForm.logo_url || ''} onChange={(e) => setCfgForm({ ...cfgForm, logo_url: e.target.value })} placeholder="https://... o sube una imagen" className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white" />
                <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer">
                  Subir Logo
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const file = e.target.files?.[0]; if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setCfgForm({ ...cfgForm, logo_url: String(reader.result || '') });
                    reader.readAsDataURL(file);
                  }} />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400">Texto Pie de Ticket / Factura</label>
              <input value={cfgForm.pie_ticket || ''} onChange={(e) => setCfgForm({ ...cfgForm, pie_ticket: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400">Texto Protección de Datos (Pie de Ticket / Factura)</label>
              <textarea rows={2} value={cfgForm.texto_proteccion_datos || ''} onChange={(e) => setCfgForm({ ...cfgForm, texto_proteccion_datos: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <label className="flex items-center gap-2 bg-slate-950 px-3 py-2.5 rounded-xl border border-slate-800 cursor-pointer">
              <input type="checkbox" checked={cfgForm.mostrar_camarero_ticket !== '0'} onChange={(e) => setCfgForm({ ...cfgForm, mostrar_camarero_ticket: e.target.checked ? '1' : '0' })} />
              <span className="text-slate-200">Mostrar camarero inicial en ticket/factura</span>
            </label>
            <label className="flex items-center gap-2 bg-slate-950 px-3 py-2.5 rounded-xl border border-slate-800 cursor-pointer">
              <input type="checkbox" checked={cfgForm.mostrar_fechas_comanda_ticket !== '0'} onChange={(e) => setCfgForm({ ...cfgForm, mostrar_fechas_comanda_ticket: e.target.checked ? '1' : '0' })} />
              <span className="text-slate-200">Mostrar fecha/hora inicio y fin de comanda</span>
            </label>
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
              <input value={cfgForm.stripe_public_key || ''} onChange={(e) => setCfgForm({ ...cfgForm, stripe_public_key: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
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
            <h4 className="font-bold text-amber-400 text-sm flex items-center gap-2"><Clock className="w-4 h-4" /> Temporizadores de Inactividad por Tipo de Usuario (minutos)</h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {[
                ...(empleado?.rol === 'superusuario' ? [{ key: 'timeout_superusuario', label: 'Superusuario' }] : []),
                { key: 'timeout_admin', label: 'Administrador' },
                { key: 'timeout_camarero', label: 'Camarero' },
                { key: 'timeout_cocinero', label: 'Cocinero (KDS)' },
                { key: 'timeout_barra', label: 'Barra' },
                { key: 'timeout_cajero', label: 'Cajero / TPV' },
              ].map((t) => (
                <div key={t.key}>
                  <label className="text-slate-400">{t.label}</label>
                  <input type="number" min={1} max={480} disabled={!esAdmin} value={(cfgForm as any)[t.key] ?? 15} onChange={(e) => setCfgForm({ ...cfgForm, [t.key]: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white disabled:opacity-50" />
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">
            <Save className="w-4 h-4" /> Guardar Configuración
          </button>
        </form>
      )}

      {/* MODAL CRUD UNIFICADO DE DATOS FISCALES Y CONTACTO */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={guardarEntidad} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-2xl space-y-4 text-xs my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">
                {editModal.data.id ? 'Editar' : 'Nuevo'} ({editModal.tipo}) — Datos Fiscales y de Contacto
              </h3>
              <button type="button" onClick={() => setEditModal(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400">Nombre Comercial / Personal *</label>
                <input required value={editModal.data.nombre || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, nombre: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Razón Social / Nombre Jurídico o Completo</label>
                <input value={editModal.data.nombre_fiscal || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, nombre_fiscal: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">NIF / CIF / NIE</label>
                <input value={editModal.data.nif || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, nif: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">IBAN / Cuenta Bancaria</label>
                <input value={editModal.data.iban || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, iban: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-400">Domicilio / Dirección Completa</label>
                <input value={editModal.data.direccion || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, direccion: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Código Postal (CP)</label>
                <input value={editModal.data.codigo_postal || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, codigo_postal: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Población / Localidad</label>
                <input value={editModal.data.poblacion || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, poblacion: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Provincia</label>
                <input value={editModal.data.provincia || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, provincia: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">País</label>
                <input value={editModal.data.pais || 'España'} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, pais: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Teléfono Fijo</label>
                <input value={editModal.data.telefono || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, telefono: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Móvil</label>
                <input value={editModal.data.movil || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, movil: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Email</label>
                <input type="email" value={editModal.data.email || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, email: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Web</label>
                <input value={editModal.data.web || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, web: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Apartado de Correos</label>
                <input value={editModal.data.apartado_correos || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, apartado_correos: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              {editModal.tipo === 'clientes' && (
                <div>
                  <label className="text-slate-400">PIN Carta Web</label>
                  <input value={editModal.data.pin_web || '1234'} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, pin_web: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
                </div>
              )}
              {editModal.tipo === 'proveedores' && (
                <div>
                  <label className="text-slate-400">Condiciones de Pago</label>
                  <input value={editModal.data.condiciones_pago || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, condiciones_pago: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
                </div>
              )}
              {editModal.tipo === 'acreedores' && (
                <div>
                  <label className="text-slate-400">Categoría de Gasto</label>
                  <input value={editModal.data.categoria || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, categoria: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
                </div>
              )}
              {editModal.tipo === 'empleados' && (
                <>
                  <div>
                    <label className="text-slate-400">Rol / Tipo Usuario</label>
                    <select value={editModal.data.rol || 'camarero'} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, rol: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                      {empleado?.rol === 'superusuario' && <option value="superusuario">Superusuario</option>}
                      {['superusuario', 'web_admin', 'web_usuario'].includes(empleado?.rol || '') && (
                        <>
                          <option value="web_admin">Admin de la Web</option>
                          <option value="web_usuario">Usuario de la Web</option>
                          <option value="saas_admin">Admin SaaS</option>
                          <option value="saas_usuario">Usuario SaaS</option>
                        </>
                      )}
                      <option value="admin">Administrador Restaurante</option>
                      <option value="camarero">Camarero / Maitre</option>
                      <option value="cocinero">Chef / Cocinero</option>
                      <option value="barra">Barra</option>
                      <option value="cajero">Cajero / TPV</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400">Perfil de Privilegios</label>
                    <select value={editModal.data.perfil_id || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, perfil_id: Number(e.target.value) } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                      {perfiles.map((pf) => <option key={pf.id} value={pf.id}>{pf.nombre}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400">PIN / Contraseña {editModal.data.id ? '(dejar •••• para mantener)' : '*'}</label>
                    <input required={!editModal.data.id} type="password" value={editModal.data.pin || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, pin: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label className="text-slate-400">Notas / Observaciones</label>
                <textarea rows={2} value={editModal.data.notas || ''} onChange={(e) => setEditModal({ ...editModal, data: { ...editModal.data, notas: e.target.value } })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setEditModal(null)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">Guardar Cambios</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
