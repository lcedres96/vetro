/* Funciones compartidas: catálogo, links, PDF, avisos y ventanas */
(function(){
  const MP={};
  MP.base=document.documentElement.dataset.base||'';

  // ---- catálogo: primero la API (compartido); si no responde, el archivo base (solo lectura)
  MP.cargarCatalogo=async function(){
    try{
      const r=await fetch(MP.base+'api.php',{cache:'no-store'});
      const d=JSON.parse(await r.text());
      if(r.ok&&d&&Array.isArray(d.planes)&&d.companias) return {cat:d,api:true};
    }catch(e){}
    const r=await fetch(MP.base+'data/planes-base.json',{cache:'no-store'});
    return {cat:await r.json(),api:false};
  };
  MP.api=async function(cuerpo){
    let r,d;
    try{ r=await fetch(MP.base+'api.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cuerpo)}); d=JSON.parse(await r.text()); }
    catch(e){ throw Object.assign(new Error('No hay conexión con el catálogo.'),{codigo:0}); }
    if(!r.ok||!d.ok) throw Object.assign(new Error(d&&d.error||'Error del servidor.'),{codigo:r.status});
    return d;
  };

  // un plan puntual, en la versión exacta que se envió (aunque después se haya editado o borrado)
  MP.planEnviado=async function(id,v){
    try{
      const r=await fetch(MP.base+'api.php?plan='+encodeURIComponent(id)+'&v='+encodeURIComponent(v||''),{cache:'no-store'});
      const d=await r.json(); return r.ok&&d.ok?d:null;
    }catch(e){ return null; }
  };

  // ---- links: #p=<id>&v=<versión> si el plan está guardado; #d=<datos> si tiene cambios sin guardar. &c=<cliente>
  const b64=s=>{const b=new TextEncoder().encode(s);let t='';for(let i=0;i<b.length;i+=0x8000)t+=String.fromCharCode.apply(null,b.subarray(i,i+0x8000));return btoa(t).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
  const deb64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const t=atob(s);const b=new Uint8Array(t.length);for(let i=0;i<t.length;i++)b[i]=t.charCodeAt(i);return new TextDecoder().decode(b);};
  // precio: {monto:'$ 45.000', acl:'por mes'}. Va en el link, no en el catálogo. &pr=<monto>&pa=<aclaración>
  // varios planes: #ps=<lista>, cada uno {p,v} (guardado) o {d} (con cambios), más pr/pa
  const urlVer=()=>new URL('ver/',location.href.split('#')[0].split('?')[0].replace(/[^/]*$/,'')).href;
  const sinIds=plan=>{const {id,v,...resto}=plan;return resto;};
  MP.armarLink=function(plan,{guardado,cliente,version,precio}){
    const h=new URLSearchParams();
    if(guardado&&plan.id){ h.set('p',plan.id); if(version) h.set('v',version); }
    else h.set('d',b64(JSON.stringify(sinIds(plan))));
    if(precio&&precio.monto){ h.set('pr',precio.monto); if(precio.acl) h.set('pa',precio.acl); }
    if(cliente&&cliente.trim()) h.set('c',cliente.trim());
    return urlVer()+'#'+h.toString();
  };
  MP.armarLinkVarios=function(lista,cliente){
    const ps=lista.map(x=>{
      const o=x.guardado&&x.plan.id?{p:x.plan.id,v:x.version||''}:{d:sinIds(x.plan)};
      if(x.precio&&x.precio.monto){ o.pr=x.precio.monto; if(x.precio.acl) o.pa=x.precio.acl; }
      return o;
    });
    const h=new URLSearchParams(); h.set('ps',b64(JSON.stringify(ps)));
    if(cliente&&cliente.trim()) h.set('c',cliente.trim());
    return urlVer()+'#'+h.toString();
  };
  MP.leerLink=function(){
    const h=new URLSearchParams(location.hash.slice(1));
    let plan=null,error=null,varios=null;
    if(h.get('d')){try{plan=JSON.parse(deb64(h.get('d')));}catch(e){error='El link está incompleto o dañado.';}}
    if(h.get('ps')){
      try{ varios=JSON.parse(deb64(h.get('ps'))); if(!Array.isArray(varios)||!varios.length) throw 0;
        varios=varios.map(x=>({id:x.p||null,v:x.v||'',plan:x.d||null,precio:{monto:x.pr||'',acl:x.pa||''}})); }
      catch(e){ varios=null; error='El link está incompleto o dañado.'; }
    }
    return {id:h.get('p'),v:h.get('v')||'',plan,error,varios,cliente:h.get('c')||'',precio:{monto:h.get('pr')||'',acl:h.get('pa')||''}};
  };
  // "45000" o "45.000" → "$ 45.000"; cualquier otro texto queda como se escribió
  MP.fmtPrecio=function(s){
    s=String(s||'').trim(); if(!s) return '';
    if(/^\$?\s*\d[\d.]*$/.test(s)){ const n=s.replace(/\D/g,''); return '$ '+Number(n).toLocaleString('es-AR'); }
    return s;
  };

  // ---- PDF de la card
  const esSafari=/^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  MP.nombreArchivo=(plan,cia,cliente)=>['MP',cia&&cia.nombre,plan.nombre,cliente].filter(x=>x&&String(x).trim()).join(' - ').replace(/[\\/:*?"<>|]+/g,'').slice(0,120)+'.pdf';
  // La copia que se pasa a imagen trae la altura en px de cada texto (y de las filas de la lista).
  // Si al dibujarla un título corta en una línea más, se pisaría con la descripción: se sueltan esas alturas.
  MP.soltarAlturas=function({root}){
    root.querySelectorAll('.head,.head *,.panel,.panel *,.para,.para *,.fd,.fd *').forEach(e=>{
      if(e.tagName==='IMG'||e.closest('.ck,svg')) return;
      e.style.height='auto';
      if(e.classList.contains('lista')){ e.style.gridTemplateRows='none'; e.style.gridAutoRows='auto'; }
    });
  };
  // librerías del PDF (~800 KB): se bajan en segundo plano, después de mostrar la card
  let libs=null;
  const cargarScript=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('No se pudo cargar '+src));document.head.appendChild(s);});
  MP.cargarLibs=function(){
    if(!libs) libs=Promise.all([
      window.htmlToImage?0:cargarScript(MP.base+'assets/lib/html-to-image.js'),
      window.jspdf?0:cargarScript(MP.base+'assets/lib/jspdf.umd.min.js')
    ]).catch(e=>{libs=null;throw e;});
    return libs;
  };
  MP.precargarLibs=function(){ const f=()=>MP.cargarLibs().catch(()=>{}); window.requestIdleCallback?requestIdleCallback(f,{timeout:2500}):setTimeout(f,1200); };
  MP.nombreArchivoVarios=(n,cliente)=>['MP','Propuesta '+n+' planes',cliente].filter(x=>x&&String(x).trim()).join(' - ').replace(/[\\/:*?"<>|]+/g,'').slice(0,120)+'.pdf';
  // un PDF con una página por plan. lista: [{plan,cia,precio}]
  MP.crearPDFVarios=async function(lista,cliente){
    await MP.cargarLibs();
    const {jsPDF}=window.jspdf;
    const pdf=new jsPDF({orientation:'portrait',unit:'pt',format:[810,1012.5],compress:true});
    const titulo=lista.length===1?`${lista[0].plan.nombre} · ${lista[0].cia?lista[0].cia.nombre:''}`:'Propuesta de planes'+(cliente?' · '+cliente:'');
    pdf.setProperties({title:titulo,author:'MP Consultora Automotriz',creator:'mundoplan.com.ar'});
    for(let i=0;i<lista.length;i++){
      const {plan,cia,precio}=lista[i];
      const host=document.createElement('div');
      host.style.cssText='position:fixed;left:-20000px;top:0;width:1080px;height:1350px;pointer-events:none';
      document.body.appendChild(host);
      try{
        await MPCard.render(host,plan,cia,{cliente,precio,base:MP.base});
        const nodo=host.firstElementChild;
        const op={pixelRatio:2,width:1080,height:1350,backgroundColor:'#ffffff',onClone:MP.soltarAlturas};
        let lienzo=await htmlToImage.toCanvas(nodo,op);
        if(esSafari) lienzo=await htmlToImage.toCanvas(nodo,op); // Safari a veces omite imágenes en la primera pasada
        if(i) pdf.addPage([810,1012.5],'portrait');
        pdf.addImage(lienzo.toDataURL('image/jpeg',0.92),'JPEG',0,0,810,1012.5,undefined,'FAST');
      } finally { host.remove(); }
    }
    return pdf.output('blob');
  };
  MP.crearPDF=(plan,cia,cliente,precio)=>MP.crearPDFVarios([{plan,cia,precio}],cliente);
  MP.descargar=function(blob,nombre){
    const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=nombre;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();
    setTimeout(()=>{a.remove();URL.revokeObjectURL(u);},30000);
  };
  MP.puedeCompartirArchivos=function(){
    try{return !!(navigator.canShare&&navigator.canShare({files:[new File(['x'],'x.pdf',{type:'application/pdf'})]}));}catch(e){return false;}
  };
  MP.compartir=async function(blob,nombre,texto){
    const f=new File([blob],nombre,{type:'application/pdf'});
    await navigator.share({files:[f],title:nombre.replace(/\.pdf$/,''),text:texto||''});
  };

  // ---- avisos y ventanas
  let tt;
  MP.aviso=function(msg){
    let t=document.querySelector('.toast'); if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.appendChild(t);}
    t.textContent=msg; t.classList.add('ver'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('ver'),2600);
  };
  // ventana propia: devuelve una promesa con el botón elegido (o null si se cierra)
  MP.ventana=function({titulo,texto,html,botones}){
    return new Promise(res=>{
      const v=document.createElement('div'); v.className='velo';
      v.innerHTML=`<div class="modal" role="dialog" aria-modal="true"><h3></h3><p></p><div class="cuerpo"></div><div class="err"></div><div class="pie"></div></div>`;
      v.querySelector('h3').textContent=titulo||''; const p=v.querySelector('p'); if(texto)p.textContent=texto; else p.remove();
      if(html) v.querySelector('.cuerpo').innerHTML=html;
      const pie=v.querySelector('.pie');
      const cerrar=val=>{v.remove();document.removeEventListener('keydown',tecla);res(val);};
      const tecla=e=>{if(e.key==='Escape')cerrar(null);};
      document.addEventListener('keydown',tecla);
      v.addEventListener('mousedown',e=>{if(e.target===v)cerrar(null);});
      (botones||[{id:'ok',txt:'Aceptar',cls:'pri'}]).forEach(b=>{
        const el=document.createElement('button'); el.className='btn '+(b.cls||''); el.textContent=b.txt; el.type='button';
        el.onclick=async()=>{
          if(b.antes){ v.querySelector('.err').textContent=''; el.disabled=true;
            try{ const r=await b.antes(v); if(r===false){el.disabled=false;return;} }catch(e){ v.querySelector('.err').textContent=e.message; el.disabled=false; return; } }
          cerrar(b.id);
        };
        pie.appendChild(el);
      });
      document.body.appendChild(v);
      const foco=v.querySelector('input,textarea,select')||pie.lastElementChild; setTimeout(()=>foco&&foco.focus(),30);
    });
  };

  // ---- escala de la vista previa
  MP.ajustarEscala=function(marco,escala,anchoMax,altoMax){
    const s=Math.min(anchoMax/1080,(altoMax||1e9)/1350);
    marco.style.width=Math.floor(1080*s)+'px'; marco.style.height=Math.floor(1350*s)+'px';
    escala.style.transform=`scale(${s})`;
  };
  window.MP=MP;
})();
