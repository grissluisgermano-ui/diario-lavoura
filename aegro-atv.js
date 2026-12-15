/* Importar atividades do Aegro (v154) — Histórico → "📥 Importar atividades do Aegro".
   Lê as planilhas "Atividades<Safra>.xlsx" (realizações de atividades) e "Registros_de_colheita_….xlsx" que o Aegro exporta por safra
   e monta uma conferência: cada atividade vira um lançamento EXECUTADO (plantio, aplicação, adubação, mecanização, colheita),
   com talhão, área, cultura e produtos ligados aos produtos do estoque (a ligação fica em config/aegro.map).
   O que já está no app (mesma data ±3 dias, mesmo talhão e um produto em comum) vem desmarcado. Id fixo aeg_<hash>: importar de
   novo não duplica. Colheitas entram com os romaneios para a produção (sc/ha), mas com foraSaldo:true — não mexem no saldo de grãos
   (esses grãos já foram vendidos). Custos: custosDoRegistro, como no Lançar. */
(()=>{
  const $=s=>document.querySelector(s);
  const N=s=>String(s??"").normalize("NFC").trim();
  const sem=s=>N(s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
  const hash=s=>{let h=5381; for(const c of s) h=((h<<5)+h+c.charCodeAt(0))>>>0; return h.toString(36)};
  const n3=v=>Math.round(v*1e6)/1e6;
  const dataISO=v=>{if(v instanceof Date&&!isNaN(v)) return new Date(v.getTime()-v.getTimezoneOffset()*6e4).toISOString().slice(0,10);
    const s=N(v); let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return `${m[1]}-${m[2]}-${m[3]}`;
    m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if(m) return `${m[3].length===2?"20"+m[3]:m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`; return null};
  const numv=v=>typeof v==="number"?v:parseFloat(N(v).replace(/\./g,"").replace(",","."));

  let st=null;            // {itens:[], map:{}, tmap:{}, arquivos:[]}
  let mapSalvo={};
  let rotItens=null;      // config/rotacao.itens (anotações de safras passadas)        // config/aegro.map: nome do Aegro (sem acento) → produtoId | "__solto"

  /* ---------- leitura ---------- */
  const culturaDe=nome=>{const s=sem(nome);
    if(/cobertura/.test(s)) return "Aveia"; if(/potreiro/.test(s)) return "Pastagem";
    for(const c of ["Soja","Milho","Feijão","Trigo","Cevada","Aveia"]) if(s.includes(sem(c))) return c; return ""};
  const talhaoDe=area=>{const s=N(area); const ts=(typeof TALHOES!=="undefined"?TALHOES:[]).map(t=>t.n);
    const m=s.match(/^(talh[aã]o\s*\d+)/i); if(m){const k=sem(m[1]).replace(/\s+/g," "); const t=ts.find(x=>sem(x).replace(/\s+/g," ")===k); if(t) return t}
    const t=ts.find(x=>sem(s).startsWith(sem(x))); return t||null};
  function lerPlanilha(wb){
    const ws=wb.Sheets[wb.SheetNames[0]]; const rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null});
    return rows.map(r=>r.map(c=>typeof c==="string"?N(c):c));
  }
  // "Safra Soja 25/26   Número de áreas: 7 …" ou nome do arquivo
  const safraTxt=(rows,arq)=>{for(const r of rows.slice(0,8)) for(const c of r||[]) if(typeof c==="string"&&/^(Safra|Cobertura|Manejo)/i.test(c)) return c.split(/\s{2,}|Número/)[0].trim();
    return arq.replace(/_.*$/,"").replace(/^(Atividades|Registros_de_colheita_)/,"")};
  function lerAtividades(rows,arq){
    const hi=rows.findIndex(r=>(r||[]).some(c=>c==="Código")&&(r||[]).some(c=>c==="Operação")); if(hi<0) return null;
    const H=rows[hi], ix=n=>H.findIndex(c=>c===n);
    const I={area:ix("Nome área"),atot:ix("Área total"),cod:ix("Código"),op:ix("Operação"),aop:ix("Área da operação"),d0:ix("Data inicial"),d1:ix("Data final"),tipo:ix("Tipo"),nome:ix("Nome"),q:ix("Quantidade"),dose:ix("Dose"),obs:ix("Observações")};
    const safra=safraTxt(rows,arq), cultura=culturaDe(safra), out=[];
    for(const r of rows.slice(hi+1)){ if(!r||!r[I.cod]) continue;
      out.push({safra,cultura,area:N(r[I.area]),atot:numv(r[I.atot]),cod:N(r[I.cod]),op:N(r[I.op]),aop:numv(r[I.aop]),
        d0:dataISO(r[I.d0]),d1:dataISO(r[I.d1]),tipo:N(r[I.tipo]),nome:N(r[I.nome]),q:numv(r[I.q]),uq:N(r[I.q+1]),dose:numv(r[I.dose]),ud:N(r[I.dose+1]),obs:N(r[I.obs])});
    }
    return {safra,cultura,linhas:out};
  }
  function lerColheitas(rows,arq){
    const hi=rows.findIndex(r=>(r||[]).includes("Número de romaneio")); if(hi<0) return null;
    const H=rows[hi], ix=n=>H.findIndex(c=>c===n);
    const I={d:ix("Data"),num:ix("Número de romaneio"),areas:ix("Áreas"),liq:ix("Total líquido (sc 60Kg)"),bruto:ix("Bruto da produção (sc 60Kg)"),silo:ix("Silo"),agr:ix("Agrupadores"),cult:ix("Cultivar")};
    const safra=safraTxt([],arq.replace(/^Registros_de_colheita_/,"").replace(/_\d{2}_\d{2}_\d{4}.*$/,"").replace(/_/g," ").replace(/(\d{2}) (\d{2})$/,"$1/$2")), out=[];
    for(const r of rows.slice(hi+1)){ if(!r||!r[I.d]) continue;
      out.push({data:dataISO(r[I.d]),numero:N(r[I.num])==="-"?N(r[I.agr]):N(r[I.num]),areas:N(r[I.areas]).split(/\s*,\s*/).filter(Boolean),sacas:numv(r[I.liq]),bruto:numv(r[I.bruto]),silo:N(r[I.silo])})}
    return {safra,cultura:culturaDe(safra),roms:out};
  }

  /* ---------- montar os lançamentos ---------- */
  const tipoDe=(op,temProd)=>{const s=sem(op);
    if(/^(re)?plantio/.test(s)) return "plantio";
    if(/rolagem|rolo|grade|escarif|subsol/.test(s)) return "mecanizacao";
    if(/ureia|sulfato|kcl|cloreto|adubacao|calcar|gesso/.test(s)) return "adubacao";
    if(/^colheita/.test(s)) return null; // a colheita vem do arquivo de romaneios
    return temProd?"aplicacao":"mecanizacao"};
  const ehProdLinha=l=>l.nome&&!/maquina|vehicle/i.test(sem(l.tipo))&&l.q>0;
  // unidade do app a partir da unidade da quantidade no Aegro
  const UN={l:"L/ha",kg:"kg/ha",t:"t/ha",g:"g/ha",ml:"mL/ha",un:"un/ha",sc:"sc/ha"};
  function linhaProd(l){
    let uq=sem(l.uq), q=l.q;
    if(/^sc ?60/.test(uq)){uq="kg"; q=q*60}
    return {aeg:l.nome,tipo:l.tipo,q,uq,un:UN[uq]||(uq?uq+"/ha":"un/ha")};
  }
  function montar(ativs,colhs){
    const itens=[];
    for(const A of ativs){
      const g=new Map(); // código + talhão do app
      for(const l of A.linhas){const t=talhaoDe(l.area); const k=l.cod+"|"+(t||l.area); if(!g.has(k)) g.set(k,{t,ls:[]}); g.get(k).ls.push(l)}
      for(const [k,{t,ls}] of g){
        const l0=ls[0], prods=ls.filter(ehProdLinha), tipo=tipoDe(l0.op,prods.length); if(!tipo) continue;
        // área: soma das áreas (sem repetir) que formam este talhão; para dose por kg de semente usa a área total
        // área de cada área do Aegro: a da operação (linhas em /ha); senão (tratamento de semente, em L/kg) a área inteira
        const temKg=prods.some(l=>/\/kg$/i.test(l.ud||"")); // tratamento de semente (L/kg): a "área da operação" do Aegro é o peso da semente
        const areasA=new Map(); for(const l of ls){const o=areasA.get(l.area)||{op:0,tot:0}; if(!temKg&&ehProdLinha(l)&&/\/ha$/.test(l.ud)&&l.aop>0) o.op=Math.max(o.op,l.aop); if(l.atot>0) o.tot=Math.max(o.tot,l.atot); areasA.set(l.area,o)}
        let area=n3([...areasA.values()].reduce((s,o)=>s+(o.op||o.tot),0)); if(!(area>0)&&temKg&&t) area=haDe(t)||0;
        const ps=new Map(); for(const l of prods){const p=linhaProd(l); const kk=sem(p.aeg)+"|"+p.un; const o=ps.get(kk)||{...p,q:0}; o.q+=p.q; ps.set(kk,o)}
        const obs=[...new Set(ls.map(l=>l.obs).filter(Boolean))].join(" · ");
        const sementes=prods.filter(l=>/semente/i.test(l.tipo)).map(l=>l.nome);
        itens.push({id:"aeg_"+hash(A.safra+"|"+k),safra:A.safra,cod:l0.cod,op:l0.op,tipo,data:l0.d0,dataFim:l0.d1&&l0.d1>l0.d0?l0.d1:null,
          talhao:t,areaAeg:[...areasA.keys()].join(" + "),area,cultura:A.cultura,cultivar:tipo==="plantio"?sementes.join(" + "):"",obs,
          implemento:/rolo/i.test(l0.op)?["Rolo-faca"]:null,prods:[...ps.values()],ok:true});
      }
    }
    for(const C of colhs){
      // uma colheita por talhão do app (romaneio de várias áreas do mesmo talhão vai junto)
      const g=new Map(); for(const r of C.roms){const ts=[...new Set(r.areas.map(talhaoDe))]; const k=ts.join("+")||r.areas.join("+"); if(!g.has(k)) g.set(k,{ts,areas:new Set(),roms:[]}); const o=g.get(k); r.areas.forEach(a=>o.areas.add(a)); o.roms.push(r)}
      for(const [k,o] of g){const datas=o.roms.map(r=>r.data).filter(Boolean).sort();
        itens.push({id:"aeg_"+hash(C.safra+"|colheita|"+k),safra:C.safra,cod:"colheita",op:"Colheita",tipo:"colheita",data:datas[0],dataFim:datas.at(-1)>datas[0]?datas.at(-1):null,
          talhao:o.ts.length===1?o.ts[0]:null,talhoes:o.ts.filter(Boolean),areaAeg:[...o.areas].join(" + "),areasAeg:[...o.areas],area:0,cultura:C.cultura,
          roms:o.roms.map(r=>({numero:r.numero||"",sacas:+(r.sacas||0).toFixed(2),data:r.data,local:r.silo})),prods:[],ok:true})}
    }
    // área da colheita = área do plantio das mesmas áreas do Aegro (ou o talhão inteiro)
    const areaDe={}; for(const A of ativs) for(const l of A.linhas) if(l.atot>0) areaDe[l.area]=l.atot;
    for(const x of itens) if(x.tipo==="colheita"){x.area=n3((x.areasAeg||[]).reduce((s,a)=>s+(areaDe[a]||0),0))||null}
    itens.sort((a,b)=>String(a.data).localeCompare(String(b.data)));
    return itens;
  }

  /* ---------- produtos do Aegro → produtos do estoque ---------- */
  const LIXO=new Set(["herbicida","fungicida","inseticida","adjuvante","fertilizante","foliar","semente","ste","sc","gl","bd","lt","lts","l","kg","cs","ec","sc","sl","wg","wp","fs","sc","pro","tsi","de","da","do","e","fert","a"]);
  const toks=s=>sem(s).replace(/[^a-z0-9]+/g," ").split(" ").filter(w=>w&&!LIXO.has(w));
  const GEN=new Set(["glifosato","milho","soja","feijao","trigo","aveia","cevada","ureia","oleo","fertilizante","adubo","boro","cobre","zinco","natural","super","plus","max","gold","top","ipro","pro3","pro4","tsi","trat","poncho","bag","kit"]);
  function sugere(nome){
    if(/\bsalva\b|propria/.test(sem(nome))) return null; // semente salva / própria não vem do estoque
    const es=typeof estoque!=="undefined"?estoque:[]; const t=toks(nome); if(!t.length) return null;
    let best=null,bs=0;
    for(const e of es){const u=toks(e.comercial); if(!u.length) continue;
      const com=u.filter(w=>t.includes(w)).length; if(!com) continue;
      let s=com/Math.max(u.length,1)+com/t.length; if(u[0]===t[0]&&!GEN.has(t[0])) s+=.6; if(sem(e.comercial)===sem(nome)) s+=3;
      if(com===1&&GEN.has(u.find(w=>t.includes(w)))) s-=1; // só uma palavra genérica em comum (glifosato, milho, soja…) não basta
      if(s>bs){bs=s; best=e}}
    return bs>=1.1?best:null;
  }
  const alvoDe=nome=>{const k=sem(nome); const v=st.map[k]; if(v==="__solto") return null; if(v) return (estoque||[]).find(e=>e.id===v)||null; return null};
  function prodsDoItem(x){
    return x.prods.map(p=>{const e=alvoDe(p.aeg); const nome=e?e.comercial:p.aeg;
      const o={nome,unidade:p.un,dose:x.area>0?+(p.q/x.area).toFixed(6):null}; if(e) o.produtoId=e.id;
      if(e&&ehEmb(e)){ // semente por embalagem: "20 un" de "(200K)" = 20 sacos de 200 mil
        const m=p.aeg.match(/\((\d+)\s*K\)/i), cont=m?Number(m[1])*1000:null;
        if(p.uq==="un"&&cont){const g=gruposEmb(e).find(g=>g.m.cont===cont); if(g){o.embs=[{k:g.k,q:p.q,tipo:g.m.tipo,cont:g.m.cont,med:g.m.med||"sem"}]; o.unidade="sem/ha"; o.dose=x.area>0?Math.round(p.q*cont/x.area):null}}
        else if(p.uq==="kg") o.unidade="kg/ha"}
      return o});
  }
  const unOk=(e,un)=>!e||ehEmb(e)||FATOR[e.unidade]?.[un]!=null;

  /* ---------- o que já está no app ---------- */
  const diasEntre=(a,b)=>Math.abs((Date.parse(a)-Date.parse(b))/864e5);
  function jaNoApp(x){
    if((registros||[]).some(r=>r.id===x.id)) return {imp:true};
    const ts=x.talhoes||(x.talhao?[x.talhao]:[]); const nomes=new Set(prodsDoItem(x).map(p=>p.produtoId||sem(p.nome)));
    for(const r of registros||[]){ if(r.tipo==="chuva"||!r.data||diasEntre(r.data,x.data)>3) continue;
      if(!(r.talhoes||[]).some(t=>ts.includes(t))) continue;
      if(x.tipo==="colheita"||x.tipo==="plantio"){ if(r.tipo===x.tipo) return {r}; continue}
      const rp=(r.campos?.produtos||[]).map(p=>p.produtoId||sem(p.nome));
      if(!nomes.size&&!rp.length&&r.tipo===x.tipo) return {r};
      if(rp.some(n=>nomes.has(n))) return {r};
    }
    return null;
  }

  /* ---------- gravar ---------- */
  function docDe(x){
    const ps=prodsDoItem(x), ts=x.talhoes?.length?x.talhoes:(x.talhao?[x.talhao]:[]);
    const areas={}; if(ts.length===1&&x.area>0) areas[ts[0]]=x.area; else for(const t of ts) areas[t]=haDe(t);
    const campos={}; if(x.cultura) campos.cultura=x.cultura;
    if(x.tipo==="plantio"){if(x.cultivar) campos.cultivar=x.cultivar; const pl=pltDaCultura(x.cultura); if(pl) campos.plantadeira=pl.nome}
    if(x.tipo==="mecanizacao"&&x.implemento) campos.implemento=x.implemento;
    const d={data:x.data,tipo:x.tipo,talhoes:ts,areas,campos,descricao:[x.obs,`Importado do Aegro: ${x.safra} · ${x.cod==="colheita"?"registros de colheita":"atividade "+x.cod}${x.areaAeg?" ("+x.areaAeg+")":""}`].filter(Boolean).join("\n"),
      nome:x.op,situacao:"executada",origem:"aegro",aegro:{safra:x.safra,cod:x.cod,area:x.areaAeg||""},criadoEm:new Date().toISOString(),fotos:[]};
    if(x.dataFim) d.dataFim=x.dataFim;
    if(ps.length&&TIPOS[x.tipo]?.prods){custoAnterior={}; const c=custosDoRegistro(ps,Object.values(areas).reduce((s,v)=>s+v,0),espDe(d));
      d.campos.produtos=c.ps; d.custoHa=c.custoHa; d.custoTotal=c.custoTotal; d.semCusto=c.semCusto; if(c.custoHaLiq!=null){d.custoHaLiq=c.custoHaLiq; d.custoTotalLiq=c.custoTotalLiq}}
    if(x.tipo==="colheita"){d.romaneios=typeof romOrdData==='function'?romOrdData(x.roms):x.roms; d.foraSaldo=true; d.divisao={}}
    return d;
  }
  async function lancar(btn){
    const sel=st.itens.filter(x=>x.ok&&x.talhoesOk);
    if(!sel.length) return;
    if(!btn.dataset.armed){btn.dataset.armed="1"; btn.textContent=`Confirmar: lançar ${sel.length} atividade${sel.length>1?"s":""}`; setTimeout(()=>{if(btn.isConnected&&btn.dataset.armed){delete btn.dataset.armed; render()}},5000); return}
    btn.disabled=true; let n=0;
    try{
      await db.collection("config").doc("aegro").set({map:{...mapSalvo,...st.map},atualizadoEm:new Date().toISOString()},{merge:true});
      for(const x of sel){btn.textContent=`Lançando ${++n} de ${sel.length}…`; await col.doc(x.id).set(docDe(x))}
      const tira=new Set(sel.filter(x=>x.tiraAnot).flatMap(x=>(x.anot||[]).map(a=>a.id)));
      if(tira.size&&rotItens) await db.collection("config").doc("rotacao").set({itens:rotItens.filter(a=>!tira.has(a.id))},{merge:true});
      window.ponte?.aviso?.(`${sel.length} atividade${sel.length>1?"s":""} do Aegro lançada${sel.length>1?"s":""} no Histórico.`,true);
      fechar();
    }catch(e){console.error(e); btn.disabled=false; btn.textContent="Falhou. Tente de novo"; delete btn.dataset.armed}
  }

  /* ---------- tela ---------- */
  const TL={plantio:"Plantio",aplicacao:"Aplicação",adubacao:"Adubação",mecanizacao:"Mecanização",colheita:"Colheita"};
  function abrir(){
    let el=$("#ag-tela"); if(!el){el=document.createElement("div"); el.id="ag-tela"; el.className="ct-tela ag-tela"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); document.body.appendChild(el)}
    el.hidden=false; document.body.classList.add("ct-aberto"); st=null; render(); el.scrollTop=0;
    db.collection("config").doc("aegro").get().then(s=>{mapSalvo=(s.exists?s.data().map:null)||{}}).catch(()=>{});
    db.collection("config").doc("rotacao").get().then(s=>{rotItens=(s.exists?s.data().itens:null)||[]}).catch(()=>{rotItens=[]});
  }
  function fechar(){const el=$("#ag-tela"); if(el) el.hidden=true; document.body.classList.remove("ct-aberto"); st=null}
  async function lerArquivos(files){
    const ativs=[],colhs=[],ruins=[];
    for(const f of files){try{const wb=XLSX.read(await f.arrayBuffer(),{type:"array",cellDates:true}); const rows=lerPlanilha(wb);
      const a=lerAtividades(rows,f.name); if(a&&a.linhas.length){ativs.push(a); continue}
      const c=lerColheitas(rows,f.name); if(c&&c.roms.length){colhs.push(c); continue}
      ruins.push(f.name)}catch(e){console.error(e); ruins.push(f.name)}}
    const itens=montar(ativs,colhs), map={};
    for(const x of itens) for(const p of x.prods){const k=sem(p.aeg); if(k in map) continue;
      if(mapSalvo[k]&&(mapSalvo[k]==="__solto"||(estoque||[]).some(e=>e.id===mapSalvo[k]))) map[k]=mapSalvo[k];
      else {const e=sugere(p.aeg); map[k]=e?e.id:"__solto"}}
    st={itens,map,ruins,arquivos:files.length,abertos:new Set()};
    for(const x of itens){x.talhoesOk=!!(x.talhao||(x.talhoes||[]).length); const j=jaNoApp(x); x.ja=j; if(j||!x.talhoesOk) x.ok=false
      // safra anotada à mão no Histórico da área (mesmo talhão, safra e cultura): oferece trocar pelo lançamento
      if(x.tipo==="plantio"&&x.talhao){const sy=safraDe(x.data);
        const soma=itens.filter(y=>y.tipo==="plantio"&&y.talhao===x.talhao&&safraDe(y.data)===sy&&sem(y.cultura)===sem(x.cultura)).reduce((s,y)=>s+(y.area||0),0);
        const perto=a=>!(a.area>0)||Math.abs(a.area-x.area)<=1.5||Math.abs(a.area-soma)<=1.5; // outra lavoura da mesma cultura no talhão (ex.: área arrendada) fica
        x.anot=(rotItens||[]).filter(a=>a.talhao===x.talhao&&Number(a.safra)===sy&&sem(a.cultura)===sem(x.cultura)&&perto(a)); x.tiraAnot=x.anot.length>0}}
    render();
  }
  function render(){
    const el=$("#ag-tela"); if(!el) return;
    if(!st){el.innerHTML=`<div class="ct-bar"><button type="button" class="btn ghost" id="ag-volta">‹ Voltar</button><span class="ct-bar-t">Importar atividades do Aegro</span></div>
      <div class="ct-corpo"><div class="sub ag-ini">
        <p>Escolha as planilhas que o Aegro exportou de cada safra: <b>Atividades…</b> (realizações de atividades) e, se quiser a produção, <b>Registros de colheita…</b>. Pode escolher várias de uma vez.</p>
        <label class="btn ag-esc">Escolher planilhas do Aegro<input type="file" id="ag-in" accept=".xlsx,.xls" multiple hidden></label>
        <p class="note">Nada é lançado antes da conferência. As atividades entram como executadas e baixam o estoque; o que já estiver no app vem desmarcado. Colheitas entram com os romaneios (para a produtividade), mas não mexem no saldo de grãos.</p>
      </div></div>`;
      $("#ag-volta").onclick=fechar; $("#ag-in").onchange=e=>{const fs=[...e.target.files]; if(fs.length){el.querySelector(".ag-ini").insertAdjacentHTML("beforeend",`<p class="note">Lendo ${fs.length} planilha${fs.length>1?"s":""}…</p>`); lerArquivos(fs)}};
      return}
    const its=st.itens, sel=its.filter(x=>x.ok), ks=Object.keys(st.map);
    const nomesAeg=new Map(); for(const x of its) for(const p of x.prods){const k=sem(p.aeg); const o=nomesAeg.get(k)||{nome:p.aeg,un:new Set(),q:0,n:0}; o.un.add(p.un); if(x.ok){o.q+=p.q; o.n++} nomesAeg.set(k,o)}
    const esOpts=[...(estoque||[])].sort((a,b)=>a.comercial.localeCompare(b.comercial,"pt"));
    const semLig=ks.filter(k=>st.map[k]==="__solto").length;
    const porSafra=new Map(); for(const x of its){if(!porSafra.has(x.safra)) porSafra.set(x.safra,[]); porSafra.get(x.safra).push(x)}
    const prodTxtX=x=>prodsDoItem(x).map(p=>{const e=p.produtoId?(estoque||[]).find(y=>y.id===p.produtoId):null; const ruim=e&&!unOk(e,p.unidade);
      return `<span class="ag-p${p.produtoId?"":" solto"}${ruim?" ruim":""}">${esc(p.nome)} <small>${p.embs?esc(p.embs.map(y=>numEmb(y.q)+" "+(y.tipo==="bag"?"bags":"sacos")).join(" + ")):p.dose!=null?numDose(p.dose)+" "+esc(p.unidade):""}</small></span>`}).join("");
    el.innerHTML=`<div class="ct-bar"><button type="button" class="btn ghost" id="ag-volta">‹ Voltar</button><span class="ct-bar-t">Importar atividades do Aegro</span></div>
    <div class="ct-corpo">
      <div class="ag-res"><b>${its.length}</b> atividades lidas de ${st.arquivos} planilha${st.arquivos>1?"s":""} · <b>${sel.length}</b> marcadas para lançar · ${its.filter(x=>x.ja).length} já estão no app${st.ruins.length?` · <span class="ag-aviso">não li: ${esc(st.ruins.join(", "))}</span>`:""}</div>
      <details class="sub ag-map"${semLig?" open":""}><summary><b>Produtos do Aegro → produtos do estoque</b> <small>${ks.length} produtos${semLig?` · ${semLig} sem ligação (não baixam do estoque)`:""}</small></summary>
        <p class="note">Confira a ligação de cada produto. "Não controlar" lança com o nome do Aegro, sem baixar do estoque (água, açúcar, semente salva…). A escolha fica guardada para a próxima importação.</p>
        <div class="ag-ml">${(st.ordem??=[...nomesAeg.keys()].sort((a,b)=>((st.map[a]==="__solto")===(st.map[b]==="__solto")?0:st.map[a]==="__solto"?-1:1)||nomesAeg.get(a).nome.localeCompare(nomesAeg.get(b).nome,"pt"))).filter(k=>nomesAeg.has(k)).map(k=>[k,nomesAeg.get(k)]).map(([k,o])=>{const v=st.map[k]; const e=esOpts.find(y=>y.id===v); const ruim=e&&[...o.un].some(u=>!unOk(e,u));
          return `<label class="ag-mr${v==="__solto"?" solto":""}${ruim?" ruim":""}"><span><b>${esc(o.nome)}</b><small>${[...o.un].map(esc).join(", ")}${o.n?` · usado em ${o.n} atividade${o.n>1?"s":""}`:""}${ruim?` · ⚠️ a unidade não converte para "${esc(e.unidade)}" do estoque`:""}</small></span>
            <select data-agk="${esc(k)}"><option value="__solto"${v==="__solto"?" selected":""}>— Não controlar no estoque —</option>${esOpts.map(y=>`<option value="${y.id}"${y.id===v?" selected":""}>${esc(y.comercial)} (${esc(y.unidade==="emb"?"embalagem":y.unidade)})</option>`).join("")}</select></label>`}).join("")}</div>
      </details>
      <div class="ag-bts"><button type="button" class="link" data-agall="1">Marcar todas (menos as que já estão no app)</button> <button type="button" class="link" data-agall="0">Desmarcar todas</button></div>
      ${[...porSafra.entries()].map(([sf,xs])=>`<details class="sub ag-sf" open><summary><b>${esc(sf)}</b> <small>${xs.filter(x=>x.ok).length} de ${xs.length} marcadas</small></summary>
        <div class="ag-l">${xs.map(x=>`<div class="ag-it${x.ok?"":" off"}${x.ja?" ja":""}">
          <input type="checkbox" data-agok="${x.id}"${x.ok?" checked":""}${x.talhoesOk?"":" disabled"} aria-label="Lançar ${esc(x.op)} ${brDate(x.data)}">
          <div class="ag-c"><div class="ag-t"><b>${brDate(x.data)}${x.dataFim?" a "+brDate(x.dataFim):""}</b> · <select class="ag-tp" data-agtp="${x.id}">${Object.entries(TL).map(([k,l])=>`<option value="${k}"${k===x.tipo?" selected":""}>${l}</option>`).join("")}</select> <span>${esc(x.op)}</span></div>
            <small>${x.talhoesOk?esc((x.talhoes?.length?x.talhoes:[x.talhao]).join(", ")):`<span class="ag-aviso">talhão não reconhecido: ${esc(x.areaAeg)}</span>`}${x.area>0?` · ${num(x.area)} ha`:""}${x.areaAeg?` <i>(${esc(x.areaAeg)})</i>`:""}${x.cultura?` · ${esc(x.cultura)}`:""}${x.cultivar?` · ${esc(x.cultivar)}`:""}</small>
            ${x.prods.length?`<div class="ag-ps">${prodTxtX(x)}</div>`:""}
            ${x.roms?`<small>${x.roms.length} romaneio${x.roms.length>1?"s":""} · ${num(x.roms.reduce((s,r)=>s+r.sacas,0))} sc${x.area>0?` · ${num(Math.round(x.roms.reduce((s,r)=>s+r.sacas,0)/x.area*10)/10)} sc/ha`:""} · não mexe no saldo de grãos</small>`:""}
            ${x.anot?.length?`<label class="ag-anot"><input type="checkbox" data-aganot="${x.id}"${x.tiraAnot?" checked":""}> Apagar a anotação feita à mão no Histórico da área: ${x.anot.map(a=>esc([a.cultura,a.cultivar,a.area?num(a.area)+" ha":"",a.prod?num(a.prod)+" sc/ha":""].filter(Boolean).join(" · "))).join("; ")} <small>(fica só este lançamento; a produtividade passa a vir dos romaneios)</small></label>`:""}
            ${x.ja?`<small class="ag-ja">${x.ja.imp?"Já importada antes":`Parece já estar no app: ${esc(TIPOS[x.ja.r.tipo]?.label||x.ja.r.tipo)} de ${brDate(x.ja.r.data)}${x.ja.r.nome?" · "+esc(x.ja.r.nome):""}`}</small>`:""}
          </div></div>`).join("")}</div></details>`).join("")}
      <div class="ag-fim"><button type="button" class="btn" id="ag-lancar"${sel.length?"":" disabled"}>Lançar ${sel.length} atividade${sel.length===1?"":"s"}</button>
        <p class="note">Entram como executadas, com a data do Aegro, e baixam do estoque com o custo médio de cada produto. Para desfazer, cada lançamento pode ser excluído no Histórico (vai para a Lixeira).</p></div>
    </div>`;
    $("#ag-volta").onclick=fechar;
    el.querySelectorAll("[data-agk]").forEach(s=>s.onchange=()=>{st.map[s.dataset.agk]=s.value; for(const x of st.itens){const j=jaNoApp(x); x.ja=j} keep(render)});
    el.querySelectorAll("[data-agok]").forEach(c=>c.onchange=()=>{const x=st.itens.find(y=>y.id===c.dataset.agok); x.ok=c.checked; keep(render)});
    el.querySelectorAll("[data-aganot]").forEach(c=>c.onchange=()=>{const x=st.itens.find(y=>y.id===c.dataset.aganot); x.tiraAnot=c.checked});
    el.querySelectorAll("[data-agtp]").forEach(s=>s.onchange=()=>{const x=st.itens.find(y=>y.id===s.dataset.agtp); x.tipo=s.value; keep(render)});
    el.querySelectorAll("[data-agall]").forEach(b=>b.onclick=()=>{const on=b.dataset.agall==="1"; for(const x of st.itens) x.ok=on&&!x.ja&&x.talhoesOk; keep(render)});
    $("#ag-lancar").onclick=e=>lancar(e.currentTarget);
  }
  const keep=fn=>{const el=$("#ag-tela"), y=el?.scrollTop||0, abertos=[...(el?.querySelectorAll("details")||[])].map(d=>d.open); fn(); if(el){el.scrollTop=y; el.querySelectorAll("details").forEach((d,i)=>{if(abertos[i]!=null) d.open=abertos[i]})}};

  // botão no Histórico
  function poeBotao(){const h=document.querySelector("#view-historico h2"); if(!h||$("#ag-abrir")) return;
    h.insertAdjacentHTML("afterend",`<div class="ag-entra"><button type="button" class="btn ghost" id="ag-abrir">📥 Importar atividades do Aegro</button></div>`);
    $("#ag-abrir").onclick=abrir}
  poeBotao();
  /* v160: conserta os tratamentos de semente importados antes desta versão, que ficaram com a área = peso da semente
     (ex.: 7.020 "ha" no Talhão 4). Área volta a ser a do talhão; a quantidade total e o custo continuam os mesmos. Roda uma vez por aparelho e só mexe no que ainda está errado. */
  function consertaAreas(){
    if(typeof registros==="undefined"||!registros.length||typeof db==="undefined"||!db||consertaAreas.feito) return;
    consertaAreas.feito=true;
    for(const r of registros){
      if(r.origem!=="aegro"||!r.areas) continue;
      const ruins=Object.entries(r.areas).filter(([t,a])=>{const h=haDe(t); return h>0&&+a>h*3});
      if(!ruins.length) continue;
      const velha=Object.values(r.areas).reduce((s,a)=>s+(+a||0),0), areas={...r.areas}; for(const [t] of ruins) areas[t]=haDe(t);
      const nova=Object.values(areas).reduce((s,a)=>s+(+a||0),0); if(!(nova>0)) continue; const f=velha/nova;
      const ps=(r.campos?.produtos||[]).map(p=>({...p,...(p.dose!=null?{dose:+(p.dose*f).toFixed(6)}:{}),...(p.custoHa!=null?{custoHa:+(p.custoHa*f).toFixed(2)}:{})}));
      const {id,...doc}=r; doc.areas=areas; doc.campos={...r.campos,produtos:ps};
      if(r.custoHa!=null) doc.custoHa=+(r.custoHa*f).toFixed(2); if(r.custoHaLiq!=null) doc.custoHaLiq=+(r.custoHaLiq*f).toFixed(2);
      db.collection("registros").doc(id).set(doc).catch(()=>{});
    }
  }
  setTimeout(function tenta(){ if(typeof registros!=="undefined"&&registros.length&&typeof db!=="undefined"&&db) consertaAreas(); else setTimeout(tenta,3000) },8000);
  /* v162: fabricante e observações do patrimônio, tirados das telas "Editar máquina" do Aegro (pasta "Nome Patrimonios").
     Só preenche o que está vazio e marca o documento (patAegro) para não repetir — o que a pessoa apagar depois fica apagado. */
  const PAT={
    maquinas:{
      "pat_mq_bazuca-carreta-estacionaria":{fab:"Masal",obs:"Carreta usada e reformada"},
      "pat_mq_bazuca-tanker-6000-jan":{fab:"Jan"},
      "pat_mq_carroceria-basculante-guerra":{fab:"Guerra",obs:"Placa QHD5165"},
      "pat_mq_case-farmal-80":{fab:"Case IH",obs:"Comprado na Bugio Tratores"},
      "pat_mq_case-maxxum-165":{fab:"Case IH",obs:"Comprado na Bugio Tratores"},
      "pat_mq_distribuidor-centrifugo-duplo-stara":{fab:"Stara",obs:"Comprado na Piazza Comércio de Tratores"},
      "pat_mq_escarificador-stara-asa-laser-7-hastes":{fab:"Stara"},
      "pat_mq_guindaste-veicular-tka":{fab:"TKA"},
      "pat_mq_lancer-5000-jan-calcareadeira":{fab:"Jan"},
      "pat_mq_mercedes-benz-1218-caminhao-muke":{fab:"Mercedes-Benz",obs:"Placa BMF6062"},
      "pat_mq_mercedes-benz-1938-frontal":{fab:"Mercedes-Benz",obs:"Placa MBY2A87"},
      "pat_mq_motosserra-rogerio":{fab:"Stihl"},
      "pat_mq_nxr-125-bros-es":{fab:"Honda",obs:"Placa MGT7390"},
      "pat_mq_plantadeira-john-deere-1113":{fab:"John Deere"},
      "pat_mq_plataforma-de-milho":{fab:"GTS do Brasil",obs:"Plataforma para colheitadeira de milho. Modelo Produtiva IS 1145, série Prime com BO e CD"},
      "pat_mq_pre-limpeza-selecionador-tratador-de-semente":{fab:"Agrofior"},
      "pat_mq_pulverizador-4730":{fab:"John Deere"},
      "pat_mq_ranger-xl-cs4-22c":{fab:"Ford",obs:"Placa RAH9C73"},
      "pat_mq_retroescavadeira-jcb-3c":{fab:"JCB"},
      "pat_mq_rocadeira-hidraulica":{fab:"Baldan"},
      "pat_mq_rocadeira-sede":{fab:"Stihl"},
      "pat_mq_semeadeira-select-29-kuhn":{fab:"Kuhn"},
      "pat_mq_soprador-stihl":{fab:"Stihl"},
      "pat_mq_sts-9470":{fab:"John Deere",obs:"Acompanha plataforma de corte 622 (R$ 56.268,00, já incluída no valor)"},
      "pat_mq_tanque-arrasto-3000-lts":{fab:"Jacto"},
      "pat_mq_tratador-de-sementes":{fab:"Grazmec"},
      "pat_mq_tritton-jan-2300":{fab:"Jan"}},
    benfeitorias:{
      "pat_bf_balanca-bovina":{obs:"Marca Beltrão (D. Bernardino Balanças). Capacidade 2.000 kg, cabeçote mecânico"}}
  };
  function completaPatrimonio(){
    if(completaPatrimonio.feito) return; completaPatrimonio.feito=true;
    for(const [col,lst] of [["maquinas",maquinas],["benfeitorias",benf]]) for(const x of lst){
      const p=PAT[col][x.id]; if(!p||x.patAegro) continue;
      const mud={patAegro:true};
      if(p.fab&&!String(x.fabricante||"").trim()) mud.fabricante=p.fab;
      if(p.obs&&!String(x.obs||"").trim()) mud.obs=p.obs;
      db.collection(col).doc(x.id).set(mud,{merge:true}).catch(()=>{});
    }
  }
  setTimeout(function tentaP(){ if(typeof maquinas!=="undefined"&&maquinas.length&&typeof benf!=="undefined"&&benf.length&&typeof db!=="undefined"&&db) completaPatrimonio(); else setTimeout(tentaP,3000) },9000);
  /* v164: a anotação do Luis (Histórico da área) é a mestra; o Aegro só completa com as atividades. Acerta uma vez (marca
     config/aegro.ajusteAnot) os plantios/colheitas importados da safra 25/26 pelo que ele anotou e confirmou: variedade com o nome
     curto, replantes do T3 (54 ha Titanium + 8,5 ha Zeus) e do T4 (50 ha), áreas e datas da anotação, e as sacas que faltam nos
     romaneios do Aegro entram num romaneio "Ajuste pela anotação" (a colheita do Aegro já é foraSaldo). Trigo do T2: plantio 05/07/2025. */
  const AJ={
    aeg_280eor:{cv:""}, aeg_1h2hwb2:{data:"2026-01-07"},
    aeg_3b4brr:{cv:"Zeus",area:37.1}, aeg_jjrega:{area:37.1,sc:1841},
    aeg_ijt5jj:{cv:"CD 1303"}, aeg_19x2n3y:{cv:"Zeus"},
    aeg_15flrln:{cv:"Neo 510"}, aeg_41i9y1:{cv:"Zeus (replante)"}, aeg_7elxks:{cv:"Titanium (replante)",area:54}, aeg_jjregc:{area:62.5,sc:4349},
    aeg_14b8jq3:{cv:"Titanium"}, aeg_6a8pp8:{cv:"Titanium (replante)"}, aeg_jjregd:{data:"2026-04-11",fim:"2026-04-15",sc:3412},
    aeg_1enkw07:{cv:"Agroceres 8707"}, aeg_1fry3vs:{cv:"Agroeste 1757"}
  };
  function ajustaAnot(){
    if(ajustaAnot.feito) return; ajustaAnot.feito=true;
    if(cfgExtra.aegro?.ajusteAnot) return;
    let n=0;
    for(const [id,a] of Object.entries(AJ)){
      const r=registros.find(x=>x.id===id); if(!r) continue;
      const t=(r.talhoes||[])[0], m={};
      if(a.cv!=null) m.campos={...(r.campos||{}),cultivar:a.cv};
      if(a.data) m.data=a.data; if(a.fim) m.dataFim=a.fim;
      if(a.area&&t){m.areas={...(r.areas||{}),[t]:a.area};
        const tot=Object.values(m.areas).reduce((s,v)=>s+(+v||0),0);
        if(r.custoHa!=null) m.custoTotal=+(r.custoHa*tot).toFixed(2); if(r.custoHaLiq!=null) m.custoTotalLiq=+(r.custoHaLiq*tot).toFixed(2)}
      if(a.sc){const rs=(r.romaneios||[]).filter(x=>!x.ajusteAnot), tem=rs.reduce((s,x)=>s+(+x.sacas||0),0), f=+(a.sc-tem).toFixed(2);
        if(f>0.5) m.romaneios=[...rs,{numero:"Ajuste pela anotação",sacas:f,data:a.fim||m.data||r.data,local:"",ajusteAnot:true,obs:"Sacas que faltavam nos romaneios do Aegro (produção anotada: "+a.sc+" sc)"}]}
      if(Object.keys(m).length){db.collection("registros").doc(id).set(m,{merge:true}).catch(()=>{}); n++}
    }
    // anotações: trigo do T2 plantado em 05/07/2025; soja do T4 colhida de 11 a 15/04/2026 (estava 15/05)
    const AN={rmxgcigik:x=>x.plantio==="2025-05-07"?{plantio:"2025-07-05",safra:2025,epoca:"inverno"}:null,
              rmxgfmb9k:x=>x.colheita==="2026-05-15"?{colheita:"2026-04-15"}:null};
    const rc=window.rotConfig?.(); let mud=false;
    const its=(rc?.itens||[]).map(x=>{const f=AN[x.id]&&AN[x.id](x); if(f){mud=true; return {...x,...f}} return x});
    if(mud) db.collection("config").doc("rotacao").set({itens:its}).catch(()=>{});
    db.collection("config").doc("aegro").set({ajusteAnot:new Date().toISOString()},{merge:true}).catch(()=>{});
    if(n&&window.ponte?.aviso) ponte.aviso("Lavouras do Aegro acertadas pelas suas anotações ("+n+")",true);
  }
  setTimeout(function tentaA(){ if(typeof registros!=="undefined"&&registros.length&&typeof db!=="undefined"&&db&&cfgExtra.aegro!==undefined&&window.rotConfig?.()) ajustaAnot(); else setTimeout(tentaA,3000) },10000);
  /* v165: manutenções repetidas que o Luis confirmou (15/12/2026). Uma vez (config/aegro.manutRep): apaga (vai para a Lixeira) a cópia
     da revisão da Bugiu no Case 165 e a do Evaldo no Mercedes 1938 que ficaram presas a contas já apagadas, e junta a troca de bicos
     do Pulverizador lançada à mão (10/08/2024) na manutenção da NF 23334 do Casarão (07/08/2024): a descrição e o horímetro passam
     para a da nota, e a lançada à mão sai. */
  function manutRep(){
    if(manutRep.feito) return; manutRep.feito=true;
    if(cfgExtra.aegro?.manutRep) return;
    const tem=id=>manut.some(m=>m.id===id), del=[];
    for(const id of ["iJxO713QZkRH1cgFl5nn","r9bdqwKZrWv2GteAM0RV"]) if(tem(id)) del.push(id);
    const mao=manut.find(m=>m.id==="0yfgHzHOkgfTGBcqpkql"), nota=manut.find(m=>m.id==="uEZqfBlRNM2Bi7sCJBMU");
    if(mao&&nota){
      const mud={descricao:"NF 23334 — Casarão · "+(mao.descricao||"").trim()};
      if(mao.horimetro!=null&&nota.horimetro==null) mud.horimetro=mao.horimetro;
      db.collection("manutencoes").doc(nota.id).set(mud,{merge:true}).catch(()=>{}); del.push(mao.id)}
    for(const id of del) db.collection("manutencoes").doc(id).delete().catch(()=>{});
    // revisão da Bugiu (NF 19800/19801): R$ 7.794,07 do Case 165 + R$ 5.150,82 do Farmal 80 — cada trator com a sua parte
    const ps=(window.finLig?.lanc?.()||[]).filter(l=>l.grupo==="mxf3h5my9kv4n");
    if(ps.length&&window.finCriaServicos){
      const its=(ps[0].itens||[]).map(i=>/farmal/i.test(i.desc||"")&&!i.maquinaId?{...i,maquinaId:"pat_mq_case-farmal-80"}:i);
      for(const l of ps) db.collection("fin_lanc").doc(l.id).set({itens:its},{merge:true}).catch(()=>{});
      window.finCriaServicos(its,{data:"2026-10-09",fornecedor:ps[0].pessoa||"Bugiu Tratores LTDA",nf:ps[0].nf||"19800/19801",chave:ps[0].chave||"",finId:"mxf3h5my9kv4n",catConta:ps[0].categoria||"manutencao",maquinaId:ps[0].maquinaId}).catch(()=>{});
    }
    db.collection("config").doc("aegro").set({manutRep:new Date().toISOString()},{merge:true}).catch(()=>{});
    if(del.length&&window.ponte?.aviso) ponte.aviso("Manutenções repetidas tiradas ("+del.length+") — estão na Lixeira",true);
  }
  setTimeout(function tentaM(){ if(typeof manut!=="undefined"&&manut.length&&typeof db!=="undefined"&&db&&cfgExtra.aegro!==undefined&&window.finLig?.pronto?.()) manutRep(); else setTimeout(tentaM,3000) },11000);
  window.aegroAtividades={abrir,montar,lerAtividades,lerColheitas,sugere};
})();
