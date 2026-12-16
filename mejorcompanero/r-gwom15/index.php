<?php
/**
 * Resultados de "Mejor compañero 2026". Sin contraseña: la protege solo lo difícil de adivinar de esta dirección.
 * ?csv=1 descarga todos los votos para abrir en Excel.
 */
require dirname(__DIR__) . '/config.php';
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');

$votos = mc_leer_votos();

if (isset($_GET['csv'])) {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="mejor-companero-2026-votos.csv"');
    $out = fopen('php://output', 'w');
    fwrite($out, "\xEF\xBB\xBF"); // BOM para que Excel lea bien los acentos
    fputcsv($out, ['Fecha', 'Votante', 'Votó a', 'Dispositivo'], ';', '"', '\\');
    foreach ($votos as $v) {
        fputcsv($out, [$v['fecha'], $v['votante'], $v['elegido'], isset($v['dispositivo']) ? $v['dispositivo'] : ''], ';', '"', '\\');
    }
    fclose($out);
    exit;
}

function e($s) { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }

$conteo = array_fill_keys(MC_CANDIDATOS, 0);
$porDispositivo = [];
foreach ($votos as $v) {
    if (isset($conteo[$v['elegido']])) {
        $conteo[$v['elegido']]++;
    }
    $d = isset($v['dispositivo']) ? $v['dispositivo'] : '';
    if ($d !== '') {
        $porDispositivo[$d] = isset($porDispositivo[$d]) ? $porDispositivo[$d] + 1 : 1;
    }
}
// Orden: más votos primero; a igualdad, alfabético.
$nombres = array_keys($conteo);
usort($nombres, function ($a, $b) use ($conteo) {
    if ($conteo[$a] !== $conteo[$b]) {
        return $conteo[$b] - $conteo[$a];
    }
    return strcasecmp($a, $b);
});
$total = count($votos);
$max = $total ? $conteo[$nombres[0]] : 0;
$lideres = $max > 0 ? array_values(array_filter($nombres, function ($n) use ($conteo, $max) { return $conteo[$n] === $max; })) : [];
$faltan = count(MC_CANDIDATOS) - count(array_unique(array_column($votos, 'votante')));
$cerrada = mc_esta_cerrada();
$sinDatos = mc_carpeta_datos() === null;
?><!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Resultados · Mejor compañero 2026</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#03031A">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2303031A'/%3E%3Ccircle cx='16' cy='16' r='10' fill='none' stroke='%23C9CCE8' stroke-width='1.4'/%3E%3Cellipse cx='16' cy='16' rx='4.5' ry='10' fill='none' stroke='%23C9CCE8' stroke-width='1.2'/%3E%3Cpath d='M6 16h20M7.5 11h17M7.5 21h17' stroke='%23C9CCE8' stroke-width='1.2'/%3E%3C/svg%3E">
<link rel="stylesheet" href="../fuentes.css?v=1">
<link rel="stylesheet" href="../estilo.css?v=1">
</head>
<body>
<script>document.documentElement.classList.add("anim");</script>
<canvas class="sky" id="sky" aria-hidden="true"></canvas>

