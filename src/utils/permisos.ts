import { AccionPermiso, Empleado, PermisoNodo } from '../types';

export interface MenuDef {
  key: string;
  label: string;
  route: string;
  children?: Array<{ key: string; label: string }>;
}

export const MENU_TREE: MenuDef[] = [
  { key: 'resumen', label: 'Resumen', route: '/' },
  { key: 'plano', label: 'Plano y Mesas', route: '/plano' },
  { key: 'tpv', label: 'TPV Venta', route: '/tpv' },
  { key: 'comandas', label: 'App Comandas', route: '/comandas' },
  { key: 'cocina', label: 'Cocina (KDS)', route: '/cocina' },
  { key: 'barra', label: 'Barra', route: '/barra' },
  { key: 'carta-web', label: 'Web Clientes', route: '/carta-web' },
  {
    key: 'compras',
    label: 'Compras y Albaranes',
    route: '/compras',
    children: [
      { key: 'compras.albaranes', label: 'Albaranes de Compra' },
      { key: 'compras.facturas', label: 'Facturas de Compra' },
      { key: 'compras.acreedores', label: 'Facturas de Acreedores' },
      { key: 'compras.sugerencias', label: 'Sugerencias Cocina/Barra' },
    ],
  },
  { key: 'facturacion', label: 'Facturas y Caja', route: '/facturacion' },
  {
    key: 'catalogo',
    label: 'Artículos y Familias',
    route: '/catalogo',
    children: [
      { key: 'catalogo.articulos', label: 'Artículos' },
      { key: 'catalogo.familias', label: 'Familias' },
    ],
  },
  {
    key: 'directorio',
    label: 'Directorio y Config',
    route: '/directorio',
    children: [
      { key: 'directorio.clientes', label: 'Clientes' },
      { key: 'directorio.proveedores', label: 'Proveedores' },
      { key: 'directorio.acreedores', label: 'Acreedores' },
      { key: 'directorio.empleados', label: 'Usuarios y Roles' },
      { key: 'directorio.perfiles', label: 'Perfiles de Usuario' },
      { key: 'directorio.series', label: 'Series Documentos' },
      { key: 'directorio.empresas', label: 'Multiempresa y Ejercicios' },
      { key: 'directorio.config', label: 'Configuración y VERI*FACTU' },
    ],
  },
];

export const FULL_PERMISO: PermisoNodo = {
  acceso: true,
  consultar: true,
  insertar: true,
  modificar: true,
  borrar: true,
  imprimir: true,
  override: false,
};

export const EMPTY_PERMISO: PermisoNodo = {
  acceso: false,
  consultar: false,
  insertar: false,
  modificar: false,
  borrar: false,
  imprimir: false,
  override: false,
};

export function createDefaultPermisos(allOn = true): Record<string, PermisoNodo> {
  const map: Record<string, PermisoNodo> = {};
  for (const m of MENU_TREE) {
    map[m.key] = { ...(allOn ? FULL_PERMISO : EMPTY_PERMISO) };
    for (const c of m.children || []) {
      map[c.key] = { ...(allOn ? FULL_PERMISO : EMPTY_PERMISO) };
    }
  }
  return map;
}

export function esAdminWeb(empleado: Empleado | null): boolean {
  return Boolean(empleado && ['superusuario', 'web_admin', 'web_usuario'].includes(empleado.rol));
}

export function esGestorSaas(empleado: Empleado | null): boolean {
  return Boolean(empleado && ['superusuario', 'web_admin', 'web_usuario', 'saas_admin', 'saas_usuario'].includes(empleado.rol));
}

export function resolverPermiso(empleado: Empleado | null, key: string): PermisoNodo {
  if (!empleado) return EMPTY_PERMISO;
  if (['superusuario', 'web_admin', 'web_usuario'].includes(empleado.rol)) return FULL_PERMISO;
  const perms = empleado.permisos;
  if (!perms) return FULL_PERMISO; // compatibilidad si no tiene perfil asignado

  const dotIdx = key.indexOf('.');
  if (dotIdx === -1) {
    const main = perms[key] || EMPTY_PERMISO;
    if (main.acceso) return main;
    // Si la opción principal no tiene acceso, verificar si algún submenú tiene override con acceso
    const def = MENU_TREE.find((m) => m.key === key);
    const anyChildOverride = (def?.children || []).some((c) => perms[c.key]?.override && perms[c.key]?.acceso);
    if (anyChildOverride) return { ...main, acceso: true };
    return EMPTY_PERMISO;
  }

  const parentKey = key.slice(0, dotIdx);
  const parent = perms[parentKey] || EMPTY_PERMISO;
  const child = perms[key] || parent;

  // Si el submenú tiene privilegios propios definidos (override), prevalecen sobre el padre
  if (child.override) {
    return child.acceso ? child : EMPTY_PERMISO;
  }

  // Si la opción principal no está accesible, ninguno de sus submenús está disponible
  if (!parent.acceso) {
    return EMPTY_PERMISO;
  }

  return child.acceso ? child : EMPTY_PERMISO;
}

export function tieneAcceso(empleado: Empleado | null, key: string): boolean {
  return resolverPermiso(empleado, key).acceso;
}

export function puedeAccion(empleado: Empleado | null, key: string, accion: AccionPermiso): boolean {
  const p = resolverPermiso(empleado, key);
  return p.acceso && Boolean(p[accion]);
}
