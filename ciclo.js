/* Diário da Lavoura — ciclo da cultura por talhão: DAP, DAE e DAA.
   DAP = dias após o plantio (registro de plantio executado, o mais recente do talhão que ainda não foi colhido)
   DAE = dias após a emergência (campo "Emergência" do plantio: no lançamento ou no botão "Informar emergência" do Painel)
   DAA = dias após a última aplicação executada no talhão (+ carência, se informada na aplicação)
   Aparece no Painel ("Talhões hoje") e em cada lançamento do Histórico ("Ciclo: 35 DAP · 28 DAE"). */
(function(){
"use strict";
const DIA=864e5;
const dias=(de,ate)=>Math.round((new Date(ate+"T12:00:00")-new Date(de+"T12:00:00"))/DIA);
const soma=(iso,n)=>{const d=new Date(iso+"T12:00:00"); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10)};
const exec=r=>!ehProg(r);
const tem=(r,t)=>(r.talhoes||[]).includes(t);

/* Ciclo aberto do talhão numa data: último plantio até a data, sem colheita entre ele e a data */
const nk=s=>String(s||"").trim().toLowerCase();
function ciclo(t,data,cultura){
  let ps=registros.filter(r=>r.tipo==="plantio"&&exec(r)&&tem(r,t)&&r.data<=data).sort((a,b)=>b.data.localeCompare(a.data));
  if(nk(cultura)&&ps.some(p=>nk(p.campos?.cultura)===nk(cultura))) ps=ps.filter(p=>nk(p.campos?.cultura)===nk(cultura));
  const p=ps[0]; if(!p) return null;
  const col=registros.filter(r=>r.tipo==="colheita"&&exec(r)&&tem(r,t)&&r.data>=p.data&&r.data<=data&&(!nk(r.campos?.cultura)||!nk(p.campos?.cultura)||nk(r.campos.cultura)===nk(p.campos.cultura))).sort((a,b)=>a.data.localeCompare(b.data))[0];
  const em=p.campos?.emergencia&&p.campos.emergencia<=data?p.campos.emergencia:null;
  return {p,cultura:p.campos?.cultura||"",cultivar:p.campos?.cultivar||"",dap:dias(p.data,data),emergencia:p.campos?.emergencia||null,dae:em?dias(em,data):null,colheita:col||null};
}
function ultimaAplic(t,data,desde,filtro){
  return registros.filter(r=>r.tipo==="aplicacao"&&exec(r)&&tem(r,t)&&r.data<=data&&(!desde||r.data>=desde)&&(!filtro||filtro(r))).sort((a,b)=>b.data.localeCompare(a.data)||String(b.criadoEm).localeCompare(String(a.criadoEm)))[0]||null;
}
const txtCiclo=c=>[`${c.dap} DAP`,c.dae!=null?`${c.dae} DAE`:""].filter(Boolean).join(" · ");
const prods=r=>(r.campos?.produtos||[]).map(p=>p.nome).filter(Boolean);
window.cicloDe=ciclo;

/* ---------- no Histórico: "Ciclo" em cada lançamento ---------- */
const origLinha=linhaCampos;
linhaCampos=function(r){
  const out=origLinha.apply(this,arguments);
  try{
    if(!r||r.tipo==="chuva"||r.tipo==="plantio"||!(r.talhoes||[]).length) return out;
    const dn=typeof donoReg==="function"?donoReg(r):null;
    if(dn){ // manejo antes do plantio: conta para a cultura plantada depois
      const parte=dn.talhoes.length<r.talhoes.length?` (${dn.talhoes.join(", ")})`:"", d=dias(r.data,dn.p.data);
      out.push({k:"Conta para",v:`${[dn.cultura||"Plantio",dn.cultivar].filter(Boolean).join(" · ")} · safra ${safraLab(dn.safra)}${parte} — ${d?`${d} dia${d===1?"":"s"} antes do plantio`:"no dia do plantio"} (${brDate(dn.p.data)}${ehProg(dn.p)?", programado":""})`});
    }
    // v128: DAP/DAE e "desde a aplicação anterior" pela LAVOURA do lançamento (não pelo plantio mais novo do talhão)
    const lavDo=t=>{const k=parteDe(r,t), ps=partes(t,r.tipo==="colheita"?soma(r.data,-1):r.data);
      if(Array.isArray(k)&&k.length) return {ps,Ls:ps.filter(P=>k.some(id=>id===P.key||P.ps.some(p=>p.id===id)))};
      return {ps,Ls:k===null&&ps.length>1?ps:[]}};
    const cicP=P=>({p:P.p,dap:dias(P.p.data,r.data),dae:P.emergencia&&P.emergencia<=r.data?dias(P.emergencia,r.data):null,colheita:null});
    const cic=[], vistos=new Map();
    for(const t of r.talhoes){const {ps,Ls}=lavDo(t);
      if(Ls.length){for(const P of Ls){if(P.p.data>r.data) continue; const k=(Ls.length>1?parteNome(P)+": ":"")+txtCiclo(cicP(P)); vistos.set(k,[...(vistos.get(k)||[]),t])} continue}
      if(ps.length&&Array.isArray(parteDe(r,t))) continue; // outra área do talhão: não é de nenhuma lavoura
      const c=ciclo(t,r.data,r.campos?.cultura); if(!c||c.colheita&&c.colheita.id!==r.id) continue;
      const k=txtCiclo(c); vistos.set(k,[...(vistos.get(k)||[]),t])}
    if(vistos.size&&[...vistos.values()].every(ts=>ts.length===r.talhoes.length)) cic.push(...vistos.keys());
    else for(const [k,ts] of vistos) cic.push(`${ts.join(", ")}: ${k}`);
    if(cic.length&&!dn) out.push({k:"Ciclo",v:cic.join(" · ")});
    if(r.tipo==="aplicacao"){
      const ants=r.talhoes.flatMap(t=>{const {Ls}=lavDo(t);
        if(Ls.length) return Ls.map(P=>registros.filter(x=>x.id!==r.id&&x.tipo==="aplicacao"&&exec(x)&&tem(x,t)&&x.data<=r.data&&x.data>=(P.ps.map(p=>p.campos?.inicio).filter(Boolean).sort()[0]||P.p.data)&&naParte(x,t,P)).sort((a,b)=>b.data.localeCompare(a.data))[0]);
        const c=ciclo(t,r.data,r.campos?.cultura); return [registros.filter(x=>x.id!==r.id&&x.tipo==="aplicacao"&&exec(x)&&tem(x,t)&&x.data<=r.data&&(!c||x.data>=c.p.data)).sort((a,b)=>b.data.localeCompare(a.data))[0]]}).filter(Boolean);
      if(ants.length){const d=Math.min(...ants.map(a=>dias(a.data,r.data))); out.push({k:"Desde a aplicação anterior",v:`${d} dia${d===1?"":"s"}`})}
    }
    { // em qual lavoura do talhão (quando o talhão tem mais de uma, ou o lançamento é de outra parte dele)
      const lv=[]; for(const t of r.talhoes){const ps=partes(t,r.tipo==="colheita"?soma(r.data,-1):r.data); if(!ps.length) continue;
        const x=parteTxt(r,t,ps); if(x&&x!=="talhão todo") lv.push(x)}
      if(lv.length) out.push({k:"Lavoura",v:lv.join(" · ")});
    }
    if(r.tipo==="aplicacao"&&Number(r.campos?.carencia)>0) out.push({k:"Fim da carência",v:brDate(soma(r.data,Number(r.campos.carencia)))});
  }catch(e){console.error(e)}
  return out;
};

/* ---------- Lavouras do talhão: culturas (e variedades) plantadas ao mesmo tempo em partes do talhão ----------
   Ex.: Talhão 1 com soja em 40,5 ha e cevada em 38 ha; Talhão 2 com milho de duas variedades.
   Plantio ativo = executado até a data, sem colheita depois dele da mesma cultura (colheita sem cultura fecha tudo),
   sem plantio de outra cultura por cima e sem dessecação para a cultura seguinte (cobertura: termina na dessecação pré-plantio). */
function lavouras(t,data){
  const ps=registros.filter(r=>r.tipo==="plantio"&&exec(r)&&tem(r,t)&&r.data<=data).sort((a,b)=>a.data.localeCompare(b.data));
  const cols=registros.filter(r=>r.tipo==="colheita"&&exec(r)&&tem(r,t)&&r.data<=data);
  const ha=haDe(t), areaP=p=>Number(p.areas?.[t])||ha, gs=new Map();
  /* a lavoura também termina (cobertura que não é colhida, ex. aveia):
     - "Lavoura encerrada em" informada no plantio (campos.encerrada);
     - com a dessecação (ou rolagem) dela: aplicação/mecanização executada depois do plantio com "desseca"/"rolo"/"rolagem"
       que cita o nome da cultura (ex. "Dessecação Aveia Cobertura"), ou dessecação de outra cultura na área dela;
     - pelo ESPAÇO do talhão (o talhão é só referência; as áreas lançadas nem sempre fecham com ele): quando um plantio de outra
       cultura não cabe no que sobra livre, as lavouras de outra cultura saem para dar lugar — primeiro as de cobertura
       (aveia, nabo, braquiária…), depois as mais antigas — até caber.
     "Dessecação pré-colheita" não termina (quem termina é a colheita). */
  const sem=x=>String(x||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const txt=r=>sem([r.nome,r.descricao,r.campos?.alvo,r.campos?.obs].filter(Boolean).join(" "));
  const cultDe=r=>nk(typeof culturaReg==="function"?culturaReg(r):r.campos?.cultura);
  const COB=/aveia|nabo|braqui|brachi|centeio|ervilhaca|crotal|milheto|mourisco|tremo|azevem|cobertura|\bmix\b/;
  const cob=p=>COB.test(sem(p.campos?.cultura)+" "+sem(p.campos?.cultivar))?1:0;
  const fimEv=p=>{const kc=nk(p.campos?.cultura), ks=sem(p.campos?.cultura).trim(), ds=[];
    if(p.campos?.encerrada&&p.campos.encerrada>=p.data) ds.push(p.campos.encerrada);
    for(const c of cols) if(c.data>=p.data&&(!nk(c.campos?.cultura)||!kc||nk(c.campos.cultura)===kc)) ds.push(c.data);
    if(kc) for(const r of registros){
      if(!((r.tipo==="aplicacao"||r.tipo==="mecanizacao")&&exec(r)&&tem(r,t)&&r.data>p.data&&r.data<=data)) continue;
      const x=txt(r); if(!/desseca|rolo|rolagem/.test(x)||/colheita/.test(x)) continue;
      if(ks&&new RegExp("\\b"+ks.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\b").test(x)){ds.push(r.data); continue} // cita a cultura
      if(r.tipo==="aplicacao"&&/desseca/.test(x)&&cultDe(r)!==kc&&(!r.areas?.[t]||Number(r.areas[t])+areaP(p)>ha+0.05)) ds.push(r.data);
    }
    return ds.sort()[0]||null};
  const fim=new Map(ps.map(p=>[p,fimEv(p)]));
  {let ativ=[];
    for(const q of ps){
      ativ=ativ.filter(p=>{const f=fim.get(p); return !(f&&f<=q.data)});
      const kq=nk(q.campos?.cultura);
      if(kq){let exc=areaP(q)+ativ.reduce((a,p)=>a+areaP(p),0)-ha;
        if(exc>0.05) for(const p of ativ.filter(p=>nk(p.campos?.cultura)&&nk(p.campos.cultura)!==kq).sort((a,b)=>cob(b)-cob(a)||a.data.localeCompare(b.data))){
          if(exc<=0.05) break; fim.set(p,q.data); exc-=areaP(p); ativ=ativ.filter(x=>x!==p)}}
      ativ.push(q)}}
  const encerrada=p=>{const f=fim.get(p); return !!(f&&f<=data)};
  const ativos=ps.filter(p=>!encerrada(p));
  for(const p of ativos){
    const k=nk(p.campos?.cultura); let G=gs.get(k); if(!G){G={k,cultura:p.campos?.cultura||"Cultura",vars:new Map()}; gs.set(k,G)}
    // v127: mesma variedade plantada com mais de 5 dias de diferença = outra lavoura (cada uma com o seu DAP);
    // até 5 dias (parada por chuva etc.) continua a mesma
    const kv0=nk(p.campos?.cultivar), mesmas=[...G.vars.values()].filter(x=>x.k0===kv0);
    let V=mesmas.find(x=>dias(x.ps[x.ps.length-1].data,p.data)<=5);
    if(!V){V={k:kv0+(mesmas.length?"#"+mesmas.length:""),k0:kv0,cultivar:p.campos?.cultivar||"",ps:[]}; G.vars.set(V.k,V)} V.ps.push(p);
  }
  const info=ps=>{const p=ps[0], em=ps.map(x=>x.campos?.emergencia).filter(Boolean).sort()[0]||null;
    return {p,ps,area:Math.min(ha,ps.reduce((a,x)=>a+areaP(x),0)),dap:dias(p.data,data),emergencia:em,dae:em&&em<=data?dias(em,data):null}};
  return [...gs.values()].map(G=>{const vars=[...G.vars.values()].map(V=>({k:V.k,k0:V.k0,cultivar:V.cultivar,rep:[...G.vars.values()].filter(x=>x.k0===V.k0).length>1,...info(V.ps)}));
    return {k:G.k,cultura:G.cultura,vars,...info(vars.flatMap(v=>v.ps).sort((a,b)=>a.data.localeCompare(b.data)))}});
}
/* ---------- Partes do talhão: cada lavoura (cultura + variedade) é uma parte, com a sua área ----------
   O talhão é só referência de lugar. Cada lançamento pertence a uma (ou mais) lavouras do talhão:
   - escolhido no Lançar (r.partes = {talhão: [ids dos plantios] | "todo" | ["livre"]}); ou
   - descoberto pela área + cultura + data: área igual à de uma lavoura → dela; área do talhão inteiro → de todas;
     manejo antes do plantio (com "Início da cultura" já começado, ou com a mesma cultura/área) → da lavoura que vem;
     área que não bate com nenhuma → "outra área" (não entra no relatório de uma lavoura). */
const lavCache={regs:null,m:new Map()};
function lavC(t,d){if(lavCache.regs!==registros){lavCache.regs=registros; lavCache.m=new Map()} const k=t+"|"+d; if(!lavCache.m.has(k)) lavCache.m.set(k,lavouras(t,d)); return lavCache.m.get(k)}
function partes(t,data){return lavC(t,data).flatMap(g=>g.vars.map(v=>({key:v.p.id,cultura:g.cultura,cultivar:v.cultivar,k:g.k,kv:v.k,rep:v.rep,area:v.area,p:v.p,ps:v.ps,dap:v.dap,dae:v.dae,emergencia:v.emergencia})))}
const parteNome=P=>([P.cultura,P.cultivar].filter(Boolean).join(" ")||"Lavoura")+(P.rep&&P.p?` · plantio ${brDate(P.p.data).slice(0,5)}`:""); // mesma variedade em datas diferentes: diz qual
// a lavoura é o principal; o talhão é só onde ela está: "Soja Neo 510 · 40,5 ha do Talhão 1"
const lavNome=(P,t,area)=>`${parteNome(P)} · ${num(area??P.area)} ha${t?" do "+t:""}`;
const pdCache={regs:null,m:new Map()};
function parteDe(r,t){ // null = talhão todo · [] = outra área · [ids] = lavouras
  if(pdCache.regs!==registros){pdCache.regs=registros; pdCache.m=new Map()}
  const ck=(r.id||r.data+JSON.stringify(r.areas||{}))+"|"+t; if(pdCache.m.has(ck)) return pdCache.m.get(ck);
  const res=parteCalc(r,t); pdCache.m.set(ck,res); return res;
}
function parteCalc(r,t){
  const ha=haDe(t), d=r.data;
  if(r.tipo==="plantio"){const P=partes(t,d).find(x=>x.ps.includes(r)); return [P?P.key:r.id]}
  const ex=r.partes?.[t];
  if(ex==="todo") return null;
  const soLivre=Array.isArray(ex)&&ex.includes("livre");
  if(Array.isArray(ex)&&ex.filter(x=>x!=="livre").length) return ex.filter(x=>x!=="livre");
  const a=Number(r.areas?.[t])||ha, temArea=r.areas?.[t]!=null, cult=nk(r.campos?.cultura);
  const perto=x=>Math.abs(x-a)<=Math.max(0.5,a*0.03), okC=x=>!cult||!x.k||x.k===cult;
  const act=soLivre?[]:partes(t,r.tipo==="colheita"?soma(d,-1):d);
  if(!soLivre&&a>=ha-0.5&&act.length) return null;
  // lavouras que vêm depois (manejo antes do plantio)
  const fut=registros.filter(p=>p.tipo==="plantio"&&p.id!==r.id&&tem(p,t)&&p.data>d&&dias(d,p.data)<=200).sort((x,y)=>x.data.localeCompare(y.data))
    .map(p=>{const P=exec(p)?partes(t,p.data).find(x=>x.ps.includes(p)):null; return {key:P?P.key:p.id,k:nk(p.campos?.cultura),area:Number(p.areas?.[t])||ha,ini:p.campos?.inicio||null}});
  let m=fut.filter(x=>x.ini&&x.ini<=d&&okC(x)&&perto(x.area)); if(m.length) return [m[0].key];
  m=act.filter(x=>okC(x)&&perto(x.area)); if(m.length) return m.map(x=>x.key);
  if(r.tipo==="colheita") for(let i=2;i<=90;i++){ // colheita em vários dias: a lavoura já terminou na 1ª colheita
    const q=partes(t,soma(d,-i)).filter(x=>okC(x)&&perto(x.area)); if(q.length) return q.map(x=>x.key)}
  const ac=act.filter(okC); if(ac.length>1&&perto(ac.reduce((s,x)=>s+x.area,0))) return ac.map(x=>x.key);
  m=fut.filter(x=>okC(x)&&perto(x.area)&&(cult||soLivre||!act.length)); if(m.length) return [m[0].key];
  if(!temArea&&!soLivre) return act.length?(cult?ac:act).map(x=>x.key):null;
  return [];
}
const naParte=(r,t,P)=>{if(!P) return true; const k=parteDe(r,t); return k===null||k.some(id=>id===P.key||P.ps.some(p=>p.id===id))};
window.ciPartes=partes; window.ciParteDe=parteDe; window.ciParteNome=parteNome; window.ciLavNome=lavNome;
// escolha por talhão: "" = tudo · "p:<id do plantio>" (guardada neste aparelho; "c:"/"v:" = formato antigo)
let escolha={}; try{escolha=JSON.parse(localStorage.getItem("ci-escolha")||"{}")}catch{}
const guarda=()=>{try{localStorage.setItem("ci-escolha",JSON.stringify(escolha))}catch{}};
function selDe(t,ps){
  if(ps.length===1) return {P:ps[0]};
  const s=escolha[t]||"", tp=s.slice(0,1), v=s.slice(2);
  if(tp==="p") return {P:ps.find(x=>x.key===v||x.ps.some(p=>p.id===v))||null};
  if(tp==="v"){const [kc,kv]=v.split("|"); return {P:ps.find(x=>x.k===kc&&x.kv===kv)||null}}
  if(tp==="c"){const m=ps.filter(x=>x.k===v); return {P:m.length===1?m[0]:null}}
  return {P:null};
}
function chips(t,ps,sel){
  if(ps.length<2) return "";
  const c=(v,txt,on)=>`<button type="button" class="chip ci-chip" aria-pressed="${on}" data-cisel="${esc(t)}|${esc(v)}">${txt}</button>`;
  return `<div class="chips ci-chips">${c("","Tudo",!sel.P)}${ps.map(P=>c("p:"+P.key,`${esc(parteNome(P))} <small>${num(P.area)} ha</small>`,sel.P===P)).join("")}</div>`;
}
function ligaChips(root,depois){
  root.querySelectorAll("[data-cisel]").forEach(b=>b.onclick=e=>{e.stopPropagation(); const i=b.dataset.cisel.indexOf("|"), t=b.dataset.cisel.slice(0,i), v=b.dataset.cisel.slice(i+1);
    if(v) escolha[t]=v; else delete escolha[t]; guarda(); depois()});
}

/* ---------- Painel: "Talhões hoje" ---------- */
let abrirEm=null;
/* Encerrar uma lavoura sem colheita (fica na tela do talhão, não no Painel, para não tocar sem querer):
   grava campos.encerrada nos plantios dela na data escolhida; "Desfazer o encerramento" (Painel e tela do talhão) apaga. */
function ligaFim(root){
  root.querySelectorAll("[data-cifim]").forEach(b=>b.onclick=async e=>{e.stopPropagation();
    const d=root.querySelector(`[data-cifimd="${b.dataset.cifim}"]`)?.value||todayISO();
    if(!b.dataset.conf){b.dataset.conf=1; b.textContent=`Confirmar: encerrar em ${brDate(d)}`; b.classList.add("ci-fim-conf"); setTimeout(()=>{if(b.isConnected){delete b.dataset.conf; b.textContent=b.dataset.txt; b.classList.remove("ci-fim-conf")}},5000); return}
    b.disabled=true;
    try{for(const id of b.dataset.cifim.split(",")){const r=registros.find(x=>x.id===id); if(!r) continue; const {id:_,...doc}=r; doc.campos={...doc.campos,encerrada:d<r.data?r.data:d}; await col.doc(id).set(doc)}
      window.ponte?.aviso?.("Lavoura encerrada. Para voltar atrás, toque em \"Desfazer o encerramento\".",true)}catch{b.disabled=false}
  });
  root.querySelectorAll("[data-cidesf]").forEach(b=>b.onclick=async e=>{e.stopPropagation();
    if(!b.dataset.conf){b.dataset.conf=1; b.textContent="Toque de novo para desfazer"; return}
    const [t,d]=b.dataset.cidesf.split("|"); b.disabled=true;
    try{for(const r of registros.filter(x=>x.tipo==="plantio"&&(x.talhoes||[]).includes(t)&&x.campos?.encerrada===d)){const {id,...doc}=r; const cp={...doc.campos}; delete cp.encerrada; doc.campos=cp; await col.doc(id).set(doc)}
      window.ponte?.aviso?.("Encerramento desfeito: a lavoura voltou para os Talhões hoje.",true)}catch{b.disabled=false}
  });
}
// "Já terminou": encerra a lavoura (grava campos.encerrada nos plantios dela) — para quando o app não percebe sozinho
const btFim=(t,L)=>{const ids=(L.ps||[]).map(p=>p.id).join(",");
  return ids?`<div class="ci-fimw"><span><b>${esc(L.cultura||"")}</b>${L.area?` · ${num(L.area)} ha`:""}</span><label>em <input type="date" data-cifimd="${ids}" value="${todayISO()}"></label><button type="button" class="btn ghost ci-fim" data-cifim="${ids}" data-txt="Encerrar">Encerrar</button></div>`:""};
function render(){
  const box=$("#ci-box"); if(!box) return;
  const hoje=todayISO(), ts=TALHOES.map(t=>t.n);
  const linhas=ts.map(t=>({t,c:ciclo(t,hoje),ls:partes(t,hoje)}));
  if(!linhas.some(x=>x.c)){box.hidden=true;return}
  box.hidden=false;
  const numsDe=(t,L,filtro)=>{const a=ultimaAplic(t,hoje,L.p.data,filtro);
    return {a,html:`<span class="ci-n"><b>${L.dap}</b><small>DAP</small></span>${L.dae!=null?`<span class="ci-n"><b>${L.dae}</b><small>DAE</small></span>`:L.emergencia?`<span class="ci-n"><b>–</b><small>emerge ${brDate(L.emergencia).slice(0,5)}</small></span>`:""}${a?`<span class="ci-n"><b>${dias(a.data,hoje)}</b><small>DAA</small></span>`:""}`}};
  box.innerHTML=`<div class="ci-top"><h3>Talhões hoje</h3><span class="note">DAP = dias após o plantio · DAE = após a emergência · DAA = após a aplicação</span></div>
    <div class="ci-lista">${linhas.map(({t,c,ls})=>{
      const id=(typeof propCfg!=="undefined"?propCfg.talhoes.find(x=>x.n===t)?.id:null), mini=id&&window.mpMini?window.mpMini(id,40):"";
      if(!c) return `<div class="ci-t vazio" data-ct="${esc(t)}" role="button" tabindex="0" aria-label="Ver tudo do talhão ${esc(t)}">${mini?`<span class="ci-mini">${mini}</span>`:""}<div class="ci-c"><b>${esc(t)}</b><small>Sem plantio registrado</small>${window.rotLinha?.(t)||""}<span class="ci-ver">Ver atividades da safra ›</span></div></div>`;
      if(!ls.length) return `<div class="ci-t vazio" data-ct="${esc(t)}" role="button" tabindex="0" aria-label="Ver tudo do talhão ${esc(t)}">${mini?`<span class="ci-mini">${mini}</span>`:""}<div class="ci-c"><b>${esc(t)}</b><small>${c.colheita?`${esc(c.cultura||"Cultura")} colhida em ${brDate(c.colheita.data)} (${dias(c.colheita.data,hoje)} dias)`:`${esc(c.cultura||"Cultura")} encerrada${c.p.campos?.encerrada?` em ${brDate(c.p.campos.encerrada)}`:""} · plantio em ${brDate(c.p.data)}`}</small>${!c.colheita&&c.p.campos?.encerrada?`<button type="button" class="link ci-bt ci-desf" data-cidesf="${esc(t)}|${esc(c.p.campos.encerrada)}">Desfazer o encerramento</button>`:""}${window.rotLinha?.(t)||""}<span class="ci-ver">Ver o que foi feito ›</span></div></div>`;
      const sel=selDe(t,ls), L=sel.P;
      let corpo;
      if(!L){ // Tudo: uma linha por lavoura
        corpo=ls.map(P=>{const n=numsDe(t,P,r=>naParte(r,t,P)); return `<div class="ci-lav"><div class="ci-l1"><b>${esc(P.cultura)}</b><span>${P.cultivar?esc(P.cultivar)+" · ":""}${P.rep?`plantio ${brDate(P.p.data).slice(0,5)} · `:""}${num(P.area)} ha</span></div><div class="ci-nums">${n.html}</div></div>`}).join("");
      }else{
        const filtro=r=>naParte(r,t,L), n=numsDe(t,L,filtro), a=n.a, car=a&&Number(a.campos?.carencia)>0?soma(a.data,Number(a.campos.carencia)):null;
        const nome=parteNome(L);
        const ab=abrirEm===L.p.id+"|"+t;
        corpo=`<div class="ci-l1"><span>${esc(nome)} · ${num(L.area)} ha</span></div>
          <div class="ci-nums">${n.html}</div>
          <small class="ci-sub">Plantio em ${brDate(L.p.data)}${L.emergencia?` · emergência em ${brDate(L.emergencia)}`:""}</small>
          ${a?`<small class="ci-sub">Última aplicação ${brDate(a.data)}${prods(a).length?`: ${esc(prods(a).join(" + "))}`:a.nome?`: ${esc(a.nome)}`:""}${car?` · <span class="${car>hoje?"ci-car":"ci-lib"}">${car>hoje?`carência até ${brDate(car)} (faltam ${dias(hoje,car)} dias)`:`carência terminou em ${brDate(car)}`}</span>`:""}</small>`:""}
          ${L.emergencia?"":ab?`<div class="ci-em"><input type="date" id="ci-em-d" value="${hoje}" max="${hoje}" min="${L.p.data}" aria-label="Data da emergência"><button type="button" class="btn fn-mini" data-ciok="${L.p.id}">Salvar</button><button type="button" class="link" data-cix>Cancelar</button></div>`
            :`<button type="button" class="link ci-bt" data-ciem="${L.p.id}|${esc(t)}">Informar emergência</button>`}`;
      }
      return `<div class="ci-t" data-ct="${esc(t)}" role="button" tabindex="0" aria-label="Ver tudo do talhão ${esc(t)}">${mini?`<span class="ci-mini">${mini}</span>`:""}<div class="ci-c">
          <div class="ci-l1"><b>${esc(t)}</b>${ls.length>1?`<span>${ls.length} lavouras</span>`:""}</div>
          ${chips(t,ls,sel)}
          ${corpo}
          ${window.rotLinha?.(t)||""}
          <span class="ci-ver">Ver tudo deste talhão ›</span>
        </div></div>`}).join("")}</div>`;
  ligaChips(box,render);
  box.querySelectorAll("[data-ct]").forEach(el=>{
    const abre=e=>{if(e.target.closest("button,input,a,.ci-chips")) return; abreTalhao(el.dataset.ct)};
    el.addEventListener("click",abre);
    el.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target===el){e.preventDefault(); abreTalhao(el.dataset.ct)}});
  });
  ligaFim(box);
  box.querySelectorAll("[data-ciem]").forEach(b=>b.onclick=()=>{abrirEm=b.dataset.ciem; render(); $("#ci-em-d")?.focus()});
  box.querySelectorAll("[data-cix]").forEach(b=>b.onclick=()=>{abrirEm=null; render()});
  box.querySelectorAll("[data-ciok]").forEach(b=>b.onclick=async()=>{
    const r=registros.find(x=>x.id===b.dataset.ciok), d=$("#ci-em-d").value; if(!r||!d) return;
    if(d<r.data){$("#ci-em-d").setCustomValidity("A emergência não pode ser antes do plantio."); $("#ci-em-d").reportValidity(); return}
    b.disabled=true; const {id,...doc}=r; doc.campos={...doc.campos,emergencia:d};
    try{await col.doc(id).set(doc); abrirEm=null}catch{b.disabled=false}
  });
}
/* ---------- Tela do talhão: tudo o que foi feito no ciclo atual ---------- */
let aberto=null;
function periodo(t,forca){ // forca: undefined = a escolha da tela · null = tudo · P = essa lavoura
  const hoje=todayISO(), ls=partes(t,hoje), sel=forca===undefined?selDe(t,ls):{P:forca}, L=sel.P;
  if(ls.length){
    const base=p=>{const ant=registros.filter(r=>r.tipo==="colheita"&&exec(r)&&tem(r,t)&&r.data<p.data).sort((a,b)=>b.data.localeCompare(a.data))[0];
      return ant?soma(ant.data,1):safraDe(p.data)+"-07-01"};
    let ini;
    if(L){ // só esta lavoura: desde o início da cultura (ou depois da colheita anterior), e o que é dela antes disso
      ini=L.ps.map(p=>p.campos?.inicio).filter(Boolean).sort()[0]||base(L.p);
      const lim=soma(L.p.data,-200);
      for(const r of registros) if(r.tipo!=="chuva"&&tem(r,t)&&r.data>=lim&&r.data<ini){const k=parteDe(r,t); if(k&&k.some(id=>id===L.key||L.ps.some(p=>p.id===id))) ini=r.data}
    }else{
      // v169: "Tudo" começa no início da lavoura mais antiga que está no campo (o início da cultura, ou o dia seguinte à colheita
      // anterior) — antes começava na colheita anterior ao plantio e puxava a cultura que já saiu (a cevada no Talhão 1)
      ini=ls.map(P=>P.ps.map(p=>p.campos?.inicio).filter(Boolean).sort()[0]||base(P.p)).sort()[0];
    }
    const c=L?{p:L.p,dap:L.dap,dae:L.dae,colheita:null,cultura:L.cultura,cultivar:L.cultivar}:null;
    const tit=L?lavNome(L,t):ls.map(P=>lavNome(P)).join(" + ");
    return {c,ini,fim:null,tit:tit+` · safra ${safraLab(safraDe((L||ls[0]).p.data))}`,ls,sel,L,filtro:L?r=>naParte(r,t,L):r=>{
      // no "Tudo", lançamento de uma cultura que não está mais no campo (ex.: a cevada já colhida) não entra
      const cu=String((typeof culturaReg==="function"?culturaReg(r):"")||r.campos?.cultura||"").trim().toLowerCase();
      return !cu||ls.some(P=>String(P.cultura||"").trim().toLowerCase()===cu)}};
  }
  const c=ciclo(t,hoje);
  if(!c){const y=safraDe(hoje); return {c:null,ini:y+"-07-01",fim:null,tit:`Safra ${safraLab(y)}`}}
  // começa logo depois da colheita anterior (pega a dessecação/pré-plantio); sem colheita anterior, no início da safra do plantio
  const ant=registros.filter(r=>r.tipo==="colheita"&&exec(r)&&tem(r,t)&&r.data<c.p.data).sort((a,b)=>b.data.localeCompare(a.data))[0];
  let ini=ant?soma(ant.data,1):safraDe(c.p.data)+"-07-01";
  if(c.p.campos?.inicio&&c.p.campos.inicio<ini) ini=c.p.campos.inicio;
  return {c,ini,fim:c.colheita?c.colheita.data:null,tit:`${c.cultura||"Cultura"}${c.cultivar?" · "+c.cultivar:""} · safra ${safraLab(safraDe(c.p.data))}`};
}
// em qual lavoura está o lançamento (para o "Tudo" com mais de uma lavoura)
function parteTxt(r,t,ls){const k=parteDe(r,t); if(k===null) return ls.length>1?"talhão todo":"";
  const ns=ls.filter(P=>k.some(id=>id===P.key||P.ps.some(p=>p.id===id))).map(P=>lavNome(P,t));
  if(ns.length) return ns.length===ls.length?"":ns.join(" + ");
  const fut=k.map(id=>registros.find(x=>x.id===id)).filter(Boolean); if(fut.length) return fut.map(p=>lavNome({cultura:p.campos?.cultura,cultivar:p.campos?.cultivar},t,Number(p.areas?.[t])||haDe(t))+(p.data>r.data?" (a plantar)":"")).join(" + ");
  return "outra área do "+t;}
function telaTalhao(){
  const el=$("#ct-tela"); if(!el||!aberto) return;
  const t=aberto, hoje=todayISO(), {c,ini,fim,tit,ls,sel,L,filtro}=periodo(t);
  const rs=registros.filter(r=>r.tipo!=="chuva"&&tem(r,t)&&r.data>=ini&&(!fim||r.data<=fim)&&(!filtro||filtro(r)))
    .sort((a,b)=>a.data.localeCompare(b.data)||String(a.criadoEm).localeCompare(String(b.criadoEm)));
  const ex=rs.filter(exec), pr=rs.filter(r=>!exec(r));
  const ha=haDe(t), areaDe=r=>Number(r.areas?.[t])||ha;
  // calcário/gesso fica fora: é custo geral da propriedade, dividido em safras (corretivo.js)
  const kb=r=>window.corr?.hb(r)||0, kl=r=>window.corr?.ha(r)||0, corrT=ex.reduce((a,r)=>a+kb(r)*areaDe(r),0);
  const cHa=ex.reduce((a,r)=>a+Math.max(0,(Number(r.custoHa)||0)-kb(r)),0), cTot=ex.reduce((a,r)=>a+Math.max(0,(Number(r.custoHa)||0)-kb(r))*areaDe(r),0);
  const temLiq=ex.some(r=>r.custoHaLiq!=null), cHaL=ex.reduce((a,r)=>a+Math.max(0,(Number(r.custoHaLiq??r.custoHa)||0)-kl(r)),0);
  const pHa=pr.reduce((a,r)=>a+(Number(r.custoHa)||0),0);
  const chIni=c?c.p.data:ini, chFim=fim||hoje;
  const mm=registros.filter(r=>r.tipo==="chuva"&&r.data>=chIni&&r.data<=chFim&&(!(r.talhoes||[]).length||tem(r,t))).reduce((a,r)=>a+(Number(r.campos?.mm)||0),0);
  const porTipo={}; for(const r of ex) porTipo[r.tipo]=(porTipo[r.tipo]||0)+1;
  const id=(typeof propCfg!=="undefined"?propCfg.talhoes.find(x=>x.n===t)?.id:null), mini=id&&window.mpMini?window.mpMini(id,56):"";
  const rot=d=>!c?"":d>=c.p.data?`${dias(c.p.data,d)} DAP`:`${dias(d,c.p.data)} dias antes do plantio`;
  // v169: a data vai dentro do quadro — a de execução em destaque; a programada, discreta, só para conferir se foi feito como planejado
  const SEM=["dom","seg","ter","qua","qui","sex","sáb"], semDe=d=>SEM[new Date(d+"T12:00:00").getDay()];
  const dataBloco=r=>{const prog=!exec(r), dp=r.dataProgramada;
    let h=`<div class="ct-d${prog?" ct-d-pr":""}"><span class="ct-d-l">${prog?"Programada para":"Executada em"}</span><b class="ct-d-d">${brDate(r.data)}</b><span class="ct-d-s">${semDe(r.data)}</span>${r.dataFim&&r.dataFim>r.data?`<span class="ct-d-s">até ${brDate(r.dataFim)}</span>`:""}${rot(r.data)?`<small class="ct-dap">${rot(r.data)}</small>`:""}`;
    if(prog) h+=r.data>hoje?`<small class="ct-fut">daqui a ${dias(hoje,r.data)} dias</small>`:r.data<hoje?`<small class="ct-fut">atrasada ${dias(r.data,hoje)} dias</small>`:`<small class="ct-fut">hoje</small>`;
    h+=`</div>`;
    if(!prog&&dp){const df=dias(dp,r.data); h+=`<div class="ct-d-prog">programada para ${brDate(dp)}${df>0?` · feita ${df} dia${df>1?"s":""} depois`:df<0?` · feita ${-df} dia${df<-1?"s":""} antes`:" · feita no dia"}</div>`}
    return h};
  let lista=`<div class="day ct-lista">`;
  for(const r of rs){
    const pt=ls&&ls.length>1&&!L?parteTxt(r,t,ls):"";
    let card=recCard(r);
    if(r.dataProgramada) card=card.replace(` · programada para ${brDate(r.dataProgramada)}`,"");
    card=card.replace(/^(\s*<article[^>]*>)/,`$1${dataBloco(r)}${pt?`<div class="ct-parte">🌱 ${esc(pt)}</div>`:""}`);
    lista+=card;
  }
  lista+="</div>";
  el.innerHTML=`<div class="ct-bar"><button type="button" class="btn ghost" id="ct-volta">‹ Voltar</button><span class="ct-bar-t">${esc(t)}</span><button type="button" class="btn ct-env" id="ct-env">📤 Enviar</button></div>
    <div class="ct-corpo">
      <div class="ct-cab">${mini?`<span class="ci-mini">${mini}</span>`:""}<div><h2>${esc(t)} <small>${num(ha)} ha</small></h2><p class="note">${esc(tit)}${c?` · plantio em ${brDate(c.p.data)}`:""}${c?.colheita?` · colhido em ${brDate(c.colheita.data)}`:""}</p></div></div>
      ${ls?chips(t,ls,sel):""}
      ${c&&!c.colheita?`<div class="ci-nums"><span class="ci-n"><b>${c.dap}</b><small>DAP</small></span>${c.dae!=null?`<span class="ci-n"><b>${c.dae}</b><small>DAE</small></span>`:""}${(()=>{const a=ultimaAplic(t,hoje,c.p.data,filtro); return a?`<span class="ci-n"><b>${dias(a.data,hoje)}</b><small>DAA</small></span>`:""})()}</div>`:""}
      <div class="ct-res">
        <div><b>${ex.length}</b><small>atividade${ex.length===1?"":"s"} feita${ex.length===1?"":"s"}</small></div>
        <div><b>${pr.length}</b><small>programada${pr.length===1?"":"s"}</small></div>
        <div><b>${num(mm)} mm</b><small>chuva ${c?"desde o plantio":"na safra"}</small></div>
        <div><b>${brl(cHa)}/ha</b><small>insumos aplicados · ${brl(cTot)} ${L?"nesta lavoura":"no talhão"}${temLiq?` · com desconto ${brl(cHaL)}/ha`:""}${pHa?` · + ${brl(pHa)}/ha programado`:""}${corrT>0.5?` · correção de solo (${brl(corrT)}) fora: é custo geral, dividido em ${window.corr.n()} safra${window.corr.n()>1?"s":""}`:""}</small></div>
      </div>
      ${Object.keys(porTipo).length?`<p class="note ct-tipos">${Object.entries(porTipo).map(([k,n])=>`${esc(TIPOS[k]?.label||k)}: <b>${n}</b>`).join(" · ")}</p>`:""}
      ${window.rotBloco?.(t)||""}
      ${window.docBloco?.(t,ls&&ls.length?(L?[L]:ls).map(P=>({cultura:P.cultura,safra:safraDe(P.p.data)})):(c?[{cultura:c.cultura,safra:safraDe(c.p.data)}]:[]))||""}
      <p class="note">Desde ${brDate(ini)}${fim?` até a colheita`:" até hoje (e o que está programado)"}. A chuva é a lançada na propriedade.</p>
      ${ls&&ls.length?`<details class="ct-fim"><summary>Encerrar lavoura sem colheita</summary><p class="note">Use só quando a lavoura acabou sem colheita (cobertura dessecada, área perdida, replantio de outra cultura) e o app não percebeu sozinho. Dá para desfazer depois.</p>${(L?[L]:ls).map(P=>btFim(t,{...P,cultura:parteNome(P)})).join("")}</details>`:""}
      ${(()=>{const enc=[...new Set(registros.filter(x=>x.tipo==="plantio"&&(x.talhoes||[]).includes(t)&&x.campos?.encerrada&&x.campos.encerrada>=ini).map(x=>x.campos.cultura+"|"+x.campos.encerrada))]; return enc.map(k=>{const [cu,d]=k.split("|"); return `<p class="note">${esc(cu)} encerrada à mão em ${brDate(d)} <button type="button" class="link ci-desf" data-cidesf="${esc(t)}|${esc(d)}">Desfazer o encerramento</button></p>`}).join("")})()}
      <div class="ct-lista">${rs.length?lista:`<div class="empty">Nenhuma atividade lançada neste talhão ${c?"neste ciclo":"nesta safra"}.</div>`}</div>
    </div>`;
  ligaCards(el); ligaChips(el,()=>{telaTalhao(); render()});
  ligaFim(el);
  window.rotLiga?.(el,()=>{const y=el.scrollTop; telaTalhao(); el.scrollTop=y});
  el.querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",fecha));
  $("#ct-volta").onclick=fecha;
  $("#ct-env").onclick=()=>enviar(t);
}
/* ---------- Resumo do manejo para mandar ao agrônomo (WhatsApp etc.) ----------
   Usa o mesmo período e a mesma cultura/variedade escolhida na tela do talhão. Sem preços. */
function textoTalhao(t,o={}){
  const hoje=todayISO(), lsT=partes(t,hoje);
  let esc1;
  if(lsT.length>1&&Object.keys(o).some(k=>k.startsWith("pt_"))){const ch=lsT.filter(P=>o["pt_"+P.key]); esc1=ch.length===1?ch[0]:{varias:ch.length?ch:lsT}}
  const multi=esc1&&esc1.varias, {c,ini,fim,tit:tit0,filtro:f0}=periodo(t,esc1===undefined?undefined:multi?null:esc1), ha=haDe(t);
  const filtro=multi&&multi.length<lsT.length?r=>multi.some(P=>naParte(r,t,P)):f0;
  const tit=multi?multi.map(P=>lavNome(P)).join(" + "):tit0;
  const marca=multi?r=>{const x=parteTxt(r,t,multi); return x?` [${x}]`:""}:()=>"";
  const dt=d=>{const b=brDate(d); return b.slice(0,6)+b.slice(8)}; // dd/mm/aa
  const rs=registros.filter(r=>r.tipo!=="chuva"&&tem(r,t)&&r.data>=ini&&(!fim||r.data<=fim)&&(!filtro||filtro(r)))
    .sort((a,b)=>a.data.localeCompare(b.data)||String(a.criadoEm).localeCompare(String(b.criadoEm)));
  const ex=rs.filter(exec), pr=rs.filter(r=>!exec(r));
  const rot=d=>!c?"":d>=c.p.data?`${dias(c.p.data,d)} DAP`:`${dias(d,c.p.data)} dias antes do plantio`;
  const linha=r=>{
    const k=r.campos||{}, a=Number(r.areas?.[t])||ha;
    const ext=[r.tipo==="plantio"&&k.cultivar?k.cultivar:"",k.alvo?"alvo: "+k.alvo:"",r.tipo==="mecanizacao"&&k.implemento?k.implemento:"",r.tipo==="ocorrencia"&&k.categoria?k.categoria:"",
      Number(k.carencia)>0?`carência ${k.carencia} dias, até ${dt(soma(r.data,Number(k.carencia)))}`:"",a<ha-0.05?`${num(a)} ha`:""].filter(Boolean);
    const rt=rot(r.data);
    let x=`• *${dt(r.data)}*${r.dataFim?" a "+dt(r.dataFim):""}${rt?` (${rt})`:""}${marca(r)} — ${TIPOS[r.tipo]?.label||r.tipo}${r.nome?": "+r.nome:""}${ext.length?` (${ext.join("; ")})`:""}`;
    const ps=(k.produtos||[]).map(prodTxt).filter(Boolean); if(ps.length) x+="\n   "+ps.join(" + ");
    if(o.obs&&r.descricao) x+="\n   Obs.: "+r.descricao.replace(/\s+/g," ").slice(0,220);
    return x;
  };
  const L=[];
  L.push(`🌱 *${t}* — ${tit}`);
  if(typeof propCfg!=="undefined"&&propCfg.nome) L.push(propCfg.nome);
  if(multi){
    for(const P of multi){const a=ultimaAplic(t,hoje,P.p.data,r=>naParte(r,t,P));
      L.push(`• ${lavNome(P,t)}: plantio em ${brDate(P.p.data)} · *${P.dap} DAP*${P.dae!=null?` · ${P.dae} DAE`:""}${a?` · última aplicação há ${dias(a.data,hoje)} dias`:""}`)}
  }else if(c){
    L.push(`Plantio em ${brDate(c.p.data)}${c.p.campos?.emergencia?` · emergência em ${brDate(c.p.campos.emergencia)}`:""}${c.colheita?` · colhido em ${brDate(c.colheita.data)}`:""}`);
    if(!c.colheita){const a=ultimaAplic(t,hoje,c.p.data,filtro);
      L.push(`Hoje (${brDate(hoje)}): *${c.dap} DAP*${c.dae!=null?` · ${c.dae} DAE`:""}${a?` · última aplicação há ${dias(a.data,hoje)} dias`:""}`)}
  }else L.push(`Hoje: ${brDate(hoje)} · sem plantio lançado`);
  L.push("");
  L.push(`✅ *Feito* (${ex.length})`);
  L.push(ex.length?ex.map(linha).join("\n"):"Nada lançado ainda.");
  if(pr.length){L.push(""); L.push(`📅 *Programado* (${pr.length})`); L.push(pr.map(linha).join("\n"))}
  if(o.chuva!==false){
    const chIni=multi?multi.map(P=>P.p.data).sort()[0]:c?c.p.data:ini, chFim=fim||hoje;
    const ch=registros.filter(r=>r.tipo==="chuva"&&r.data>=chIni&&r.data<=chFim&&(!(r.talhoes||[]).length||tem(r,t))).sort((a,b)=>a.data.localeCompare(b.data));
    const mm=r=>Number(r.campos?.mm)||0, tot=ch.reduce((a,r)=>a+mm(r),0), d15=soma(chFim,-15), u15=ch.filter(r=>r.data>d15).reduce((a,r)=>a+mm(r),0), ult=ch[ch.length-1];
    L.push(""); L.push(`🌧️ *Chuva ${c?"desde o plantio":"desde "+brDate(chIni)}:* ${num(tot)} mm em ${ch.length} dia${ch.length===1?"":"s"}`);
    if(ch.length){L.push(`Últimos 15 dias: ${num(u15)} mm · última chuva ${dt(ult.data)} (${num(mm(ult))} mm${dias(ult.data,hoje)>0?`, há ${dias(ult.data,hoje)} dias`:""})`);
      if(o.chuvaDia) L.push(ch.map(r=>`${dt(r.data).slice(0,5)} ${num(mm(r))}`).join(" · ")+" (mm)")}
  }
  if(o.local!==false&&window.mpLocal){const l=window.mpLocal(t); if(l){L.push(""); L.push(`📍 *Localização do talhão:* ${l.link}`)}
    const ps=window.mpPontosDo?window.mpPontosDo(t):[]; if(ps.length&&o.pontos!==false){L.push("Pontos marcados:"); for(const p of ps) L.push(`${p.ic} ${p.nome}${p.obs?" — "+p.obs:""}: ${p.link}`)}}
  if(o.sede&&window.mpSede){const sd=window.mpSede(); if(sd){L.push(`🏠 *Sede:* ${sd.link}`)}}
  L.push(""); L.push("_Enviado pelo Diário da Lavoura_");
  return L.join("\n");
}
function enviar(t){
  if(!window.compartilhar) return;
  const temLocal=!!(window.mpLocal&&window.mpLocal(t)), temPts=!!(window.mpPontosDo&&window.mpPontosDo(t).length);
  const ls=partes(t,todayISO()), sel=selDe(t,ls);
  compartilhar({titulo:`Enviar ${t} ao agrônomo`,
    opcoes:[...(ls.length>1?ls.map(P=>({k:"pt_"+P.key,l:`🌱 ${lavNome(P,t)}`,on:!sel.P||sel.P===P})):[]),{k:"chuva",l:"Chuva (total e últimos 15 dias)",on:true},{k:"chuvaDia",l:"Chuva dia a dia",on:false},{k:"obs",l:"Observações dos lançamentos",on:true},
      ...(temLocal?[{k:"local",l:"Localização do talhão (Google Maps)",on:true}]:[]),...(temPts?[{k:"pontos",l:"Pontos marcados no talhão",on:false}]:[]),...(window.mpSede&&window.mpSede()?[{k:"sede",l:"Localização da sede",on:false}]:[])],
    gerar:o=>textoTalhao(t,o),
    desenho:window.mpDesenhoTalhao?window.mpDesenhoTalhao(t):null,
    nota:temLocal?"":"Para mandar também a localização, desenhe o contorno do talhão em Painel → Mapa."});
}
window.ciTexto=textoTalhao;
function abreTalhao(t){
  aberto=t;
  let el=$("#ct-tela"); if(!el){el=document.createElement("div"); el.id="ct-tela"; el.className="ct-tela"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); document.body.appendChild(el)}
  el.hidden=false; document.body.classList.add("ct-aberto"); telaTalhao(); el.scrollTop=0; $("#ct-volta")?.focus();
}
function fecha(){aberto=null; const el=$("#ct-tela"); if(el) el.hidden=true; document.body.classList.remove("ct-aberto")}
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&aberto) fecha()});
window.abreTalhao=abreTalhao;

const agenda=()=>{clearTimeout(agenda.t); agenda.t=setTimeout(()=>{try{render(); if(aberto){const el=$("#ct-tela"), y=el?.scrollTop||0; telaTalhao(); if(el) el.scrollTop=y}}catch(e){console.error(e)}},120)};
window.ciAgenda=agenda; window.ciFecha=fecha;
const origLista=renderLista;
renderLista=function(){const r=origLista.apply(this,arguments); agenda(); return r};
document.addEventListener("visibilitychange",()=>{if(!document.hidden) agenda()});
agenda();
})();
