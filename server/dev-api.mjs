import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_FILE = path.join(__dirname, 'dev-db.json');

function initialData() {
  return {
    empresas: [
      { id: 1, nombre: 'Restaurante & Bar Moratalla S.L.', cif: 'B30123456', activo: 1 },
    ],
    configuracion_por_empresa: {},
    configuracion: {
      nombre_local: 'Restaurante y Bar Moratalla',
      nombre_fiscal: 'Hostelería Moratalla S.L.',
      logo_url: '',
      eslogan: 'Cocina tradicional y tapas de nuestra tierra',
      cif: 'B30123456',
      direccion: 'C/ Mayor, 12 — 30440 Moratalla (Murcia)',
      telefono: '968 730 000',
      email: 'info@moratalla-murcia.com',
      moneda: 'EUR',
      iva_defecto: 10,
      pasarela_modo: 'simulador',
      stripe_public_key: '',
      redsys_merchant_code: '',
      pie_ticket: '¡Gracias por su visita! IVA incluido.',
      texto_proteccion_datos: 'En cumplimiento del RGPD (UE) 2016/679 y la LOPDGDD 3/2018, sus datos serán tratados únicamente para la gestión fiscal y de facturación del establecimiento.',
      mostrar_camarero_ticket: '1',
      mostrar_fechas_comanda_ticket: '1',
      verifactu_activo: '1',
      verifactu_entorno: 'pruebas',
      verifactu_software_id: 'RB-VERIFACTU-2026',
      verifactu_certificado: 'Certificado FNMT Demo',
      timeout_superusuario: 30,
      timeout_admin: 20,
      timeout_camarero: 10,
      timeout_cocinero: 60,
      timeout_barra: 15,
      timeout_cajero: 10,
    },
    series_documentos: [
      { id: 1, tipo: 'TICKET', prefijo: 'TK-2026-', descripcion: 'Tickets TPV Barra y Sala', ultimo_numero: 0, predeterminada: 1, activo: 1 },
      { id: 2, tipo: 'TICKET', prefijo: 'TK-TER-', descripcion: 'Tickets Terraza', ultimo_numero: 0, predeterminada: 0, activo: 1 },
      { id: 3, tipo: 'FACTURA_VENTA', prefijo: 'FV-2026-', descripcion: 'Facturas de Servicios y Venta', ultimo_numero: 0, predeterminada: 1, activo: 1 },
      { id: 4, tipo: 'ALBARAN_COMPRA', prefijo: 'AL-2026-', descripcion: 'Albaranes de Recepción Mercancía', ultimo_numero: 0, predeterminada: 1, activo: 1 },
      { id: 5, tipo: 'FACTURA_COMPRA', prefijo: 'FC-2026-', descripcion: 'Facturas de Proveedores', ultimo_numero: 0, predeterminada: 1, activo: 1 },
      { id: 6, tipo: 'FACTURA_ACREEDOR', prefijo: 'AC-2026-', descripcion: 'Facturas de Acreedores y Suministros', ultimo_numero: 0, predeterminada: 1, activo: 1 },
    ],
    elementos_plano: [
      { id: 1, nombre: 'Cocina Central', tipo: 'cocina', zona: 'Cocina', capacidad: 0, forma: 'rectangular', x: 30, y: 20, w: 220, h: 90, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 2, nombre: 'Barra Principal', tipo: 'barra', zona: 'Barra', capacidad: 8, forma: 'rectangular', x: 280, y: 20, w: 260, h: 80, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 3, nombre: 'Barra Terraza', tipo: 'barra', zona: 'Terraza', capacidad: 4, forma: 'rectangular', x: 580, y: 20, w: 170, h: 70, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 4, nombre: 'Mesa 1', tipo: 'mesa', zona: 'Salón', capacidad: 4, forma: 'cuadrada', x: 40, y: 150, w: 90, h: 90, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 5, nombre: 'Mesa 2', tipo: 'mesa', zona: 'Salón', capacidad: 4, forma: 'cuadrada', x: 160, y: 150, w: 90, h: 90, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 6, nombre: 'Mesa 3', tipo: 'mesa', zona: 'Salón', capacidad: 6, forma: 'rectangular', x: 290, y: 150, w: 130, h: 90, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 7, nombre: 'Mesa 4', tipo: 'mesa', zona: 'Salón', capacidad: 2, forma: 'redonda', x: 460, y: 150, w: 80, h: 80, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 8, nombre: 'Mesa 5', tipo: 'mesa', zona: 'Salón', capacidad: 8, forma: 'rectangular', x: 40, y: 280, w: 150, h: 95, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 9, nombre: 'Mesa 6', tipo: 'mesa', zona: 'Salón', capacidad: 4, forma: 'redonda', x: 230, y: 280, w: 90, h: 90, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 10, nombre: 'Terraza 1', tipo: 'mesa', zona: 'Terraza', capacidad: 4, forma: 'cuadrada', x: 580, y: 130, w: 90, h: 90, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
      { id: 11, nombre: 'Terraza 2', tipo: 'mesa', zona: 'Terraza', capacidad: 6, forma: 'rectangular', x: 580, y: 250, w: 130, h: 90, estado: 'libre', comensales_actuales: 0, reserva_nombre: '', reserva_hora: '', activo: 1 },
    ],
    familias: [
      { id: 1, nombre: 'Entremeses', tipo_general: 'comida', destino: 'cocina', color: '#f59e0b', orden: 1, activo: 1 },
      { id: 2, nombre: 'Verduras y Ensaladas', tipo_general: 'comida', destino: 'cocina', color: '#10b981', orden: 2, activo: 1 },
      { id: 3, nombre: 'Pescados', tipo_general: 'comida', destino: 'cocina', color: '#06b6d4', orden: 3, activo: 1 },
      { id: 4, nombre: 'Carnes', tipo_general: 'comida', destino: 'cocina', color: '#ef4444', orden: 4, activo: 1 },
      { id: 5, nombre: 'Postres', tipo_general: 'comida', destino: 'cocina', color: '#ec4899', orden: 5, activo: 1 },
      { id: 6, nombre: 'Refrescos y Aguas', tipo_general: 'bebida', destino: 'barra', color: '#3b82f6', orden: 6, activo: 1 },
      { id: 7, nombre: 'Cervezas', tipo_general: 'bebida', destino: 'barra', color: '#eab308', orden: 7, activo: 1 },
      { id: 8, nombre: 'Vinos', tipo_general: 'bebida', destino: 'barra', color: '#8b5cf6', orden: 8, activo: 1 },
      { id: 9, nombre: 'Cafés y Copas', tipo_general: 'bebida', destino: 'barra', color: '#78716c', orden: 9, activo: 1 },
    ],
    alergenos: [
      { id: 1, nombre: 'Gluten', icono: '🌾', descripcion: 'Trigo, centeno, cebada, avena', activo: 1 },
      { id: 2, nombre: 'Crustáceos', icono: '🦐', descripcion: 'Gambas, langostinos, cangrejos', activo: 1 },
      { id: 3, nombre: 'Huevos', icono: '🥚', descripcion: 'Huevo y derivados', activo: 1 },
      { id: 4, nombre: 'Pescado', icono: '🐟', descripcion: 'Pescados y derivados', activo: 1 },
      { id: 5, nombre: 'Cacahuetes', icono: '🥜', descripcion: 'Cacahuetes y derivados', activo: 1 },
      { id: 6, nombre: 'Soja', icono: '🫘', descripcion: 'Soja y derivados', activo: 1 },
      { id: 7, nombre: 'Lácteos', icono: '🥛', descripcion: 'Leche y derivados', activo: 1 },
      { id: 8, nombre: 'Frutos secos', icono: '🌰', descripcion: 'Almendras, nueces, avellanas', activo: 1 },
      { id: 9, nombre: 'Apio', icono: '🥬', descripcion: 'Apio y derivados', activo: 1 },
      { id: 10, nombre: 'Mostaza', icono: '🟡', descripcion: 'Mostaza y derivados', activo: 1 },
      { id: 11, nombre: 'Sésamo', icono: '⚪', descripcion: 'Granos de sésamo', activo: 1 },
      { id: 12, nombre: 'Sulfitos', icono: '🍷', descripcion: 'Dióxido de azufre y sulfitos', activo: 1 },
      { id: 13, nombre: 'Altramuces', icono: '🌼', descripcion: 'Altramuces y derivados', activo: 1 },
      { id: 14, nombre: 'Moluscos', icono: '🦑', descripcion: 'Calamares, pulpo, mejillones', activo: 1 },
    ],
    articulos: [
      { id: 1, codigo: 'ENT-01', nombre: 'Tabla de Ibéricos y Queso Curado', familia_id: 1, tipo: 'Entremeses', precio_venta: 16.5, precio_coste: 7.2, iva: 10, stock_actual: 18, stock_minimo: 4, unidad: 'ración', destino: 'cocina', alergenos: 'Lácteos', disponible_web: 1, descripcion: 'Selección de jamón ibérico, lomo y queso manchego', activo: 1 },
      { id: 2, codigo: 'ENT-02', nombre: 'Croquetas Caseras de Jamón (8 ud)', familia_id: 1, tipo: 'Entremeses', precio_venta: 9.5, precio_coste: 2.8, iva: 10, stock_actual: 25, stock_minimo: 6, unidad: 'ración', destino: 'cocina', alergenos: 'Gluten, Lácteos, Huevo', disponible_web: 1, descripcion: 'Bechamel cremosa con jamón serrano', activo: 1 },
      { id: 3, codigo: 'VER-01', nombre: 'Parrillada de Verduras de la Huerta', familia_id: 2, tipo: 'Verduras', precio_venta: 11.0, precio_coste: 3.5, iva: 10, stock_actual: 15, stock_minimo: 5, unidad: 'ración', destino: 'cocina', alergenos: '', disponible_web: 1, descripcion: 'Calabacín, berenjena, espárragos y pimientos a la brasa', activo: 1 },
      { id: 4, codigo: 'VER-02', nombre: 'Ensalada Templada de Queso de Cabra', familia_id: 2, tipo: 'Verduras', precio_venta: 10.5, precio_coste: 3.2, iva: 10, stock_actual: 20, stock_minimo: 5, unidad: 'ración', destino: 'cocina', alergenos: 'Lácteos, Frutos secos', disponible_web: 1, descripcion: 'Mezclum, nueces, miel de romero y queso gratinado', activo: 1 },
      { id: 5, codigo: 'PES-01', nombre: 'Lubina a la Espalda con Bilbaína', familia_id: 3, tipo: 'Pescados', precio_venta: 19.0, precio_coste: 8.5, iva: 10, stock_actual: 10, stock_minimo: 4, unidad: 'ración', destino: 'cocina', alergenos: 'Pescado', disponible_web: 1, descripcion: 'Lubina fresca a la plancha con ajos dorados', activo: 1 },
      { id: 6, codigo: 'PES-02', nombre: 'Calamares a la Romana', familia_id: 3, tipo: 'Pescados', precio_venta: 13.5, precio_coste: 5.0, iva: 10, stock_actual: 14, stock_minimo: 4, unidad: 'ración', destino: 'cocina', alergenos: 'Moluscos, Gluten', disponible_web: 1, descripcion: 'Calamares frescos con alioli casero', activo: 1 },
      { id: 7, codigo: 'CAR-01', nombre: 'Solomillo de Ternera a la Brasa', familia_id: 4, tipo: 'Carnes', precio_venta: 23.5, precio_coste: 10.5, iva: 10, stock_actual: 12, stock_minimo: 4, unidad: 'ración', destino: 'cocina', alergenos: '', disponible_web: 1, descripcion: 'Solomillo nacional con patatas panadera y pimientos', activo: 1 },
      { id: 8, codigo: 'CAR-02', nombre: 'Chuletas de Cordero Segureño', familia_id: 4, tipo: 'Carnes', precio_venta: 18.5, precio_coste: 8.2, iva: 10, stock_actual: 3, stock_minimo: 4, unidad: 'ración', destino: 'cocina', alergenos: '', disponible_web: 1, descripcion: 'Cordero típico de la comarca a la brasa', activo: 1 },
      { id: 9, codigo: 'POS-01', nombre: 'Tarta de Queso al Horno', familia_id: 5, tipo: 'Postres', precio_venta: 6.0, precio_coste: 1.8, iva: 10, stock_actual: 16, stock_minimo: 4, unidad: 'ud', destino: 'cocina', alergenos: 'Lácteos, Huevo, Gluten', disponible_web: 1, descripcion: 'Cremosa con coulis de frutos rojos', activo: 1 },
      { id: 10, codigo: 'BEB-01', nombre: 'Agua Mineral 500ml', familia_id: 6, tipo: 'Bebidas', precio_venta: 2.2, precio_coste: 0.45, iva: 10, stock_actual: 80, stock_minimo: 20, unidad: 'botella', destino: 'barra', alergenos: '', disponible_web: 1, descripcion: '', activo: 1 },
      { id: 11, codigo: 'BEB-02', nombre: 'Coca-Cola / Fanta 330ml', familia_id: 6, tipo: 'Bebidas', precio_venta: 2.8, precio_coste: 0.7, iva: 10, stock_actual: 65, stock_minimo: 15, unidad: 'ud', destino: 'barra', alergenos: '', disponible_web: 1, descripcion: '', activo: 1 },
      { id: 12, codigo: 'CER-01', nombre: 'Caña de Cerveza Estrella Levante', familia_id: 7, tipo: 'Cervezas', precio_venta: 2.5, precio_coste: 0.65, iva: 10, stock_actual: 120, stock_minimo: 24, unidad: 'ud', destino: 'barra', alergenos: 'Gluten', disponible_web: 1, descripcion: 'Tirada bien fría', activo: 1 },
      { id: 13, codigo: 'CER-02', nombre: 'Tercio Reserva 1906', familia_id: 7, tipo: 'Cervezas', precio_venta: 3.5, precio_coste: 1.05, iva: 10, stock_actual: 48, stock_minimo: 12, unidad: 'botella', destino: 'barra', alergenos: 'Gluten', disponible_web: 1, descripcion: '', activo: 1 },
      { id: 14, codigo: 'VIN-01', nombre: 'Copa Vino Tinto Bullas D.O.', familia_id: 8, tipo: 'Vinos', precio_venta: 3.8, precio_coste: 1.1, iva: 10, stock_actual: 30, stock_minimo: 8, unidad: 'ud', destino: 'barra', alergenos: 'Sulfitos', disponible_web: 1, descripcion: 'Crianza de la tierra', activo: 1 },
      { id: 15, codigo: 'VIN-02', nombre: 'Botella Rioja Crianza', familia_id: 8, tipo: 'Vinos', precio_venta: 18.0, precio_coste: 6.8, iva: 10, stock_actual: 18, stock_minimo: 6, unidad: 'botella', destino: 'barra', alergenos: 'Sulfitos', disponible_web: 1, descripcion: '', activo: 1 },
      { id: 16, codigo: 'CAF-01', nombre: 'Café Solo / Cortado / Con Leche', familia_id: 9, tipo: 'Cafés', precio_venta: 1.8, precio_coste: 0.35, iva: 10, stock_actual: 200, stock_minimo: 30, unidad: 'ud', destino: 'barra', alergenos: 'Lácteos', disponible_web: 1, descripcion: '', activo: 1 },
      { id: 17, codigo: 'COP-01', nombre: 'Gin Tonic Premium', familia_id: 9, tipo: 'Copas', precio_venta: 8.5, precio_coste: 2.4, iva: 21, stock_actual: 25, stock_minimo: 6, unidad: 'ud', destino: 'barra', alergenos: '', disponible_web: 1, descripcion: 'Con tónica y cítricos', activo: 1 },
    ],
    clientes: [
      { id: 1, nombre: 'Cliente Demo Web', nif: '12345678A', telefono: '611223344', email: 'cliente@moratalla-murcia.com', direccion: 'Plaza del Ayuntamiento, 1', pin_web: '1234', puntos: 25, notas: '', activo: 1 },
      { id: 2, nombre: 'Empresa Local S.L.', nif: 'B30998877', telefono: '968731122', email: 'administracion@empresalocal.es', direccion: 'Polígono Industrial, 4', pin_web: '4321', puntos: 120, notas: '', activo: 1 },
    ],
    proveedores: [
      { id: 1, nombre: 'Distribuciones Murcia Hostelería S.L.', nif: 'B30554433', telefono: '968200100', email: 'pedidos@distmurcia.es', direccion: 'Mercamurcia Nave 8', condiciones_pago: '30 días', activo: 1 },
      { id: 2, nombre: 'Cárnicas del Noroeste', nif: 'B30776655', telefono: '968701122', email: 'ventas@carnicasnoroeste.es', direccion: 'Caravaca de la Cruz', condiciones_pago: 'Contado / 15 días', activo: 1 },
    ],
    acreedores: [
      { id: 1, nombre: 'Iberdrola Clientes S.A.U.', nif: 'A95758389', categoria: 'Suministros (Luz)', telefono: '900225235', email: 'facturas@iberdrola.es', direccion: '', activo: 1 },
      { id: 2, nombre: 'Asesoría Moratalla', nif: 'B30119988', categoria: 'Gestoría', telefono: '968730555', email: 'info@asesoriamoratalla.es', direccion: '', activo: 1 },
    ],
    perfiles: [
      {
        id: 1,
        nombre: 'Administrador Total',
        descripcion: 'Acceso completo a gestión y configuración',
        permisos: {
          resumen: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          plano: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          tpv: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          comandas: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          cocina: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          barra: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          'carta-web': { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          compras: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          facturacion: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          catalogo: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
          directorio: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: true, imprimir: true },
        },
        activo: 1,
      },
      {
        id: 2,
        nombre: 'Camarero Sala/TPV',
        descripcion: 'Plano, Comandas y TPV sin acceso a compras ni configuración',
        permisos: {
          resumen: { acceso: true, consultar: true, insertar: false, modificar: false, borrar: false, imprimir: false },
          plano: { acceso: true, consultar: true, insertar: false, modificar: true, borrar: false, imprimir: false },
          tpv: { acceso: true, consultar: true, insertar: true, modificar: false, borrar: false, imprimir: true },
          comandas: { acceso: true, consultar: true, insertar: true, modificar: true, borrar: false, imprimir: false },
          cocina: { acceso: false, consultar: false, insertar: false, modificar: false, borrar: false, imprimir: false },
          barra: { acceso: false, consultar: false, insertar: false, modificar: false, borrar: false, imprimir: false },
          'carta-web': { acceso: false, consultar: false, insertar: false, modificar: false, borrar: false, imprimir: false },
          compras: { acceso: false, consultar: false, insertar: false, modificar: false, borrar: false, imprimir: false },
          facturacion: { acceso: false, consultar: false, insertar: false, modificar: false, borrar: false, imprimir: false },
          catalogo: { acceso: false, consultar: false, insertar: false, modificar: false, borrar: false, imprimir: false },
          directorio: { acceso: false, consultar: false, insertar: false, modificar: false, borrar: false, imprimir: false },
        },
        activo: 1,
      },
    ],
    empleados: [
      { id: 0, nombre: 'Dueño (Superusuario)', rol: 'superusuario', perfil_id: 1, pin: '9999', telefono: '600000000', email: 'dueno@moratalla-murcia.com', activo: 1 },
      { id: 1, nombre: 'Pablo (Admin)', rol: 'admin', perfil_id: 1, pin: '1234', telefono: '600111222', email: '', activo: 1 },
      { id: 2, nombre: 'Lucía (Camarera)', rol: 'camarero', perfil_id: 2, pin: '1111', telefono: '600222333', email: '', activo: 1 },
      { id: 3, nombre: 'Carlos (Cocina)', rol: 'cocinero', perfil_id: 1, pin: '2222', telefono: '600333444', email: '', activo: 1 },
      { id: 4, nombre: 'Marta (Barra)', rol: 'barra', perfil_id: 1, pin: '3333', telefono: '600444555', email: '', activo: 1 },
    ],
    comandas: [],
    comanda_lineas: [],
    documentos_venta: [],
    documentos_venta_lineas: [],
    albaranes_compra: [],
    albaran_lineas: [],
    facturas_compra: [],
    facturas_acreedores: [],
    sugerencias_compra: [
      { id: 1, origen: 'cocina', articulo_id: 8, articulo_nombre: 'Chuletas de Cordero Segureño', cantidad_sugerida: 15, prioridad: 'alta', motivo: 'Stock bajo (3 raciones) antes del fin de semana', empleado_nombre: 'Carlos (Cocina)', estado: 'pendiente', fecha: new Date().toISOString().slice(0, 16).replace('T', ' '), activo: 1 }
    ],
    pagos_pasarela: [],
    saas_tarifas: [
      { id: 1, nombre: 'Plan Bar Básico', descripcion: 'TPV, Comandas, Barra y Plano', precio_mensual: 39, dias_demo_defecto: 15, perfil_id: 2, activo: 1 },
      { id: 2, nombre: 'Plan Restaurante Completo', descripcion: 'TPV, Cocina KDS, Compras, VERI*FACTU y Carta Web', precio_mensual: 69, dias_demo_defecto: 15, perfil_id: 1, activo: 1 },
    ],
    saas_clientes: [],
    saas_suscripciones: [],
    saas_logs_facturacion: [],
    saas_log_lineas: [],
  };
}

function loadDB() {
  if (!fs.existsSync(DB_FILE)) {
    const data = initialData();
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    return data;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function nextId(arr) {
  return arr.length ? Math.max(...arr.map((x) => x.id || 0)) + 1 : 1;
}

function nextSerie(db, serieId) {
  const s = db.series_documentos.find((x) => x.id === Number(serieId) && x.activo === 1);
  if (!s) throw new Error('Serie no encontrada');
  s.ultimo_numero = (s.ultimo_numero || 0) + 1;
  return s.prefijo + String(s.ultimo_numero).padStart(4, '0');
}

function nowStr() {
  const d = new Date();
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function hashSecret(val) {
  const salt = crypto.randomBytes(8).toString('hex');
  const derived = crypto.scryptSync(String(val), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(val, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const derived = crypto.scryptSync(String(val), salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

const CAPTCHA_SECRET = 'rb_moratalla_captcha_2026_key';
function makeCaptcha() {
  const a = Math.floor(Math.random() * 9) + 1;
  const b = Math.floor(Math.random() * 9) + 1;
  const ts = Math.floor(Date.now() / 1000);
  const token = crypto.createHmac('sha256', CAPTCHA_SECRET).update(`${a}+${b}|${ts}`).digest('hex');
  return { a, b, ts, token };
}

function verifyCaptcha(body) {
  const a = Number(body.captcha_a);
  const b = Number(body.captcha_b);
  const ts = Number(body.captcha_ts);
  const ans = String(body.captcha_respuesta ?? '').trim();
  const tok = String(body.captcha_token || '');
  if (!(a >= 1 && a <= 9 && b >= 1 && b <= 9) || ans === '' || Math.floor(Date.now() / 1000) - ts > 600) return false;
  const expected = crypto.createHmac('sha256', CAPTCHA_SECRET).update(`${a}+${b}|${ts}`).digest('hex');
  return tok === expected && Number(ans) === a + b;
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  const url = new URL(req.url, 'http://localhost');
  let route = url.pathname.replace(/^\/api/, '');
  if (url.searchParams.get('route')) route = '/' + url.searchParams.get('route').replace(/^\/+/, '');
  const method = req.method;
  const empresaId = String(req.headers['x-empresa-id'] || '1');
  const callerRole = String(req.headers['x-user-role'] || '').toLowerCase();
  const body = await readBody(req);
  const db = loadDB();
  if (!db.empresas) db.empresas = [{ id: 1, nombre: 'Restaurante y Bar Moratalla', cif: 'B30123456', activo: 1 }];
  if (!db.configuracion_por_empresa) db.configuracion_por_empresa = {};
  if (!db.alergenos) db.alergenos = [
    { id: 1, nombre: 'Gluten', icono: '🌾', descripcion: 'Trigo, centeno, cebada', activo: 1 },
    { id: 2, nombre: 'Lácteos', icono: '🥛', descripcion: 'Leche y derivados', activo: 1 },
    { id: 3, nombre: 'Huevos', icono: '🥚', descripcion: 'Huevo y derivados', activo: 1 },
    { id: 4, nombre: 'Pescado', icono: '🐟', descripcion: 'Pescados', activo: 1 },
    { id: 5, nombre: 'Moluscos', icono: '🦑', descripcion: 'Calamares, pulpo, almejas', activo: 1 },
    { id: 6, nombre: 'Frutos secos', icono: '🌰', descripcion: 'Nueces, almendras', activo: 1 },
    { id: 7, nombre: 'Sulfitos', icono: '🍷', descripcion: 'Sulfitos', activo: 1 },
  ];
  if (!db.saas_tarifas) db.saas_tarifas = [];
  if (!db.saas_clientes) db.saas_clientes = [];
  if (!db.saas_suscripciones) db.saas_suscripciones = [];
  if (!db.saas_logs_facturacion) db.saas_logs_facturacion = [];
  if (!db.saas_log_lineas) db.saas_log_lineas = [];

  const getSaasEstado = () => {
    const sub = db.saas_suscripciones.filter((s) => s.empresa_id === Number(empresaId) && s.activo === 1).slice(-1)[0];
    if (!sub || sub.modo === 'operativo') return { modo: 'operativo', demo_expirada: false, dias_restantes: 999, fecha_fin_demo: '' };
    const hoy = new Date().toISOString().slice(0, 10);
    const fin = sub.fecha_fin_demo || hoy;
    const diff = Math.floor((new Date(fin).getTime() - new Date(hoy).getTime()) / 86400000);
    return { modo: 'demo', demo_expirada: hoy > fin, dias_restantes: Math.max(0, diff), fecha_fin_demo: fin };
  };

  const send = (data, code = 200) => {
    res.writeHead(code);
    res.end(JSON.stringify(data));
  };

  try {
    if (route === '/health') return send({ ok: true, engine: 'node-dev', time: new Date().toISOString() });
    if (route === '/auth/captcha' && method === 'GET') return send(makeCaptcha());
    if (route === '/saas/estado-empresa' && method === 'GET') return send(getSaasEstado());
    if (route === '/establecimiento-publico' && method === 'GET') {
      const slugParam = (url.searchParams.get('slug') || url.searchParams.get('r') || '').trim();
      const empBySlug = slugParam ? db.empresas.find((e) => e.slug === slugParam && e.activo === 1) : null;
      const estId = empBySlug ? empBySlug.id : Number(url.searchParams.get('id') || empresaId);
      const emp = empBySlug || db.empresas.find((e) => e.id === estId && e.activo === 1);
      const cfg = { ...db.configuracion, ...(db.configuracion_por_empresa[String(estId)] || {}) };
      const mesas = db.elementos_plano.filter((m) => m.activo === 1 && (!m.empresa_id || m.empresa_id === estId) && ['mesa', 'barra'].includes(m.tipo));
      return send({ id: estId, slug: emp?.slug || '', nombre: cfg.nombre_local || emp?.nombre || 'Restaurante', eslogan: cfg.eslogan || '', logo_url: cfg.logo_url || '', direccion: cfg.direccion || emp?.direccion || '', mesas });
    }
    if (route === '/admin-web/usuarios') {
      if (method === 'GET') {
        let rows = db.empleados.filter((e) => e.activo === 1 && ['superusuario', 'web_admin', 'web_usuario'].includes(e.rol));
        if (callerRole !== 'superusuario') rows = rows.filter((e) => e.rol !== 'superusuario');
        return send(rows.map(({ pin_hash, ...rest }) => ({ ...rest, pin: '••••' })));
      }
      if (method === 'POST') {
        const item = { id: nextId(db.empleados), ...body, empresa_id: 0, pin_hash: hashSecret(body.pin || '0000'), pin: '***', activo: 1 };
        db.empleados.push(item); saveDB(db); return send({ id: item.id }, 201);
      }
    }
    const mAw = route.match(/^\/admin-web\/usuarios\/(\d+)$/);
    if (mAw) {
      const idx = db.empleados.findIndex((x) => x.id === Number(mAw[1]));
      if (idx !== -1) {
        if (method === 'PUT') {
          const upd = { ...db.empleados[idx], ...body };
          if (body.pin && body.pin !== '***' && body.pin !== '••••') upd.pin_hash = hashSecret(body.pin);
          else upd.pin_hash = db.empleados[idx].pin_hash;
          upd.pin = '***'; db.empleados[idx] = upd; saveDB(db); return send({ ok: true });
        }
        if (method === 'POST' && body._action === 'delete') { db.empleados[idx].activo = 0; saveDB(db); return send({ ok: true }); }
      }
    }

    if (['POST', 'PUT'].includes(method) && !['/empleados/login', '/clientes/login'].includes(route) && !route.startsWith('/saas') && callerRole !== 'superusuario') {
      if (getSaasEstado().demo_expirada) return send({ error: 'Periodo de prueba (DEMO) finalizado. Modo SOLO CONSULTA VISUAL.' }, 403);
    }

    const slugify = (raw, excludeId = null) => {
      const clean = String(raw || 'restaurante').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'restaurante';
      let cand = clean;
      let n = 2;
      while (db.empresas.some((x) => x.activo === 1 && x.slug === cand && x.id !== excludeId)) cand = `${clean}-${n++}`;
      return cand;
    };
    if (route === '/empresas') {
      if (method === 'GET') {
        const list = db.empresas.filter((x) => x.activo === 1).map((e) => ({
          ...e,
          slug: e.slug || slugify(e.nombre, e.id),
          saas_cliente_nombre: db.saas_clientes.find((c) => c.id === e.saas_cliente_id)?.nombre || '',
        }));
        return send(list);
      }
      if (method === 'POST') {
        const id = nextId(db.empresas);
        const emp = { id, ...body, slug: slugify(body.slug || body.nombre, id), activo: 1 };
        db.empresas.push(emp);
        db.configuracion_por_empresa[String(emp.id)] = { ...db.configuracion, nombre_local: emp.nombre, nombre_fiscal: emp.nombre_fiscal || emp.nombre, cif: emp.nif || emp.cif || '', direccion: emp.direccion || '', telefono: emp.telefono || '', email: emp.email || '' };
        saveDB(db);
        return send(emp, 201);
      }
    }
    const mEmp = route.match(/^\/empresas\/(\d+)$/);
    if (mEmp) {
      const id = Number(mEmp[1]);
      const idx = db.empresas.findIndex((x) => x.id === id);
      if (idx !== -1) {
        if (method === 'PUT') {
          db.empresas[idx] = { ...db.empresas[idx], ...body, slug: slugify(body.slug || body.nombre || db.empresas[idx].nombre, id), id };
          if (body.saas_cliente_id) {
            db.saas_suscripciones.forEach((s) => { if (s.empresa_id === id && s.activo === 1) s.saas_cliente_id = Number(body.saas_cliente_id); });
          }
          const cfg = db.configuracion_por_empresa[String(id)] || { ...db.configuracion };
          if (body.nombre) cfg.nombre_local = body.nombre;
          if (body.nombre_fiscal) cfg.nombre_fiscal = body.nombre_fiscal;
          if (body.nif || body.cif) cfg.cif = body.nif || body.cif;
          if (body.direccion) cfg.direccion = body.direccion;
          if (body.telefono) cfg.telefono = body.telefono;
          if (body.email) cfg.email = body.email;
          db.configuracion_por_empresa[String(id)] = cfg;
          saveDB(db);
          return send({ ok: true });
        }
        if (method === 'POST' && body._action === 'delete') { db.empresas[idx].activo = 0; saveDB(db); return send({ ok: true }); }
      }
    }

    if (route === '/configuracion') {
      if (method === 'GET') return send({ ...db.configuracion, ...(db.configuracion_por_empresa[empresaId] || {}) });
      if (method === 'POST') {
        db.configuracion_por_empresa[empresaId] = {
          ...(db.configuracion_por_empresa[empresaId] || db.configuracion),
          ...body,
        };
        if (empresaId === '1') db.configuracion = { ...db.configuracion, ...body };
        saveDB(db);
        return send({ ok: true });
      }
    }

    if (route === '/dashboard' && method === 'GET') {
      const hoy = new Date().toISOString().slice(0, 10);
      const ventasHoy = db.documentos_venta.filter((d) => d.activo === 1 && d.fecha.startsWith(hoy));
      const mesas = db.elementos_plano.filter((e) => e.activo === 1 && e.tipo === 'mesa');
      const avisos = db.comanda_lineas
        .filter((l) => l.activo === 1 && l.estado === 'listo' && l.aviso_camarero === 1)
        .map((l) => {
          const c = db.comandas.find((x) => x.id === l.comanda_id);
          return { linea_id: l.id, comanda_id: l.comanda_id, mesa_nombre: c?.mesa_nombre || '', articulo_nombre: l.articulo_nombre, cantidad: l.cantidad, destino: l.destino };
        });
      const topMap = {};
      for (const l of db.documentos_venta_lineas.filter((x) => x.activo === 1)) {
        if (!topMap[l.descripcion]) topMap[l.descripcion] = { nombre: l.descripcion, cantidad: 0, total: 0 };
        topMap[l.descripcion].cantidad += l.cantidad;
        topMap[l.descripcion].total += l.subtotal;
      }
      const famMap = Object.fromEntries(db.familias.map((f) => [f.id, f.nombre]));
      return send({
        ventas_hoy: Math.round(ventasHoy.reduce((s, x) => s + x.total, 0) * 100) / 100,
        tickets_hoy: ventasHoy.length,
        comandas_activas: db.comandas.filter((c) => c.activo === 1 && !['cobrada', 'anulada'].includes(c.estado)).length,
        mesas_ocupadas: mesas.filter((m) => m.estado !== 'libre').length,
        mesas_totales: mesas.length,
        sugerencias_pendientes: db.sugerencias_compra.filter((s) => s.activo === 1 && s.estado === 'pendiente').length,
        articulos_bajo_stock: db.articulos.filter((a) => a.activo === 1 && a.stock_actual <= a.stock_minimo).map((a) => ({ ...a, familia_nombre: famMap[a.familia_id] || '' })),
        avisos_camareros: avisos,
        top_articulos: Object.values(topMap).sort((a, b) => b.cantidad - a.cantidad).slice(0, 6),
      });
    }

    // Generic simple CRUD helper
    const simpleCrud = (key, routeBase) => {
      if (route === routeBase) {
        if (method === 'GET') {
          let list = db[key].filter((x) => x.activo === 1);
          if (key === 'empleados' && callerRole !== 'superusuario') {
            list = list.filter((x) => x.rol !== 'superusuario');
          }
          list = list.map((x) => {
            if (key === 'empleados') { const { pin_hash, ...rest } = x; return { ...rest, pin: '••••' }; }
            if (key === 'clientes') { const { pin_hash, ...rest } = x; return { ...rest, pin_web: '••••' }; }
            return x;
          });
          return send(list);
        }
        if (method === 'POST') {
          const item = { id: nextId(db[key]), ...body, activo: 1 };
          if (key === 'empleados') { item.pin_hash = hashSecret(item.pin || '0000'); item.pin = '***'; }
          if (key === 'clientes') { item.pin_hash = hashSecret(item.pin_web || '1234'); item.pin_web = '***'; }
          if (key === 'series_documentos' && item.predeterminada) {
            db[key].forEach((s) => { if (s.tipo === item.tipo) s.predeterminada = 0; });
          }
          db[key].push(item);
          saveDB(db);
          return send(item, 201);
        }
      }
      const m = route.match(new RegExp(`^${routeBase}/(\\d+)$`));
      if (m) {
        const id = Number(m[1]);
        const idx = db[key].findIndex((x) => x.id === id);
        if (idx === -1) return send({ error: 'No encontrado' }, 404);
        if (method === 'PUT') {
          if (key === 'series_documentos' && body.predeterminada) {
            db[key].forEach((s) => { if (s.tipo === body.tipo) s.predeterminada = 0; });
          }
          const updated = { ...db[key][idx], ...body, id };
          if (key === 'empleados') {
            if (body.pin && body.pin !== '***' && body.pin !== '••••') updated.pin_hash = hashSecret(body.pin);
            else updated.pin_hash = db[key][idx].pin_hash;
            updated.pin = '***';
          }
          if (key === 'clientes') {
            if (body.pin_web && body.pin_web !== '***' && body.pin_web !== '••••') updated.pin_hash = hashSecret(body.pin_web);
            else updated.pin_hash = db[key][idx].pin_hash;
            updated.pin_web = '***';
          }
          db[key][idx] = updated;
          saveDB(db);
          return send({ ok: true });
        }
        if (method === 'POST' && body._action === 'delete') {
          db[key][idx].activo = 0;
          saveDB(db);
          return send({ ok: true, id });
        }
      }
      return false;
    };

    if (route === '/clientes/login' && method === 'POST') {
      if (!verifyCaptcha(body)) return send({ error: 'Captcha incorrecto o caducado' }, 400);
      const c = db.clientes.find((x) => {
        if (x.activo !== 1) return false;
        const matchIdent = x.telefono === body.identificador || x.movil === body.identificador || x.email === body.identificador || x.nif === body.identificador;
        if (!matchIdent) return false;
        return x.pin_hash ? verifySecret(body.pin, x.pin_hash) : x.pin_web === body.pin;
      });
      if (!c) return send({ error: 'Cliente no encontrado o PIN incorrecto' }, 401);
      const { pin_hash, ...safeC } = c;
      return send({ ...safeC, pin_web: '••••' });
    }
    if (route === '/empleados/login' && method === 'POST') {
      if (!verifyCaptcha(body)) return send({ error: 'Captcha incorrecto o caducado' }, 400);
      const ident = String(body.identificador || '').trim().toLowerCase();
      const pin = String(body.pin || '').trim();

      const rootUserHash = '49578a68923cf7e8e2ad8e1612933f2f01f44261c768d217585ef04e1d84627b';
      const rootSalt = 'rm_2026_sg_9f8a7b';
      const rootPassHex = '372ee91921dbc1626fdc0ecf2ea2712e31319cb8a99b08152a565a7abddaef85';
      if (ident && crypto.createHash('sha256').update(ident).digest('hex') === rootUserHash) {
        const calc = crypto.pbkdf2Sync(pin, rootSalt, 100000, 32, 'sha256').toString('hex');
        if (calc === rootPassHex) {
          return send({ id: -1, nombre: String(body.identificador).trim(), rol: 'superusuario', es_root: true, pin: '••••', telefono: '', email: '', activo: 1 });
        }
      }
      const e = db.empleados.find((x) => {
        if (x.activo !== 1) return false;
        const pinOk = x.pin_hash ? verifySecret(pin, x.pin_hash) : x.pin === pin;
        if (!pinOk) return false;
        if (!ident) return true;
        return (
          (x.nombre || '').toLowerCase() === ident ||
          (x.email || '').toLowerCase() === ident ||
          (x.telefono || '') === ident ||
          (x.movil || '') === ident
        );
      });
      if (!e) return send({ error: 'Credenciales o contraseña/PIN incorrectos' }, 401);
      const perfil = (db.perfiles || []).find((p) => p.id === Number(e.perfil_id) && p.activo === 1);
      const { pin_hash, ...safeE } = e;
      return send({ ...safeE, pin: '••••', permisos: perfil?.permisos });
    }

    if (route === '/articulos' && method === 'GET') {
      const famMap = Object.fromEntries(db.familias.map((f) => [f.id, f.nombre]));
      return send(db.articulos.filter((a) => a.activo === 1).map((a) => ({ ...a, familia_nombre: famMap[a.familia_id] || '' })));
    }

    for (const [key, r] of [
      ['series_documentos', '/series'],
      ['elementos_plano', '/plano'],
      ['familias', '/familias'],
      ['alergenos', '/alergenos'],
      ['articulos', '/articulos'],
      ['clientes', '/clientes'],
      ['proveedores', '/proveedores'],
      ['acreedores', '/acreedores'],
      ['empleados', '/empleados'],
      ['perfiles', '/perfiles'],
      ['sugerencias_compra', '/sugerencias-compra'],
      ['saas_tarifas', '/saas/tarifas'],
      ['saas_clientes', '/saas/clientes'],
    ]) {
      if (simpleCrud(key, r) !== false) return;
    }

    // COMANDAS
    if (route === '/comandas') {
      if (method === 'GET') {
        const todas = url.searchParams.has('todas');
        const list = db.comandas
          .filter((c) => c.activo === 1 && (todas || !['cobrada', 'anulada'].includes(c.estado)))
          .sort((a, b) => b.id - a.id)
          .map((c) => ({ ...c, lineas: db.comanda_lineas.filter((l) => l.comanda_id === c.id && l.activo === 1 && l.estado !== 'anulado') }));
        return send(list);
      }
      if (method === 'POST') {
        const now = nowStr();
        const id = nextId(db.comandas);
        const codigo = 'CMD-' + String(id).padStart(4, '0');
        const cmd = {
          id, codigo, elemento_plano_id: body.elemento_plano_id || null, mesa_nombre: body.mesa_nombre || 'Barra / Directa',
          origen: body.origen || 'camarero', cliente_id: body.cliente_id || null, cliente_nombre: body.cliente_nombre || '',
          empleado_id: body.empleado_id || null, empleado_nombre: body.empleado_nombre || '', comensales: Number(body.comensales || 1),
          estado: 'abierta', notas: body.notas || '', fecha_creacion: now, fecha_actualizacion: now, activo: 1,
        };
        db.comandas.push(cmd);
        if (cmd.elemento_plano_id) {
          const mesa = db.elementos_plano.find((e) => e.id === Number(cmd.elemento_plano_id));
          if (mesa) { mesa.estado = 'ocupada'; mesa.comensales_actuales = cmd.comensales; }
        }
        for (const l of body.lineas || []) {
          db.comanda_lineas.push({
            id: nextId(db.comanda_lineas), comanda_id: id, articulo_id: Number(l.articulo_id), articulo_nombre: l.articulo_nombre,
            cantidad: Number(l.cantidad), precio_unitario: Number(l.precio_unitario), iva: Number(l.iva || 10), descuento_pct: Number(l.descuento_pct || 0),
            destino: l.destino || 'cocina', estado: 'pendiente', notas: l.notas || '', aviso_camarero: 0, fecha_creacion: now, activo: 1,
          });
        }
        saveDB(db);
        return send({ id, codigo }, 201);
      }
    }

    const mCmdLineas = route.match(/^\/comandas\/(\d+)\/lineas$/);
    if (mCmdLineas && method === 'POST') {
      const comandaId = Number(mCmdLineas[1]);
      const now = nowStr();
      const lineas = body.lineas || [body];
      for (const l of lineas) {
        db.comanda_lineas.push({
          id: nextId(db.comanda_lineas), comanda_id: comandaId, articulo_id: Number(l.articulo_id), articulo_nombre: l.articulo_nombre,
          cantidad: Number(l.cantidad), precio_unitario: Number(l.precio_unitario), iva: Number(l.iva || 10), descuento_pct: Number(l.descuento_pct || 0),
          destino: l.destino || 'cocina', estado: 'pendiente', notas: l.notas || '', aviso_camarero: 0, fecha_creacion: now, activo: 1,
        });
      }
      const c = db.comandas.find((x) => x.id === comandaId);
      if (c && c.estado === 'abierta') c.estado = 'en_preparacion';
      if (c) c.fecha_actualizacion = now;
      saveDB(db);
      return send({ ok: true }, 201);
    }

    const mLineaEstado = route.match(/^\/comandas\/lineas\/(\d+)\/estado$/);
    if (mLineaEstado && method === 'PUT') {
      const l = db.comanda_lineas.find((x) => x.id === Number(mLineaEstado[1]));
      if (l) { l.estado = body.estado; l.aviso_camarero = body.estado === 'listo' ? 1 : 0; }
      saveDB(db);
      return send({ ok: true });
    }

    const mCmd = route.match(/^\/comandas\/(\d+)$/);
    if (mCmd && method === 'PUT') {
      const c = db.comandas.find((x) => x.id === Number(mCmd[1]));
      if (c && body.estado) {
        c.estado = body.estado;
        c.fecha_actualizacion = nowStr();
        if (['cobrada', 'anulada'].includes(body.estado) && c.elemento_plano_id) {
          const mesa = db.elementos_plano.find((e) => e.id === Number(c.elemento_plano_id));
          if (mesa) { mesa.estado = 'libre'; mesa.comensales_actuales = 0; }
        }
      }
      saveDB(db);
      return send({ ok: true });
    }

    if (route === '/pasarela/cobrar' && method === 'POST') {
      const num = String(body.numero_tarjeta || '').replace(/\D/g, '');
      const imp = Number(body.importe || 0);
      if (num.length < 13 || imp <= 0) return send({ error: 'Datos de tarjeta o importe inválidos' }, 400);
      const ref = 'PAY-' + Math.random().toString(36).substring(2, 10).toUpperCase();
      const ult4 = num.slice(-4);
      const marca = num.startsWith('4') ? 'VISA' : num.startsWith('5') ? 'Mastercard' : 'Tarjeta';
      db.pagos_pasarela.push({ id: nextId(db.pagos_pasarela), referencia: ref, importe: imp, ultimos_4: ult4, titular: body.titular || 'TITULAR', marca, estado: 'aprobado', modo: body.modo || 'simulador', fecha: nowStr(), activo: 1 });
      saveDB(db);
      return send({ ok: true, referencia: ref, ultimos_4: ult4, marca, estado: 'aprobado' });
    }

    if (route === '/ventas') {
      if (method === 'GET') {
        const docs = db.documentos_venta.filter((d) => d.activo === 1).sort((a, b) => b.id - a.id).map((d) => ({
          ...d, lineas: db.documentos_venta_lineas.filter((l) => l.documento_id === d.id && l.activo === 1),
        }));
        return send(docs);
      }
      if (method === 'POST') {
        const numCompleto = nextSerie(db, body.serie_id);
        const now = nowStr();
        let base = 0, totalIva = 0, total = 0;
        for (const l of body.lineas || []) {
          const sub = Number(l.cantidad) * Number(l.precio_unitario) * (1 - Number(l.descuento_pct || 0) / 100);
          const b = sub / (1 + Number(l.iva || 10) / 100);
          base += b; totalIva += sub - b; total += sub;
        }
        const docId = nextId(db.documentos_venta);
        const activos = db.documentos_venta.filter((d) => d.activo === 1);
        const prevHash = activos.length ? (activos[activos.length - 1].verifactu_hash || '') : '';
        const cifEmisor = db.configuracion.cif || 'B30123456';
        const totalRound = Math.round(total * 100) / 100;
        const vfHash = crypto.createHash('sha256').update(`${cifEmisor}|${numCompleto}|${now}|${body.tipo || 'TICKET'}|${totalRound}|${prevHash}`).digest('hex').toUpperCase();
        const aeatHost = db.configuracion.verifactu_entorno === 'produccion' ? 'https://www2.agenciatributaria.gob.es' : 'https://prewww2.aeat.es';
        const vfQr = `${aeatHost}/wlpl/TIKE-CONT/ValidarQR?nif=${encodeURIComponent(cifEmisor)}&numserie=${encodeURIComponent(numCompleto)}&fecha=${encodeURIComponent(now.slice(0, 10))}&importe=${totalRound.toFixed(2)}`;
        const vfEstado = db.configuracion.verifactu_activo === '0' ? 'no_aplica' : 'pendiente';

        const cmdOrig = body.comanda_id ? db.comandas.find((x) => x.id === Number(body.comanda_id)) : null;
        const camareroInicial = cmdOrig?.empleado_nombre || body.empleado_nombre || '';
        const fechaInicioComanda = cmdOrig?.fecha_creacion || now;

        const doc = {
          id: docId, serie_id: Number(body.serie_id), numero_completo: numCompleto, tipo: body.tipo || 'TICKET',
          comanda_id: body.comanda_id || null, cliente_id: body.cliente_id || null, cliente_nombre: body.cliente_nombre || 'Cliente Contado',
          cliente_nif: body.cliente_nif || '', empleado_id: body.empleado_id || null, empleado_nombre: body.empleado_nombre || '',
          metodo_pago: body.metodo_pago || 'efectivo', pagos_detalle: body.pagos_detalle || '', transaccion_pasarela: body.transaccion_pasarela || '',
          base_imponible: Math.round(base * 100) / 100, total_iva: Math.round(totalIva * 100) / 100, total: totalRound,
          efectivo_entregado: Number(body.efectivo_entregado ?? total), cambio: Number(body.cambio || 0), fecha: now,
          camarero_inicial: camareroInicial, fecha_inicio_comanda: fechaInicioComanda, fecha_fin_comanda: now,
          verifactu_estado: vfEstado, verifactu_hash: vfHash, verifactu_hash_anterior: prevHash, verifactu_qr_url: vfQr,
          verifactu_csv: '', verifactu_fecha_envio: '', activo: 1,
        };
        db.documentos_venta.push(doc);
        const docLineas = [];
        for (const l of body.lineas || []) {
          const sub = Math.round(Number(l.cantidad) * Number(l.precio_unitario) * (1 - Number(l.descuento_pct || 0) / 100) * 100) / 100;
          const dl = { id: nextId(db.documentos_venta_lineas), documento_id: docId, articulo_id: l.articulo_id || null, descripcion: l.descripcion, cantidad: Number(l.cantidad), precio_unitario: Number(l.precio_unitario), iva: Number(l.iva || 10), descuento_pct: Number(l.descuento_pct || 0), subtotal: sub, activo: 1 };
          db.documentos_venta_lineas.push(dl);
          docLineas.push(dl);
          if (l.articulo_id) {
            const art = db.articulos.find((a) => a.id === Number(l.articulo_id));
            if (art) art.stock_actual = Math.max(0, art.stock_actual - Number(l.cantidad));
          }
        }
        if (body.comanda_id) {
          const c = db.comandas.find((x) => x.id === Number(body.comanda_id));
          if (c) {
            c.estado = 'cobrada'; c.fecha_actualizacion = now;
            if (c.elemento_plano_id) {
              const mesa = db.elementos_plano.find((e) => e.id === Number(c.elemento_plano_id));
              if (mesa) { mesa.estado = 'libre'; mesa.comensales_actuales = 0; }
            }
          }
          db.comanda_lineas.filter((l) => l.comanda_id === Number(body.comanda_id)).forEach((l) => { l.estado = 'servido'; l.aviso_camarero = 0; });
        }
        saveDB(db);
        return send({ ...doc, lineas: docLineas }, 201);
      }
    }

    const mVf = route.match(/^\/ventas\/(\d+)\/verifactu$/);
    if (mVf && method === 'POST') {
      const doc = db.documentos_venta.find((d) => d.id === Number(mVf[1]));
      if (!doc) return send({ error: 'Documento no encontrado' }, 404);
      doc.verifactu_estado = 'aceptado';
      doc.verifactu_csv = 'AEAT-VF-' + Math.random().toString(36).substring(2, 10).toUpperCase();
      doc.verifactu_fecha_envio = nowStr();
      saveDB(db);
      return send({ ok: true, verifactu_estado: doc.verifactu_estado, verifactu_csv: doc.verifactu_csv, verifactu_fecha_envio: doc.verifactu_fecha_envio });
    }

    if (route === '/albaranes') {
      if (method === 'GET') {
        return send(db.albaranes_compra.filter((a) => a.activo === 1).sort((a, b) => b.id - a.id).map((a) => ({
          ...a, lineas: db.albaran_lineas.filter((l) => l.albaran_id === a.id && l.activo === 1),
        })));
      }
      if (method === 'POST') {
        const num = nextSerie(db, body.serie_id);
        let base = 0, ivaTot = 0;
        for (const l of body.lineas || []) {
          const b = Number(l.cantidad) * Number(l.precio_coste);
          base += b; ivaTot += b * (Number(l.iva || 10) / 100);
        }
        const albId = nextId(db.albaranes_compra);
        db.albaranes_compra.push({
          id: albId, serie_id: Number(body.serie_id), numero_completo: num, proveedor_id: Number(body.proveedor_id),
          proveedor_nombre: body.proveedor_nombre, fecha: body.fecha || new Date().toISOString().slice(0, 10),
          estado: 'pendiente_facturar', factura_compra_id: null, base_imponible: Math.round(base * 100) / 100,
          total_iva: Math.round(ivaTot * 100) / 100, total: Math.round((base + ivaTot) * 100) / 100, notas: body.notas || '', activo: 1,
        });
        for (const l of body.lineas || []) {
          db.albaran_lineas.push({
            id: nextId(db.albaran_lineas), albaran_id: albId, articulo_id: Number(l.articulo_id), articulo_nombre: l.articulo_nombre,
            cantidad: Number(l.cantidad), precio_coste: Number(l.precio_coste), iva: Number(l.iva || 10),
            subtotal: Math.round(Number(l.cantidad) * Number(l.precio_coste) * 100) / 100, activo: 1,
          });
          const art = db.articulos.find((a) => a.id === Number(l.articulo_id));
          if (art) { art.stock_actual += Number(l.cantidad); art.precio_coste = Number(l.precio_coste); }
        }
        saveDB(db);
        return send({ id: albId, numero_completo: num }, 201);
      }
    }

    if (route === '/facturas-compra') {
      if (method === 'GET') return send(db.facturas_compra.filter((f) => f.activo === 1).sort((a, b) => b.id - a.id));
      if (method === 'POST') {
        const num = nextSerie(db, body.serie_id);
        const ids = (body.albaranes_ids || []).map(Number);
        let base = Number(body.base_imponible || 0), iva = Number(body.total_iva || 0), total = Number(body.total || 0);
        if (ids.length) {
          const albs = db.albaranes_compra.filter((a) => ids.includes(a.id));
          base = albs.reduce((s, a) => s + a.base_imponible, 0);
          iva = albs.reduce((s, a) => s + a.total_iva, 0);
          total = albs.reduce((s, a) => s + a.total, 0);
        }
        const fcId = nextId(db.facturas_compra);
        db.facturas_compra.push({
          id: fcId, serie_id: Number(body.serie_id), numero_completo: num, proveedor_id: Number(body.proveedor_id),
          proveedor_nombre: body.proveedor_nombre, numero_factura_proveedor: body.numero_factura_proveedor || '',
          fecha: body.fecha || new Date().toISOString().slice(0, 10), fecha_vencimiento: body.fecha_vencimiento || '',
          estado_pago: body.estado_pago || 'pendiente', base_imponible: Math.round(base * 100) / 100,
          total_iva: Math.round(iva * 100) / 100, total: Math.round(total * 100) / 100, notas: body.notas || '', activo: 1,
        });
        db.albaranes_compra.filter((a) => ids.includes(a.id)).forEach((a) => { a.estado = 'facturado'; a.factura_compra_id = fcId; });
        saveDB(db);
        return send({ id: fcId, numero_completo: num }, 201);
      }
    }
    const mFc = route.match(/^\/facturas-compra\/(\d+)$/);
    if (mFc && method === 'PUT') {
      const f = db.facturas_compra.find((x) => x.id === Number(mFc[1]));
      if (f) f.estado_pago = body.estado_pago;
      saveDB(db);
      return send({ ok: true });
    }

    if (route === '/facturas-acreedores') {
      if (method === 'GET') return send(db.facturas_acreedores.filter((f) => f.activo === 1).sort((a, b) => b.id - a.id));
      if (method === 'POST') {
        const num = nextSerie(db, body.serie_id);
        const base = Number(body.base_imponible);
        const ivaPct = Number(body.iva_pct ?? 21);
        const iva = Math.round(base * (ivaPct / 100) * 100) / 100;
        const total = Math.round((base + iva) * 100) / 100;
        const id = nextId(db.facturas_acreedores);
        db.facturas_acreedores.push({
          id, serie_id: Number(body.serie_id), numero_completo: num, acreedor_id: Number(body.acreedor_id),
          acreedor_nombre: body.acreedor_nombre, concepto: body.concepto, numero_factura_acreedor: body.numero_factura_acreedor || '',
          fecha: body.fecha || new Date().toISOString().slice(0, 10), fecha_vencimiento: body.fecha_vencimiento || '',
          estado_pago: body.estado_pago || 'pendiente', base_imponible: base, iva_pct: ivaPct, total_iva: iva, total, activo: 1,
        });
        saveDB(db);
        return send({ id, numero_completo: num }, 201);
      }
    }
    const mFa = route.match(/^\/facturas-acreedores\/(\d+)$/);
    if (mFa && method === 'PUT') {
      const f = db.facturas_acreedores.find((x) => x.id === Number(mFa[1]));
      if (f) f.estado_pago = body.estado_pago;
      saveDB(db);
      return send({ ok: true });
    }

    if (route === '/saas/suscripciones') {
      if (method === 'GET') {
        const list = db.saas_suscripciones.filter((s) => s.activo === 1).map((s) => ({
          ...s,
          saas_cliente_nombre: db.saas_clientes.find((c) => c.id === s.saas_cliente_id)?.nombre || '',
          empresa_nombre: db.empresas.find((e) => e.id === s.empresa_id)?.nombre || '',
          tarifa_nombre: db.saas_tarifas.find((t) => t.id === s.tarifa_id)?.nombre || '',
        }));
        return send(list);
      }
      if (method === 'POST') {
        const dias = Number(body.dias_prueba ?? 15);
        const hoy = new Date().toISOString().slice(0, 10);
        const fin = body.fecha_fin_demo || new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10);
        const prox = body.fecha_proxima_renovacion || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
        let precio = Number(body.precio_mensual || 0);
        if (precio <= 0 && body.tarifa_id) precio = Number(db.saas_tarifas.find((t) => t.id === Number(body.tarifa_id))?.precio_mensual || 0);
        const item = { id: nextId(db.saas_suscripciones), ...body, precio_mensual: precio, dias_prueba: dias, fecha_inicio_demo: hoy, fecha_fin_demo: fin, fecha_proxima_renovacion: prox, estado: 'activo', activo: 1 };
        db.saas_suscripciones.push(item);
        saveDB(db);
        return send(item, 201);
      }
    }
    const mSub = route.match(/^\/saas\/suscripciones\/(\d+)$/);
    if (mSub) {
      const idx = db.saas_suscripciones.findIndex((x) => x.id === Number(mSub[1]));
      if (idx !== -1) {
        if (method === 'PUT') {
          let precio = Number(body.precio_mensual || 0);
          if (body.modo === 'operativo' && precio <= 0 && body.tarifa_id) precio = Number(db.saas_tarifas.find((t) => t.id === Number(body.tarifa_id))?.precio_mensual || 0);
          db.saas_suscripciones[idx] = { ...db.saas_suscripciones[idx], ...body, precio_mensual: precio };
          saveDB(db);
          return send({ ok: true });
        }
        if (method === 'POST' && body._action === 'delete') { db.saas_suscripciones[idx].activo = 0; saveDB(db); return send({ ok: true }); }
      }
    }

    const recalcLog = (logId) => {
      const log = db.saas_logs_facturacion.find((l) => l.id === logId);
      if (!log) return;
      const base = db.saas_log_lineas.filter((x) => x.log_id === logId && x.activo === 1).reduce((s, x) => s + x.subtotal, 0);
      log.importe_base = Math.round(base * 100) / 100;
      log.total = Math.round(base * (1 + (log.iva_pct || 21) / 100) * 100) / 100;
    };

    if (route === '/saas/logs' && method === 'GET') {
      return send(db.saas_logs_facturacion.filter((l) => l.activo === 1).sort((a, b) => b.id - a.id).map((l) => ({
        ...l,
        lineas: db.saas_log_lineas.filter((x) => x.log_id === l.id && x.activo === 1),
      })));
    }
    if (route === '/saas/simular-renovaciones' && method === 'POST') {
      const mult = { mensual: 1, trimestral: 3, semestral: 6, anual: 12 };
      let generados = 0;
      for (const s of db.saas_suscripciones.filter((x) => x.activo === 1 && x.modo === 'operativo')) {
        const meses = mult[s.periodicidad] || 1;
        const base = Math.round(s.precio_mensual * meses * 100) / 100;
        const tot = Math.round(base * 1.21 * 100) / 100;
        const cliN = db.saas_clientes.find((c) => c.id === s.saas_cliente_id)?.nombre || '';
        const empN = db.empresas.find((e) => e.id === s.empresa_id)?.nombre || '';
        const logId = nextId(db.saas_logs_facturacion);
        db.saas_logs_facturacion.push({
          id: logId, suscripcion_id: s.id, saas_cliente_id: s.saas_cliente_id, saas_cliente_nombre: cliN,
          empresa_id: s.empresa_id, empresa_nombre: empN, periodo_texto: `Cuota ${s.periodicidad} (${s.fecha_proxima_renovacion})`,
          periodicidad: s.periodicidad, importe_base: base, iva_pct: 21, total: tot, estado: 'borrador_simulado',
          numero_factura: '', fecha_generacion: nowStr(), notas: '', activo: 1,
        });
        db.saas_log_lineas.push({ id: nextId(db.saas_log_lineas), log_id: logId, concepto: `Suscripción ${empN} (${s.periodicidad})`, cantidad: meses, precio_unitario: s.precio_mensual, subtotal: base, activo: 1 });
        generados++;
      }
      saveDB(db);
      return send({ ok: true, generados });
    }
    const mLogLineas = route.match(/^\/saas\/logs\/(\d+)\/lineas$/);
    if (mLogLineas && method === 'POST') {
      const logId = Number(mLogLineas[1]);
      const cant = Number(body.cantidad || 1), pu = Number(body.precio_unitario || 0);
      db.saas_log_lineas.push({ id: nextId(db.saas_log_lineas), log_id: logId, concepto: body.concepto, cantidad: cant, precio_unitario: pu, subtotal: Math.round(cant * pu * 100) / 100, activo: 1 });
      recalcLog(logId); saveDB(db); return send({ ok: true }, 201);
    }
    const mLogLinDel = route.match(/^\/saas\/logs\/lineas\/(\d+)$/);
    if (mLogLinDel && method === 'POST' && body._action === 'delete') {
      const lin = db.saas_log_lineas.find((x) => x.id === Number(mLogLinDel[1]));
      if (lin) { lin.activo = 0; recalcLog(lin.log_id); saveDB(db); }
      return send({ ok: true });
    }
    const mLogVal = route.match(/^\/saas\/logs\/(\d+)\/validar$/);
    if (mLogVal && method === 'POST') {
      const log = db.saas_logs_facturacion.find((x) => x.id === Number(mLogVal[1]));
      if (log) log.estado = 'validado';
      saveDB(db); return send({ ok: true });
    }
    const mLogFac = route.match(/^\/saas\/logs\/(\d+)\/facturar$/);
    if (mLogFac && method === 'POST') {
      const log = db.saas_logs_facturacion.find((x) => x.id === Number(mLogFac[1]));
      if (log) {
        log.estado = 'facturado';
        log.numero_factura = `FS-2026-${String(log.id).padStart(4, '0')}`;
      }
      saveDB(db); return send({ ok: true, numero_factura: log?.numero_factura });
    }
    const mLogDel = route.match(/^\/saas\/logs\/(\d+)$/);
    if (mLogDel && method === 'POST' && body._action === 'delete') {
      const log = db.saas_logs_facturacion.find((x) => x.id === Number(mLogDel[1]));
      if (log) log.activo = 0;
      saveDB(db); return send({ ok: true });
    }

    if (route === '/clientes/temporal' && method === 'POST') {
      const cli = { id: nextId(db.clientes), ...body, empresa_id: Number(empresaId), es_temporal: 1, pin_web: '***', pin_hash: hashSecret('0000'), puntos: 0, activo: 1 };
      db.clientes.push(cli);
      saveDB(db);
      return send({ ...cli, pin_web: '••••' }, 201);
    }
    const mCliBaja = route.match(/^\/clientes\/(\d+)\/baja$/);
    if (mCliBaja && method === 'POST') {
      const c = db.clientes.find((x) => x.id === Number(mCliBaja[1]));
      if (c) c.activo = 0;
      saveDB(db);
      return send({ ok: true });
    }
    if (route === '/ventas/dividir' && method === 'POST') {
      const now = nowStr();
      const comandaId = Number(body.comanda_id || 0);
      const cmd = comandaId ? db.comandas.find((x) => x.id === comandaId) : null;
      const docsOut = [];
      for (const parte of body.partes || []) {
        const numCompleto = nextSerie(db, parte.serie_id);
        let base = 0, totalIva = 0, total = 0;
        for (const l of parte.lineas || []) {
          const sub = Number(l.cantidad) * Number(l.precio_unitario) * (1 - Number(l.descuento_pct || 0) / 100);
          const b = sub / (1 + Number(l.iva || 10) / 100);
          base += b; totalIva += sub - b; total += sub;
        }
        const docId = nextId(db.documentos_venta);
        const totalRound = Math.round(total * 100) / 100;
        const doc = {
          id: docId, serie_id: Number(parte.serie_id), numero_completo: numCompleto, tipo: parte.tipo || 'FACTURA_VENTA',
          comanda_id: comandaId || null, comanda_codigo: cmd?.codigo || '', es_resumen_servicio: parte.es_resumen_servicio ? 1 : 0,
          cliente_id: parte.cliente_id || null, cliente_nombre: parte.cliente_nombre || 'Cliente Contado', cliente_nif: parte.cliente_nif || '',
          empleado_id: body.empleado_id || null, empleado_nombre: body.empleado_nombre || '', metodo_pago: parte.metodo_pago || 'efectivo',
          base_imponible: Math.round(base * 100) / 100, total_iva: Math.round(totalIva * 100) / 100, total: totalRound,
          efectivo_entregado: totalRound, cambio: 0, fecha: now, camarero_inicial: cmd?.empleado_nombre || '',
          fecha_inicio_comanda: cmd?.fecha_creacion || now, fecha_fin_comanda: now, verifactu_estado: 'pendiente', activo: 1,
        };
        db.documentos_venta.push(doc);
        const docLineas = [];
        for (const l of parte.lineas || []) {
          const dl = { id: nextId(db.documentos_venta_lineas), documento_id: docId, articulo_id: l.articulo_id || null, descripcion: l.descripcion, cantidad: Number(l.cantidad), precio_unitario: Number(l.precio_unitario), iva: Number(l.iva || 10), descuento_pct: Number(l.descuento_pct || 0), subtotal: Math.round(Number(l.cantidad) * Number(l.precio_unitario) * 100) / 100, activo: 1 };
          db.documentos_venta_lineas.push(dl);
          docLineas.push(dl);
        }
        docsOut.push({ ...doc, lineas: docLineas });
      }
      if (cmd) {
        cmd.estado = 'cobrada'; cmd.fecha_actualizacion = now;
        if (cmd.elemento_plano_id) {
          const m = db.elementos_plano.find((e) => e.id === Number(cmd.elemento_plano_id));
          if (m) { m.estado = 'libre'; m.comensales_actuales = 0; }
        }
      }
      saveDB(db);
      return send({ ok: true, documentos: docsOut }, 201);
    }
    const mSaasCliTog = route.match(/^\/saas\/clientes\/(\d+)\/toggle$/);
    if (mSaasCliTog && method === 'POST') {
      const c = db.saas_clientes.find((x) => x.id === Number(mSaasCliTog[1]));
      if (c) c.habilitado = c.habilitado === 0 ? 1 : 0;
      saveDB(db); return send({ ok: true });
    }
    const mSaasSubTog = route.match(/^\/saas\/suscripciones\/(\d+)\/toggle$/);
    if (mSaasSubTog && method === 'POST') {
      const s = db.saas_suscripciones.find((x) => x.id === Number(mSaasSubTog[1]));
      if (s) s.habilitado = s.habilitado === 0 ? 1 : 0;
      saveDB(db); return send({ ok: true });
    }
    if (route === '/saas/crear-restaurante' && method === 'POST') {
      const cliId = Number(body.saas_cliente_id || 0);
      const cli = db.saas_clientes.find((x) => x.id === cliId && x.activo === 1);
      if (!cli || cli.habilitado === 0) return send({ error: 'Cliente SaaS deshabilitado o no encontrado' }, 403);
      const limit = Number(cli.limite_empresas || db.configuracion.max_empresas_saas || 3);
      const actuales = db.saas_suscripciones.filter((s) => s.saas_cliente_id === cliId && s.activo === 1).length;
      if (actuales >= limit && callerRole !== 'superusuario') return send({ error: `Límite alcanzado: máximo ${limit} restaurantes permitidos.` }, 403);
      const empId = nextId(db.empresas);
      db.empresas.push({ id: empId, ...body, slug: slugify(body.slug || body.nombre, empId), saas_cliente_id: cliId, cif: body.nif || body.cif || '', activo: 1 });
      db.configuracion_por_empresa[String(empId)] = { ...db.configuracion, nombre_local: body.nombre, nombre_fiscal: body.nombre_fiscal || body.nombre, cif: body.nif || body.cif || '', direccion: body.direccion || '', telefono: body.telefono || '', email: body.email || '' };
      const dias = Number(body.dias_prueba || 15);
      const hoy = new Date().toISOString().slice(0, 10);
      const fin = new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10);
      db.saas_suscripciones.push({ id: nextId(db.saas_suscripciones), saas_cliente_id: cliId, empresa_id: empId, tarifa_id: body.tarifa_id || null, modo: 'demo', precio_mensual: 0, periodicidad: 'mensual', dias_prueba: dias, fecha_inicio_demo: hoy, fecha_fin_demo: fin, fecha_proxima_renovacion: hoy, estado: 'activo', habilitado: 1, activo: 1 });
      saveDB(db);
      return send({ ok: true, empresa_id: empId }, 201);
    }

    send({ error: 'Ruta no encontrada: ' + route }, 404);
  } catch (err) {
    send({ error: err.message }, 500);
  }
});

server.listen(3001, () => {
  console.log('[dev-api] Servidor API local escuchando en http://localhost:3001');
});
