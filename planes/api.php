<?php
/*
 * API del catálogo de planes · MP Consultora Automotriz
 * GET  api.php               -> catálogo completo (público, solo lectura). Cada plan trae "v": su versión.
 * GET  api.php?estado=1      -> { "clave": true|false, "datos": "externa"|"local" }
 * GET  api.php?plan=ID&v=VER -> { plan }: esa versión del plan, aunque después se haya editado o borrado
 * POST api.php (JSON)        -> { "accion": ..., "clave": ..., ... }
 *      crear_clave       { clave_nueva }            solo funciona si todavía no hay clave
 *      verificar         { clave }
 *      guardar_plan      { clave, plan }
 *      borrar_plan       { clave, id }
 *      guardar_cia       { clave, cia: { id?, nombre, logo?, alto? } }
 *      borrar_cia        { clave, id }              solo si no tiene planes
 *      listar_respaldos  { clave }
 *      restaurar         { clave, archivo }         vuelve a una versión anterior del catálogo
 *      importar          { clave, catalogo }        reemplaza el catálogo por una copia descargada
 * Los datos se guardan fuera de public_html (vetro-datos/planes), donde ningún deploy los toca.
 * Si el hosting no lo permite, se usan en datos/ (bloqueada desde la web por .htaccess).
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
header('X-Content-Type-Options: nosniff');

const BASE          = __DIR__ . '/data/planes-base.json';
const DATOS_LOCAL   = __DIR__ . '/datos';
const MAX_RESPALDOS = 40;
const JSON_OPC      = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES;

function responder($datos, $codigo = 200) {
    http_response_code($codigo);
    echo json_encode($datos, JSON_OPC);
    exit;
}
function error_api($msg, $codigo = 400) { responder(['ok' => false, 'error' => $msg], $codigo); }

/** Carpeta de datos: fuera de public_html si se puede; si no, datos/ (bloqueada). La primera vez muda lo que había en datos/. */
function carpeta_datos() {
    static $dir = null;
    if ($dir !== null) return $dir;
    $docroot = isset($_SERVER['DOCUMENT_ROOT']) ? rtrim($_SERVER['DOCUMENT_ROOT'], '/') : '';
    if ($docroot !== '') {
        $ext = dirname($docroot) . '/vetro-datos/planes';
        if ((is_dir($ext) || @mkdir($ext, 0750, true)) && is_writable($ext)) {
            mudar_datos_locales($ext);
            return $dir = $ext;
        }
    }
    return $dir = DATOS_LOCAL;
}
function mudar_datos_locales($ext) {
    if (is_file($ext . '/catalogo.json') || is_file($ext . '/clave.php')) return; // ya se mudó
    foreach (['catalogo.json', 'clave.php'] as $f) {
        $de = DATOS_LOCAL . '/' . $f;
        if (is_file($de) && @copy($de, $ext . '/' . $f) && filesize($de) === filesize($ext . '/' . $f)) { @touch($ext . '/' . $f, filemtime($de)); @unlink($de); }
    }
    foreach (['respaldos', 'historial'] as $sub) {
        $archivos = glob(DATOS_LOCAL . '/' . $sub . '/*.json') ?: [];
        if ($archivos && !is_dir($ext . '/' . $sub)) @mkdir($ext . '/' . $sub, 0750, true);
        foreach ($archivos as $a) {
            $dest = $ext . '/' . $sub . '/' . basename($a);
            if (@copy($a, $dest) && filesize($a) === filesize($dest)) { @touch($dest, filemtime($a)); @unlink($a); }
        }
    }
}
function ruta($f) { return carpeta_datos() . '/' . $f; }

