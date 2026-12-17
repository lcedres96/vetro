<?php
/**
 * Votación "Mejor compañero 2026" de Mundo Plan.
 * Este archivo es la única configuración: candidatos, cierre y dónde se guardan los votos.
 */

// Candidatos, en orden alfabético. Cada persona vota eligiéndose primero en esta misma lista.
const MC_CANDIDATOS = [
    'Agustina Viatri',
    'Aldana Cotroneo',
    'Alejandra Orellana',
    'Andrea Cabrera',
    'Ariel Gauto',
    'Candela Tula',
    'Chiara Pezzo',
    'Daniel Vazzano',
    'Fabio DiSalvo',
    'Facundo Ynserra',
    'Florencia DeMarco',
    'Guido Arinci',
    'Jonathan Fernandez',
    'Juan Pablo Risetti',
    'Karina Scalamandre',
    'Laura Gastager',
    'Lautaro Cedres',
    'Lautaro Macarrone',
    'Lucia Gorbalan',
    'Maitena Caputo',
    'Manuel Arinci',
    'Maria Mollanaro',
    'Mariano Rios',
    'Micaela Mollanaro',
    'Narela Guglielmo',
    'Nehuel Damico',
    'Nicolas Ynserra',
    'Patricio Vidal',
    'Sabrina Morra',
    'Santiago Macarrone',
    'Soledad Bonnano',
];

// Nombres corregidos con la votación ya abierta (anterior => actual): los votos guardados con el anterior siguen contando.
const MC_CORREGIDOS = [
    'Mairena Caputo' => 'Maitena Caputo',
];

function mc_nombre($n)
{
    return isset(MC_CORREGIDOS[$n]) ? MC_CORREGIDOS[$n] : $n;
}

// Cierre de la votación (hora de Argentina), p. ej. '2026-12-23 18:00'. null = abierta hasta que se cambie.
const MC_CIERRE = null;

// ¿Se permite votarse a uno mismo?
const MC_PERMITIR_AUTOVOTO = false;

date_default_timezone_set('America/Argentina/Buenos_Aires');

/** Carpeta de datos: fuera de public_html si se puede (no la pisa ningún deploy), si no, una carpeta local bloqueada. */
function mc_carpeta_datos()
{
    $docroot = isset($_SERVER['DOCUMENT_ROOT']) ? rtrim($_SERVER['DOCUMENT_ROOT'], '/') : '';
    $candidatas = [];
    if ($docroot !== '') {
        $candidatas[] = dirname($docroot) . '/vetro-datos/mejorcompanero';
    }
    $candidatas[] = __DIR__ . '/datos';
    foreach ($candidatas as $dir) {
        if (is_dir($dir) || @mkdir($dir, 0750, true)) {
            if (is_writable($dir)) {
                if (strpos($dir, __DIR__) === 0 && !file_exists($dir . '/.htaccess')) {
                    @file_put_contents($dir . '/.htaccess', "Require all denied\nDeny from all\n");
                }
                return $dir;
            }
        }
    }
    return null;
}

// El archivo de votos es .php y empieza con exit: aunque alguien llegara a pedirlo, no muestra nada.
const MC_CABECERA = "<?php exit; ?>\n";

function mc_archivo_votos()
{
    $dir = mc_carpeta_datos();
    return $dir === null ? null : $dir . '/votos.php';
}

/** Lee todos los votos: lista de ['votante','elegido','fecha','dispositivo']. */
function mc_leer_votos()
{
    $archivo = mc_archivo_votos();
    if ($archivo === null || !is_file($archivo)) {
        return [];
    }
    $votos = [];
    foreach (file($archivo, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $linea) {
        if ($linea === '' || $linea[0] !== '{') {
            continue;
        }
        $v = json_decode($linea, true);
        if (is_array($v) && isset($v['votante'], $v['elegido'])) {
            $v['votante'] = mc_nombre($v['votante']);
            $v['elegido'] = mc_nombre($v['elegido']);
            $votos[] = $v;
        }
    }
    return $votos;
}

function mc_esta_cerrada()
{
    if (MC_CIERRE === null) {
        return false;
    }
    return time() >= strtotime(MC_CIERRE);
}
