/* Calcário e gesso (corretivos de solo) — v151
   Pedido do Luis: o calcário vale por 3 safras e é custo GERAL da propriedade (não do talhão onde caiu).
   Nos resultados (Resultado da safra, Resultado de cada lavoura, custo da semente própria) o valor dos
   produtos corretivos de uma aplicação executada sai do talhão/cultura e vira custo geral, dividido em
   N safras (padrão 3, Financeiro → Resultado da safra), a partir da safra da aplicação.
   O lançamento continua gravando o custo inteiro (estoque e histórico não mudam). */
(()=>{
  const CORR_RE=/calc[aá]r(?:i|e)o|\bgesso\b|dolom[ií]tic|calcita/i;
  const n=()=>Math.max(1,Math.round(Number(window.finCorrN?.())||3));
  const est=p=>{try{return (p.produtoId&&(typeof estoque!=="undefined"?estoque:[]).find(e=>e.id===p.produtoId))||(typeof prodEstoque==="function"?prodEstoque(p.nome):null)}catch{return null}};
  // produto da linha é corretivo? pela classe do estoque ou pelo nome
  const eh=p=>{if(!p) return false; const e=est(p); return /Corretivo/i.test(e?.classe||"")||CORR_RE.test(p.nome||"")||CORR_RE.test(e?.comercial||"")};
  const exec=r=>r&&r.situacao!=="programada";
  // custo/ha dos corretivos do lançamento (líquido do desconto do contrato, como o resto dos resultados)
  // finalidade escolhida no lançamento: "Correção de solo" = todos os produtos; "Adubação da cultura" = nenhum; em branco = só calcário/gesso
  const fin=r=>r?.campos?.finalidade||"";
  const conta=(r,p)=>fin(r)==="Correção de solo"?true:fin(r)==="Adubação da cultura"?false:eh(p);
  const ha=r=>{if(!r||r.tipo==="chuva") return 0; if(fin(r)==="Correção de solo"&&!(r.campos?.produtos||[]).some(p=>p.custoHa!=null)) return Number(r.custoHaLiq??r.custoHa)||0;
    let s=0; for(const p of r.campos?.produtos||[]) if(conta(r,p)) s+=Number(p.custoHaLiq??p.custoHa)||0; return s};
  const hb=r=>{if(!r||r.tipo==="chuva") return 0; if(fin(r)==="Correção de solo"&&!(r.campos?.produtos||[]).some(p=>p.custoHa!=null)) return Number(r.custoHa)||0;
    let s=0; for(const p of r.campos?.produtos||[]) if(conta(r,p)) s+=Number(p.custoHa)||0; return s}; // sem desconto
  const area=r=>(r.talhoes||[]).reduce((s,t)=>s+(Number(r.areas?.[t])||(typeof haDe==="function"?haDe(t):0)),0);
  // lançamentos com corretivo: {r, sy0 (safra da aplicação), tot, ha}
  let cache=null, cacheKey=null;
  function lista(){
    const regs=typeof registros!=="undefined"?registros:[];
    const k=regs.length+"|"+n()+"|"+(typeof estoque!=="undefined"?estoque.length:0);
    if(cache&&cacheKey===k&&cache.regs===regs) return cache.l;
    const l=[]; for(const r of regs) if(exec(r)){const h=ha(r); if(h>0.004) l.push({r,sy0:safraDe(r.data),ha:h,tot:h*area(r)})}
    cache={regs,l}; cacheKey=k; return l;
  }
  // quanto dos corretivos aplicados entra como custo geral na safra sy (e de quais lançamentos)
  function daSafra(sy){const N=n(); const it=[]; let tot=0;
    for(const x of lista()) if(sy>=x.sy0&&sy<x.sy0+N){const v=x.tot/N; tot+=v; it.push({...x,v,k:sy-x.sy0+1,N})}
    return {tot,it}}
  // v152: aplicações de correção para a linha do tempo (com ou sem custo): executadas, com finalidade "Correção de solo"
  // ou com calcário/gesso (menos "Adubação da cultura"). cal = tem calcário/gesso (losango marrom); senão outros corretivos (roxo)
  function aplic(){const regs=typeof registros!=="undefined"?registros:[], l=[];
    for(const r of regs){if(!exec(r)||r.tipo==="chuva"||!r.data) continue; const f=fin(r); if(f==="Adubação da cultura") continue;
      const ps=(r.campos?.produtos||[]).filter(p=>p&&p.nome&&(f==="Correção de solo"||eh(p)));
      if(!ps.length&&f!=="Correção de solo") continue;
      l.push({r,ps,cal:ps.some(eh),sy0:safraDe(r.data)})}
    return l.sort((a,b)=>a.r.data.localeCompare(b.r.data))}
  window.corr={eh,ha,hb,area,lista,daSafra,n,aplic,RE:CORR_RE,
    // texto curto para o lançamento
    txt:r=>{const h=ha(r); if(!(h>0.004)) return ""; const N=n(), s=safraDe(r.data);
      return N>1?`${brl(h*area(r))}${fin(r)==="Correção de solo"?"":" (calcário/gesso)"}, custo geral da propriedade (não só deste talhão), dividido em ${N} safras: ${safraLab(s)} a ${safraLab(s+N-1)}`:`${brl(h*area(r))}${fin(r)==="Correção de solo"?"":" (calcário/gesso)"}, custo geral da propriedade na safra ${safraLab(s)}`}};
  // aparece em cada lançamento (Histórico, tela do talhão, planilha, Perguntar)
  if(typeof linhaCampos==="function"){const o=linhaCampos; linhaCampos=function(r){const cs=o.apply(this,arguments)||[]; try{const t=window.corr.txt(r); if(t) cs.push({k:"Correção de solo",v:t})}catch{} return cs}}
})();
