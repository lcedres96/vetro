<?php
/**
 * Relevamiento de Planeta Camión Seguros: se ve solo con el código de acceso.
 * El informe está en privado/informe.html, que el servidor no deja abrir directo.
 * Para cambiar el código: php -r 'echo password_hash("NUEVO", PASSWORD_DEFAULT);' y pegar el resultado abajo.
 */
const PC_CODIGO_HASH = '$2y$12$jrjh7ErRx0H4n7iygZoD9e3A.HqZBICVe85vHJDpIBToDOscyOpWS';

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
session_set_cookie_params(['lifetime' => 0, 'path' => '/planetacamion/', 'secure' => !empty($_SERVER['HTTPS']), 'httponly' => true, 'samesite' => 'Lax']);
session_name('pc_acceso');
session_start();

$error = false;
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $codigo = strtolower(trim((string) ($_POST['codigo'] ?? '')));
    if ($codigo !== '' && password_verify($codigo, PC_CODIGO_HASH)) {
        session_regenerate_id(true);
        $_SESSION['pc_ok'] = true;
        header('Location: ./', true, 303);
        exit;
    }
    sleep(1); // frena a quien pruebe códigos al azar
    $error = true;
}

if (!empty($_SESSION['pc_ok'])) {
    header('Content-Type: text/html; charset=utf-8');
    readfile(__DIR__ . '/privado/informe.html');
    exit;
}
?><!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Planeta Camión Seguros · Relevamiento</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Comfortaa:wght@600&family=DM+Sans:wght@400;500;700&display=swap" rel="stylesheet">
<style>
:root{--azul:#0000fe;--azul-2:#1310c7;--azul-claro:#e7e9fb;--ink:#0b0b0e;--suave:#6b6f78;--borde:#e3e5ee}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:24px 16px;background:linear-gradient(120deg,var(--azul) 0%,var(--azul-2) 100%);font-family:"DM Sans","Helvetica Neue",Arial,sans-serif;color:var(--ink)}
.caja{width:min(420px,100%);background:#fff;border-radius:28px;padding:36px 30px 30px;text-align:center;box-shadow:0 24px 60px -24px rgba(0,0,0,.45)}
.eyebrow{font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:var(--azul);margin:0 0 10px}
h1{font-family:Comfortaa,"DM Sans",Arial,sans-serif;font-weight:600;font-size:1.6rem;line-height:1.2;margin:0}
p.sub{color:var(--suave);margin:12px 0 24px;line-height:1.55}
label{display:block;text-align:left;font-size:13px;font-weight:700;margin-bottom:8px}
input{width:100%;font:inherit;font-size:1.05rem;letter-spacing:.08em;padding:13px 16px;border:1.5px solid var(--borde);border-radius:14px;outline:none}
input:focus{border-color:var(--azul);box-shadow:0 0 0 4px var(--azul-claro)}
button{margin-top:16px;width:100%;font:inherit;font-weight:700;font-size:15px;padding:14px;border:0;border-radius:40px;background:var(--azul);color:#fff;cursor:pointer}
button:hover{background:var(--azul-2)}
.err{color:#b3261e;font-size:14px;margin:12px 0 0}
</style>
</head>
<body>
<form class="caja" method="post" action="./">
  <p class="eyebrow">Relevamiento a transportistas</p>
  <h1>Planeta Camión Seguros</h1>
  <p class="sub">Ingresá el código de acceso para ver el informe.</p>
  <label for="codigo">Código de acceso</label>
  <input id="codigo" name="codigo" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" required autofocus>
  <button type="submit">Ver el informe</button>
  <?php if ($error): ?><p class="err" role="alert">El código no es correcto.</p><?php endif; ?>
</form>
</body>
</html>
