<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/db.php';

$method = $_SERVER['REQUEST_METHOD'];
$empresaId = max(1, (int)($_SERVER['HTTP_X_EMPRESA_ID'] ?? 1));
$callerRole = strtolower(trim($_SERVER['HTTP_X_USER_ROLE'] ?? ''));
$path = $_GET['route'] ?? '';
if ($path === '') {
    $uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $scriptDir = rtrim(dirname($_SERVER['SCRIPT_NAME']), '/');
    $path = substr($uri, strlen($scriptDir));
}
$path = '/' . trim($path, '/');
$body = json_decode(file_get_contents('php://input'), true) ?? [];

function json_res($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function next_serie_number(PDO $pdo, int $serieId): string {
    $stmt = $pdo->prepare("SELECT prefijo, ultimo_numero FROM series_documentos WHERE id = ? AND activo = 1");
    $stmt->execute([$serieId]);
    $s = $stmt->fetch();
    if (!$s) {
        throw new Exception("Serie de documento no encontrada");
    }
    $next = (int)$s['ultimo_numero'] + 1;
    $pdo->prepare("UPDATE series_documentos SET ultimo_numero = ? WHERE id = ?")->execute([$next, $serieId]);
    return $s['prefijo'] . str_pad((string)$next, 4, '0', STR_PAD_LEFT);
}

function crud_list(PDO $pdo, string $table, string $orderBy = 'id DESC', ?int $empresaId = null): array {
    if ($empresaId !== null) {
        $stmt = $pdo->prepare("SELECT * FROM {$table} WHERE activo = 1 AND empresa_id = ? ORDER BY {$orderBy}");
        $stmt->execute([$empresaId]);
        return $stmt->fetchAll();
    }
    return $pdo->query("SELECT * FROM {$table} WHERE activo = 1 ORDER BY {$orderBy}")->fetchAll();
}

function recalc_saas_log(PDO $pdo, int $logId): void {
    $base = (float)$pdo->query("SELECT COALESCE(SUM(subtotal),0) FROM saas_log_lineas WHERE log_id = {$logId} AND activo = 1")->fetchColumn();
    $ivaPct = (float)($pdo->query("SELECT iva_pct FROM saas_logs_facturacion WHERE id = {$logId}")->fetchColumn() ?: 21);
    $tot = round($base * (1 + $ivaPct / 100), 2);
    $pdo->prepare("UPDATE saas_logs_facturacion SET importe_base = ?, total = ? WHERE id = ?")->execute([round($base, 2), $tot, $logId]);
}

function init_empresa_defaults(PDO $pdo, int $empresaId, string $nombre, string $nombreFiscal, string $cif): void {
    $baseCfg = $pdo->query("SELECT clave, valor FROM configuracion")->fetchAll();
    $ins = $pdo->prepare("INSERT OR IGNORE INTO configuracion_empresa (empresa_id, clave, valor) VALUES (?, ?, ?)");
    foreach ($baseCfg as $r) {
        $val = $r['clave'] === 'nombre_local' ? $nombre : ($r['clave'] === 'nombre_fiscal' ? $nombreFiscal : ($r['clave'] === 'cif' ? $cif : $r['valor']));
        $ins->execute([$empresaId, $r['clave'], $val]);
    }
    $seriesBase = [
        ['TICKET', 'TK-2026-', 'Tickets TPV', 0, 1],
        ['FACTURA_VENTA', 'FV-2026-', 'Facturas de Venta', 0, 1],
        ['ALBARAN_COMPRA', 'AL-2026-', 'Albaranes de Compra', 0, 1],
        ['FACTURA_COMPRA', 'FC-2026-', 'Facturas de Compra', 0, 1],
        ['FACTURA_ACREEDOR', 'AC-2026-', 'Facturas de Acreedores', 0, 1],
    ];
    $stmtS = $pdo->prepare("INSERT INTO series_documentos (empresa_id, tipo, prefijo, descripcion, ultimo_numero, predeterminada) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($seriesBase as $s) $stmtS->execute([$empresaId, ...$s]);
}

function soft_delete(PDO $pdo, string $table, int $id): void {
    $pdo->prepare("UPDATE {$table} SET activo = 0 WHERE id = ?")->execute([$id]);
    json_res(['ok' => true, 'id' => $id]);
}

function unique_empresa_slug(PDO $pdo, string $raw, ?int $excludeId = null): string {
    $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $raw);
    $clean = strtolower(trim((string)preg_replace('/[^a-zA-Z0-9]+/', '-', $ascii !== false ? $ascii : $raw), '-'));
    if ($clean === '') $clean = 'restaurante';
    $cand = $clean;
    $n = 2;
    while (true) {
        $sql = "SELECT COUNT(*) FROM empresas WHERE slug = ? AND activo = 1" . ($excludeId ? " AND id != ?" : "");
        $st = $pdo->prepare($sql);
        $st->execute($excludeId ? [$cand, $excludeId] : [$cand]);
        if ((int)$st->fetchColumn() === 0) return $cand;
        $cand = $clean . '-' . $n++;
    }
}

function upsert_entity(PDO $pdo, string $table, array $body, array $extraCols = [], ?int $id = null): int {
    $baseCols = [
        'nombre', 'nombre_fiscal', 'nif', 'direccion', 'codigo_postal',
        'poblacion', 'provincia', 'pais', 'telefono', 'movil',
        'email', 'web', 'apartado_correos', 'iban', 'notas',
    ];
    $cols = array_values(array_unique(array_merge($baseCols, $extraCols)));
    $nullableInts = ['perfil_id', 'saas_cliente_id', 'empresa_id'];
    $vals = [];
    foreach ($cols as $c) {
        if ($c === 'pais') $vals[] = ($body[$c] ?? '') !== '' ? $body[$c] : 'España';
        elseif ($c === 'cif') $vals[] = $body['cif'] ?? $body['nif'] ?? '';
        elseif (in_array($c, $nullableInts, true)) $vals[] = isset($body[$c]) && $body[$c] !== '' ? (int)$body[$c] : null;
        else $vals[] = $body[$c] ?? '';
    }
    if ($id === null) {
        $placeholders = implode(', ', array_fill(0, count($cols), '?'));
        $colList = implode(', ', $cols);
        $pdo->prepare("INSERT INTO {$table} ({$colList}) VALUES ({$placeholders})")->execute($vals);
        return (int)$pdo->lastInsertId();
    }
    $sets = implode(', ', array_map(fn($c) => "{$c} = ?", $cols));
    $vals[] = $id;
    $pdo->prepare("UPDATE {$table} SET {$sets} WHERE id = ?")->execute($vals);
    return $id;
}

function captcha_secret(): string {
    return 'rb_moratalla_captcha_2026_key';
}

function make_captcha(): array {
    $a = random_int(1, 9);
    $b = random_int(1, 9);
    $ts = time();
    $sig = hash_hmac('sha256', "{$a}+{$b}|{$ts}", captcha_secret());
    return ['a' => $a, 'b' => $b, 'ts' => $ts, 'token' => $sig];
}

function verify_captcha(array $body): bool {
    $a = (int)($body['captcha_a'] ?? -1);
    $b = (int)($body['captcha_b'] ?? -1);
    $ts = (int)($body['captcha_ts'] ?? 0);
    $ans = trim((string)($body['captcha_respuesta'] ?? ''));
    $tok = (string)($body['captcha_token'] ?? '');
    if ($a < 1 || $a > 9 || $b < 1 || $b > 9 || $ans === '' || (time() - $ts) > 600) return false;
    $expectedTok = hash_hmac('sha256', "{$a}+{$b}|{$ts}", captcha_secret());
    return hash_equals($expectedTok, $tok) && ((int)$ans === ($a + $b));
}

function get_saas_estado(PDO $pdo, int $empresaId): array {
    $stmt = $pdo->prepare("SELECT * FROM saas_suscripciones WHERE empresa_id = ? AND activo = 1 ORDER BY id DESC LIMIT 1");
    $stmt->execute([$empresaId]);
    $sub = $stmt->fetch();
    if (!$sub) {
        return ['modo' => 'operativo', 'demo_expirada' => false, 'dias_restantes' => 999, 'fecha_fin_demo' => ''];
    }
    if ($sub['modo'] === 'operativo') {
        return ['modo' => 'operativo', 'demo_expirada' => false, 'dias_restantes' => 999, 'fecha_fin_demo' => ''];
    }
    $hoy = date('Y-m-d');
    $fin = $sub['fecha_fin_demo'] ?: $hoy;
    $diff = (int)floor((strtotime($fin) - strtotime($hoy)) / 86400);
    return [
        'modo' => 'demo',
        'demo_expirada' => ($hoy > $fin),
        'dias_restantes' => max(0, $diff),
        'fecha_fin_demo' => $fin,
    ];
}

try {
    $pdo = get_db();

    if ($path === '/health') {
        json_res(['ok' => true, 'engine' => 'php-sqlite', 'time' => date('c')]);
    }

    if ($path === '/auth/captcha' && $method === 'GET') {
        json_res(make_captcha());
    }

    if ($path === '/saas/estado-empresa' && $method === 'GET') {
        json_res(get_saas_estado($pdo, $empresaId));
    }

    if ($path === '/establecimiento-publico' && $method === 'GET') {
        $slugParam = trim((string)($_GET['slug'] ?? $_GET['r'] ?? ''));
        if ($slugParam !== '') {
            $stEmp = $pdo->prepare("SELECT id, slug, nombre, nombre_fiscal, direccion, telefono FROM empresas WHERE slug = ? AND activo = 1 LIMIT 1");
            $stEmp->execute([$slugParam]);
            $emp = $stEmp->fetch();
            $estId = $emp ? (int)$emp['id'] : max(1, (int)($_GET['id'] ?? $empresaId));
        } else {
            $estId = max(1, (int)($_GET['id'] ?? $empresaId));
            $emp = $pdo->query("SELECT id, slug, nombre, nombre_fiscal, direccion, telefono FROM empresas WHERE id = {$estId} AND activo = 1")->fetch();
        }
        $cfgRows = $pdo->query("SELECT clave, valor FROM configuracion_empresa WHERE empresa_id = {$estId}")->fetchAll();
        $cfg = [];
        foreach ($cfgRows as $r) $cfg[$r['clave']] = $r['valor'];
        $mesas = $pdo->query("SELECT id, nombre, zona, tipo FROM elementos_plano WHERE activo = 1 AND empresa_id = {$estId} AND tipo IN ('mesa','barra') ORDER BY id ASC")->fetchAll();
        json_res([
            'id' => $estId,
            'slug' => $emp['slug'] ?? '',
            'nombre' => $cfg['nombre_local'] ?? ($emp['nombre'] ?? 'Restaurante'),
            'eslogan' => $cfg['eslogan'] ?? '',
            'logo_url' => $cfg['logo_url'] ?? '',
            'direccion' => $cfg['direccion'] ?? ($emp['direccion'] ?? ''),
            'mesas' => $mesas,
        ]);
    }

    // CRUD Usuarios de Administración Principal de la Web (solo superusuario / web_admin / web_usuario)
    if ($path === '/admin-web/usuarios') {
        if ($method === 'GET') {
            $rows = $pdo->query("SELECT * FROM empleados WHERE activo = 1 AND rol IN ('superusuario','web_admin','web_usuario') ORDER BY id ASC")->fetchAll();
            if ($callerRole !== 'superusuario') {
                $rows = array_values(array_filter($rows, fn($r) => ($r['rol'] ?? '') !== 'superusuario'));
            }
            foreach ($rows as &$r) { $r['pin'] = '••••'; unset($r['pin_hash']); }
            json_res($rows);
        }
        if ($method === 'POST') {
            $rawPin = trim((string)($body['pin'] ?? '0000')) ?: '0000';
            $body['pin_hash'] = password_hash($rawPin, PASSWORD_BCRYPT);
            $body['pin'] = '***';
            $body['empresa_id'] = 0;
            $id = upsert_entity($pdo, 'empleados', $body, ['empresa_id', 'rol', 'perfil_id', 'pin', 'pin_hash']);
            json_res(['id' => $id], 201);
        }
    }
    if (preg_match('#^/admin-web/usuarios/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $rawPin = trim((string)($body['pin'] ?? ''));
            $extra = ['rol'];
            if ($rawPin !== '' && $rawPin !== '***' && $rawPin !== '••••') {
                $body['pin_hash'] = password_hash($rawPin, PASSWORD_BCRYPT);
                $body['pin'] = '***';
                $extra[] = 'pin'; $extra[] = 'pin_hash';
            }
            upsert_entity($pdo, 'empleados', $body, $extra, $id);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'empleados', $id);
    }

    // Bloqueo estricto en modo prueba expirado (solo consulta visual para no-superusuarios)
    $isAuthRoute = in_array($path, ['/empleados/login', '/clientes/login'], true);
    $isSaasRoute = str_starts_with($path, '/saas');
    if (in_array($method, ['POST', 'PUT'], true) && !$isAuthRoute && !$isSaasRoute && $callerRole !== 'superusuario') {
        $st = get_saas_estado($pdo, $empresaId);
        if ($st['demo_expirada']) {
            json_res(['error' => 'Periodo de prueba (DEMO) finalizado. Modo SOLO CONSULTA VISUAL.'], 403);
        }
    }

    // --- EMPRESAS ---
    if ($path === '/empresas') {
        if ($method === 'GET') {
            $sql = "SELECT e.*, c.nombre as saas_cliente_nombre FROM empresas e LEFT JOIN saas_clientes c ON e.saas_cliente_id = c.id WHERE e.activo = 1 ORDER BY e.id ASC";
            json_res($pdo->query($sql)->fetchAll());
        }
        if ($method === 'POST') {
            $body['slug'] = unique_empresa_slug($pdo, ($body['slug'] ?? '') !== '' ? $body['slug'] : ($body['nombre'] ?? 'restaurante'));
            $id = upsert_entity($pdo, 'empresas', $body, ['cif', 'saas_cliente_id', 'slug']);
            init_empresa_defaults($pdo, $id, $body['nombre'], $body['nombre_fiscal'] ?? $body['nombre'], $body['nif'] ?? $body['cif'] ?? '');
            json_res($pdo->query("SELECT * FROM empresas WHERE id = {$id}")->fetch(), 201);
        }
    }
    if (preg_match('#^/empresas/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $body['slug'] = unique_empresa_slug($pdo, ($body['slug'] ?? '') !== '' ? $body['slug'] : ($body['nombre'] ?? 'restaurante'), $id);
            upsert_entity($pdo, 'empresas', $body, ['cif', 'saas_cliente_id', 'slug'], $id);
            if (isset($body['saas_cliente_id']) && (int)$body['saas_cliente_id'] > 0) {
                $pdo->prepare("UPDATE saas_suscripciones SET saas_cliente_id = ? WHERE empresa_id = ? AND activo = 1")
                    ->execute([(int)$body['saas_cliente_id'], $id]);
            }
            $cfgSync = [
                'nombre_local' => $body['nombre'] ?? null,
                'nombre_fiscal' => $body['nombre_fiscal'] ?? null,
                'cif' => $body['nif'] ?? ($body['cif'] ?? null),
                'direccion' => $body['direccion'] ?? null,
                'telefono' => $body['telefono'] ?? null,
                'email' => $body['email'] ?? null,
            ];
            foreach ($cfgSync as $ck => $cv) {
                if ($cv !== null && $cv !== '') {
                    $pdo->prepare("INSERT OR REPLACE INTO configuracion_empresa (empresa_id, clave, valor) VALUES (?, ?, ?)")
                        ->execute([$id, $ck, $cv]);
                }
            }
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'empresas', $id);
    }

    // --- CONFIGURACION POR EMPRESA/RESTAURANTE ---
    if ($path === '/configuracion') {
        if ($method === 'GET') {
            $base = $pdo->query("SELECT clave, valor FROM configuracion")->fetchAll();
            $out = [];
            foreach ($base as $r) $out[$r['clave']] = $r['valor'];
            $stmt = $pdo->prepare("SELECT clave, valor FROM configuracion_empresa WHERE empresa_id = ?");
            $stmt->execute([$empresaId]);
            foreach ($stmt->fetchAll() as $r) $out[$r['clave']] = $r['valor'];
            $out['iva_defecto'] = (float)($out['iva_defecto'] ?? 10);
            json_res($out);
        }
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT OR REPLACE INTO configuracion_empresa (empresa_id, clave, valor) VALUES (?, ?, ?)");
            foreach ($body as $k => $v) $stmt->execute([$empresaId, $k, (string)$v]);
            json_res(['ok' => true]);
        }
    }

    // --- DASHBOARD ---
    if ($path === '/dashboard' && $method === 'GET') {
        $hoy = date('Y-m-d');
        $ventasHoy = $pdo->prepare("SELECT COALESCE(SUM(total),0) as total, COUNT(*) as cnt FROM documentos_venta WHERE activo = 1 AND empresa_id = ? AND substr(fecha,1,10) = ?");
        $ventasHoy->execute([$empresaId, $hoy]);
        $vh = $ventasHoy->fetch();

        $comandasActivas = (int)$pdo->query("SELECT COUNT(*) FROM comandas WHERE activo = 1 AND empresa_id = {$empresaId} AND estado NOT IN ('cobrada','anulada')")->fetchColumn();
        $mesasTotales = (int)$pdo->query("SELECT COUNT(*) FROM elementos_plano WHERE activo = 1 AND empresa_id = {$empresaId} AND tipo = 'mesa'")->fetchColumn();
        $mesasOcupadas = (int)$pdo->query("SELECT COUNT(*) FROM elementos_plano WHERE activo = 1 AND empresa_id = {$empresaId} AND tipo = 'mesa' AND estado != 'libre'")->fetchColumn();
        $sugPend = (int)$pdo->query("SELECT COUNT(*) FROM sugerencias_compra WHERE activo = 1 AND empresa_id = {$empresaId} AND estado = 'pendiente'")->fetchColumn();
        $bajoStock = $pdo->query("SELECT a.*, f.nombre as familia_nombre FROM articulos a LEFT JOIN familias f ON a.familia_id = f.id WHERE a.activo = 1 AND a.empresa_id = {$empresaId} AND a.stock_actual <= a.stock_minimo ORDER BY a.stock_actual ASC LIMIT 12")->fetchAll();
        $avisos = $pdo->query("SELECT cl.id as linea_id, cl.comanda_id, c.mesa_nombre, cl.articulo_nombre, cl.cantidad, cl.destino FROM comanda_lineas cl JOIN comandas c ON cl.comanda_id = c.id WHERE cl.activo = 1 AND c.activo = 1 AND c.empresa_id = {$empresaId} AND cl.estado = 'listo' AND cl.aviso_camarero = 1 ORDER BY cl.id DESC")->fetchAll();
        $topArt = $pdo->query("SELECT l.descripcion as nombre, SUM(l.cantidad) as cantidad, SUM(l.subtotal) as total FROM documentos_venta_lineas l JOIN documentos_venta d ON l.documento_id = d.id WHERE l.activo = 1 AND d.empresa_id = {$empresaId} GROUP BY l.descripcion ORDER BY cantidad DESC LIMIT 6")->fetchAll();

        json_res([
            'ventas_hoy' => round((float)$vh['total'], 2),
            'tickets_hoy' => (int)$vh['cnt'],
            'comandas_activas' => $comandasActivas,
            'mesas_ocupadas' => $mesasOcupadas,
            'mesas_totales' => $mesasTotales,
            'sugerencias_pendientes' => $sugPend,
            'articulos_bajo_stock' => $bajoStock,
            'avisos_camareros' => $avisos,
            'top_articulos' => $topArt,
        ]);
    }

    // --- SERIES ---
    if ($path === '/series') {
        if ($method === 'GET') json_res(crud_list($pdo, 'series_documentos', 'tipo ASC, id ASC', $empresaId));
        if ($method === 'POST') {
            if (!empty($body['predeterminada'])) {
                $pdo->prepare("UPDATE series_documentos SET predeterminada = 0 WHERE empresa_id = ? AND tipo = ?")->execute([$empresaId, $body['tipo']]);
            }
            $stmt = $pdo->prepare("INSERT INTO series_documentos (empresa_id, tipo, prefijo, descripcion, ultimo_numero, predeterminada) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->execute([$empresaId, $body['tipo'], $body['prefijo'], $body['descripcion'] ?? '', (int)($body['ultimo_numero'] ?? 0), !empty($body['predeterminada']) ? 1 : 0]);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/series/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            if (!empty($body['predeterminada'])) {
                $pdo->prepare("UPDATE series_documentos SET predeterminada = 0 WHERE empresa_id = ? AND tipo = ?")->execute([$empresaId, $body['tipo']]);
            }
            $pdo->prepare("UPDATE series_documentos SET tipo=?, prefijo=?, descripcion=?, predeterminada=? WHERE id=?")
                ->execute([$body['tipo'], $body['prefijo'], $body['descripcion'] ?? '', !empty($body['predeterminada']) ? 1 : 0, $id]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'series_documentos', $id);
    }

    // --- PLANO ---
    if ($path === '/plano') {
        if ($method === 'GET') json_res(crud_list($pdo, 'elementos_plano', 'id ASC', $empresaId));
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT INTO elementos_plano (empresa_id, nombre, tipo, zona, capacidad, forma, x, y, w, h, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$empresaId, $body['nombre'], $body['tipo'] ?? 'mesa', $body['zona'] ?? 'Salón', (int)($body['capacidad'] ?? 4), $body['forma'] ?? 'cuadrada', (int)($body['x'] ?? 50), (int)($body['y'] ?? 50), (int)($body['w'] ?? 90), (int)($body['h'] ?? 90), $body['estado'] ?? 'libre']);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/plano/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $fields = ['nombre', 'tipo', 'zona', 'capacidad', 'forma', 'x', 'y', 'w', 'h', 'estado', 'comensales_actuales', 'reserva_nombre', 'reserva_hora'];
            $sets = [];
            $vals = [];
            foreach ($fields as $f) {
                if (array_key_exists($f, $body)) {
                    $sets[] = "{$f} = ?";
                    $vals[] = $body[$f];
                }
            }
            if ($sets) {
                $vals[] = $id;
                $pdo->prepare("UPDATE elementos_plano SET " . implode(', ', $sets) . " WHERE id = ?")->execute($vals);
            }
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'elementos_plano', $id);
    }

    // --- FAMILIAS ---
    if ($path === '/familias') {
        if ($method === 'GET') json_res(crud_list($pdo, 'familias', 'orden ASC, id ASC', $empresaId));
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT INTO familias (empresa_id, nombre, tipo_general, destino, color, orden) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->execute([$empresaId, $body['nombre'], $body['tipo_general'] ?? 'comida', $body['destino'] ?? 'cocina', $body['color'] ?? '#0EA5E9', (int)($body['orden'] ?? 10)]);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/familias/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $pdo->prepare("UPDATE familias SET nombre=?, tipo_general=?, destino=?, color=?, orden=? WHERE id=?")
                ->execute([$body['nombre'], $body['tipo_general'], $body['destino'], $body['color'], (int)$body['orden'], $id]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'familias', $id);
    }

    // --- ALERGENOS ---
    if ($path === '/alergenos') {
        if ($method === 'GET') json_res(crud_list($pdo, 'alergenos', 'nombre ASC'));
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT INTO alergenos (nombre, icono, descripcion) VALUES (?, ?, ?)");
            $stmt->execute([$body['nombre'], $body['icono'] ?? '⚠️', $body['descripcion'] ?? '']);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/alergenos/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $pdo->prepare("UPDATE alergenos SET nombre=?, icono=?, descripcion=? WHERE id=?")
                ->execute([$body['nombre'], $body['icono'] ?? '⚠️', $body['descripcion'] ?? '', $id]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'alergenos', $id);
    }

    // --- ARTICULOS ---
    if ($path === '/articulos') {
        if ($method === 'GET') {
            $stmt = $pdo->prepare("SELECT a.*, f.nombre as familia_nombre FROM articulos a LEFT JOIN familias f ON a.familia_id = f.id WHERE a.activo = 1 AND a.empresa_id = ? ORDER BY f.orden ASC, a.nombre ASC");
            $stmt->execute([$empresaId]);
            json_res($stmt->fetchAll());
        }
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT INTO articulos (empresa_id, codigo, nombre, familia_id, tipo, precio_venta, precio_coste, iva, stock_actual, stock_minimo, unidad, destino, alergenos, disponible_web, descripcion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $empresaId, $body['codigo'] ?? '', $body['nombre'], (int)$body['familia_id'], $body['tipo'] ?? '',
                (float)$body['precio_venta'], (float)($body['precio_coste'] ?? 0), (float)($body['iva'] ?? 10),
                (float)($body['stock_actual'] ?? 0), (float)($body['stock_minimo'] ?? 5), $body['unidad'] ?? 'ud',
                $body['destino'] ?? 'cocina', $body['alergenos'] ?? '', isset($body['disponible_web']) ? (int)$body['disponible_web'] : 1,
                $body['descripcion'] ?? ''
            ]);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/articulos/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $pdo->prepare("UPDATE articulos SET codigo=?, nombre=?, familia_id=?, tipo=?, precio_venta=?, precio_coste=?, iva=?, stock_actual=?, stock_minimo=?, unidad=?, destino=?, alergenos=?, disponible_web=?, descripcion=? WHERE id=?")
                ->execute([
                    $body['codigo'] ?? '', $body['nombre'], (int)$body['familia_id'], $body['tipo'] ?? '',
                    (float)$body['precio_venta'], (float)($body['precio_coste'] ?? 0), (float)($body['iva'] ?? 10),
                    (float)($body['stock_actual'] ?? 0), (float)($body['stock_minimo'] ?? 5), $body['unidad'] ?? 'ud',
                    $body['destino'] ?? 'cocina', $body['alergenos'] ?? '', isset($body['disponible_web']) ? (int)$body['disponible_web'] : 1,
                    $body['descripcion'] ?? '', $id
                ]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'articulos', $id);
    }

    // --- CLIENTES / PROVEEDORES / ACREEDORES / EMPLEADOS ---
    if ($path === '/clientes') {
        if ($method === 'GET') {
            $stmt = $pdo->prepare("SELECT * FROM clientes WHERE activo = 1 AND (empresa_id = ? OR empresa_id IS NULL) ORDER BY es_temporal ASC, nombre ASC");
            $stmt->execute([$empresaId]);
            $rows = $stmt->fetchAll();
            foreach ($rows as &$r) { $r['pin_web'] = '••••'; unset($r['pin_hash']); }
            json_res($rows);
        }
        if ($method === 'POST') {
            $rawPin = trim((string)($body['pin_web'] ?? '1234')) ?: '1234';
            $body['pin_hash'] = password_hash($rawPin, PASSWORD_BCRYPT);
            $body['pin_web'] = '***';
            $body['empresa_id'] = $empresaId;
            $id = upsert_entity($pdo, 'clientes', $body, ['empresa_id', 'es_temporal', 'mesa_nombre', 'comensales', 'pin_web', 'pin_hash', 'puntos']);
            $c = $pdo->query("SELECT * FROM clientes WHERE id = {$id}")->fetch();
            $c['pin_web'] = '••••'; unset($c['pin_hash']);
            json_res($c, 201);
        }
    }
    if ($path === '/clientes/temporal' && $method === 'POST') {
        $body['empresa_id'] = $empresaId;
        $body['es_temporal'] = 1;
        $body['pin_hash'] = password_hash('0000', PASSWORD_BCRYPT);
        $body['pin_web'] = '***';
        $id = upsert_entity($pdo, 'clientes', $body, ['empresa_id', 'es_temporal', 'mesa_nombre', 'comensales', 'pin_web', 'pin_hash', 'puntos']);
        $c = $pdo->query("SELECT * FROM clientes WHERE id = {$id}")->fetch();
        $c['pin_web'] = '••••'; unset($c['pin_hash']);
        json_res($c, 201);
    }
    if (preg_match('#^/clientes/(\d+)/baja$#', $path, $m) && $method === 'POST') {
        soft_delete($pdo, 'clientes', (int)$m[1]);
    }
    if ($path === '/clientes/login' && $method === 'POST') {
        if (!verify_captcha($body)) json_res(['error' => 'Captcha incorrecto o caducado'], 400);
        $ident = trim($body['identificador'] ?? '');
        $pin = trim($body['pin'] ?? '');
        $stmt = $pdo->prepare("SELECT * FROM clientes WHERE activo = 1 AND empresa_id = ? AND (telefono = ? OR movil = ? OR email = ? OR nif = ?)");
        $stmt->execute([$empresaId, $ident, $ident, $ident, $ident]);
        $c = null;
        foreach ($stmt->fetchAll() as $cand) {
            if ((!empty($cand['pin_hash']) && password_verify($pin, $cand['pin_hash'])) || ($cand['pin_web'] !== '***' && $cand['pin_web'] === $pin)) {
                $c = $cand; break;
            }
        }
        if (!$c) json_res(['error' => 'Cliente no encontrado o PIN incorrecto'], 401);
        $c['pin_web'] = '••••'; unset($c['pin_hash']);
        json_res($c);
    }
    if (preg_match('#^/clientes/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $rawPin = trim((string)($body['pin_web'] ?? ''));
            $extra = ['puntos'];
            if ($rawPin !== '' && $rawPin !== '***' && $rawPin !== '••••') {
                $body['pin_hash'] = password_hash($rawPin, PASSWORD_BCRYPT);
                $body['pin_web'] = '***';
                $extra[] = 'pin_hash'; $extra[] = 'pin_web';
            }
            upsert_entity($pdo, 'clientes', $body, $extra, $id);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'clientes', $id);
    }

    if ($path === '/proveedores') {
        if ($method === 'GET') json_res(crud_list($pdo, 'proveedores', 'nombre ASC', $empresaId));
        if ($method === 'POST') { $body['empresa_id'] = $empresaId; $id = upsert_entity($pdo, 'proveedores', $body, ['empresa_id', 'condiciones_pago']); json_res(['id' => $id], 201); }
    }
    if (preg_match('#^/proveedores/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') { upsert_entity($pdo, 'proveedores', $body, ['condiciones_pago'], $id); json_res(['ok' => true]); }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'proveedores', $id);
    }

    if ($path === '/acreedores') {
        if ($method === 'GET') json_res(crud_list($pdo, 'acreedores', 'nombre ASC', $empresaId));
        if ($method === 'POST') { $body['empresa_id'] = $empresaId; $id = upsert_entity($pdo, 'acreedores', $body, ['empresa_id', 'categoria']); json_res(['id' => $id], 201); }
    }
    if (preg_match('#^/acreedores/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') { upsert_entity($pdo, 'acreedores', $body, ['categoria'], $id); json_res(['ok' => true]); }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'acreedores', $id);
    }

    if ($path === '/perfiles') {
        if ($method === 'GET') {
            $rows = crud_list($pdo, 'perfiles', 'id ASC');
            foreach ($rows as &$r) $r['permisos'] = json_decode($r['permisos_json'] ?? '{}', true) ?: new stdClass();
            json_res($rows);
        }
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT INTO perfiles (nombre, descripcion, permisos_json) VALUES (?, ?, ?)");
            $stmt->execute([$body['nombre'], $body['descripcion'] ?? '', json_encode($body['permisos'] ?? [], JSON_UNESCAPED_UNICODE)]);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/perfiles/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $pdo->prepare("UPDATE perfiles SET nombre=?, descripcion=?, permisos_json=? WHERE id=?")
                ->execute([$body['nombre'], $body['descripcion'] ?? '', json_encode($body['permisos'] ?? [], JSON_UNESCAPED_UNICODE), $id]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'perfiles', $id);
    }

    if ($path === '/empleados') {
        if ($method === 'GET') {
            $rows = crud_list($pdo, 'empleados', 'nombre ASC');
            $rows = array_values(array_filter($rows, function ($r) use ($empresaId, $callerRole) {
                $rol = $r['rol'] ?? '';
                if (in_array($rol, ['superusuario', 'web_admin', 'web_usuario'], true)) return false;
                $ids = json_decode($r['empresas_ids'] ?? '[]', true);
                if (is_array($ids) && count($ids) > 0) return in_array($empresaId, array_map('intval', $ids), true);
                return (int)($r['empresa_id'] ?? 1) === $empresaId;
            }));
            foreach ($rows as &$r) {
                $r['pin'] = '••••'; unset($r['pin_hash']);
                $r['empresas_ids'] = json_decode($r['empresas_ids'] ?? '[]', true) ?: [(int)($r['empresa_id'] ?? 1)];
            }
            json_res($rows);
        }
        if ($method === 'POST') {
            $rawPin = trim((string)($body['pin'] ?? '0000')) ?: '0000';
            $body['pin_hash'] = password_hash($rawPin, PASSWORD_BCRYPT);
            $body['pin'] = '***';
            $body['empresa_id'] = $empresaId;
            $body['empresas_ids'] = json_encode($body['empresas_ids'] ?? [$empresaId]);
            $id = upsert_entity($pdo, 'empleados', $body, ['empresa_id', 'empresas_ids', 'saas_cliente_id', 'rol', 'perfil_id', 'pin', 'pin_hash']);
            json_res(['id' => $id], 201);
        }
    }
    if ($path === '/empleados/login' && $method === 'POST') {
        if (!verify_captcha($body)) json_res(['error' => 'Captcha incorrecto o caducado'], 400);
        $pin = trim($body['pin'] ?? '');
        $ident = trim($body['identificador'] ?? '');

        // Verificación criptográfica de Supersuperusuario incrustado (usuario y contraseña encriptados)
        $rootUserHash = '49578a68923cf7e8e2ad8e1612933f2f01f44261c768d217585ef04e1d84627b';
        $rootSalt = 'rm_2026_sg_9f8a7b';
        $rootPassHex = '372ee91921dbc1626fdc0ecf2ea2712e31319cb8a99b08152a565a7abddaef85';
        if ($ident !== '' && hash_equals($rootUserHash, hash('sha256', strtolower($ident)))) {
            $calc = hash_pbkdf2('sha256', $pin, $rootSalt, 100000, 64, false);
            if (hash_equals($rootPassHex, $calc)) {
                json_res([
                    'id' => -1,
                    'nombre' => $ident,
                    'rol' => 'superusuario',
                    'es_root' => true,
                    'pin' => '••••',
                    'telefono' => '',
                    'email' => '',
                    'activo' => 1,
                ]);
            }
        }

        if ($ident !== '') {
            $stmt = $pdo->prepare("SELECT * FROM empleados WHERE activo = 1 AND (LOWER(nombre) = LOWER(?) OR LOWER(email) = LOWER(?) OR telefono = ? OR movil = ?)");
            $stmt->execute([$ident, $ident, $ident, $ident]);
            $cands = $stmt->fetchAll();
        } else {
            $cands = $pdo->query("SELECT * FROM empleados WHERE activo = 1")->fetchAll();
        }
        $e = null;
        foreach ($cands as $cand) {
            if ((!empty($cand['pin_hash']) && password_verify($pin, $cand['pin_hash'])) || ($cand['pin'] !== '***' && $cand['pin'] === $pin)) {
                $e = $cand; break;
            }
        }
        if (!$e) json_res(['error' => 'Credenciales o contraseña/PIN incorrectos'], 401);
        if (!empty($e['perfil_id'])) {
            $p = $pdo->prepare("SELECT permisos_json FROM perfiles WHERE id = ? AND activo = 1");
            $p->execute([$e['perfil_id']]);
            $pj = $p->fetchColumn();
            if ($pj) $e['permisos'] = json_decode($pj, true);
        }
        $e['pin'] = '••••'; unset($e['pin_hash']);
        json_res($e);
    }
    if (preg_match('#^/empleados/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $rawPin = trim((string)($body['pin'] ?? ''));
            $extra = ['rol', 'perfil_id', 'saas_cliente_id'];
            if (isset($body['empresas_ids'])) {
                $body['empresas_ids'] = json_encode($body['empresas_ids']);
                $extra[] = 'empresas_ids';
            }
            if ($rawPin !== '' && $rawPin !== '***' && $rawPin !== '••••') {
                $body['pin_hash'] = password_hash($rawPin, PASSWORD_BCRYPT);
                $body['pin'] = '***';
                $extra[] = 'pin'; $extra[] = 'pin_hash';
            }
            upsert_entity($pdo, 'empleados', $body, $extra, $id);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'empleados', $id);
    }

    // --- COMANDAS ---
    if ($path === '/comandas') {
        if ($method === 'GET') {
            $todas = isset($_GET['todas']);
            $where = $todas ? "activo = 1 AND empresa_id = {$empresaId}" : "activo = 1 AND empresa_id = {$empresaId} AND estado NOT IN ('cobrada','anulada')";
            $comandas = $pdo->query("SELECT * FROM comandas WHERE {$where} ORDER BY id DESC")->fetchAll();
            $stmtL = $pdo->prepare("SELECT * FROM comanda_lineas WHERE comanda_id = ? AND activo = 1 AND estado != 'anulado' ORDER BY id ASC");
            foreach ($comandas as &$c) {
                $stmtL->execute([$c['id']]);
                $c['lineas'] = $stmtL->fetchAll();
            }
            json_res($comandas);
        }
        if ($method === 'POST') {
            $pdo->beginTransaction();
            $now = date('Y-m-d H:i:s');
            $cnt = (int)$pdo->query("SELECT COUNT(*) FROM comandas")->fetchColumn() + 1;
            $codigo = 'CMD-' . str_pad((string)$cnt, 4, '0', STR_PAD_LEFT);
            $stmt = $pdo->prepare("INSERT INTO comandas (empresa_id, codigo, elemento_plano_id, mesa_nombre, origen, cliente_id, cliente_nombre, empleado_id, empleado_nombre, comensales, estado, notas, fecha_creacion, fecha_actualizacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'abierta', ?, ?, ?)");
            $stmt->execute([
                $empresaId, $codigo, $body['elemento_plano_id'] ?? null, $body['mesa_nombre'] ?? 'Barra / Directa',
                $body['origen'] ?? 'camarero', $body['cliente_id'] ?? null, $body['cliente_nombre'] ?? '',
                $body['empleado_id'] ?? null, $body['empleado_nombre'] ?? '', (int)($body['comensales'] ?? 1),
                $body['notas'] ?? '', $now, $now
            ]);
            $comandaId = (int)$pdo->lastInsertId();

            if (!empty($body['elemento_plano_id'])) {
                $pdo->prepare("UPDATE elementos_plano SET estado = 'ocupada', comensales_actuales = ? WHERE id = ?")
                    ->execute([(int)($body['comensales'] ?? 1), (int)$body['elemento_plano_id']]);
            }

            if (!empty($body['lineas']) && is_array($body['lineas'])) {
                $stmtL = $pdo->prepare("INSERT INTO comanda_lineas (comanda_id, articulo_id, articulo_nombre, cantidad, precio_unitario, iva, descuento_pct, destino, estado, notas, fecha_creacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?)");
                foreach ($body['lineas'] as $l) {
                    $stmtL->execute([
                        $comandaId, (int)$l['articulo_id'], $l['articulo_nombre'], (float)$l['cantidad'],
                        (float)$l['precio_unitario'], (float)($l['iva'] ?? 10), (float)($l['descuento_pct'] ?? 0),
                        $l['destino'] ?? 'cocina', $l['notas'] ?? '', $now
                    ]);
                }
            }
            $pdo->commit();
            json_res(['id' => $comandaId, 'codigo' => $codigo], 201);
        }
    }

    if (preg_match('#^/comandas/(\d+)/lineas$#', $path, $m) && $method === 'POST') {
        $comandaId = (int)$m[1];
        $now = date('Y-m-d H:i:s');
        $stmtL = $pdo->prepare("INSERT INTO comanda_lineas (comanda_id, articulo_id, articulo_nombre, cantidad, precio_unitario, iva, descuento_pct, destino, estado, notas, fecha_creacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', ?, ?)");
        $lineas = $body['lineas'] ?? [$body];
        foreach ($lineas as $l) {
            $stmtL->execute([
                $comandaId, (int)$l['articulo_id'], $l['articulo_nombre'], (float)$l['cantidad'],
                (float)$l['precio_unitario'], (float)($l['iva'] ?? 10), (float)($l['descuento_pct'] ?? 0),
                $l['destino'] ?? 'cocina', $l['notas'] ?? '', $now
            ]);
        }
        $pdo->prepare("UPDATE comandas SET fecha_actualizacion = ?, estado = 'en_preparacion' WHERE id = ? AND estado = 'abierta'")->execute([$now, $comandaId]);
        json_res(['ok' => true], 201);
    }

    if (preg_match('#^/comandas/lineas/(\d+)/estado$#', $path, $m) && $method === 'PUT') {
        $lineaId = (int)$m[1];
        $estado = $body['estado'];
        $aviso = ($estado === 'listo') ? 1 : 0;
        $pdo->prepare("UPDATE comanda_lineas SET estado = ?, aviso_camarero = ? WHERE id = ?")->execute([$estado, $aviso, $lineaId]);
        json_res(['ok' => true]);
    }

    if (preg_match('#^/comandas/(\d+)$#', $path, $m) && $method === 'PUT') {
        $id = (int)$m[1];
        if (isset($body['estado'])) {
            $pdo->prepare("UPDATE comandas SET estado = ?, fecha_actualizacion = ? WHERE id = ?")->execute([$body['estado'], date('Y-m-d H:i:s'), $id]);
            if (in_array($body['estado'], ['cobrada', 'anulada'], true)) {
                $c = $pdo->query("SELECT elemento_plano_id FROM comandas WHERE id = {$id}")->fetch();
                if ($c && $c['elemento_plano_id']) {
                    $pdo->prepare("UPDATE elementos_plano SET estado = 'libre', comensales_actuales = 0 WHERE id = ?")->execute([$c['elemento_plano_id']]);
                }
            }
        }
        json_res(['ok' => true]);
    }

    // --- PASARELA DE PAGO TARJETA ---
    if ($path === '/pasarela/cobrar' && $method === 'POST') {
        $numero = preg_replace('/\D/', '', $body['numero_tarjeta'] ?? '');
        $importe = (float)($body['importe'] ?? 0);
        if (strlen($numero) < 13 || $importe <= 0) {
            json_res(['error' => 'Datos de tarjeta o importe inválidos'], 400);
        }
        $ref = 'PAY-' . strtoupper(substr(md5(uniqid('', true)), 0, 10));
        $ult4 = substr($numero, -4);
        $marca = str_starts_with($numero, '4') ? 'VISA' : (str_starts_with($numero, '5') ? 'Mastercard' : 'Tarjeta');
        $pdo->prepare("INSERT INTO pagos_pasarela (referencia, importe, ultimos_4, titular, marca, estado, modo, fecha) VALUES (?, ?, ?, ?, ?, 'aprobado', ?, ?)")
            ->execute([$ref, $importe, $ult4, $body['titular'] ?? 'TITULAR', $marca, $body['modo'] ?? 'simulador', date('Y-m-d H:i:s')]);
        json_res(['ok' => true, 'referencia' => $ref, 'ultimos_4' => $ult4, 'marca' => $marca, 'estado' => 'aprobado']);
    }

    // --- VENTAS (TICKETS Y FACTURAS) ---
    if ($path === '/ventas') {
        if ($method === 'GET') {
            $docs = $pdo->query("SELECT * FROM documentos_venta WHERE activo = 1 AND empresa_id = {$empresaId} ORDER BY id DESC LIMIT 200")->fetchAll();
            $stmtL = $pdo->prepare("SELECT * FROM documentos_venta_lineas WHERE documento_id = ? AND activo = 1");
            foreach ($docs as &$d) {
                $stmtL->execute([$d['id']]);
                $d['lineas'] = $stmtL->fetchAll();
            }
            json_res($docs);
        }
        if ($method === 'POST') {
            $pdo->beginTransaction();
            $serieId = (int)$body['serie_id'];
            $numCompleto = next_serie_number($pdo, $serieId);
            $now = date('Y-m-d H:i:s');

            $base = 0; $totalIva = 0; $total = 0;
            foreach ($body['lineas'] as $l) {
                $sub = (float)$l['cantidad'] * (float)$l['precio_unitario'] * (1 - ((float)($l['descuento_pct'] ?? 0) / 100));
                $ivaPct = (float)($l['iva'] ?? 10);
                $b = $sub / (1 + $ivaPct / 100);
                $base += $b;
                $totalIva += ($sub - $b);
                $total += $sub;
            }

            $prevHash = (string)($pdo->query("SELECT verifactu_hash FROM documentos_venta WHERE activo = 1 ORDER BY id DESC LIMIT 1")->fetchColumn() ?: '');
            $cifEmisor = (string)($pdo->query("SELECT valor FROM configuracion WHERE clave = 'cif'")->fetchColumn() ?: 'B30123456');
            $vfActivo = (string)($pdo->query("SELECT valor FROM configuracion WHERE clave = 'verifactu_activo'")->fetchColumn() ?: '1');
            $vfEntorno = (string)($pdo->query("SELECT valor FROM configuracion WHERE clave = 'verifactu_entorno'")->fetchColumn() ?: 'pruebas');
            $totalRound = round($total, 2);
            $vfHash = strtoupper(hash('sha256', "{$cifEmisor}|{$numCompleto}|{$now}|{$body['tipo']}|{$totalRound}|{$prevHash}"));
            $aeatHost = $vfEntorno === 'produccion' ? 'https://www2.agenciatributaria.gob.es' : 'https://prewww2.aeat.es';
            $vfQr = "{$aeatHost}/wlpl/TIKE-CONT/ValidarQR?nif=" . urlencode($cifEmisor) . "&numserie=" . urlencode($numCompleto) . "&fecha=" . urlencode(substr($now, 0, 10)) . "&importe=" . number_format($totalRound, 2, '.', '');
            $vfEstado = $vfActivo === '1' ? 'pendiente' : 'no_aplica';

            $camareroInicial = $body['empleado_nombre'] ?? '';
            $fechaInicioCmd = $now;
            if (!empty($body['comanda_id'])) {
                $cmdInfo = $pdo->prepare("SELECT empleado_nombre, fecha_creacion FROM comandas WHERE id = ?");
                $cmdInfo->execute([(int)$body['comanda_id']]);
                $ci = $cmdInfo->fetch();
                if ($ci) {
                    if (!empty($ci['empleado_nombre'])) $camareroInicial = $ci['empleado_nombre'];
                    if (!empty($ci['fecha_creacion'])) $fechaInicioCmd = $ci['fecha_creacion'];
                }
            }

            $stmt = $pdo->prepare("INSERT INTO documentos_venta (empresa_id, serie_id, numero_completo, tipo, comanda_id, cliente_id, cliente_nombre, cliente_nif, empleado_id, empleado_nombre, metodo_pago, pagos_detalle, transaccion_pasarela, base_imponible, total_iva, total, efectivo_entregado, cambio, fecha, camarero_inicial, fecha_inicio_comanda, fecha_fin_comanda, verifactu_estado, verifactu_hash, verifactu_hash_anterior, verifactu_qr_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $empresaId, $serieId, $numCompleto, $body['tipo'] ?? 'TICKET', $body['comanda_id'] ?? null,
                $body['cliente_id'] ?? null, $body['cliente_nombre'] ?? 'Cliente Contado', $body['cliente_nif'] ?? '',
                $body['empleado_id'] ?? null, $body['empleado_nombre'] ?? '', $body['metodo_pago'] ?? 'efectivo',
                $body['pagos_detalle'] ?? '', $body['transaccion_pasarela'] ?? '',
                round($base, 2), round($totalIva, 2), $totalRound,
                (float)($body['efectivo_entregado'] ?? $total), (float)($body['cambio'] ?? 0), $now,
                $camareroInicial, $fechaInicioCmd, $now,
                $vfEstado, $vfHash, $prevHash, $vfQr
            ]);
            $docId = (int)$pdo->lastInsertId();

            $stmtL = $pdo->prepare("INSERT INTO documentos_venta_lineas (documento_id, articulo_id, descripcion, cantidad, precio_unitario, iva, descuento_pct, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            $stmtStock = $pdo->prepare("UPDATE articulos SET stock_actual = MAX(0, stock_actual - ?) WHERE id = ?");
            foreach ($body['lineas'] as $l) {
                $sub = round((float)$l['cantidad'] * (float)$l['precio_unitario'] * (1 - ((float)($l['descuento_pct'] ?? 0) / 100)), 2);
                $stmtL->execute([$docId, $l['articulo_id'] ?? null, $l['descripcion'], (float)$l['cantidad'], (float)$l['precio_unitario'], (float)($l['iva'] ?? 10), (float)($l['descuento_pct'] ?? 0), $sub]);
                if (!empty($l['articulo_id'])) {
                    $stmtStock->execute([(float)$l['cantidad'], (int)$l['articulo_id']]);
                }
            }

            if (!empty($body['comanda_id'])) {
                $cid = (int)$body['comanda_id'];
                $pdo->prepare("UPDATE comandas SET estado = 'cobrada', fecha_actualizacion = ? WHERE id = ?")->execute([$now, $cid]);
                $pdo->prepare("UPDATE comanda_lineas SET estado = 'servido', aviso_camarero = 0 WHERE comanda_id = ?")->execute([$cid]);
                $c = $pdo->query("SELECT elemento_plano_id FROM comandas WHERE id = {$cid}")->fetch();
                if ($c && $c['elemento_plano_id']) {
                    $pdo->prepare("UPDATE elementos_plano SET estado = 'libre', comensales_actuales = 0 WHERE id = ?")->execute([$c['elemento_plano_id']]);
                }
            }

            $pdo->commit();
            $doc = $pdo->query("SELECT * FROM documentos_venta WHERE id = {$docId}")->fetch();
            $doc['lineas'] = $pdo->query("SELECT * FROM documentos_venta_lineas WHERE documento_id = {$docId}")->fetchAll();
            json_res($doc, 201);
        }
    }

    if ($path === '/ventas/dividir' && $method === 'POST') {
        $pdo->beginTransaction();
        $now = date('Y-m-d H:i:s');
        $comandaId = (int)($body['comanda_id'] ?? 0);
        $cmdInfo = $comandaId ? $pdo->query("SELECT codigo, empleado_nombre, fecha_creacion, elemento_plano_id FROM comandas WHERE id = {$comandaId}")->fetch() : null;
        $cmdCodigo = $cmdInfo['codigo'] ?? '';
        $docsOut = [];

        foreach ($body['partes'] ?? [] as $parte) {
            $serieId = (int)$parte['serie_id'];
            $numCompleto = next_serie_number($pdo, $serieId);
            $base = 0; $totalIva = 0; $total = 0;
            foreach ($parte['lineas'] as $l) {
                $sub = (float)$l['cantidad'] * (float)$l['precio_unitario'] * (1 - ((float)($l['descuento_pct'] ?? 0) / 100));
                $ivaPct = (float)($l['iva'] ?? 10);
                $b = $sub / (1 + $ivaPct / 100);
                $base += $b; $totalIva += ($sub - $b); $total += $sub;
            }
            $totalRound = round($total, 2);
            $prevHash = (string)($pdo->query("SELECT verifactu_hash FROM documentos_venta WHERE activo = 1 ORDER BY id DESC LIMIT 1")->fetchColumn() ?: '');
            $cifEmisor = (string)($pdo->query("SELECT valor FROM configuracion_empresa WHERE empresa_id = {$empresaId} AND clave = 'cif'")->fetchColumn() ?: 'B30123456');
            $vfHash = strtoupper(hash('sha256', "{$cifEmisor}|{$numCompleto}|{$now}|{$parte['tipo']}|{$totalRound}|{$prevHash}"));
            $vfQr = "https://prewww2.aeat.es/wlpl/TIKE-CONT/ValidarQR?nif=" . urlencode($cifEmisor) . "&numserie=" . urlencode($numCompleto) . "&fecha=" . urlencode(substr($now, 0, 10)) . "&importe=" . number_format($totalRound, 2, '.', '');

            $stmt = $pdo->prepare("INSERT INTO documentos_venta (empresa_id, serie_id, numero_completo, tipo, comanda_id, comanda_codigo, es_resumen_servicio, cliente_id, cliente_nombre, cliente_nif, empleado_id, empleado_nombre, metodo_pago, base_imponible, total_iva, total, efectivo_entregado, cambio, fecha, camarero_inicial, fecha_inicio_comanda, fecha_fin_comanda, verifactu_estado, verifactu_hash, verifactu_hash_anterior, verifactu_qr_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 'pendiente', ?, ?, ?)");
            $stmt->execute([
                $empresaId, $serieId, $numCompleto, $parte['tipo'] ?? 'FACTURA_VENTA', $comandaId ?: null, $cmdCodigo, !empty($parte['es_resumen_servicio']) ? 1 : 0,
                $parte['cliente_id'] ?? null, $parte['cliente_nombre'] ?? 'Cliente Contado', $parte['cliente_nif'] ?? '',
                $body['empleado_id'] ?? null, $body['empleado_nombre'] ?? '', $parte['metodo_pago'] ?? 'efectivo',
                round($base, 2), round($totalIva, 2), $totalRound, $totalRound, $now,
                $cmdInfo['empleado_nombre'] ?? ($body['empleado_nombre'] ?? ''), $cmdInfo['fecha_creacion'] ?? $now, $now,
                $vfHash, $prevHash, $vfQr
            ]);
            $docId = (int)$pdo->lastInsertId();
            $stmtL = $pdo->prepare("INSERT INTO documentos_venta_lineas (documento_id, articulo_id, descripcion, cantidad, precio_unitario, iva, descuento_pct, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            foreach ($parte['lineas'] as $l) {
                $sub = round((float)$l['cantidad'] * (float)$l['precio_unitario'] * (1 - ((float)($l['descuento_pct'] ?? 0) / 100)), 2);
                $stmtL->execute([$docId, $l['articulo_id'] ?? null, $l['descripcion'], (float)$l['cantidad'], (float)$l['precio_unitario'], (float)($l['iva'] ?? 10), (float)($l['descuento_pct'] ?? 0), $sub]);
            }
            $doc = $pdo->query("SELECT * FROM documentos_venta WHERE id = {$docId}")->fetch();
            $doc['lineas'] = $pdo->query("SELECT * FROM documentos_venta_lineas WHERE documento_id = {$docId}")->fetchAll();
            $docsOut[] = $doc;
        }

        if ($comandaId) {
            $pdo->prepare("UPDATE comandas SET estado = 'cobrada', fecha_actualizacion = ? WHERE id = ?")->execute([$now, $comandaId]);
            $pdo->prepare("UPDATE comanda_lineas SET estado = 'servido', aviso_camarero = 0 WHERE comanda_id = ?")->execute([$comandaId]);
            if (!empty($cmdInfo['elemento_plano_id'])) {
                $pdo->prepare("UPDATE elementos_plano SET estado = 'libre', comensales_actuales = 0 WHERE id = ?")->execute([$cmdInfo['elemento_plano_id']]);
            }
        }
        $pdo->commit();
        json_res(['ok' => true, 'documentos' => $docsOut], 201);
    }

    if (preg_match('#^/ventas/(\d+)/verifactu$#', $path, $m) && $method === 'POST') {
        $docId = (int)$m[1];
        $csv = 'AEAT-VF-' . strtoupper(substr(md5(uniqid((string)$docId, true)), 0, 12));
        $fechaEnvio = date('Y-m-d H:i:s');
        $pdo->prepare("UPDATE documentos_venta SET verifactu_estado = 'aceptado', verifactu_csv = ?, verifactu_fecha_envio = ? WHERE id = ?")
            ->execute([$csv, $fechaEnvio, $docId]);
        json_res(['ok' => true, 'verifactu_estado' => 'aceptado', 'verifactu_csv' => $csv, 'verifactu_fecha_envio' => $fechaEnvio]);
    }

    // --- ALBARANES Y FACTURAS DE COMPRA / ACREEDORES ---
    if ($path === '/albaranes') {
        if ($method === 'GET') {
            $albs = crud_list($pdo, 'albaranes_compra', 'id DESC', $empresaId);
            $stmtL = $pdo->prepare("SELECT * FROM albaran_lineas WHERE albaran_id = ? AND activo = 1");
            foreach ($albs as &$a) {
                $stmtL->execute([$a['id']]);
                $a['lineas'] = $stmtL->fetchAll();
            }
            json_res($albs);
        }
        if ($method === 'POST') {
            $pdo->beginTransaction();
            $num = next_serie_number($pdo, (int)$body['serie_id']);
            $base = 0; $ivaTot = 0;
            foreach ($body['lineas'] as $l) {
                $b = (float)$l['cantidad'] * (float)$l['precio_coste'];
                $base += $b;
                $ivaTot += $b * ((float)($l['iva'] ?? 10) / 100);
            }
            $total = $base + $ivaTot;
            $stmt = $pdo->prepare("INSERT INTO albaranes_compra (empresa_id, serie_id, numero_completo, proveedor_id, proveedor_nombre, fecha, estado, base_imponible, total_iva, total, notas) VALUES (?, ?, ?, ?, ?, ?, 'pendiente_facturar', ?, ?, ?, ?)");
            $stmt->execute([$empresaId, (int)$body['serie_id'], $num, (int)$body['proveedor_id'], $body['proveedor_nombre'], $body['fecha'] ?? date('Y-m-d'), round($base, 2), round($ivaTot, 2), round($total, 2), $body['notas'] ?? '']);
            $albId = (int)$pdo->lastInsertId();

            $stmtL = $pdo->prepare("INSERT INTO albaran_lineas (albaran_id, articulo_id, articulo_nombre, cantidad, precio_coste, iva, subtotal) VALUES (?, ?, ?, ?, ?, ?, ?)");
            $stmtStk = $pdo->prepare("UPDATE articulos SET stock_actual = stock_actual + ?, precio_coste = ? WHERE id = ?");
            foreach ($body['lineas'] as $l) {
                $sub = round((float)$l['cantidad'] * (float)$l['precio_coste'], 2);
                $stmtL->execute([$albId, (int)$l['articulo_id'], $l['articulo_nombre'], (float)$l['cantidad'], (float)$l['precio_coste'], (float)($l['iva'] ?? 10), $sub]);
                $stmtStk->execute([(float)$l['cantidad'], (float)$l['precio_coste'], (int)$l['articulo_id']]);
            }
            $pdo->commit();
            json_res(['id' => $albId, 'numero_completo' => $num], 201);
        }
    }

    if ($path === '/facturas-compra') {
        if ($method === 'GET') json_res(crud_list($pdo, 'facturas_compra', 'id DESC', $empresaId));
        if ($method === 'POST') {
            $pdo->beginTransaction();
            $num = next_serie_number($pdo, (int)$body['serie_id']);
            $albaranesIds = $body['albaranes_ids'] ?? [];
            $base = (float)($body['base_imponible'] ?? 0);
            $iva = (float)($body['total_iva'] ?? 0);
            $total = (float)($body['total'] ?? 0);

            if (!empty($albaranesIds)) {
                $in = implode(',', array_map('intval', $albaranesIds));
                $sums = $pdo->query("SELECT COALESCE(SUM(base_imponible),0) as b, COALESCE(SUM(total_iva),0) as i, COALESCE(SUM(total),0) as t FROM albaranes_compra WHERE id IN ({$in})")->fetch();
                $base = (float)$sums['b']; $iva = (float)$sums['i']; $total = (float)$sums['t'];
            }

            $stmt = $pdo->prepare("INSERT INTO facturas_compra (empresa_id, serie_id, numero_completo, proveedor_id, proveedor_nombre, numero_factura_proveedor, fecha, fecha_vencimiento, estado_pago, base_imponible, total_iva, total, notas) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$empresaId, (int)$body['serie_id'], $num, (int)$body['proveedor_id'], $body['proveedor_nombre'], $body['numero_factura_proveedor'] ?? '', $body['fecha'] ?? date('Y-m-d'), $body['fecha_vencimiento'] ?? '', $body['estado_pago'] ?? 'pendiente', round($base, 2), round($iva, 2), round($total, 2), $body['notas'] ?? '']);
            $fcId = (int)$pdo->lastInsertId();

            if (!empty($albaranesIds)) {
                $in = implode(',', array_map('intval', $albaranesIds));
                $pdo->exec("UPDATE albaranes_compra SET estado = 'facturado', factura_compra_id = {$fcId} WHERE id IN ({$in})");
            }
            $pdo->commit();
            json_res(['id' => $fcId, 'numero_completo' => $num], 201);
        }
    }
    if (preg_match('#^/facturas-compra/(\d+)$#', $path, $m) && $method === 'PUT') {
        $pdo->prepare("UPDATE facturas_compra SET estado_pago = ? WHERE id = ?")->execute([$body['estado_pago'], (int)$m[1]]);
        json_res(['ok' => true]);
    }

    if ($path === '/facturas-acreedores') {
        if ($method === 'GET') json_res(crud_list($pdo, 'facturas_acreedores', 'id DESC', $empresaId));
        if ($method === 'POST') {
            $num = next_serie_number($pdo, (int)$body['serie_id']);
            $base = (float)$body['base_imponible'];
            $ivaPct = (float)($body['iva_pct'] ?? 21);
            $iva = round($base * $ivaPct / 100, 2);
            $total = round($base + $iva, 2);
            $stmt = $pdo->prepare("INSERT INTO facturas_acreedores (empresa_id, serie_id, numero_completo, acreedor_id, acreedor_nombre, concepto, numero_factura_acreedor, fecha, fecha_vencimiento, estado_pago, base_imponible, iva_pct, total_iva, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([$empresaId, (int)$body['serie_id'], $num, (int)$body['acreedor_id'], $body['acreedor_nombre'], $body['concepto'], $body['numero_factura_acreedor'] ?? '', $body['fecha'] ?? date('Y-m-d'), $body['fecha_vencimiento'] ?? '', $body['estado_pago'] ?? 'pendiente', $base, $ivaPct, $iva, $total]);
            json_res(['id' => (int)$pdo->lastInsertId(), 'numero_completo' => $num], 201);
        }
    }
    if (preg_match('#^/facturas-acreedores/(\d+)$#', $path, $m) && $method === 'PUT') {
        $pdo->prepare("UPDATE facturas_acreedores SET estado_pago = ? WHERE id = ?")->execute([$body['estado_pago'], (int)$m[1]]);
        json_res(['ok' => true]);
    }

    // --- SUGERENCIAS DE COMPRA ---
    if ($path === '/sugerencias-compra') {
        if ($method === 'GET') json_res(crud_list($pdo, 'sugerencias_compra', 'id DESC', $empresaId));
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT INTO sugerencias_compra (empresa_id, origen, articulo_id, articulo_nombre, cantidad_sugerida, prioridad, motivo, empleado_nombre, estado, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pendiente', ?)");
            $stmt->execute([$empresaId, $body['origen'] ?? 'cocina', $body['articulo_id'] ?? null, $body['articulo_nombre'], (float)($body['cantidad_sugerida'] ?? 1), $body['prioridad'] ?? 'media', $body['motivo'] ?? '', $body['empleado_nombre'] ?? '', date('Y-m-d H:i')]);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/sugerencias-compra/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $pdo->prepare("UPDATE sugerencias_compra SET estado = ? WHERE id = ?")->execute([$body['estado'], $id]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'sugerencias_compra', $id);
    }

    // --- MÓDULO SAAS (SOLO SUPERSUPERUSUARIO) ---
    if ($path === '/saas/tarifas') {
        if ($method === 'GET') json_res(crud_list($pdo, 'saas_tarifas', 'id ASC'));
        if ($method === 'POST') {
            $stmt = $pdo->prepare("INSERT INTO saas_tarifas (nombre, descripcion, precio_mensual, dias_demo_defecto, perfil_id) VALUES (?, ?, ?, ?, ?)");
            $stmt->execute([$body['nombre'], $body['descripcion'] ?? '', (float)($body['precio_mensual'] ?? 0), (int)($body['dias_demo_defecto'] ?? 15), $body['perfil_id'] ?? null]);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/saas/tarifas/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $pdo->prepare("UPDATE saas_tarifas SET nombre=?, descripcion=?, precio_mensual=?, dias_demo_defecto=?, perfil_id=? WHERE id=?")
                ->execute([$body['nombre'], $body['descripcion'] ?? '', (float)$body['precio_mensual'], (int)$body['dias_demo_defecto'], $body['perfil_id'] ?? null, $id]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'saas_tarifas', $id);
    }

    if ($path === '/saas/clientes') {
        if ($method === 'GET') json_res(crud_list($pdo, 'saas_clientes', 'nombre ASC'));
        if ($method === 'POST') {
            $extra = isset($body['limite_empresas']) ? ['limite_empresas'] : [];
            $id = upsert_entity($pdo, 'saas_clientes', $body, $extra);
            json_res(['id' => $id], 201);
        }
    }
    if (preg_match('#^/saas/clientes/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $extra = isset($body['limite_empresas']) ? ['limite_empresas'] : [];
            upsert_entity($pdo, 'saas_clientes', $body, $extra, $id);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'saas_clientes', $id);
    }

    if (preg_match('#^/saas/clientes/(\d+)/toggle$#', $path, $m) && $method === 'POST') {
        $id = (int)$m[1];
        $pdo->prepare("UPDATE saas_clientes SET habilitado = CASE WHEN habilitado = 1 THEN 0 ELSE 1 END WHERE id = ?")->execute([$id]);
        json_res(['ok' => true]);
    }
    if (preg_match('#^/saas/suscripciones/(\d+)/toggle$#', $path, $m) && $method === 'POST') {
        $id = (int)$m[1];
        $pdo->prepare("UPDATE saas_suscripciones SET habilitado = CASE WHEN habilitado = 1 THEN 0 ELSE 1 END WHERE id = ?")->execute([$id]);
        json_res(['ok' => true]);
    }
    if ($path === '/saas/crear-restaurante' && $method === 'POST') {
        $cliId = (int)($body['saas_cliente_id'] ?? 0);
        if (!$cliId) json_res(['error' => 'Cliente SaaS requerido'], 400);
        $cli = $pdo->query("SELECT limite_empresas, habilitado FROM saas_clientes WHERE id = {$cliId} AND activo = 1")->fetch();
        if (!$cli || (int)$cli['habilitado'] === 0) json_res(['error' => 'Cliente SaaS deshabilitado o no encontrado'], 403);
        $globalMax = (int)($pdo->query("SELECT valor FROM configuracion WHERE clave = 'max_empresas_saas'")->fetchColumn() ?: 3);
        $limit = (int)($cli['limite_empresas'] ?: $globalMax);
        $actuales = (int)$pdo->query("SELECT COUNT(*) FROM saas_suscripciones WHERE saas_cliente_id = {$cliId} AND activo = 1")->fetchColumn();
        if ($actuales >= $limit && $callerRole !== 'superusuario') {
            json_res(['error' => "Límite alcanzado: máximo {$limit} restaurantes permitidos para este cliente SaaS."], 403);
        }
        $body['saas_cliente_id'] = $cliId;
        $body['slug'] = unique_empresa_slug($pdo, ($body['slug'] ?? '') !== '' ? $body['slug'] : ($body['nombre'] ?? 'restaurante'));
        $empId = upsert_entity($pdo, 'empresas', $body, ['cif', 'saas_cliente_id', 'slug']);
        init_empresa_defaults($pdo, $empId, $body['nombre'], $body['nombre_fiscal'] ?? $body['nombre'], $body['nif'] ?? $body['cif'] ?? '');
        $dias = (int)($body['dias_prueba'] ?? 15);
        $hoy = date('Y-m-d');
        $finDemo = date('Y-m-d', strtotime("+{$dias} days"));
        $tarifaId = $body['tarifa_id'] ?? null;
        $precio = 0;
        if ($tarifaId) $precio = (float)$pdo->query("SELECT precio_mensual FROM saas_tarifas WHERE id = " . (int)$tarifaId)->fetchColumn();
        $pdo->prepare("INSERT INTO saas_suscripciones (saas_cliente_id, empresa_id, tarifa_id, modo, precio_mensual, periodicidad, dias_prueba, fecha_inicio_demo, fecha_fin_demo, fecha_proxima_renovacion, estado, habilitado) VALUES (?, ?, ?, 'demo', ?, 'mensual', ?, ?, ?, ?, 'activo', 1)")
            ->execute([$cliId, $empId, $tarifaId, $precio, $dias, $hoy, $finDemo, date('Y-m-d', strtotime('+1 month'))]);
        json_res(['ok' => true, 'empresa_id' => $empId], 201);
    }

    if ($path === '/saas/suscripciones') {
        if ($method === 'GET') {
            $rows = $pdo->query("
                SELECT s.*, c.nombre as saas_cliente_nombre, e.nombre as empresa_nombre, t.nombre as tarifa_nombre
                FROM saas_suscripciones s
                LEFT JOIN saas_clientes c ON s.saas_cliente_id = c.id
                LEFT JOIN empresas e ON s.empresa_id = e.id
                LEFT JOIN saas_tarifas t ON s.tarifa_id = t.id
                WHERE s.activo = 1 ORDER BY s.id DESC
            ")->fetchAll();
            json_res($rows);
        }
        if ($method === 'POST') {
            $dias = (int)($body['dias_prueba'] ?? 15);
            $hoy = date('Y-m-d');
            $finDemo = $body['fecha_fin_demo'] ?? date('Y-m-d', strtotime("+{$dias} days"));
            $proxRen = $body['fecha_proxima_renovacion'] ?? date('Y-m-d', strtotime('+1 month'));
            $precio = (float)($body['precio_mensual'] ?? 0);
            if ($precio <= 0 && !empty($body['tarifa_id'])) {
                $precio = (float)$pdo->query("SELECT precio_mensual FROM saas_tarifas WHERE id = " . (int)$body['tarifa_id'])->fetchColumn();
            }
            $stmt = $pdo->prepare("INSERT INTO saas_suscripciones (saas_cliente_id, empresa_id, tarifa_id, modo, precio_mensual, periodicidad, dias_prueba, fecha_inicio_demo, fecha_fin_demo, fecha_proxima_renovacion, estado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'activo')");
            $stmt->execute([(int)$body['saas_cliente_id'], (int)$body['empresa_id'], $body['tarifa_id'] ?? null, $body['modo'] ?? 'demo', $precio, $body['periodicidad'] ?? 'mensual', $dias, $hoy, $finDemo, $proxRen]);
            json_res(['id' => (int)$pdo->lastInsertId()], 201);
        }
    }
    if (preg_match('#^/saas/suscripciones/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        if ($method === 'PUT') {
            $precio = (float)($body['precio_mensual'] ?? 0);
            if (($body['modo'] ?? '') === 'operativo' && $precio <= 0 && !empty($body['tarifa_id'])) {
                $precio = (float)$pdo->query("SELECT precio_mensual FROM saas_tarifas WHERE id = " . (int)$body['tarifa_id'])->fetchColumn();
            }
            $pdo->prepare("UPDATE saas_suscripciones SET tarifa_id=?, modo=?, precio_mensual=?, periodicidad=?, dias_prueba=?, fecha_fin_demo=?, fecha_proxima_renovacion=?, estado=? WHERE id=?")
                ->execute([$body['tarifa_id'] ?? null, $body['modo'], $precio, $body['periodicidad'], (int)$body['dias_prueba'], $body['fecha_fin_demo'], $body['fecha_proxima_renovacion'], $body['estado'] ?? 'activo', $id]);
            json_res(['ok' => true]);
        }
        if ($method === 'POST' && ($body['_action'] ?? '') === 'delete') soft_delete($pdo, 'saas_suscripciones', $id);
    }

    if ($path === '/saas/logs') {
        if ($method === 'GET') {
            $logs = crud_list($pdo, 'saas_logs_facturacion', 'id DESC');
            $stmtL = $pdo->prepare("SELECT * FROM saas_log_lineas WHERE log_id = ? AND activo = 1 ORDER BY id ASC");
            foreach ($logs as &$l) { $stmtL->execute([$l['id']]); $l['lineas'] = $stmtL->fetchAll(); }
            json_res($logs);
        }
    }
    if ($path === '/saas/simular-renovaciones' && $method === 'POST') {
        $subs = $pdo->query("SELECT s.*, c.nombre as cli_nombre, e.nombre as emp_nombre FROM saas_suscripciones s LEFT JOIN saas_clientes c ON s.saas_cliente_id = c.id LEFT JOIN empresas e ON s.empresa_id = e.id WHERE s.activo = 1 AND s.modo = 'operativo'")->fetchAll();
        $generados = 0;
        $mult = ['mensual' => 1, 'trimestral' => 3, 'semestral' => 6, 'anual' => 12];
        foreach ($subs as $s) {
            $meses = $mult[$s['periodicidad']] ?? 1;
            $base = round((float)$s['precio_mensual'] * $meses, 2);
            $iva = 21.0;
            $tot = round($base * (1 + $iva / 100), 2);
            $periodo = "Cuota {$s['periodicidad']} ({$s['fecha_proxima_renovacion']})";
            $pdo->prepare("INSERT INTO saas_logs_facturacion (suscripcion_id, saas_cliente_id, saas_cliente_nombre, empresa_id, empresa_nombre, periodo_texto, periodicidad, importe_base, iva_pct, total, estado, fecha_generacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'borrador_simulado', ?)")
                ->execute([$s['id'], $s['saas_cliente_id'], $s['cli_nombre'] ?? '', $s['empresa_id'], $s['emp_nombre'] ?? '', $periodo, $s['periodicidad'], $base, $iva, $tot, date('Y-m-d H:i')]);
            $logId = (int)$pdo->lastInsertId();
            $pdo->prepare("INSERT INTO saas_log_lineas (log_id, concepto, cantidad, precio_unitario, subtotal) VALUES (?, ?, ?, ?, ?)")
                ->execute([$logId, "Suscripción {$s['emp_nombre']} ({$s['periodicidad']})", $meses, (float)$s['precio_mensual'], $base]);
            $generados++;
        }
        json_res(['ok' => true, 'generados' => $generados]);
    }
    if (preg_match('#^/saas/logs/(\d+)/lineas$#', $path, $m) && $method === 'POST') {
        $logId = (int)$m[1];
        $cant = (float)($body['cantidad'] ?? 1);
        $pu = (float)($body['precio_unitario'] ?? 0);
        $sub = round($cant * $pu, 2);
        $pdo->prepare("INSERT INTO saas_log_lineas (log_id, concepto, cantidad, precio_unitario, subtotal) VALUES (?, ?, ?, ?, ?)")
            ->execute([$logId, $body['concepto'], $cant, $pu, $sub]);
        recalc_saas_log($pdo, $logId);
        json_res(['ok' => true], 201);
    }
    if (preg_match('#^/saas/logs/lineas/(\d+)$#', $path, $m) && $method === 'POST' && ($body['_action'] ?? '') === 'delete') {
        $lid = (int)$m[1];
        $logId = (int)$pdo->query("SELECT log_id FROM saas_log_lineas WHERE id = {$lid}")->fetchColumn();
        $pdo->prepare("UPDATE saas_log_lineas SET activo = 0 WHERE id = ?")->execute([$lid]);
        if ($logId) recalc_saas_log($pdo, $logId);
        json_res(['ok' => true]);
    }
    if (preg_match('#^/saas/logs/(\d+)/validar$#', $path, $m) && $method === 'POST') {
        $pdo->prepare("UPDATE saas_logs_facturacion SET estado = 'validado' WHERE id = ?")->execute([(int)$m[1]]);
        json_res(['ok' => true]);
    }
    if (preg_match('#^/saas/logs/(\d+)/facturar$#', $path, $m) && $method === 'POST') {
        $logId = (int)$m[1];
        $serieId = (int)$pdo->query("SELECT id FROM series_documentos WHERE tipo = 'FACTURA_SAAS' AND activo = 1 LIMIT 1")->fetchColumn();
        $num = $serieId ? next_serie_number($pdo, $serieId) : ('FS-2026-' . str_pad((string)$logId, 4, '0', STR_PAD_LEFT));
        $pdo->prepare("UPDATE saas_logs_facturacion SET estado = 'facturado', numero_factura = ? WHERE id = ?")->execute([$num, $logId]);
        json_res(['ok' => true, 'numero_factura' => $num]);
    }
    if (preg_match('#^/saas/logs/(\d+)$#', $path, $m) && $method === 'POST' && ($body['_action'] ?? '') === 'delete') {
        soft_delete($pdo, 'saas_logs_facturacion', (int)$m[1]);
    }

    json_res(['error' => 'Ruta no encontrada: ' . $path], 404);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    json_res(['error' => $e->getMessage()], 500);
}