// ---------- versiones de cada plan (para que los links enviados no cambien)
function version_plan($p) {
    unset($p['v']);
    return substr(sha1(json_encode($p, JSON_OPC)), 0, 10);
}
function con_versiones($cat) {
    foreach ($cat['planes'] as &$p) $p['v'] = version_plan($p);
    return $cat;
}
function id_valido($id) { return is_string($id) && preg_match('/^[a-z0-9-]{1,80}$/', $id); }
function archivo_historial($id) { return ruta('historial/' . $id . '.json'); }
function leer_historial($id) {
    if (!id_valido($id)) return [];
    $d = json_decode((string)@file_get_contents(archivo_historial($id)), true);
    return is_array($d) ? $d : [];
}
/** Guarda en el historial cada plan del catálogo anterior que cambió o se borró. */
function archivar_cambios($antes, $despues) {
    $nuevos = [];
    foreach ($despues['planes'] as $p) $nuevos[$p['id'] . '|' . $p['v']] = true;
    foreach ($antes['planes'] as $p) {
        if (!id_valido($p['id'] ?? '') || isset($nuevos[$p['id'] . '|' . $p['v']])) continue;
        $h = leer_historial($p['id']);
        if (isset($h[$p['v']])) continue;
        $h[$p['v']] = ['plan' => $p, 'hasta' => date('c'), 'cia' => $antes['companias'][$p['cia']] ?? null];
        if (!is_dir(ruta('historial'))) @mkdir(ruta('historial'), 0750, true);
        @file_put_contents(archivo_historial($p['id']), json_encode($h, JSON_OPC), LOCK_EX);
    }
}

function leer_catalogo() {
    $f = is_file(ruta('catalogo.json')) ? ruta('catalogo.json') : BASE;
    $d = json_decode((string)@file_get_contents($f), true);
    if (!is_array($d) || !isset($d['planes'], $d['companias'])) error_api('No se pudo leer el catálogo.', 500);
    return con_versiones($d);
}

