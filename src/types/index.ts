export type RolEmpleado =
  | 'superusuario'
  | 'web_admin'
  | 'web_usuario'
  | 'saas_admin'
  | 'saas_usuario'
  | 'admin'
  | 'camarero'
  | 'cocinero'
  | 'barra'
  | 'cajero';
export type DestinoPreparacion = 'cocina' | 'barra' | 'ninguno';
export type TipoElementoPlano = 'mesa' | 'barra' | 'cocina' | 'zona';
export type EstadoMesa = 'libre' | 'ocupada' | 'cuenta' | 'reservada';
export type EstadoComanda = 'abierta' | 'en_preparacion' | 'lista' | 'servida' | 'cobrada' | 'anulada';
export type EstadoLinea = 'pendiente' | 'preparando' | 'listo' | 'servido' | 'anulado';
export type TipoSerie = 'TICKET' | 'FACTURA_VENTA' | 'ALBARAN_COMPRA' | 'FACTURA_COMPRA' | 'FACTURA_ACREEDOR';
export type MetodoPago = 'efectivo' | 'tarjeta' | 'bizum' | 'mixto';

export type AccionPermiso = 'consultar' | 'insertar' | 'modificar' | 'borrar' | 'imprimir';

export interface PermisoNodo {
  acceso: boolean;
  consultar: boolean;
  insertar: boolean;
  modificar: boolean;
  borrar: boolean;
  imprimir: boolean;
  override?: boolean;
}

export interface PerfilUsuario {
  id: number;
  nombre: string;
  descripcion: string;
  permisos: Record<string, PermisoNodo>;
  activo: number;
}

export interface Configuracion {
  nombre_local: string;
  nombre_fiscal?: string;
  logo_url?: string;
  eslogan?: string;
  cif: string;
  direccion: string;
  telefono: string;
  email: string;
  moneda: string;
  iva_defecto: number;
  pasarela_modo: 'simulador' | 'stripe' | 'redsys';
  stripe_public_key: string;
  redsys_merchant_code: string;
  pie_ticket: string;
  texto_proteccion_datos?: string;
  mostrar_camarero_ticket?: string;
  mostrar_fechas_comanda_ticket?: string;
  verifactu_activo?: string;
  verifactu_entorno?: 'pruebas' | 'produccion';
  verifactu_software_id?: string;
  verifactu_certificado?: string;
  timeout_superusuario?: number;
  timeout_admin?: number;
  timeout_camarero?: number;
  timeout_cocinero?: number;
  timeout_barra?: number;
  timeout_cajero?: number;
  max_empresas_saas?: number;
}

export interface SerieDocumento {
  id: number;
  tipo: TipoSerie;
  prefijo: string;
  descripcion: string;
  ultimo_numero: number;
  predeterminada: number;
  activo: number;
}

export interface ElementoPlano {
  id: number;
  nombre: string;
  tipo: TipoElementoPlano;
  zona: string;
  capacidad: number;
  forma: 'cuadrada' | 'redonda' | 'rectangular';
  x: number;
  y: number;
  w: number;
  h: number;
  estado: EstadoMesa;
  comensales_actuales: number;
  reserva_nombre?: string;
  reserva_hora?: string;
  activo: number;
}

export interface Familia {
  id: number;
  nombre: string;
  tipo_general: 'comida' | 'bebida' | 'otros';
  destino: DestinoPreparacion;
  color: string;
  orden: number;
  activo: number;
}

export interface Alergeno {
  id: number;
  nombre: string;
  icono: string;
  descripcion: string;
  activo: number;
}

export interface Articulo {
  id: number;
  codigo: string;
  nombre: string;
  familia_id: number;
  familia_nombre?: string;
  tipo: string;
  precio_venta: number;
  precio_coste: number;
  iva: number;
  stock_actual: number;
  stock_minimo: number;
  unidad: string;
  destino: DestinoPreparacion;
  alergenos: string;
  disponible_web: number;
  descripcion: string;
  activo: number;
}

