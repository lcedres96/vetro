/* Dibuja la card de un plan (1080×1350) dentro de un elemento. Uso: await MPCard.render(el, plan, cia, {cliente, precio:{monto,acl}, base}) */
(function(){
  const CK='<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  const STAR='<svg viewBox="0 0 24 24" fill="#0000FF"><path d="M12 2.5l2.6 6.2 6.7.5-5.1 4.4 1.6 6.5L12 16.6 6.2 20.1l1.6-6.5L2.7 9.2l6.7-.5z"/></svg>';
  const GLOBO='<svg class="globo" viewBox="-100 -100 200 200" fill="none" stroke="#0000FF" stroke-width=".35" opacity=".13"><circle r="96"/><ellipse rx="96" ry="34"/><ellipse rx="96" ry="66"/><line x1="-96" x2="96"/><ellipse rx="30" ry="96"/><ellipse rx="64" ry="96"/><line y1="-96" y2="96"/><path d="M-92 28 Q0 6 92 28"/><path d="M-92 -28 Q0 -6 92 -28"/></svg>';
  const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const url=(src,base)=>!src?'':(/^(data:|https?:|\/)/.test(src)?src:(base||'')+src);
  let fuentes=null;
  function cargarFuentes(){
    if(!fuentes) fuentes=Promise.all(['700 50px Comfortaa','400 20px "DM Sans"','500 20px "DM Sans"','600 20px "DM Sans"','700 20px "DM Sans"'].map(f=>document.fonts.load(f))).then(()=>document.fonts.ready);
    return fuentes;
  }
  async function render(el,p,cia,o){
    o=o||{}; cia=cia||{nombre:''};
    const base=o.base||'';
    const logo=cia.logo?`<img src="${esc(url(cia.logo,base))}" alt="${esc(cia.nombre)}" style="max-height:${+cia.alto||110}px">`:`<span class="sinlogo">${esc(cia.nombre)}</span>`;
    const cliente=(o.cliente||'').trim();
    const pr=o.precio&&String(o.precio.monto||'').trim()?o.precio:null;
    const fr=o.precio&&String(o.precio.fr||'').trim();
    const items=(p.items||[]).filter(it=>it&&String(it[0]||'').trim());
    const dos=items.length>6;
    let panel='';
    if(p.incluye&&p.incluye.titulo&&(p.incluye.lista||[]).length){
      panel+=`<div class="inc"><h4><span class="ck" style="--s:.8">${CK}</span>${esc(p.incluye.titulo)}</h4><ul>${p.incluye.lista.map(x=>`<li>${esc(x)}</li>`).join('')}</ul></div><div class="mas">Y además</div>`;
    } else panel+=`<div class="ptit">Qué incluye <b>${items.length} ${items.length===1?'cobertura':'coberturas'}</b></div>`;
    panel+=`<div class="lista${dos?' dos':''}">`+items.map(([t,d])=>`<div class="it"><span class="ck">${CK}</span><div><h3>${esc(t)}</h3>${d?`<p>${esc(d)}</p>`:''}</div></div>`).join('')+'</div>';
    el.innerHTML=`<div class="mpc"><div class="cinta"></div>${GLOBO}
      <header><div class="cia">${logo}</div>${cliente?`<div class="para"><span>Propuesta para</span><b>${esc(cliente)}</b></div>`:''}</header>
      <div class="esp0"></div>
      <div class="head"><div class="eyebrow">${esc(p.cat||'')}</div><h1>${esc(p.nombre||'')}</h1><div class="bajada">${esc(p.bajada||'')}</div>
        ${pr||fr?`<div class="valores">${pr?`<div class="precio"><b>${esc(pr.monto)}</b>${String(pr.acl||'').trim()?`<span>${esc(pr.acl)}</span>`:''}</div>`:''}${fr?`<div class="franq"><span>Franquicia</span><b>${esc(fr)}</b></div>`:''}</div>`:''}
        <div class="chips">${(p.chips||[]).filter(c=>String(c).trim()).map(c=>`<span class="chip">${STAR}${esc(c)}</span>`).join('')}</div></div>
      <div class="esp"></div>
      <div class="panel">${panel}</div>
      <footer><img src="${esc(url('assets/logos/mp-logo.png',base))}" alt="MP Consultora Automotriz"><div class="fd"><div class="web">mundoplan.com.ar</div><div class="legal">Coberturas sujetas a las condiciones de póliza de ${esc(cia.nombre)}.</div></div></footer></div>`;
    const card=el.firstElementChild;
    if(!(p.cat||'').trim()) card.querySelector('.eyebrow').style.display='none';
    await cargarFuentes();
    await Promise.all([...card.querySelectorAll('img')].map(i=>i.decode?i.decode().catch(()=>{}):null));
    // título: achicar si no entra en el ancho
    const h1=card.querySelector('h1'); let fs=118; h1.style.fontSize=fs+'px';
    while(h1.scrollWidth>936&&fs>56){fs-=2;h1.style.fontSize=fs+'px';}
    // precio largo: achicar hasta que entre en el ancho
    const prEl=card.querySelector('.precio'); if(prEl){ const b=prEl.querySelector('b'); let f=54; while(prEl.offsetWidth>936&&f>30){f-=2;b.style.fontSize=f+'px';} }
    const frEl=card.querySelector('.franq'); if(frEl){ const b=frEl.querySelector('b'); let f=34; while(frEl.offsetWidth>936&&f>22){f-=2;b.style.fontSize=f+'px';} }
    // nombre del cliente largo
    const pb=card.querySelector('.para b'); if(pb){let f=30;while(pb.scrollHeight>pb.clientHeight+1&&f>20){f-=1;pb.style.fontSize=f+'px';}}
    // lista: la escala más grande que entre (máx. 1.3); si no entra, se ocultan los destacados
    const pan=card.querySelector('.panel'), foot=card.querySelector('footer'), chips=card.querySelector('.chips');
    const fits=()=>foot.offsetTop+foot.offsetHeight<=1350.5;
    const set=v=>{pan.style.setProperty('--s',v);pan.style.setProperty('--gap',Math.round(30*v)+'px');pan.style.setProperty('--g2',Math.round(26*Math.min(v,1.1))+'px');};
    const minS=dos?0.82:0.86; let s=1;
    const conChips=chips.children.length?[true,false]:[true];
    for(const c of conChips){
      chips.style.display=c?'':'none';
      s=dos?1.0:1.3; set(s); while(!fits()&&s>minS){s-=0.02;set(s);} if(fits())break;
    }
    while(!fits()&&s>0.55){s-=0.02;set(s);}
    // chica: la lista quedó más chica que lo normal; sinDestacados: se ocultaron los destacados para que entre
    return {ok:fits(),escala:+s.toFixed(2),dosColumnas:dos,chica:s<minS-0.001,sinDestacados:chips.children.length>0&&chips.style.display==='none'};
  }
  window.MPCard={render,esc};
})();
