import React, { useEffect, useState } from 'react';
import { ChevronDown, Edit2, Plus, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { Alergeno, Articulo, Familia } from '../types';
import { useApp } from '../context/AppContext';
import { puedeAccion } from '../utils/permisos';

export const CatalogoPage: React.FC = () => {
  const { empleado, showToast } = useApp();
  const [tab, setTab] = useState<'articulos' | 'familias' | 'alergenos'>('articulos');
  const key = tab === 'articulos' ? 'catalogo.articulos' : tab === 'familias' ? 'catalogo.familias' : 'catalogo.articulos';
  const puedeInsertar = puedeAccion(empleado, key, 'insertar');
  const puedeModificar = puedeAccion(empleado, key, 'modificar');
  const puedeBorrar = puedeAccion(empleado, key, 'borrar');

  const [familias, setFamilias] = useState<Familia[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [alergenosList, setAlergenosList] = useState<Alergeno[]>([]);

  const [editArt, setEditArt] = useState<Partial<Articulo> | null>(null);
  const [alergenosDropOpen, setAlergenosDropOpen] = useState(false);
  const [editFam, setEditFam] = useState<Partial<Familia> | null>(null);
  const [editAlergeno, setEditAlergeno] = useState<Partial<Alergeno> | null>(null);

  const cargar = async () => {
    const [f, a, al] = await Promise.all([
      api.get<Familia[]>('/familias'),
      api.get<Articulo[]>('/articulos'),
      api.get<Alergeno[]>('/alergenos'),
    ]);
    setFamilias(f);
    setArticulos(a);
    const unicos = al.filter((item, idx, arr) => arr.findIndex((x) => x.nombre.toLowerCase() === item.nombre.toLowerCase()) === idx);
    setAlergenosList(unicos);
  };

  useEffect(() => { cargar(); }, []);

  const guardarArt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editArt) return;
    try {
      if (editArt.id) await api.put(`/articulos/${editArt.id}`, editArt);
      else await api.post('/articulos', editArt);
      setEditArt(null);
      setAlergenosDropOpen(false);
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

  const guardarAlergeno = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAlergeno) return;
    try {
      if (editAlergeno.id) await api.put(`/alergenos/${editAlergeno.id}`, editAlergeno);
      else await api.post('/alergenos', editAlergeno);
      setEditAlergeno(null);
      await cargar();
      showToast('Alérgeno guardado');
    } catch (err: any) { showToast(err.message, 'err'); }
  };

  const selectedAlergenos = (editArt?.alergenos || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleAlergenoEnPlato = (nombre: string) => {
    if (!editArt) return;
    const exists = selectedAlergenos.includes(nombre);
    const next = exists ? selectedAlergenos.filter((x) => x !== nombre) : [...selectedAlergenos, nombre];
    setEditArt({ ...editArt, alergenos: next.join(', ') });
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">Catálogo: Artículos, Familias y Alérgenos</h2>
          <p className="text-sm text-slate-400">Bebidas, Entremeses, Verduras, Pescados, Carnes, Postres, descripciones y control de alérgenos</p>
        </div>
        {puedeInsertar && (
          <button
            onClick={() => {
              if (tab === 'articulos') {
                setAlergenosDropOpen(false);
                setEditArt({ codigo: '', nombre: '', familia_id: familias[0]?.id || 1, tipo: 'Carnes', precio_venta: 0, precio_coste: 0, iva: 10, stock_actual: 10, stock_minimo: 4, unidad: 'ración', destino: 'cocina', alergenos: '', disponible_web: 1, descripcion: '' });
              } else if (tab === 'familias') {
                setEditFam({ nombre: '', tipo_general: 'comida', destino: 'cocina', color: '#0EA5E9', orden: 10 });
              } else {
                setEditAlergeno({ nombre: '', icono: '⚠️', descripcion: '' });
              }
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm"
          >
            <Plus className="w-4 h-4" /> Nuevo {tab === 'articulos' ? 'Artículo' : tab === 'familias' ? 'Familia' : 'Alérgeno'}
          </button>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar">
        <button onClick={() => setTab('articulos')} className={`px-4 py-2 rounded-xl text-xs font-bold border shrink-0 ${tab === 'articulos' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>Artículos ({articulos.length})</button>
        <button onClick={() => setTab('familias')} className={`px-4 py-2 rounded-xl text-xs font-bold border shrink-0 ${tab === 'familias' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>Familias ({familias.length})</button>
        <button onClick={() => setTab('alergenos')} className={`px-4 py-2 rounded-xl text-xs font-bold border shrink-0 ${tab === 'alergenos' ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>Alérgenos ({alergenosList.length})</button>
      </div>

      {tab === 'articulos' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Nombre y Descripción</th>
                <th className="p-3">Familia / Alérgenos</th>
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
                  <td className="p-3">
                    <div className="font-bold text-white">{a.nombre}</div>
                    {a.descripcion && <div className="text-[11px] text-slate-400 line-clamp-1">{a.descripcion}</div>}
                  </td>
                  <td className="p-3">
                    <div>{a.familia_nombre} · {a.tipo}</div>
                    {a.alergenos && <div className="text-[11px] text-amber-300">{a.alergenos}</div>}
                  </td>
                  <td className="p-3 uppercase">{a.destino}</td>
                  <td className="p-3 font-bold text-orange-400">{a.precio_venta.toFixed(2)} €</td>
                  <td className={`p-3 font-bold ${a.stock_actual <= a.stock_minimo ? 'text-red-400' : 'text-emerald-400'}`}>
                    {a.stock_actual} {a.unidad}
                  </td>
                  <td className="p-3 text-right space-x-2 whitespace-nowrap">
                    {puedeModificar && (
                      <button onClick={() => { setAlergenosDropOpen(false); setEditArt(a); }} className="p-1.5 rounded-lg bg-slate-800 text-slate-200"><Edit2 className="w-3.5 h-3.5" /></button>
                    )}
                    {puedeBorrar && (
                      <button onClick={async () => { await api.softDelete(`/articulos/${a.id}`); cargar(); showToast('Artículo desactivado'); }} className="p-1.5 rounded-lg bg-red-950 text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'familias' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {familias.map((f) => (
            <div key={f.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex justify-between items-center">
              <div>
                <div className="font-bold text-white">{f.nombre}</div>
                <div className="text-xs text-slate-400 uppercase">{f.tipo_general} · Destino: {f.destino}</div>
              </div>
              <div className="flex gap-1.5">
                {puedeModificar && <button onClick={() => setEditFam(f)} className="p-2 rounded-lg bg-slate-800 text-slate-200"><Edit2 className="w-3.5 h-3.5" /></button>}
                {puedeBorrar && <button onClick={async () => { await api.softDelete(`/familias/${f.id}`); cargar(); showToast('Familia desactivada'); }} className="p-2 rounded-lg bg-red-950 text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'alergenos' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {alergenosList.map((al) => (
            <div key={al.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex justify-between items-center gap-3">
              <div>
                <div className="font-bold text-white text-sm">{al.icono} {al.nombre}</div>
                <div className="text-xs text-slate-400 mt-0.5">{al.descripcion || 'Sin descripción'}</div>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button onClick={() => setEditAlergeno(al)} className="p-2 rounded-lg bg-slate-800 text-slate-200"><Edit2 className="w-3.5 h-3.5" /></button>
                <button onClick={async () => { await api.softDelete(`/alergenos/${al.id}`); cargar(); showToast('Alérgeno desactivado'); }} className="p-2 rounded-lg bg-red-950 text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Artículo */}
      {editArt && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={guardarArt} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-xl space-y-3 my-auto text-xs">
            <h3 className="font-bold text-white text-base">{editArt.id ? 'Editar Artículo / Plato' : 'Nuevo Artículo / Plato'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400">Código</label>
                <input placeholder="Código" value={editArt.codigo || ''} onChange={(e) => setEditArt({ ...editArt, codigo: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Nombre del Plato / Bebida *</label>
                <input required placeholder="Nombre" value={editArt.nombre || ''} onChange={(e) => setEditArt({ ...editArt, nombre: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Familia</label>
                <select value={editArt.familia_id || 1} onChange={(e) => setEditArt({ ...editArt, familia_id: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                  {familias.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
                </select>
              </div>
              <div>
                <label className="text-slate-400">Tipo (Verduras, Carnes...)</label>
                <input placeholder="Tipo" value={editArt.tipo || ''} onChange={(e) => setEditArt({ ...editArt, tipo: e.target.value })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Precio Venta € *</label>
                <input required type="number" step="0.01" value={editArt.precio_venta ?? 0} onChange={(e) => setEditArt({ ...editArt, precio_venta: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Precio Coste €</label>
                <input type="number" step="0.01" value={editArt.precio_coste ?? 0} onChange={(e) => setEditArt({ ...editArt, precio_coste: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Stock Actual</label>
                <input type="number" step="0.1" value={editArt.stock_actual ?? 0} onChange={(e) => setEditArt({ ...editArt, stock_actual: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Stock Mínimo</label>
                <input type="number" step="0.1" value={editArt.stock_minimo ?? 5} onChange={(e) => setEditArt({ ...editArt, stock_minimo: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="text-slate-400">Destino Preparación</label>
                <select value={editArt.destino || 'cocina'} onChange={(e) => setEditArt({ ...editArt, destino: e.target.value as any })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                  <option value="cocina">Cocina</option>
                  <option value="barra">Barra</option>
                  <option value="ninguno">Ninguno</option>
                </select>
              </div>
              <div>
                <label className="text-slate-400">Visible en Carta Web</label>
                <select value={editArt.disponible_web ?? 1} onChange={(e) => setEditArt({ ...editArt, disponible_web: Number(e.target.value) })} className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white">
                  <option value={1}>Sí, mostrar en Carta Web</option>
                  <option value={0}>No, solo TPV / Camareros</option>
                </select>
              </div>

              {/* Desplegable de Alérgenos desde tabla maestra */}
              <div className="col-span-2 space-y-2">
                <label className="text-slate-400 block">Alérgenos (elige 1 o varios del desplegable)</label>
                <div className="flex gap-2">
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && !selectedAlergenos.includes(val)) toggleAlergenoEnPlato(val);
                    }}
                    className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white"
                  >
                    <option value="">+ Seleccionar alérgeno del desplegable...</option>
                    {alergenosList.map((al) => (
                      <option key={al.id} value={al.nombre} disabled={selectedAlergenos.includes(al.nombre)}>
                        {al.icono} {al.nombre} {selectedAlergenos.includes(al.nombre) ? '(Ya añadido)' : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setAlergenosDropOpen(!alergenosDropOpen)}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold flex items-center gap-1 shrink-0"
                  >
                    {alergenosDropOpen ? 'Ocultar lista' : 'Ver todos'} <ChevronDown className="w-4 h-4" />
                  </button>
                </div>

                {selectedAlergenos.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedAlergenos.map((nom) => {
                      const found = alergenosList.find((x) => x.nombre === nom);
                      return (
                        <span
                          key={nom}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 font-semibold"
                        >
                          {found?.icono || '⚠️'} {nom}
                          <button
                            type="button"
                            onClick={() => toggleAlergenoEnPlato(nom)}
                            className="text-amber-300 hover:text-white font-bold ml-0.5"
                            title="Quitar"
                          >
                            ×
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                {alergenosDropOpen && (
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-700 grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-48 overflow-y-auto">
                    {alergenosList.map((al) => {
                      const checked = selectedAlergenos.includes(al.nombre);
                      return (
                        <label
                          key={al.id}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer border ${
                            checked ? 'bg-amber-500/20 border-amber-500/50 text-amber-200' : 'bg-slate-900 border-slate-800 text-slate-300'
                          }`}
                        >
                          <input type="checkbox" checked={checked} onChange={() => toggleAlergenoEnPlato(al.nombre)} />
                          <span className="truncate">{al.icono} {al.nombre}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Descripción completa del plato */}
              <div className="col-span-2">
                <label className="text-slate-400">Descripción completa del plato (ingredientes, elaboración, notas)</label>
                <textarea
                  rows={3}
                  placeholder="Describe ingredientes principales, guarnición, punto de cocción o sugerencia de maridaje..."
                  value={editArt.descripcion || ''}
                  onChange={(e) => setEditArt({ ...editArt, descripcion: e.target.value })}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setEditArt(null)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white font-bold">Guardar</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Familia */}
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

      {/* Modal Alérgeno */}
      {editAlergeno && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={guardarAlergeno} className="bg-slate-900 border border-slate-700 rounded-2xl p-5 w-full max-w-md space-y-3 text-xs">
            <h3 className="font-bold text-white text-sm">{editAlergeno.id ? 'Editar Alérgeno' : 'Nuevo Alérgeno'}</h3>
            <div className="grid grid-cols-4 gap-2">
              <input placeholder="Icono" value={editAlergeno.icono || '⚠️'} onChange={(e) => setEditAlergeno({ ...editAlergeno, icono: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-center" />
              <input required placeholder="Nombre alérgeno *" value={editAlergeno.nombre || ''} onChange={(e) => setEditAlergeno({ ...editAlergeno, nombre: e.target.value })} className="col-span-3 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            </div>
            <textarea rows={2} placeholder="Descripción / trazas habituales" value={editAlergeno.descripcion || ''} onChange={(e) => setEditAlergeno({ ...editAlergeno, descripcion: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white" />
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditAlergeno(null)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold">Cancelar</button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white font-bold">Guardar</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
