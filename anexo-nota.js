/* Foto ou PDF da nota anexado à entrada do estoque e ao lançamento do Financeiro.
   Só guarda o arquivo (não lê dados: a leitura automática continua só no XML).
   Formato: anexos:[{id, nome, tipo:"foto"|"arquivo", mime, tam, em}] — foto reduzida em "fotos", PDF em ponte.arquivos. */
(function(){
  const AUD=/\.(m4a|mp3|ogg|opus|oga|wav|aac|amr|caf)$/i, ehAudio=a=>/^audio\//.test(a.type||a.mime||"")||AUD.test(a.name||a.nome||"");
  const ext=a=>a.tipo==="foto"?"FOTO":ehAudio(a)?"ÁUD":/^video\//.test(a.mime||"")||/\.(mov|mp4|m4v|3gp|webm)$/i.test(a.nome||"")?"VÍD":/pdf/i.test(a.mime||"")||/\.pdf$/i.test(a.nome||"")?"PDF":((a.nome||"").split(".").pop()||"ARQ").slice(0,4).toUpperCase();
  const ehFoto=f=>/^image\//.test(f.type)||/\.(jpe?g|png|heic|heif|webp)$/i.test(f.name||"");
  const ehVideo=a=>/^video\//.test(a.type||a.mime||"")||/\.(mov|mp4|m4v|3gp|webm)$/i.test(a.name||a.nome||"");
  const VID_MAX=25*1024*1024; // vídeo: até 25 MB depois de reduzido (uns 3 minutos)
  const erroTxt=(err,f)=>err?.code==="too_large"&&!ehFoto(f)?`"${f.name}" passa de ${ehVideo(f)?"25":"10"} MB${ehVideo(f)?" mesmo depois de reduzido. Envie um vídeo mais curto (até uns 3 minutos).":"."}`:(ERR_FOTO[err?.code]||`Não foi possível enviar "${f.name}".`);

  /* Reduz o vídeo no próprio aparelho antes de enviar: toca o vídeo escondido, redesenha em tamanho menor (até 854 px)
     e grava de novo com MediaRecorder (~0,9 Mbps). Leva o tempo do vídeo; a tela precisa ficar aberta.
     Se o navegador não conseguir, devolve o original (e vale o limite de 25 MB). */
  async function reduzVideo(file,prog){
    if(file.size<=6*1024*1024||typeof MediaRecorder==="undefined") return file;
    const tipos=["video/mp4;codecs=avc1.42E01E,mp4a.40.2","video/mp4;codecs=avc1","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
    const mime=tipos.find(t=>{try{return MediaRecorder.isTypeSupported(t)}catch{return false}}); if(!mime) return file;
    const url=URL.createObjectURL(file), v=document.createElement("video");
    v.src=url; v.playsInline=true; v.preload="auto"; v.setAttribute("playsinline","");
    v.style.cssText="position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0";
    document.body.appendChild(v);
    const limpa=()=>{try{v.pause()}catch{} v.remove(); URL.revokeObjectURL(url)};
    try{
      await new Promise((ok,erro)=>{v.onloadedmetadata=ok; v.onerror=()=>erro(new Error("sem_video")); setTimeout(()=>erro(new Error("tempo")),15000)});
      const W=v.videoWidth, H=v.videoHeight, dur=v.duration; if(!W||!H||!isFinite(dur)||dur<=0) throw new Error("sem_dim");
      const k=Math.min(1,854/Math.max(W,H)), cw=Math.round(W*k/2)*2, ch=Math.round(H*k/2)*2;
      const c=document.createElement("canvas"); c.width=cw; c.height=ch; const g=c.getContext("2d");
      const stream=c.captureStream(30);
      let actx=null;
      try{const AC=window.AudioContext||window.webkitAudioContext; actx=new AC(); const src=actx.createMediaElementSource(v), dst=actx.createMediaStreamDestination(); src.connect(dst); dst.stream.getAudioTracks().forEach(t=>stream.addTrack(t))}catch{actx=null}
      const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:900000,audioBitsPerSecond:64000});
      const partes=[]; rec.ondataavailable=e=>{if(e.data&&e.data.size) partes.push(e.data)};
      const fim=new Promise(ok=>rec.onstop=ok);
      let parado=false;
      const desenha=()=>{if(parado) return; g.drawImage(v,0,0,cw,ch); prog&&prog(Math.min(99,Math.round(v.currentTime/dur*100)));
        if(v.requestVideoFrameCallback) v.requestVideoFrameCallback(desenha); else requestAnimationFrame(desenha)};
      try{await actx?.resume()}catch{}
      rec.start(1000);
      try{await v.play()}catch{v.muted=true; await v.play()}
      desenha();
      await new Promise((ok,erro)=>{v.onended=ok; v.onerror=()=>erro(new Error("erro_tocar")); setTimeout(ok,(dur+30)*1000)});
      parado=true; rec.stop(); await fim; try{actx?.close()}catch{}
      const ext_=/mp4/.test(mime)?"mp4":"webm", b=new Blob(partes,{type:mime.split(";")[0]});
      if(!b.size||b.size>=file.size) return file;
      return new File([b],(file.name||"video").replace(/\.[^.]+$/,"")+"-reduzido."+ext_,{type:b.type});
    }catch(e){return file}
    finally{limpa()}
  }
  window.anxReduzVideo=reduzVideo;

  // envia um arquivo e devolve o item do anexo
  async function envia(file,prog){
    if(ehVideo(file)) file=await reduzVideo(file,prog);
    if(ehFoto(file)){const b=await encolher(file); const r=await assets.upload(b,{type:b.type||"image/jpeg"}); return {id:r.id,nome:file.name||"foto.jpg",tipo:"foto",mime:"image/jpeg",tam:b.size||0,em:new Date().toISOString()}}
    const r=await ponte.arquivos.salvar(file,ehVideo(file)?{max:VID_MAX}:undefined); return {id:r.id,nome:file.name||"documento",tipo:"arquivo",mime:r.tipo,tam:r.tam,em:new Date().toISOString()};
  }

  // abre um anexo: foto na tela, PDF numa aba (computador) ou no compartilhar (celular)
  async function abre(a,st){
    if(a.tipo==="foto"){abrirFoto(a.id);return}
    st&&(st.textContent="Abrindo…");
    try{
      const f=await ponte.arquivos.abrir(a.id); st&&(st.textContent="");
      const pdf=/pdf/i.test(f.type||a.mime||"")||/\.pdf$/i.test(a.nome||"");
      if(ehVideo({type:f.type||a.mime,name:a.nome})){verVideo(f,a.nome); return}
      if(ehAudio({type:f.type||a.mime,name:a.nome})){verVideo(f,a.nome,true); return}
      if(pdf&&await verPdf(f,a.nome)) return; // visualizador dentro do app (celular e computador)
      if(!/iPhone|iPad|Android/i.test(navigator.userAgent)){const u=URL.createObjectURL(f), w=window.open(u,"_blank"); setTimeout(()=>URL.revokeObjectURL(u),120000); if(w) return}
      await downloads.save({filename:a.nome,data:f});
    }catch(e){st&&(st.textContent=e?.code==="declined"?"":"Não consegui abrir o anexo. Confira a internet.")}
  }

  // visualizador de PDF por cima de tudo (pdf.js, o mesmo da leitura de notas): páginas uma embaixo da outra
  async function verPdf(file,nome){
    let lib; try{lib=await pdfLib()}catch{return false}
    let ov=document.getElementById("ax-pdf");
    if(!ov){ov=document.createElement("div"); ov.id="ax-pdf"; ov.className="ax-pdf"; ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); document.body.appendChild(ov);
      document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!ov.hidden){ov.hidden=true; ov.innerHTML=""}})}
    ov.innerHTML=`<div class="ax-pdf-cab"><b>${esc(nome||"Documento")}</b><span class="ax-pdf-bt"><button type="button" class="btn ghost fn-mini" id="ax-pdf-sv">${/iPhone|iPad|Android/i.test(navigator.userAgent)?"Compartilhar / salvar":"Baixar"}</button><button type="button" class="ax-pdf-x" id="ax-pdf-x" aria-label="Fechar">✕</button></span></div><div class="ax-pdf-pg" id="ax-pdf-pg"><p class="note">Abrindo…</p></div>`;
    ov.hidden=false;
    ov.querySelector("#ax-pdf-x").onclick=()=>{ov.hidden=true; ov.innerHTML=""};
    ov.querySelector("#ax-pdf-sv").onclick=()=>downloads.save({filename:nome||"documento.pdf",data:file}).catch(()=>{});
    try{
      const doc=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise, box=ov.querySelector("#ax-pdf-pg"); box.innerHTML="";
      const larg=Math.min(box.clientWidth||window.innerWidth,1000)-16, dpr=Math.min(window.devicePixelRatio||1,2);
      for(let i=1;i<=Math.min(doc.numPages,30);i++){
        if(ov.hidden) break;
        const pg=await doc.getPage(i), v0=pg.getViewport({scale:1}), esc_=larg/v0.width, v=pg.getViewport({scale:esc_*dpr});
        const c=document.createElement("canvas"); c.width=v.width; c.height=v.height; c.style.width=(v.width/dpr)+"px"; c.setAttribute("aria-label",`Página ${i}`);
        c.dataset.bw=v.width/dpr; c._pg=pg; c._esc=esc_; c._r=dpr; // zoom.js amplia pela largura (bw × z); anxPdfNitido redesenha com mais definição
        if(box._zm&&box._zm.z>1.01) c.style.width=Math.round(v.width/dpr*box._zm.z)+"px";
        box.appendChild(c); await pg.render({canvasContext:c.getContext("2d"),viewport:v}).promise;
      }
      if(doc.numPages>30) box.insertAdjacentHTML("beforeend",`<p class="note">Mostrando 30 de ${doc.numPages} páginas. Use "${/iPhone|iPad|Android/i.test(navigator.userAgent)?"Compartilhar / salvar":"Baixar"}" para ver o resto.</p>`);
      return true;
    }catch(e){ov.hidden=true; ov.innerHTML=""; return false}
  }
  // v161: com zoom, redesenha as páginas que estão na tela com mais pixels (até ~16 milhões por página)
  let nitFila=Promise.resolve();
  window.anxPdfNitido=(box,z)=>{nitFila=nitFila.then(async()=>{
    const dpr=Math.min(window.devicePixelRatio||1,2), br=box.getBoundingClientRect();
    for(const c of box.querySelectorAll("canvas")){
      if(!c._pg||!box.isConnected) continue;
      const r=c.getBoundingClientRect(); if(r.bottom<br.top-400||r.top>br.bottom+400) continue;
      const bw=+c.dataset.bw, v0=c._pg.getViewport({scale:c._esc}); let alvo=Math.min(z*dpr,4);
      const px=v0.width*v0.height*alvo*alvo; if(px>16e6) alvo=Math.sqrt(16e6/(v0.width*v0.height));
      if(alvo<=c._r*1.2) continue;
      const v=c._pg.getViewport({scale:c._esc*alvo}), n=document.createElement("canvas"); n.width=v.width; n.height=v.height;
      try{await c._pg.render({canvasContext:n.getContext("2d"),viewport:v}).promise}catch{continue}
      const ctx=c.getContext("2d"); c.width=n.width; c.height=n.height; ctx.drawImage(n,0,0); c._r=alvo; void bw;
    }
  }).catch(()=>{})};
  window.anxVerPdf=verPdf; window.anxVerVideo=(f,n)=>verVideo(f,n); window.anxEhVideo=ehVideo; window.anxVidMax=25*1024*1024;
  // vídeo: tocador por cima de tudo (mesma janela do PDF)
  function verVideo(file,nome,audio){
    let ov=document.getElementById("ax-pdf");
    if(!ov){ov=document.createElement("div"); ov.id="ax-pdf"; ov.className="ax-pdf"; ov.setAttribute("role","dialog"); ov.setAttribute("aria-modal","true"); document.body.appendChild(ov);
      document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!ov.hidden){ov.hidden=true; ov.innerHTML=""}})}
    const u=URL.createObjectURL(file.type?file:new File([file],nome||(audio?"audio.m4a":"video.mp4"),{type:audio?"audio/mp4":"video/mp4"}));
    ov.innerHTML=`<div class="ax-pdf-cab"><b>${esc(nome||"Vídeo")}</b><span class="ax-pdf-bt"><button type="button" class="btn ghost fn-mini" id="ax-pdf-sv">${/iPhone|iPad|Android/i.test(navigator.userAgent)?"Compartilhar / salvar":"Baixar"}</button><button type="button" class="ax-pdf-x" id="ax-pdf-x" aria-label="Fechar">✕</button></span></div><div class="ax-pdf-pg">${audio?`<audio controls autoplay src="${u}" style="width:100%;max-width:520px;display:block;margin:40px auto"></audio>`:`<video controls playsinline autoplay src="${u}" style="max-width:100%;max-height:80vh;display:block;margin:0 auto;background:#000"></video>`}</div>`;
    ov.hidden=false;
    ov.querySelector("#ax-pdf-x").onclick=()=>{ov.hidden=true; ov.innerHTML=""; URL.revokeObjectURL(u)};
    ov.querySelector("#ax-pdf-sv").onclick=()=>downloads.save({filename:nome||"video.mp4",data:file}).catch(()=>{});
  }
  window.anxEnviar=envia; window.anxErro=erroTxt;

  // links pequenos para mostrar nos cartões/linhas: 📎 nome
  // fotoRot: nome mostrado para foto (padrão "Foto da nota"); com mais de uma foto, numera ("Foto 1", "Foto 2")
  window.anxLinks=(lista,fotoRot)=>{const l=lista||[], nf=l.filter(a=>ext(a)==="FOTO").length; let i=0;
    return l.map(a=>{const fo=ext(a)==="FOTO", rot=fo?(fotoRot?fotoRot+(nf>1?" "+(++i):""):"Foto da nota"):a.nome;
      return `<button type="button" class="link anx-link" data-anx="${esc(JSON.stringify({id:a.id,tipo:a.tipo,nome:a.nome}))}">${ext(a)==="VÍD"?"🎬":ext(a)==="ÁUD"?"🎤":ext(a)==="PDF"?"📄":fo?"📷":"📎"} ${esc(rot)}</button>`}).join("")};
  document.addEventListener("click",ev=>{const b=ev.target.closest("[data-anx]"); if(!b) return; ev.preventDefault(); try{abre(JSON.parse(b.dataset.anx))}catch{}});

  // campo de anexos dentro de um formulário: anxCampo(elemento) → {get, set, limpar, ocupado}
  window.anxCampo=function(el,op={}){
    let lista=[], enviando=0, msg="", pct=null;
    // gravar áudio pelo microfone (v139): só nos campos que aceitam áudio
    const podeGravar=/audio/.test(op.accept||"")&&!!(window.MediaRecorder&&navigator.mediaDevices?.getUserMedia);
    let rec=null, recIni=0, recTimer=null, recChunks=[], recCancel=false, recStream=null;
    const mmss=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
    const REC_MAX=15*60;
    const recPara=(cancela)=>{recCancel=!!cancela; try{rec&&rec.state!=="inactive"&&rec.stop()}catch{}};
    async function recComeca(){
      msg="";
      try{recStream=await navigator.mediaDevices.getUserMedia({audio:true})}
      catch(e){msg=/NotAllowed|Permission/i.test(e?.name||e?.message||"")?"O microfone não foi liberado. No iPhone: Ajustes → Safari → Microfone → Permitir (ou toque em Permitir quando o app pedir).":"Não consegui abrir o microfone."; return pinta()}
      const tipo=["audio/mp4","audio/webm;codecs=opus","audio/webm","audio/ogg"].find(t=>MediaRecorder.isTypeSupported?.(t))||"";
      try{rec=new MediaRecorder(recStream,tipo?{mimeType:tipo,audioBitsPerSecond:64000}:{})}catch{rec=new MediaRecorder(recStream)}
      recChunks=[]; recCancel=false;
      rec.ondataavailable=e=>{if(e.data&&e.data.size) recChunks.push(e.data)};
      rec.onstop=()=>{
        clearInterval(recTimer); recStream?.getTracks().forEach(t=>t.stop());
        const mt=(rec.mimeType||tipo||"audio/mp4").split(";")[0], cancel=recCancel; rec=null; pinta();
        if(cancel||!recChunks.length) return;
        const d=new Date(),p=n=>String(n).padStart(2,"0"), ext=/mp4|m4a|aac/.test(mt)?"m4a":/ogg/.test(mt)?"ogg":"webm";
        const f=new File(recChunks,`audio-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`,{type:mt});
        const inp=el.querySelector('input[type="file"]');
        try{const dt=new DataTransfer(); dt.items.add(f); inp.files=dt.files; inp.dispatchEvent(new Event("change",{bubbles:true}))}
        catch{ (async()=>{enviando++; pinta(); try{lista.push(await envia(f))}catch(err){msg=erroTxt(err,f)} finally{enviando--; pinta(); op.muda?.(lista.map(a=>({...a})))}})() }
      };
      rec.start(1000); recIni=Date.now(); pinta();
      recTimer=setInterval(()=>{const t=(Date.now()-recIni)/1000; const b=el.querySelector(".anx-rec-t"); if(b) b.textContent=mmss(t); if(t>=REC_MAX) recPara(false)},500);
    }
    const pinta=()=>{
      el.innerHTML=`<div class="anx">
        ${lista.map((a,i)=>`<div class="anx-it"><span class="ax-ext">${ext(a)}</span><button type="button" class="anx-nm" data-i="${i}">${esc(a.nome)}</button><button type="button" class="rm" data-rm="${i}" aria-label="Tirar ${esc(a.nome)}">×</button></div>`).join("")}
        <label class="btn ghost anx-add">📎 ${lista.length?"Adicionar outro":(op.rotulo||"Anexar foto ou PDF da nota")}<input type="file" accept="${op.accept||"image/*,application/pdf,.pdf"}" multiple hidden></label>
        ${podeGravar?(rec?`<div class="anx-rec on"><span class="anx-rec-dot" aria-hidden="true"></span><b>Gravando <span class="anx-rec-t">${mmss((Date.now()-recIni)/1000)}</span></b><button type="button" class="btn anx-rec-ok">⏹ Parar e guardar</button><button type="button" class="link anx-rec-x">Cancelar</button></div>`:`<button type="button" class="btn ghost anx-rec-go">🎤 Gravar áudio</button>`):""}
        <span class="note anx-st" role="status">${pct!=null?`Reduzindo o vídeo… ${pct}% — deixe esta tela aberta`:enviando?`Enviando ${enviando} arquivo${enviando>1?"s":""}…`:esc(msg)}</span>
      </div>`;
      el.querySelector("input").onchange=async e=>{
        const fs=[...e.target.files]; e.target.value=""; msg="";
        for(const f of fs){enviando++; pinta();
          try{lista.push(await envia(f,p=>{pct=p; const st=el.querySelector(".anx-st"); if(st) st.textContent=`Reduzindo o vídeo… ${p}% — deixe esta tela aberta`})); pct=null}
          catch(err){pct=null; msg=erroTxt(err,f)}
          finally{enviando--; pinta()}}
        if(fs.length) op.muda?.(lista.map(a=>({...a})));
      };
      el.querySelector(".anx-rec-go")?.addEventListener("click",recComeca);
      el.querySelector(".anx-rec-ok")?.addEventListener("click",()=>recPara(false));
      el.querySelector(".anx-rec-x")?.addEventListener("click",()=>recPara(true));
      el.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{lista.splice(+b.dataset.rm,1); pinta(); op.muda?.(lista.map(a=>({...a})))});
      el.querySelectorAll(".anx-nm").forEach(b=>b.onclick=()=>abre(lista[+b.dataset.i],el.querySelector(".anx-st")));
    };
    pinta();
    return {get:()=>lista.map(a=>({...a})), set:l=>{lista=(l||[]).map(a=>({...a})); msg=""; pinta()}, limpar:()=>{lista=[]; msg=""; pinta()}, ocupado:()=>enviando>0||!!rec};
  };
})();
