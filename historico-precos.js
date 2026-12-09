/* Histórico de preços de cada produto do estoque (v141).
   window.phBloco(e) → <details class="ph"> "📈 Histórico de preços" no cartão do produto (Estoque):
   resumo por safra (menor, maior, médio ponderado pela quantidade), gráfico do preço por unidade ao longo do tempo
   e a lista das compras (data, NF, contrato, quantidade, preço cheio e com o desconto do contrato).
   Só compras de verdade: entradas com valor > 0 (sem saídas, devoluções e colheita própria).
   Semente por embalagem: preço por embalagem (cada tipo de embalagem é uma linha no gráfico). */
(function(){
"use strict";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl=v=>Number(v||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const dt=d=>d?d.split("-").reverse().join("/"):"–";
const num=(v,c=2)=>Number(v||0).toLocaleString("pt-BR",{maximumFractionDigits:c});
const safraDeD=d=>{const y=+d.slice(0,4), m=+d.slice(5,7); return m>=7?y:y-1};
const sfTxt=y=>`${String(y).slice(2)}/${String(y+1).slice(2)}`;
const abertos=new Set();

function compras(e){
  const emb=e.unidade==="emb";
  const pct=x=>{try{return window.finDescContrato?window.finDescContrato(x.contrato||window.finContratoDaChave?.(x.chave),e.classe,e.comercial)||0:0}catch{return 0}};
  return (e.entradas||[]).filter(x=>Number(x.valorTotal)>0&&Number(x.quantidade)>0&&!x.saida&&!x.devolucao&&!x.colheitaId&&x.data)
    .map(x=>{const q=Number(x.quantidade), p=Number(x.valorTotal)/q, d=pct(x);
      const un=emb?(typeof embCurto==="function"&&x.emb?embCurto(x.emb,1).replace(/^1\s+/,""):"embalagem"):e.unidade;
      const serie=emb?un:"";
      return {x,data:x.data,q,p,pl:d>0?p*(1-d):null,d,un,serie,nf:x.nf||"",ctr:x.contrato||window.finContratoDaChave?.(x.chave)||"",forn:x.fornecedor||x.origem||""}})
    .sort((a,b)=>a.data.localeCompare(b.data));
}

function grafico(cs){
  const W=600,H=170,ML=58,MR=12,MT=12,MB=26;
  const t0=Date.parse(cs[0].data), t1=Date.parse(cs[cs.length-1].data), span=Math.max(t1-t0,864e5*20);
  const ps=cs.map(c=>c.p), lo=Math.min(...ps), hi=Math.max(...ps), pad=(hi-lo)*.15||hi*.08||1, y0=Math.max(0,lo-pad), y1=hi+pad;
  const X=t=>ML+(W-ML-MR)*((t-t0)/span), Y=v=>MT+(H-MT-MB)*(1-(v-y0)/(y1-y0));
  const series=[...new Set(cs.map(c=>c.serie))], cores=["#2f6b3a","#b5651d","#3b6ea5","#8e3b8e"];
  let g="";
  for(let i=0;i<=3;i++){const v=y0+(y1-y0)*i/3, y=Y(v); g+=`<line x1="${ML}" x2="${W-MR}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".12"/><text x="${ML-6}" y="${y+4}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".6">${num(v,2)}</text>`}
  // marcas de safra (1º de julho)
  for(let y=+cs[0].data.slice(0,4); y<=+cs[cs.length-1].data.slice(0,4)+1; y++){const t=Date.parse(`${y}-07-01`); if(t>t0&&t<t0+span){const x=X(t); g+=`<line x1="${x}" x2="${x}" y1="${MT}" y2="${H-MB}" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="3 3"/><text x="${x+3}" y="${MT+10}" font-size="10" fill="currentColor" fill-opacity=".55">safra ${sfTxt(y)}</text>`}}
  series.forEach((s,i)=>{const pts=cs.filter(c=>c.serie===s), cor=cores[i%cores.length];
    if(pts.length>1) g+=`<polyline fill="none" stroke="${cor}" stroke-width="2" points="${pts.map(c=>`${X(Date.parse(c.data)).toFixed(1)},${Y(c.p).toFixed(1)}`).join(" ")}"/>`;
    g+=pts.map(c=>`<circle cx="${X(Date.parse(c.data)).toFixed(1)}" cy="${Y(c.p).toFixed(1)}" r="4" fill="${cor}"><title>${dt(c.data)} · ${brl(c.p)}/${esc(c.un)}${c.nf?" · NF "+esc(c.nf):""}</title></circle>`).join("")});
  g+=`<text x="${ML}" y="${H-6}" font-size="11" fill="currentColor" fill-opacity=".6">${dt(cs[0].data)}</text><text x="${W-MR}" y="${H-6}" text-anchor="end" font-size="11" fill="currentColor" fill-opacity=".6">${dt(cs[cs.length-1].data)}</text>`;
  const leg=series.length>1?`<div class="ph-leg">${series.map((s,i)=>`<span><i style="background:${cores[i%cores.length]}"></i>${esc(s)}</span>`).join("")}</div>`:"";
  return `<svg class="ph-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Preço por ${esc(cs[0].un)} ao longo do tempo">${g}</svg>${leg}`;
}

function resumoSafras(cs){
  const m=new Map();
  for(const c of cs){const k=safraDeD(c.data)+"|"+c.serie; if(!m.has(k)) m.set(k,[]); m.get(k).push(c)}
  const linhas=[...m].sort((a,b)=>b[0].localeCompare(a[0])).map(([k,l])=>{const [y,s]=k.split("|"), q=l.reduce((t,c)=>t+c.q,0), v=l.reduce((t,c)=>t+c.p*c.q,0),
    ql=l.filter(c=>c.pl!=null), vl=ql.length?l.reduce((t,c)=>t+(c.pl??c.p)*c.q,0)/q:null;
    const mn=Math.min(...l.map(c=>c.p)), mx=Math.max(...l.map(c=>c.p));
    return `<tr><td><b>${sfTxt(+y)}</b>${s?` <small>${esc(s)}</small>`:""}<small>${l.length} compra${l.length>1?"s":""}</small></td><td>${num(q,3)} ${esc(l[0].un)}</td><td>${Math.abs(mx-mn)<0.005?brl(mn):`${brl(mn)}<small>a ${brl(mx)}</small>`}</td><td><b>${brl(v/q)}</b>${vl!=null?`<small class="liq">com desc. ${brl(vl)}</small>`:""}</td></tr>`});
  return `<div class="ph-rol"><table class="ph-tab"><thead><tr><th>Safra</th><th>Quantidade</th><th>Menor a maior</th><th>Médio</th></tr></thead><tbody>${linhas.join("")}</tbody></table></div>`;
}

window.phBloco=function(e){
  const cs=compras(e); if(!cs.length) return "";
  const un=cs[0].un, ult=cs[cs.length-1];
  const varTxt=cs.length>1&&cs[0].serie===ult.serie?(()=>{const pr=cs.filter(c=>c.serie===ult.serie), ant=pr[pr.length-2]; if(!ant) return ""; const d=(ult.p-ant.p)/ant.p*100; return Math.abs(d)<0.05?" · igual à anterior":` · ${d>0?"▲":"▼"} ${num(Math.abs(d),1)}% sobre a anterior`})():"";
  return `<details class="ph" data-phid="${esc(e.id)}" ${abertos.has(e.id)?"open":""}><summary>📈 Histórico de preços <span class="note">(${cs.length} compra${cs.length>1?"s":""} · última ${brl(ult.p)}/${esc(ult.un)}${varTxt})</span></summary>
    ${grafico(cs)}
    ${resumoSafras(cs)}
    <table class="ph-tab ph-lista"><thead><tr><th>Data</th><th>NF</th><th>Contrato</th><th>Quantidade</th><th>Preço/${esc(un)}</th></tr></thead><tbody>
      ${cs.slice().reverse().map(c=>`<tr><td>${dt(c.data)}</td><td>${c.x.chave?`<button type="button" class="link" data-danfe="${esc(c.x.chave)}">${esc(c.nf||"DANFE")}</button>`:esc(c.nf||"–")}</td><td>${esc(c.ctr||"–")}</td><td>${num(c.q,3)} ${esc(c.un)}</td><td><b>${brl(c.p)}</b>${c.pl!=null?`<small class="liq">com desc. ${num(c.d*100,1)}%: ${brl(c.pl)}</small>`:""}</td></tr>`).join("")}
    </tbody></table>
    <p class="note">Preço da nota (cheio). "Com desc." = com o desconto do contrato cadastrado no Financeiro. Para ver todos os produtos juntos: Painel → Relatórios → "Compras de insumos" (filtro Produto).</p>
  </details>`;
};
document.addEventListener("toggle",ev=>{const d=ev.target; if(d?.classList?.contains("ph")) d.open?abertos.add(d.dataset.phid):abertos.delete(d.dataset.phid)},true);
})();
