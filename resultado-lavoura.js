/* Diário da Lavoura — Resultado da lavoura (v115): o ciclo inteiro de uma cultura, do manejo antes do plantio à venda,
   sem cortar pela safra do calendário (cevada plantada em junho e colhida em novembro fica inteira).
   Lavoura = plantios executados da mesma cultura e da mesma safra do plantio (safraReg). Para cada uma:
   - atividades: lançamentos executados nos talhões dela, da cultura dela (culturaReg), do início (campos.inicio ou 1º plantio) ao fim
     (última colheita que fecha os plantios, ou "Lavoura encerrada em"; sem fim = até hoje); lançamento sem cultura no período entra
     dividido entre as lavouras que estavam no talhão;
   - insumos = custo gravado em cada atividade (dose × área × custo do produto, com desconto do contrato quando houver);
   - diretos = contas a pagar do Financeiro com esta cultura (ou com o talhão marcado) no período, mais os impostos retidos nas vendas dela;
   - gerais = contas sem cultura nem talhão: cada uma é espalhada pelos 365 dias da safra dela e a lavoura fica com os dias em que
     ocupou a terra × a área dela ÷ a área da propriedade (o arrendamento pago em sacas entra igual, pelo preço médio da venda);
   - produção = romaneios das colheitas (parte da Lavoura, dos funcionários e o que foi guardado no galpão);
   - receita = vendas da Lavoura desta cultura depois da 1ª colheita (até a colheita da próxima lavoura da mesma cultura);
     o que ainda está no depósito aparece à parte, pelo preço médio das vendas.
   Abre em tela cheia (#rlv-tela) com "Imprimir / PDF". Entradas: Resultado da safra (caixa #rlv-box) e Histórico da área (rotacao.js). */
