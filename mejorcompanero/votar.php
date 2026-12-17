<?php
/**
 * Recibe un voto (POST JSON {votante, elegido}) y lo guarda.
 * Reglas: ambos nombres tienen que estar en la lista, una persona vota una sola vez,
 * no se puede votar a uno mismo (salvo que se habilite en config.php) y no después del cierre.
 */
require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function responder($codigo, $ok, $mensaje)
{
    http_response_code($codigo);
    echo json_encode(['ok' => $ok, 'mensaje' => $mensaje], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responder(405, false, 'Método no permitido.');
}

if (mc_esta_cerrada()) {
    responder(403, false, 'La votación ya cerró.');
}

$datos = json_decode(file_get_contents('php://input'), true);
if (!is_array($datos)) {
    $datos = $_POST;
}

// Honeypot para bots: si viene lleno, se finge éxito y no se guarda nada.
if (!empty($datos['website'])) {
    responder(200, true, '¡Gracias por votar!');
}

$votante = isset($datos['votante']) ? mc_nombre(trim((string) $datos['votante'])) : '';
$elegido = isset($datos['elegido']) ? mc_nombre(trim((string) $datos['elegido'])) : '';

if (!in_array($votante, MC_CANDIDATOS, true)) {
    responder(400, false, 'Elegí tu nombre de la lista.');
}
if (!in_array($elegido, MC_CANDIDATOS, true)) {
    responder(400, false, 'Elegí a quién votás.');
}
if (!MC_PERMITIR_AUTOVOTO && $votante === $elegido) {
    responder(400, false, 'No podés votarte a vos mismo.');
}

$archivo = mc_archivo_votos();
if ($archivo === null) {
    responder(500, false, 'No pudimos registrar el voto. Probá de nuevo en un rato.');
}

$fp = fopen($archivo, 'c+');
if ($fp === false || !flock($fp, LOCK_EX)) {
    responder(500, false, 'No pudimos registrar el voto. Probá de nuevo en un rato.');
}

$contenido = stream_get_contents($fp);
foreach (explode("\n", $contenido) as $linea) {
    if ($linea === '' || $linea[0] !== '{') {
        continue;
    }
    $v = json_decode($linea, true);
    if (is_array($v) && isset($v['votante']) && mc_nombre($v['votante']) === $votante) {
        flock($fp, LOCK_UN);
        fclose($fp);
        responder(409, false, 'Ya hay un voto registrado a nombre de ' . $votante . '. Si no fuiste vos, avisá a los organizadores.');
    }
}

$ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '';
$ua = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
$registro = [
    'votante' => $votante,
    'elegido' => $elegido,
    'fecha' => date('Y-m-d H:i:s'),
    // Huella corta del dispositivo (no guarda la IP): sirve para ver si muchos votos salieron del mismo lugar.
    'dispositivo' => substr(hash('sha256', 'mc2026|' . $ip . '|' . $ua), 0, 8),
];

fseek($fp, 0, SEEK_END);
if (ftell($fp) === 0) {
    fwrite($fp, MC_CABECERA);
}
fwrite($fp, json_encode($registro, JSON_UNESCAPED_UNICODE) . "\n");
fflush($fp);
flock($fp, LOCK_UN);
fclose($fp);

responder(200, true, '¡Gracias por votar!');
