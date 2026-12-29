<?php
/*
 * API del catálogo de planes · MP Consultora Automotriz
 * GET  api.php            -> catálogo completo (público, solo lectura)
 * GET  api.php?estado=1   -> { "clave": true|false }  (si ya se creó la clave del equipo)
 * POST api.php (JSON)     -> { "accion": ..., "clave": ..., ... }
 *      crear_clave  { clave_nueva }            solo funciona si todavía no hay clave
 *      verificar    { clave }
 *      guardar_plan { clave, plan }
 *      borrar_plan  { clave, id }
 *      guardar_cia  { clave, cia: { id?, nombre, logo?, alto? } }
 *      borrar_cia   { clave, id }              solo si no tiene planes
 * Los datos se guardan en datos/ (bloqueada desde la web por .htaccess).
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');

const DIR_DATOS   = __DIR__ . '/datos';
const CATALOGO    = DIR_DATOS . '/catalogo.json';
const ARCH_CLAVE  = DIR_DATOS . '/clave.php';
const BASE        = __DIR__ . '/data/planes-base.json';
const RESPALDOS   = DIR_DATOS . '/respaldos';
const MAX_RESPALDOS = 40;

function responder($datos, $codigo = 200) {
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
function error_api($msg, $codigo = 400) { responder(['ok' => false, 'error' => $msg], $codigo); }

function leer_catalogo() {
    $f = is_file(CATALOGO) ? CATALOGO : BASE;
    $d = json_decode((string)@file_get_contents($f), true);
    if (!is_array($d)) error_api('No se pudo leer el catálogo.', 500);
    return $d;
}

function guardar_catalogo($cat) {
    if (!is_dir(DIR_DATOS) && !@mkdir(DIR_DATOS, 0755, true)) error_api('No se puede escribir en la carpeta datos.', 500);
    if (!is_dir(RESPALDOS)) @mkdir(RESPALDOS, 0755, true);
    $lock = fopen(DIR_DATOS . '/.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) error_api('No se pudo bloquear el catálogo.', 500);
    if (is_file(CATALOGO)) {
        @copy(CATALOGO, RESPALDOS . '/catalogo-' . date('Ymd-His') . '-' . substr(bin2hex(random_bytes(3)), 0, 6) . '.json');
        $rs = glob(RESPALDOS . '/catalogo-*.json') ?: [];
        sort($rs);
        while (count($rs) > MAX_RESPALDOS) @unlink(array_shift($rs));
    }
    $cat['version'] = (int)($cat['version'] ?? 0) + 1;
    $cat['actualizado'] = date('c');
    $tmp = CATALOGO . '.tmp';
    $ok = file_put_contents($tmp, json_encode($cat, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT)) !== false && rename($tmp, CATALOGO);
    flock($lock, LOCK_UN); fclose($lock);
    if (!$ok) error_api('No se pudo guardar el catálogo.', 500);
    return $cat;
}

function hay_clave() { return is_file(ARCH_CLAVE); }
function verificar_clave($clave) {
    if (!hay_clave()) error_api('Todavía no se creó la clave del equipo.', 403);
    $hash = include ARCH_CLAVE;
    if (!is_string($clave) || $clave === '' || !is_string($hash) || !password_verify($clave, $hash)) {
        sleep(2); // frena intentos repetidos
        error_api('Clave incorrecta.', 401);
    }
}

function texto($v, $max = 300) {
    $v = is_string($v) ? $v : '';
    $v = trim(preg_replace('/\s+/u', ' ', strip_tags($v)));
    return mb_substr($v, 0, $max);
}
function slug($s) {
    $s = mb_strtolower($s);
    $s = strtr($s, ['á'=>'a','é'=>'e','í'=>'i','ó'=>'o','ú'=>'u','ü'=>'u','ñ'=>'n']);
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim($s, '-') ?: 'plan';
}

function limpiar_plan($p, $cat) {
    if (!is_array($p)) error_api('Plan inválido.');
    $cia = texto($p['cia'] ?? '', 60);
    if (!isset($cat['companias'][$cia])) error_api('La compañía del plan no existe en el catálogo.');
    $nombre = texto($p['nombre'] ?? '', 60);
    if ($nombre === '') error_api('Falta el nombre del plan.');
    $items = [];
    foreach (array_slice(is_array($p['items'] ?? null) ? $p['items'] : [], 0, 20) as $it) {
        $t = texto(is_array($it) ? ($it[0] ?? '') : '', 90);
        $d = texto(is_array($it) ? ($it[1] ?? '') : '', 160);
        if ($t !== '') $items[] = [$t, $d];
    }
    if (!$items) error_api('El plan necesita al menos una cobertura.');
    $chips = [];
    foreach (array_slice(is_array($p['chips'] ?? null) ? $p['chips'] : [], 0, 3) as $c) { $c = texto($c, 30); if ($c !== '') $chips[] = $c; }
    $out = [
        'id' => texto($p['id'] ?? '', 80),
        'cia' => $cia,
        'cat' => texto($p['cat'] ?? '', 50),
        'nombre' => $nombre,
        'bajada' => texto($p['bajada'] ?? '', 140),
        'chips' => $chips,
        'items' => $items,
    ];
    if (!empty($p['incluye']) && is_array($p['incluye'])) {
        $lista = [];
        foreach (array_slice(is_array($p['incluye']['lista'] ?? null) ? $p['incluye']['lista'] : [], 0, 20) as $x) { $x = texto($x, 50); if ($x !== '') $lista[] = $x; }
        $tit = texto($p['incluye']['titulo'] ?? '', 70);
        if ($tit !== '' && $lista) $out['incluye'] = ['titulo' => $tit, 'lista' => $lista];
    }
    return $out;
}

function limpiar_logo($logo, $anterior) {
    if (!is_string($logo) || $logo === '') return $anterior;
    if (strpos($logo, 'data:') !== 0) return $anterior; // solo se aceptan imágenes nuevas subidas desde el panel
    if (!preg_match('#^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$#', $logo, $m)) error_api('El logo tiene que ser PNG, JPG o WebP.');
    $bin = base64_decode($m[2], true);
    if ($bin === false || strlen($bin) > 450000) error_api('El logo es muy pesado (máximo 450 KB).');
    $info = @getimagesizefromstring($bin);
    if (!$info || !in_array($info['mime'], ['image/png', 'image/jpeg', 'image/webp'], true)) error_api('El archivo del logo no es una imagen válida.');
    return $logo;
}

// ---------- GET ----------
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['estado'])) responder(['ok' => true, 'clave' => hay_clave()]);
    responder(leer_catalogo());
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') error_api('Método no permitido.', 405);

// ---------- POST ----------
$raw = file_get_contents('php://input');
if (strlen($raw) > 1500000) error_api('Pedido demasiado grande.', 413);
$req = json_decode($raw, true);
if (!is_array($req)) error_api('Pedido inválido.');
$accion = $req['accion'] ?? '';

if ($accion === 'crear_clave') {
    if (hay_clave()) error_api('La clave ya fue creada. Para cambiarla, borrá datos/clave.php en el servidor.', 403);
    $n = $req['clave_nueva'] ?? '';
    if (!is_string($n) || mb_strlen($n) < 8) error_api('La clave tiene que tener al menos 8 caracteres.');
    if (!is_dir(DIR_DATOS)) @mkdir(DIR_DATOS, 0755, true);
    $php = "<?php\nreturn " . var_export(password_hash($n, PASSWORD_DEFAULT), true) . ";\n";
    if (file_put_contents(ARCH_CLAVE, $php, LOCK_EX) === false) error_api('No se pudo guardar la clave (permisos de la carpeta datos).', 500);
    responder(['ok' => true]);
}

verificar_clave($req['clave'] ?? '');
$cat = leer_catalogo();

switch ($accion) {
    case 'verificar':
        responder(['ok' => true]);

    case 'guardar_plan':
        $p = limpiar_plan($req['plan'] ?? null, $cat);
        $pos = null;
        foreach ($cat['planes'] as $i => $x) if ($x['id'] === $p['id']) $pos = $i;
        if ($pos === null) { // plan nuevo: id único a partir de compañía + nombre
            $base = slug($p['cia'] . '-' . $p['nombre']); $id = $base; $n = 2;
            $ids = array_column($cat['planes'], 'id');
            while (in_array($id, $ids, true)) $id = $base . '-' . $n++;
            $p['id'] = $id; $cat['planes'][] = $p;
        } else {
            $cat['planes'][$pos] = $p;
        }
        $cat = guardar_catalogo($cat);
        responder(['ok' => true, 'plan' => $p, 'catalogo' => $cat]);

    case 'borrar_plan':
        $id = texto($req['id'] ?? '', 80);
        $antes = count($cat['planes']);
        $cat['planes'] = array_values(array_filter($cat['planes'], fn($x) => $x['id'] !== $id));
        if (count($cat['planes']) === $antes) error_api('Ese plan no está en el catálogo.', 404);
        $cat = guardar_catalogo($cat);
        responder(['ok' => true, 'catalogo' => $cat]);

    case 'guardar_cia':
        $c = $req['cia'] ?? null;
        if (!is_array($c)) error_api('Compañía inválida.');
        $nombre = texto($c['nombre'] ?? '', 60);
        if ($nombre === '') error_api('Falta el nombre de la compañía.');
        $id = texto($c['id'] ?? '', 60);
        if ($id === '' || !isset($cat['companias'][$id])) {
            $base = slug($nombre); $id = $base; $n = 2;
            while (isset($cat['companias'][$id])) $id = $base . '-' . $n++;
        }
        $ant = $cat['companias'][$id] ?? [];
        $logo = limpiar_logo($c['logo'] ?? '', $ant['logo'] ?? '');
        if ($logo === '') error_api('Falta el logo de la compañía.');
        $alto = (int)($c['alto'] ?? ($ant['alto'] ?? 110));
        $cat['companias'][$id] = ['nombre' => $nombre, 'logo' => $logo, 'alto' => max(60, min(110, $alto))];
        $cat = guardar_catalogo($cat);
        responder(['ok' => true, 'id' => $id, 'catalogo' => $cat]);

    case 'borrar_cia':
        $id = texto($req['id'] ?? '', 60);
        if (!isset($cat['companias'][$id])) error_api('Esa compañía no está en el catálogo.', 404);
        foreach ($cat['planes'] as $x) if ($x['cia'] === $id) error_api('Primero borrá los planes de esa compañía.');
        unset($cat['companias'][$id]);
        $cat = guardar_catalogo($cat);
        responder(['ok' => true, 'catalogo' => $cat]);
}
error_api('Acción desconocida.');
