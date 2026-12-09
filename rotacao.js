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
    const grp=new Map(); // safra|cultura → junta as variedades
    for(const p of ps){
      const sy=sfReg(p), cu=p.campos?.cultura||"Sem cultura", k=sy+"|"+sem(cu);
      let g=grp.get(k);
      if(!g){g={sy,cultura:cu,cultivares:[],area:0,data:p.data,ep:epocaDe(p.data),cob:COB.test(sem(cu)),prods:[]}; grp.set(k,g)}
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
      add(g.sy,{sy:g.sy,cultura:g.cultura,cultivares:g.cultivares,area:aPl,prod:sc>0&&aCol>0?sc/aCol:null,
        colhida:cols.length>0,cob:g.cob&&!cols.length,ep:g.cob&&!cols.length?3:g.ep,data:g.data});
    }
    for(let x of itens) if(x.talhao===t&&Number.isFinite(Number(x.safra))){
      const ep=Math.max(0,EPOCAS.findIndex(e=>e[0]===x.epoca));
      x={...x,...prodVelho(x)};
      add(Number(x.safra),{cultura:x.cultura||"Sem cultura",cultivares:x.cultivar?[x.cultivar]:[],area:Number(x.area)||null,prod:Number(x.prod)>0?Number(x.prod):null,
        cob:x.epoca==="cobertura",ep,manual:true,id:x.id,obs:x.obs||"",prodInfo:x.prodInfo||null,data:x.plantio||null,plantio:x.plantio||null,colheita:x.colheita||null});
    }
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
  const atvK=x=>window.rlIdDe?window.rlIdDe(x.cultura,x.sy):x.cultura+"_"+x.sy;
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

  // caixa na tela do talhão
  window.rotBloco=t=>{
    const h=historico(t), sys=[...h.keys()].sort((a,b)=>b-a), cur=safraDe(todayISO());
    const ed=form&&form.t===t?form:null, xEd=ed?.id?itens.find(i=>i.id===ed.id):null;
    const linha=x=>`<li class="rot-it${x.cob?" rot-cob":""}"><span class="rot-c">${nomeC(x)}${x.cultivares.length?` · ${esc(x.cultivares.join(", "))}`:""}</span><span class="rot-n">${x.area?`${num(x.area)} ha`:""}${x.prod?` · ${num(Math.round(x.prod*10)/10)} sc/ha${totTxt(x)}`:x.colhida===false&&!x.cob&&!x.manual?" · ainda no campo":""}${x.plantio?` · plantio ${dtc(x.plantio)}${x.colheita?`, colheita ${dtc(x.colheita)} (${Math.round((Date.parse(x.colheita)-Date.parse(x.plantio))/864e5)} dias)`:""}`:""}${x.obs?` · ${esc(x.obs)}`:""}${x.manual?` <button type="button" class="link rot-ed" data-roted="${x.id}" aria-label="Editar anotação">editar</button>`:""}${!x.manual&&window.rlAbre?` <button type="button" class="link rot-ed" data-rlab="${window.rlIdDe(x.cultura,x.sy)}">resultado</button>`:""}${!x.manual?atvBt(t,x):""}</span>${!x.manual&&atvAb.has(t+"|"+atvK(x))?atvLista(t,x):""}</li>`;
    return `<details class="rot-box"${ed||rotAberto.has(t)?" open":""} data-rott="${esc(t)}">
      <summary>Histórico da área <small>rotação de culturas${sys.length?` · ${sys.length} safra${sys.length===1?"":"s"}`:""}</small></summary>
      ${sys.length?`<ul class="rot-l">${sys.map(y=>`<li class="rot-sf"><b>${safraLab(y)}${y===cur?" <small>(atual)</small>":""}</b><ul>${h.get(y).map(linha).join("")}</ul></li>`).join("")}</ul>`
        :`<p class="note">Nada lançado ainda. Anote as culturas das safras de antes do app para ver a rotação do talhão.</p>`}
      ${ed?formHtml(t,xEd):`<button type="button" class="link" data-rotnova="${esc(t)}">+ Anotar safra passada</button>`}
      <p class="note rot-nota">As safras com plantio lançado no app aparecem sozinhas. Anote aqui só as de antes.</p>
    </details>`;
  };
  const rotAberto=new Set();
  window.rotLiga=(el,redesenha)=>{
    el.querySelectorAll("details.rot-box").forEach(d=>d.addEventListener("toggle",()=>{d.open?rotAberto.add(d.dataset.rott):rotAberto.delete(d.dataset.rott)}));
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
  const redesenhaTudo=()=>{try{window.ciAgenda?.()}catch{}};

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
