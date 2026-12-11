/* Diário da Lavoura — Compra de terra paga em sacas (v159).
   Coleção terras {nome, vendedor, talhao, area, cultura, data, obs, anexos:[…],
                   parcelas:[{n (0 = entrada), venc, sacas, pago:{data, sacas, local, emNome, preco, valor, grId, finId, saldo}|null}], criadoEm}
   Tela Estrutura → Terras (view "terras"): resumo (total, pago, falta, próxima parcela), parcelas com "Registrar pagamento"/"Desfazer",
   papéis do contrato (anxCampo). Pagamento: grava o que foi entregue; com "Sai do saldo de grãos" grava em graos uma venda
   (com preço) ou retirada (sem preço) da Lavoura com terraId; com preço + "Lançar no Financeiro" grava fin_lanc pago, categoria
   "terra" (investimento, fora do custo), quitGraos {sacas, cultura, local, grId} (não mexe no caixa), origem "terra|<id>|<n>".
   Bolinha marca("terras") = parcelas vencidas ou que vencem em até 60 dias. */
(function(){
"use strict";
let lista=[], iniciou=false, edit=null, abrePg=null, anx=null, anxPg={};
const hoje=()=>todayISO();
const dias=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
const lerN=v=>{const s=String(v??"").trim(); if(!s) return NaN; return parseFloat(s.replace(/\.(?=\d{3}(\D|$))/g,"").replace(",","."))};
const rid=()=>Math.random().toString(36).slice(2,10);
const parcNome=p=>p.n===0?"Entrada":`${p.n}ª parcela`;
const tot=t=>(t.parcelas||[]).reduce((s,p)=>s+(Number(p.sacas)||0),0);
const pago=t=>(t.parcelas||[]).reduce((s,p)=>s+(p.pago?Number(p.pago.sacas)||0:0),0);
const abertas=t=>(t.parcelas||[]).filter(p=>!p.pago).sort((a,b)=>String(a.venc).localeCompare(String(b.venc)));
const nParc=t=>(t.parcelas||[]).filter(p=>p.n>0).length;
const depositos=t=>[...new Set([...String(t?.depositos||"").split(/[,;/]/).map(x=>x.trim()).filter(Boolean),...((typeof propCfg!=="undefined"&&propCfg.depositos)||["Coamo","Casarão","C.Vale","Baggio","Alfa"])])];
const multaAte=(t,p)=>t.tolera>0&&p.venc?(()=>{const d=new Date(p.venc+"T12:00:00"); d.setDate(d.getDate()+Number(t.tolera)); return d.toISOString().slice(0,10)})():null;
const talhoes=()=>(typeof TALHOES!=="undefined"?TALHOES:[]).map(t=>t.n);

function render(){
  const box=$("#tr-box"); if(!box) return;
  if(!box.dataset.pronto){ box.dataset.pronto=1;
    box.innerHTML=`<div id="tr-lista" class="tr-lista"></div>
      <details class="sub tr-form" id="tr-mais"><summary><b id="tr-f-tit">+ Nova compra de terra</b></summary>
      <form id="tr-form" autocomplete="off">
        <div class="field"><label for="tr-nome">Nome da área</label><input id="tr-nome" required placeholder="Ex.: Área do Dodair Paludo"></div>
        <div class="grid2">
          <div class="field"><label for="tr-vend">Vendedor (antigo proprietário)</label><input id="tr-vend" placeholder="Ex.: Dodair Paludo"></div>
          <div class="field"><label for="tr-tal">Talhão onde a área ficou</label><input id="tr-tal" list="tr-dl-tal" placeholder="Ex.: Talhão 3"><datalist id="tr-dl-tal"></datalist></div>
          <div class="field"><label for="tr-area">Área (ha)</label><input id="tr-area" inputmode="decimal" placeholder="Opcional"></div>
          <div class="field"><label for="tr-cult">Pago em sacas de</label><input id="tr-cult" value="Soja"></div>
          <div class="field"><label for="tr-data">Data do contrato</label><input id="tr-data" type="date"></div>
          <div class="field"><label for="tr-tol">Multa se atrasar mais de (dias)</label><input id="tr-tol" inputmode="numeric" placeholder="Ex.: 30"></div>
          <div class="field"><label for="tr-dep">Onde entregar (depósitos)</label><input id="tr-dep" placeholder="Ex.: Casarão, CAMISC"></div>
        </div>
        <fieldset class="tr-plano" id="tr-plano"><legend>Como vai ser pago</legend>
          <div class="grid2">
            <div class="field"><label for="tr-ent">Entrada (sacas)</label><input id="tr-ent" inputmode="decimal" placeholder="0"></div>
            <div class="field"><label for="tr-entd">Data da entrada</label><input id="tr-entd" type="date"></div>
            <div class="field"><label for="tr-np">Nº de parcelas</label><input id="tr-np" inputmode="numeric" placeholder="Ex.: 5"></div>
            <div class="field"><label for="tr-ps">Sacas por parcela</label><input id="tr-ps" inputmode="decimal" placeholder="Ex.: 3.100"></div>
            <div class="field"><label for="tr-pv">Vencimento da 1ª parcela</label><input id="tr-pv" type="date"></div>
          </div>
          <p class="note" id="tr-calc">As parcelas vencem uma por ano, no mesmo dia.</p>
        </fieldset>
        <div class="field"><label for="tr-obs">Observação</label><textarea id="tr-obs" rows="2" placeholder="Ex.: soja limpa e seca, entregue no Casarão em nome do vendedor"></textarea></div>
        <div class="field"><label>Contrato e papéis (PDF, Word ou foto)</label><div id="tr-anx"></div></div>
        <div class="row"><button class="btn" type="submit" id="tr-salvar">Guardar</button><button type="button" class="link" id="tr-cancel" hidden>Cancelar edição</button><span class="toast" id="tr-st" role="status"></span></div>
      </form></details>`;
    anx=window.anxCampo?window.anxCampo($("#tr-anx"),{rotulo:"Anexar o contrato",accept:"image/*,application/pdf,.pdf,.doc,.docx"}):null;
    $("#tr-form").addEventListener("submit",salvar);
    $("#tr-cancel").onclick=reset;
    ["#tr-ent","#tr-np","#tr-ps","#tr-pv"].forEach(s=>$(s).addEventListener("input",calc));
  }
  $("#tr-dl-tal").innerHTML=talhoes().map(t=>`<option value="${esc(t)}">`).join("");
  const h=hoje(); let alerta=0;
  for(const t of lista) for(const p of abertas(t)) if(p.venc&&dias(h,p.venc)<=60) alerta++;
  window.marca?.("terras",alerta);
  const el=$("#tr-lista");
  el.innerHTML=lista.length?lista.map(t=>cartao(t,h)).join(""):`<div class="empty">Nenhuma compra de terra cadastrada.<br>Use "+ Nova compra de terra" abaixo.</div>`;
  el.querySelectorAll("[data-trpg]").forEach(b=>b.onclick=()=>{abrePg=b.dataset.trpg; render(); $("#tr-pg-d")?.focus()});
  el.querySelectorAll("[data-trpgx]").forEach(b=>b.onclick=()=>{abrePg=null; render()});
  el.querySelectorAll("[data-trdesf]").forEach(b=>b.onclick=()=>{const [id,n]=b.dataset.trdesf.split("|"); confirmar(b,"Desfazer o pagamento?",()=>desfazer(id,+n))});
  el.querySelectorAll("[data-tred]").forEach(b=>b.onclick=()=>editar(b.dataset.tred));
  el.querySelectorAll("[data-trdel]").forEach(b=>b.onclick=()=>{const t=lista.find(x=>x.id===b.dataset.trdel); if(pago(t)>0){b.textContent="Desfaça os pagamentos antes de excluir"; return} confirmar(b,"Confirmar exclusão",()=>db.collection("terras").doc(t.id).delete())});
  if(abrePg) ligaPg();
  for(const t of lista){const c=el.querySelector(`[data-tranx="${t.id}"]`); if(c&&window.anxLinks) c.innerHTML=window.anxLinks(t.anexos||[])}
}
function cartao(t,h){
  const T=tot(t), P=pago(t), F=Math.max(0,T-P), pct=T>0?Math.min(100,P/T*100):0, ab=abertas(t), prox=ab[0];
  const dv=prox?.venc?dias(h,prox.venc):null;
  const ps=[...(t.parcelas||[])].sort((a,b)=>a.n-b.n);
  const vT=ps.reduce((s,p)=>s+(p.pago?.valor||0),0);
  return `<article class="tr${F<=0.01?" fim":dv!=null&&dv<0?" venc":dv!=null&&dv<=60?" perto":""}">
    <div class="rec-top"><b class="tr-tit">🏞 ${esc(t.nome)}</b><span class="pill ${F<=0.01?"ok":dv!=null&&dv<0?"venc":dv!=null&&dv<=60?"prox":""}">${F<=0.01?"Quitada":prox?.venc?(dv<0?"Venceu "+brDate(prox.venc):"Próxima: "+brDate(prox.venc)):"Em aberto"}</span></div>
    <div class="tr-l2">${[t.vendedor?"Vendedor <b>"+esc(t.vendedor)+"</b>":"",t.talhao?"no <b>"+esc(t.talhao)+"</b>":"",t.area?Number(t.area).toLocaleString("pt-BR",{maximumFractionDigits:4})+" ha":"",t.data?"contrato de "+brDate(t.data):"",t.depositos?"entregar em "+esc(t.depositos):""].filter(Boolean).join(" · ")}</div>
    <div class="tr-nums"><span>Total <b>${num(T)} sc</b> de ${esc(t.cultura||"Soja")}</span><span>Pago <b>${num(P)} sc</b></span><span class="tr-falta">Falta <b>${num(F)} sc</b></span>${vT>0?`<span>Valor das sacas já entregues <b>${brl(vT)}</b></span>`:""}</div>
    <div class="ce-bar" role="img" aria-label="${Math.round(pct)}% pago"><i style="width:${pct}%"></i></div>
    ${prox?`<p class="tr-prox">Próxima: <b>${parcNome(prox)} de ${nParc(t)} · ${num(prox.sacas)} sc</b>${prox.venc?` em <b>${brDate(prox.venc)}</b> (${dv<0?`venceu há ${-dv} dias`:dv===0?"hoje":`faltam ${dv} dias`})`:""} · depois dela ficam ${num(F-prox.sacas)} sc${multaAte(t,prox)?`<br><small>${dv<0?"⚠️ ":""}Multa do contrato se passar de <b>${brDate(multaAte(t,prox))}</b> (${t.tolera} dias depois do vencimento)</small>`:""}</p>`:""}
    <div class="tr-ps">${ps.map(p=>{const v=!p.pago&&p.venc&&dias(h,p.venc)<0, k=`${t.id}|${p.n}`;
      return `<div class="tr-p${p.pago?" ok":v?" venc":""}"><span class="tr-pn">${parcNome(p)}</span><span class="mono">${p.venc?brDate(p.venc):"–"}</span><span class="mono">${num(p.sacas)} sc</span>
        <span class="tr-ps2">${p.pago?`✓ paga ${brDate(p.pago.data)}${p.pago.local?" · "+esc(p.pago.local):""}${p.pago.emNome?" em nome de "+esc(p.pago.emNome):""}${p.pago.preco?` · ${brl(p.pago.preco)}/sc = ${brl(p.pago.valor)}`:""}${p.pago.saldo?" · saiu do saldo de grãos":""} <button type="button" class="link danger" data-trdesf="${k}">Desfazer</button>`
          :abrePg===k?"":`<button type="button" class="btn fn-mini" data-trpg="${k}">Registrar pagamento</button>`}</span></div>
        ${abrePg===k?formPg(t,p):""}`}).join("")}</div>
    ${t.obs?`<p class="rec-desc">${esc(t.obs)}</p>`:""}
    ${(t.anexos||[]).length?`<div class="tr-anx">📎 Contrato: <span data-tranx="${t.id}"></span></div>`:""}
    ${assinatura?.(t)||""}
    <div class="rec-actions"><button type="button" class="link" data-tred="${t.id}">Editar</button><button type="button" class="link danger" data-trdel="${t.id}">Excluir</button></div>
  </article>`;
}
function formPg(t,p){
  const d=p.venc&&p.venc<=hoje()?p.venc:hoje(), velho=d<hoje().slice(0,4)+"-01-01"||dias(d,hoje())>90;
  return `<div class="tr-pg fn-baixa" id="tr-pg">
    <b>Pagamento — ${parcNome(p)} (${num(p.sacas)} sc)</b>
    <div class="grid2">
      <div class="field"><label for="tr-pg-d">Data da entrega</label><input type="date" id="tr-pg-d" value="${d}"></div>
      <div class="field"><label for="tr-pg-sc">Sacas entregues</label><input id="tr-pg-sc" inputmode="decimal" value="${String(p.sacas).replace(".",",")}"></div>
      <div class="field"><label for="tr-pg-l">Depósito</label><input id="tr-pg-l" list="tr-dl-dep" value="${esc(depositos(t)[0]||"")}"><datalist id="tr-dl-dep">${depositos(t).map(x=>`<option value="${esc(x)}">`).join("")}</datalist></div>
      <div class="field"><label for="tr-pg-n">Entregue em nome de</label><input id="tr-pg-n" value="${esc(t.vendedor||"")}"></div>
      <div class="field"><label for="tr-pg-p">Preço da saca no dia (R$) <small class="note">opcional</small></label><input id="tr-pg-p" inputmode="decimal" placeholder="Ex.: 120,00"></div>
      <div class="field"><label>&nbsp;</label><span class="note" id="tr-pg-v"></span></div>
    </div>
    <label class="chk"><input type="checkbox" id="tr-pg-s"${velho?"":" checked"}> Sai do saldo de grãos da Lavoura (${esc(t.cultura||"Soja")} no depósito acima)</label>
    <p class="note">${velho?"Pagamento antigo: deixe desmarcado se essa soja não foi lançada em Grãos (a colheita daquela safra não está no saldo).":"Marque se a soja estava lançada no saldo de Grãos (colheita da safra no app)."}</p>
    <label class="chk"><input type="checkbox" id="tr-pg-f"> Lançar no Financeiro como investimento (compra de terra), pelo valor das sacas — não mexe no caixa</label>
    <div class="row"><button type="button" class="btn" id="tr-pg-ok">Gravar pagamento</button><button type="button" class="link" data-trpgx>Cancelar</button><span class="toast" id="tr-pg-st" role="status"></span></div>
  </div>`;
}
function ligaPg(){
  const box=$("#tr-pg"); if(!box) return; const [id,n]=abrePg.split("|"); const t=lista.find(x=>x.id===id); const p=t?.parcelas.find(x=>x.n===+n); if(!p) return;
  const val=()=>{const sc=lerN($("#tr-pg-sc").value), pr=lerN($("#tr-pg-p").value); $("#tr-pg-v").textContent=sc>0&&pr>0?`= ${brl(sc*pr)}`:""; $("#tr-pg-f").disabled=!(pr>0); if(pr>0&&!$("#tr-pg-f").dataset.mexido) $("#tr-pg-f").checked=true; if(!(pr>0)) $("#tr-pg-f").checked=false};
  ["#tr-pg-sc","#tr-pg-p"].forEach(s=>$(s).addEventListener("input",val)); $("#tr-pg-f").addEventListener("change",e=>e.target.dataset.mexido=1); val();
  $("#tr-pg-ok").onclick=async()=>{
    const st=x=>$("#tr-pg-st").textContent=x;
    const data=$("#tr-pg-d").value||hoje(), sc=lerN($("#tr-pg-sc").value), local=$("#tr-pg-l").value.trim(), emNome=$("#tr-pg-n").value.trim(), pr=lerN($("#tr-pg-p").value);
    if(!(sc>0)){st("Informe as sacas.");return}
    const saldo=$("#tr-pg-s").checked, fin=$("#tr-pg-f").checked&&pr>0, cult=t.cultura||"Soja", valor=pr>0?+(sc*pr).toFixed(2):null;
    $("#tr-pg-ok").disabled=true;
    try{
      const pg={data,sacas:sc,local,emNome,preco:pr>0?pr:null,valor,saldo,grId:null,finId:null};
      const desc=`Compra de terra — ${t.nome} · ${parcNome(p)}${p.n?` de ${nParc(t)}`:""}`;
      const finId=fin?`terra_${t.id}_${p.n}`:null;
      if(saldo){
        const g={tipo:valor?"venda":"retirada",titular:"lavoura",data,cultura:cult,local,sacas:sc,obs:`${desc}${emNome?" — entregue em nome de "+emNome:""}`,terraId:t.id,terraParc:p.n,criadoEm:new Date().toISOString()};
        if(valor){g.valorTotal=valor; g.contrato=`Terra: ${t.nome}`.slice(0,120)} if(finId) g.finId=finId;
        const ref=await db.collection("graos").add(g); pg.grId=ref?.id||null;
      }
      if(finId){
        await db.collection("fin_lanc").doc(finId).set({natureza:"pagar",descricao:desc,pessoa:t.vendedor||"",categoria:"terra",forma:"graos",competencia:data,vencimento:p.venc||data,valor,status:"pago",pagoEm:data,
          quitGraos:{sacas:sc,cultura:cult,local,...(pg.grId?{grId:pg.grId}:{})},origem:`terra|${t.id}|${p.n}`,obs:`${num(sc)} sc × ${brl(pr)}${emNome?" · entregue em nome de "+emNome:""}`,criadoEm:new Date().toISOString()});
        pg.finId=finId;
      }
      const {id:_,...doc}=t; doc.parcelas=t.parcelas.map(x=>x.n===p.n?{...x,pago:pg}:x);
      await db.collection("terras").doc(t.id).set(doc);
      abrePg=null; window.ponte?.aviso?.(`Pagamento gravado: ${num(sc)} sc (${parcNome(p)}).`,true);
    }catch(e){console.error(e); st("Não foi possível gravar."); $("#tr-pg-ok").disabled=false}
  };
}
async function desfazer(id,n){
  const t=lista.find(x=>x.id===id); const p=t?.parcelas.find(x=>x.n===n); if(!p?.pago) return;
  if(p.pago.grId) await db.collection("graos").doc(p.pago.grId).delete().catch(()=>{});
  if(p.pago.finId) await db.collection("fin_lanc").doc(p.pago.finId).delete().catch(()=>{});
  const {id:_,...doc}=t; doc.parcelas=t.parcelas.map(x=>x.n===n?{...x,pago:null}:x);
  await db.collection("terras").doc(id).set(doc);
}
/* ---------- formulário ---------- */
function plano(){
  const ent=lerN($("#tr-ent").value), np=parseInt($("#tr-np").value,10), ps=lerN($("#tr-ps").value), pv=$("#tr-pv").value;
  const out=[]; if(ent>0) out.push({n:0,venc:$("#tr-entd").value||null,sacas:ent,pago:null});
  if(np>0&&ps>0) for(let i=1;i<=np;i++){let v=null; if(pv){const [y,m,d]=pv.split("-"); v=`${+y+i-1}-${m}-${d}`} out.push({n:i,venc:v,sacas:ps,pago:null})}
  return out;
}
function calc(){const ps=plano(), T=ps.reduce((s,p)=>s+p.sacas,0), u=ps.filter(p=>p.n>0).slice(-1)[0];
  $("#tr-calc").textContent=ps.length?`Total: ${num(T)} sc${u?.venc?` · última parcela em ${brDate(u.venc)}`:""}. As parcelas vencem uma por ano, no mesmo dia.`:"As parcelas vencem uma por ano, no mesmo dia."}
function reset(){edit=null; $("#tr-form").reset(); $("#tr-cult").value="Soja"; anx?.limpar?.(); $("#tr-cancel").hidden=true; $("#tr-f-tit").textContent="+ Nova compra de terra"; $("#tr-salvar").textContent="Guardar"; $("#tr-plano").hidden=false; calc()}
function editar(id){
  const t=lista.find(x=>x.id===id); if(!t) return; edit=id;
  $("#tr-nome").value=t.nome||""; $("#tr-vend").value=t.vendedor||""; $("#tr-tal").value=t.talhao||""; $("#tr-area").value=t.area?String(t.area).replace(".",","):""; $("#tr-cult").value=t.cultura||"Soja"; $("#tr-data").value=t.data||""; $("#tr-tol").value=t.tolera||""; $("#tr-dep").value=t.depositos||""; $("#tr-obs").value=t.obs||""; anx?.set?.(t.anexos||[]);
  $("#tr-plano").hidden=true; // o plano não muda depois de criado (as parcelas ficam como estão)
  $("#tr-cancel").hidden=false; $("#tr-f-tit").textContent="Editar "+t.nome; $("#tr-salvar").textContent="Salvar alterações";
  $("#tr-mais").open=true; $("#tr-mais").scrollIntoView({block:"start"});
}
async function salvar(ev){
  ev.preventDefault(); const st=x=>$("#tr-st").textContent=x;
  if(anx?.ocupado?.()){st("Espere o arquivo terminar de enviar.");return}
  const nome=$("#tr-nome").value.trim(); if(!nome){st("Dê um nome para a área.");return}
  const base={nome,vendedor:$("#tr-vend").value.trim(),talhao:$("#tr-tal").value.trim(),area:lerN($("#tr-area").value)||null,cultura:$("#tr-cult").value.trim()||"Soja",data:$("#tr-data").value||null,tolera:parseInt($("#tr-tol").value,10)||null,depositos:$("#tr-dep").value.trim(),obs:$("#tr-obs").value.trim(),anexos:anx?.get?.()||[]};
  try{
    if(edit){const t=lista.find(x=>x.id===edit); const {id:_,...doc}=t; await db.collection("terras").doc(edit).set({...doc,...base}); st("Salvo.")}
    else{const ps=plano(); if(!ps.length){st("Informe a entrada e/ou as parcelas.");return}
      await db.collection("terras").doc("terra_"+rid()).set({...base,parcelas:ps,criadoEm:new Date().toISOString()}); st("Guardado.")}
    reset(); $("#tr-mais").open=false;
  }catch(e){console.error(e); st("Não foi possível salvar.")}
}
/* ---------- ligações ---------- */
window.trColecao=()=>lista.map(t=>({...t}));
window.trPlanilha=(add,dt)=>add("Compra de terra",lista.flatMap(t=>[...(t.parcelas||[])].sort((a,b)=>a.n-b.n).map(p=>({"Área":t.nome,"Vendedor":t.vendedor||"","Talhão":t.talhao||"","Área (ha)":t.area||"","Parcela":parcNome(p),"Vencimento":dt(p.venc),"Sacas":p.sacas,"Cultura":t.cultura||"Soja","Situação":p.pago?"Paga":"Em aberto","Pago em":p.pago?dt(p.pago.data):"","Sacas entregues":p.pago?.sacas??"","Depósito":p.pago?.local||"","Em nome de":p.pago?.emNome||"","Preço (R$/sc)":p.pago?.preco??"","Valor (R$)":p.pago?.valor??""}))));
window.trTexto=()=>lista.length?"\n\nCompra de terra paga em sacas (área | vendedor | talhão | total | pago | falta | parcelas):\n"+lista.map(t=>`${t.nome} | ${t.vendedor||"-"} | ${t.talhao||"-"}${t.area?" ("+num(t.area)+" ha)":""} | ${num(tot(t))} sc de ${t.cultura||"Soja"} | ${num(pago(t))} sc | ${num(Math.max(0,tot(t)-pago(t)))} sc | `+[...(t.parcelas||[])].sort((a,b)=>a.n-b.n).map(p=>`${parcNome(p)} ${p.venc?brDate(p.venc):""} ${num(p.sacas)} sc ${p.pago?"paga em "+brDate(p.pago.data)+(p.pago.local?" no "+p.pago.local:""):"em aberto"}`).join("; ")).join("\n"):"";
const agenda=()=>{clearTimeout(agenda.t); agenda.t=setTimeout(()=>{try{render()}catch(e){console.error(e)}},80)};
window.trInicia=function(){
  if(iniciou||!db) return; iniciou=true;
  db.collection("terras").onSnapshot(s=>{lista=s.docs.map(d=>({id:d.id,...d.data()})).filter(t=>t.nome&&Array.isArray(t.parcelas)).sort((a,b)=>String(a.data||"").localeCompare(String(b.data||""))); agenda()},()=>{});
};
render();
if(typeof db!=="undefined"&&db) window.trInicia();
})();
