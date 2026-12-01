import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Copy, Edit2, ExternalLink, Plus, ShieldAlert, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { Empleado, Empresa, SaasCliente } from '../types';
import { useApp } from '../context/AppContext';
import { esAdminWeb } from '../utils/permisos';

const EMPTY_ESTABLECIMIENTO: Partial<Empresa> & { saas_cliente_id: number; dias_prueba: number } = {
  nombre: '',
  slug: '',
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
  saas_cliente_id: 0,
  dias_prueba: 15,
};

export const AdminWebPage: React.FC = () => {
  const navigate = useNavigate();
  const { empleado, empresaId, setEmpresaId, refreshGlobal, showToast } = useApp();
  const esSuper = empleado?.rol === 'superusuario';

  const [usuariosWeb, setUsuariosWeb] = useState<Empleado[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [saasClientes, setSaasClientes] = useState<SaasCliente[]>([]);

  const [editUser, setEditUser] = useState<Partial<Empleado> | null>(null);
  const [estModal, setEstModal] = useState<(Partial<Empresa> & { saas_cliente_id?: number; dias_prueba?: number }) | null>(null);

  const cargar = async () => {
    const [u, e, sc] = await Promise.all([
      api.get<Empleado[]>('/admin-web/usuarios'),
      api.get<Empresa[]>('/empresas'),
      api.get<SaasCliente[]>('/saas/clientes'),
    ]);
    setUsuariosWeb(u);
    setEmpresas(e);
    setSaasClientes(sc);
  };

  useEffect(() => {
    cargar();
  }, []);

  if (!esAdminWeb(empleado)) {
    const getUrlDirecta = (emp: Partial<Empresa>) => {
    const base = `${window.location.origin}${window.location.pathname}`;
    if (emp.slug) return `${base}#/r/${emp.slug}`;
    return `${base}#/carta-web?establecimiento=${emp.id || 1}`;
  };

  const copiarUrlDirecta = async (emp: Empresa) => {
    const url = getUrlDirecta(emp);
    try {
      await navigator.clipboard.writeText(url);
      showToast('URL del restaurante copiada al portapapeles');
    } catch {
      showToast(url);
    }
  };

  return (
      <div className="p-8 max-w-lg mx-auto mt-12 bg-slate-900 border border-red-500/40 rounded-2xl text-center">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto mb-2" />
        <h2 className="font-bold text-white">Acceso Restringido a Administración Principal de la Web</h2>
      </div>
    );
  }

  const guardarUsuarioWeb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    try {
      if (editUser.id) await api.put(`/admin-web/usuarios/${editUser.id}`, editUser);
      else await api.post('/admin-web/usuarios', editUser);
      setEditUser(null);
      await cargar();
      showToast('Usuario de administración web guardado');
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const guardarEstablecimiento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!estModal) return;
    if (!estModal.id && !estModal.saas_cliente_id) {
      return showToast('Cada establecimiento debe estar vinculado a un cliente SaaS pagador', 'err');
    }
    try {
      if (estModal.id) {
        await api.put(`/empresas/${estModal.id}`, estModal);
        if (estModal.id === empresaId) await refreshGlobal();
        showToast('Establecimiento actualizado correctamente');
      } else {
        await api.post('/saas/crear-restaurante', estModal);
        showToast('Establecimiento creado y vinculado al cliente SaaS');
      }
      setEstModal(null);
      await cargar();
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const desactivarEstablecimiento = async (emp: Empresa) => {
    if (empresas.length <= 1) {
      return showToast('Debe existir al menos un establecimiento activo', 'err');
    }
    if (!window.confirm(`¿Desactivar el establecimiento "${emp.nombre}" (borrado lógico)?`)) return;
    try {
      await api.softDelete(`/empresas/${emp.id}`);
      if (emp.id === empresaId) {
        const otro = empresas.find((x) => x.id !== emp.id);
        if (otro) setEmpresaId(otro.id);
        await refreshGlobal();
      }
      await cargar();
      showToast('Establecimiento desactivado (borrado lógico)');
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const entrarEstablecimiento = async (emp: Empresa) => {
    setEmpresaId(emp.id);
    await refreshGlobal();
    showToast(`Gestionando establecimiento: ${emp.nombre}`);
    navigate('/');
  };

  const getUrlDirecta = (emp: Partial<Empresa>) => {
    const base = `${window.location.origin}${window.location.pathname}`;
    if (emp.slug) return `${base}#/r/${emp.slug}`;
    return `${base}#/carta-web?establecimiento=${emp.id || 1}`;
  };

  const copiarUrlDirecta = async (emp: Empresa) => {
    const url = getUrlDirecta(emp);
    try {
      await navigator.clipboard.writeText(url);
      showToast('URL del restaurante copiada al portapapeles');
    } catch {
      showToast(url);
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-orange-400" /> Administración Global de la Web
          </h2>
          <p className="text-sm text-slate-400">
            Gestión de administradores principales de la plataforma, clientes SaaS y establecimientos independientes
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate('/saas')}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700"
          >
            Abrir Panel SaaS (Tarifas y Cuotas)
          </button>
          <button
            onClick={() => setEstModal({ ...EMPTY_ESTABLECIMIENTO, saas_cliente_id: saasClientes[0]?.id || 0 })}
            className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Nuevo Establecimiento
          </button>
        </div>
      </div>

      {/* 1. CRUD Usuarios de Administración Principal de la Web */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-orange-400" /> Usuarios de Administración Principal de la Web
            </h3>
            <p className="text-xs text-slate-400">Superusuarios, Administradores de Web y Usuarios Web con acceso global</p>
          </div>
          <button
            onClick={() => setEditUser({ nombre: '', rol: 'web_admin', pin: '', telefono: '', email: '' })}
            className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Nuevo Admin Web
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {usuariosWeb.map((u) => (
            <div key={u.id} className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex justify-between items-center text-xs">
              <div>
                <div className="font-bold text-white">{u.nombre}</div>
                <div className="text-orange-400 font-semibold uppercase text-[11px]">{u.rol}</div>
                <div className="text-slate-400">{u.email || u.telefono || '-'}</div>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => setEditUser(u)} className="p-2 rounded-lg bg-slate-800 text-white"><Edit2 className="w-3.5 h-3.5" /></button>
                {(esSuper || u.rol !== 'superusuario') && (
                  <button
                    onClick={async () => { await api.softDelete(`/admin-web/usuarios/${u.id}`); cargar(); showToast('Usuario desactivado'); }}
                    className="p-2 rounded-lg bg-red-950 text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Establecimientos vinculados a SaaS */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h3 className="font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-orange-400" /> Todos los Establecimientos (Restaurantes y Bares)
          </h3>
          <button
            onClick={() => setEstModal({ ...EMPTY_ESTABLECIMIENTO, saas_cliente_id: saasClientes[0]?.id || 0 })}
            className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Nuevo Restaurante
          </button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {empresas.map((emp) => {
            const ubicacion = [emp.direccion, emp.codigo_postal, emp.poblacion, emp.provincia, emp.pais && emp.pais !== 'España' ? emp.pais : ''].filter(Boolean).join(', ');
            const contacto = [emp.telefono || emp.movil, emp.email, emp.web].filter(Boolean).join(' · ');
            const getUrlDirecta = (emp: Partial<Empresa>) => {
    const base = `${window.location.origin}${window.location.pathname}`;
    if (emp.slug) return `${base}#/r/${emp.slug}`;
    return `${base}#/carta-web?establecimiento=${emp.id || 1}`;
  };

  const copiarUrlDirecta = async (emp: Empresa) => {
    const url = getUrlDirecta(emp);
    try {
      await navigator.clipboard.writeText(url);
      showToast('URL del restaurante copiada al portapapeles');
    } catch {
      showToast(url);
    }
  };

  return (
              <div
                key={emp.id}
                className={`bg-slate-950 border rounded-xl p-4 flex flex-col justify-between gap-3 text-xs ${
                  emp.id === empresaId ? 'border-orange-500 ring-1 ring-orange-500/30' : 'border-slate-800'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex justify-between items-start gap-2">
                    <div className="font-bold text-white text-sm">{emp.nombre}</div>
                    <div className="flex items-center gap-1 shrink-0">
                      {emp.id === empresaId && (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">Activo</span>
                      )}
                      <button
                        onClick={() => setEstModal({ ...EMPTY_ESTABLECIMIENTO, ...emp, saas_cliente_id: emp.saas_cliente_id || 0 })}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white"
                        title="Editar datos del restaurante"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => desactivarEstablecimiento(emp)}
                        className="p-1.5 rounded-lg bg-red-950 hover:bg-red-900 text-red-400"
                        title="Desactivar restaurante (borrado lógico)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {emp.nombre_fiscal && <div className="text-slate-300">{emp.nombre_fiscal}</div>}
                  <div className="text-slate-400">CIF/NIF: {emp.nif || '-'}</div>
                  {ubicacion && <div className="text-slate-400 text-[11px]">{ubicacion}</div>}
                  {contacto && <div className="text-slate-500 text-[11px] truncate">{contacto}</div>}
                  <div className="text-orange-400 text-[11px] pt-1">
                    SaaS Pagador: <b>{emp.saas_cliente_nombre || 'Sin vincular (Base)'}</b>
                  </div>
                  <div className="mt-2 p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                    <div className="text-[10px] uppercase tracking-wide text-slate-400 font-bold">URL Directa (Carta y Comandas)</div>
                    <div className="text-[11px] text-emerald-300 font-mono truncate" title={getUrlDirecta(emp)}>
                      {getUrlDirecta(emp)}
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => copiarUrlDirecta(emp)}
                        className="flex-1 py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                      >
                        <Copy className="w-3 h-3" /> Copiar URL
                      </button>
                      <button
                        type="button"
                        onClick={() => window.open(getUrlDirecta(emp), '_blank')}
                        className="flex-1 py-1 px-2 rounded bg-emerald-700 hover:bg-emerald-600 text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" /> Abrir Carta
                      </button>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => entrarEstablecimiento(emp)}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-orange-600 text-white font-bold transition"
                >
                  Entrar a Gestionar Establecimiento
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Usuario Admin Web */}
      {editUser && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={guardarUsuarioWeb} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-md space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-white text-sm">{editUser.id ? 'Editar Usuario Admin Web' : 'Nuevo Usuario Admin Web'}</h3>
              <button type="button" onClick={() => setEditUser(null)} className="text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Nombre completo *" value={editUser.nombre || ''} onChange={(e) => setEditUser({ ...editUser, nombre: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <select value={editUser.rol || 'web_admin'} onChange={(e) => setEditUser({ ...editUser, rol: e.target.value as any })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
              {esSuper && <option value="superusuario">Superusuario</option>}
              <option value="web_admin">Administrador de la Web</option>
              <option value="web_usuario">Usuario de la Web</option>
            </select>
            <input placeholder="Email" value={editUser.email || ''} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder="Teléfono" value={editUser.telefono || ''} onChange={(e) => setEditUser({ ...editUser, telefono: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input required={!editUser.id} type="password" placeholder={editUser.id ? 'Nueva contraseña (vacío = mantener)' : 'Contraseña / PIN *'} value={editUser.pin || ''} onChange={(e) => setEditUser({ ...editUser, pin: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 text-white font-bold">Guardar Usuario Web</button>
          </form>
        </div>
      )}

      {/* Modal CRUD Establecimiento (Crear / Editar Restaurante) */}
      {estModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={guardarEstablecimiento} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-2xl space-y-3 text-xs my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-white text-sm">
                {estModal.id ? `Editar Establecimiento: ${estModal.nombre}` : 'Nuevo Establecimiento (Vinculado a SaaS)'}
              </h3>
              <button type="button" onClick={() => setEstModal(null)} className="text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-slate-400">Cliente SaaS Pagador {!estModal.id ? '*' : ''}</label>
                <select
                  required={!estModal.id}
                  value={estModal.saas_cliente_id || 0}
                  onChange={(e) => setEstModal({ ...estModal, saas_cliente_id: Number(e.target.value) })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                >
                  <option value={0}>-- Sin vincular / Seleccionar Cliente SaaS --</option>
                  {saasClientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.nif})</option>)}
                </select>
              </div>

              <div>
                <label className="text-slate-400">Nombre Comercial del Restaurante / Bar *</label>
                <input required placeholder="Ej. Restaurante La Plaza" value={estModal.nombre || ''} onChange={(e) => setEstModal({ ...estModal, nombre: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Slug / URL Propia (auto si se deja vacío)</label>
                <input placeholder="ej. restaurante-la-plaza" value={estModal.slug || ''} onChange={(e) => setEstModal({ ...estModal, slug: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-emerald-300 font-mono" />
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                  {`${window.location.origin}${window.location.pathname}#/r/${(estModal.slug || estModal.nombre || 'restaurante').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'restaurante'}`}
                </div>
              </div>

              <div>
                <label className="text-slate-400">Razón Social / Nombre Fiscal</label>
                <input placeholder="Ej. Hostelería La Plaza S.L." value={estModal.nombre_fiscal || ''} onChange={(e) => setEstModal({ ...estModal, nombre_fiscal: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">CIF / NIF</label>
                <input placeholder="B12345678" value={estModal.nif || ''} onChange={(e) => setEstModal({ ...estModal, nif: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Ubicación / Dirección</label>
                <input placeholder="C/ Mayor, 12" value={estModal.direccion || ''} onChange={(e) => setEstModal({ ...estModal, direccion: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Código Postal</label>
                <input placeholder="30440" value={estModal.codigo_postal || ''} onChange={(e) => setEstModal({ ...estModal, codigo_postal: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Población / Localidad</label>
                <input placeholder="Moratalla" value={estModal.poblacion || ''} onChange={(e) => setEstModal({ ...estModal, poblacion: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Provincia</label>
                <input placeholder="Murcia" value={estModal.provincia || ''} onChange={(e) => setEstModal({ ...estModal, provincia: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">País</label>
                <input placeholder="España" value={estModal.pais || 'España'} onChange={(e) => setEstModal({ ...estModal, pais: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Teléfono</label>
                <input placeholder="968 000 000" value={estModal.telefono || ''} onChange={(e) => setEstModal({ ...estModal, telefono: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Móvil</label>
                <input placeholder="600 000 000" value={estModal.movil || ''} onChange={(e) => setEstModal({ ...estModal, movil: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Email</label>
                <input type="email" placeholder="info@restaurante.com" value={estModal.email || ''} onChange={(e) => setEstModal({ ...estModal, email: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Web</label>
                <input placeholder="https://..." value={estModal.web || ''} onChange={(e) => setEstModal({ ...estModal, web: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">Apartado de Correos</label>
                <input placeholder="Apdo. Correos" value={estModal.apartado_correos || ''} onChange={(e) => setEstModal({ ...estModal, apartado_correos: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              <div>
                <label className="text-slate-400">IBAN / Cuenta Bancaria</label>
                <input placeholder="ES00 0000 ..." value={estModal.iban || ''} onChange={(e) => setEstModal({ ...estModal, iban: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>

              {!estModal.id && (
                <div className="sm:col-span-2">
                  <label className="text-slate-400">Días de Prueba Iniciales (Modo Demo)</label>
                  <input type="number" min={1} value={estModal.dias_prueba ?? 15} onChange={(e) => setEstModal({ ...estModal, dias_prueba: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="text-slate-400">Notas</label>
                <textarea rows={2} placeholder="Observaciones del establecimiento..." value={estModal.notas || ''} onChange={(e) => setEstModal({ ...estModal, notas: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
            </div>

            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold">
              {estModal.id ? 'Guardar Cambios del Establecimiento' : 'Crear Establecimiento'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