function guardar_catalogo($cat) {
    $dir = carpeta_datos();
    if (!is_dir($dir) && !@mkdir($dir, 0750, true)) error_api('No se puede escribir en la carpeta de datos.', 500);
    if (!is_dir(ruta('respaldos'))) @mkdir(ruta('respaldos'), 0750, true);
    $lock = fopen(ruta('.lock'), 'c');
    if (!$lock || !flock($lock, LOCK_EX)) error_api('No se pudo bloquear el catálogo.', 500);
    $antes = leer_catalogo();
    if (is_file(ruta('catalogo.json'))) {
        @copy(ruta('catalogo.json'), ruta('respaldos/catalogo-' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.json'));
        $rs = glob(ruta('respaldos/catalogo-*.json')) ?: [];
        sort($rs);
        while (count($rs) > MAX_RESPALDOS) @unlink(array_shift($rs));
    }
    $cat = con_versiones($cat);
    $cat['version'] = (int)($antes['version'] ?? 0) + 1;
    $cat['actualizado'] = date('c');
    $tmp = ruta('catalogo.json.tmp');
    $ok = file_put_contents($tmp, json_encode($cat, JSON_OPC | JSON_PRETTY_PRINT)) !== false && rename($tmp, ruta('catalogo.json'));
    if ($ok) archivar_cambios($antes, $cat);
    flock($lock, LOCK_UN); fclose($lock);
    if (!$ok) error_api('No se pudo guardar el catálogo.', 500);
    return $cat;
}

function hay_clave() { return is_file(ruta('clave.php')); }
function verificar_clave($clave) {
    if (!hay_clave()) error_api('Todavía no se creó la clave del equipo.', 403);
    $hash = include ruta('clave.php');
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
    if (!$items) error_api('El plan "' . $nombre . '" necesita al menos una cobertura.');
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

/** Revisa una copia del catálogo subida desde el panel antes de usarla. */
function limpiar_catalogo($c) {
    if (!is_array($c) || !is_array($c['companias'] ?? null) || !is_array($c['planes'] ?? null)) error_api('El archivo no es una copia del catálogo de planes.');
    $out = ['version' => (int)($c['version'] ?? 0), 'companias' => [], 'planes' => []];
    foreach (array_slice($c['companias'], 0, 40, true) as $id => $cia) {
        if (!id_valido((string)$id) || !is_array($cia)) error_api('Hay una compañía inválida en la copia.');
        $nombre = texto($cia['nombre'] ?? '', 60);
        $logo = $cia['logo'] ?? '';
        if (is_string($logo) && preg_match('#^assets/logos/[a-z0-9_-]+\.(png|jpe?g|webp)$#', $logo)) { /* logo incluido en la web */ }
        else $logo = limpiar_logo($logo, '');
        if ($nombre === '' || $logo === '') error_api('A la compañía "' . $id . '" le falta el nombre o el logo.');
        $out['companias'][$id] = ['nombre' => $nombre, 'logo' => $logo, 'alto' => max(60, min(110, (int)($cia['alto'] ?? 110)))];
    }
    if (!$out['companias']) error_api('La copia no tiene compañías.');
    $ids = [];
    foreach (array_slice($c['planes'], 0, 300) as $p) {
        $p = limpiar_plan($p, $out);
        if (!id_valido($p['id']) || isset($ids[$p['id']])) {
            $base = slug($p['cia'] . '-' . $p['nombre']); $id = $base; $n = 2;
            while (isset($ids[$id])) $id = $base . '-' . $n++;
            $p['id'] = $id;
        }
        $ids[$p['id']] = true; $out['planes'][] = $p;
    }
    return $out;
}

// ---------- GET ----------
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['estado'])) responder(['ok' => true, 'clave' => hay_clave(), 'datos' => carpeta_datos() === DATOS_LOCAL ? 'local' : 'externa']);
    if (isset($_GET['plan'])) {
        $id = (string)$_GET['plan']; $v = (string)($_GET['v'] ?? '');
        $cat = leer_catalogo();
        foreach ($cat['planes'] as $p) if ($p['id'] === $id && ($v === '' || $p['v'] === $v)) responder(['ok' => true, 'plan' => $p, 'cia' => $cat['companias'][$p['cia']] ?? null, 'actual' => true]);
        $h = leer_historial($id);
        if ($v !== '' && isset($h[$v])) responder(['ok' => true, 'plan' => $h[$v]['plan'], 'cia' => $h[$v]['cia'] ?? null, 'actual' => false]);
        error_api('Ese plan ya no está disponible.', 404);
    }
    responder(leer_catalogo());
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') error_api('Método no permitido.', 405);

// ---------- POST ----------
$raw = file_get_contents('php://input');
if (strlen($raw) > 4000000) error_api('Pedido demasiado grande.', 413);
$req = json_decode($raw, true);
if (!is_array($req)) error_api('Pedido inválido.');
$accion = $req['accion'] ?? '';

if ($accion === 'crear_clave') {
    if (hay_clave()) error_api('La clave ya fue creada. Para cambiarla, borrá clave.php en la carpeta ' . (carpeta_datos() === DATOS_LOCAL ? 'planes/datos' : 'vetro-datos/planes') . ' del servidor.', 403);
    $n = $req['clave_nueva'] ?? '';
    if (!is_string($n) || mb_strlen($n) < 8) error_api('La clave tiene que tener al menos 8 caracteres.');
    $php = "<?php\nreturn " . var_export(password_hash($n, PASSWORD_DEFAULT), true) . ";\n";
    if (file_put_contents(ruta('clave.php'), $php, LOCK_EX) === false) error_api('No se pudo guardar la clave (permisos de la carpeta de datos).', 500);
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
        foreach ($cat['planes'] as $x) if ($x['id'] === $p['id']) $p = $x;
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

    case 'listar_respaldos':
        $rs = glob(ruta('respaldos/catalogo-*.json')) ?: [];
        rsort($rs);
        $lista = [];
        foreach ($rs as $f) {
            $d = json_decode((string)@file_get_contents($f), true);
            if (!is_array($d)) continue;
            $lista[] = ['archivo' => basename($f), 'fecha' => date('c', filemtime($f)), 'planes' => count($d['planes'] ?? []), 'companias' => count($d['companias'] ?? [])];
        }
        responder(['ok' => true, 'respaldos' => $lista]);

    case 'restaurar':
        $a = (string)($req['archivo'] ?? '');
        if (!preg_match('/^catalogo-\d{8}-\d{6}-[0-9a-f]{6}\.json$/', $a) || !is_file(ruta('respaldos/' . $a))) error_api('Esa versión ya no está guardada.', 404);
        $d = json_decode((string)file_get_contents(ruta('respaldos/' . $a)), true);
        if (!is_array($d) || !isset($d['planes'], $d['companias'])) error_api('Esa versión está dañada.', 500);
        $cat = guardar_catalogo($d);
        responder(['ok' => true, 'catalogo' => $cat]);

    case 'importar':
        $cat = guardar_catalogo(limpiar_catalogo($req['catalogo'] ?? null));
        responder(['ok' => true, 'catalogo' => $cat]);
}
error_api('Acción desconocida.');