export interface DatosFiscalesContacto {
  nombre: string;
  nombre_fiscal?: string;
  nif: string;
  direccion: string;
  codigo_postal?: string;
  poblacion?: string;
  provincia?: string;
  pais?: string;
  telefono: string;
  movil?: string;
  email: string;
  web?: string;
  apartado_correos?: string;
  iban?: string;
  notas?: string;
}

export interface Empresa extends DatosFiscalesContacto {
  id: number;
  slug?: string;
  saas_cliente_id?: number;
  saas_cliente_nombre?: string;
  activo: number;
}

export interface Cliente extends DatosFiscalesContacto {
  id: number;
  empresa_id?: number;
  es_temporal?: number;
  mesa_nombre?: string;
  comensales?: number;
  pin_web: string;
  puntos: number;
  activo: number;
}

export interface Proveedor extends DatosFiscalesContacto {
  id: number;
  condiciones_pago: string;
  activo: number;
}

export interface Acreedor extends DatosFiscalesContacto {
  id: number;
  categoria: string;
  activo: number;
}

export interface Empleado extends DatosFiscalesContacto {
  id: number;
  rol: RolEmpleado;
  perfil_id?: number | null;
  empresas_ids?: number[];
  saas_cliente_id?: number | null;
  permisos?: Record<string, PermisoNodo>;
  pin: string;
  activo: number;
}

export interface ComandaLinea {
  id: number;
  comanda_id: number;
  articulo_id: number;
  articulo_nombre: string;
  cantidad: number;
  precio_unitario: number;
  iva: number;
  descuento_pct: number;
  destino: DestinoPreparacion;
  estado: EstadoLinea;
  notas: string;
  aviso_camarero: number;
  fecha_creacion: string;
  activo: number;
}

export interface Comanda {
  id: number;
  codigo: string;
  elemento_plano_id: number | null;
  mesa_nombre: string;
  origen: 'camarero' | 'tpv' | 'web_cliente';
  cliente_id: number | null;
  cliente_nombre: string;
  empleado_id: number | null;
  empleado_nombre: string;
  comensales: number;
  estado: EstadoComanda;
  notas: string;
  fecha_creacion: string;
  fecha_actualizacion: string;
  activo: number;
  lineas: ComandaLinea[];
}

export interface DocumentoVentaLinea {
  id?: number;
  documento_id?: number;
  articulo_id: number | null;
  descripcion: string;
  cantidad: number;
  precio_unitario: number;
  iva: number;
  descuento_pct: number;
  subtotal: number;
}

export interface DocumentoVenta {
  id: number;
  serie_id: number;
  numero_completo: string;
  tipo: 'TICKET' | 'FACTURA_VENTA';
  comanda_id: number | null;
  cliente_id: number | null;
  cliente_nombre: string;
  cliente_nif: string;
  empleado_id: number | null;
  empleado_nombre?: string;
  metodo_pago: MetodoPago;
  pagos_detalle?: string;
  transaccion_pasarela?: string;
  base_imponible: number;
  total_iva: number;
  total: number;
  efectivo_entregado: number;
  cambio: number;
  fecha: string;
  camarero_inicial?: string;
  fecha_inicio_comanda?: string;
  fecha_fin_comanda?: string;
  comanda_codigo?: string;
  es_resumen_servicio?: number;
  verifactu_estado?: 'pendiente' | 'enviado' | 'aceptado' | 'rechazado' | 'no_aplica';
  verifactu_hash?: string;
  verifactu_hash_anterior?: string;
  verifactu_qr_url?: string;
  verifactu_csv?: string;
  verifactu_fecha_envio?: string;
  activo: number;
  lineas?: DocumentoVentaLinea[];
}

export interface AlbaranLinea {
  id?: number;
  albaran_id?: number;
  articulo_id: number;
  articulo_nombre: string;
  cantidad: number;
  precio_coste: number;
  iva: number;
  subtotal: number;
}

