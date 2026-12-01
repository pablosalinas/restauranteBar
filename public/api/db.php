<?php
// Conexión PDO SQLite ligera para IONOS (sin frameworks, mínimo consumo de recursos)
// Regla estricta: migraciones aditivas y borrado lógico (activo = 0). Prohibido DELETE/DROP/TRUNCATE.

function get_db(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $dataDir = __DIR__ . '/data';
    if (!is_dir($dataDir)) {
        mkdir($dataDir, 0755, true);
    }
    $dbPath = $dataDir . '/restaurante.sqlite';
    $isNew = !file_exists($dbPath);

    $pdo = new PDO('sqlite:' . $dbPath);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA foreign_keys = ON;');

    init_schema($pdo);
    if ($isNew || (int)$pdo->query("SELECT COUNT(*) FROM familias")->fetchColumn() === 0) {
        seed_initial_data($pdo);
    }
    return $pdo;
}

function init_schema(PDO $pdo): void {
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS empresas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            cif TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS configuracion_empresa (
            empresa_id INTEGER NOT NULL DEFAULT 1,
            clave TEXT NOT NULL,
            valor TEXT NOT NULL,
            PRIMARY KEY (empresa_id, clave)
        );

        CREATE TABLE IF NOT EXISTS configuracion (
            clave TEXT PRIMARY KEY,
            valor TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS series_documentos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tipo TEXT NOT NULL,
            prefijo TEXT NOT NULL,
            descripcion TEXT NOT NULL,
            ultimo_numero INTEGER NOT NULL DEFAULT 0,
            predeterminada INTEGER NOT NULL DEFAULT 0,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS elementos_plano (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            tipo TEXT NOT NULL DEFAULT 'mesa',
            zona TEXT NOT NULL DEFAULT 'Salón',
            capacidad INTEGER NOT NULL DEFAULT 4,
            forma TEXT NOT NULL DEFAULT 'cuadrada',
            x INTEGER NOT NULL DEFAULT 40,
            y INTEGER NOT NULL DEFAULT 40,
            w INTEGER NOT NULL DEFAULT 90,
            h INTEGER NOT NULL DEFAULT 90,
            estado TEXT NOT NULL DEFAULT 'libre',
            comensales_actuales INTEGER NOT NULL DEFAULT 0,
            reserva_nombre TEXT DEFAULT '',
            reserva_hora TEXT DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS familias (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            tipo_general TEXT NOT NULL DEFAULT 'comida',
            destino TEXT NOT NULL DEFAULT 'cocina',
            color TEXT NOT NULL DEFAULT '#ea580c',
            orden INTEGER NOT NULL DEFAULT 0,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS alergenos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            icono TEXT NOT NULL DEFAULT '⚠️',
            descripcion TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS articulos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo TEXT NOT NULL DEFAULT '',
            nombre TEXT NOT NULL,
            familia_id INTEGER NOT NULL,
            tipo TEXT NOT NULL DEFAULT '',
            precio_venta REAL NOT NULL DEFAULT 0,
            precio_coste REAL NOT NULL DEFAULT 0,
            iva REAL NOT NULL DEFAULT 10,
            stock_actual REAL NOT NULL DEFAULT 0,
            stock_minimo REAL NOT NULL DEFAULT 5,
            unidad TEXT NOT NULL DEFAULT 'ud',
            destino TEXT NOT NULL DEFAULT 'cocina',
            alergenos TEXT NOT NULL DEFAULT '',
            disponible_web INTEGER NOT NULL DEFAULT 1,
            descripcion TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS clientes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            nif TEXT NOT NULL DEFAULT '',
            telefono TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            direccion TEXT NOT NULL DEFAULT '',
            pin_web TEXT NOT NULL DEFAULT '1234',
            puntos INTEGER NOT NULL DEFAULT 0,
            notas TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS proveedores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            nif TEXT NOT NULL DEFAULT '',
            telefono TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            direccion TEXT NOT NULL DEFAULT '',
            condiciones_pago TEXT NOT NULL DEFAULT '30 días',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS acreedores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            nif TEXT NOT NULL DEFAULT '',
            categoria TEXT NOT NULL DEFAULT 'Suministros',
            telefono TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            direccion TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS perfiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            descripcion TEXT NOT NULL DEFAULT '',
            permisos_json TEXT NOT NULL DEFAULT '{}',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS empleados (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            rol TEXT NOT NULL DEFAULT 'camarero',
            perfil_id INTEGER,
            pin TEXT NOT NULL DEFAULT '0000',
            telefono TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS comandas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo TEXT NOT NULL,
            elemento_plano_id INTEGER,
            mesa_nombre TEXT NOT NULL DEFAULT 'Barra / Directa',
            origen TEXT NOT NULL DEFAULT 'camarero',
            cliente_id INTEGER,
            cliente_nombre TEXT NOT NULL DEFAULT '',
            empleado_id INTEGER,
            empleado_nombre TEXT NOT NULL DEFAULT '',
            comensales INTEGER NOT NULL DEFAULT 1,
            estado TEXT NOT NULL DEFAULT 'abierta',
            notas TEXT NOT NULL DEFAULT '',
            fecha_creacion TEXT NOT NULL,
            fecha_actualizacion TEXT NOT NULL,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS comanda_lineas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            comanda_id INTEGER NOT NULL,
            articulo_id INTEGER NOT NULL,
            articulo_nombre TEXT NOT NULL,
            cantidad REAL NOT NULL DEFAULT 1,
            precio_unitario REAL NOT NULL DEFAULT 0,
            iva REAL NOT NULL DEFAULT 10,
            descuento_pct REAL NOT NULL DEFAULT 0,
            destino TEXT NOT NULL DEFAULT 'cocina',
            estado TEXT NOT NULL DEFAULT 'pendiente',
            notas TEXT NOT NULL DEFAULT '',
            aviso_camarero INTEGER NOT NULL DEFAULT 0,
            fecha_creacion TEXT NOT NULL,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS documentos_venta (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            serie_id INTEGER NOT NULL,
            numero_completo TEXT NOT NULL,
            tipo TEXT NOT NULL,
            comanda_id INTEGER,
            cliente_id INTEGER,
            cliente_nombre TEXT NOT NULL DEFAULT 'Cliente Contado',
            cliente_nif TEXT NOT NULL DEFAULT '',
            empleado_id INTEGER,
            empleado_nombre TEXT NOT NULL DEFAULT '',
            metodo_pago TEXT NOT NULL DEFAULT 'efectivo',
            pagos_detalle TEXT NOT NULL DEFAULT '',
            transaccion_pasarela TEXT NOT NULL DEFAULT '',
            base_imponible REAL NOT NULL DEFAULT 0,
            total_iva REAL NOT NULL DEFAULT 0,
            total REAL NOT NULL DEFAULT 0,
            efectivo_entregado REAL NOT NULL DEFAULT 0,
            cambio REAL NOT NULL DEFAULT 0,
            fecha TEXT NOT NULL,
            camarero_inicial TEXT NOT NULL DEFAULT '',
            fecha_inicio_comanda TEXT NOT NULL DEFAULT '',
            fecha_fin_comanda TEXT NOT NULL DEFAULT '',
            verifactu_estado TEXT NOT NULL DEFAULT 'pendiente',
            verifactu_hash TEXT NOT NULL DEFAULT '',
            verifactu_hash_anterior TEXT NOT NULL DEFAULT '',
            verifactu_qr_url TEXT NOT NULL DEFAULT '',
            verifactu_csv TEXT NOT NULL DEFAULT '',
            verifactu_fecha_envio TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS documentos_venta_lineas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            documento_id INTEGER NOT NULL,
            articulo_id INTEGER,
            descripcion TEXT NOT NULL,
            cantidad REAL NOT NULL DEFAULT 1,
            precio_unitario REAL NOT NULL DEFAULT 0,
            iva REAL NOT NULL DEFAULT 10,
            descuento_pct REAL NOT NULL DEFAULT 0,
            subtotal REAL NOT NULL DEFAULT 0,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS albaranes_compra (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            serie_id INTEGER NOT NULL,
            numero_completo TEXT NOT NULL,
            proveedor_id INTEGER NOT NULL,
            proveedor_nombre TEXT NOT NULL,
            fecha TEXT NOT NULL,
            estado TEXT NOT NULL DEFAULT 'pendiente_facturar',
            factura_compra_id INTEGER,
            base_imponible REAL NOT NULL DEFAULT 0,
            total_iva REAL NOT NULL DEFAULT 0,
            total REAL NOT NULL DEFAULT 0,
            notas TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS albaran_lineas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            albaran_id INTEGER NOT NULL,
            articulo_id INTEGER NOT NULL,
            articulo_nombre TEXT NOT NULL,
            cantidad REAL NOT NULL DEFAULT 1,
            precio_coste REAL NOT NULL DEFAULT 0,
            iva REAL NOT NULL DEFAULT 10,
            subtotal REAL NOT NULL DEFAULT 0,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS facturas_compra (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            serie_id INTEGER NOT NULL,
            numero_completo TEXT NOT NULL,
            proveedor_id INTEGER NOT NULL,
            proveedor_nombre TEXT NOT NULL,
            numero_factura_proveedor TEXT NOT NULL DEFAULT '',
            fecha TEXT NOT NULL,
            fecha_vencimiento TEXT NOT NULL DEFAULT '',
            estado_pago TEXT NOT NULL DEFAULT 'pendiente',
            base_imponible REAL NOT NULL DEFAULT 0,
            total_iva REAL NOT NULL DEFAULT 0,
            total REAL NOT NULL DEFAULT 0,
            notas TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS facturas_acreedores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            serie_id INTEGER NOT NULL,
            numero_completo TEXT NOT NULL,
            acreedor_id INTEGER NOT NULL,
            acreedor_nombre TEXT NOT NULL,
            concepto TEXT NOT NULL,
            numero_factura_acreedor TEXT NOT NULL DEFAULT '',
            fecha TEXT NOT NULL,
            fecha_vencimiento TEXT NOT NULL DEFAULT '',
            estado_pago TEXT NOT NULL DEFAULT 'pendiente',
            base_imponible REAL NOT NULL DEFAULT 0,
            iva_pct REAL NOT NULL DEFAULT 21,
            total_iva REAL NOT NULL DEFAULT 0,
            total REAL NOT NULL DEFAULT 0,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS sugerencias_compra (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            origen TEXT NOT NULL DEFAULT 'cocina',
            articulo_id INTEGER,
            articulo_nombre TEXT NOT NULL,
            cantidad_sugerida REAL NOT NULL DEFAULT 1,
            prioridad TEXT NOT NULL DEFAULT 'media',
            motivo TEXT NOT NULL DEFAULT '',
            empleado_nombre TEXT NOT NULL DEFAULT '',
            estado TEXT NOT NULL DEFAULT 'pendiente',
            fecha TEXT NOT NULL,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS pagos_pasarela (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            referencia TEXT NOT NULL,
            documento_venta_id INTEGER,
            importe REAL NOT NULL DEFAULT 0,
            ultimos_4 TEXT NOT NULL DEFAULT '',
            titular TEXT NOT NULL DEFAULT '',
            marca TEXT NOT NULL DEFAULT 'VISA',
            estado TEXT NOT NULL DEFAULT 'aprobado',
            modo TEXT NOT NULL DEFAULT 'simulador',
            fecha TEXT NOT NULL,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS saas_tarifas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            descripcion TEXT NOT NULL DEFAULT '',
            precio_mensual REAL NOT NULL DEFAULT 49,
            dias_demo_defecto INTEGER NOT NULL DEFAULT 15,
            perfil_id INTEGER,
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS saas_clientes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nombre TEXT NOT NULL,
            nombre_fiscal TEXT NOT NULL DEFAULT '',
            nif TEXT NOT NULL DEFAULT '',
            direccion TEXT NOT NULL DEFAULT '',
            codigo_postal TEXT NOT NULL DEFAULT '',
            poblacion TEXT NOT NULL DEFAULT '',
            provincia TEXT NOT NULL DEFAULT '',
            pais TEXT NOT NULL DEFAULT 'España',
            telefono TEXT NOT NULL DEFAULT '',
            movil TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            web TEXT NOT NULL DEFAULT '',
            apartado_correos TEXT NOT NULL DEFAULT '',
            iban TEXT NOT NULL DEFAULT '',
            notas TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS saas_suscripciones (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            saas_cliente_id INTEGER NOT NULL,
            empresa_id INTEGER NOT NULL,
            tarifa_id INTEGER,
            modo TEXT NOT NULL DEFAULT 'demo',
            precio_mensual REAL NOT NULL DEFAULT 0,
            periodicidad TEXT NOT NULL DEFAULT 'mensual',
            dias_prueba INTEGER NOT NULL DEFAULT 15,
            fecha_inicio_demo TEXT NOT NULL DEFAULT '',
            fecha_fin_demo TEXT NOT NULL DEFAULT '',
            fecha_proxima_renovacion TEXT NOT NULL DEFAULT '',
            estado TEXT NOT NULL DEFAULT 'activo',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS saas_logs_facturacion (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            suscripcion_id INTEGER NOT NULL,
            saas_cliente_id INTEGER NOT NULL,
            saas_cliente_nombre TEXT NOT NULL DEFAULT '',
            empresa_id INTEGER NOT NULL,
            empresa_nombre TEXT NOT NULL DEFAULT '',
            periodo_texto TEXT NOT NULL DEFAULT '',
            periodicidad TEXT NOT NULL DEFAULT 'mensual',
            importe_base REAL NOT NULL DEFAULT 0,
            iva_pct REAL NOT NULL DEFAULT 21,
            total REAL NOT NULL DEFAULT 0,
            estado TEXT NOT NULL DEFAULT 'borrador_simulado',
            numero_factura TEXT NOT NULL DEFAULT '',
            fecha_generacion TEXT NOT NULL,
            notas TEXT NOT NULL DEFAULT '',
            activo INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS saas_log_lineas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            log_id INTEGER NOT NULL,
            concepto TEXT NOT NULL,
            cantidad REAL NOT NULL DEFAULT 1,
            precio_unitario REAL NOT NULL DEFAULT 0,
            subtotal REAL NOT NULL DEFAULT 0,
            activo INTEGER NOT NULL DEFAULT 1
        );
    ");

    // Migraciones estrictamente aditivas para bases de datos ya existentes en producción
    $fiscalCols = [
        'nombre_fiscal' => "TEXT NOT NULL DEFAULT ''",
        'nif' => "TEXT NOT NULL DEFAULT ''",
        'direccion' => "TEXT NOT NULL DEFAULT ''",
        'codigo_postal' => "TEXT NOT NULL DEFAULT ''",
        'poblacion' => "TEXT NOT NULL DEFAULT ''",
        'provincia' => "TEXT NOT NULL DEFAULT ''",
        'pais' => "TEXT NOT NULL DEFAULT 'España'",
        'telefono' => "TEXT NOT NULL DEFAULT ''",
        'movil' => "TEXT NOT NULL DEFAULT ''",
        'email' => "TEXT NOT NULL DEFAULT ''",
        'web' => "TEXT NOT NULL DEFAULT ''",
        'apartado_correos' => "TEXT NOT NULL DEFAULT ''",
        'iban' => "TEXT NOT NULL DEFAULT ''",
        'notas' => "TEXT NOT NULL DEFAULT ''",
    ];
    foreach (['empresas', 'clientes', 'proveedores', 'acreedores', 'empleados'] as $tbl) {
        ensure_columns($pdo, $tbl, $fiscalCols);
    }
    ensure_columns($pdo, 'empresas', [
        'saas_cliente_id' => 'INTEGER',
        'slug' => "TEXT NOT NULL DEFAULT ''",
    ]);
    $sinSlug = $pdo->query("SELECT id, nombre FROM empresas WHERE activo = 1 AND (slug IS NULL OR slug = '')")->fetchAll();
    foreach ($sinSlug as $empRow) {
        $base = strtolower(trim((string)preg_replace('/[^a-zA-Z0-9]+/', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', (string)$empRow['nombre']) ?: (string)$empRow['nombre']), '-'));
        if ($base === '') $base = 'restaurante';
        $cand = $base;
        $n = 2;
        while ((int)$pdo->query("SELECT COUNT(*) FROM empresas WHERE slug = " . $pdo->quote($cand) . " AND id != " . (int)$empRow['id'])->fetchColumn() > 0) {
            $cand = $base . '-' . $n++;
        }
        $pdo->prepare("UPDATE empresas SET slug = ? WHERE id = ?")->execute([$cand, (int)$empRow['id']]);
    }
    foreach ([
        'elementos_plano', 'familias', 'articulos', 'proveedores', 'acreedores',
        'perfiles', 'series_documentos', 'comandas', 'documentos_venta',
        'albaranes_compra', 'facturas_compra', 'facturas_acreedores', 'sugerencias_compra'
    ] as $tblEmp) {
        ensure_columns($pdo, $tblEmp, ['empresa_id' => 'INTEGER NOT NULL DEFAULT 1']);
    }
    ensure_columns($pdo, 'empleados', [
        'empresa_id' => 'INTEGER NOT NULL DEFAULT 1',
        'perfil_id' => 'INTEGER',
        'pin_hash' => "TEXT NOT NULL DEFAULT ''",
        'empresas_ids' => "TEXT NOT NULL DEFAULT '[]'",
        'saas_cliente_id' => 'INTEGER',
    ]);
    ensure_columns($pdo, 'clientes', [
        'pin_hash' => "TEXT NOT NULL DEFAULT ''",
        'empresa_id' => 'INTEGER NOT NULL DEFAULT 1',
        'es_temporal' => 'INTEGER NOT NULL DEFAULT 0',
        'mesa_nombre' => "TEXT NOT NULL DEFAULT ''",
        'comensales' => 'INTEGER NOT NULL DEFAULT 1',
    ]);
    ensure_columns($pdo, 'saas_clientes', [
        'limite_empresas' => 'INTEGER NOT NULL DEFAULT 3',
        'habilitado' => 'INTEGER NOT NULL DEFAULT 1',
        'rol_saas' => "TEXT NOT NULL DEFAULT 'saas_admin'",
    ]);
    ensure_columns($pdo, 'saas_suscripciones', [
        'habilitado' => 'INTEGER NOT NULL DEFAULT 1',
    ]);
    ensure_columns($pdo, 'documentos_venta', [
        'comanda_codigo' => "TEXT NOT NULL DEFAULT ''",
        'es_resumen_servicio' => 'INTEGER NOT NULL DEFAULT 0',
    ]);
    ensure_columns($pdo, 'documentos_venta', [
        'camarero_inicial' => "TEXT NOT NULL DEFAULT ''",
        'fecha_inicio_comanda' => "TEXT NOT NULL DEFAULT ''",
        'fecha_fin_comanda' => "TEXT NOT NULL DEFAULT ''",
        'verifactu_estado' => "TEXT NOT NULL DEFAULT 'pendiente'",
        'verifactu_hash' => "TEXT NOT NULL DEFAULT ''",
        'verifactu_hash_anterior' => "TEXT NOT NULL DEFAULT ''",
        'verifactu_qr_url' => "TEXT NOT NULL DEFAULT ''",
        'verifactu_csv' => "TEXT NOT NULL DEFAULT ''",
        'verifactu_fecha_envio' => "TEXT NOT NULL DEFAULT ''",
    ]);

    // Garantizar que siempre exista empresa 1, perfiles base y superusuario (incluso en BDs previas)
    if ((int)$pdo->query("SELECT COUNT(*) FROM empresas WHERE activo = 1")->fetchColumn() === 0) {
        $pdo->prepare("INSERT INTO empresas (id, nombre, nombre_fiscal, cif, nif) VALUES (1, ?, ?, ?, ?)")
            ->execute(['Restaurante y Bar Moratalla', 'Hostelería Moratalla S.L.', 'B30123456', 'B30123456']);
    }
    if ((int)$pdo->query("SELECT COUNT(*) FROM perfiles WHERE activo = 1")->fetchColumn() === 0) {
        $full = json_encode([
            'resumen' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'plano' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'tpv' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'comandas' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'cocina' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'barra' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'carta-web' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'compras' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'facturacion' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'catalogo' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
            'directorio' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        ]);
        $pdo->prepare("INSERT INTO perfiles (nombre, descripcion, permisos_json) VALUES (?, ?, ?)")
            ->execute(['Administrador Total', 'Acceso completo a gestión y configuración', $full]);
    }
    if ((int)$pdo->query("SELECT COUNT(*) FROM empleados WHERE activo = 1 AND rol = 'superusuario'")->fetchColumn() === 0) {
        $hashSuper = password_hash('9999', PASSWORD_BCRYPT);
        $pdo->prepare("INSERT INTO empleados (nombre, rol, perfil_id, pin, pin_hash, telefono, email) VALUES (?, 'superusuario', 1, '***', ?, '600000000', 'dueno@moratalla-murcia.com')")
            ->execute(['Dueño (Superusuario)', $hashSuper]);
    }

    // Encriptar contraseñas/PINs existentes que aún estuvieran en texto plano
    foreach ($pdo->query("SELECT id, pin, pin_hash FROM empleados WHERE pin_hash = '' OR pin_hash IS NULL")->fetchAll() as $emp) {
        $raw = ($emp['pin'] !== '' && $emp['pin'] !== '***') ? $emp['pin'] : '0000';
        $h = password_hash($raw, PASSWORD_BCRYPT);
        $pdo->prepare("UPDATE empleados SET pin_hash = ?, pin = '***' WHERE id = ?")->execute([$h, $emp['id']]);
    }
    foreach ($pdo->query("SELECT id, pin_web, pin_hash FROM clientes WHERE pin_hash = '' OR pin_hash IS NULL")->fetchAll() as $cli) {
        $raw = ($cli['pin_web'] !== '' && $cli['pin_web'] !== '***') ? $cli['pin_web'] : '1234';
        $h = password_hash($raw, PASSWORD_BCRYPT);
        $pdo->prepare("UPDATE clientes SET pin_hash = ?, pin_web = '***' WHERE id = ?")->execute([$h, $cli['id']]);
    }

    if ((int)$pdo->query("SELECT COUNT(*) FROM saas_tarifas WHERE activo = 1")->fetchColumn() === 0) {
        $pdo->prepare("INSERT INTO saas_tarifas (nombre, descripcion, precio_mensual, dias_demo_defecto, perfil_id) VALUES (?, ?, ?, ?, ?)")
            ->execute(['Plan Bar Básico', 'TPV, Comandas, Barra y Plano', 39.00, 15, 2]);
        $pdo->prepare("INSERT INTO saas_tarifas (nombre, descripcion, precio_mensual, dias_demo_defecto, perfil_id) VALUES (?, ?, ?, ?, ?)")
            ->execute(['Plan Restaurante Completo', 'TPV, Cocina KDS, Compras, VERI*FACTU y Carta Web', 69.00, 15, 1]);
    }
    if ((int)$pdo->query("SELECT COUNT(*) FROM series_documentos WHERE tipo = 'FACTURA_SAAS' AND activo = 1")->fetchColumn() === 0) {
        $pdo->prepare("INSERT INTO series_documentos (tipo, prefijo, descripcion, ultimo_numero, predeterminada) VALUES ('FACTURA_SAAS', 'FS-2026-', 'Facturas Cuotas SaaS Plataforma', 0, 1)")->execute();
    }
    if ((int)$pdo->query("SELECT COUNT(*) FROM alergenos WHERE activo = 1")->fetchColumn() === 0) {
        $alergenosBase = [
            ['Gluten', '🌾', 'Trigo, centeno, cebada, avena, espelta'],
            ['Crustáceos', '🦐', 'Gambas, langostinos, cangrejos, bogavante'],
            ['Huevos', '🥚', 'Huevo y derivados'],
            ['Pescado', '🐟', 'Pescados y productos a base de pescado'],
            ['Cacahuetes', '🥜', 'Cacahuetes y derivados'],
            ['Soja', '🫘', 'Soja y derivados'],
            ['Lácteos', '🥛', 'Leche y derivados (incluida lactosa)'],
            ['Frutos de cáscara', '🌰', 'Almendras, avellanas, nueces, anacardos, pistachos'],
            ['Apio', '🥬', 'Apio y productos derivados'],
            ['Mostaza', '🟡', 'Mostaza y derivados'],
            ['Sésamo', '⚪', 'Granos de sésamo y derivados'],
            ['Sulfitos', '🍷', 'Dióxido de azufre y sulfitos (>10 mg/kg)'],
            ['Altramuces', '🌼', 'Altramuces y derivados'],
            ['Moluscos', '🦑', 'Calamares, pulpo, mejillones, almejas'],
        ];
        $stmtAl = $pdo->prepare("INSERT INTO alergenos (nombre, icono, descripcion) VALUES (?, ?, ?)");
        foreach ($alergenosBase as $al) $stmtAl->execute($al);
    }
    // Desactivar lógicamente posibles duplicados creados por peticiones concurrentes iniciales (sin DELETE)
    $pdo->exec("UPDATE alergenos SET activo = 0 WHERE activo = 1 AND id NOT IN (SELECT MIN(id) FROM alergenos WHERE activo = 1 GROUP BY LOWER(nombre))");
    $pdo->exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_alergenos_nombre_unico ON alergenos(LOWER(nombre)) WHERE activo = 1");
}

function ensure_columns(PDO $pdo, string $table, array $cols): void {
    $existing = [];
    foreach ($pdo->query("PRAGMA table_info({$table})")->fetchAll() as $row) {
        $existing[$row['name']] = true;
    }
    foreach ($cols as $name => $def) {
        if (!isset($existing[$name])) {
            $pdo->exec("ALTER TABLE {$table} ADD COLUMN {$name} {$def}");
        }
    }
}

function seed_initial_data(PDO $pdo): void {
    $cfg = [
        'nombre_local' => 'Restaurante y Bar Moratalla',
        'nombre_fiscal' => 'Hostelería Moratalla S.L.',
        'logo_url' => '',
        'eslogan' => 'Cocina tradicional y tapas de nuestra tierra',
        'cif' => 'B30123456',
        'direccion' => 'C/ Mayor, 12 — 30440 Moratalla (Murcia)',
        'telefono' => '968 730 000',
        'email' => 'info@moratalla-murcia.com',
        'moneda' => 'EUR',
        'iva_defecto' => '10',
        'pasarela_modo' => 'simulador',
        'stripe_public_key' => '',
        'redsys_merchant_code' => '',
        'pie_ticket' => '¡Gracias por su visita! IVA incluido.',
        'texto_proteccion_datos' => 'En cumplimiento del RGPD (UE) 2016/679 y la LOPDGDD 3/2018, sus datos serán tratados únicamente para la gestión fiscal y de facturación del establecimiento.',
        'mostrar_camarero_ticket' => '1',
        'mostrar_fechas_comanda_ticket' => '1',
        'verifactu_activo' => '1',
        'verifactu_entorno' => 'pruebas',
        'verifactu_software_id' => 'RB-VERIFACTU-2026',
        'verifactu_certificado' => 'Certificado FNMT Demo',
        'timeout_superusuario' => '30',
        'timeout_admin' => '20',
        'timeout_camarero' => '10',
        'timeout_cocinero' => '60',
        'timeout_barra' => '15',
        'timeout_cajero' => '10',
        'max_empresas_saas' => '3'
    ];
    $pdo->prepare("INSERT OR IGNORE INTO empresas (id, nombre, cif) VALUES (1, ?, ?)")->execute(['Restaurante & Bar Moratalla S.L.', 'B30123456']);
    $stmtCfg = $pdo->prepare("INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)");
    $stmtCfgEmp = $pdo->prepare("INSERT OR IGNORE INTO configuracion_empresa (empresa_id, clave, valor) VALUES (1, ?, ?)");
    foreach ($cfg as $k => $v) {
        $stmtCfg->execute([$k, $v]);
        $stmtCfgEmp->execute([$k, $v]);
    }

    $series = [
        ['TICKET', 'TK-2026-', 'Tickets TPV Barra y Sala', 0, 1],
        ['TICKET', 'TK-TER-', 'Tickets Terraza', 0, 0],
        ['FACTURA_VENTA', 'FV-2026-', 'Facturas de Servicios y Venta', 0, 1],
        ['ALBARAN_COMPRA', 'AL-2026-', 'Albaranes de Recepción Mercancía', 0, 1],
        ['FACTURA_COMPRA', 'FC-2026-', 'Facturas de Proveedores', 0, 1],
        ['FACTURA_ACREEDOR', 'AC-2026-', 'Facturas de Acreedores y Suministros', 0, 1],
    ];
    $stmtS = $pdo->prepare("INSERT INTO series_documentos (tipo, prefijo, descripcion, ultimo_numero, predeterminada) VALUES (?, ?, ?, ?, ?)");
    foreach ($series as $s) $stmtS->execute($s);

    $plano = [
        ['Cocina Central', 'cocina', 'Cocina', 0, 'rectangular', 30, 20, 220, 90, 'libre'],
        ['Barra Principal', 'barra', 'Barra', 8, 'rectangular', 280, 20, 260, 80, 'libre'],
        ['Barra Terraza', 'barra', 'Terraza', 4, 'rectangular', 580, 20, 170, 70, 'libre'],
        ['Mesa 1', 'mesa', 'Salón', 4, 'cuadrada', 40, 150, 90, 90, 'libre'],
        ['Mesa 2', 'mesa', 'Salón', 4, 'cuadrada', 160, 150, 90, 90, 'libre'],
        ['Mesa 3', 'mesa', 'Salón', 6, 'rectangular', 290, 150, 130, 90, 'libre'],
        ['Mesa 4', 'mesa', 'Salón', 2, 'redonda', 460, 150, 80, 80, 'libre'],
        ['Mesa 5', 'mesa', 'Salón', 8, 'rectangular', 40, 280, 150, 95, 'libre'],
        ['Mesa 6', 'mesa', 'Salón', 4, 'redonda', 230, 280, 90, 90, 'libre'],
        ['Terraza 1', 'mesa', 'Terraza', 4, 'cuadrada', 580, 130, 90, 90, 'libre'],
        ['Terraza 2', 'mesa', 'Terraza', 6, 'rectangular', 580, 250, 130, 90, 'libre'],
    ];
    $stmtP = $pdo->prepare("INSERT INTO elementos_plano (nombre, tipo, zona, capacidad, forma, x, y, w, h, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($plano as $p) $stmtP->execute($p);

    $familias = [
        ['Entremeses', 'comida', 'cocina', '#f59e0b', 1],
        ['Verduras y Ensaladas', 'comida', 'cocina', '#10b981', 2],
        ['Pescados', 'comida', 'cocina', '#06b6d4', 3],
        ['Carnes', 'comida', 'cocina', '#ef4444', 4],
        ['Postres', 'comida', 'cocina', '#ec4899', 5],
        ['Refrescos y Aguas', 'bebida', 'barra', '#3b82f6', 6],
        ['Cervezas', 'bebida', 'barra', '#eab308', 7],
        ['Vinos', 'bebida', 'barra', '#8b5cf6', 8],
        ['Cafés y Copas', 'bebida', 'barra', '#78716c', 9],
    ];
    $stmtF = $pdo->prepare("INSERT INTO familias (nombre, tipo_general, destino, color, orden) VALUES (?, ?, ?, ?, ?)");
    foreach ($familias as $f) $stmtF->execute($f);

    $articulos = [
        ['ENT-01', 'Tabla de Ibéricos y Queso Curado', 1, 'Entremeses', 16.50, 7.20, 10, 18, 4, 'ración', 'cocina', 'Lácteos', 1, 'Selección de jamón ibérico, lomo y queso manchego'],
        ['ENT-02', 'Croquetas Caseras de Jamón (8 ud)', 1, 'Entremeses', 9.50, 2.80, 10, 25, 6, 'ración', 'cocina', 'Gluten, Lácteos, Huevo', 1, 'Bechamel cremosa con jamón serrano'],
        ['VER-01', 'Parrillada de Verduras de la Huerta', 2, 'Verduras', 11.00, 3.50, 10, 15, 5, 'ración', 'cocina', '', 1, 'Calabacín, berenjena, espárragos y pimientos a la brasa'],
        ['VER-02', 'Ensalada Templada de Queso de Cabra', 2, 'Verduras', 10.50, 3.20, 10, 20, 5, 'ración', 'cocina', 'Lácteos, Frutos secos', 1, 'Mezclum, nueces, miel de romero y queso gratinado'],
        ['PES-01', 'Lubina a la Espalda con Bilbaína', 3, 'Pescados', 19.00, 8.50, 10, 10, 4, 'ración', 'cocina', 'Pescado', 1, 'Lubina fresca a la plancha con ajos dorados'],
        ['PES-02', 'Calamares a la Romana', 3, 'Pescados', 13.50, 5.00, 10, 14, 4, 'ración', 'cocina', 'Moluscos, Gluten', 1, 'Calamares frescos con alioli casero'],
        ['CAR-01', 'Solomillo de Ternera a la Brasa', 4, 'Carnes', 23.50, 10.50, 10, 12, 4, 'ración', 'cocina', '', 1, 'Solomillo nacional con patatas panadera y pimientos'],
        ['CAR-02', 'Chuletas de Cordero Segureño', 4, 'Carnes', 18.50, 8.20, 10, 9, 4, 'ración', 'cocina', '', 1, 'Cordero típico de la comarca a la brasa'],
        ['POS-01', 'Tarta de Queso al Horno', 5, 'Postres', 6.00, 1.80, 10, 16, 4, 'ud', 'cocina', 'Lácteos, Huevo, Gluten', 1, 'Cremosa con coulis de frutos rojos'],
        ['BEB-01', 'Agua Mineral 500ml', 6, 'Bebidas', 2.20, 0.45, 10, 80, 20, 'botella', 'barra', '', 1, ''],
        ['BEB-02', 'Coca-Cola / Fanta 330ml', 6, 'Bebidas', 2.80, 0.70, 10, 65, 15, 'ud', 'barra', '', 1, ''],
        ['CER-01', 'Caña de Cerveza Estrella Levante', 7, 'Cervezas', 2.50, 0.65, 10, 120, 24, 'ud', 'barra', 'Gluten', 1, 'Tirada bien fría'],
        ['CER-02', 'Tercio Reserva 1906', 7, 'Cervezas', 3.50, 1.05, 10, 48, 12, 'botella', 'barra', 'Gluten', 1, ''],
        ['VIN-01', 'Copa Vino Tinto Bullas D.O.', 8, 'Vinos', 3.80, 1.10, 10, 30, 8, 'ud', 'barra', 'Sulfitos', 1, 'Crianza de la tierra'],
        ['VIN-02', 'Botella Rioja Crianza', 8, 'Vinos', 18.00, 6.80, 10, 18, 6, 'botella', 'barra', 'Sulfitos', 1, ''],
        ['CAF-01', 'Café Solo / Cortado / Con Leche', 9, 'Cafés', 1.80, 0.35, 10, 200, 30, 'ud', 'barra', 'Lácteos', 1, ''],
        ['COP-01', 'Gin Tonic Premium', 9, 'Copas', 8.50, 2.40, 21, 25, 6, 'ud', 'barra', '', 1, 'Con tónica y cítricos'],
    ];
    $stmtA = $pdo->prepare("INSERT INTO articulos (codigo, nombre, familia_id, tipo, precio_venta, precio_coste, iva, stock_actual, stock_minimo, unidad, destino, alergenos, disponible_web, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    foreach ($articulos as $a) $stmtA->execute($a);

    $full = json_encode([
        'resumen' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'plano' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'tpv' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'comandas' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'cocina' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'barra' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'carta-web' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'compras' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'facturacion' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'catalogo' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
        'directorio' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>true,'imprimir'=>true],
    ]);
    $camareroPerms = json_encode([
        'resumen' => ['acceso'=>true,'consultar'=>true,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
        'plano' => ['acceso'=>true,'consultar'=>true,'insertar'=>false,'modificar'=>true,'borrar'=>false,'imprimir'=>false],
        'tpv' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>false,'borrar'=>false,'imprimir'=>true],
        'comandas' => ['acceso'=>true,'consultar'=>true,'insertar'=>true,'modificar'=>true,'borrar'=>false,'imprimir'=>false],
        'cocina' => ['acceso'=>false,'consultar'=>false,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
        'barra' => ['acceso'=>false,'consultar'=>false,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
        'carta-web' => ['acceso'=>false,'consultar'=>false,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
        'compras' => ['acceso'=>false,'consultar'=>false,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
        'facturacion' => ['acceso'=>false,'consultar'=>false,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
        'catalogo' => ['acceso'=>false,'consultar'=>false,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
        'directorio' => ['acceso'=>false,'consultar'=>false,'insertar'=>false,'modificar'=>false,'borrar'=>false,'imprimir'=>false],
    ]);
    $pdo->prepare("INSERT INTO perfiles (nombre, descripcion, permisos_json) VALUES (?, ?, ?)")->execute(['Administrador Total', 'Acceso completo a gestión y configuración', $full]);
    $pdo->prepare("INSERT INTO perfiles (nombre, descripcion, permisos_json) VALUES (?, ?, ?)")->execute(['Camarero Sala/TPV', 'Plano, Comandas y TPV sin acceso a compras ni configuración', $camareroPerms]);

    $pdo->prepare("INSERT INTO empleados (nombre, rol, perfil_id, pin, telefono) VALUES (?, ?, ?, ?, ?)")->execute(['Dueño (Superusuario)', 'superusuario', 1, '9999', '600000000']);
    $pdo->prepare("INSERT INTO empleados (nombre, rol, perfil_id, pin, telefono) VALUES (?, ?, ?, ?, ?)")->execute(['Pablo (Admin)', 'admin', 1, '1234', '600111222']);
    $pdo->prepare("INSERT INTO empleados (nombre, rol, perfil_id, pin, telefono) VALUES (?, ?, ?, ?, ?)")->execute(['Lucía (Camarera)', 'camarero', 2, '1111', '600222333']);
    $pdo->prepare("INSERT INTO empleados (nombre, rol, perfil_id, pin, telefono) VALUES (?, ?, ?, ?, ?)")->execute(['Carlos (Cocina)', 'cocinero', 1, '2222', '600333444']);
    $pdo->prepare("INSERT INTO empleados (nombre, rol, perfil_id, pin, telefono) VALUES (?, ?, ?, ?, ?)")->execute(['Marta (Barra)', 'barra', 1, '3333', '600444555']);

    $pdo->prepare("INSERT INTO clientes (nombre, nif, telefono, email, direccion, pin_web, puntos) VALUES (?, ?, ?, ?, ?, ?, ?)")
        ->execute(['Cliente Demo Web', '12345678A', '611223344', 'cliente@moratalla-murcia.com', 'Plaza del Ayuntamiento, 1', '1234', 25]);
    $pdo->prepare("INSERT INTO clientes (nombre, nif, telefono, email, direccion, pin_web, puntos) VALUES (?, ?, ?, ?, ?, ?, ?)")
        ->execute(['Empresa Local S.L.', 'B30998877', '968731122', 'administracion@empresalocal.es', 'Polígono Industrial, 4', '4321', 120]);

    $pdo->prepare("INSERT INTO proveedores (nombre, nif, telefono, email, direccion, condiciones_pago) VALUES (?, ?, ?, ?, ?, ?)")
        ->execute(['Distribuciones Murcia Hostelería S.L.', 'B30554433', '968200100', 'pedidos@distmurcia.es', 'Mercamurcia Nave 8', '30 días']);
    $pdo->prepare("INSERT INTO proveedores (nombre, nif, telefono, email, direccion, condiciones_pago) VALUES (?, ?, ?, ?, ?, ?)")
        ->execute(['Cárnicas del Noroeste', 'B30776655', '968701122', 'ventas@carnicasnoroeste.es', 'Caravaca de la Cruz', 'Contado / 15 días']);

    $pdo->prepare("INSERT INTO acreedores (nombre, nif, categoria, telefono, email) VALUES (?, ?, ?, ?, ?)")
        ->execute(['Iberdrola Clientes S.A.U.', 'A95758389', 'Suministros (Luz)', '900225235', 'facturas@iberdrola.es']);
    $pdo->prepare("INSERT INTO acreedores (nombre, nif, categoria, telefono, email) VALUES (?, ?, ?, ?, ?)")
        ->execute(['Asesoría Moratalla', 'B30119988', 'Gestoría', '968730555', 'info@asesoriamoratalla.es']);
}