<div class="page">
  <main class="wrap" style="padding-top:clamp(40px,10vw,80px)">
    <header class="section">
      <img class="logo" src="../logo.webp" alt="MP Consultora Automotriz" width="855" height="194" style="width:min(180px,50%)">
      <p class="label">Resultados</p>
      <h1 class="title" style="font-size:clamp(2rem,8vw,2.75rem)">Mejor compañero 2026</h1>
      <p class="small"><?= $cerrada ? 'Votación cerrada' : 'Votación abierta · se actualiza al recargar' ?> · <?= e(date('d/m/Y H:i')) ?> h</p>
    </header>

    <?php if ($sinDatos): ?>
    <section class="section"><div class="box frame"><span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
      <p class="label">Atención</p><p>El servidor no permite guardar los votos (no hay carpeta con permiso de escritura).</p>
    </div></section>
    <?php endif; ?>

    <section class="section">
      <div class="box frame pop">
        <span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
        <div class="stats">
          <div class="stat"><span class="n"><?= $total ?></span><span class="u">votos</span></div>
          <div class="stat"><span class="n"><?= max(0, $faltan) ?></span><span class="u">faltan votar</span></div>
          <div class="stat"><span class="n"><?= count(array_filter($conteo)) ?></span><span class="u">con votos</span></div>
        </div>
        <span class="rule"></span>
        <div class="winner section" style="gap:10px">
          <?php if (!$lideres): ?>
            <p class="label">Todavía no hay votos</p>
          <?php else: ?>
            <p class="label"><?= count($lideres) > 1 ? 'Empate en el primer puesto' : ($cerrada ? 'Ganador' : 'Va ganando') ?></p>
            <?php foreach ($lideres as $l): ?>
              <span class="num"><span class="gl" aria-hidden="true"><?= e($l) ?></span><span class="fc"><?= e($l) ?></span></span>
            <?php endforeach; ?>
            <p class="small"><?= $max ?> <?= $max === 1 ? 'voto' : 'votos' ?> · <?= round($max * 100 / $total) ?>% del total</p>
          <?php endif; ?>
        </div>
      </div>
    </section>

    <section class="section" aria-labelledby="t-rank">
      <p class="label" id="t-rank">Ranking</p>
      <div class="box frame">
        <span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
        <ol class="rank">
          <?php $pos = 0; $prev = null; foreach ($nombres as $i => $n):
            $c = $conteo[$n];
            if ($c !== $prev) { $pos = $i + 1; $prev = $c; }
            $pct = $total ? round($c * 100 / $total) : 0; ?>
          <li class="<?= ($c === $max && $c > 0) ? 'top' : '' ?><?= $c === 0 ? ' zero' : '' ?>">
            <span class="pos"><?= $c ? $pos . '°' : '–' ?></span>
            <span class="who"><?= e($n) ?></span>
            <span class="cnt"><?= $c ?> · <?= $pct ?>%</span>
            <span class="bar" aria-hidden="true"><i style="width:<?= $max ? round($c * 100 / $max, 2) : 0 ?>%;--i:<?= $i ?>"></i></span>
          </li>
          <?php endforeach; ?>
        </ol>
      </div>
    </section>

    <section class="section" aria-labelledby="t-votos">
      <p class="label" id="t-votos">Quién votó</p>
      <div class="box frame">
        <span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
        <?php if (!$votos): ?>
          <p>Todavía no votó nadie.</p>
        <?php else: ?>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Fecha</th><th>Votante</th><th>Votó a</th></tr></thead>
            <tbody>
              <?php foreach (array_reverse($votos) as $v):
                $d = isset($v['dispositivo']) ? $v['dispositivo'] : '';
                $rep = $d !== '' && $porDispositivo[$d] > 1; ?>
              <tr>
                <td class="t"><?= e(date('d/m H:i', strtotime($v['fecha']))) ?></td>
                <td><?= e($v['votante']) ?><?php if ($rep): ?><br><span class="dupe">mismo dispositivo que <?= $porDispositivo[$d] - 1 ?> voto<?= $porDispositivo[$d] > 2 ? 's' : '' ?> más</span><?php endif; ?></td>
                <td><?= e($v['elegido']) ?></td>
              </tr>
              <?php endforeach; ?>
            </tbody>
          </table>
        </div>
        <?php endif; ?>
        <div class="actions">
          <a class="btn ghost" href="?">Actualizar</a>
          <a class="btn ghost" href="?csv=1">Descargar Excel (CSV)</a>
        </div>
        <p class="small">"Mismo dispositivo" marca votos enviados desde el mismo celular y conexión: puede ser alguien votando por otros, o dos personas que compartieron el teléfono.</p>
      </div>
    </section>
  </main>
</div>
<script src="../cielo.js?v=1"></script>
</body>
</html>
