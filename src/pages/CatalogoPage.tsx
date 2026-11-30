import React, { useEffect, useState } from 'react';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { Articulo, Familia } from '../types';
import { useApp } from '../context/AppContext';
import { puedeAccion, tieneAcceso } from '../utils/permisos';

export const CatalogoPage: React.FC = () => {
  const { empleado, showToast } = useApp();
  const [tab, setTab] = useState<'articulos' | 'familias'>('articulos');
  const key = tab === 'articulos' ? 'catalogo.articulos' : 'catalogo.familias';
  const puedeInsertar = puedeAccion(empleado, key, 'insertar');
  const puedeModificar = puedeAccion(empleado, key, 'modificar');
  const puedeBorrar = puedeAccion(empleado, key, 'borrar');
  const [familias, setFamilias] = useState<Familia[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);

  const [editArt, setEditArt] = useState<Partial<Articulo> | null>(null);
  const [editFam, setEditFam] = useState<Partial<Familia> | null>(null);

  const cargar = async () => {
    const [f, a] = await Promise.all([
      api.get<Familia[]>('/familias'),
      api.get<Articulo[]>('/articulos'),
    ]);
    setFamilias(f);
    setArticulos(a);
  };

  useEffect(() => { cargar(); }, []);

  const guardarArt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editArt) return;
    try {
      if (editArt.id) await api.put(`/articulos/${editArt.id}`, editArt);
      else await api.post('/articulos', editArt);
      setEditArt(null);
      await cargar();
      showToast('Artículo guardado');
    } catch (err: any) { showToast(err.message, 'err'); }
  };

  const guardarFam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFam) return;
    try {
      if (editFam.id) await api.put(`/familias/${editFam.id}`, editFam);
      else await api.post('/familias', editFam);
      setEditFam(null);
      await cargar();
      showToast('Familia guardada');
    } catch (err: any) { showToast(err.message, 'err'); }
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Catálogo: Artículos y Familias</h2>
          <p className="text-sm text-slate-400">Bebidas, Entremeses, Verduras, Pescados, Carnes, Postres y control de stock</p>
        </div>
        <button
          onClick={() =>
            tab === 'articulos'
              ? setEditArt({ codigo: '', nombre: '', familia_id: familias[0]?.id || 1, tipo: 'Carnes', precio_venta: 0, precio_coste: 0, iva: 10, stock_actual: 10, stock_minimo: 4, unidad: 'ración', destino: 'cocina', alergenos: '', disponible_web: 1, descripcion: '' })
              : setEditFam({ nombre: '', tipo_general: 'comida', destino: 'cocina', color: '#ea580c', orden: 10 })
          }
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm"
        >
          <Plus className="w-4 h-4" /> Nuevo {tab === 'articulos' ? 'Artículo' : 'Familia'}
        </button>
      </div>

      <div className="flex gap-2">
        <button onClick={() => setTab('articulos')} className={`px-4 py-2 rounded-xl text-xs font-bold border ${tab === 'articulos' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>Artículos ({articulos.length})</button>
        <button onClick={() => setTab('familias')} className={`px-4 py-2 rounded-xl text-xs font-bold border ${tab === 'familias' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>Familias ({familias.length})</button>
      </div>

      {tab === 'articulos' ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Nombre</th>
                <th className="p-3">Familia / Tipo</th>
                <th className="p-3">Destino</th>
                <th className="p-3">P. Venta</th>
                <th className="p-3">Stock</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {articulos.map((a) => (
                <tr key={a.id} className="hover:bg-slate-800/40">
                  <td className="p-3 font-mono text-slate-400">{a.codigo}</td>
                  <td className="p-3 font-bold text-white">{a.nombre}</td>
                  <td className="p-3">{a.familia_nombre} · {a.tipo}</td>
                  <td className="p-3 uppercase">{a.destino}</td>
                  <td className="p-3 font-bold text-orange-400">{a.precio_venta.toFixed(2)} €</td>
                  <td className={`p-3 font-bold ${a.stock_actual <= a.stock_minimo ? 'text-red-400' : 'text-emerald-400'}`}>
                    {a.stock_actual} {a.unidad}
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button onClick={() => setEditArt(a)} className="p-1.5 rounded-lg bg-slate-800 text-slate-200"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button onClick={async () => { await api.softDelete(`/articulos/${a.id}`); cargar(); showToast('Artículo desactivado'); }} className="p-1.5 rounded-lg bg-red-950 text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {familias.map((f) => (
            <div key={f.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex justify-between items-center">
              <div>
                <div className="font-bold text-white">{f.nombre}</div>
                <div className="text-xs text-slate-400 uppercase">{f.tipo_general} · Destino: {f.destino}</div>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => setEditFam(f)} className="p-2 rounded-lg bg-slate-800 text-slate-200"><Edit2 className="w-3.5 h-3.5" /></button>
                <button onClick={async () => { await api.softDelete(`/familias/${f.id}`); cargar(); showToast('Familia desactivada'); }} className="p-2 rounded-lg bg-red-950 text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editArt && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={guardarArt} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-lg space-y-3">
            <h3 className="font-bold text-white">{editArt.id ? 'Editar Artículo' : 'Nuevo Artículo'}</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <input placeholder="Código" value={editArt.codigo || ''} onChange={(e) => setEditArt({ ...editArt, codigo: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <input required placeholder="Nombre" value={editArt.nombre || ''} onChange={(e) => setEditArt({ ...editArt, nombre: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <select value={editArt.familia_id || 1} onChange={(e) => setEditArt({ ...editArt, familia_id: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                {familias.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
              </select>
              <input placeholder="Tipo (Verduras, Carnes...)" value={editArt.tipo || ''} onChange={(e) => setEditArt({ ...editArt, tipo: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <input required type="number" step="0.01" placeholder="Precio Venta €" value={editArt.precio_venta ?? 0} onChange={(e) => setEditArt({ ...editArt, precio_venta: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <input type="number" step="0.01" placeholder="Precio Coste €" value={editArt.precio_coste ?? 0} onChange={(e) => setEditArt({ ...editArt, precio_coste: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <input type="number" step="0.1" placeholder="Stock Actual" value={editArt.stock_actual ?? 0} onChange={(e) => setEditArt({ ...editArt, stock_actual: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <input type="number" step="0.1" placeholder="Stock Mínimo" value={editArt.stock_minimo ?? 5} onChange={(e) => setEditArt({ ...editArt, stock_minimo: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              <select value={editArt.destino || 'cocina'} onChange={(e) => setEditArt({ ...editArt, destino: e.target.value as any })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                <option value="cocina">Cocina</option>
                <option value="barra">Barra</option>
                <option value="ninguno">Ninguno</option>
              </select>
              <input placeholder="Alérgenos" value={editArt.alergenos || ''} onChange={(e) => setEditArt({ ...editArt, alergenos: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setEditArt(null)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white text-xs font-bold">Guardar</button>
            </div>
          </form>
        </div>
      )}

      {editFam && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={guardarFam} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-md space-y-3 text-xs">
            <h3 className="font-bold text-white text-sm">{editFam.id ? 'Editar Familia' : 'Nueva Familia'}</h3>
            <input required placeholder="Nombre familia" value={editFam.nombre || ''} onChange={(e) => setEditFam({ ...editFam, nombre: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <div className="grid grid-cols-2 gap-2">
              <select value={editFam.tipo_general || 'comida'} onChange={(e) => setEditFam({ ...editFam, tipo_general: e.target.value as any })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                <option value="comida">Comida</option>
                <option value="bebida">Bebida</option>
                <option value="otros">Otros</option>
              </select>
              <select value={editFam.destino || 'cocina'} onChange={(e) => setEditFam({ ...editFam, destino: e.target.value as any })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                <option value="cocina">Cocina</option>
                <option value="barra">Barra</option>
                <option value="ninguno">Ninguno</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditFam(null)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white font-bold">Guardar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