(function(){
  const nk=c=>String(c||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().trim();
  const exec=r=>!ehProg(r);
  const tem=(r,t)=>(r.talhoes||[]).includes(t);
  const DIA=864e5, dIso=s=>new Date(s+"T12:00:00").getTime();
  const dias=(a,b)=>Math.round((dIso(b)-dIso(a))/DIA);
  const areaT=(r,t)=>Number(r.areas?.[t])||haDe(t);
  const sfReg=r=>typeof safraReg==="function"?safraReg(r):safraDe(r.data);
  const cuReg=r=>typeof culturaReg==="function"?culturaReg(r):r.campos?.cultura;
  const areaProp=()=>TALHOES.reduce((a,t)=>a+(Number(t.ha)||0),0);
  const brC=v=>typeof brlC==="function"?brlC(v):brl(v);

  // o lançamento é desta lavoura (variedade) no talhão? (ciclo.js: área + cultura + data, ou a lavoura escolhida no Lançar)
  const daLav=(r,t,L)=>{if(!L.pai||!window.ciParteDe) return true; const k=window.ciParteDe(r,t); return k===null||k.some(id=>L.psIds.has(id))};
  const kLav=(r,t,L)=>L.pai&&window.ciParteDe?window.ciParteDe(r,t):undefined;
  /* ---------- as lavouras ---------- */
  function lista(){
    const g=new Map();
    for(const p of registros) if(p.tipo==="plantio"&&exec(p)&&p.campos?.cultura){
      const k=nk(p.campos.cultura)+"|"+sfReg(p);
      (g.get(k)||g.set(k,{cultura:normCult(p.campos.cultura),sy:sfReg(p),ps:[]}).get(k)).ps.push(p);
    }
    // v166: mesma cultura na mesma safra = lavouras separadas quando o plantio vem mais de 60 dias depois do 1º do grupo
    // ou depois de uma colheita dessa cultura nos talhões (ex.: feijão das águas e feijão de fevereiro no Talhão 1) — igual ao Histórico da área
    let ls=[];
    for(const G of g.values()){
      const ps=G.ps.sort((a,b)=>a.data.localeCompare(b.data)); let cur=null;
      for(const p of ps){
        if(cur&&((Date.parse(p.data)-Date.parse(cur.ps[0].data))/864e5>60||registros.some(c=>c.tipo==="colheita"&&exec(c)&&c.data>=cur.ps[0].data&&c.data<p.data&&(p.talhoes||[]).some(t=>tem(c,t))&&(!c.campos?.cultura||nk(c.campos.cultura)===nk(G.cultura))))) cur=null;
        if(!cur){cur={cultura:G.cultura,sy:G.sy,ps:[],n:ls.filter(x=>x.cultura===G.cultura&&x.sy===G.sy).length}; ls.push(cur)}
        cur.ps.push(p)}
    }
    // v127: cultura com mais de uma variedade na mesma safra → cada variedade é uma lavoura (Soja Neo 510 · Soja BMX Titanium);
    // a lavoura da cultura inteira ("todas as variedades") continua, para o resultado junto
    for(const G of [...ls]){const cvs=[...new Set(G.ps.map(p=>nk(p.campos?.cultivar)))]; if(cvs.length<2) continue;
      G.subs=cvs.map(cv=>({cultura:G.cultura,sy:G.sy,cv,cultivar:G.ps.find(p=>nk(p.campos?.cultivar)===cv)?.campos?.cultivar||"",ps:G.ps.filter(p=>nk(p.campos?.cultivar)===cv),pai:G}));
      ls.push(...G.subs)}
    for(const L of ls){
      L.ps.sort((a,b)=>a.data.localeCompare(b.data));
      L.talhoes=[...new Set(L.ps.flatMap(p=>p.talhoes||[]))];
      L.areaT={}; for(const p of L.ps) for(const t of p.talhoes||[]) L.areaT[t]=Math.min(haDe(t)||Infinity,(L.areaT[t]||0)+areaT(p,t));
      L.area=Object.values(L.areaT).reduce((a,b)=>a+b,0);
      L.plantio=L.ps[0].data;
      L.inicio=L.ps.reduce((m,p)=>{const i=p.campos?.inicio&&p.campos.inicio<p.data?p.campos.inicio:p.data; return i<m?i:m},L.plantio);
      L.cultivares=[...new Set(L.ps.map(p=>p.campos?.cultivar).filter(Boolean))];
      L.id=nk(L.cultura)+"_"+L.sy+((L.pai||L).n?"_"+(L.pai||L).ps[0].data.replace(/-/g,""):"")+(L.pai?"_"+(L.cv||"sem").replace(/[^a-z0-9]+/g,"-"):"");
      L.psIds=new Set(L.ps.map(p=>p.id));
      L.nome=L.pai?`${L.cultura} ${L.cultivar||"(sem variedade)"} · ${num(L.area)} ha do ${L.talhoes.join(" e ")}`:L.subs?`${L.cultura} (todas as variedades)`:L.cultura;
    }
    // colheitas e fim: colheita da mesma cultura (ou sem cultura) nos talhões, depois do plantio e antes da próxima lavoura da mesma cultura
    for(const L of ls){
      const B=L.pai||L, prox=ls.filter(M=>!M.pai&&M!==B&&nk(M.cultura)===nk(L.cultura)&&M.plantio>B.plantio).sort((a,b)=>a.plantio.localeCompare(b.plantio))[0];
      L.cols=registros.filter(r=>r.tipo==="colheita"&&exec(r)&&r.data>=L.plantio&&(!prox||r.data<prox.plantio)&&L.talhoes.some(t=>tem(r,t)&&daLav(r,t,L))&&(!r.campos?.cultura||nk(r.campos.cultura)===nk(L.cultura))).sort((a,b)=>a.data.localeCompare(b.data));
      const enc=L.ps.map(p=>p.campos?.encerrada).filter(Boolean).sort().pop();
      L.fim=L.cols.length?L.cols[L.cols.length-1].data:enc||null;
      L.colhida=L.cols.length>0; L.encerrada=!L.colhida&&!!enc;
      L.prox=prox||null;
    }
    // até quando ocupou a terra (para o rateio dos custos gerais): colheita/encerramento; cobertura sem colheita termina
    // no plantio seguinte de outra cultura nos mesmos talhões; sem fim = até hoje
    const COB=/aveia|nabo|braqui|brachi|centeio|ervilhaca|crotal|milheto|mourisco|tremo|azevem|cobertura/;
    for(const L of ls){
      let f=L.fim;
      if(!f&&COB.test(nk(L.cultura))){const q=ls.filter(M=>M!==L&&!M.pai&&nk(M.cultura)!==nk(L.cultura)&&M.plantio>L.plantio&&M.talhoes.some(t=>L.talhoes.includes(t))).map(M=>M.inicio).sort()[0]; if(q) f=q}
      L.ocupaAte=f||todayISO();
    }
    const base=ls.filter(M=>!M.pai).sort((a,b)=>b.plantio.localeCompare(a.plantio));
    return base.flatMap(M=>M.subs?[M,...M.subs.sort((a,b)=>b.area-a.area)]:[M]);
  }

  /* ---------- o resultado de uma lavoura ---------- */
  function calcula(L){
    const todas=lista(), hoje=todayISO(), fim=L.fim||hoje, ini=L.inicio, kc=nk(L.cultura);
    const ls=todas.filter(M=>!M.subs), meus=L.subs||[L]; // rateio: cada variedade conta uma vez
    const outras=ls.filter(M=>!meus.some(x=>x.id===M.id));
    // atividades
    const ativ=[];
    for(const r of registros){
      if(r.tipo==="chuva"||!exec(r)||r.data<ini||r.data>fim) continue;
      if(r.tipo==="colheita") continue; // colheitas vêm de L.cols
      const ts=(r.talhoes||[]).filter(t=>L.talhoes.includes(t)&&daLav(r,t,L)); if(!ts.length) continue;
      const c=nk(cuReg(r));
      let fr=1, obs="";
      if(c&&c!==kc) continue;
      const dela=L.pai&&ts.some(t=>{const k=kLav(r,t,L); return Array.isArray(k)&&k.length});
      if(!c&&!dela){ // sem cultura: divide entre as lavouras que estavam no talhão nessa data
        const n=1+outras.filter(M=>!(L.pai&&M.pai===L.pai)&&ts.some(t=>M.talhoes.includes(t))&&M.inicio<=r.data&&(!M.fim||M.fim>=r.data)).length;
        fr=1/n; if(n>1) obs=`sem cultura informada: dividido entre ${n} lavouras`;
      }
      const ch=window.corr?.ha(r)||0; // calcário/gesso: vai para os custos gerais, dividido em safras
      const v=ts.reduce((a,t)=>a+Math.max(0,(Number(r.custoHaLiq??r.custoHa)||0)-ch)*Math.min(areaT(r,t),L.areaT[t]||areaT(r,t)),0)*fr;
      if(ch>0.004) obs=[obs,`sem a correção de solo (${brl(ch)}/ha), que entra nos custos gerais`].filter(Boolean).join(" · ");
      ativ.push({r,ts,v,obs,fr});
    }
    for(const r of L.cols) ativ.push({r,ts:(r.talhoes||[]).filter(t=>L.talhoes.includes(t)),v:(r.talhoes||[]).filter(t=>L.talhoes.includes(t)).reduce((a,t)=>a+(Number(r.custoHaLiq??r.custoHa)||0)*areaT(r,t),0),obs:""});
    ativ.sort((a,b)=>a.r.data.localeCompare(b.r.data));
    const ins=ativ.reduce((a,x)=>a+x.v,0);

    // produção
    let sc=0, scLav=0, scFunc=0, kgGalpao=0; const porTit={};
    for(const c of L.cols){
      const at=Object.values(c.areas||{}).reduce((a,b)=>a+(Number(b)||0),0)||1, aqui=(c.talhoes||[]).filter(t=>L.talhoes.includes(t)).reduce((a,t)=>a+areaT(c,t),0), fr=Math.min(1,aqui/at)||1;
      const d=divisaoDe(c);
      for(const rm of c.romaneios||[]){const s=(Number(rm.sacas)||0)*fr; sc+=s;
        if(rm.estoque){kgGalpao+=Number(rm.kg)>0&&rm.un==="kg"?Number(rm.kg)*fr:s*60; scLav+=s; porTit.lavoura=(porTit.lavoura||0)+s; continue}
        for(const [t,p] of Object.entries(d)) if(p){const q=s*p/100; porTit[t]=(porTit[t]||0)+q; if(t==="lavoura") scLav+=q; else scFunc+=q}}
    }
    // vendas (só da Lavoura) da 1ª colheita até a colheita da próxima lavoura da mesma cultura
    const c1=L.cols[0]?.data, ate=L.prox?.cols?.[0]?.data||L.prox?.plantio||null;
    const vendasTodas=(typeof graos!=="undefined"?graos:[]).filter(m=>m.tipo==="venda"&&nk(m.cultura)===kc&&c1&&m.data>=c1&&(!ate||m.data<ate));
    const vendas=vendasTodas.filter(m=>(m.titular||"lavoura")==="lavoura");
    const vSc0=vendas.reduce((a,m)=>a+m.sacas,0), vVal0=vendas.reduce((a,m)=>a+(Number(m.valorTotal)||0),0), vComValor=vendas.filter(m=>Number(m.valorTotal)>0);
    const preco=vComValor.length?vComValor.reduce((a,m)=>a+Number(m.valorTotal),0)/vComValor.reduce((a,m)=>a+m.sacas,0):null;
    const arrSc0=(typeof graos!=="undefined"?graos:[]).filter(m=>m.tipo==="arrendamento"&&nk(m.cultura)===kc&&c1&&m.data>=c1&&(!ate||m.data<ate)).reduce((a,m)=>a+m.sacas,0);
    const scGalpao=kgGalpao/60;
    // variedade: fica com a parte das vendas da cultura pela produção dela (antes da colheita, pela área)
    let parte=1;
    if(L.pai){const P=calcProd(L.pai), M=calcProd(L); parte=P>0?M/P:(L.pai.area?L.area/L.pai.area:1)}
    const vSc=vSc0*parte, vVal=vVal0*parte, arrSc=arrSc0*parte;
    const resta=Math.max(0,scLav-scGalpao-vSc-arrSc);

    // Financeiro
    const F=window.finApi, dir=[], ger=[];
    let dirT=0, gerT=0;
    const totA=areaProp()||L.area||1, diasL=Math.max(1,dias(ini,fim)+1);
    const vendaIds=new Set(vendasTodas.map(m=>m.id));
    /* rateio total: os custos gerais de cada safra (julho a junho) são divididos entre TODAS as lavouras que ocuparam terra
       naquela safra, pela área × dias de cada uma dentro da safra (terra parada é absorvida pelas lavouras) */
    const haDias=(M,sy)=>{const a=`${sy}-07-01`, b=`${sy+1}-06-30`, i0=M.inicio>a?M.inicio:a, f=M.ocupaAte, i1=f<b?f:b; return i1>=i0?(dias(i0,i1)+1)*(M.area||0):0};
    const meuHD={}, totHD={}, semRegHD={};
    const parteGeral=(v,d)=>{const sy=safraDe(d);
      if(totHD[sy]==null){
        // antes do 1º registro de lavoura no app não se sabe o que estava plantado: conta a propriedade toda ocupada nesse pedaço da safra
        const a0=`${sy}-07-01`, ap=ls.reduce((m,M)=>M.inicio<m?M.inicio:m,"9999"), semReg=ap>a0?Math.min(365,dias(a0,ap))*(areaProp()||0):0;
        totHD[sy]=ls.reduce((a,M)=>a+haDias(M,sy),0)+semReg; meuHD[sy]=meus.reduce((a,M)=>a+haDias(M,sy),0); semRegHD[sy]=semReg}
      return totHD[sy]>0?v*meuHD[sy]/totHD[sy]:0};
    const corrReg=(window.corr?.lista().length||0)>0;
    // calcário/gesso aplicado (qualquer talhão): custo geral da propriedade, 1/N em cada safra a partir da aplicação
    if(window.corr){const N=window.corr.n(); for(const c of window.corr.lista()) for(let k=0;k<N;k++){const p=parteGeral(c.tot/N,`${c.sy0+k}-07-01`); if(p>0.005){ger.push({corr:c,d:c.r.data,v:p,tot:c.tot,corrK:k+1,corrN:N,sy:c.sy0+k}); gerT+=p}}}
    if(F){
      for(const l of F.lanc()){
        if(l.natureza!=="pagar") continue;
        const d=l.competencia||l.vencimento; if(!d) continue;
        const pp=F.papel(l.categoria); if(!["custo","financ"].includes(pp)) continue;
        let v=Number(F.vp(l))||0; if(pp==="financ") v=Number(F.jurosDe(l))||0; if(!(v>0)) continue;
        const org=String(l.origem||"");
        if(org.startsWith("nfv|")){ // imposto retido numa venda de grãos
          const ch=org.slice(4); if(vendaIds.has("nfv_"+ch)){const q=v*parte; dir.push({l,d,v:q,como:"retido na venda"+(parte<1?` (parte desta variedade: ${num(parte*100)}%)`:"")}); dirT+=q} continue}
        if(l.categoria==="corretivos"){ // calcário/gesso comprado: geral, dividido em N safras (só se não houver aplicação lançada)
          if(!corrReg){const N=window.corr?.n()||1, s0=safraDe(d); for(let k=0;k<N;k++){const p=parteGeral(v/N,`${s0+k}-07-01`); if(p>0.005){ger.push({l,d,v:p,tot:v,corrK:k+1,corrN:N}); gerT+=p}}}
          continue}
        if(F.insumo(l.categoria)&&ins>0) continue; // insumos já estão nas atividades
        const c=nk(l.cultura), ts=(l.talhoes||[]);
        if(c){ if(c===kc&&d>=ini&&(!ate||d<ate)&&(l.safra==null||l.safra===""||+l.safra===L.sy||d<=fim)){const fa=L.pai&&L.pai.area?L.area/L.pai.area:1, q=v*fa; dir.push({l,d,v:q,como:"cultura marcada"+(fa<1?` (pela área: ${num(fa*100)}%)`:"")}); dirT+=q} continue }
        if(ts.length){const tl=ts.filter(t=>L.talhoes.includes(t)); if(tl.length&&d>=ini&&d<=fim){const a=ts.reduce((x,t)=>x+haDe(t),0)||1, p=v*tl.reduce((x,t)=>x+(L.areaT[t]||0),0)/a; dir.push({l,d,v:p,como:"talhão marcado"}); dirT+=p} continue}
        const p=parteGeral(v,d); if(p>0.005){ger.push({l,d,v:p,tot:v}); gerT+=p}
      }
    }
    // arrendamento pago em sacas (Grãos), pelo preço médio das vendas da cultura dele
    const precoDe=cu=>{const v=(typeof graos!=="undefined"?graos:[]).filter(m=>m.tipo==="venda"&&nk(m.cultura)===nk(cu)&&Number(m.valorTotal)>0); const s=v.reduce((a,m)=>a+m.sacas,0); return s?v.reduce((a,m)=>a+Number(m.valorTotal),0)/s:null};
    const temArrDin=ger.some(g=>g.l?.categoria==="arrendamento");
    if(!temArrDin) for(const m of (typeof graos!=="undefined"?graos:[])) if(m.tipo==="arrendamento"){const pr=precoDe(m.cultura); if(!pr) continue;
      const p=parteGeral(m.sacas*pr,m.data); if(p>0.005){ger.push({arr:m,d:m.data,v:p,tot:m.sacas*pr}); gerT+=p}}
    ger.sort((a,b)=>b.v-a.v); dir.sort((a,b)=>a.d.localeCompare(b.d));

    const custo=ins+dirT+gerT;
    const safras=Object.keys(totHD).filter(y=>totHD[y]>0).map(y=>({sy:+y,meu:meuHD[y],tot:totHD[y],sem:semRegHD[y],pct:meuHD[y]/totHD[y]})).sort((a,b)=>a.sy-b.sy);
    return {safras,L,ini,fim,diasL,totA,ativ,ins,dir,dirT,ger,gerT,custo,sc,scLav,scFunc,porTit,scGalpao,kgGalpao,vendas,vSc,vVal,preco,arrSc,resta,parte,emAndamento:!L.fim};
  }
  // sacas colhidas (romaneios) da lavoura, pela área dela em cada colheita
  function calcProd(L){let sc=0; for(const c of L.cols||[]){const at=Object.values(c.areas||{}).reduce((a,b)=>a+(Number(b)||0),0)||1, aqui=(c.talhoes||[]).filter(t=>L.talhoes.includes(t)).reduce((a,t)=>a+areaT(c,t),0), fr=Math.min(1,aqui/at)||1;
    for(const rm of c.romaneios||[]) sc+=(Number(rm.sacas)||0)*fr} return sc}


  /* ---------- notas dos produtos usados (v170) ----------
     Para cada produto aplicado nas atividades da lavoura, o que saiu do estoque vai primeiro para as entradas mais antigas (PEPS,
     como no Relatório do contrato); a parte desta lavoura = área dela no lançamento ÷ área do lançamento. Cada entrada leva à nota
     (chave, conta do Financeiro, NF + fornecedor) e a nota às parcelas: paga, em aberto, retirada já paga ou sem conta. */
  const nfD=v=>String(v||"").replace(/\D/g,"").replace(/^0+/,"");
  const f1=v=>nk(v).split(/\s+/)[0]||"";
  function pepsProd(e){ // Map registroId → [{i, q, v}]
    const out=new Map(), add=(id,o)=>{if(!out.has(id)) out.set(id,[]); out.get(id).push(o)};
    const ents=(e.entradas||[]).map((x,i)=>({x,i})), nomeL=String(e.comercial||"").toLowerCase();
    const usa=p=>p.produtoId===e.id||(!p.produtoId&&String(p.nome||"").toLowerCase()===nomeL);
    const saidas=[];
    if(ehEmb(e)){ // semente por embalagem: pelo valor gravado no lançamento, das compras mais antigas para as novas
      const fila=ents.filter(o=>Number(o.x.valorTotal)>0&&Number(o.x.quantidade)>0).map(o=>({...o,r:Number(o.x.valorTotal),d:o.x.data||""})).sort((a,b)=>a.d.localeCompare(b.d)||a.i-b.i);
      for(const r of registros){ if(ehProg(r)) continue;
        for(const p of r.campos?.produtos||[]) if(usa(p)){const v=(Number(p.custoHa)||0)*areaTotal(r); if(v>0) saidas.push({d:r.data,v,r})}}
      saidas.sort((a,b)=>a.d.localeCompare(b.d)); let j=0;
      for(const s of saidas){let f=s.v; while(f>0.005&&j<fila.length){const o=fila[j], t=Math.min(o.r,f); o.r-=t; f-=t; add(s.r.id,{i:o.i,q:null,v:t}); if(o.r<=0.005) j++}}
      return out}
    const fila=ents.filter(o=>Number(o.x.quantidade)>0).map(o=>({...o,q:Number(o.x.quantidade),d:o.x.data||""})).sort((a,b)=>a.d.localeCompare(b.d)||a.i-b.i);
    for(const r of registros){ if(ehProg(r)) continue;
      for(const p of r.campos?.produtos||[]) if(usa(p)){const d=typeof p.dose==="number"?p.dose:parseNum(p.dose), f=FATOR[e.unidade]?.[p.unidade]; if(f!=null&&d>0) saidas.push({d:r.data,q:d*f*areaTotal(r),r})}}
    for(const o of ents) if(Number(o.x.quantidade)<0) saidas.push({d:o.x.data||"",q:-Number(o.x.quantidade)});
    saidas.sort((a,b)=>a.d.localeCompare(b.d)); let j=0;
    for(const s of saidas){let f=s.q; while(f>1e-9&&j<fila.length){const o=fila[j], t=Math.min(o.q,f); o.q-=t; f-=t;
      if(s.r) add(s.r.id,{i:o.i,q:t,v:(Number(o.x.valorTotal)||0)/(Number(o.x.quantidade)||1)*t}); if(o.q<=1e-9) j++}}
    return out}
  const chaveNota=x=>x.chave?"c|"+x.chave:x.finId?"f|"+x.finId:x.nf?"n|"+(nfD(x.nf)||nk(x.nf))+"|"+f1(x.origem):"o|"+nk(x.origem)+"|"+(x.data||"");
  function contasDaNota(x){
    const F=window.finLig; if(!F) return [];
    const ls=F.lanc().filter(l=>l.natureza==="pagar"&&!l.saldoContrato);
    let cs=ls.filter(l=>(x.finId&&(l.id===x.finId||l.grupo===x.finId))||(x.chave&&l.chave===x.chave)||(x.nf&&l.nf&&f1(l.pessoa)===f1(x.origem)&&(nfD(x.nf)?nfD(l.nf)===nfD(x.nf):nk(l.nf)===nk(x.nf))));
    const ids=new Set(cs.map(l=>l.id));
    for(const c of [...cs]) for(const o of ls) if(!ids.has(o.id)&&((c.grupo&&o.grupo===c.grupo)||(c.chave&&o.chave===c.chave))){ids.add(o.id); cs.push(o)}
    return cs.sort((a,b)=>String(a.vencimento||"").localeCompare(String(b.vencimento||"")))}
  function notas(x){
    const L=x.L, N=new Map(), porId=new Map(estoque.map(e=>[e.id,e])), peps=new Map();
    let semNota=0, semEst=new Set();
    for(const a of x.ativ){const r=a.r; if(r.tipo==="colheita") continue;
      const at=areaTotal(r)||1, frac=Math.min(1,a.ts.reduce((s,t)=>s+Math.min(areaT(r,t),L.areaT[t]||areaT(r,t)),0)/at)*(a.fr??1);
      for(const p of r.campos?.produtos||[]){
        const e=p.produtoId?porId.get(p.produtoId):estoque.find(z=>String(z.comercial||"").toLowerCase()===String(p.nome||"").toLowerCase());
        if(!e){if(p.nome) semEst.add(p.nome); continue}
        if(!peps.has(e.id)) peps.set(e.id,pepsProd(e));
        for(const u of peps.get(e.id).get(r.id)||[]){
          const en=e.entradas[u.i], v=u.v*frac, q=u.q!=null?u.q*frac:null;
          if(!(Number(en.valorTotal)>0)){semNota+=0; continue}
          const k=chaveNota(en);
          if(!N.has(k)) N.set(k,{k,x:en,prods:new Map(),usado:0});
          const n=N.get(k); n.usado+=v;
          const pr=n.prods.get(e.id)||{nome:e.comercial,un:ehEmb(e)?"":e.unidade,q:0,v:0}; if(q!=null) pr.q+=q; pr.v+=v; n.prods.set(e.id,pr);
        }
      }
    }
    // valor da nota inteira (todas as entradas com a mesma chave) e as contas
    const totEnt=new Map(); for(const e of estoque) for(const en of e.entradas||[]) if(Number(en.valorTotal)>0){const k=chaveNota(en); totEnt.set(k,(totEnt.get(k)||0)+Number(en.valorTotal))}
    const F=window.finApi, hoje=todayISO();
    const lista=[...N.values()].filter(n=>n.usado>0.005).map(n=>{
      const cs=contasDaNota(n.x), ab=cs.filter(l=>l.status!=="pago");
      const valor=cs.length?cs.reduce((s,l)=>s+(Number(l.valor)||0),0):(totEnt.get(n.k)||0);
      const vAb=ab.reduce((s,l)=>s+(Number(l.valor)||0),0), vAbLiq=ab.reduce((s,l)=>s+(Number(F?.vp?.(l)??l.valor)||0),0);
      let sit, cls;
      if(!cs.length){ if(n.x.retirada){sit=`Retirada já paga no contrato${n.x.contrato?" "+F_ctr(n.x.contrato):""}`; cls="ok"} else {sit="Sem conta no Financeiro"; cls="sem"} }
      else if(ab.length){const v1=ab[0].vencimento; sit=`Em aberto · vence ${brDate(v1)}${v1&&v1<hoje?" (vencida)":""}${ab.length>1?` · ${ab.length} parcelas`:""}`; cls="ab"}
      else {const pg=cs.map(l=>l.pagoEm).filter(Boolean).sort().pop(); sit=cs.some(l=>l.quitGraos)?"Paga com grãos":cs.every(l=>l.semCaixa&&l.retirada)?`Já paga no contrato${n.x.contrato?" "+F_ctr(n.x.contrato):""}`:`Paga${pg?" em "+brDate(pg):""}`; cls="ok"}
      return {...n,cs,ab,valor,vAb,vAbLiq,sit,cls,venc:ab[0]?.vencimento||"",forn:n.x.origem||cs[0]?.pessoa||"",nf:n.x.nf||cs[0]?.nf||"",ctr:n.x.contrato||cs[0]?.contrato||"",data:n.x.data||cs[0]?.competencia||""};
    });
    const ordem={ab:0,sem:1,ok:2};
    lista.sort((a,b)=>ordem[a.cls]-ordem[b.cls]||(a.cls==="ab"?a.venc.localeCompare(b.venc)||a.data.localeCompare(b.data):b.data.localeCompare(a.data)));
    return {lista,semEst:[...semEst]};
  }
  const F_ctr=c=>window.finApi?.ctrTxt?window.finApi.ctrTxt(c):c;

  /* ---------- tela ---------- */
  let aberto=null, verTudo={};
  const row=(t,sub,v,v2,cls,attr)=>`<div class="rlv-l${cls?" "+cls:""}"${attr||""}><div class="rlv-t">${t}${sub?`<small>${sub}</small>`:""}</div><div class="rlv-v">${v}${v2?`<small>${v2}</small>`:""}</div></div>`;
  const card=(l,v,sub,cls)=>`<div class="rlv-k${cls?" "+cls:""}"><small>${l}</small><b>${v}</b>${sub?`<span>${sub}</span>`:""}</div>`;
  function html(x){
    const {L}=x, a=L.area||1, rec=x.vVal, res=rec-x.custo, est=x.preco&&x.resta>0.05?x.resta*x.preco:0;
    const tipoN=r=>TIPOS[r.tipo]?.label||r.tipo;
    const prodTxt=r=>(r.campos?.produtos||[]).filter(p=>p.nome).map(p=>`${esc(p.nome)}${p.dose!=null&&p.dose!==""?` ${num(Number(p.dose))} ${esc(p.unidade||"")}`:""}`).join(" + ");
    // fotos do lançamento, anexos e papéis dos romaneios
    const anxDe=r=>{const l=[...(r.fotos||[]).map((id,i)=>({id,tipo:"foto",nome:`foto-${i+1}.jpg`})),...(r.anexos||[]),...(r.romaneios||[]).flatMap(x=>x.anexos||[])]; return l.length&&window.anxLinks?`<span class="rlv-anx">${window.anxLinks(l,"Foto")}</span>`:""};
    const linhaAtiv=({r,ts,v,obs})=>row(`${brDate(r.data)} · ${esc(tipoN(r))}${r.campos?.alvo?` — ${esc(r.campos.alvo)}`:""}`,[prodTxt(r),esc(ts.join(", ")),obs?`<i>${esc(obs)}</i>`:"",anxDe(r)].filter(Boolean).join("<br>"),v>0?brl(v):"–",v>0?`${brl(v/a)}/ha`:"","",` data-rlreg="${r.id}"`);
    const sfs=[]; for(let y=safraDe(L.inicio||L.plantio); y<=safraDe(L.fim||todayISO()); y++) sfs.push(y);
    const docs=window.docDaLavoura?window.docDaLavoura(L.cultura,sfs,L.talhoes):[];
    const nAnxAt=x.ativ.filter(({r})=>(r.fotos||[]).length||(r.anexos||[]).length||(r.romaneios||[]).some(m=>(m.anexos||[]).length)).length;
    const nGer=verTudo[L.id]?x.ger.length:8;
    const titTxt=Object.entries(x.porTit).filter(([,v])=>v>0.005).map(([t,v])=>`${esc(titNome(t))} ${num(v)} sc`).join(" · ");
    return `<div class="rlv-bar"><button type="button" class="btn ghost" id="rlv-volta">‹ Voltar</button><span class="rlv-bar-t">Resultado da lavoura</span><button type="button" class="btn" id="rlv-print">🖨 Imprimir / PDF</button></div>
    <div class="rlv-corpo">
      <h2>${esc(L.pai?L.nome:L.cultura)}${!L.pai&&L.cultivares.length?` <small>${esc(L.cultivares.join(", "))}</small>`:""}</h2>
      <p class="note">${esc(L.talhoes.map(t=>`${t} (${num(L.areaT[t])} ha)`).join(" · "))} · ${num(L.area)} ha · safra do plantio ${safraLab(L.sy)}<br>
        ${L.inicio<L.plantio?`Início do manejo ${brDate(L.inicio)} · `:""}plantio ${brDate(L.plantio)} · ${L.colhida?`colheita até ${brDate(L.fim)}`:L.encerrada?`encerrada em ${brDate(L.fim)}`:"ainda no campo"} · ${x.diasL} dias</p>
      ${x.emAndamento?`<p class="falta">Lavoura ainda no campo: os números vão mudar até a colheita e a venda.</p>`:""}
      <div class="rlv-ks">
        ${card("Custo total",brC(x.custo),`${brl(x.custo/a)}/ha`)}
        ${card("Receita (vendido)",rec?brC(rec):"–",rec?`${brl(rec/a)}/ha · ${num(x.vSc)} sc a ${brl(x.preco||0)}`:"nenhuma venda lançada")}
        ${card("Resultado",brC(res),`${brl(res/a)}/ha${rec?` · ${num(res/rec*100)}% da receita`:""}`,res<0?"neg":"pos")}
        ${card("Produção",`${num(x.sc)} sc`,`${num(x.sc/a)} sc/ha`)}
        ${x.preco?card("Custo em sacas",`${num(x.custo/a/x.preco)} sc/ha`,`ponto de equilíbrio a ${brl(x.preco)}/sc`):""}
      </div>
      ${est?`<p class="note rlv-est">Ainda no depósito, da parte da Lavoura: <b>${num(x.resta)} sc</b> ≈ ${brC(est)} pelo preço médio. Com elas, o resultado seria <b>${brC(res+est)}</b> (${brl((res+est)/a)}/ha).</p>`:""}

      <h3>Custos</h3>
      <div class="rlv-ls">
        ${row("Insumos das atividades","sementes, adubos, defensivos (o que foi aplicado)",brC(x.ins),`${brl(x.ins/a)}/ha · ${x.custo?num(x.ins/x.custo*100):0}%`)}
        ${row("Custos diretos","contas do Financeiro com esta cultura ou talhão, impostos das vendas",brC(x.dirT),`${brl(x.dirT/a)}/ha · ${x.custo?num(x.dirT/x.custo*100):0}%`)}
        ${row("Custos gerais rateados",x.safras.map(z=>`${num(z.pct*100)}% da safra ${safraLab(z.sy)}`).join(" · ")||"pela área × dias de cada lavoura na safra",brC(x.gerT),`${brl(x.gerT/a)}/ha · ${x.custo?num(x.gerT/x.custo*100):0}%`)}
        ${row("<b>Total</b>","",`<b>${brC(x.custo)}</b>`,`${brl(x.custo/a)}/ha`,"tot")}
      </div>


      ${(()=>{const nn=notas(x), ls=nn.lista; if(!ls.length&&!nn.semEst.length) return "";
        const ab=ls.filter(n=>n.cls==="ab"), sem=ls.filter(n=>n.cls==="sem"), ok=ls.filter(n=>n.cls==="ok");
        const sm=(l,f)=>l.reduce((s,n)=>s+f(n),0), vAb=sm(ab,n=>n.vAb), vAbL=sm(ab,n=>n.vAbLiq), venc1=ab.map(n=>n.venc).filter(Boolean).sort()[0];
        const usado=sm(ls,n=>n.usado);
        const lin=n=>row(`${/^compra antiga$/i.test(n.forn)?"Compra antiga (ajuste do estoque)":esc(n.forn||"Sem fornecedor")} · ${n.nf?"NF "+esc(n.nf):"sem NF"}${n.ctr?` · ${esc(F_ctr(n.ctr))}`:""}`,
          [`<span class="rlv-ns rlv-ns-${n.cls}">${esc(n.sit)}</span>${n.data?` · compra de ${brDate(n.data)}`:""}`,
           esc([...n.prods.values()].filter(p=>p.v>=0.5).map(p=>`${p.nome}${p.q?` ${num(Math.round(p.q*100)/100)} ${p.un}`:""} (${brl(p.v)})`).join(" · ")),
           n.x.chave?`<button type="button" class="link" data-danfe="${esc(n.x.chave)}">DANFE</button>`:""].filter(Boolean).join("<br>"),
          brl(n.usado),`nota de ${brl(n.valor)}${n.cls==="ab"&&Math.abs(n.vAbLiq-n.vAb)>0.5?`<br>a pagar ${brl(n.vAbLiq)} com desconto`:""}`,"",n.cs[0]?` data-rlfin="${n.ab[0]?.id||n.cs[0].id}"`:"");
        return `<h3>Notas dos produtos usados <small>${ls.length} nota${ls.length===1?"":"s"} · ${brC(usado)} usados nesta lavoura</small></h3>
        <div class="rlv-ks">
          ${card("Notas em aberto",brC(vAb),ab.length?`${ab.length} nota${ab.length===1?"":"s"}${venc1?` · 1º vencimento ${brDate(venc1)}`:""}${Math.abs(vAbL-vAb)>0.5?` · ${brC(vAbL)} com desconto`:""} · ${brC(sm(ab,n=>n.usado))} usados nesta lavoura`:"nenhuma",ab.length?"neg":"")}
          ${card("Notas pagas",ok.length?brC(sm(ok,n=>n.valor)):"–",ok.length?`${ok.length} nota${ok.length===1?"":"s"} · ${brC(sm(ok,n=>n.usado))} usados nesta lavoura`:"nenhuma","pos")}
          ${sem.length?card("Sem conta no Financeiro",brC(sm(sem,n=>n.valor)),`${sem.length} nota${sem.length===1?"":"s"} ou ajuste${sem.length===1?"":"s"} do estoque`,""):""}
        </div>
        <p class="note">Notas de compra dos produtos aplicados nesta lavoura. À direita, em cima, quanto da nota foi usado aqui; embaixo, o valor da nota inteira (parte dela pode ter ido para outras lavouras ou ainda estar no galpão). Os produtos saem das compras mais antigas primeiro. Toque na nota para abrir a conta.</p>
        <div class="rlv-ls">${ls.map(lin).join("")}</div>
        ${nn.semEst.length?`<p class="note">Produtos aplicados que não estão ligados ao estoque (sem nota): ${esc(nn.semEst.join(", "))}.</p>`:""}`})()}

      <h3>Produção e vendas</h3>
      <div class="rlv-ls">
        ${row("Colhido",`${L.cols.length} colheita${L.cols.length===1?"":"s"}${titTxt?" · "+titTxt:""}`,`${num(x.sc)} sc`,`${num(x.sc/a)} sc/ha`)}
        ${x.scFunc>0.005?row("Parte dos funcionários","não é receita da Lavoura",`${num(x.scFunc)} sc`,""):""}
        ${x.kgGalpao>0?row("Guardado no galpão","semente própria, vai para o estoque pelo custo",`${num(x.kgGalpao)} kg`,`${num(x.scGalpao)} sc`):""}
        ${x.arrSc>0?row("Pago de arrendamento em sacas","",`${num(x.arrSc)} sc`,""):""}
        ${x.parte<1?`<p class="note">A venda é da ${esc(L.cultura)} toda; esta variedade fica com ${num(x.parte*100)}% (${x.sc>0?"pela produção":"pela área, até a colheita"}).</p>`:""}${row("Vendido pela Lavoura",x.vendas.map(m=>`${brDate(m.data)}: ${num(m.sacas)} sc${m.local?" em "+esc(m.local):""}${Number(m.valorTotal)>0?` a ${brl(m.valorTotal/m.sacas)}`:" sem valor"}${m.contrato?` · ${esc(m.contrato)}`:""}`).join("<br>"),`${num(x.vSc)} sc`,brC(x.vVal))}
        ${x.resta>0.05?row("Ainda no depósito (Lavoura)","",`${num(x.resta)} sc`,est?"≈ "+brC(est):""):""}
      </div>

      <h3>📎 Documentos da lavoura <small>${docs.length}${nAnxAt?` · e ${nAnxAt} atividade${nAnxAt===1?"":"s"} com foto ou arquivo (na lista de atividades)`:""}</small></h3>
      ${docs.length?`<div class="rlv-ls">${docs.map(d=>row(esc(d.titulo),[esc([window.docTipoNome(d.tipo),d.safra?"safra "+safraLab(d.safra):"",(d.talhoes||[]).join(", "),d.data?brDate(d.data):""].filter(Boolean).join(" · ")),d.obs?`<i>${esc(d.obs)}</i>`:"",window.anxLinks?`<span class="rlv-anx">${window.anxLinks(d.anexos||[],"Foto")}</span>`:""].filter(Boolean).join("<br>"),(d.anexos||[]).length?`📎 ${(d.anexos||[]).length}`:"","")).join("")}</div>`:`<p class="note">Nenhum documento da ${esc(L.cultura)} guardado. Receitas, planejamentos e recomendações: Painel → Documentos (cultura ${esc(L.cultura)}, safra ${sfs.map(safraLab).join(" ou ")}). Papéis de contrato: Financeiro → Resumo → Contratos e pedidos.</p>`}

      <h3>Atividades <small>${x.ativ.length} · insumos ${brC(x.ins)} (${brl(x.ins/a)}/ha)</small></h3>
      <div class="rlv-ls">${x.ativ.map(linhaAtiv).join("")}</div>

      <h3>Custos diretos <small>${x.dir.length}${x.dir.length?" · "+brC(x.dirT):""}</small></h3>
      ${x.dir.length?`<div class="rlv-ls">${x.dir.map(g=>row(`${brDate(g.d)} · ${esc(g.l.descricao||F_cat(g.l.categoria))}`,esc([g.l.pessoa,F_cat(g.l.categoria),g.como].filter(Boolean).join(" · ")),brl(g.v),"",""," data-rlfin=\""+g.l.id+"\"")).join("")}</div>`:`<p class="note">Nenhuma conta do Financeiro com a cultura ${esc(L.cultura)} ou com o talhão marcado neste período. Frete, secagem, mão de obra da colheita etc.: marque a cultura na conta para entrar aqui.</p>`}

      <h3>Custos gerais rateados <small>${x.ger.length}${x.ger.length?" · "+brC(x.gerT):""}</small></h3>
      <p class="note">Contas sem cultura nem talhão (luz, salários, manutenção, juros, arrendamento…). Os custos gerais de cada safra (julho a junho) são divididos entre todas as lavouras que ocuparam terra naquela safra, pela área × dias de cada uma. ${x.safras.map(z=>`Safra ${safraLab(z.sy)}: ${esc(L.cultura)} ocupou ${num(z.meu)} ha·dia de ${num(z.tot)} ha·dia de todas as lavouras = <b>${num(z.pct*100)}%</b> dos custos gerais${z.sem?` (o período da safra antes dos primeiros registros no app conta como a propriedade toda plantada, com as lavouras que não foram lançadas)`:""}.`).join(" ")} Enquanto a safra não termina, essa parte muda a cada plantio e a cada dia das lavouras que ainda estão no campo. Só entra o que já está lançado no Financeiro.</p>
      ${x.ger.length?`<div class="rlv-ls">${x.ger.map((g,i)=>g.corr?row(`${brDate(g.d)} · Correção de solo — ${esc((g.corr.r.talhoes||[]).join(", "))}`,`parte ${g.corrK} de ${g.corrN} (safra ${safraLab(g.sy)}) · aplicação de ${brl(g.tot)}`,brl(g.v),"",i>=nGer?"rlv-oculta":"",` data-rlreg="${g.corr.r.id}"`):g.arr?row(`${brDate(g.d)} · Arrendamento — ${num(g.arr.sacas)} sc de ${esc(g.arr.cultura)}`,`para ${esc(titNome(g.arr.para||"pai"))} · valor pelo preço médio de venda: ${brl(g.tot)}`,brl(g.v),"",i>=nGer?"rlv-oculta":""):row(`${brDate(g.d)} · ${esc(g.l.descricao||F_cat(g.l.categoria))}`,`${esc([g.l.pessoa,F_cat(g.l.categoria)].filter(Boolean).join(" · "))} · conta de ${brl(g.tot)}`,brl(g.v),"",i>=nGer?"rlv-oculta":"",` data-rlfin="${g.l.id}"`)).join("")}</div>
        ${x.ger.length>nGer?`<button type="button" class="link" id="rlv-mais">Mostrar todas (${x.ger.length})</button><span class="rlv-impr-nota">No PDF e na impressão a lista sai completa.</span>`:""}`:""}
      <p class="note rlv-rod">Gerado em ${brDate(todayISO())} pelo Diário da Lavoura.</p>
    </div>`;
  }
  const F_cat=k=>window.finApi?.catNome?.(k)||k||"";
  function abre(id){
    const L=lista().find(x=>x.id===id); if(!L) return;
    aberto=id;
    let el=document.getElementById("rlv-tela");
    if(!el){el=document.createElement("div"); el.id="rlv-tela"; el.className="rlv-tela"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true"); document.body.appendChild(el)}
    el.innerHTML=html(calcula(L)); el.hidden=false; el.scrollTop=0; document.body.classList.add("rlv-aberto");
    el.querySelector("#rlv-volta").onclick=fecha;
    el.querySelector("#rlv-print").onclick=()=>window.print();
    el.querySelectorAll("[data-rlreg]").forEach(d=>{d.classList.add("rlv-click"); d.onclick=ev=>{if(ev.target.closest("[data-anx]")) return; fecha(); editar(d.dataset.rlreg)}});
    el.querySelectorAll("[data-rlfin]").forEach(d=>{d.classList.add("rlv-click"); d.onclick=ev=>{if(ev.target.closest("[data-danfe],[data-anx]")) return; fecha(); window.finApi?.abrir(d.dataset.rlfin)}});
    el.querySelector("#rlv-mais")?.addEventListener("click",()=>{verTudo[id]=true; const y=el.scrollTop; abre(id); el.scrollTop=y});
  }
  function fecha(){aberto=null; const el=document.getElementById("rlv-tela"); if(el) el.hidden=true; document.body.classList.remove("rlv-aberto")}
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&aberto) fecha()});
  window.rlAbre=abre; window.rlLista=lista; window.rlCalcula=calcula;
  // id da lavoura; com a data do plantio, acha a lavoura certa quando a cultura teve mais de uma na safra (v166)
  window.rlIdDe=(cultura,sy,pl)=>{const b=nk(cultura)+"_"+sy; if(!pl) return b;
    const L=lista().find(M=>!M.pai&&M.sy===sy&&nk(M.cultura)===nk(cultura)&&M.ps.some(p=>p.data===pl)); return L?L.id:b};

  /* ---------- caixa no Resultado da safra ---------- */
  function caixa(){
    const v=document.getElementById("view-fin_safra"); if(!v) return;
    let box=document.getElementById("rlv-box");
    if(!box){box=document.createElement("div"); box.id="rlv-box"; box.className="pn-card rlv-box"; const k=document.getElementById("rsf-kpis"); (k?k.parentNode:v).insertBefore(box,k?k.nextSibling:null)}
    const ls=lista();
    box.innerHTML=`<h3>Resultado de cada lavoura <small>do manejo antes do plantio até a venda, sem cortar pela safra</small></h3>
      ${ls.length?`<div class="rlv-lista">${ls.map(L=>`<button type="button" class="rlv-it${L.pai?" rlv-sub":""}" data-rl="${L.id}"><b>${esc(L.pai?"↳ "+L.cultura+" "+(L.cultivar||"(sem variedade)"):L.nome)}</b> <span>${esc(L.talhoes.join(", "))} · ${num(L.area)} ha · plantio ${brDate(L.plantio)}</span><em class="${L.colhida?"ok":L.encerrada?"":"campo"}">${L.colhida?`colhida ${brDate(L.fim)}`:L.encerrada?"encerrada":"no campo"}</em></button>`).join("")}</div>`
        :`<p class="note">Nenhum plantio lançado ainda.</p>`}`;
    box.querySelectorAll("[data-rl]").forEach(b=>b.onclick=()=>abre(b.dataset.rl));
  }
  const agenda=()=>{clearTimeout(agenda.t); agenda.t=setTimeout(()=>{try{if(!document.getElementById("view-fin_safra")?.hidden) caixa(); if(aberto){const el=document.getElementById("rlv-tela"), y=el?.scrollTop||0; abre(aberto); if(el) el.scrollTop=y}}catch(e){console.error(e)}},200)};
  if(typeof show==="function"){const o=show; window.show=show=function(v){const r=o.apply(this,arguments); if(v==="fin_safra") setTimeout(caixa,50); return r}}
  window.rlAgenda=agenda;
  const oLista=renderLista; renderLista=function(){const r=oLista.apply(this,arguments); agenda(); return r};
})();
