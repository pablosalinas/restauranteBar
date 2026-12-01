import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, CreditCard, Edit2, Plus, Receipt, RefreshCw, ShieldAlert, Trash2, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { Configuracion, Empresa, PerfilUsuario, SaasCliente, SaasLogFacturacion, SaasSuscripcion, SaasTarifa } from '../types';
import { useApp } from '../context/AppContext';
import { esGestorSaas } from '../utils/permisos';

export const SaasGestionPage: React.FC = () => {
  const navigate = useNavigate();
  const { empleado, setEmpresaId, config, refreshGlobal, showToast } = useApp();
  const esSuper = empleado?.rol === 'superusuario';
  const [maxGlobal, setMaxGlobal] = useState<number>(3);
  const [tab, setTab] = useState<'suscripciones' | 'clientes' | 'tarifas' | 'logs'>('suscripciones');

  const [clientes, setClientes] = useState<SaasCliente[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [tarifas, setTarifas] = useState<SaasTarifa[]>([]);
  const [perfiles, setPerfiles] = useState<PerfilUsuario[]>([]);
  const [suscripciones, setSuscripciones] = useState<SaasSuscripcion[]>([]);
  const [logs, setLogs] = useState<SaasLogFacturacion[]>([]);

  // Forms
  const EMPTY_CLI = {
    nombre: '', nombre_fiscal: '', nif: '', iban: '', direccion: '', codigo_postal: '',
    poblacion: '', provincia: '', pais: 'España', telefono: '', movil: '', email: '',
    web: '', apartado_correos: '', limite_empresas: 3, notas: '',
  };
  const EMPTY_TARIFA = { id: undefined as number | undefined, nombre: '', descripcion: '', precio_mensual: 49, dias_demo_defecto: 15, perfil_id: 1 };
  const [cliModal, setCliModal] = useState<any>(null);
  const [tarForm, setTarForm] = useState<{ id?: number; nombre: string; descripcion: string; precio_mensual: number; dias_demo_defecto: number; perfil_id: number }>(EMPTY_TARIFA);
  const [subForm, setSubForm] = useState({ saas_cliente_id: 0, empresa_id: 0, tarifa_id: 0, modo: 'demo', precio_mensual: 0, periodicidad: 'mensual', dias_prueba: 15 });
  const [nuevoConcepto, setNuevoConcepto] = useState<Record<number, { concepto: string; cantidad: number; precio_unitario: number }>>({});

  const cargar = async () => {
    const [c, e, t, p, s, l] = await Promise.all([
      api.get<SaasCliente[]>('/saas/clientes'),
      api.get<Empresa[]>('/empresas'),
      api.get<SaasTarifa[]>('/saas/tarifas'),
      api.get<PerfilUsuario[]>('/perfiles'),
      api.get<SaasSuscripcion[]>('/saas/suscripciones'),
      api.get<SaasLogFacturacion[]>('/saas/logs'),
    ]);
    setClientes(c);
    setEmpresas(e);
    setTarifas(t);
    setPerfiles(p);
    setSuscripciones(s);
    setLogs(l);
    setSubForm((prev) => ({
      ...prev,
      saas_cliente_id: prev.saas_cliente_id || c[0]?.id || 0,
      empresa_id: prev.empresa_id || e[0]?.id || 0,
      tarifa_id: prev.tarifa_id || t[0]?.id || 0,
    }));
  };

  useEffect(() => {
    cargar();
    if (config?.max_empresas_saas) setMaxGlobal(Number(config.max_empresas_saas));
  }, [config]);

  if (!esGestorSaas(empleado)) {
    return (
      <div className="p-8 max-w-lg mx-auto mt-12 bg-slate-900 border border-red-500/40 rounded-2xl text-center">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto mb-2" />
        <h2 className="font-bold text-white">Acceso Restringido a Gestión SaaS</h2>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-white">Gestión Comercial SaaS — Clientes, Tarifas, Demos y Cuotas</h2>
        <p className="text-sm text-slate-400">
          Controla los clientes que pagan por la plataforma, sus establecimientos (Demo / Operativo), tarifas por perfil y simulación de facturación
        </p>
      </div>

      {/* Parámetro Global: Máximo de empresas por usuario SaaS */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-bold text-white">Máximo de restaurantes por cliente SaaS (Modo Demo)</div>
          <div className="text-slate-400">Valor global predeterminado (editable únicamente por el Superusuario)</div>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min={1}
            max={50}
            disabled={!esSuper}
            value={maxGlobal}
            onChange={(e) => setMaxGlobal(Number(e.target.value))}
            className="w-20 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-center font-bold disabled:opacity-60"
          />
          {esSuper && (
            <button
              onClick={async () => {
                await api.post('/configuracion', { max_empresas_saas: String(maxGlobal) });
                refreshGlobal();
                showToast(`Máximo global actualizado a ${maxGlobal} restaurantes`);
              }}
              className="px-3 py-2 rounded-xl bg-orange-600 text-white font-bold"
            >
              Guardar Límite
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        {[
          { id: 'suscripciones', label: '1. Establecimientos y Suscripciones', icon: Building2 },
          { id: 'clientes', label: '2. Clientes SaaS (Pagadores)', icon: Users },
          { id: 'tarifas', label: '3. Tarifas y Días Demo', icon: CreditCard },
          { id: 'logs', label: '4. Simulación y Logs de Facturación', icon: Receipt },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shrink-0 border ${
              tab === t.id ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* 1. SUSCRIPCIONES POR CLIENTE - RESTAURANTE */}
      {tab === 'suscripciones' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await api.post('/saas/suscripciones', subForm);
              await cargar();
              refreshGlobal();
              showToast('Suscripción creada');
            }}
            className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit text-xs"
          >
            <h3 className="font-bold text-white text-sm">Asignar Restaurante a Cliente SaaS</h3>
            <div>
              <label className="text-slate-400">Cliente SaaS (Pagador)</label>
              <select required value={subForm.saas_cliente_id} onChange={(e) => setSubForm({ ...subForm, saas_cliente_id: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                <option value={0}>-- Seleccionar --</option>
                {clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.nif})</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-400">Establecimiento (Restaurante / Bar)</label>
              <select required value={subForm.empresa_id} onChange={(e) => setSubForm({ ...subForm, empresa_id: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                {empresas.map((em) => <option key={em.id} value={em.id}>{em.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="text-slate-400">Tarifa (según perfil)</label>
              <select
                value={subForm.tarifa_id}
                onChange={(e) => {
                  const tid = Number(e.target.value);
                  const tar = tarifas.find((x) => x.id === tid);
                  setSubForm({
                    ...subForm,
                    tarifa_id: tid,
                    precio_mensual: tar ? tar.precio_mensual : subForm.precio_mensual,
                    dias_prueba: tar ? tar.dias_demo_defecto : subForm.dias_prueba,
                  });
                }}
                className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
              >
                {tarifas.map((t) => <option key={t.id} value={t.id}>{t.nombre} ({t.precio_mensual} €/mes)</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-400">Modo</label>
                <select value={subForm.modo} onChange={(e) => setSubForm({ ...subForm, modo: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                  <option value="demo">Demo (Prueba)</option>
                  <option value="operativo">Operativo (Pago)</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">Periodicidad</label>
                <select value={subForm.periodicidad} onChange={(e) => setSubForm({ ...subForm, periodicidad: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                  <option value="mensual">Mensual</option>
                  <option value="trimestral">Trimestral</option>
                  <option value="semestral">Semestral</option>
                  <option value="anual">Anual</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">Precio Mensual €</label>
                <input type="number" step="0.01" value={subForm.precio_mensual} onChange={(e) => setSubForm({ ...subForm, precio_mensual: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Días de Prueba</label>
                <input type="number" min={0} value={subForm.dias_prueba} onChange={(e) => setSubForm({ ...subForm, dias_prueba: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">
              Guardar Suscripción
            </button>
          </form>

          <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <h3 className="font-bold text-white text-sm">Suscripciones Activas</h3>
            {suscripciones.map((s) => (
              <div key={s.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap justify-between items-center gap-3 text-xs">
                <div>
                  <div className="font-bold text-white">{s.saas_cliente_nombre} → {s.empresa_nombre}</div>
                  <div className="text-slate-400">
                    Tarifa: {s.tarifa_nombre || 'Personalizada'} · Precio: <b>{s.precio_mensual} €/mes</b> ({s.periodicidad})
                  </div>
                  {s.modo === 'demo' && (
                    <div className="text-amber-400 text-[11px]">
                      Demo ({s.dias_prueba} días) · Fin de prueba: <b>{s.fecha_fin_demo}</b>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={async () => {
                      setEmpresaId(s.empresa_id);
                      await refreshGlobal();
                      showToast(`Gestionando ${s.empresa_nombre}`);
                      navigate('/');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold"
                  >
                    Gestionar
                  </button>
                  <button
                    onClick={async () => {
                      const nuevoModo = s.modo === 'demo' ? 'operativo' : 'demo';
                      const tar = tarifas.find((t) => t.id === s.tarifa_id);
                      const precio = nuevoModo === 'operativo' && s.precio_mensual <= 0 && tar ? tar.precio_mensual : s.precio_mensual;
                      await api.put(`/saas/suscripciones/${s.id}`, { ...s, modo: nuevoModo, precio_mensual: precio });
                      await cargar();
                      refreshGlobal();
                      showToast(`Pasado a modo ${nuevoModo.toUpperCase()}`);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-bold uppercase ${
                      s.modo === 'operativo' ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                    }`}
                  >
                    {s.modo === 'operativo' ? 'Operativo (Pasar a Demo)' : 'Demo (Activar Operativo)'}
                  </button>
                  <button
                    onClick={async () => {
                      await api.post(`/saas/suscripciones/${s.id}/toggle`, {});
                      await cargar();
                      showToast('Estado de establecimiento actualizado');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg font-bold ${
                      (s as any).habilitado === 0 ? 'bg-red-900/70 text-red-200' : 'bg-slate-800 text-emerald-300'
                    }`}
                  >
                    {(s as any).habilitado === 0 ? 'Deshabilitado' : 'Habilitado'}
                  </button>
                  <button
                    onClick={async () => {
                      await api.put(`/saas/suscripciones/${s.id}`, { ...s, modo: 'demo', fecha_fin_demo: '2020-01-01' });
                      await cargar();
                      refreshGlobal();
                      showToast('Demo marcada como expirada (Solo Consulta Visual)');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white"
                    title="Probar bloqueo de demo expirada"
                  >
                    Expirar Demo
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. CLIENTES SAAS (CRUD COMPLETO CON TODOS LOS DATOS FISCALES POR SEPARADO) */}
      {tab === 'clientes' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-400">Gestión CRUD completa de clientes pagadores SaaS con todos sus datos fiscales y de contacto por separado</p>
            <button
              onClick={() => setCliModal({ ...EMPTY_CLI, limite_empresas: maxGlobal })}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Nuevo Cliente SaaS
            </button>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="p-3">Nombre / Razón Social</th>
                  <th className="p-3">NIF / CIF</th>
                  <th className="p-3">Domicilio / CP / Población</th>
                  <th className="p-3">Teléfonos / Email / Web</th>
                  <th className="p-3">Límite</th>
                  <th className="p-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {clientes.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-800/40">
                    <td className="p-3">
                      <div className="font-bold text-white">{c.nombre}</div>
                      {c.nombre_fiscal && <div className="text-[11px] text-slate-400">Fiscal: {c.nombre_fiscal}</div>}
                    </td>
                    <td className="p-3 font-mono text-slate-300">{c.nif || '-'}</td>
                    <td className="p-3 text-slate-300">
                      <div>{c.direccion || '-'}</div>
                      <div className="text-[11px] text-slate-400">{[c.codigo_postal, c.poblacion, c.provincia, c.pais].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td className="p-3 text-slate-300">
                      <div>{[c.telefono, c.movil].filter(Boolean).join(' / ') || '-'}</div>
                      <div className="text-[11px] text-slate-400">{[c.email, c.web].filter(Boolean).join(' · ')}</div>
                    </td>
                    <td className="p-3 font-bold text-orange-400">{c.limite_empresas || maxGlobal}</td>
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={async () => { await api.post(`/saas/clientes/${c.id}/toggle`, {}); cargar(); showToast('Estado cliente SaaS actualizado'); }}
                        className={`px-2 py-1.5 rounded-lg font-bold ${c.habilitado === 0 ? 'bg-red-900/70 text-red-200' : 'bg-slate-800 text-emerald-300'}`}
                      >
                        {c.habilitado === 0 ? 'Deshabilitado' : 'Habilitado'}
                      </button>
                      <button onClick={() => setCliModal({ ...EMPTY_CLI, ...c })} className="p-2 rounded-lg bg-slate-800 text-white" title="Editar">
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={async () => { await api.softDelete(`/saas/clientes/${c.id}`); cargar(); showToast('Cliente desactivado'); }} className="p-2 rounded-lg bg-red-950 text-red-400" title="Desactivar">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {cliModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (cliModal.id) await api.put(`/saas/clientes/${cliModal.id}`, cliModal);
                else await api.post('/saas/clientes', cliModal);
                setCliModal(null);
                await cargar();
                showToast('Cliente SaaS guardado correctamente');
              } catch (err: any) {
                showToast(err.message || 'Error al guardar cliente SaaS', 'err');
              }
            }}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-2xl space-y-4 text-xs my-auto"
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">{cliModal.id ? 'Editar Cliente SaaS' : 'Nuevo Cliente SaaS'} — Datos Fiscales y Contacto</h3>
              <button type="button" onClick={() => setCliModal(null)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400">Nombre Comercial / Personal *</label>
                <input required value={cliModal.nombre || ''} onChange={(e) => setCliModal({ ...cliModal, nombre: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Razón Social / Nombre Jurídico *</label>
                <input required value={cliModal.nombre_fiscal || ''} onChange={(e) => setCliModal({ ...cliModal, nombre_fiscal: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">NIF / CIF / NIE *</label>
                <input required value={cliModal.nif || ''} onChange={(e) => setCliModal({ ...cliModal, nif: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">IBAN / Cuenta Bancaria</label>
                <input value={cliModal.iban || ''} onChange={(e) => setCliModal({ ...cliModal, iban: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-400">Domicilio / Dirección Completa</label>
                <input value={cliModal.direccion || ''} onChange={(e) => setCliModal({ ...cliModal, direccion: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Código Postal</label>
                <input value={cliModal.codigo_postal || ''} onChange={(e) => setCliModal({ ...cliModal, codigo_postal: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Población / Localidad</label>
                <input value={cliModal.poblacion || ''} onChange={(e) => setCliModal({ ...cliModal, poblacion: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Provincia</label>
                <input value={cliModal.provincia || ''} onChange={(e) => setCliModal({ ...cliModal, provincia: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">País</label>
                <input value={cliModal.pais || 'España'} onChange={(e) => setCliModal({ ...cliModal, pais: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Teléfono Fijo</label>
                <input value={cliModal.telefono || ''} onChange={(e) => setCliModal({ ...cliModal, telefono: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Móvil</label>
                <input value={cliModal.movil || ''} onChange={(e) => setCliModal({ ...cliModal, movil: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Email</label>
                <input type="email" value={cliModal.email || ''} onChange={(e) => setCliModal({ ...cliModal, email: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Web</label>
                <input value={cliModal.web || ''} onChange={(e) => setCliModal({ ...cliModal, web: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Apartado de Correos</label>
                <input value={cliModal.apartado_correos || ''} onChange={(e) => setCliModal({ ...cliModal, apartado_correos: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Límite Establecimientos {esSuper ? '' : '(Solo lectura)'}</label>
                <input type="number" min={1} disabled={!esSuper} value={cliModal.limite_empresas ?? maxGlobal} onChange={(e) => setCliModal({ ...cliModal, limite_empresas: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white disabled:opacity-50" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-400">Notas / Observaciones</label>
                <textarea rows={2} value={cliModal.notas || ''} onChange={(e) => setCliModal({ ...cliModal, notas: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setCliModal(null)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">Guardar Cliente SaaS</button>
            </div>
          </form>
        </div>
      )}

      {/* 3. TARIFAS POR PERFIL */}
      {tab === 'tarifas' && (
        <div className="grid lg:grid-cols-12 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                if (tarForm.id) {
                  await api.put(`/saas/tarifas/${tarForm.id}`, tarForm);
                  showToast('Plan de tarifa actualizado');
                } else {
                  await api.post('/saas/tarifas', tarForm);
                  showToast('Tarifa creada');
                }
                setTarForm({ ...EMPTY_TARIFA, perfil_id: perfiles[0]?.id || 1 });
                await cargar();
              } catch (err: any) {
                showToast(err.message, 'err');
              }
            }}
            className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 h-fit text-xs"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-white text-sm">
                {tarForm.id ? `Editar Tarifa: ${tarForm.nombre}` : 'Nueva Tarifa por Perfil'}
              </h3>
              {tarForm.id && (
                <button
                  type="button"
                  onClick={() => setTarForm({ ...EMPTY_TARIFA, perfil_id: perfiles[0]?.id || 1 })}
                  className="text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> Cancelar
                </button>
              )}
            </div>
            <input required placeholder="Nombre Tarifa" value={tarForm.nombre} onChange={(e) => setTarForm({ ...tarForm, nombre: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder="Descripción" value={tarForm.descripcion} onChange={(e) => setTarForm({ ...tarForm, descripcion: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-400">Precio Mensual €</label>
                <input type="number" step="0.01" min={0} value={tarForm.precio_mensual} onChange={(e) => setTarForm({ ...tarForm, precio_mensual: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Días Demo Defecto</label>
                <input type="number" min={0} value={tarForm.dias_demo_defecto} onChange={(e) => setTarForm({ ...tarForm, dias_demo_defecto: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
            </div>
            <div>
              <label className="text-slate-400">Perfil Asociado</label>
              <select value={tarForm.perfil_id} onChange={(e) => setTarForm({ ...tarForm, perfil_id: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                {perfiles.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">
              {tarForm.id ? 'Guardar Cambios de Tarifa' : 'Guardar Tarifa'}
            </button>
          </form>

          <div className="lg:col-span-8 grid sm:grid-cols-2 gap-3 h-fit">
            {tarifas.map((t) => {
              const perfilNombre = perfiles.find((p) => p.id === t.perfil_id)?.nombre;
              return (
                <div
                  key={t.id}
                  className={`bg-slate-900 border rounded-2xl p-4 flex justify-between items-start gap-3 text-xs ${
                    tarForm.id === t.id ? 'border-orange-500 ring-1 ring-orange-500/30' : 'border-slate-800'
                  }`}
                >
                  <div>
                    <div className="font-bold text-white text-sm">{t.nombre}</div>
                    {t.descripcion && <div className="text-slate-400 mt-0.5">{t.descripcion}</div>}
                    <div className="text-orange-400 font-black text-base mt-2">{Number(t.precio_mensual || 0).toFixed(2)} € / mes</div>
                    <div className="text-[11px] text-slate-400">Demo predeterminada: {t.dias_demo_defecto} días</div>
                    {perfilNombre && <div className="text-[11px] text-slate-500 mt-0.5">Perfil: {perfilNombre}</div>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTarForm({
                        id: t.id,
                        nombre: t.nombre,
                        descripcion: t.descripcion || '',
                        precio_mensual: Number(t.precio_mensual || 0),
                        dias_demo_defecto: Number(t.dias_demo_defecto || 15),
                        perfil_id: Number(t.perfil_id || perfiles[0]?.id || 1),
                      })}
                      className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                      title="Editar plan de tarifa"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`¿Desactivar la tarifa "${t.nombre}" (borrado lógico)?`)) return;
                        await api.softDelete(`/saas/tarifas/${t.id}`);
                        if (tarForm.id === t.id) setTarForm({ ...EMPTY_TARIFA, perfil_id: perfiles[0]?.id || 1 });
                        cargar();
                        showToast('Tarifa desactivada');
                      }}
                      className="p-2 rounded-lg bg-red-950 hover:bg-red-900 text-red-400"
                      title="Desactivar tarifa (borrado lógico)"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. SIMULACIÓN Y LOGS DE FACTURACIÓN */}
      {tab === 'logs' && (
        <div className="space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <p className="text-xs text-slate-400">
              Simula las cuotas (mensuales, trimestrales, semestrales o anuales). Puedes añadir o eliminar líneas antes de validar y facturar, o descartar un log de prueba.
            </p>
            <button
              onClick={async () => {
                const res = await api.post<{ generados: number }>('/saas/simular-renovaciones', {});
                await cargar();
                showToast(`Simulación generada: ${res.generados} cuotas`);
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold"
            >
              <RefreshCw className="w-4 h-4" /> Generar Simulación de Cuotas
            </button>
          </div>

          <div className="space-y-3">
            {logs.map((log) => {
              const draft = nuevoConcepto[log.id] || { concepto: '', cantidad: 1, precio_unitario: 0 };
              return (
                <div key={log.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-2">
                    <div>
                      <span className="font-bold text-white text-sm">{log.saas_cliente_nombre} — {log.empresa_nombre}</span>
                      <span className="ml-2 text-slate-400">{log.periodo_texto}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-full font-bold uppercase text-[10px] ${
                        log.estado === 'facturado' ? 'bg-emerald-500/20 text-emerald-300' :
                        log.estado === 'validado' ? 'bg-sky-500/20 text-sky-300' : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {log.estado} {log.numero_factura ? `(${log.numero_factura})` : ''}
                      </span>
                      <span className="font-black text-base text-emerald-400">{log.total.toFixed(2)} €</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {log.lineas.map((lin) => (
                      <div key={lin.id} className="flex justify-between items-center bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
                        <span>{lin.cantidad}x {lin.concepto} ({lin.precio_unitario.toFixed(2)} €)</span>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">{lin.subtotal.toFixed(2)} €</span>
                          {log.estado !== 'facturado' && (
                            <button onClick={async () => { await api.softDelete(`/saas/logs/lineas/${lin.id}`); cargar(); }} className="text-red-400">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {log.estado !== 'facturado' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        placeholder="Añadir concepto extra..."
                        value={draft.concepto}
                        onChange={(e) => setNuevoConcepto({ ...nuevoConcepto, [log.id]: { ...draft, concepto: e.target.value } })}
                        className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Importe €"
                        value={draft.precio_unitario || ''}
                        onChange={(e) => setNuevoConcepto({ ...nuevoConcepto, [log.id]: { ...draft, precio_unitario: Number(e.target.value) } })}
                        className="w-24 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-white"
                      />
                      <button
                        onClick={async () => {
                          if (!draft.concepto) return;
                          await api.post(`/saas/logs/${log.id}/lineas`, draft);
                          setNuevoConcepto({ ...nuevoConcepto, [log.id]: { concepto: '', cantidad: 1, precio_unitario: 0 } });
                          cargar();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Línea
                      </button>
                      <button
                        onClick={async () => { await api.post(`/saas/logs/${log.id}/validar`, {}); cargar(); showToast('Log validado'); }}
                        className="px-3 py-1.5 rounded-lg bg-sky-600 text-white font-bold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Validar
                      </button>
                      <button
                        onClick={async () => {
                          const res = await api.post<{ numero_factura: string }>(`/saas/logs/${log.id}/facturar`, {});
                          cargar();
                          showToast(`Factura ${res.numero_factura} emitida`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Emitir Factura
                      </button>
                      <button
                        onClick={async () => { await api.softDelete(`/saas/logs/${log.id}`); cargar(); showToast('Log de prueba descartado'); }}
                        className="px-3 py-1.5 rounded-lg bg-red-950 text-red-400 font-bold"
                      >
                        Descartar Log
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