export interface AlbaranCompra {
  id: number;
  serie_id: number;
  numero_completo: string;
  proveedor_id: number;
  proveedor_nombre: string;
  fecha: string;
  estado: 'pendiente_facturar' | 'facturado';
  factura_compra_id: number | null;
  base_imponible: number;
  total_iva: number;
  total: number;
  notas: string;
  activo: number;
  lineas?: AlbaranLinea[];
}

export interface FacturaCompra {
  id: number;
  serie_id: number;
  numero_completo: string;
  proveedor_id: number;
  proveedor_nombre: string;
  numero_factura_proveedor: string;
  fecha: string;
  fecha_vencimiento: string;
  estado_pago: 'pendiente' | 'pagada';
  base_imponible: number;
  total_iva: number;
  total: number;
  notas: string;
  albaranes_ids?: number[];
  activo: number;
}

export interface FacturaAcreedor {
  id: number;
  serie_id: number;
  numero_completo: string;
  acreedor_id: number;
  acreedor_nombre: string;
  concepto: string;
  numero_factura_acreedor: string;
  fecha: string;
  fecha_vencimiento: string;
  estado_pago: 'pendiente' | 'pagada';
  base_imponible: number;
  iva_pct: number;
  total_iva: number;
  total: number;
  activo: number;
}

export interface SugerenciaCompra {
  id: number;
  origen: 'cocina' | 'barra' | 'sistema';
  articulo_id: number | null;
  articulo_nombre: string;
  cantidad_sugerida: number;
  prioridad: 'alta' | 'media' | 'baja';
  motivo: string;
  empleado_nombre: string;
  estado: 'pendiente' | 'revisada' | 'pedida';
  fecha: string;
  activo: number;
}

export interface SaasTarifa {
  id: number;
  nombre: string;
  descripcion: string;
  precio_mensual: number;
  dias_demo_defecto: number;
  perfil_id?: number | null;
  activo: number;
}

export interface SaasCliente extends DatosFiscalesContacto {
  id: number;
  limite_empresas?: number;
  habilitado?: number;
  rol_saas?: 'saas_admin' | 'saas_usuario';
  activo: number;
}

export interface SaasSuscripcion {
  id: number;
  saas_cliente_id: number;
  saas_cliente_nombre?: string;
  empresa_id: number;
  empresa_nombre?: string;
  tarifa_id: number | null;
  tarifa_nombre?: string;
  modo: 'demo' | 'operativo';
  precio_mensual: number;
  periodicidad: 'mensual' | 'trimestral' | 'semestral' | 'anual';
  dias_prueba: number;
  fecha_inicio_demo: string;
  fecha_fin_demo: string;
  fecha_proxima_renovacion: string;
  estado: 'activo' | 'demo_expirada' | 'suspendido';
  activo: number;
}

export interface SaasLogLinea {
  id?: number;
  log_id?: number;
  concepto: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  activo?: number;
}

export interface SaasLogFacturacion {
  id: number;
  suscripcion_id: number;
  saas_cliente_id: number;
  saas_cliente_nombre: string;
  empresa_id: number;
  empresa_nombre: string;
  periodo_texto: string;
  periodicidad: string;
  importe_base: number;
  iva_pct: number;
  total: number;
  estado: 'borrador_simulado' | 'validado' | 'facturado' | 'descartado';
  numero_factura: string;
  fecha_generacion: string;
  notas: string;
  lineas: SaasLogLinea[];
  activo: number;
}

export interface SaasEstadoEmpresa {
  modo: 'operativo' | 'demo';
  demo_expirada: boolean;
  dias_restantes: number;
  fecha_fin_demo: string;
}

export interface DashboardResumen {
  ventas_hoy: number;
  tickets_hoy: number;
  comandas_activas: number;
  mesas_ocupadas: number;
  mesas_totales: number;
  sugerencias_pendientes: number;
  articulos_bajo_stock: Articulo[];
  avisos_camareros: Array<{
    comanda_id: number;
    mesa_nombre: string;
    articulo_nombre: string;
    cantidad: number;
    destino: DestinoPreparacion;
    linea_id: number;
  }>;
  top_articulos: Array<{ nombre: string; cantidad: number; total: number }>;
}
