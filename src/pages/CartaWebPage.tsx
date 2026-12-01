import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, LogOut, Minus, Plus, RefreshCw, Search, Send, ShoppingBag, UserPlus, X } from 'lucide-react';
import { api } from '../services/api';
import { Articulo, Cliente, ElementoPlano, Familia } from '../types';
import { useApp } from '../context/AppContext';

export const CartaWebPage: React.FC = () => {
  const { empresaId, showToast, refreshGlobal } = useApp();
  const { slugFromUrl, estIdFromHash, mesaIdFromHash } = (() => {
    const hash = window.location.hash || '';
    const [hashPath, hashQuery = ''] = hash.split('?');
    const hashMatch = hashPath.match(/^#?\/r\/([^/]+)/);
    const spHash = new URLSearchParams(hashQuery);
    const spSearch = new URLSearchParams(window.location.search);
    return {
      slugFromUrl: (hashMatch?.[1] || spHash.get('r') || spSearch.get('r') || '').trim(),
      estIdFromHash: Number(spHash.get('establecimiento') || spSearch.get('establecimiento') || 0),
      mesaIdFromHash: Number(spHash.get('mesa') || spSearch.get('mesa') || 0),
    };
  })();
  const [establecimientoId, setEstablecimientoId] = useState<number>(estIdFromHash || empresaId || 1);
  const [estInfo, setEstInfo] = useState<{ id: number; slug?: string; nombre: string; eslogan: string; logo_url: string; direccion: string } | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [modoAcceso, setModoAcceso] = useState<'login' | 'registro' | 'temporal'>('login');
  const [loginForm, setLoginForm] = useState({ identificador: '', pin: '' });
  const [regForm, setRegForm] = useState({ nombre: '', nombre_fiscal: '', nif: '', direccion: '', codigo_postal: '', poblacion: '', telefono: '', email: '', pin_web: '' });
  const [tempForm, setTempForm] = useState({ nombre: '', mesa_nombre: '', comensales: 2, telefono: '', email: '' });
  const [captcha, setCaptcha] = useState<{ a: number; b: number; ts: number; token: string } | null>(null);
  const [captchaResp, setCaptchaResp] = useState('');

  const cargarCaptcha = () => {
    api.get<{ a: number; b: number; ts: number; token: string }>('/auth/captcha').then((c) => {
      setCaptcha(c);
      setCaptchaResp('');
    }).catch(() => {});
  };

  const [familias, setFamilias] = useState<Familia[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [mesas, setMesas] = useState<ElementoPlano[]>([]);
  const [mesaId, setMesaId] = useState<number>(mesaIdFromHash || 0);
  const [famActiva, setFamActiva] = useState(0);
  const [busqueda, setBusqueda] = useState('');
  const [carrito, setCarrito] = useState<Array<{ art: Articulo; cant: number }>>([]);
  const [notas, setNotas] = useState('');
  const [drawerMobile, setDrawerMobile] = useState(false);

  useEffect(() => {
    let cancelado = false;
    cargarCaptcha();
    const endpoint = slugFromUrl
      ? `/establecimiento-publico?slug=${encodeURIComponent(slugFromUrl)}`
      : `/establecimiento-publico?id=${estIdFromHash || empresaId || 1}`;
    api.get<any>(endpoint).then(async (info) => {
      if (cancelado) return;
      const resolvedId = Number(info?.id || estIdFromHash || empresaId || 1);
      localStorage.setItem('rb_empresa_id', String(resolvedId));
      setEstablecimientoId(resolvedId);
      setEstInfo(info);
      const [f, a, p] = await Promise.all([
        api.get<Familia[]>('/familias'),
        api.get<Articulo[]>('/articulos'),
        api.get<ElementoPlano[]>('/plano'),
      ]);
      if (cancelado) return;
      setFamilias(f);
      setArticulos(a.filter((x) => x.disponible_web === 1));
      const serv = p.filter((x) => x.tipo === 'mesa' || x.tipo === 'barra');
      setMesas(serv);
      if (mesaIdFromHash) {
        const mQr = serv.find((x) => x.id === mesaIdFromHash);
        if (mQr) {
          setMesaId(mQr.id);
          setTempForm((prev) => ({ ...prev, mesa_nombre: mQr.nombre }));
        }
      }
    });
    return () => { cancelado = true; };
  }, [slugFromUrl, estIdFromHash, empresaId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captcha || Number(captchaResp) !== captcha.a + captcha.b) {
      showToast('Captcha incorrecto', 'err');
      cargarCaptcha();
      return;
    }
    try {
      const c = await api.post<Cliente>('/clientes/login', {
        ...loginForm,
        captcha_a: captcha.a,
        captcha_b: captcha.b,
        captcha_ts: captcha.ts,
        captcha_token: captcha.token,
        captcha_respuesta: captchaResp,
      });
      setCliente(c);
      showToast(`Bienvenido/a, ${c.nombre}`);
    } catch (err: any) {
      showToast(err.message, 'err');
      cargarCaptcha();
    }
  };

  const handleRegistro = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const c = await api.post<Cliente>('/clientes', regForm);
      setCliente(c);
      showToast(`Cuenta permanente creada. ¡Bienvenido/a, ${c.nombre}!`);
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const handleTemporal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const c = await api.post<Cliente>('/clientes/temporal', tempForm);
      setCliente(c);
      const m = mesas.find((x) => x.nombre.toLowerCase() === tempForm.mesa_nombre.toLowerCase());
      if (m) setMesaId(m.id);
      showToast(`Acceso temporal activado para ${c.nombre}`);
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  const addItem = (art: Articulo) => {
    setCarrito((prev) => {
      const idx = prev.findIndex((x) => x.art.id === art.id);
      if (idx >= 0) return prev.map((x, i) => (i === idx ? { ...x, cant: x.cant + 1 } : x));
      return [...prev, { art, cant: 1 }];
    });
  };

  const subItem = (artId: number) => {
    setCarrito((prev) =>
      prev
        .map((x) => (x.art.id === artId ? { ...x, cant: x.cant - 1 } : x))
        .filter((x) => x.cant > 0)
    );
  };

  const enviarPedidoWeb = async () => {
    if (!cliente) return;
    if (!carrito.length) return showToast('Añade productos a tu pedido', 'err');
    const mesa = mesas.find((m) => m.id === mesaId);
    try {
      const res = await api.post<{ id: number; codigo: string }>('/comandas', {
        elemento_plano_id: mesa ? mesa.id : null,
        mesa_nombre: mesa ? mesa.nombre : 'Pedido Web / Recoger',
        origen: 'web_cliente',
        cliente_id: cliente.id,
        cliente_nombre: cliente.nombre,
        comensales: 1,
        notas,
        lineas: carrito.map((x) => ({
          articulo_id: x.art.id,
          articulo_nombre: x.art.nombre,
          cantidad: x.cant,
          precio_unitario: x.art.precio_venta,
          iva: x.art.iva,
          destino: x.art.destino,
          notas: 'Pedido Web Cliente',
        })),
      });
      setCarrito([]);
      setNotas('');
      setDrawerMobile(false);
      refreshGlobal();
      showToast(`Comanda ${res.codigo} enviada a Cocina y Barra!`);
    } catch (err: any) {
      showToast(err.message, 'err');
    }
  };

  if (!cliente) {
    return (
      <div className="p-4 md:p-10 max-w-md mx-auto">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl">
          <div className="text-center space-y-1.5">
            <img
              src={estInfo?.logo_url || './logo-moratalla-restaurante.jpg'}
              alt={estInfo?.nombre || 'Establecimiento'}
              className="w-20 h-20 rounded-2xl mx-auto object-cover border border-orange-500/40"
            />
            <h2 className="text-xl font-bold text-white">{estInfo?.nombre || 'Carta Digital'}</h2>
            {estInfo?.eslogan && <p className="text-xs text-orange-400 italic">"{estInfo.eslogan}"</p>}
            {estInfo?.direccion && <p className="text-[11px] text-slate-400">{estInfo.direccion}</p>}
            {mesaId > 0 && mesas.find((m) => m.id === mesaId) && (
              <div className="inline-block px-3 py-1 rounded-full bg-orange-500/20 border border-orange-500/40 text-orange-300 text-xs font-bold mt-1">
                Mesa asignada por QR: {mesas.find((m) => m.id === mesaId)?.nombre}
              </div>
            )}
            <p className="text-xs text-slate-400 pt-1">Identifícate como cliente de este establecimiento para pedir tu comanda</p>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button onClick={() => setModoAcceso('login')} className={`py-2.5 rounded-xl text-[11px] font-bold ${modoAcceso === 'login' ? 'bg-orange-600 text-white' : 'bg-slate-950 text-slate-400'}`}>
              Ya soy cliente
            </button>
            <button onClick={() => setModoAcceso('registro')} className={`py-2.5 rounded-xl text-[11px] font-bold ${modoAcceso === 'registro' ? 'bg-orange-600 text-white' : 'bg-slate-950 text-slate-400'}`}>
              Alta Permanente
            </button>
            <button onClick={() => setModoAcceso('temporal')} className={`py-2.5 rounded-xl text-[11px] font-bold ${modoAcceso === 'temporal' ? 'bg-orange-600 text-white' : 'bg-slate-950 text-slate-400'}`}>
              Esporádico
            </button>
          </div>

          {modoAcceso === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3">
              <div>
                <label className="text-xs text-slate-400">Teléfono, Email o NIF</label>
                <input required value={loginForm.identificador} onChange={(e) => setLoginForm({ ...loginForm, identificador: e.target.value })} className="w-full mt-1 px-3 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              </div>
              <div>
                <label className="text-xs text-slate-400">PIN de acceso web</label>
                <input required type="password" inputMode="numeric" value={loginForm.pin} onChange={(e) => setLoginForm({ ...loginForm, pin: e.target.value })} placeholder="Introduce tu PIN" className="w-full mt-1 px-3 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white" />
              </div>
              <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                <span className="font-mono font-bold text-orange-400 text-sm px-2">
                  {captcha ? `${captcha.a} + ${captcha.b} =` : '...'}
                </span>
                <input required type="number" inputMode="numeric" value={captchaResp} onChange={(e) => setCaptchaResp(e.target.value)} placeholder="Suma" className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white" />
                <button type="button" onClick={cargarCaptcha} className="p-2 text-slate-400 hover:text-white"><RefreshCw className="w-4 h-4" /></button>
              </div>
              <button type="submit" className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm">
                Acceder a la Carta
              </button>
            </form>
          )}

          {modoAcceso === 'registro' && (
            <form onSubmit={handleRegistro} className="space-y-2.5">
              <input required placeholder="Nombre completo *" value={regForm.nombre} onChange={(e) => setRegForm({ ...regForm, nombre: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <input placeholder="Razón social / Datos fiscales" value={regForm.nombre_fiscal} onChange={(e) => setRegForm({ ...regForm, nombre_fiscal: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <input required placeholder="NIF / CIF *" value={regForm.nif} onChange={(e) => setRegForm({ ...regForm, nif: e.target.value })} className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
                <input required placeholder="Teléfono *" value={regForm.telefono} onChange={(e) => setRegForm({ ...regForm, telefono: e.target.value })} className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              </div>
              <input required type="email" placeholder="Email *" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <input placeholder="Dirección, CP y Población" value={regForm.direccion} onChange={(e) => setRegForm({ ...regForm, direccion: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <input required type="password" placeholder="PIN de acceso (4 dígitos) *" value={regForm.pin_web} onChange={(e) => setRegForm({ ...regForm, pin_web: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2">
                <UserPlus className="w-4 h-4" /> Crear Cuenta Permanente
              </button>
            </form>
          )}

          {modoAcceso === 'temporal' && (
            <form onSubmit={handleTemporal} className="space-y-2.5">
              <p className="text-[11px] text-slate-400">Para realizar comandas esporádicas sin registro permanente:</p>
              <input required placeholder="Tu nombre *" value={tempForm.nombre} onChange={(e) => setTempForm({ ...tempForm, nombre: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <select value={tempForm.mesa_nombre} onChange={(e) => setTempForm({ ...tempForm, mesa_nombre: e.target.value })} className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white">
                  <option value="">Recoger / Barra</option>
                  {mesas.map((m) => <option key={m.id} value={m.nombre}>{m.nombre}</option>)}
                </select>
                <input type="number" min={1} placeholder="Comensales" value={tempForm.comensales} onChange={(e) => setTempForm({ ...tempForm, comensales: Number(e.target.value) })} className="px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              </div>
              <input required placeholder="Teléfono *" value={tempForm.telefono} onChange={(e) => setTempForm({ ...tempForm, telefono: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <input type="email" placeholder="Email" value={tempForm.email} onChange={(e) => setTempForm({ ...tempForm, email: e.target.value })} className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white" />
              <button type="submit" className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm">
                Continuar a la Carta
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-800 text-center">
            <a
              href="https://www.moratalla-murcia.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-400 hover:text-orange-300"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Ir a www.moratalla-murcia.com
            </a>
          </div>
        </div>
      </div>
    );
  }

  const total = carrito.reduce((s, x) => s + x.art.precio_venta * x.cant, 0);
  const totalUnidades = carrito.reduce((s, x) => s + x.cant, 0);
  const visibles = articulos.filter((a) => {
    const matchFam = famActiva === 0 || a.familia_id === famActiva;
    const matchText = !busqueda.trim() || a.nombre.toLowerCase().includes(busqueda.toLowerCase());
    return matchFam && matchText;
  });

  const panelPedido = (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
      <h3 className="font-bold text-white flex items-center gap-2">
        <ShoppingBag className="w-4 h-4 text-orange-400" /> Tu Pedido ({totalUnidades})
      </h3>
      {carrito.length === 0 ? (
        <p className="text-xs text-slate-500 py-5 text-center">Selecciona platos o bebidas de la carta.</p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {carrito.map((c) => (
            <div key={c.art.id} className="flex justify-between items-center text-xs bg-slate-950 px-3 py-2.5 rounded-xl border border-slate-800 gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-white truncate">{c.art.nombre}</div>
                <div className="text-orange-400 font-bold">{(c.cant * c.art.precio_venta).toFixed(2)} €</div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => subItem(c.art.id)} className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                <span className="w-5 text-center font-bold">{c.cant}</span>
                <button onClick={() => addItem(c.art)} className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}
      <input value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Alergias o comentarios..." className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white" />
      <div className="flex justify-between font-bold text-white border-t border-slate-800 pt-3">
        <span>Total</span>
        <span className="text-emerald-400 text-lg">{total.toFixed(2)} €</span>
      </div>
      <button onClick={enviarPedidoWeb} disabled={!carrito.length} className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white font-bold text-sm flex items-center justify-center gap-2">
        <Send className="w-4 h-4" /> Enviar Comanda
      </button>
    </div>
  );

  return (
    <div className="w-full max-w-6xl mx-auto p-3 md:p-6 space-y-4 pb-28 lg:pb-6 overflow-x-hidden">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold text-white text-base sm:text-lg break-words">{estInfo?.nombre || 'Carta Digital'} — Hola, {cliente.nombre}</h2>
          <p className="text-xs text-slate-400">Puntos acumulados: <b className="text-orange-400">{cliente.puntos}</b></p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto min-w-0">
          <select value={mesaId} onChange={(e) => setMesaId(Number(e.target.value))} className="min-w-0 flex-1 sm:flex-initial px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-semibold text-white truncate">
            <option value={0}>Para recoger en Barra</option>
            {mesas.map((m) => (
              <option key={m.id} value={m.id}>Estoy en {m.nombre} ({m.zona})</option>
            ))}
          </select>
          <button onClick={() => setCliente(null)} className="p-2.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white" title="Cerrar sesión">
            <LogOut className="w-4 h-4" />
          </button>
          {!cliente.es_temporal && (
            <button
              onClick={async () => {
                await api.post(`/clientes/${cliente.id}/baja`, {});
                setCliente(null);
                showToast('Baja tramitada correctamente');
              }}
              className="px-2.5 py-2 rounded-xl bg-red-950/70 text-red-300 text-[11px] font-semibold"
            >
              Solicitar Baja
            </button>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 min-w-0 w-full space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar en la carta..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white focus:border-orange-500 outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2 pb-1">
            <button onClick={() => setFamActiva(0)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${famActiva === 0 ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>Toda la Carta</button>
            {familias.map((f) => (
              <button key={f.id} onClick={() => setFamActiva(f.id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${famActiva === f.id ? 'bg-orange-600 border-orange-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-300'}`}>{f.nombre}</button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibles.map((art) => {
              const enCarrito = carrito.find((c) => c.art.id === art.id)?.cant || 0;
              return (
                <div key={art.id} className={`min-w-0 w-full bg-slate-900 border rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 ${enCarrito > 0 ? 'border-orange-500/70' : 'border-slate-800'}`}>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-bold text-white text-sm break-words">{art.nombre}</div>
                    {art.descripcion && <p className="text-xs text-slate-400 break-words">{art.descripcion}</p>}
                    {art.alergenos && <span className="inline-block max-w-full break-words text-[10px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">Alérgenos: {art.alergenos}</span>}
                    <div className="font-black text-orange-400 text-base pt-1">{Number(art.precio_venta).toFixed(2)} €</div>
                  </div>
                  <div className="self-end shrink-0">
                    {enCarrito > 0 ? (
                      <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-700">
                        <button onClick={() => subItem(art.id)} className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center"><Minus className="w-4 h-4" /></button>
                        <span className="w-5 text-center font-bold text-sm">{enCarrito}</span>
                        <button onClick={() => addItem(art)} className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center"><Plus className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <button onClick={() => addItem(art)} className="w-10 h-10 rounded-xl bg-orange-600 hover:bg-orange-500 active:scale-95 text-white flex items-center justify-center">
                        <Plus className="w-5 h-5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="hidden lg:block lg:col-span-4 h-fit">
          {panelPedido}
        </div>
      </div>

      {/* Barra Flotante Móvil */}
      <div className="lg:hidden fixed bottom-16 inset-x-3 z-20">
        <button
          onClick={() => setDrawerMobile(true)}
          className="w-full flex items-center justify-between px-4 py-3.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white shadow-2xl border border-orange-400/40"
        >
          <span className="flex items-center gap-2 font-bold text-sm">
            <ShoppingBag className="w-5 h-5" />
            Ver Tu Pedido ({totalUnidades})
          </span>
          <span className="font-black text-base">{total.toFixed(2)} €</span>
        </button>
      </div>

      {drawerMobile && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/80 flex flex-col justify-end">
          <div className="bg-slate-950 border-t border-slate-800 rounded-t-3xl p-4 max-h-[85vh] overflow-y-auto space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-slate-800">
              <span className="font-bold text-white text-sm">Tu Pedido</span>
              <button onClick={() => setDrawerMobile(false)} className="p-2 rounded-xl bg-slate-900 text-slate-300">
                <X className="w-5 h-5" />
              </button>
            </div>
            {panelPedido}
          </div>
        </div>
      )}
    </div>
  );
};
