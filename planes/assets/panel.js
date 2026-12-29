/* Panel del ejecutivo: elegir, editar, guardar y enviar la card de un plan */
(function(){
  const $=id=>document.getElementById(id);
  const S={cat:null,api:false,clave:'',ciaId:null,planId:null,borrador:null,original:null,pdf:null};
  try{S.clave=sessionStorage.getItem('mpClave')||'';}catch(e){}
  const clon=o=>JSON.parse(JSON.stringify(o));
  const NUEVA_CIA='__nueva', NUEVO_PLAN='__nuevo';

  // ---------- datos del plan
  function normalizar(p){
    const n={id:p.id||'',cia:p.cia,cat:(p.cat||'').trim(),nombre:(p.nombre||'').trim(),bajada:(p.bajada||'').trim(),
      chips:(p.chips||[]).map(c=>String(c).trim()).filter(Boolean).slice(0,3),
      items:(p.items||[]).map(([t,d])=>[String(t||'').trim(),String(d||'').trim()]).filter(it=>it[0])};
    if(p.incluye&&p.incluye.titulo&&(p.incluye.lista||[]).length){
      const l=p.incluye.lista.map(x=>String(x).trim()).filter(Boolean);
      if(p.incluye.titulo.trim()&&l.length) n.incluye={titulo:p.incluye.titulo.trim(),lista:l};
    }
    return n;
  }
  const firma=p=>JSON.stringify(normalizar(p));
  const sucio=()=>S.original===null||firma(S.borrador)!==S.original;
  const cia=()=>S.cat.companias[S.borrador?S.borrador.cia:S.ciaId];
  const planesDe=id=>S.cat.planes.filter(p=>p.cia===id);
  const cliente=()=>$('cliente').value.trim();
  const precio=()=>{ const m=MP.fmtPrecio($('precio').value); return m?{monto:m,acl:$('precioAcl').value.trim()}:null; };
  const firmaPrecio=pr=>pr?pr.monto+'|'+pr.acl:'';

  // ---------- selects
  function llenarCias(){
    const s=$('selCia'); s.innerHTML='';
    Object.entries(S.cat.companias).forEach(([id,c])=>s.add(new Option(c.nombre,id)));
    if(S.api) s.add(new Option('＋ Nueva compañía…',NUEVA_CIA));
    s.value=S.ciaId;
  }
  // buscador de planes: "M" lleva a Plan M, "15" a Auto Max 15. Primero busca en la compañía elegida y, si no hay nada, en las demás
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  const sinPlan=s=>norm(s).replace(/^plan /,'');
  function buscarPlanes(q,todas){
    q=sinPlan(q); const ps=todas?S.cat.planes:planesDe(S.ciaId);
    if(!q) return ps.map(p=>({p,r:3}));
    const rango=p=>{const n=sinPlan(p.nombre); const c=norm((S.cat.companias[p.cia]||{}).nombre);
      return n===q?0:n.split(' ').includes(q)?0.5:n.startsWith(q)?1:n.split(' ').some(w=>w.startsWith(q))?2:norm(p.nombre).includes(q)?3:c.split(' ').some(w=>w.startsWith(q))?4:9;};
    return ps.map(p=>({p,r:rango(p)})).filter(x=>x.r<9).sort((a,b)=>a.r-b.r);
  }
  function llenarPlanes(){
    const s=$('selPlan'); s.innerHTML='';
    const lista=buscarPlanes($('buscarPlan').value).map(x=>x.p);
    lista.forEach(p=>s.add(new Option(p.nombre,p.id)));
    if(!S.planId) s.add(new Option('Plan nuevo (sin guardar)',NUEVO_PLAN));
    else if(!lista.some(p=>p.id===S.planId)){
      const otras=lista.length?[]:buscarPlanes($('buscarPlan').value,true);
      const o=new Option(lista.length?'— Elegí un plan —':otras.length?'Está en otra compañía: Enter para ir a '+otras[0].p.nombre:'Ningún plan coincide',''); o.disabled=true; s.add(o,0);
    }
    s.value=S.planId&&lista.some(p=>p.id===S.planId)?S.planId:S.planId?'':NUEVO_PLAN;
  }
  async function irAlPlan(forzar){
    const q=$('buscarPlan').value; llenarPlanes(); if(!sinPlan(q)) return;
    let l=buscarPlanes(q); if(!l.length) l=buscarPlanes(q,true);
    const top=l[0];
    if(!top||top.p.id===S.planId) return;
    if(forzar||l.length===1||top.r<1&&!(l[1]&&l[1].r===top.r)){ if(await confirmarDescarte()) cargarPlan(top.p.id); }
  }
  function llenarCategorias(){
    const cats=[...new Set(S.cat.planes.map(p=>p.cat).filter(Boolean))];
    $('listaCats').innerHTML=cats.map(c=>`<option value="${MPCard.esc(c)}">`).join('');
  }

  // ---------- formulario
  function llenarForm(){
    const p=S.borrador;
    $('fCat').value=p.cat||''; $('fNombre').value=p.nombre||''; $('fBajada').value=p.bajada||'';
    document.querySelectorAll('.fChip').forEach((el,i)=>el.value=(p.chips||[])[i]||'');
    const inc=!!(p.incluye&&p.incluye.titulo);
    $('fIncluye').checked=inc; $('bloqueIncluye').hidden=!inc;
    $('fIncTit').value=inc?p.incluye.titulo:''; $('fIncLista').value=inc?p.incluye.lista.join('\n'):'';
    dibujarCoberturas();
  }
  function leerForm(){
    const p=S.borrador;
    p.cat=$('fCat').value; p.nombre=$('fNombre').value; p.bajada=$('fBajada').value;
    p.chips=[...document.querySelectorAll('.fChip')].map(e=>e.value);
    if($('fIncluye').checked) p.incluye={titulo:$('fIncTit').value,lista:$('fIncLista').value.split('\n')};
    else delete p.incluye;
  }
  const ICO={arriba:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 15l6-6 6 6"/></svg>',
    abajo:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>',
    quitar:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
  function dibujarCoberturas(){
    const c=$('coberturas'), its=S.borrador.items; c.innerHTML='';
    its.forEach((it,i)=>{
      const d=document.createElement('div'); d.className='cob';
      d.innerHTML=`<div class="herr"><span class="n">COBERTURA ${i+1}</span>
        <button class="ico" data-a="arriba" title="Subir" aria-label="Subir" ${i===0?'disabled':''}>${ICO.arriba}</button>
        <button class="ico" data-a="abajo" title="Bajar" aria-label="Bajar" ${i===its.length-1?'disabled':''}>${ICO.abajo}</button>
        <button class="ico" data-a="quitar" title="Quitar" aria-label="Quitar" ${its.length===1?'disabled':''}>${ICO.quitar}</button></div>
        <input class="campo" data-k="0" maxlength="90" placeholder="Título (ej.: Granizo)">
        <input class="campo" data-k="1" maxlength="160" placeholder="Detalle (opcional)">`;
      d.querySelector('[data-k="0"]').value=it[0]||''; d.querySelector('[data-k="1"]').value=it[1]||'';
      d.querySelectorAll('input').forEach(inp=>inp.addEventListener('input',()=>{its[i][+inp.dataset.k]=inp.value;cambio();}));
      d.querySelectorAll('.ico').forEach(b=>b.addEventListener('click',()=>{
        const a=b.dataset.a;
        if(a==='quitar') its.splice(i,1);
        else{const j=a==='arriba'?i-1:i+1;[its[i],its[j]]=[its[j],its[i]];}
        dibujarCoberturas(); cambio();
      }));
      c.appendChild(d);
    });
    $('btnAgregar').disabled=its.length>=20;
  }

  // ---------- vista previa y estado
  let tRender=null, turno=0;
  function cambio(){ S.pdf=null; actualizarEstado(); clearTimeout(tRender); tRender=setTimeout(dibujarPrevia,120); }
  async function dibujarPrevia(){
    const t=++turno; const tmp=document.createElement('div'); tmp.style.cssText='position:fixed;left:-20000px;top:0;width:1080px;height:1350px';
    document.body.appendChild(tmp);
    const r=await MPCard.render(tmp,normalizar(S.borrador),cia(),{cliente:cliente(),precio:precio(),base:MP.base});
    if(t===turno){ $('escala').replaceChildren(...tmp.childNodes); avisoTamano(r); }
    tmp.remove();
  }
  function avisoTamano(r){
    const m=[];
    if(!r.ok||r.chica) m.push('Esta card tiene mucho texto y la letra queda chica: conviene acortar coberturas o descripciones.');
    if(r.sinDestacados) m.push('Para que entre todo se ocultaron los destacados.');
    $('avisoCard').textContent=m.join(' '); $('avisoCard').hidden=!m.length;
  }
  function actualizarEstado(){
    const nuevo=!S.planId, sc=sucio();
    const e=$('estadoPlan'); e.classList.toggle('sucio',sc);
    e.innerHTML=nuevo?'<b>Plan nuevo</b>Todavía no está en el catálogo':sc?'<b>Cambios sin guardar</b>Guardalos para que los vea todo el equipo':'<b>Sin cambios</b>Plan guardado en el catálogo';
    $('btnGuardar').disabled=!S.api||!sc; $('btnDescartar').disabled=!sc||nuevo&&!S.planIdPrevio; $('btnBorrar').disabled=!S.api||nuevo;
    const n=$('notaLink'); n.className='nota';
    if(!S.api){n.textContent='Catálogo compartido sin conexión: podés armar y enviar cards, pero no guardar cambios.';n.classList.add('aviso');}
    else if(sc){n.textContent=nuevo?'El link y el PDF muestran este plan aunque todavía no esté guardado.':'El link y el PDF muestran tu versión con cambios.';n.classList.add('aviso');}
    else n.textContent='El cliente abre la card en el link y la puede descargar en PDF.';
  }
  function ajustar(){
    const prev=document.querySelector('.prev'); const w=prev.clientWidth-38;
    const h=innerWidth>900?innerHeight-78-36-118:1e9;
    MP.ajustarEscala($('marco'),$('escala'),w,Math.max(h,300));
  }

  // ---------- cambiar de plan
  async function confirmarDescarte(){
    if(!sucio()||(!S.planId&&firma(S.borrador)===firma(plantilla()))) return true;
    const r=await MP.ventana({titulo:'Tenés cambios sin guardar',texto:'Si cambiás de plan, se pierden los cambios de este.',botones:[{id:'no',txt:'Seguir editando'},{id:'si',txt:'Descartar cambios',cls:'peligro'}]});
    return r==='si';
  }
  function plantilla(){return {id:'',cia:S.ciaId,cat:'',nombre:'',bajada:'',chips:[],items:[['','']]};}
  function cargarPlan(id){
    const p=S.cat.planes.find(x=>x.id===id);
    if(!p){ nuevoPlan(); return; }
    S.ciaId=p.cia; S.planId=p.id; S.borrador=clon(p); if(!S.borrador.items.length)S.borrador.items=[['','']];
    S.original=firma(p); $('selCia').value=S.ciaId; llenarPlanes(); llenarForm(); cambio();
  }
  function nuevoPlan(desde){
    S.planIdPrevio=S.planId; S.planId=null; S.original=null;
    S.borrador=desde?Object.assign(clon(desde),{id:'',nombre:(desde.nombre||'')+' (copia)'}):plantilla();
    S.borrador.cia=S.ciaId; llenarPlanes(); llenarForm(); cambio();
    setTimeout(()=>$('fNombre').focus(),50);
  }

  // ---------- clave del equipo
  async function pedirClave(){
    if(!S.api){MP.aviso('El catálogo compartido no está conectado.');return null;}
    if(S.clave) return S.clave;
    let tiene=true; try{const r=await fetch(MP.base+'api.php?estado=1',{cache:'no-store'});tiene=(await r.json()).clave;}catch(e){}
    if(!tiene){
      const r=await MP.ventana({titulo:'Crear la clave del equipo',texto:'Es la primera vez que se guarda algo en el catálogo. Elegí una clave para el equipo de ejecutivos (mínimo 8 caracteres). Se va a pedir para guardar o borrar planes.',
        html:'<label for="c1">Clave nueva</label><input id="c1" type="password" class="campo" autocomplete="new-password"><label for="c2">Repetila</label><input id="c2" type="password" class="campo" autocomplete="new-password">',
        botones:[{id:'no',txt:'Cancelar'},{id:'ok',txt:'Crear clave',cls:'pri',antes:async v=>{
          const a=v.querySelector('#c1').value,b=v.querySelector('#c2').value;
          if(a.length<8) throw new Error('La clave tiene que tener al menos 8 caracteres.');
          if(a!==b) throw new Error('Las dos claves no coinciden.');
          await MP.api({accion:'crear_clave',clave_nueva:a}); S.clave=a;
        }}]});
      if(r!=='ok') return null;
    } else {
      const r=await MP.ventana({titulo:'Clave del equipo',texto:'Para guardar cambios en el catálogo compartido, ingresá la clave del equipo.',
        html:'<label for="c1">Clave</label><input id="c1" type="password" class="campo" autocomplete="current-password">',
        botones:[{id:'no',txt:'Cancelar'},{id:'ok',txt:'Continuar',cls:'pri',antes:async v=>{
          const a=v.querySelector('#c1').value; if(!a) throw new Error('Ingresá la clave.');
          await MP.api({accion:'verificar',clave:a}); S.clave=a;
        }}]});
      if(r!=='ok') return null;
    }
    try{sessionStorage.setItem('mpClave',S.clave);}catch(e){}
    return S.clave;
  }
  async function conClave(accion){
    const clave=await pedirClave(); if(!clave) return null;
    try{ return await MP.api(Object.assign({clave},accion)); }
    catch(e){
      if(e.codigo===401){ S.clave=''; try{sessionStorage.removeItem('mpClave');}catch(_){} MP.aviso('La clave no es correcta. Probá de nuevo.'); }
      else MP.aviso(e.message);
      return null;
    }
  }

  // ---------- guardar / borrar / descartar
  async function guardar(){
    leerForm(); const p=normalizar(S.borrador);
    if(!p.nombre){MP.aviso('Falta el nombre del plan.');$('fNombre').focus();return;}
    if(!p.items.length){MP.aviso('Agregá al menos una cobertura.');return;}
    const b=$('btnGuardar'); b.disabled=true; b.textContent='Guardando…';
    const r=await conClave({accion:'guardar_plan',plan:p});
    b.textContent='Guardar en el catálogo';
    if(!r){actualizarEstado();return;}
    S.cat=r.catalogo; llenarCategorias(); cargarPlan(r.plan.id); MP.aviso('Plan guardado en el catálogo.');
  }
  async function borrar(){
    const p=S.cat.planes.find(x=>x.id===S.planId); if(!p) return;
    const ok=await MP.ventana({titulo:`¿Borrar ${p.nombre}?`,texto:`Se quita del catálogo para todo el equipo. Los links que ya se enviaron de este plan van a dejar de funcionar. Queda una copia de respaldo en el servidor.`,
      botones:[{id:'no',txt:'Cancelar'},{id:'si',txt:'Borrar plan',cls:'pri'}]});
    if(ok!=='si') return;
    const r=await conClave({accion:'borrar_plan',id:p.id}); if(!r) return;
    S.cat=r.catalogo; const resto=planesDe(S.ciaId); MP.aviso('Plan borrado.');
    if(resto.length) cargarPlan(resto[0].id); else nuevoPlan();
  }
  function descartar(){ if(S.planId) cargarPlan(S.planId); else if(S.planIdPrevio) cargarPlan(S.planIdPrevio); }

  // ---------- nueva compañía
  function achicarLogo(file){
    return new Promise((res,rej)=>{
      if(!/^image\/(png|jpeg|webp)$/.test(file.type)) return rej(new Error('El logo tiene que ser PNG, JPG o WebP.'));
      const img=new Image(); const u=URL.createObjectURL(file);
      img.onload=()=>{
        const k=Math.min(1,940/img.width,240/img.height); const c=document.createElement('canvas');
        c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
        c.getContext('2d').drawImage(img,0,0,c.width,c.height); URL.revokeObjectURL(u);
        res(c.toDataURL('image/png'));
      };
      img.onerror=()=>rej(new Error('No se pudo leer la imagen.')); img.src=u;
    });
  }
  // el input de archivo vive en la ventana: se engancha al abrirse
  document.addEventListener('change',async e=>{
    if(e.target.id!=='nc2'||!e.target.files[0]) return;
    const pv=document.getElementById('nc3');
    try{ const d=await achicarLogo(e.target.files[0]); pv.innerHTML=`<img src="${d}" alt="">`; setLogo(d); }
    catch(err){ pv.textContent=err.message; setLogo(null); }
  });
  let setLogo=()=>{};

  // ---------- copia y versiones anteriores del catálogo
  function aplicarCatalogo(cat){
    S.cat=cat; if(!S.cat.companias[S.ciaId]) S.ciaId=Object.keys(S.cat.companias)[0];
    llenarCias(); llenarCategorias(); $('buscarPlan').value='';
    const p=S.cat.planes.find(x=>x.id===S.planId)||planesDe(S.ciaId)[0];
    if(p) cargarPlan(p.id); else nuevoPlan();
  }
  async function descargarCopia(){
    try{
      const r=await fetch(MP.base+'api.php',{cache:'no-store'}); const d=await r.json();
      if(!r.ok||!Array.isArray(d.planes)) throw new Error();
      MP.descargar(new Blob([JSON.stringify(d,null,1)],{type:'application/json'}),'catalogo-planes-'+new Date().toISOString().slice(0,10)+'.json');
      MP.aviso('Copia del catálogo descargada.');
    }catch(e){ MP.aviso('No se pudo descargar la copia.'); }
  }
  const fecha=f=>new Date(f).toLocaleString('es-AR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
  async function versiones(){
    if(!(await confirmarDescarte())) return;
    const r=await conClave({accion:'listar_respaldos'}); if(!r) return;
    const filas=r.respaldos.map(x=>`<div class="vfila"><div><b>${fecha(x.fecha)}</b><span>${x.planes} planes · ${x.companias} compañías</span></div><button class="btn chico" type="button" data-restaurar="${MPCard.esc(x.archivo)}">Restaurar</button></div>`).join('')
      ||'<div class="ayuda">Todavía no hay versiones anteriores: se guarda una cada vez que alguien cambia el catálogo.</div>';
    await MP.ventana({titulo:'Versiones anteriores del catálogo',
      texto:'Cada vez que alguien guarda un cambio queda una copia de cómo estaba antes (las últimas 40). Restaurar no borra nada: la versión actual también queda guardada.',
      html:`<div class="vlista">${filas}</div><label for="subirCopia">O subí una copia descargada (.json)</label><input id="subirCopia" type="file" class="campo" accept="application/json,.json">`,
      botones:[{id:'no',txt:'Cerrar'}]});
  }
  const cerrarVentanaDe=el=>{ const b=el.closest('.velo')&&el.closest('.velo').querySelector('.pie button'); if(b) b.click(); };
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-restaurar]'); if(!b) return;
    const ok=await MP.ventana({titulo:'¿Restaurar esta versión?',texto:'El catálogo vuelve a como estaba en esa fecha, para todo el equipo. La versión actual queda guardada por si hay que volver.',
      botones:[{id:'no',txt:'Cancelar'},{id:'si',txt:'Restaurar',cls:'pri'}]});
    if(ok!=='si') return;
    const r=await conClave({accion:'restaurar',archivo:b.dataset.restaurar}); if(!r) return;
    cerrarVentanaDe(b); aplicarCatalogo(r.catalogo); MP.aviso('Catálogo restaurado.');
  });
  document.addEventListener('change',async e=>{
    if(e.target.id!=='subirCopia'||!e.target.files[0]) return;
    const inp=e.target; let cat;
    try{ cat=JSON.parse(await inp.files[0].text()); if(!cat||!Array.isArray(cat.planes)||!cat.companias) throw new Error(); }
    catch(err){ inp.value=''; MP.aviso('Ese archivo no es una copia del catálogo.'); return; }
    const ok=await MP.ventana({titulo:'¿Reemplazar el catálogo por esta copia?',texto:`La copia tiene ${cat.planes.length} planes de ${Object.keys(cat.companias).length} compañías. El catálogo actual queda guardado en las versiones anteriores.`,
      botones:[{id:'no',txt:'Cancelar'},{id:'si',txt:'Reemplazar',cls:'pri'}]});
    if(ok!=='si'){ inp.value=''; return; }
    const r=await conClave({accion:'importar',catalogo:cat}); if(!r){ inp.value=''; return; }
    cerrarVentanaDe(inp); aplicarCatalogo(r.catalogo); MP.aviso('Catálogo reemplazado por la copia.');
  });

  // ---------- enviar
  const linkActual=()=>{
    const guardado=!!S.planId&&!sucio(), orig=guardado&&S.cat.planes.find(p=>p.id===S.planId);
    return MP.armarLink(normalizar(S.borrador),{guardado,cliente:cliente(),version:orig&&orig.v,precio:precio()});
  };
  async function copiar(){
    const l=linkActual();
    try{ await navigator.clipboard.writeText(l); MP.aviso('Link copiado.'); }
    catch(e){ await MP.ventana({titulo:'Link de la card',html:`<textarea class="campo" rows="4" readonly>${MPCard.esc(l)}</textarea>`,botones:[{id:'ok',txt:'Listo',cls:'pri'}]}); }
  }
  function whatsapp(){
    const p=normalizar(S.borrador), c=cliente().split(/\s+/)[0];
    const txt=`¡Hola${c?' '+c:''}! Te comparto el detalle del ${p.nombre||'plan'} de ${cia().nombre}: ${linkActual()}`;
    window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank','noopener');
  }
  async function generarPDF(){
    const p=normalizar(S.borrador), clave=firma(p)+'|'+cliente()+'|'+firmaPrecio(precio());
    if(S.pdf&&S.pdf.clave===clave) return S.pdf;
    const blob=await MP.crearPDF(p,cia(),cliente(),precio());
    S.pdf={clave,blob,nombre:MP.nombreArchivo(p,cia(),cliente())}; return S.pdf;
  }
  async function conBoton(b,fn){ const t=b.innerHTML; b.disabled=true; b.lastChild.textContent='Generando…'; try{await fn();}catch(e){ if(e&&e.name!=='AbortError'){console.error(e);MP.aviso('No se pudo generar el PDF.');} } finally{ b.innerHTML=t; b.disabled=false; } }
  function pdf(){ return conBoton($('btnPdf'),async()=>{ const r=await generarPDF(); MP.descargar(r.blob,r.nombre); MP.aviso('PDF descargado.'); }); }
  function compartirPDF(){ return conBoton($('btnCompartir'),async()=>{
    const r=await generarPDF();
    try{ await MP.compartir(r.blob,r.nombre); }
    catch(e){
      if(e.name!=='NotAllowedError') throw e;
      // el navegador pide un toque nuevo después de generar el archivo
      await MP.ventana({titulo:'El PDF está listo',botones:[{id:'no',txt:'Cerrar'},{id:'ok',txt:'Compartir',cls:'pri',antes:()=>MP.compartir(r.blob,r.nombre).catch(err=>{if(err.name!=='AbortError')throw err;})}]});
    }
  }); }

  // ---------- propuesta: varios planes (cada uno con su precio) para el mismo cliente
  let prop=[]; try{prop=JSON.parse(sessionStorage.getItem('mpProp')||'[]');}catch(e){prop=[];}
  let propPdf=null;
  const guardarProp=()=>{ propPdf=null; try{sessionStorage.setItem('mpProp',JSON.stringify(prop));}catch(e){} dibujarProp(); };
  function dibujarProp(){
    const c=$('listaProp'); c.innerHTML='';
    prop.forEach((x,i)=>{
      const ci=S.cat&&S.cat.companias[x.plan.cia]||{nombre:''};
      const d=document.createElement('div'); d.className='pfila';
      d.innerHTML=`<div class="txt"><b></b><span></span></div>
        <button class="ico" data-a="arriba" title="Subir" aria-label="Subir" ${i===0?'disabled':''}>${ICO.arriba}</button>
        <button class="ico" data-a="abajo" title="Bajar" aria-label="Bajar" ${i===prop.length-1?'disabled':''}>${ICO.abajo}</button>
        <button class="ico" data-a="quitar" title="Quitar" aria-label="Quitar">${ICO.quitar}</button>`;
      d.querySelector('b').textContent=`${i+1}. ${x.plan.nombre} · ${ci.nombre}`;
      d.querySelector('span').textContent=x.precio?`${x.precio.monto}${x.precio.acl?' '+x.precio.acl:''}`:'Sin precio'+(x.guardado?'':' · con cambios sin guardar');
      d.querySelectorAll('.ico').forEach(b=>b.addEventListener('click',()=>{
        const a=b.dataset.a;
        if(a==='quitar') prop.splice(i,1); else{const j=a==='arriba'?i-1:i+1;[prop[i],prop[j]]=[prop[j],prop[i]];}
        guardarProp();
      }));
      c.appendChild(d);
    });
    const hay=prop.length>0;
    $('accProp').hidden=!hay; $('btnVaciarProp').hidden=!hay;
    $('btnAgregarProp').disabled=prop.length>=10;
    $('btnPropPdf').lastChild.textContent=hay?`PDF con ${prop.length===1?'el plan':'los '+prop.length}`:'PDF con todos';
    if(MP.puedeCompartirArchivos()) $('btnPropCompartir').hidden=!hay;
  }
  function agregarProp(){
    leerForm(); const p=normalizar(S.borrador);
    if(!p.nombre){MP.aviso('Falta el nombre del plan.');return;}
    const guardado=!!S.planId&&!sucio(), orig=guardado&&S.cat.planes.find(x=>x.id===S.planId);
    const x={plan:p,guardado,version:orig?orig.v:'',precio:precio()};
    if(prop.some(y=>firma(y.plan)===firma(p)&&firmaPrecio(y.precio)===firmaPrecio(x.precio))){MP.aviso('Ese plan ya está en la propuesta.');return;}
    prop.push(x); guardarProp();
    $('precio').value=''; cambio();
    MP.aviso(`${p.nombre} agregado (${prop.length} ${prop.length===1?'plan':'planes'}). Elegí otro y agregalo.`);
  }
  const linkProp=()=>MP.armarLinkVarios(prop,cliente());
  async function copiarProp(){
    const l=linkProp();
    try{ await navigator.clipboard.writeText(l); MP.aviso('Link de la propuesta copiado.'); }
    catch(e){ await MP.ventana({titulo:'Link de la propuesta',html:`<textarea class="campo" rows="4" readonly>${MPCard.esc(l)}</textarea>`,botones:[{id:'ok',txt:'Listo',cls:'pri'}]}); }
  }
  function whatsappProp(){
    const c=cliente().split(/\s+/)[0];
    const nombres=prop.map(x=>x.plan.nombre+' ('+((S.cat.companias[x.plan.cia]||{}).nombre||'')+')');
    const txt=`¡Hola${c?' '+c:''}! Te comparto ${prop.length===1?'el plan':'los planes'} que te propongo: ${nombres.join(', ')}. Los podés ver acá: ${linkProp()}`;
    window.open('https://wa.me/?text='+encodeURIComponent(txt),'_blank','noopener');
  }
  async function generarPDFProp(){
    const clave=JSON.stringify(prop)+'|'+cliente();
    if(propPdf&&propPdf.clave===clave) return propPdf;
    const lista=prop.map(x=>({plan:x.plan,cia:S.cat.companias[x.plan.cia]||{nombre:''},precio:x.precio}));
    const blob=await MP.crearPDFVarios(lista,cliente());
    propPdf={clave,blob,nombre:prop.length===1?MP.nombreArchivo(lista[0].plan,lista[0].cia,cliente()):MP.nombreArchivoVarios(prop.length,cliente())};
    return propPdf;
  }
  function pdfProp(){ return conBoton($('btnPropPdf'),async()=>{ const r=await generarPDFProp(); MP.descargar(r.blob,r.nombre); MP.aviso('PDF descargado.'); }); }
  function compartirProp(){ return conBoton($('btnPropCompartir'),async()=>{
    const r=await generarPDFProp();
    try{ await MP.compartir(r.blob,r.nombre); }
    catch(e){ if(e.name!=='NotAllowedError') throw e;
      await MP.ventana({titulo:'El PDF está listo',botones:[{id:'no',txt:'Cerrar'},{id:'ok',txt:'Compartir',cls:'pri',antes:()=>MP.compartir(r.blob,r.nombre).catch(err=>{if(err.name!=='AbortError')throw err;})}]}); }
  }); }

  // ---------- inicio
  async function iniciar(){
    const {cat,api}=await MP.cargarCatalogo(); S.cat=cat; S.api=api;
    const pill=$('estadoCat'); pill.className='pill '+(api?'ok':'off'); pill.textContent=api?'Catálogo compartido':'Sin conexión al catálogo';
    S.ciaId=Object.keys(cat.companias)[0];
    llenarCias(); llenarCategorias();
    const prim=planesDe(S.ciaId)[0]; if(prim) cargarPlan(prim.id); else nuevoPlan();
    $('cargando').remove(); $('app').hidden=false;
    $('btnCopia').hidden=!api; $('btnVersiones').hidden=!api;
    MP.precargarLibs();
    if($('btnCompartir')&&MP.puedeCompartirArchivos()) $('btnCompartir').hidden=false;
    dibujarProp();
    ajustar(); new ResizeObserver(ajustar).observe(document.querySelector('.prev')); addEventListener('resize',ajustar);
  }

  // eventos
  $('selCia').addEventListener('change',async e=>{
    const v=e.target.value;
    if(!(await confirmarDescarte())){ e.target.value=S.ciaId; return; }
    if(v===NUEVA_CIA){
      let logoSel=null; setLogo=d=>logoSel=d;
      const clave=await pedirClave(); if(!clave){ e.target.value=S.ciaId; return; }
      const r=await MP.ventana({titulo:'Nueva compañía',texto:'Subí el logo oficial, idealmente sobre fondo blanco o transparente.',
        html:`<label for="nc1">Nombre</label><input id="nc1" class="campo" maxlength="60" placeholder="Ej.: Federación Patronal">
          <label for="nc2">Logo (PNG, JPG o WebP)</label><input id="nc2" type="file" class="campo" accept="image/png,image/jpeg,image/webp">
          <div class="logoprev" id="nc3">Vista previa del logo</div>`,
        botones:[{id:'no',txt:'Cancelar'},{id:'ok',txt:'Guardar compañía',cls:'pri',antes:async v=>{
          const nombre=v.querySelector('#nc1').value.trim();
          if(!nombre) throw new Error('Falta el nombre.'); if(!logoSel) throw new Error('Falta el logo.');
          let d; try{ d=await MP.api({accion:'guardar_cia',clave:S.clave,cia:{nombre,logo:logoSel,alto:110}}); }
          catch(err){ if(err.codigo===401){S.clave='';try{sessionStorage.removeItem('mpClave');}catch(_){} throw new Error('La clave no es correcta.');} throw err; }
          S.cat=d.catalogo; S.ciaId=d.id; $('buscarPlan').value='';
        }}]});
      setLogo=()=>{};
      llenarCias();
      if(r==='ok'){ MP.aviso('Compañía guardada. Ahora cargá su primer plan.'); nuevoPlan(); }
      return;
    }
    $('buscarPlan').value=''; S.ciaId=v; const prim=planesDe(v)[0]; if(prim) cargarPlan(prim.id); else nuevoPlan();
  });
  $('selPlan').addEventListener('change',async e=>{
    const v=e.target.value; if(v===NUEVO_PLAN||v==='') return;
    if(!(await confirmarDescarte())){ e.target.value=S.planId||NUEVO_PLAN; return; }
    cargarPlan(v);
  });
  $('buscarPlan').addEventListener('input',()=>irAlPlan(false));
  $('buscarPlan').addEventListener('keydown',e=>{
    if(e.key==='Enter'){ e.preventDefault(); irAlPlan(true); }
    else if(e.key==='Escape'){ e.target.value=''; llenarPlanes(); }
  });
  $('btnNuevo').onclick=async()=>{ if(await confirmarDescarte()) nuevoPlan(); };
  $('btnDuplicar').onclick=async()=>{ leerForm(); const base=normalizar(S.borrador); if(await confirmarDescarte()) nuevoPlan(base); };
  ['fCat','fNombre','fBajada','fIncTit','fIncLista'].forEach(id=>$(id).addEventListener('input',()=>{leerForm();cambio();}));
  document.querySelectorAll('.fChip').forEach(el=>el.addEventListener('input',()=>{leerForm();cambio();}));
  $('fIncluye').addEventListener('change',()=>{ $('bloqueIncluye').hidden=!$('fIncluye').checked; leerForm(); cambio(); });
  $('btnAgregar').onclick=()=>{ S.borrador.items.push(['','']); dibujarCoberturas(); cambio(); const ins=$('coberturas').querySelectorAll('.cob input[data-k="0"]'); ins[ins.length-1].focus(); };
  $('cliente').addEventListener('input',()=>{cambio();propPdf=null;});
  $('precio').addEventListener('input',cambio); $('precioAcl').addEventListener('input',cambio);
  $('precio').addEventListener('blur',()=>{ const m=MP.fmtPrecio($('precio').value); if(m!==$('precio').value.trim()) $('precio').value=m; });
  $('btnAgregarProp').onclick=agregarProp;
  $('btnVaciarProp').onclick=()=>{ prop=[]; guardarProp(); };
  $('btnPropCopiar').onclick=copiarProp; $('btnPropWa').onclick=whatsappProp; $('btnPropPdf').onclick=pdfProp; $('btnPropCompartir').onclick=compartirProp;
  $('btnGuardar').onclick=guardar; $('btnBorrar').onclick=borrar; $('btnDescartar').onclick=descartar;
  $('btnCopia').onclick=descargarCopia; $('btnVersiones').onclick=versiones;
  $('btnCopiar').onclick=copiar; $('btnWa').onclick=whatsapp; $('btnPdf').onclick=pdf; $('btnCompartir').onclick=compartirPDF;
  addEventListener('beforeunload',e=>{ if(S.borrador&&S.planId&&sucio()){e.preventDefault();e.returnValue='';} });
  iniciar().catch(e=>{console.error(e);$('cargando').textContent='No se pudo cargar el catálogo. Recargá la página.';});
})();
