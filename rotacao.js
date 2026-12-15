/* Diário da Lavoura — histórico da área / rotação de culturas (v112)
   Para cada talhão, o que foi plantado em cada safra: vem dos plantios executados (registros) e das
   anotações de safras passadas (config/rotacao {itens:[{id, talhao, safra (ano de início), epoca, cultura, cultivar, area, prod, obs}]}),
   para as safras de antes do app.
   - Painel → Talhões hoje: linha discreta "Rotação: 24/25 Soja → Trigo · 25/26 Soja → Aveia (cobertura)" (window.rotLinha).
   - Tela do talhão: caixa "Histórico da área (rotação de culturas)" com todas as safras, e "+ Anotar safra passada" (window.rotBloco / rotLiga). */
(function(){
  let itens=[], pronto=false, form=null; // form = {t, id|null}
  // produção da anotação (v147): digitada como o dado que se tem; grava sempre sc/ha em `prod` e o digitado em `prodInfo {v, un}`
  const PROD_UN=[["sctot","sacas no total"],["kgtot","kg no total"],["scha","sc/ha"],["kgha","kg/ha"]];
  const scHa=(v,un,ar)=>!(v>0)?null:un==="scha"?v:un==="kgha"?v/60:!(ar>0)?null:un==="sctot"?v/ar:v/60/ar;
  const lerN=t=>{t=String(t||"").trim(); if(!t) return null; if(/,/.test(t)) t=t.replace(/\./g,"").replace(",","."); else if(/^\d{1,3}(\.\d{3})+$/.test(t)) t=t.replace(/\./g,""); const n=Number(t); return isFinite(n)&&n>0?n:null};
  // anotação antiga (antes da v147) com o TOTAL de sacas digitado como sc/ha: mais de 200 sc/ha não existe → lê como sacas no total
  const prodVelho=x=>!x.prodInfo&&Number(x.prod)>200&&Number(x.area)>0?{prod:Number(x.prod)/Number(x.area),prodInfo:{v:Number(x.prod),un:"sctot"}}:{};
  const EPOCAS=[["verao","Verão"],["safrinha","Safrinha"],["inverno","Inverno"],["cobertura","Cobertura"]];
  const sem=x=>String(x||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().trim();
  const COB=/aveia|nabo|braqui|brachi|centeio|ervilhaca|crotal|milheto|mourisco|tremo|azevem|cobertura|\bmix\b/;
  const haDe=t=>Number((typeof propCfg!=="undefined"?propCfg.talhoes:[]).find(x=>x.n===t)?.ha)||0;
  const tem=(r,t)=>(r.talhoes||[]).includes(t);
  const epocaDe=d=>{const m=Number(String(d).slice(5,7)); return m>=7&&m<=12?0:m<=3?1:2};
  const sfReg=r=>typeof safraReg==="function"?safraReg(r):safraDe(r.data);

  // produtividade da colheita que fecha o plantio p no talhão t (sc/ha)
  function prodDe(p,t){
    const kc=sem(p.campos?.cultura);
    const c=registros.filter(r=>r.tipo==="colheita"&&!ehProg(r)&&tem(r,t)&&r.data>=p.data&&(!sem(r.campos?.cultura)||sem(r.campos.cultura)===kc)).sort((a,b)=>a.data.localeCompare(b.data))[0];
    if(!c) return null;
    const sc=(c.romaneios||[]).reduce((a,x)=>a+(Number(x.sacas)||0),0), ar=Object.values(c.areas||{}).reduce((a,b)=>a+(Number(b)||0),0);
    if(sc>0&&ar>0) return {prod:sc/ar,colheita:c.data};
    return Number(c.campos?.produtividade)>0?{prod:Number(c.campos.produtividade),colheita:c.data}:{prod:null,colheita:c.data};
  }

  // Map safra → [{cultura, cultivares[], area, prod, cob, ep, manual, id, obs}]
  function historico(t){
    const m=new Map(), add=(sy,x)=>{(m.get(sy)||m.set(sy,[]).get(sy)).push(x)};
    const ha=haDe(t);
    const ps=registros.filter(r=>r.tipo==="plantio"&&!ehProg(r)&&tem(r,t)).sort((a,b)=>a.data.localeCompare(b.data));
    const grp=new Map(), ult=new Map(); // safra|cultura → junta as variedades (v163: plantio da mesma cultura mais de 60 dias depois = outra lavoura)
    for(const p of ps){
      const sy=sfReg(p), cu=p.campos?.cultura||"Sem cultura", k0=sy+"|"+sem(cu);
      let g=ult.get(k0);
      // outra lavoura: plantio mais de 60 dias depois, ou depois de uma colheita dessa cultura no talhão (o ciclo anterior já fechou)
      if(g&&((Date.parse(p.data)-Date.parse(g.data))/864e5>60||registros.some(c=>c.tipo==="colheita"&&!ehProg(c)&&tem(c,t)&&c.data>=g.data&&c.data<p.data&&(!sem(c.campos?.cultura)||sem(c.campos.cultura)===sem(cu))))) g=null;
      if(!g){g={sy,cultura:cu,cultivares:[],area:0,data:p.data,ep:epocaDe(p.data),cob:COB.test(sem(cu)),prods:[],ps:[]}; grp.set(k0+"|"+p.data,g); ult.set(k0,g)}
      g.ps.push(p);
      if(p.campos?.cultivar&&!g.cultivares.includes(p.campos.cultivar)) g.cultivares.push(p.campos.cultivar);
      g.area+=Number(p.areas?.[t])||ha;
    }
    const gs=[...grp.values()];
    for(const g of gs){
      // colheitas da lavoura no talhão: da 1ª data de plantio até o plantio seguinte da mesma cultura; área colhida limitada à plantada
      const kc=sem(g.cultura), prox=gs.filter(o=>o!==g&&sem(o.cultura)===kc&&o.data>g.data).map(o=>o.data).sort()[0];
      const cols=registros.filter(r=>r.tipo==="colheita"&&!ehProg(r)&&tem(r,t)&&r.data>=g.data&&(!prox||r.data<prox)&&(!sem(r.campos?.cultura)||sem(r.campos.cultura)===kc));
      let sc=0, ar=0;
      for(const c of cols){const at=Object.values(c.areas||{}).reduce((a,b)=>a+(Number(b)||0),0)||ha||1, aq=Number(c.areas?.[t])||ha, s0=(c.romaneios||[]).reduce((a,x)=>a+(Number(x.sacas)||0),0);
        sc+=s0*aq/at; ar+=aq; if(!s0&&Number(c.campos?.produtividade)>0) sc+=Number(c.campos.produtividade)*aq}
      const aPl=Math.min(g.area,ha||g.area), aCol=Math.min(ar,aPl||ar);
      // linha do tempo (v148): início (manejo antes do plantio), fim = última colheita no talhão, ou "Lavoura encerrada em";
      // sem nenhum dos dois: até o próximo plantio de outra cultura no talhão; sem isso, ainda no campo (até hoje) ou ~5 meses (antiga)
      const ini=g.ps.reduce((m,p)=>{const i=p.campos?.inicio&&p.campos.inicio<p.data?p.campos.inicio:p.data; return i<m?i:m},g.data);
      const enc=g.ps.map(p=>p.campos?.encerrada).filter(Boolean).sort().pop();
      let fim=cols.length?cols.map(c=>c.dataFim||c.data).sort().pop():enc||null, fimTipo=cols.length?"colheita":enc?"encerrada":null;
      if(!fim){const q=gs.filter(o=>o!==g&&sem(o.cultura)!==kc&&o.data>g.data).map(o=>o.data).sort()[0];
        if(q){fim=q; fimTipo="proximo"} else if((Date.parse(todayISO())-Date.parse(g.data))/864e5<300){fim=todayISO(); fimTipo="campo"} else {fim=new Date(Date.parse(g.data)+150*864e5).toISOString().slice(0,10); fimTipo="aprox"}}
      add(g.sy,{sy:g.sy,cultura:g.cultura,cultivares:g.cultivares,area:aPl,prod:sc>0&&aCol>0?sc/aCol:null,
        colhida:cols.length>0,cob:g.cob&&!cols.length,ep:g.cob&&!cols.length?3:g.ep,data:g.data,ini,fim,fimTipo,cols:cols.length});
    }
    // v163: anotação igual a uma lavoura lançada no app (mesma cultura, mesmo período) fica de fora e vai para m.rep (aviso "anotações repetidas")
    const apps=[...m.values()].flat(), rep=[];
    const dia=d=>Date.parse(d)/864e5;
    const repDe=(x,sy)=>apps.find(a=>{if(sem(a.cultura)!==sem(x.cultura||"")) return false;
      if(x.plantio){const i0=dia(x.plantio), f0=x.colheita&&x.colheita>x.plantio?dia(x.colheita):i0+120, i1=dia(a.data), f1=dia(a.fim||a.data);
        if(Math.abs(i0-i1)<=45) return true; const ov=Math.min(f0,f1)-Math.max(i0,i1); return ov>0&&ov>=0.5*Math.min(f0-i0,f1-i1)}
      return a.sy===sy&&(EPOCAS.findIndex(e=>e[0]===x.epoca)===a.ep||x.epoca==="cobertura"&&a.cob)});
    for(let x of itens) if(x.talhao===t&&Number.isFinite(Number(x.safra))){
      const ep=Math.max(0,EPOCAS.findIndex(e=>e[0]===x.epoca));
      x={...x,...prodVelho(x)};
      const igual=repDe(x,Number(x.safra)); if(igual){rep.push({x,a:igual}); continue}
      add(Number(x.safra),{cultura:x.cultura||"Sem cultura",cultivares:x.cultivar?[x.cultivar]:[],area:Number(x.area)||null,prod:Number(x.prod)>0?Number(x.prod):null,
        cob:x.epoca==="cobertura",ep,manual:true,id:x.id,obs:x.obs||"",prodInfo:x.prodInfo||null,data:x.plantio||null,plantio:x.plantio||null,colheita:x.colheita||null});
    }
    m.rep=rep;
    for(const l of m.values()) l.sort((a,b)=>(a.data&&b.data?String(b.data).localeCompare(String(a.data)):0)||b.ep-a.ep); // mais recente primeiro (anotação sem data: pela época)
    return m;
  }
  const dtc=d=>{const [a,m,dd]=String(d).split("-"); return `${dd}/${m}/${a.slice(2)}`};
  const totTxt=x=>{const i=x.prodInfo; if(!i) return ""; const sc=i.un==="sctot"?i.v:i.un==="kgtot"?i.v/60:null; return sc?` <small>(${num(Math.round(sc))} sc${i.un==="kgtot"?` · ${num(i.v)} kg`:""})</small>`:""};
  const nomeC=x=>`${esc(x.cultura)}${x.cob?` <small>(cobertura)</small>`:""}`;

  // linha discreta no cartão do Painel: as 3 safras antes da atual
  window.rotLinha=t=>{
    const h=historico(t), cur=safraDe(todayISO());
    const sys=[...h.keys()].filter(y=>y<cur).sort((a,b)=>a-b).slice(-3);
    if(!sys.length) return "";
    return `<small class="ci-sub ci-rot" title="Histórico da área">↻ ${sys.map(y=>`<b>${safraLab(y)}</b> ${h.get(y).map(nomeC).join(" → ")}`).join(" · ")}</small>`;
  };

  function formHtml(t,x){
    if(x) x={...x,...prodVelho(x)};
    const cur=safraDe(todayISO()), anos=[]; for(let y=cur;y>=cur-15;y--) anos.push(y);
    const cs=[...new Set([...(typeof propCfg!=="undefined"?propCfg.culturas||[]:[]),"Soja","Milho","Trigo","Feijão","Aveia","Cevada","Nabo","Braquiária"])];
    return `<div class="rot-form" data-rotf="${esc(t)}">
      <div class="rot-g">
        <label>Data do plantio<input class="rot-pl" type="date" value="${esc(x?.plantio||"")}"></label>
        <label>Data da colheita <small>(opcional)</small><input class="rot-co" type="date" value="${esc(x?.colheita||"")}"></label>
      </div>
      <p class="note rot-calc" aria-live="polite"></p>
      <div class="rot-g">
        <label>Safra <small class="rot-sya">(pela data do plantio)</small><select class="rot-sy">${anos.map(y=>`<option value="${y}"${(x?Number(x.safra):cur-1)===y?" selected":""}>${safraLab(y)}</option>`).join("")}</select></label>
        <label>Época<select class="rot-ep">${EPOCAS.map(([k,l])=>`<option value="${k}"${(x?.epoca||"verao")===k?" selected":""}>${l}</option>`).join("")}</select></label>
        <label>Cultura<input class="rot-cu" list="rot-dl" value="${esc(x?.cultura||"")}" placeholder="Soja, milho, aveia…"></label>
        <label>Variedade <small>(opcional)</small><input class="rot-cv" value="${esc(x?.cultivar||"")}"></label>
        <label>Área (ha)<input class="rot-ar" type="number" step="0.1" inputmode="decimal" value="${x?.area??haDe(t)}"></label>
        <label class="rot-prl">Produção <small>(opcional)</small><span class="rot-prw"><input class="rot-pr" type="text" inputmode="decimal" value="${esc(x?.prodInfo?String(x.prodInfo.v).replace(".",","):x?.prod!=null?String(Math.round(x.prod*10)/10).replace(".",","):"")}" placeholder="Ex.: 3608"><select class="rot-pu" aria-label="Unidade da produção">${PROD_UN.map(([k,l])=>`<option value="${k}"${(x?.prodInfo?.un||"scha")===k?" selected":""}>${l}</option>`).join("")}</select></span></label>
      </div>
      <label>Observação <small>(opcional)</small><input class="rot-ob" value="${esc(x?.obs||"")}" placeholder="Ex.: granizo, replantio, palhada fraca…"></label>
      <datalist id="rot-dl">${cs.map(c=>`<option value="${esc(c)}">`).join("")}</datalist>
      <div class="rot-bts"><button type="button" class="btn fn-mini" data-rotok>${x?"Salvar":"Anotar"}</button><button type="button" class="link" data-rotx>Cancelar</button>${x?`<button type="button" class="link danger" data-rotdel="${x.id}">Excluir</button>`:""}</div>
    </div>`;
  }

  // atividades de uma lavoura passada (v142): as mesmas do "Resultado da lavoura", só as deste talhão; tocar = Editar e voltar para cá
  const atvAb=new Set();
  const atvK=x=>window.rlIdDe?window.rlIdDe(x.cultura,x.sy,x.data||x.pl):x.cultura+"_"+x.sy;
  function atvDe(t,x){
    const L=window.rlLista?.().find(M=>M.id===atvK(x)); if(!L) return [];
    let c=null; try{c=window.rlCalcula(L)}catch(e){console.warn("rot atividades",e); return []}
    return (c?.ativ||[]).filter(a=>(a.r.talhoes||[]).includes(t)).map(a=>a.r).sort((a,b)=>String(b.data).localeCompare(String(a.data)));
  }
  const atvBt=(t,x)=>{const k=t+"|"+atvK(x); return ` <button type="button" class="link rot-ed" data-rotatv="${esc(k)}" aria-expanded="${atvAb.has(k)}">${atvAb.has(k)?"fechar atividades":"atividades"}</button>`};
  function atvLista(t,x){
    const rs=atvDe(t,x);
    if(!rs.length) return `<p class="note rot-atv-v">Nenhuma atividade desta lavoura lançada no ${esc(t)}.</p>`;
    const dt=d=>d?d.split("-").reverse().join("/"):"";
    const prods=r=>(r.campos?.produtos||[]).map(p=>p.nome).filter(Boolean);
    return `<ul class="rot-atv">${rs.map(r=>{const pr=prods(r), tl=(typeof TIPOS!=="undefined"&&TIPOS[r.tipo]?.label)||r.tipo;
      return `<li><button type="button" class="rot-atv-b" data-rotedit="${esc(r.id)}" data-rott2="${esc(t)}" data-rotk="${esc(t+"|"+atvK(x))}">
        <span class="rot-atv-d">${dt(r.data)}</span><span class="rot-atv-t"><b>${esc(tl)}${r.nome?` · ${esc(r.nome)}`:""}</b>${r.situacao==="programada"?` <small class="rot-prog">programada</small>`:""}${pr.length?`<small>${esc(pr.slice(0,4).join(", "))}${pr.length>4?` e mais ${pr.length-4}`:""}</small>`:""}</span><span class="rot-atv-e">Editar ›</span></button></li>`}).join("")}</ul>`;
  }

  /* ---------- linha do tempo do talhão (v148) ----------
     Uma barra por cultura, do início (manejo antes do plantio, mais clara) até a colheita/encerramento; sobrepostas vão em linhas
     diferentes. Zoom: Tudo · 5 safras · 2 safras · 1 safra (rola para o lado). Tocar na barra mostra os detalhes embaixo. */
  const LT_COR=[[/soja/,"#3f8f3a"],[/milho/,"#e0a21b"],[/trigo/,"#b9822e"],[/cevada/,"#c9a85a"],[/feij/,"#9b4a2f"],[/aveia/,"#7aa6a1"],
    [/nabo|braqui|brachi|centeio|ervilhaca|crotal|milheto|mourisco|tremo|azevem|cobertura|\bmix\b/,"#5f9ea0"],[/canola/,"#d8c22a"],[/sorgo/,"#a5552c"],[/girassol/,"#e8b923"],[/triticale/,"#a88b4a"]];
  const LT_EXTRA=["#6b7fb3","#b0607a","#5b8c6e","#8a6bb3","#b38a5b"];
  const ltCor=cu=>{const k=sem(cu); const f=LT_COR.find(([r])=>r.test(k)); if(f) return f[1]; let h=0; for(const ch of k) h=(h*31+ch.charCodeAt(0))>>>0; return LT_EXTRA[h%LT_EXTRA.length]};
  const isoAdd=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
  const EP_APROX={verao:[0,"10-01",150],safrinha:[1,"02-01",140],inverno:[1,"05-15",150],cobertura:[1,"04-15",150]};
  const ltSel=new Map(); // talhão → chave escolhida
  // v152: correção de solo na linha do tempo (losango na data + faixa das safras em que o custo é dividido)
  let ltCorrOn=(()=>{try{return localStorage.getItem("lt-corr")!=="0"}catch{return true}})();
  const LT_CAL=["#8a5a1c","#e7c27d"], LT_OUT=["#5b4fb3","#c6c0ee"];
  const ltCorr=t=>{try{return (window.corr?.aplic?.()||[]).filter(x=>(x.r.talhoes||[]).includes(t))}catch{return []}};
  const ltCorrTem=ts=>ts.some(t=>ltCorr(t).length);
  const ltChk=()=>`<label class="lt-cchk"><input type="checkbox" data-ltcorr${ltCorrOn?" checked":""}> Mostrar correção de solo</label>`;
  const ltCorrLeg=()=>`<span><i class="lt-ldm" style="background:${LT_CAL[0]}"></i>Calcário / gesso</span><span><i class="lt-ldm" style="background:${LT_OUT[0]}"></i>Outros corretivos</span><span><i class="lt-lfx" style="background:${LT_CAL[1]}"></i>Safras em que o custo é dividido</span>`;
  const ltScroll=new Map();
  let ltZoom=(()=>{try{return localStorage.getItem("lt-zoom")||"tudo"}catch{return "tudo"}})();
  let ltAberto=(()=>{try{return localStorage.getItem("lt-aberto")==="1"}catch{return false}})();
  function ltItens(t){
    const h=historico(t), out=[];
    for(const [sy,l] of h) for(const x of l){
      let ini, pl, fim, aprox=false, tipo=x.fimTipo||null;
      if(!x.manual){ini=x.ini||x.data; pl=x.data; fim=x.fim; aprox=tipo==="aprox"}
      else{
        const ep=x.cob?"cobertura":EPOCAS[x.ep]?.[0]||"verao", a=EP_APROX[ep]||EP_APROX.verao;
        if(x.plantio){pl=ini=x.plantio} else {pl=ini=`${sy+a[0]}-${a[1]}`; aprox=true}
        if(x.colheita&&x.colheita>pl){fim=x.colheita; tipo="colheita"} else {fim=isoAdd(pl,a[2]); aprox=true; tipo=tipo||"aprox"}
      }
      if(!pl||!fim||fim<pl) continue;
      out.push({...x,sy,ini,pl,fim,aprox,tipo,k:x.manual?"m|"+x.id:"a|"+sem(x.cultura)+"|"+sy+"|"+x.data});
    }
    out.sort((a,b)=>a.ini.localeCompare(b.ini));
    // linhas: cada barra na 1ª linha em que não encosta em outra
    // v167: o manejo antes do plantio (parte clara) pode encostar na cultura anterior da mesma área — a cultura seguinte fica
    // na mesma linha, e a parte clara começa onde a anterior termina (antes ia para uma 2ª linha só por causa da dessecação)
    const fins=[]; for(const x of out){let i=fins.findIndex(f=>f<=x.ini); if(i<0) i=fins.findIndex(f=>f<=x.pl); if(i<0){i=fins.length; fins.push("")}
      if(fins[i]&&fins[i]>x.ini) x.iniV=fins[i]; fins[i]=x.fim; x.lane=i}
    return {itens:out,lanes:Math.max(1,fins.length)};
  }
  const LT_Z=[["tudo","Tudo"],["5","5 safras"],["2","2 safras"],["1","1 safra"]];
  function ltBloco(t){
    const {itens:its}=ltItens(t), cs=ltCorr(t); if(!its.length&&!cs.length) return "";
    const sys=[...new Set([...its.map(x=>x.sy),...cs.map(x=>x.sy0)])];
    return `<details class="rot-box lt-box"${ltAberto?" open":""} data-ltt="${esc(t)}">
      <summary>Linha do tempo <small>${its.length} cultura${its.length===1?"":"s"}${cs.length?` · ${cs.length} correç${cs.length===1?"ão":"ões"} de solo`:""} · desde ${safraLab(Math.min(...sys))}</small></summary>
      <div class="lt-zoom" role="group" aria-label="Zoom">${LT_Z.map(([k,l])=>`<button type="button" class="lt-z${ltZoom===k?" on":""}" data-ltz="${k}">${l}</button>`).join("")}</div>
      ${cs.length?ltChk():""}
      <div class="lt-scroll"><div class="lt-svg"></div></div>
      <div class="lt-cores"></div>
      <div class="lt-det"></div>
      <p class="note lt-leg">Toque numa barra para ver os detalhes. Parte mais clara = manejo antes do plantio · contorno tracejado = data aproximada · ▸ = ainda no campo.${cs.length?" ◆ = correção de solo (toque para ver); a faixa clara mostra as safras em que o custo está sendo dividido.":""}</p>
    </details>`;
  }
  // desenha um talhão (tela do talhão) ou vários (Painel → Linha do tempo) no mesmo eixo de datas
  function ltDesenha(box,ts){
    ts=Array.isArray(ts)?ts:[ts];
    const geral=ts.length>1||box.dataset.ltgeral==="1", sk=geral?"__geral":ts[0];
    const N=Math.max(1,Number(window.corr?.n?.())||3);
    const blocos=ts.map(t=>({t,...ltItens(t),cor:ltCorrOn?ltCorr(t):[]})).filter(B=>B.itens.length||B.cor.length);
    for(const B of blocos){B.ln=B.itens.length?B.lanes:0;
      // correções com faixas que se cruzam vão em linhas diferentes (como as culturas)
      const fins=[]; B.cor=B.cor.map(x=>{const fim=`${x.sy0+N}-07-01`; let i=fins.findIndex(f=>f<=x.r.data); if(i<0){i=fins.length; fins.push("")} fins[i]=fim; return {...x,cl:i}}); B.cls=fins.length}
    const sc=box.querySelector(".lt-scroll"), alvo=box.querySelector(".lt-svg");
    if(!sc) return;
    const its=blocos.flatMap(B=>B.itens.map(x=>({...x,t:B.t,kk:B.t+"#"+x.k})));
    const cs=blocos.flatMap(B=>B.cor.map(x=>({...x,t:B.t,kk:B.t+"#c|"+x.r.id})));
    if(!its.length&&!cs.length){alvo.innerHTML=`<p class="note" style="padding:10px">Nenhuma cultura lançada ou anotada ainda.</p>`; return}
    const hoje=todayISO(), sy0=Math.min(...its.map(x=>safraDe(x.ini)),...cs.map(x=>x.sy0)), sy1=Math.max(safraDe(hoje),...its.map(x=>safraDe(x.fim)),...cs.map(x=>x.sy0+N-1));
    const d0=`${sy0}-07-01`, d1=`${sy1+1}-07-01`, tot=(Date.parse(d1)-Date.parse(d0))/864e5;
    const cw=Math.max(260,sc.clientWidth||340), nS=sy1-sy0+1, vis=ltZoom==="tudo"?nS:Math.min(nS,Number(ltZoom));
    const ppd=cw/(vis*365.25), W=Math.round(tot*ppd), X=d=>Math.round((Date.parse(d)-Date.parse(d0))/864e5*ppd*10)/10;
    const TOP=22, LH=38, BH=30, CL=20, CAB=geral?20:0, sel=ltSel.get(sk);
    // altura de cada bloco (talhão): linhas das culturas + a linha da correção de solo (se houver)
    let y0=TOP; for(const B of blocos){B.y=y0; y0+=CAB+B.ln*LH+(B.cls?B.cls*CL+4:0)+(geral?6:0)} const H=y0+18;
    let g="";
    for(let y=sy0;y<=sy1;y++){const a=X(`${y}-07-01`), b=X(`${y+1}-07-01`), w=b-a;
      g+=`<rect x="${a}" y="0" width="${w}" height="${H}" class="${(y-sy0)%2?"lt-fx2":"lt-fx"}"/><line x1="${a}" x2="${a}" y1="0" y2="${H}" class="lt-sep"/>`;
      g+=ltZoom==="tudo"?`<text x="${a+w/2}" y="15" class="lt-sy" text-anchor="middle">${w>84?"Safra ":""}${safraLab(y)}</text>`:`<text x="${a+6}" y="15" class="lt-sy">${w>84?"Safra ":""}${safraLab(y)}</text>`;
      for(let m=0;m<12;m++){const mm=(m+6)%12+1, yy=mm>=7?y:y+1, d=`${yy}-${String(mm).padStart(2,"0")}-01`, x=X(d);
        if(ppd*30>=12){g+=`<text x="${x+ppd*15}" y="${H-5}" class="lt-m" text-anchor="middle">${"JFMAMJJASOND"[mm-1]}</text>`; if(m) g+=`<line x1="${x}" x2="${x}" y1="${TOP}" y2="${H-16}" class="lt-mt"/>`}
        else if(mm===1&&ppd*365>=60) g+=`<text x="${x}" y="${H-5}" class="lt-m" text-anchor="middle">${yy}</text>`}
    }
    if(geral) for(const B of blocos){
      if(B!==blocos[0]) g+=`<line x1="0" x2="${W}" y1="${B.y-3}" y2="${B.y-3}" class="lt-div"/>`;
      g+=`<text x="6" y="${B.y+14}" class="lt-tn">${esc(B.t)} <tspan class="lt-tha">${num(haDe(B.t))} ha</tspan></text>`;
    }
    for(const x of its){
      const B=blocos.find(o=>o.t===x.t), a=X(x.iniV||x.ini), p=X(x.pl), b=Math.max(X(x.fim),p+3), y=B.y+CAB+x.lane*LH+4, c=ltCor(x.cultura), on=sel===x.kk;
      const w=b-a, pv=x.prod?num(Math.round(x.prod*10)/10):"", cabe=(t,px=6.3)=>t.length*px+10+(x.tipo==="campo"?12:0)<=w;
      g+=`<g class="lt-bar${on?" on":""}" data-ltk="${esc(x.kk)}" tabindex="0" role="button" aria-label="${esc(x.t+": "+x.cultura+" "+brDate(x.pl))}">`;
      if(p>a) g+=`<rect x="${a}" y="${y}" width="${p-a}" height="${BH}" rx="5" fill="${c}" opacity=".35"/>`;
      g+=`<rect x="${p}" y="${y}" width="${b-p}" height="${BH}" rx="5" fill="${c}"${x.aprox?` opacity=".6" stroke="${c}" stroke-dasharray="4 3" stroke-width="1.5"`:""}/>`;
      if(x.tipo==="campo") g+=`<text x="${b-3}" y="${y+19}" class="lt-tx" text-anchor="end">▸</text>`;
      if(on) g+=`<rect x="${a-2}" y="${y-2}" width="${w+4}" height="${BH+4}" rx="7" class="lt-on"/>`;
      // v150: produtividade sempre que couber (2ª linha); a cultura também aparece pela cor (legenda)
      const nome=cabe(x.cultura,5.6)?x.cultura:w>=24?x.cultura.slice(0,3):"";
      const prodT=!pv?"":cabe(pv+" sc/ha",6.6)?pv+" sc/ha":cabe(pv+" sc",6.6)?pv+" sc":cabe(pv,6.6)?pv:w>=18?num(Math.round(x.prod)):"";
      if(prodT){ if(nome) g+=`<text x="${a+5}" y="${y+12}" class="lt-tx lt-tx1">${esc(nome)}</text>`; g+=`<text x="${a+5}" y="${y+(nome?25:20)}" class="lt-tx lt-tx2">${esc(prodT)}</text>`}
      else if(nome) g+=`<text x="${a+5}" y="${y+19}" class="lt-tx">${esc(nome)}</text>`;
      g+=`</g>`;
    }
    // correção de solo: faixas primeiro (atrás), depois os losangos
    for(const x of cs){const B=blocos.find(o=>o.t===x.t), yc=B.y+CAB+B.ln*LH+12+x.cl*CL, a=X(x.r.data), b=X(`${x.sy0+N}-07-01`), c=x.cal?LT_CAL:LT_OUT;
      g+=`<rect x="${a}" y="${yc-3}" width="${Math.max(2,b-a)}" height="6" rx="3" fill="${c[1]}" opacity=".75"/>`}
    for(const x of cs){const B=blocos.find(o=>o.t===x.t), yc=B.y+CAB+B.ln*LH+12+x.cl*CL, a=X(x.r.data), c=x.cal?LT_CAL:LT_OUT, on=sel===x.kk, r=7;
      g+=`<g class="lt-bar lt-dm${on?" on":""}" data-ltk="${esc(x.kk)}" tabindex="0" role="button" aria-label="${esc(x.t+": correção de solo "+brDate(x.r.data))}">`
        +`<rect x="${a-12}" y="${yc-12}" width="24" height="24" fill="transparent"/>`
        +(on?`<path d="M${a} ${yc-r-4}L${a+r+4} ${yc}L${a} ${yc+r+4}L${a-r-4} ${yc}Z" class="lt-on"/>`:"")
        +`<path d="M${a} ${yc-r}L${a+r} ${yc}L${a} ${yc+r}L${a-r} ${yc}Z" fill="${c[0]}" stroke="#fff" stroke-width="1.5"/></g>`}
    const xh=X(hoje); g+=`<line x1="${xh}" x2="${xh}" y1="${TOP-4}" y2="${H-14}" class="lt-hoje"/><text x="${xh+3}" y="${TOP+2}" class="lt-hj">hoje</text>`;
    alvo.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${g}</svg>`;
    // nome do talhão acompanha a rolagem (fica sempre à esquerda)
    const nomes=[...alvo.querySelectorAll(".lt-tn")], fixa=()=>nomes.forEach(n=>n.setAttribute("x",sc.scrollLeft+6));
    const ks=sk+"|"+ltZoom; sc.scrollLeft=ltScroll.has(ks)?ltScroll.get(ks):Math.max(0,xh-cw*.85); fixa();
    sc.onscroll=()=>{ltScroll.set(ks,sc.scrollLeft); fixa()};
    alvo.querySelectorAll("[data-ltk]").forEach(gEl=>{const f=()=>{const k=gEl.dataset.ltk; ltSel.get(sk)===k?ltSel.delete(sk):ltSel.set(sk,k); const yv=sc.scrollLeft; ltDesenha(box,ts); sc.scrollLeft=yv; fixa()};
      gEl.addEventListener("click",f); gEl.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault(); f()}})});
    const xc=cs.find(x=>x.kk===sel), xs=its.find(x=>x.kk===sel);
    if(xc) ltDetCorr(box,xc,geral,N); else ltDet(box,xs?xs.t:null,xs,geral);
    const cores=box.querySelector(".lt-cores"); if(cores) cores.innerHTML=ltCoresHtml(its)+(cs.length?ltCorrLeg():"");
  }
  const ltCoresHtml=its=>[...new Map(its.map(x=>[sem(x.cultura),x.cultura])).values()].map(c=>`<span><i style="background:${ltCor(c)}"></i>${esc(c)}</span>`).join("");
  function ltDet(box,t,x,geral){
    const el=box.querySelector(".lt-det"); if(!el) return;
    if(!x){el.innerHTML=""; return}
    const dias=Math.round((Date.parse(x.fim)-Date.parse(x.pl))/864e5), fimTxt={colheita:"colheita",encerrada:"encerrada",proximo:"até o plantio seguinte",campo:"ainda no campo",aprox:"fim aproximado"}[x.tipo]||"";
    const rlId=atvK(x), temRl=!x.manual&&window.rlLista?.().some(L=>L.id===rlId);
    el.innerHTML=`<div class="lt-card" style="border-left-color:${ltCor(x.cultura)}">
      ${geral?`<div class="lt-ct">${esc(t)}</div>`:""}<b>${nomeC(x)}${x.cultivares?.length?` · ${esc(x.cultivares.join(", "))}`:""}</b> <small>safra ${safraLab(x.sy)}${x.manual?" · anotada":""}</small>
      <div>${x.ini<x.pl?`Início do manejo ${brDate(x.ini)} · `:""}${x.manual&&!x.plantio?"Plantio (época aproximada)":"Plantio "+brDate(x.pl)}${x.tipo==="campo"?" · ainda no campo":` · ${fimTxt} ${x.aprox?"≈ ":""}${brDate(x.fim)}`} <small>(${dias} dias)</small></div>
      <div>${x.area?`${num(x.area)} ha`:""}${x.prod?`${x.area?" · ":""}<b>${num(Math.round(x.prod*10)/10)} sc/ha</b>${totTxt(x)}`:""}${x.obs?` · ${esc(x.obs)}`:""}</div>
      <div class="lt-bts">${geral?`<button type="button" class="link" data-ltabre>Abrir o ${esc(t)}</button>`:""}${x.manual?`<button type="button" class="link" data-ltan="${esc(x.id)}">Editar anotação</button>`:`<button type="button" class="link" data-ltatv>Ver atividades</button>`}${temRl?` <button type="button" class="link" data-ltrl="${esc(rlId)}">Resultado da lavoura</button>`:""}</div>
    </div>`;
    // na tela geral, abre a tela do talhão antes
    const abre=fn=>{if(geral){fn(); window.abreTalhao?.(t)} else {fn(); box._redesenha?.()}};
    el.querySelector("[data-ltabre]")?.addEventListener("click",()=>window.abreTalhao?.(t));
    el.querySelector("[data-ltrl]")?.addEventListener("click",e=>window.rlAbre?.(e.currentTarget.dataset.ltrl));
    el.querySelector("[data-ltan]")?.addEventListener("click",e=>{const it=itens.find(i=>i.id===e.currentTarget.dataset.ltan); if(!it) return; abre(()=>{form={t:it.talhao,id:it.id}; rotAberto.add(t)}); ltVaiAte(t,".rot-form")});
    el.querySelector("[data-ltatv]")?.addEventListener("click",()=>{const k=t+"|"+rlId; abre(()=>{atvAb.add(k); rotAberto.add(t)}); ltVaiAte(t,`[data-rotatv="${CSS.escape(k)}"]`)});
  }
  function ltDetCorr(box,x,geral,N){
    const el=box.querySelector(".lt-det"); if(!el) return;
    const r=x.r, t=x.t, s=x.sy0, c=x.cal?LT_CAL:LT_OUT, area=window.corr.area(r), tot=window.corr.ha(r)*area, aT=Number(r.areas?.[t])||haDe(t);
    const outros=(r.talhoes||[]).filter(o=>o!==t);
    const doses=x.ps.map(p=>`${esc(p.nome)}${p.dose!=null&&p.dose!==""?`: ${num(Number(p.dose))} ${esc(p.unidade||"")}`:""}`).join(" · ");
    el.innerHTML=`<div class="lt-card" style="border-left-color:${c[0]}">
      ${geral?`<div class="lt-ct">${esc(t)}</div>`:""}<b>${esc(x.ps.map(p=>p.nome).join(" + ")||"Correção de solo")}</b> <small>correção de solo</small>
      <div>${brDate(r.data)}${r.dataFim?` a ${brDate(r.dataFim)}`:""} · ${num(aT)} ha${outros.length?` <small>(junto com ${esc(outros.join(", "))})</small>`:""}</div>
      ${doses?`<div>${doses}</div>`:""}
      <div>${tot>0.5?`Custo ${brl(tot)}${outros.length?" (lançamento todo)":""} · ${N>1?`${brl(tot/N)} por safra, de ${safraLab(s)} a ${safraLab(s+N-1)}`:`na safra ${safraLab(s)}`}`:`<small>Sem custo: o produto não estava no estoque com valor quando foi lançado.</small>`}</div>
      <div class="lt-bts">${geral?`<button type="button" class="link" data-ltabre>Abrir o ${esc(t)}</button>`:""}<button type="button" class="link" data-ltreg>Abrir o lançamento</button></div>
    </div>`;
    el.querySelector("[data-ltabre]")?.addEventListener("click",()=>window.abreTalhao?.(t));
    el.querySelector("[data-ltreg]")?.addEventListener("click",()=>{
      // ao salvar ou cancelar, volta para onde estava (tela do talhão ou Painel → Linha do tempo)
      window.esVoltaPara?.(geral?()=>{show("linhatempo")}:()=>{window.abreTalhao?.(t)});
      window.ciFecha?.(); editar(r.id)});
  }
  function ltVaiAte(t,sel){setTimeout(()=>{const d=document.querySelector(`#ct-tela details.rot-box[data-rott="${CSS.escape(t)}"]`); if(!d) return; d.open=true; (d.querySelector(sel)||d).scrollIntoView({block:"center",behavior:"smooth"})},150)}
  function ltLiga(el,redesenha){
    el.querySelectorAll("details.lt-box").forEach(box=>{const t=box.dataset.ltt; box._redesenha=redesenha;
      box.addEventListener("toggle",()=>{ltAberto=box.open; try{localStorage.setItem("lt-aberto",box.open?"1":"0")}catch{} if(box.open) ltDesenha(box,t)});
      box.querySelectorAll("[data-ltz]").forEach(b=>b.onclick=()=>{ltZoom=b.dataset.ltz; try{localStorage.setItem("lt-zoom",ltZoom)}catch{} box.querySelectorAll("[data-ltz]").forEach(o=>o.classList.toggle("on",o===b)); ltDesenha(box,t)});
      box.querySelector("[data-ltcorr]")?.addEventListener("change",e=>{ltCorrMuda(e.target.checked); ltDesenha(box,t)});
      if(box.open) requestAnimationFrame(()=>ltDesenha(box,t));
    });
  }
  function ltCorrMuda(on){ltCorrOn=on; try{localStorage.setItem("lt-corr",on?"1":"0")}catch{} for(const k of [...ltSel.keys()]) if(String(ltSel.get(k)).includes("#c|")) ltSel.delete(k)}
  /* Painel → Linha do tempo (v149): todos os talhões no mesmo eixo, um embaixo do outro; escolher talhões e culturas */
  let ltFiltro=(()=>{try{return JSON.parse(localStorage.getItem("lt-filtro")||"{}")}catch{return {}}})(); // {t:[nomes ocultos], c:[culturas ocultas]}
  const ltTalhoes=()=>(typeof propCfg!=="undefined"?propCfg.talhoes:[]).map(x=>x.n);
  function ltGeral(){
    const box=document.getElementById("lt-geral"); if(!box||box.closest("[hidden]")) return;
    const todos=ltTalhoes().filter(t=>ltItens(t).itens.length||ltCorr(t).length), ocT=new Set(ltFiltro.t||[]);
    const ts=todos.filter(t=>!ocT.has(t));
    box.dataset.ltgeral="1";
    if(!box.querySelector(".lt-scroll")) box.innerHTML=`<div class="lt-zoom" role="group" aria-label="Zoom"></div>
      <div class="lt-fts" role="group" aria-label="Talhões"></div><div class="lt-cbox"></div>
      <div class="lt-scroll"><div class="lt-svg"></div></div>
      <div class="lt-cores"></div><div class="lt-det"></div>
      <p class="note lt-leg">Toque numa barra para ver os detalhes. Parte mais clara = manejo antes do plantio · contorno tracejado = data aproximada (safra anotada sem as datas) · ▸ = ainda no campo · ◆ = correção de solo (calcário, gesso, cloreto…), com a faixa clara das safras em que o custo está sendo dividido. As safras de antes do app são anotadas no talhão: Painel → toque no talhão → Histórico da área → + Anotar safra passada.</p>`;
    box.querySelector(".lt-zoom").innerHTML=LT_Z.map(([k,l])=>`<button type="button" class="lt-z${ltZoom===k?" on":""}" data-ltz="${k}">${l}</button>`).join("");
    box.querySelector(".lt-fts").innerHTML=todos.length>1?`<button type="button" class="lt-z lt-ft${ts.length===todos.length?" on":""}" data-ltft="__todos">Todos</button>`+todos.map(t=>`<button type="button" class="lt-z lt-ft${ocT.has(t)?"":" on"}" data-ltft="${esc(t)}">${esc(t)}</button>`).join(""):"";
    box.querySelector(".lt-cbox").innerHTML=(ltCorrTem(todos)?ltChk():"")+repBox(repTodas()); repLiga(box);
    box.querySelector("[data-ltcorr]")?.addEventListener("change",e=>{ltCorrMuda(e.target.checked); ltGeral()});
    box.querySelectorAll("[data-ltz]").forEach(b=>b.onclick=()=>{ltZoom=b.dataset.ltz; try{localStorage.setItem("lt-zoom",ltZoom)}catch{} ltGeral()});
    box.querySelectorAll("[data-ltft]").forEach(b=>b.onclick=()=>{const k=b.dataset.ltft;
      if(k==="__todos") ocT.clear(); else if(ocT.has(k)) ocT.delete(k); else if(todos.length-ocT.size>1) ocT.add(k);
      ltFiltro.t=[...ocT]; try{localStorage.setItem("lt-filtro",JSON.stringify(ltFiltro))}catch{} ltScroll.clear(); ltGeral()});
    ltDesenha(box,ts.length?ts:todos);
  }
  window.ltGeral=ltGeral;
  if(typeof show==="function"){const o=show; window.show=show=function(v){const r=o.apply(this,arguments); if(v==="linhatempo") requestAnimationFrame(()=>{try{ltGeral()}catch(e){console.error(e)}}); return r}}
  try{const oL=renderLista; renderLista=function(){const r=oL.apply(this,arguments); clearTimeout(ltGeral.a); ltGeral.a=setTimeout(()=>{try{ltGeral()}catch{}},300); return r}}catch{}
  window.addEventListener("resize",()=>{clearTimeout(ltGeral.r); ltGeral.r=setTimeout(()=>{try{ltGeral()}catch{}},200)});
  window.ltItens=ltItens;

  // caixa na tela do talhão
  // anotações repetidas (v163)
  const repLinha=({x,a})=>`<li><b>${esc(x.talhao)}</b> · ${esc(x.cultura)} ${safraLab(Number(x.safra))}: anotação ${x.area?num(x.area)+" ha":""}${x.prod?` · ${num(Math.round(x.prod*10)/10)} sc/ha`:""}${x.plantio?` · plantio ${dtc(x.plantio)}`:""} — lançada no app ${a.area?num(Math.round(a.area*10)/10)+" ha":""}${a.prod?` · ${num(Math.round(a.prod*10)/10)} sc/ha`:""} · plantio ${dtc(a.data)}${x.prod&&a.prod&&Math.abs(x.prod-a.prod)>0.1*x.prod?` <b class="falta">— produtividade diferente: confira os romaneios</b>`:""} <button type="button" class="link" data-rotrep="${esc(x.id)}">apagar esta</button></li>`;
  const repBox=lst=>lst.length?`<div class="rot-rep"><p><b>⚠️ ${lst.length} anotaç${lst.length===1?"ão repetida":"ões repetidas"}</b> — a mesma lavoura já está lançada no app (plantio importado ou lançado). A anotação não aparece mais na linha do tempo nem no histórico; confira os números e apague.</p><ul>${lst.map(repLinha).join("")}</ul>
    <button type="button" class="btn ghost" data-rotrep="${esc(lst.map(r=>r.x.id).join(","))}">Apagar ${lst.length===1?"a anotação repetida":`as ${lst.length} anotações repetidas`}</button></div>`:"";
  const repTodas=()=>ltTalhoes().flatMap(t=>historico(t).rep||[]);
  window.rotRepetidas=repTodas;
  const repLiga=el=>el.querySelectorAll("[data-rotrep]").forEach(b=>b.onclick=async()=>{
    if(!b.dataset.conf){b.dataset.conf=1; b.textContent="toque de novo para apagar"; return}
    const ids=new Set(b.dataset.rotrep.split(",")); b.disabled=true;
    try{await grava(itens.filter(i=>!ids.has(i.id))); window.ponte?.aviso?.(`${ids.size} anotaç${ids.size===1?"ão apagada":"ões apagadas"}.`,true)}catch{b.disabled=false}});
  window.rotBloco=t=>{
    const h=historico(t), sys=[...h.keys()].sort((a,b)=>b-a), cur=safraDe(todayISO());
    const ed=form&&form.t===t?form:null, xEd=ed?.id?itens.find(i=>i.id===ed.id):null;
    const linha=x=>`<li class="rot-it${x.cob?" rot-cob":""}"><span class="rot-c">${nomeC(x)}${x.cultivares.length?` · ${esc(x.cultivares.join(", "))}`:""}</span><span class="rot-n">${x.area?`${num(x.area)} ha`:""}${x.prod?` · ${num(Math.round(x.prod*10)/10)} sc/ha${totTxt(x)}`:x.colhida===false&&!x.cob&&!x.manual?" · ainda no campo":""}${x.plantio?` · plantio ${dtc(x.plantio)}${x.colheita?`, colheita ${dtc(x.colheita)} (${Math.round((Date.parse(x.colheita)-Date.parse(x.plantio))/864e5)} dias)`:""}`:""}${x.obs?` · ${esc(x.obs)}`:""}${x.manual?` <button type="button" class="link rot-ed" data-roted="${x.id}" aria-label="Editar anotação">editar</button>`:""}${!x.manual&&window.rlAbre?` <button type="button" class="link rot-ed" data-rlab="${atvK(x)}">resultado</button>`:""}${!x.manual?atvBt(t,x):""}</span>${!x.manual&&atvAb.has(t+"|"+atvK(x))?atvLista(t,x):""}</li>`;
    return `${repBox(h.rep||[])}${ltBloco(t)}<details class="rot-box"${ed||rotAberto.has(t)?" open":""} data-rott="${esc(t)}">
      <summary>Histórico da área <small>rotação de culturas${sys.length?` · ${sys.length} safra${sys.length===1?"":"s"}`:""}</small></summary>
      ${sys.length?`<ul class="rot-l">${sys.map(y=>`<li class="rot-sf"><b>${safraLab(y)}${y===cur?" <small>(atual)</small>":""}</b><ul>${h.get(y).map(linha).join("")}</ul></li>`).join("")}</ul>`
        :`<p class="note">Nada lançado ainda. Anote as culturas das safras de antes do app para ver a rotação do talhão.</p>`}
      ${ed?formHtml(t,xEd):`<button type="button" class="link" data-rotnova="${esc(t)}">+ Anotar safra passada</button>`}
      <p class="note rot-nota">As safras com plantio lançado no app aparecem sozinhas. Anote aqui só as de antes.</p>
    </details>`;
  };
  const rotAberto=new Set();
  window.rotLiga=(el,redesenha)=>{
    ltLiga(el,redesenha); repLiga(el);
    el.querySelectorAll("details.rot-box[data-rott]").forEach(d=>d.addEventListener("toggle",()=>{d.open?rotAberto.add(d.dataset.rott):rotAberto.delete(d.dataset.rott)}));
    el.querySelectorAll("[data-rotnova]").forEach(b=>b.onclick=()=>{form={t:b.dataset.rotnova,id:null}; rotAberto.add(form.t); redesenha(); el.querySelector(".rot-cu")?.focus()});
    el.querySelectorAll("[data-roted]").forEach(b=>b.onclick=()=>{const x=itens.find(i=>i.id===b.dataset.roted); if(!x) return; form={t:x.talhao,id:x.id}; redesenha()});
    el.querySelectorAll("[data-rlab]").forEach(b=>b.onclick=()=>window.rlAbre?.(b.dataset.rlab));
    el.querySelectorAll("[data-rotatv]").forEach(b=>b.onclick=()=>{const k=b.dataset.rotatv; atvAb.has(k)?atvAb.delete(k):atvAb.add(k); redesenha()});
    el.querySelectorAll("[data-rotedit]").forEach(b=>b.onclick=()=>{const id=b.dataset.rotedit, t=b.dataset.rott2, k=b.dataset.rotk;
      // ao salvar ou cancelar a edição, volta para a tela do talhão com o histórico e a lista abertos
      window.esVoltaPara?.(()=>{rotAberto.add(t); atvAb.add(k); window.abreTalhao?.(t); setTimeout(()=>{const d=document.querySelector(`#ct-tela details.rot-box[data-rott="${CSS.escape(t)}"]`); if(d){d.open=true; d.querySelector(`[data-rotatv="${CSS.escape(k)}"]`)?.scrollIntoView({block:"center"})}},80)});
      window.ciFecha?.(); editar(id)});
    el.querySelectorAll(".rot-form").forEach(f=>{
      const pl=f.querySelector(".rot-pl"), co=f.querySelector(".rot-co"), sy=f.querySelector(".rot-sy"), ep=f.querySelector(".rot-ep"), cu=f.querySelector(".rot-cu"), out=f.querySelector(".rot-calc");
      ep.addEventListener("change",()=>{ep.dataset.mexido="1"});
      const calc=()=>{co.setCustomValidity("");
        const d=pl.value; sy.disabled=!!d; f.querySelector(".rot-sya").hidden=!d;
        if(d){const y=safraDe(d); if(!sy.querySelector(`option[value="${y}"]`)) sy.insertAdjacentHTML("beforeend",`<option value="${y}">${safraLab(y)}</option>`); sy.value=String(y);
          if(!ep.dataset.mexido) ep.value=COB.test(sem(cu.value))?"cobertura":EPOCAS[epocaDe(d)][0]}
        const dias=d&&co.value?Math.round((Date.parse(co.value)-Date.parse(d))/864e5):null;
        out.innerHTML=d?`Safra <b>${safraLab(Number(sy.value))}</b> · ${esc(EPOCAS.find(e=>e[0]===ep.value)?.[1]||"")}${dias!=null?(dias>=0?` · ciclo de <b>${dias} dias</b>`:` · <span class="falta">a colheita está antes do plantio</span>`):""}`:"Sem a data do plantio, escolha a safra abaixo.";
      };
      const pr=f.querySelector(".rot-pr"), pu=f.querySelector(".rot-pu"), ar=f.querySelector(".rot-ar");
      const calc2=()=>{calc(); const v=lerN(pr.value); if(!v) return; const a=Number(String(ar.value).replace(",","."))||null, sh=scHa(v,pu.value,a);
        out.insertAdjacentHTML("beforeend",sh?`<br>Produtividade: <b>${num(Math.round(sh*10)/10)} sc/ha</b>${/tot$/.test(pu.value)?` (${num(pu.value==="kgtot"?Math.round(v/60):v)} sc em ${num(a)} ha)`:pu.value==="kgha"?` (${num(v)} kg/ha)`:""}${sh>150?` <span class="falta">— está alto, confira a unidade</span>`:""}`:`<br><span class="falta">Informe a área para calcular a produtividade.</span>`)};
      [pl,co,cu,pr,ar].forEach(i=>i.addEventListener("input",calc2)); [ep,pu].forEach(i=>i.addEventListener("change",calc2)); calc2();
    });
    el.querySelectorAll("[data-rotx]").forEach(b=>b.onclick=()=>{form=null; redesenha()});
    el.querySelectorAll("[data-rotdel]").forEach(b=>b.onclick=async()=>{
      if(!b.dataset.conf){b.dataset.conf=1; b.textContent="Toque de novo para excluir"; return}
      const novos=itens.filter(i=>i.id!==b.dataset.rotdel); form=null;
      try{await grava(novos); window.ponte?.aviso?.("Anotação excluída.",true)}catch{}
    });
    el.querySelectorAll("[data-rotok]").forEach(b=>b.onclick=async()=>{
      const f=b.closest(".rot-form"), g=s=>f.querySelector(s).value.trim(), t=f.dataset.rotf;
      const cu=g(".rot-cu"); if(!cu){f.querySelector(".rot-cu").focus(); f.querySelector(".rot-cu").setCustomValidity("Informe a cultura."); f.querySelector(".rot-cu").reportValidity(); return}
      const pl=g(".rot-pl"), co=g(".rot-co");
      if(lerN(g(".rot-pr"))&&/tot$/.test(g(".rot-pu"))&&!(Number(g(".rot-ar").replace(",","."))>0)){const a=f.querySelector(".rot-ar"); a.setCustomValidity("Informe a área para calcular a produtividade."); a.reportValidity(); a.addEventListener("input",()=>a.setCustomValidity(""),{once:true}); return}
      if(pl&&co&&co<pl){const c=f.querySelector(".rot-co"); c.setCustomValidity("A colheita é antes do plantio."); c.reportValidity(); return}
      const x={id:form?.id||("r"+Date.now().toString(36)),talhao:t,safra:pl?safraDe(pl):Number(g(".rot-sy")),epoca:g(".rot-ep"),...(pl?{plantio:pl}:{}),...(co?{colheita:co}:{}),cultura:cu[0].toUpperCase()+cu.slice(1),cultivar:g(".rot-cv"),
        area:Number(g(".rot-ar").replace(",","."))||null,...(()=>{const v=lerN(g(".rot-pr")), un=g(".rot-pu"), ar=Number(g(".rot-ar").replace(",","."))||null; if(!v) return {prod:null}; return {prod:scHa(v,un,ar),prodInfo:{v,un}}})(),obs:g(".rot-ob"),em:new Date().toISOString()};
      const novos=form?.id?itens.map(i=>i.id===x.id?x:i):[...itens,x];
      b.disabled=true; form=null;
      try{await grava(novos); window.ponte?.aviso?.(`${x.cultura} anotada na safra ${safraLab(x.safra)}.`,true)}catch{b.disabled=false}
    });
  };
  async function grava(novos){itens=novos; redesenhaTudo(); await db.collection("config").doc("rotacao").set({itens:novos})}
  const redesenhaTudo=()=>{try{window.ciAgenda?.()}catch{} try{ltGeral()}catch{}};

  // backup, planilha, Perguntar
  window.rotConfig=()=>pronto&&itens.length?{itens}:null;
  window.rotPlanilha=add=>{
    const linhas=[];
    for(const t of TALHOES.map(x=>x.n)){const h=historico(t); for(const y of [...h.keys()].sort((a,b)=>a-b)) for(const x of h.get(y))
      linhas.push({"Talhão":t,"Safra":safraLab(y),"Época":x.cob?"Cobertura":EPOCAS[x.ep]?.[1]||"","Cultura":x.cultura,"Variedade":x.cultivares.join(", "),"Área (ha)":x.area??"","Produtividade (sc/ha)":x.prod?Math.round(x.prod*10)/10:"","Origem":x.manual?"Anotado":"Plantio lançado","Observação":x.obs||""})}
    add("Rotação",linhas);
  };
  window.rotTexto=()=>{
    const ls=[];
    for(const t of TALHOES.map(x=>x.n)){const h=historico(t), sys=[...h.keys()].sort((a,b)=>a-b); if(!sys.length) continue;
      ls.push(`${t}: `+sys.map(y=>`${safraLab(y)} ${h.get(y).map(x=>x.cultura+(x.cob?" (cobertura)":"")+(x.cultivares.length?" "+x.cultivares.join("/"):"")+(x.prod?` ${Math.round(x.prod*10)/10} sc/ha`:"")).join(" → ")}`).join("; "))}
    return ls.length?"\n\nHistórico da área / rotação de culturas por talhão (safra: culturas na ordem do ano):\n"+ls.join("\n"):"";
  };
  window.rotHistorico=historico;

  window.rotInicia=function(){
    if(window.rotInicia.ok||typeof db==="undefined"||!db) return; window.rotInicia.ok=true;
    db.collection("config").doc("rotacao").onSnapshot(d=>{const x=d.exists?d.data():null; itens=Array.isArray(x?.itens)?x.itens:[]; pronto=true; redesenhaTudo()},()=>{});
  };
  if(typeof col!=="undefined"&&col) window.rotInicia();
})();
