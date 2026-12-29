/* Vista del cliente: muestra la card (o las cards) del link y permite descargarlas en un PDF */
(function(){
  const $=id=>document.getElementById(id);
  let lista=[],cliente,pdf=null;
  function sinPlan(titulo,texto){
    $('cargando').outerHTML=`<div class="vacio"><h2></h2><p></p></div>`;
    document.querySelector('.vacio h2').textContent=titulo; document.querySelector('.vacio p').textContent=texto;
  }
  function ajustar(){
    const w=Math.min(560,document.querySelector('.cliente').clientWidth-32);
    document.querySelectorAll('#cards .marco').forEach(m=>MP.ajustarEscala(m,m.firstElementChild,w));
  }
  async function generar(){
    if(!pdf){
      const blob=await MP.crearPDFVarios(lista,cliente);
      pdf={blob,nombre:lista.length===1?MP.nombreArchivo(lista[0].plan,lista[0].cia,cliente):MP.nombreArchivoVarios(lista.length,cliente)};
    }
    return pdf;
  }
  async function conBoton(b,fn){ const t=b.innerHTML; b.disabled=true; b.lastChild.textContent='Generando…'; try{await fn();}catch(e){ if(e&&e.name!=='AbortError'){console.error(e);MP.aviso('No se pudo generar el PDF.');} } finally{ b.innerHTML=t; b.disabled=false; } }

  // busca el plan del link: el guardado en la versión enviada, o el que viene adentro del link
  async function resolver(cat,x){
    let plan=x.plan, ciaGuardada=null;
    if(!plan&&x.id){
      const actual=cat.planes.find(p=>p.id===x.id);
      // el link apunta a la versión que se envió: si el plan cambió o se borró, se busca esa versión
      if(x.v&&(!actual||actual.v!==x.v)){ const d=await MP.planEnviado(x.id,x.v); if(d){ plan=d.plan; ciaGuardada=d.cia; } }
      plan=plan||actual;
    }
    if(!plan) return null;
    return {plan,cia:cat.companias[plan.cia]||ciaGuardada||{nombre:''},precio:x.precio&&x.precio.monto?x.precio:null};
  }

  async function iniciar(){
    const l=MP.leerLink(); cliente=l.cliente;
    if(l.error) return sinPlan('No pudimos abrir este plan',l.error+' Pedile a tu ejecutivo que te lo vuelva a enviar.');
    const pedidos=l.varios||((l.id||l.plan)?[{id:l.id,v:l.v,plan:l.plan,precio:l.precio}]:[]);
    if(!pedidos.length) return sinPlan('No hay ningún plan en este link','Pedile a tu ejecutivo de MP Consultora Automotriz que te envíe el link de tu plan.');
    const {cat}=await MP.cargarCatalogo();
    const res=await Promise.all(pedidos.map(x=>resolver(cat,x)));
    lista=res.filter(Boolean);
    if(!lista.length) return sinPlan(pedidos.length>1?'Estos planes ya no están disponibles':'Este plan ya no está disponible','Pedile a tu ejecutivo de MP Consultora Automotriz que te envíe la versión actualizada.');
    const varios=lista.length>1;
    document.title=varios?`Propuesta de ${lista.length} planes | MP Consultora Automotriz`:`${lista[0].plan.nombre} · ${lista[0].cia.nombre} | MP Consultora Automotriz`;
    $('sub').textContent=[cliente&&'Propuesta para '+cliente,varios&&lista.length+' planes'].filter(Boolean).join(' · ');
    // cada card se dibuja fuera de pantalla (visible) para poder medir y ajustar el texto
    for(const x of lista){
      const tmp=document.createElement('div'); tmp.style.cssText='position:fixed;left:-20000px;top:0;width:1080px;height:1350px';
      document.body.appendChild(tmp); await MPCard.render(tmp,x.plan,x.cia,{cliente,precio:x.precio,base:MP.base});
      const marco=document.createElement('div'); marco.className='marco';
      const esc=document.createElement('div'); esc.className='escala'; esc.replaceChildren(...tmp.childNodes); tmp.remove();
      marco.appendChild(esc); $('cards').appendChild(marco);
    }
    if(res.length>lista.length) MP.aviso('Alguno de los planes ya no está disponible.');
    if(varios) $('btnPdf').lastChild.textContent=`Descargar PDF (${lista.length} planes)`;
    $('cargando').remove(); $('cards').hidden=false; $('acciones').hidden=false;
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
