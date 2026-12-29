/* Vista del cliente: muestra la card del link y permite descargarla en PDF */
(function(){
  const $=id=>document.getElementById(id);
  let plan,cia,cliente,pdf=null;
  function sinPlan(titulo,texto){
    $('cargando').outerHTML=`<div class="vacio"><h2></h2><p></p></div>`;
    document.querySelector('.vacio h2').textContent=titulo; document.querySelector('.vacio p').textContent=texto;
  }
  function ajustar(){ const w=Math.min(560,document.querySelector('.cliente').clientWidth-32); MP.ajustarEscala($('marco'),$('escala'),w); }
  async function generar(){ if(!pdf){ const blob=await MP.crearPDF(plan,cia,cliente); pdf={blob,nombre:MP.nombreArchivo(plan,cia,cliente)}; } return pdf; }
  async function conBoton(b,fn){ const t=b.innerHTML; b.disabled=true; b.lastChild.textContent='Generando…'; try{await fn();}catch(e){ if(e&&e.name!=='AbortError'){console.error(e);MP.aviso('No se pudo generar el PDF.');} } finally{ b.innerHTML=t; b.disabled=false; } }
  async function iniciar(){
    const l=MP.leerLink(); cliente=l.cliente;
    if(l.error) return sinPlan('No pudimos abrir este plan',l.error+' Pedile a tu ejecutivo que te lo vuelva a enviar.');
    if(!l.id&&!l.plan) return sinPlan('No hay ningún plan en este link','Pedile a tu ejecutivo de MP Consultora Automotriz que te envíe el link de tu plan.');
    const {cat}=await MP.cargarCatalogo();
    plan=l.plan; let ciaGuardada=null;
    if(!plan){
      const actual=cat.planes.find(p=>p.id===l.id);
      // el link apunta a la versión que se envió: si el plan cambió o se borró, se busca esa versión
      if(l.v&&(!actual||actual.v!==l.v)){ const d=await MP.planEnviado(l.id,l.v); if(d){ plan=d.plan; ciaGuardada=d.cia; } }
      plan=plan||actual;
    }
    if(!plan) return sinPlan('Este plan ya no está disponible','Pedile a tu ejecutivo de MP Consultora Automotriz que te envíe la versión actualizada.');
    cia=cat.companias[plan.cia]||ciaGuardada||{nombre:''};
    document.title=`${plan.nombre} · ${cia.nombre} | MP Consultora Automotriz`;
    if(cliente) $('sub').textContent='Propuesta para '+cliente;
    // se dibuja fuera de pantalla (visible) para poder medir y ajustar el texto
    const tmp=document.createElement('div'); tmp.style.cssText='position:fixed;left:-20000px;top:0;width:1080px;height:1350px';
    document.body.appendChild(tmp); await MPCard.render(tmp,plan,cia,{cliente,base:MP.base});
    $('escala').replaceChildren(...tmp.childNodes); tmp.remove();
    $('cargando').remove(); $('marco').hidden=false; $('acciones').hidden=false;
    if(MP.puedeCompartirArchivos()){ $('btnCompartir').hidden=false; $('acciones').classList.add('dos'); }
    ajustar(); addEventListener('resize',ajustar);
    MP.precargarLibs();
  }
  $('btnPdf').onclick=()=>conBoton($('btnPdf'),async()=>{ const r=await generar(); MP.descargar(r.blob,r.nombre); });
  $('btnCompartir').onclick=()=>conBoton($('btnCompartir'),async()=>{
    const r=await generar();
    try{ await MP.compartir(r.blob,r.nombre); }
    catch(e){ if(e.name!=='NotAllowedError') throw e;
      await MP.ventana({titulo:'El PDF está listo',botones:[{id:'no',txt:'Cerrar'},{id:'ok',txt:'Compartir',cls:'pri',antes:()=>MP.compartir(r.blob,r.nombre).catch(err=>{if(err.name!=='AbortError')throw err;})}]}); }
  });
  addEventListener('hashchange',()=>location.reload());
  iniciar().catch(e=>{console.error(e);sinPlan('No pudimos cargar el plan','Revisá tu conexión y volvé a abrir el link.');});
})();
