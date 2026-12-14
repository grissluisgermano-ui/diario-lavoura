/* Zoom nas fotos (#lb) e nos PDFs (#ax-pdf) — v161.
   Motor único por rolagem: o conteúdo fica maior (largura × z) dentro de uma caixa que rola; assim o arrastar com um dedo
   é a rolagem normal do navegador (com inércia no iPhone). Pinça com dois dedos, Ctrl/⌘ + roda ou pinça do trackpad,
   duplo toque/duplo clique (alterna 1× ↔ 2,5× no ponto tocado) e os botões − 100% + embaixo.
   window.zoomScroll(box, {itens, base, max, aoMudar, aoParar}) → {z, set(z, px, py), reset(), destruir()} */
(function(){
  const MIN=1, MAX=5, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

  function zoomScroll(box, op){
    let z=1, parar=null, ultimoToque=0, pinca=null;
    const itens=()=>op.itens(), max=op.max||MAX;
    const barra=document.createElement("div"); barra.className="zm-barra";
    barra.innerHTML=`<button type="button" class="zm-b" data-zm="-" aria-label="Diminuir o zoom">−</button><button type="button" class="zm-p" data-zm="0" aria-label="Voltar ao tamanho normal">100%</button><button type="button" class="zm-b" data-zm="+" aria-label="Aumentar o zoom">+</button>`;
    (op.barraEm||box.parentNode).appendChild(barra);
    const rot=barra.querySelector(".zm-p");
    // aplica o zoom mantendo embaixo do ponto (px,py — relativo à caixa) o mesmo pedaço do conteúdo
    function set(nz, px, py){
      nz=clamp(nz,MIN,max); if(Math.abs(nz-z)<0.001) return;
      const r=box.getBoundingClientRect(); if(px==null){px=r.width/2; py=r.height/2}
      const cx=(box.scrollLeft+px)/z, cy=(box.scrollTop+py)/z;
      z=nz; for(const el of itens()){const b=op.base(el); if(b) el.style.width=Math.round(b*z)+"px"}
      box.classList.toggle("zm-on", z>1.01);
      box.scrollLeft=cx*z-px; box.scrollTop=cy*z-py;
      rot.textContent=Math.round(z*100)+"%";
      op.aoMudar&&op.aoMudar(z);
      clearTimeout(parar); parar=setTimeout(()=>op.aoParar&&op.aoParar(z),250);
    }
    const ponto=(x,y)=>{const r=box.getBoundingClientRect(); return [x-r.left, y-r.top]};
    barra.onclick=e=>{const b=e.target.closest("[data-zm]"); if(!b) return; e.stopPropagation(); const k=b.dataset.zm;
      if(k==="0") set(1); else set(k==="+"?z*1.5:z/1.5)};
    // pinça com dois dedos (touch-action: pan-x pan-y deixa o navegador só rolar)
    const dist=t=>Math.hypot(t[0].clientX-t[1].clientX, t[0].clientY-t[1].clientY);
    const meio=t=>[(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2];
    box.addEventListener("touchstart",e=>{
      if(e.touches.length===2){pinca={d:dist(e.touches), z}; e.preventDefault(); return}
      if(e.touches.length===1){const ag=Date.now(), t=e.touches[0];
        if(ag-ultimoToque<300){e.preventDefault(); const [px,py]=ponto(t.clientX,t.clientY); set(z>1.2?1:2.5,px,py); ultimoToque=0; box._zmToque=true}
        else ultimoToque=ag}
    },{passive:false});
    box.addEventListener("touchmove",e=>{if(pinca&&e.touches.length===2){e.preventDefault(); const [mx,my]=meio(e.touches), [px,py]=ponto(mx,my); set(pinca.z*dist(e.touches)/pinca.d,px,py)}},{passive:false});
    box.addEventListener("touchend",e=>{if(e.touches.length<2) pinca=null});
    // Safari (iPhone e Mac) manda "gesture*": evita o zoom da página inteira
    for(const ev of ["gesturestart","gesturechange","gestureend"]) box.addEventListener(ev,e=>e.preventDefault());
    // computador: Ctrl/⌘ + roda, ou pinça no trackpad (chega como wheel com ctrlKey)
    box.addEventListener("wheel",e=>{if(!(e.ctrlKey||e.metaKey)) return; e.preventDefault(); const [px,py]=ponto(e.clientX,e.clientY); set(z*Math.exp(-e.deltaY*0.01),px,py)},{passive:false});
    box.addEventListener("dblclick",e=>{if(box._zmToque){box._zmToque=false; return} const [px,py]=ponto(e.clientX,e.clientY); set(z>1.2?1:2.5,px,py)});
    // arrastar com o mouse (o dedo já rola sozinho)
    let arr=null;
    box.addEventListener("mousedown",e=>{if(e.button!==0||z<=1.01) return; arr={x:e.clientX,y:e.clientY,l:box.scrollLeft,t:box.scrollTop,mov:false}; e.preventDefault()});
    const mm=e=>{if(!arr) return; const dx=e.clientX-arr.x, dy=e.clientY-arr.y; if(Math.abs(dx)+Math.abs(dy)>3) arr.mov=true; box.scrollLeft=arr.l-dx; box.scrollTop=arr.t-dy};
    const mu=()=>{if(arr){box._zmArrastou=arr.mov; arr=null; setTimeout(()=>box._zmArrastou=false,0)}};
    window.addEventListener("mousemove",mm); window.addEventListener("mouseup",mu);
    const kd=e=>{if(!box.isConnected||box.closest("[hidden]")) return; if(e.key==="+"||e.key==="=") set(z*1.5); else if(e.key==="-") set(z/1.5); else if(e.key==="0") set(1)};
    document.addEventListener("keydown",kd);
    return {get z(){return z}, set, reset(){z=1; for(const el of itens()) el.style.width=""; box.classList.remove("zm-on"); rot.textContent="100%"; box.scrollLeft=0; box.scrollTop=0},
      arrastou:()=>!!box._zmArrastou,
      destruir(){window.removeEventListener("mousemove",mm); window.removeEventListener("mouseup",mu); document.removeEventListener("keydown",kd); barra.remove()}};
  }
  window.zoomScroll=zoomScroll;

  /* ---- Fotos: #lb ganha uma caixa que rola (#lb-sc) em volta da imagem ---- */
  function ligaFoto(){
    const lb=document.getElementById("lb"), img=document.getElementById("lb-img"); if(!lb||!img||lb._zm) return;
    const sc=document.createElement("div"); sc.className="lb-sc"; sc.id="lb-sc";
    const inn=document.createElement("div"); inn.className="lb-in";
    img.parentNode.insertBefore(sc,img); inn.appendChild(img); sc.appendChild(inn);
    const ajuda=document.createElement("p"); ajuda.className="zm-ajuda";
    ajuda.textContent=matchMedia("(hover:hover)").matches?"Duplo clique, Ctrl + roda do mouse ou os botões para ampliar":"Abra dois dedos ou toque duas vezes para ampliar";
    lb.appendChild(ajuda);
    // largura que cabe na tela (z = 1)
    const base=()=>{const w=img.naturalWidth, h=img.naturalHeight; if(!w||!h||w<2) return 0;
      const W=sc.clientWidth-8, H=sc.clientHeight-8; return Math.min(W, H*w/h, Math.max(w,W))};
    const zm=zoomScroll(sc,{itens:()=>[img], base, barraEm:lb, max:6});
    lb._zm=zm;
    const ajusta=()=>{const b=base(); if(b) img.style.width=Math.round(b*zm.z)+"px"};
    img.addEventListener("load",()=>{zm.reset(); ajusta()});
    window.addEventListener("resize",()=>{if(!lb.hidden) ajusta()});
    // fechar: tocar no fundo só fecha sem zoom e sem ter arrastado
    lb.onclick=e=>{if(e.target.closest(".zm-barra")) return; if(e.target===document.getElementById("lb-x")||((e.target===sc||e.target===inn||e.target===lb)&&zm.z<=1.01&&!zm.arrastou())) {lb.hidden=true; img.removeAttribute("src"); zm.reset()}};
    // abrir de novo começa sem zoom
    new MutationObserver(()=>{if(lb.hidden) zm.reset(); else {ajuda.classList.remove("some"); clearTimeout(lb._aj); lb._aj=setTimeout(()=>ajuda.classList.add("some"),3500)}}).observe(lb,{attributes:true,attributeFilter:["hidden"]});
  }

  /* ---- PDF: #ax-pdf-pg (criado a cada abertura em anexo-nota.js) ---- */
  function ligaPdf(ov){
    const box=ov.querySelector("#ax-pdf-pg"); if(!box||box._zm) return;
    const zm=zoomScroll(box,{itens:()=>box.querySelectorAll("canvas"), base:c=>+c.dataset.bw||0, barraEm:ov, max:5,
      aoParar:z=>window.anxPdfNitido&&window.anxPdfNitido(box,z)});
    box._zm=zm;
  }
  new MutationObserver(ms=>{for(const m of ms) for(const n of m.addedNodes){
    if(n.nodeType!==1) continue;
    if(n.id==="ax-pdf-pg") ligaPdf(n.parentNode);
    else if(n.id==="ax-pdf"||n.querySelector?.("#ax-pdf-pg")){const ov=n.id==="ax-pdf"?n:n.closest?.("#ax-pdf")||n; ov.querySelector("#ax-pdf-pg")&&ligaPdf(ov)}
  }}).observe(document.body,{childList:true,subtree:true});
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",ligaFoto); else ligaFoto();
})();
