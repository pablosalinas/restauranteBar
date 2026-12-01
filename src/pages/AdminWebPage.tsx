import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Edit2, Plus, ShieldAlert, ShieldCheck, Trash2, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { Empleado, Empresa, SaasCliente } from '../types';
import { useApp } from '../context/AppContext';
import { esAdminWeb } from '../utils/permisos';

export const AdminWebPage: React.FC = () => {
  const navigate = useNavigate();
  const { empleado, empresaId, setEmpresaId, refreshGlobal, showToast } = useApp();
  const esSuper = empleado?.rol === 'superusuario';

  const [usuariosWeb, setUsuariosWeb] = useState<Empleado[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [saasClientes, setSaasClientes] = useState<SaasCliente[]>([]);

  const [editUser, setEditUser] = useState<Partial<Empleado> | null>(null);
  const [newEstModal, setNewEstModal] = useState(false);
  const [estForm, setEstForm] = useState({ nombre: '', nombre_fiscal: '', nif: '', saas_cliente_id: 0, dias_prueba: 15 });

  const cargar = async () => {
    const [u, e, sc] = await Promise.all([
      api.get<Empleado[]>('/admin-web/usuarios'),
      api.get<Empresa[]>('/empresas'),
      api.get<SaasCliente[]>('/saas/clientes'),
    ]);
    setUsuariosWeb(u);
    setEmpresas(e);
    setSaasClientes(sc);
    if (sc.length && !estForm.saas_cliente_id) {
      setEstForm((prev) => ({ ...prev, saas_cliente_id: sc[0].id }));
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  if (!esAdminWeb(empleado)) {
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

  const crearEstablecimiento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!estForm.saas_cliente_id) {
      return showToast('Cada establecimiento debe estar vinculado a un cliente SaaS pagador', 'err');
    }
    try {
      await api.post('/saas/crear-restaurante', estForm);
      setNewEstModal(false);
      setEstForm({ nombre: '', nombre_fiscal: '', nif: '', saas_cliente_id: saasClientes[0]?.id || 0, dias_prueba: 15 });
      await cargar();
      showToast('Establecimiento creado y vinculado al cliente SaaS');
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
            onClick={() => setNewEstModal(true)}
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
        <h3 className="font-bold text-white flex items-center gap-2">
          <Building2 className="w-4 h-4 text-orange-400" /> Todos los Establecimientos (Restaurantes y Bares)
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {empresas.map((emp) => (
            <div
              key={emp.id}
              className={`bg-slate-950 border rounded-xl p-4 flex flex-col justify-between gap-3 text-xs ${
                emp.id === empresaId ? 'border-orange-500 ring-1 ring-orange-500/30' : 'border-slate-800'
              }`}
            >
              <div>
                <div className="flex justify-between items-start gap-2">
                  <div className="font-bold text-white text-sm">{emp.nombre}</div>
                  {emp.id === empresaId && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">Activo</span>
                  )}
                </div>
                <div className="text-slate-400 mt-1">CIF/NIF: {emp.nif || '-'}</div>
                <div className="text-orange-400 text-[11px] mt-1">
                  SaaS Pagador: <b>{(emp as any).saas_cliente_nombre || 'Sin vincular (Base)'}</b>
                </div>
              </div>
              <button
                onClick={() => entrarEstablecimiento(emp)}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-orange-600 text-white font-bold transition"
              >
                Entrar a Gestionar Establecimiento
              </button>
            </div>
          ))}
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

      {/* Modal Nuevo Establecimiento vinculado a SaaS */}
      {newEstModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={crearEstablecimiento} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-md space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-white text-sm">Nuevo Establecimiento (Vinculado a SaaS)</h3>
              <button type="button" onClick={() => setNewEstModal(false)} className="text-slate-400"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="text-slate-400">Cliente SaaS Pagador *</label>
              <select required value={estForm.saas_cliente_id} onChange={(e) => setEstForm({ ...estForm, saas_cliente_id: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                <option value={0}>-- Selecciona un Cliente SaaS --</option>
                {saasClientes.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.nif})</option>)}
              </select>
            </div>
            <input required placeholder="Nombre Comercial del Restaurante / Bar *" value={estForm.nombre} onChange={(e) => setEstForm({ ...estForm, nombre: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder="Razón Social / Nombre Fiscal" value={estForm.nombre_fiscal} onChange={(e) => setEstForm({ ...estForm, nombre_fiscal: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <input placeholder="CIF / NIF" value={estForm.nif} onChange={(e) => setEstForm({ ...estForm, nif: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <div>
              <label className="text-slate-400">Días de Prueba Iniciales (Modo Demo)</label>
              <input type="number" min={1} value={estForm.dias_prueba} onChange={(e) => setEstForm({ ...estForm, dias_prueba: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 text-white font-bold">Crear Establecimiento</button>
          </form>
        </div>
      )}
    </div>
  );
};
