<?php
require __DIR__ . '/config.php';
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-cache');
$cerrada = mc_esta_cerrada();
function e($s) { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
?><!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Mejor compañero 2026 · Mundo Plan</title>
<meta name="description" content="Votá al mejor compañero de Mundo Plan 2026.">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#03031A">
<meta property="og:type" content="website">
<meta property="og:title" content="Mundo Plan · Mejor compañero 2026">
<meta property="og:description" content="Elegí a quién votás como mejor compañero del año. Un voto por persona.">
<meta property="og:url" content="https://vetro.ar/mejorcompanero/">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2303031A'/%3E%3Ccircle cx='16' cy='16' r='10' fill='none' stroke='%23C9CCE8' stroke-width='1.4'/%3E%3Cellipse cx='16' cy='16' rx='4.5' ry='10' fill='none' stroke='%23C9CCE8' stroke-width='1.2'/%3E%3Cpath d='M6 16h20M7.5 11h17M7.5 21h17' stroke='%23C9CCE8' stroke-width='1.2'/%3E%3C/svg%3E">
<link rel="stylesheet" href="fuentes.css?v=1">
<link rel="stylesheet" href="estilo.css?v=3">
</head>
<body>
<script>document.documentElement.classList.add("anim");</script>

<canvas class="sky" id="sky" aria-hidden="true"></canvas>

<div class="page">
  <header class="hero" id="inicio">
    <div class="card frame">
      <span class="c tl frame-c" style="--d:.15s"></span><span class="c tr frame-c" style="--d:.25s"></span>
      <span class="c bl frame-c" style="--d:.35s"></span><span class="c br frame-c" style="--d:.45s"></span>
      <img class="logo in" style="--d:.2s" src="logo.webp" alt="MP Consultora Automotriz" width="855" height="194">
      <p class="label in" style="--d:.4s">Elección del año</p>
      <h1 class="title in" style="--d:.7s">Mejor compañero</h1>
      <span class="num year" aria-hidden="true"><span class="gl">2026</span><span class="fc">2026</span></span>
      <span class="rule in" style="--d:1.4s"></span>
      <div class="facts in" style="--d:1.5s">
        <?php if ($cerrada): ?>
          <span>La votación está cerrada</span>
          <span class="muted">¡Gracias a todos por participar!</span>
        <?php else: ?>
          <span>Reconocé a quien hace la diferencia en nuestro equipo</span>
          <span class="muted">Un voto por persona</span>
        <?php endif; ?>
      </div>
      <?php if (!$cerrada): ?>
      <div class="actions in" style="--d:1.7s">
        <a class="btn shine" href="#concepto">Votar</a>
      </div>
      <?php endif; ?>
    </div>
    <?php if (!$cerrada): ?>
    <a class="scroll-cue in" style="--d:2s" href="#concepto"><span>Deslizá</span><i></i></a>
    <?php endif; ?>
  </header>

  <main class="wrap">
    <?php if ($cerrada): ?>
    <section class="section" id="votar">
      <div class="box frame">
        <span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
        <p class="label">Votación cerrada</p>
        <h2 class="title">¡Gracias por participar!</h2>
        <p>Ya no se reciben votos. El resultado se va a anunciar pronto.</p>
      </div>
    </section>
    <?php else: ?>
    <section class="section concept" id="concepto" aria-labelledby="t-concepto">
      <p class="label">Antes de votar</p>
      <h2 class="title" id="t-concepto">Elección del mejor compañero del año</h2>
      <p class="lead">Te invitamos a votar de manera consciente, objetiva y responsable, dejando de lado las amistades, las afinidades personales y los vínculos de mayor cercanía.</p>
      <span class="rule"></span>
      <p>Al momento de elegir, te pedimos que tengas en cuenta aquellas actitudes y valores que reflejan el verdadero compañerismo:</p>
      <ul class="values">
        <li>La solidaridad</li>
        <li>La empatía</li>
        <li>El respeto</li>
        <li>La generosidad</li>
        <li>La buena predisposición</li>
        <li>La colaboración</li>
        <li>La capacidad de trabajar en equipo</li>
      </ul>
      <p>Recordá que el mejor compañero no es necesariamente aquel con quien mejor te llevás, sino quien, a través de sus acciones cotidianas, contribuye al bienestar de todos y a la construcción de un buen ambiente laboral.</p>
      <p class="closing">Tu voto es una oportunidad para reconocer a quien hace la diferencia en nuestro equipo.</p>
      <a class="btn shine" href="#votar">Ir a votar</a>
    </section>

    <section class="section" id="votar" aria-labelledby="t-votar">
      <form class="box frame reveal" id="form" novalidate>
        <span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
        <p class="label">Tu voto</p>
        <h2 class="title" id="t-votar">¿Quién es el mejor compañero del año?</h2>

        <div class="step">
          <label class="step-n" for="votante">1 · ¿Quién sos?</label>
          <div class="select-wrap">
            <select id="votante" name="votante" required>
              <option value="" selected disabled>Elegí tu nombre</option>
              <?php foreach (MC_CANDIDATOS as $n): ?>
              <option value="<?= e($n) ?>"><?= e($n) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
        </div>

        <fieldset class="step" style="border:0;margin:0;padding-inline:0">
          <legend class="step-n" style="padding:0;margin:0 auto 12px">2 · ¿A quién votás?</legend>
          <div class="opts" id="opts">
            <?php foreach (MC_CANDIDATOS as $i => $n): ?>
            <label class="opt"><input type="radio" name="elegido" value="<?= e($n) ?>"><span><?= e($n) ?></span></label>
            <?php endforeach; ?>
          </div>
        </fieldset>

        <div class="step">
          <span class="step-n">3 · Confirmá</span>
          <p class="choice" id="choice" aria-live="polite"><span class="muted">Todavía no elegiste</span></p>
          <div class="hp" aria-hidden="true"><label>Sitio web <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
          <button class="btn shine" type="submit" id="send" disabled>Confirmar voto</button>
          <p class="msg" id="msg" role="status"></p>
          <p class="small">Una vez enviado, el voto no se puede cambiar.</p>
        </div>
      </form>

      <div class="box frame pop" id="done" hidden>
        <span class="c tl"></span><span class="c tr"></span><span class="c bl"></span><span class="c br"></span>
        <div class="done-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div>
        <p class="label">Voto registrado</p>
        <h2 class="title" id="done-title">¡Gracias por votar!</h2>
        <p id="done-text">Tu voto quedó guardado. El resultado se conoce al cierre de la votación.</p>
        <button class="btn ghost" type="button" id="again">Votar con otro nombre</button>
      </div>
    </section>
    <?php endif; ?>

    <footer class="foot">
      <img class="logo" src="logo.webp" alt="MP Consultora Automotriz" width="855" height="194">
      <p>Mejor compañero 2026</p>
    </footer>
  </main>
</div>

<?php if (!$cerrada): ?>
<script>
(function () {
  var KEY = "mc2026_voto";
  function $(id) { return document.getElementById(id); }
  var form = $("form"), votante = $("votante"), send = $("send"), msg = $("msg"), choice = $("choice");
  var radios = form.querySelectorAll('input[name="elegido"]');
  var allowSelf = <?= MC_PERMITIR_AUTOVOTO ? 'true' : 'false' ?>;

  function store(get, val) {
    try { if (get) return localStorage.getItem(KEY); localStorage.setItem(KEY, val); } catch (err) { return null; }
  }
  function selected() { var r = form.querySelector('input[name="elegido"]:checked'); return r ? r.value : ""; }

  function refresh() {
    var me = votante.value;
    for (var i = 0; i < radios.length; i++) {
      var r = radios[i], self = !allowSelf && r.value === me;
      r.disabled = self;
      var tag = r.nextElementSibling.querySelector("em");
      if (self && !tag) { tag = document.createElement("em"); tag.textContent = "vos"; r.nextElementSibling.appendChild(tag); }
      if (!self && tag) tag.remove();
      if (self && r.checked) r.checked = false;
    }
    var pick = selected();
    choice.innerHTML = "";
    if (pick) { choice.textContent = "Votás a " + pick; }
    else { var s = document.createElement("span"); s.className = "muted"; s.textContent = me ? "Elegí a quién votás" : "Todavía no elegiste"; choice.appendChild(s); }
    send.disabled = !(me && pick);
    msg.textContent = ""; msg.className = "msg";
  }
  votante.addEventListener("change", refresh);
  for (var i = 0; i < radios.length; i++) radios[i].addEventListener("change", refresh);

  function showDone(name, already) {
    form.hidden = true; $("done").hidden = false;
    $("done-title").textContent = already ? "Ya votaste desde este dispositivo" : "¡Gracias por votar" + (name ? ", " + name.split(" ")[0] : "") + "!";
    $("done-text").textContent = already
      ? "Tu voto ya está registrado. Si alguien más quiere votar desde este celular, puede hacerlo con su nombre."
      : "Tu voto quedó guardado. El resultado se conoce al cierre de la votación.";
  }
  $("again").addEventListener("click", function () {
    $("done").hidden = true; form.hidden = false;
    form.reset(); refresh();
    votante.focus();
  });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var me = votante.value, pick = selected();
    if (!me || !pick) return;
    send.disabled = true; send.textContent = "Enviando…";
    fetch("votar.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ votante: me, elegido: pick, website: form.website.value })
    }).then(function (r) { return r.json().catch(function () { return { ok: false, mensaje: "No pudimos registrar el voto. Probá de nuevo." }; }); })
      .then(function (res) {
        if (res.ok) { store(false, me); showDone(me, false); return; }
        msg.textContent = res.mensaje || "No pudimos registrar el voto."; msg.className = "msg err";
        send.textContent = "Confirmar voto"; send.disabled = false;
      })
      .catch(function () {
        msg.textContent = "Sin conexión. Revisá tu internet y probá de nuevo."; msg.className = "msg err";
        send.textContent = "Confirmar voto"; send.disabled = false;
      });
  });

  if (store(true)) showDone(store(true), true);
  refresh();
})();
</script>
<?php endif; ?>
<script src="cielo.js?v=1"></script>
</body>
</html>
