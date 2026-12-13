/* Contagem do galpão / inventário (v155) — Estoque → Produtos → "📋 Contagem do galpão".
   Lista os produtos com o saldo que o app calcula NA DATA escolhida; a pessoa digita quanto tem de verdade e o app grava,
   em cada produto com diferença, uma entrada de acerto {quantidade: contado − saldo (pode ser + ou −), valorTotal:0,
   saida:"inventario", contado, saldoApp, sid} — sem valor (o custo médio não muda) e sem Financeiro. Semente por embalagem:
   uma linha por embalagem (bags, sacos, kg), acerto com `emb`. A contagem "zera" o passado: vinculo.js não aponta mais
   falta/negativo antes do último acerto do produto (`window.ivUltimo(e)`). Desfazer = Excluir o acerto na lista de entradas. */
(()=>{
  const $=s=>document.querySelector(s);
  const nq=v=>{const s=String(v??"").trim(); if(!s) return NaN; const n=parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g,"").replace(",",".")); return isFinite(n)?n:NaN};
  const rid=()=>Math.random().toString(36).slice(2,10);
  let st=null; // {data, so, q, val:{chave:"texto"}}

  const ultimo=e=>(e.entradas||[]).filter(x=>x.saida==="inventario").reduce((m,x)=>!m||String(x.data)>m?String(x.data):m,null);
  window.ivUltimo=ultimo;

  // linhas da contagem: produto comum = 1 linha; semente por embalagem = 1 linha por embalagem
  function linhas(data){
    const out=[];
    for(const e of estoque||[]){
      if(ehEmb(e)){ let gs=[]; try{gs=consumoEmb(e,data).gs}catch{}
        for(const g of gs) out.push({k:e.id+"|"+g.k,e,g,saldo:g.saldo,un:embRot(g.m,2),emb:true});
      } else { let s=0; try{s=window.saldoNaData?window.saldoNaData(e,data):resumoProd(e).saldo}catch{s=resumoProd(e).saldo} out.push({k:e.id,e,saldo:s,un:e.unidade}) }
    }
    return out.sort((a,b)=>(a.e.classe||"zz").localeCompare(b.e.classe||"zz","pt")||a.e.comercial.localeCompare(b.e.comercial,"pt"));
  }
  const zero=v=>Math.abs(v)<(window.ZERO_EST||0.0005);
  const fmt=(v,emb)=>{if(emb) return numEmb(v); const a=Math.abs(v); return Number(v).toLocaleString("pt-BR",{maximumFractionDigits:a>=100?1:a>=1?2:4})};
  const conf=l=>{const t=st.val[l.k]; return t!=null&&String(t).trim()!==""&&difDe(l)===0}; // contou e bateu: grava "conferido" (acerto 0)
  const rotOk=(n,m)=>!n&&!m?"Gravar a contagem":`Gravar ${[n?`${n} acerto${n===1?"":"s"}`:"",m?`${m} conferido${m===1?"":"s"}`:""].filter(Boolean).join(" + ")}`;
  function difDe(l){const t=st.val[l.k]; const c=nq(t); if(!isFinite(c)) return null; const d=c-l.saldo; return Math.abs(d)<=(window.folgaEst?folgaEst(Math.max(Math.abs(c),Math.abs(l.saldo))):0.0005)?0:d}

  function abrir(){
    let el=$("#iv-tela"); if(!el){el=document.createElement("div"); el.id="iv-tela"; el.className="ct-tela iv-tela"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); document.body.appendChild(el)}
    st={data:todayISO(),so:true,q:"",val:{}}; el.hidden=false; document.body.classList.add("ct-aberto"); render(); el.scrollTop=0;
  }
  function fechar(){const el=$("#iv-tela"); if(el) el.hidden=true; document.body.classList.remove("ct-aberto"); st=null}
  function render(foco){
    const el=$("#iv-tela"); if(!el||!st) return;
    const ls=linhas(st.data), qn=sem(st.q);
    const vis=ls.filter(l=>(!st.so||!zero(l.saldo)||st.val[l.k]!=null&&st.val[l.k]!=="")&&(!qn||sem(l.e.comercial+" "+(l.e.generico||"")).includes(qn)));
    const mud=ls.map(l=>({l,d:difDe(l)})).filter(x=>x.d);
    const grupos=new Map(); for(const l of vis){const c=l.e.classe||"Sem classe"; if(!grupos.has(c)) grupos.set(c,[]); grupos.get(c).push(l)}
    el.innerHTML=`<div class="ct-bar"><button type="button" class="btn ghost" id="iv-volta">‹ Voltar</button><span class="ct-bar-t">Contagem do galpão</span><button type="button" class="btn ghost iv-imp" id="iv-imp">🖨 Imprimir lista</button></div>
    <div class="ct-corpo">
      <div class="sub iv-cab">
        <p>Digite <b>quanto tem de verdade</b> de cada produto. Deixe em branco o que não conferiu. Onde a contagem for diferente do app, ele grava um <b>acerto de contagem</b> no produto — nada é apagado: notas, atividades e Financeiro continuam iguais, e o acerto pode ser excluído depois.</p>
        <div class="iv-f">
          <label>Data da contagem <input type="date" id="iv-data" value="${st.data}" max="${todayISO()}"></label>
          <label>Buscar <input type="search" id="iv-q" value="${esc(st.q)}" placeholder="Nome do produto"></label>
          <label class="iv-so"><input type="checkbox" id="iv-so"${st.so?" checked":""}> Só os que o app acha que têm saldo</label>
        </div>
      </div>
      ${[...grupos.entries()].map(([c,xs])=>`<div class="sub iv-g"><h3 class="sub-h">${esc(c)} <small>${xs.length}</small></h3>
        <div class="iv-l">${xs.map(l=>{const d=difDe(l), v=st.val[l.k]??"";
          return `<div class="iv-r${d?" mud":""}${l.saldo<-0.0005?" neg":""}">
            <div class="iv-n"><b>${esc(l.e.comercial)}</b><small>${l.emb?esc(l.un):""}${l.e.generico?(l.emb?" · ":"")+esc(l.e.generico):""}</small></div>
            <div class="iv-s"><small>No app</small><span>${fmt(l.saldo,l.emb)} ${l.emb?"":esc(l.un)}</span></div>
            <label class="iv-c"><small>Tenho</small><input inputmode="decimal" data-ivk="${esc(l.k)}" value="${esc(v)}" placeholder="—" aria-label="Quanto tem de ${esc(l.e.comercial)}"></label>
            <div class="iv-d">${d?`<small>Acerto</small><span class="${d>0?"mais":"menos"}">${d>0?"+":"−"}${fmt(Math.abs(d),l.emb)}</span>`:v!==""?`<small>&nbsp;</small><span class="ok">✓ bate</span>`:""}</div>
          </div>`}).join("")}</div></div>`).join("")||`<p class="note">Nenhum produto ${st.so?"com saldo":""}${qn?" com esse nome":""}.</p>`}
      <div class="iv-fim"><button type="button" class="btn" id="iv-ok"${mud.length||ls.some(conf)?"":" disabled"}>${rotOk(mud.length,ls.filter(conf).length)}</button>
        <span class="note">${mud.length?`${mud.filter(x=>x.d>0).length} a mais · ${mud.filter(x=>x.d<0).length} a menos — data ${brDate(st.data)}`:"Digite as quantidades contadas."}</span></div>
    </div>`;
    $("#iv-volta").onclick=fechar;
    $("#iv-imp").onclick=()=>{document.body.classList.add("iv-print"); setTimeout(()=>{window.print(); setTimeout(()=>document.body.classList.remove("iv-print"),400)},50)};
    $("#iv-data").onchange=e=>{st.data=e.target.value||todayISO(); render()};
    $("#iv-q").oninput=e=>{st.q=e.target.value; render("#iv-q")};
    $("#iv-so").onchange=e=>{st.so=e.target.checked; render()};
    el.querySelectorAll("[data-ivk]").forEach(i=>{i.oninput=()=>{st.val[i.dataset.ivk]=i.value; const r=i.closest(".iv-r"); const l=ls.find(x=>x.k===i.dataset.ivk); const d=difDe(l);
      r.classList.toggle("mud",!!d); r.querySelector(".iv-d").innerHTML=d?`<small>Acerto</small><span class="${d>0?"mais":"menos"}">${d>0?"+":"−"}${fmt(Math.abs(d),l.emb)}</span>`:i.value!==""?`<small>&nbsp;</small><span class="ok">✓ bate</span>`:"";
      const ms=ls.map(x=>difDe(x)).filter(Boolean), n=ms.length, m=ls.filter(conf).length, b=$("#iv-ok"); b.disabled=!(n+m); delete b.dataset.armed; b.textContent=rotOk(n,m);
      const nt=el.querySelector(".iv-fim .note"); if(nt) nt.textContent=n?`${ms.filter(d=>d>0).length} a mais · ${ms.filter(d=>d<0).length} a menos — data ${brDate(st.data)}`:"Digite as quantidades contadas."}});
    $("#iv-ok").onclick=e=>gravar(e.currentTarget,ls);
    if(foco){const f=$(foco); if(f){f.focus(); const n=f.value.length; try{f.setSelectionRange(n,n)}catch{}}}
  }
  async function gravar(btn,ls){
    const mud=ls.map(l=>({l,d:difDe(l)})).filter(x=>x.d||conf(x.l)); if(!mud.length) return;
    const na=mud.filter(x=>x.d).length, nc=mud.length-na;
    if(!btn.dataset.armed){btn.dataset.armed="1"; btn.textContent=`Confirmar: ${rotOk(na,nc).toLowerCase()} em ${brDate(st.data)}`; return}
    btn.disabled=true; const porProd=new Map(); for(const x of mud){if(!porProd.has(x.l.e.id)) porProd.set(x.l.e.id,[]); porProd.get(x.l.e.id).push(x)}
    let n=0;
    try{
      for(const [pid,xs] of porProd){
        btn.textContent=`Gravando ${++n} de ${porProd.size}…`;
        const {id,...doc}=estoque.find(e=>e.id===pid)||{}; if(!doc.entradas&&!doc.comercial) continue;
        const ents=xs.map(({l,d})=>{const c=nq(st.val[l.k]); const o={data:st.data,quantidade:+d.toFixed(6),valorTotal:0,saida:"inventario",contado:c,saldoApp:+l.saldo.toFixed(6),sid:rid(),
          origem:d?`Acerto da contagem do galpão: tinha ${fmt(c,l.emb)} ${l.un}, o app dizia ${fmt(l.saldo,l.emb)}`:`Conferido na contagem do galpão: ${fmt(c,l.emb)} ${l.un}, igual ao app`,criadoEm:new Date().toISOString()}; if(l.emb) o.emb=l.g.m; return o});
        doc.entradas=[...(doc.entradas||[]),...ents];
        await db.collection("estoque").doc(pid).set(doc);
      }
      window.ponte?.aviso?.(`Contagem gravada: ${rotOk(na,nc).replace(/^Gravar /,"")} em ${porProd.size} produto${porProd.size===1?"":"s"}.`,true);
      fechar(); try{renderEstoque()}catch{}
    }catch(err){console.error(err); btn.disabled=false; delete btn.dataset.armed; btn.textContent="Falhou. Tente de novo"}
  }
  const sem=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();

  function poeBotao(){const b=$("#es-busca"); if(!b||$("#iv-abrir")) return; const f=b.closest(".field")||b;
    f.insertAdjacentHTML("beforebegin",`<div class="iv-entra"><button type="button" class="btn ghost" id="iv-abrir">📋 Contagem do galpão (inventário)</button></div>`);
    $("#iv-abrir").onclick=abrir}
  poeBotao();
  window.ivAbrir=abrir;
})();
