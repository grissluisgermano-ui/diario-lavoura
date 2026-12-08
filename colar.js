/* Colar foto, vídeo, áudio ou PDF da área de transferência (v138).
   Ao lado de todo botão de anexar (input type=file que aceita imagem, vídeo, áudio ou PDF) aparece "📋 Colar".
   Tocar: tenta ler a área de transferência (navigator.clipboard.read); se o navegador não deixar ou não
   tiver arquivo, abre a janela #cl-modal com um quadro "toque e segure aqui → Colar" (evento paste, vale Ctrl+V).
   Os arquivos colados entram no próprio input (DataTransfer + evento change), então cada tela trata como se
   tivessem sido escolhidos no botão de sempre. */
(function(){
  const MIDIA=/image|video|audio|pdf/i;
  const EXT={"image/png":"png","image/jpeg":"jpg","image/gif":"gif","image/webp":"webp","image/heic":"heic","image/heif":"heif",
    "application/pdf":"pdf","video/mp4":"mp4","video/quicktime":"mov","audio/mpeg":"mp3","audio/mp4":"m4a","audio/x-m4a":"m4a","audio/ogg":"ogg","audio/aac":"aac","audio/wav":"wav","audio/webm":"webm","video/webm":"webm"};
  const quer=inp=>inp.type==="file"&&MIDIA.test(inp.accept||"");
  const nomeDe=(tipo,i)=>{const d=new Date(),p=n=>String(n).padStart(2,"0");
    return `colado-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}${i?"-"+(i+1):""}.${EXT[tipo]||(tipo.split("/")[1]||"bin").replace(/[^a-z0-9]/gi,"")}`};
  // o arquivo serve para este campo? (accept = "image/*,application/pdf,.pdf,…")
  function aceita(inp,f){
    const acc=(inp.accept||"").split(",").map(s=>s.trim().toLowerCase()).filter(Boolean); if(!acc.length) return true;
    const t=(f.type||"").toLowerCase(), n=(f.name||"").toLowerCase();
    return acc.some(a=>a.startsWith(".")?n.endsWith(a):a.endsWith("/*")?t.startsWith(a.slice(0,-1)):t===a);
  }
  function entrega(inp,files){
    const ok=files.filter(f=>aceita(inp,f));
    if(!ok.length) return files.length?"tipo":"nada";
    const lista=inp.multiple?ok:ok.slice(0,1);
    try{const dt=new DataTransfer(); lista.forEach(f=>dt.items.add(f)); inp.files=dt.files}catch(e){return "erro"}
    inp.dispatchEvent(new Event("change",{bubbles:true}));
    window.ponte?.aviso?.(lista.length>1?`${lista.length} arquivos colados`:"Arquivo colado",true);
    return "ok";
  }
  const comNome=(f,i)=>{
    const t=f.type||"application/octet-stream";
    const generico=!f.name||/^(image|imagem|blob|file)\.\w+$/i.test(f.name);
    return generico?new File([f],nomeDe(t,i),{type:t,lastModified:Date.now()}):f;
  };
  async function leClipboard(){
    if(!navigator.clipboard?.read) return null;
    const itens=await navigator.clipboard.read(); const fs=[];
    for(const it of itens) for(const t of it.types){
      if(!MIDIA.test(t)) continue;
      try{const b=await it.getType(t); fs.push(new File([b],nomeDe(t,fs.length),{type:t,lastModified:Date.now()})); break}catch{}
    }
    return fs;
  }
  const doPaste=ev=>{const cd=ev.clipboardData; if(!cd) return [];
    let fs=[...(cd.files||[])];
    if(!fs.length) fs=[...(cd.items||[])].filter(i=>i.kind==="file").map(i=>i.getAsFile()).filter(Boolean);
    return fs.map(comNome)};

  // janela de colar (quando o navegador não deixa ler direto)
  function janela(inp,aviso){
    let ov=document.getElementById("cl-modal");
    if(!ov){ov=document.createElement("div"); ov.id="cl-modal"; ov.className="cl-modal"; ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); document.body.appendChild(ov)}
    const tipos=[/image/.test(inp.accept)&&"foto",/video/.test(inp.accept)&&"vídeo",/audio/.test(inp.accept)&&"áudio",/pdf/.test(inp.accept)&&"PDF"].filter(Boolean);
    const tt=tipos.length>1?tipos.slice(0,-1).join(", ")+" ou "+tipos.at(-1):tipos[0];
    ov.innerHTML=`<div class="cl-box">
      <div class="cl-cab"><b>Colar ${tt}</b><button type="button" class="cl-x" aria-label="Fechar">✕</button></div>
      ${aviso?`<p class="cl-av">${aviso}</p>`:""}
      <div class="cl-area" contenteditable="true" role="textbox" aria-label="Toque e segure aqui e escolha Colar" inputmode="none" data-ph="Toque e segure aqui e escolha Colar"></div>
      <p class="note cl-dica">No computador: clique no quadro e aperte <b>Ctrl+V</b>.<br>Copie antes o arquivo (no WhatsApp ou na Galeria: segure a foto → Copiar).</p>
      <p class="note cl-st" role="status"></p>
    </div>`;
    ov.hidden=false;
    const area=ov.querySelector(".cl-area"), st=ov.querySelector(".cl-st");
    const fecha=()=>{ov.hidden=true; ov.innerHTML=""; document.removeEventListener("keydown",esc)};
    const esc=e=>{if(e.key==="Escape") fecha()};
    document.addEventListener("keydown",esc);
    ov.querySelector(".cl-x").onclick=fecha;
    ov.onclick=e=>{if(e.target===ov) fecha()};
    area.addEventListener("paste",ev=>{
      const fs=doPaste(ev); ev.preventDefault();
      const r=entrega(inp,fs);
      if(r==="ok") return fecha();
      st.textContent=r==="tipo"?"Esse arquivo não serve aqui (este campo aceita "+tt+").":r==="erro"?"Este navegador não deixa colar arquivos. Use o botão de anexar.":"Não veio nenhum arquivo — só texto. Copie a própria foto, vídeo, áudio ou PDF e tente de novo.";
      area.innerHTML="";
    });
    // a imagem às vezes entra no quadro sem passar pelo evento paste (Safari antigo)
    area.addEventListener("input",async()=>{
      const img=area.querySelector("img[src]"); if(!img) return;
      try{const b=await (await fetch(img.src)).blob(); const r=entrega(inp,[comNome(new File([b],"",{type:b.type||"image/png"}),0)]); if(r==="ok") return fecha()}catch{}
      st.textContent="Não consegui pegar essa imagem. Use o botão de anexar."; area.innerHTML="";
    });
    setTimeout(()=>area.focus(),50);
  }

  async function colar(inp){
    let fs=null, negado=false;
    try{fs=await leClipboard()}catch(e){negado=true}
    if(fs&&fs.length){const r=entrega(inp,fs); if(r==="ok") return;
      return janela(inp,r==="tipo"?"O que está copiado não serve neste campo.":"")}
    janela(inp,fs&&!negado?"Não achei foto, vídeo, áudio ou PDF copiado. Se você copiou, cole no quadro abaixo:":"");
  }

  // põe o botão "📋 Colar" ao lado de cada botão de anexar
  function botao(inp){
    if(inp.dataset.clOk) return; inp.dataset.clOk=1;
    const lab=inp.closest("label")||(inp.id&&document.querySelector(`label[for="${CSS.escape(inp.id)}"]`));
    const ref=lab||inp;
    if(ref.nextElementSibling?.classList.contains("cl-bt")) return;
    const b=document.createElement("button"); b.type="button"; b.className="btn ghost cl-bt"+(lab&&/fn-mini/.test(lab.className)?" fn-mini":"");
    b.textContent="📋 Colar"; b.title="Colar da área de transferência";
    b.onclick=e=>{e.preventDefault(); e.stopPropagation(); if(inp.disabled) return; colar(inp)};
    ref.after(b);
  }
  const varre=raiz=>{(raiz.querySelectorAll?raiz:document).querySelectorAll('input[type="file"]').forEach(i=>{if(quer(i)) botao(i)})};
  let agendado=false;
  new MutationObserver(()=>{if(agendado) return; agendado=true; requestAnimationFrame(()=>{agendado=false; varre(document)})}).observe(document.documentElement,{childList:true,subtree:true});
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",()=>varre(document)); else varre(document);
  window.clColar=colar;
})();
