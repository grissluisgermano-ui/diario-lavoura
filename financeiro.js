/* Diário da Lavoura — módulo Financeiro.
   Caixa, contas bancárias, contas a pagar e a receber, fluxo de caixa, livro caixa e resultado da safra.
   Usa as funções e listas do index.html (db, estoque, graos, diesel, manut, bfServ, registros…).
   Coleções: fin_contas {nome,tipo,saldoInicial,dataInicial}
             fin_lanc   {natureza:pagar|receber|transf, descricao, pessoa, categoria, forma, competencia, vencimento,
                         valor, status:aberto|pago, pagoEm, valorPago, contaId, contaDestino, parcela, grupo,
                         nf, chave, titular, itens:[{desc,valor,qtd?,un?,vu?}], anexos:[{id,nome,tipo,mime,tam,em}], origem, quitGraos:{sacas,cultura,local,grId}, obs}
                         contrato, safra, cultura, talhoes:[], tags, juros}
             config/financeiro {inicio, ignorados:[], categorias:{pagar:[{k,l,papel}],receber:[…]}, recorrentes:[…], apelidos:{nomeNormalizado:nomeCurto}} */
(function(){
"use strict";
const fnAnx=anxCampo(document.getElementById("fn-anx"));  // foto ou PDF da nota (anexo-nota.js)

/* Categorias: as do Aegro de vocês + as do app. "papel" diz como cada uma entra no Resultado:
   custo (custo da lavoura) · invest (investimento, fora do custo) · financ (só os juros são custo) ·
   familia (contas com a família, fora do custo) · pecuaria (separada da lavoura) · receita · naoreceita (empréstimo recebido) */
const CAT_PADRAO={
  pagar:[["defensivos","Defensivos","custo"],["fertilizantes","Fertilizantes","custo"],["corretivos","Corretivos de solo (calcário, gesso)","custo"],["sementes","Sementes","custo"],["insumos","Insumos (outros)","custo"],
    ["combustivel","Combustível","custo"],["manutencao","Manutenção de máquinas e equipamentos","custo"],["benfeitorias","Manutenção de benfeitorias","custo"],
    ["maoobra","Salários, ordenados e comissões","custo"],["prolabore","Pró-labore","custo"],["medtrab","Medicina do trabalho","custo"],
    ["arrendamento","Arrendamento","custo"],["servicos","Serviços terceirizados (frete, colheita…)","custo"],["impostos","Impostos (Funrural, FGTS, DARF, ITR…)","custo"],
    ["impveiculo","Imposto de veículo","custo"],["seguro","Seguros","custo"],["energia","Luz","custo"],["comunicacao","Comunicação (telefone, internet)","custo"],
    ["outras_d","Despesas diversas","custo"],["repasse","Repasse de grãos vendidos (parte dos funcionários)","repasse"],["financ","Financiamentos (parcela — informe os juros)","financ"],["consorcio","Consórcio","invest"],["capital","Cota capital da cooperativa (retenção na venda)","invest"],
    ["investimento","Aquisição de máquinas e implementos","invest"],["terra","Compra de terra","invest"],["familia_pai","Finanças Nestor Griss","familia"],["emprestimo","Empréstimos (família)","familia"],
    ["animais","Animais (pecuária)","pecuaria"]],
  receber:[["graos","Venda agrícola (grãos)","receita"],["outras_r","Outras receitas","receita"],["financ_r","Financiamento recebido (custeio)","naoreceita"],["devol_r","Crédito de devolução de compra","naoreceita"],
    ["familia_r","Recebido da família / empréstimo","familia"],["animais_r","Venda de animais","pecuaria"]]};
const PAPEIS={pagar:{custo:"Custo da lavoura",invest:"Investimento (fora do custo)",financ:"Financiamento: só os juros são custo",familia:"Contas com a família (fora do custo)",pecuaria:"Pecuária (separada da lavoura)",repasse:"Repasse a terceiros (fora do custo)"},
  receber:{receita:"Receita da lavoura",naoreceita:"Não é receita (empréstimo)",familia:"Contas com a família",pecuaria:"Pecuária"}};
const CURTO={defensivos:"Defensivos",fertilizantes:"Fertilizantes",corretivos:"Calcário e gesso",sementes:"Sementes",insumos:"Insumos",combustivel:"Combustível",manutencao:"Manutenção",benfeitorias:"Benfeitorias",
  maoobra:"Salários e comissões",prolabore:"Pró-labore",medtrab:"Medicina do trabalho",arrendamento:"Arrendamento",servicos:"Serviços",impostos:"Impostos",capital:"Cota capital",impveiculo:"Imposto de veículo",
  seguro:"Seguros",energia:"Luz",comunicacao:"Telefone e internet",outras_d:"Despesas diversas",repasse:"Repasse aos funcionários",financ:"Juros de financiamentos",consorcio:"Consórcio",investimento:"Máquinas e implementos",terra:"Compra de terra",
  familia_pai:"Finanças Nestor Griss",emprestimo:"Empréstimos",animais:"Animais",graos:"Venda de grãos",outras_r:"Outras receitas",financ_r:"Financiamento recebido",familia_r:"Recebido da família",animais_r:"Venda de animais"};
const INSUMO_CATS=new Set(["defensivos","fertilizantes","corretivos","sementes","insumos"]);
/* lista em uso: a salva em config/financeiro.categorias (editável) ou a padrão */
function cats(nat){
  const sal=fnCfg.categorias?.[nat];
  if(Array.isArray(sal)&&sal.length){const ks=new Set(sal.map(c=>c.k)); return [...sal,...CAT_PADRAO[nat].filter(([k])=>!ks.has(k)).map(([k,l,papel])=>({k,l,papel}))]}
  return CAT_PADRAO[nat].map(([k,l,papel])=>({k,l,papel}));
}
const catInfo=k=>cats("pagar").find(c=>c.k===k)||cats("receber").find(c=>c.k===k);
const papel=k=>catInfo(k)?.papel||"custo";
/* Categoria da nota pela classe do produto no estoque ou pela descrição */
function classeCat(classe,desc){
  const c=String(classe||""), d=norm(desc);
  if(/Corretivo/.test(c)) return "corretivos";
  if(/Fertilizante/.test(c)) return "fertilizantes";
  if(/\b(calcario|calcareo|gesso|dolomitico|calcita)\b/.test(d)) return "corretivos";
  if(/Semente|Inoculante/.test(c)) return "sementes";
  if(/Herbicida|Fungicida|Inseticida|Acaricida|Nematicida|Adjuvante|Tratamento/.test(c)) return "defensivos";
  if(/^(ste |semente)|\bsemente\b|\bsoja\b.*\b(ipro|i2x|rr|tsi)\b|\bmilho\b.*\b(vyh|pro|tsi)\b/.test(d)) return "sementes";
  if(/\b(fert|ureia|calcario|kcl|adubo|npk|super|map|gesso|cloreto)\b|\b\d{2} \d{2} \d{2}\b/.test(d)) return "fertilizantes";
  if(/bicheir|vermifug|ivermectin|\bvacina|bovin|equin|suin|\bracao\b|sal mineral|mineral (bovino|gado)|carrapat|mosquicid|antibiotic|ocitocin|terramicin|pour on|\bbrinco|bezerr|\bgado\b|\bleite(ira)?\b|cicatrizant|\bcurativo\b/.test(d)) return "animais";
  if(/\b(filtro|rolamento|correia|retentor|parafuso|porca|arruela|mangueira|graxa|pneu|camara de ar|bateria|lamina|navalha|corrente|engrenagem|bucha|junta|anel o|o ring|oring|mola|lampada|farol|ponteira|rebite|cabo de aco|terminal|pino|chaveta|abracadeira|eletrodo|disco de corte|embolo|vedacao|antigotejo|diafragma|valvula|bico|reparo|mancal|cruzeta|pastilha|lona de freio|vela)\b|oleo (lubrificante|de motor|motor|hidraulico|transmissao|15w|10w|2 tempos)|\b(15w|10w)\d/.test(d)) return "manutencao";
  const e=(typeof estoque!=="undefined"?estoque:[]).find(x=>d.includes(norm(x.comercial)));
  if(e) return classeCat(e.classe,"")||"insumos";
  return "";
}
/* categoria com mais valor entre os itens */
function catDosItens(itens,padrao="insumos"){
  const t={}; for(const i of itens||[]){const k=classeCat(i.classe,i.desc)||padrao; t[k]=(t[k]||0)+(Number(i.valor)||1)}
  return Object.entries(t).sort((a,b)=>b[1]-a[1])[0]?.[0]||padrao;
}
const FN_FORMAS={avista:"À vista",prazo:"A prazo (boleto/duplicata)",safra:"Para a safra / troca por grãos",financ:"Financiamento / custeio",cartao:"Cartão de crédito"};
const FN_TIPOS={banco:"Conta bancária",coop:"Conta na cooperativa",especie:"Dinheiro (caixa)",cartao:"Cartão de crédito"};
const FN_NAT={pagar:"A pagar",receber:"A receber",transf:"Transferência"};
const FN_FILTROS={abertas:"Em aberto",pagar:"A pagar",receber:"A receber",vencidas:"Vencidas",pagas:"Pagas / recebidas",todas:"Todas"};
/* Financiamento: só os juros (e o que for pago a mais, como multa ou mora) são custo; o resto da parcela é amortização */
const jurosDe=l=>Math.min(vp(l),(Number(l.juros)||0)+(l.status==="pago"&&l.valorPago!=null?Math.max(0,Number(l.valorPago)-Number(l.valor)):0));

let fnContas=[], fnLanc=[], fnCfg={}, fnCarregou=false;
let fnPjAberto=null, fnPendModo="atual", fnNat="pagar", fnEdit=null, fnOrigem=null, fnChave=null, fnSit="aberto", fnFiltro="abertas", fnBaixa=null;

/* ---------- utilidades ---------- */
const hoje=()=>todayISO();
const dias=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/864e5);
/* Descontos dos contratos de fornecimento (config/financeiro.contratos {numero:{fornecedor, cultura, safra, desc:{defensivos,fertilizantes,sementes,insumos}, obs}}).
   A nota vem com preço cheio; o desconto é dado no vencimento. Em aberto, a conta vale o líquido previsto; no pagamento, o que foi pago. */
const DESC_CLS=[["defensivos","Defensivos"],["fertilizantes","Fertilizantes e corretivos"],["sementes","Sementes"],["insumos","Outros insumos"]];
const contratoCfg=c=>c?(fnCfg.contratos||{})[c]||null:null;
// contrato já pago inteiro (botão "Pagar o contrato" do relatório): notas que chegarem depois são retirada já paga
const contratoQuitado=c=>{if(!c) return false; const n=String(c).replace(/\D/g,""); return Object.entries(fnCfg.contratos||{}).some(([k,v])=>v?.quitado&&(k===c||(n&&k.replace(/\D/g,"")===n)))};
const clsDesc=k=>k==="corretivos"?"fertilizantes":["defensivos","fertilizantes","sementes"].includes(k)?k:"insumos";
function pctContrato(c,itens,catPadrao){
  const k=contratoCfg(c); if(!k) return 0;
  // "outros insumos" sem % próprio = desconto dos químicos (a cooperativa dá o desconto de químicos em tudo que não é adubo nem semente, ex. regulador)
  const d=k.desc||{}, pc=x=>{const c=clsDesc(x); return (Number(c==="insumos"&&!(Number(d.insumos)>0)?d.defensivos:d[c])||0)/100};
  const its=(itens||[]).filter(i=>Number(i.valor)>0);
  if(!its.length) return pc(catPadrao);
  let t=0,dd=0; for(const i of its){const v=Number(i.valor); t+=v; dd+=v*pc(classeCat(i.classe,i.desc)||catPadrao)}
  return t>0?dd/t:0;
}
const pctLanc=l=>l.natureza==="pagar"&&l.contrato?pctContrato(l.contrato,l.itens,l.categoria):0;
const liqPrev=l=>{const p=pctLanc(l); return +((Number(l.valor)||0)*(1-p)).toFixed(2)};
// pago com pontos (Fideliza etc.): quitPontos.valor (R$) não sai do caixa; o resto (se houver) sai da conta
const ptsAgendado=l=>!!(l.status==="pago"&&l.quitPontos&&l.pagoEm&&l.pagoEm>hoje());
const PTS_DONOS=["Luis Germano Griss","Mariangélica Griss Livi","Nestor Griss"];
const ptsDe=l=>l.status==="pago"&&l.quitPontos?Math.max(0,Number(l.quitPontos.valor)||0):0;
const caixaDe=l=>Math.max(0,vp(l)-ptsDe(l));
const vp=l=>l.status==="pago"?(Number(l.valorPago??l.valor)||0):(pctLanc(l)?liqPrev(l):(Number(l.valor)||0));
window.finDescContrato=(c,classe,desc)=>{const k=contratoCfg(c); return k?(Number((k.desc||{})[clsDesc(classeCat(classe,desc||""))])||0)/100:0};
window.finContratoDaChave=ch=>ch?fnLanc.find(l=>l.chave===ch&&l.contrato)?.contrato||"":"";
const MAQS=()=>(typeof maquinas!=="undefined"?maquinas:[]), BFS=()=>(typeof benf!=="undefined"?benf:[]);
const norm=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const f2=v=>Number.isFinite(v)?v.toFixed(2).replace(".",","):"";
const addMes=(iso,n)=>{const [y,m,d]=iso.split("-").map(Number);const t=new Date(y,m-1+n,1);const ult=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();
  return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(Math.min(d,ult)).padStart(2,"0")}`};
const MESES=["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const mesLab=ym=>`${MESES[+ym.slice(5,7)-1]}/${ym.slice(2,4)}`;
const inicioPadrao=()=>`${safraDe(hoje())}-07-01`;
const inicio=()=>fnCfg.inicio||inicioPadrao();
const contaPadrao=()=>{let u=null; try{u=localStorage.getItem("fnUltConta")}catch{} return fnContas.find(c=>c.id===u)?.id||fnContas.find(c=>c.tipo==="banco")?.id||fnContas[0]?.id||""};
const lembraConta=id=>{try{localStorage.setItem("fnUltConta",id)}catch{}};
const nomeConta=id=>fnContas.find(c=>c.id===id)?.nome||(id?"Conta removida":"");
const catNome=k=>CURTO[k]||catInfo(k)?.l||k||"Sem categoria";
const dataLanc=l=>l.status==="pago"?(l.pagoEm||l.vencimento):l.vencimento;
const flash=(id,m)=>{const el=$(id); if(!el) return; el.textContent=m; clearTimeout(el._t); el._t=setTimeout(()=>el.textContent="",4000)};
const erroTxt=err=>err?.code==="quota_exceeded"?"Limite do banco de dados atingido.":"Não foi possível salvar. Tente de novo.";
const visivel=v=>{const el=$("#view-"+v); return el&&!el.hidden};

/* ---------- saldos ---------- */
function saldos(ate){
  const s={}, ini={};
  for(const c of fnContas){s[c.id]=(!ate||!c.dataInicial||c.dataInicial<=ate)?Number(c.saldoInicial)||0:0; ini[c.id]=c.dataInicial||""}
  const mexe=(id,d,v)=>{if(id in s&&d>=ini[id]&&(!ate||d<=ate)) s[id]+=v};
  for(const l of fnLanc){
    if(l.status!=="pago"||l.quitGraos) continue;
    const d=l.pagoEm||l.vencimento||"", v=caixaDe(l); if(!(v>0)&&l.quitPontos) continue;
    if(l.natureza==="transf"){mexe(l.contaId,d,-v); mexe(l.contaDestino,d,v)}
    else mexe(l.contaId,d,l.natureza==="receber"?v:-v);
  }
  return s;
}
const caixaTotal=s=>fnContas.filter(c=>c.tipo!=="cartao").reduce((t,c)=>t+(s[c.id]||0),0);
const cartaoTotal=s=>fnContas.filter(c=>c.tipo==="cartao").reduce((t,c)=>t+(s[c.id]||0),0);

/* ---------- pendências: o que já está lançado no Diário e ainda não entrou no Financeiro ---------- */
function pendencias(modo){ // modo: "atual" (a partir do início), "retro" (antes do início) ou "todas"
  const ini=inicio(), ign=new Set(fnCfg.ignorados||[]);
  const origens=new Set(fnLanc.map(l=>l.origem).filter(Boolean));
  const chaves=new Set(fnLanc.map(l=>l.chave).filter(Boolean));
  const nfs=new Set(fnLanc.filter(l=>l.nf).map(l=>nfKey(l.nf,l.pessoa)));
  const naFaixa=d=>modo==="todas"||(modo==="retro"?d<ini:d>=ini);
  const out=[], livre=(k,d)=>d&&naFaixa(d)&&!ign.has(k)&&!origens.has(k);
  // Estoque: entradas da mesma nota viram uma conta só, com os produtos discriminados
  const g=new Map();
  for(const e of (typeof estoque!=="undefined"?estoque:[])) for(const x of e.entradas||[]){
    if(!(Number(x.valorTotal)>0)||!x.data) continue;
    if(x.chave&&chaves.has(x.chave)) continue;
    if(x.doFinanceiro) continue; // lançada a partir de uma conta do Financeiro
    if(x.retirada) continue; // retirada de produto já pago no contrato
    if(x.devolucao) continue; // devolução de compra: abate no contrato/conta, não vira pendência
    if(x.colheitaId) continue; // semente própria guardada da colheita (valor = custo da cultura, não é compra)
    if(x.nf&&nfs.has(nfKey(x.nf,x.origem))) continue;
    const k=`est|${norm(x.origem)}|${x.nf?String(x.nf).replace(/^0+/,""):x.data}`;
    const p=g.get(k)||{k,natureza:"pagar",data:x.data,nf:x.nf||"",pessoa:x.origem||"",categoria:"insumos",fonte:"Estoque",itens:[],valor:0,chave:x.chave||""};
    p.itens.push({desc:`${e.comercial} — ${num(x.quantidade)} ${e.unidade}`,valor:Number(x.valorTotal),classe:e.classe}); p.valor+=Number(x.valorTotal); if(x.contrato&&!p.contrato) p.contrato=x.contrato;
    for(const a of x.anexos||[]) if(!(p.anexos||=[]).some(y=>y.id===a.id)) p.anexos.push(a);
    if(x.data<p.data) p.data=x.data; g.set(k,p);
  }
  for(const p of g.values()){p.categoria=catDosItens(p.itens); p.itens=p.itens.map(({classe,...i})=>i); p.descricao=`Compra de ${catNome(p.categoria).toLowerCase()}${p.nf?" — NF "+p.nf:""}`; if(livre(p.k,p.data)) out.push(p)}
  for(const d of (typeof diesel!=="undefined"?diesel:[])) if(d.tipo==="entrada"&&Number(d.valorTotal)>0){
    const k="ds|"+d.id; if(livre(k,d.data)) out.push({k,natureza:"pagar",data:d.data,descricao:`Diesel — ${num(d.litros)} L no tanque`,pessoa:d.fornecedor||"",nf:d.nf||"",valor:Number(d.valorTotal),categoria:"combustivel",fonte:"Abastecimento",itens:[]})}
  for(const d of (typeof diesel!=="undefined"?diesel:[])) if(d.tipo==="posto"&&Number(d.valorTotal)>0){ // abastecimento no posto (v157)
    const k="ds|"+d.id, v=Number(d.valorTotal);
    const ja=fnLanc.some(l=>l.natureza==="pagar"&&(!d.nf||!l.nf||String(l.nf).replace(/^0+/,"")===String(d.nf).replace(/^0+/,""))&&(!d.fornecedor||!l.pessoa||norm(l.pessoa)===norm(d.fornecedor))&&Math.abs(vp(l)-v)<=0.05&&Math.abs(dias(l.competencia||l.vencimento||d.data,d.data))<=7);
    if(!ja&&livre(k,d.data)) out.push({k,natureza:"pagar",data:d.data,descricao:`${d.combustivel||"Combustível"} — ${num(d.litros)} L · ${typeof nomeMaq==="function"?nomeMaq(d.maquinaId):""} (posto)`,pessoa:d.fornecedor||"",nf:d.nf||"",valor:v,categoria:"combustivel",fonte:"Abastecimento",itens:[]})}
  for(const x of (typeof manut!=="undefined"?manut:[])) if(Number(x.custoTotal)>0&&!x.finId){
    const k="mq|"+x.id; if(livre(k,x.data)) out.push({k,natureza:"pagar",data:x.data,descricao:`Manutenção — ${nomeMaq(x.maquinaId)}${(x.servicos||[]).length?" ("+x.servicos.join(", ")+")":""}`,pessoa:x.oficina||"",nf:"",valor:Number(x.custoTotal),categoria:"manutencao",fonte:"Máquinas",itens:(x.itens||[]).filter(i=>i.desc||i.valor).map(i=>({desc:i.desc||"Item",valor:i.valor}))})}
  for(const x of (typeof bfServ!=="undefined"?bfServ:[])) if(Number(x.custoTotal)>0&&x.status!=="pendente"&&!x.finId){
    const k="bf|"+x.id; if(livre(k,x.data)) out.push({k,natureza:"pagar",data:x.data,descricao:`${nomeBf(x.benfId)}${(x.servicos||[]).length?" — "+x.servicos.join(", "):""}`,pessoa:x.responsavel||"",nf:"",valor:Number(x.custoTotal),categoria:"benfeitorias",fonte:"Benfeitorias",itens:(x.itens||[]).filter(i=>i.desc||i.valor).map(i=>({desc:i.desc||"Item",valor:i.valor}))})}
  const recG=fnLanc.filter(l=>l.natureza==="receber"&&l.categoria==="graos");
  const vendaNoFin=m=>recG.some(l=>Math.abs(vp(l)-m.valorTotal)<=m.valorTotal*.01&&Math.abs(dias(l.competencia||l.vencimento,m.data))<=5);
  // venda de várias pessoas juntas (vendaId): uma conta a receber com o total + o repasse de cada funcionário/arrendatário
  const conj=new Map(); for(const m of (typeof graos!=="undefined"?graos:[])) if(m.tipo==="venda"&&m.vendaId&&!m.finId) (conj.get(m.vendaId)||conj.set(m.vendaId,[]).get(m.vendaId)).push(m);
  for(const [vid,ms] of conj){
    const tot=ms.reduce((a,m)=>a+(Number(m.valorTotal)||0),0), sc=ms.reduce((a,m)=>a+m.sacas,0), m0=ms[0], cu=m0.cultura, quem=m=>typeof titNome==="function"?titNome(m.titular||"lavoura"):(m.titular||"lavoura");
    if(!(tot>0)) continue;
    const k="grv|"+vid;
    if(livre(k,m0.data)&&!vendaNoFin({valorTotal:tot,data:m0.data})) out.push({k,natureza:"receber",data:m0.data,descricao:`Venda de ${num(sc)} sc de ${cu}`,pessoa:m0.contrato||m0.local||"",nf:"",valor:+tot.toFixed(2),categoria:"graos",fonte:"Grãos",
      itens:ms.map(m=>({desc:`${num(m.sacas)} sc de ${cu} de ${quem(m)} (${m.local||"sem local"}) a ${brl(m.valorTotal/m.sacas)}/sc`,valor:Number(m.valorTotal)||0}))});
    for(const m of ms) if((m.titular||"lavoura")!=="lavoura"&&Number(m.valorTotal)>0){const kr=`grr|${vid}|${m.titular}`;
      if(livre(kr,m0.data)) out.push({k:kr,natureza:"pagar",data:m0.data,descricao:`Repasse a ${quem(m)} — ${num(m.sacas)} sc de ${cu} vendidas`,pessoa:quem(m),nf:"",valor:+Number(m.valorTotal).toFixed(2),categoria:"repasse",fonte:"Grãos",
        itens:[{desc:`Parte de ${quem(m)} na venda de ${num(sc)} sc de ${cu}`,valor:Number(m.valorTotal)}]})}
  }
  for(const m of (typeof graos!=="undefined"?graos:[])) if(m.tipo==="venda"&&Number(m.valorTotal)>0&&!m.vendaId&&!m.finId&&!vendaNoFin(m)){
    const k="gr|"+m.id; if(livre(k,m.data)) out.push({k,natureza:"receber",data:m.data,descricao:`Venda de ${num(m.sacas)} sc de ${m.cultura}`,pessoa:m.contrato||m.local||"",nf:"",valor:Number(m.valorTotal),categoria:"graos",fonte:"Grãos",itens:[{desc:`${num(m.sacas)} sc de ${m.cultura} (${m.local||"sem local"}) a ${brl(m.valorTotal/m.sacas)}/sc`,valor:Number(m.valorTotal)}]})}
  return out.sort((a,b)=>b.data.localeCompare(a.data));
}

/* ---------- RESUMO ---------- */
function renderResumo(){
  const s=saldos(), h=hoje(), em30=addMes(h,1);
  const abertos=fnLanc.filter(l=>l.status!=="pago"&&l.natureza!=="transf");
  const soma=a=>a.reduce((t,l)=>t+vp(l),0);
  const pag30=abertos.filter(l=>l.natureza==="pagar"&&l.vencimento<=em30), rec30=abertos.filter(l=>l.natureza==="receber"&&l.vencimento<=em30);
  const venc=abertos.filter(l=>l.vencimento<h);
  const kpi=(l,v,sub,cls)=>`<div class="kpi${cls?" "+cls:""}"><span>${l}</span><b>${v}</b>${sub?`<small>${sub}</small>`:""}</div>`;
  const cart=cartaoTotal(s);
  $("#fn-kpis").innerHTML=[
    kpi("Saldo em caixa",brl(caixaTotal(s)),fnContas.length?`${fnContas.filter(c=>c.tipo!=="cartao").length} conta(s) e caixa`:"cadastre as contas abaixo"),
    kpi("A pagar em 30 dias",brl(soma(pag30)),`${pag30.length} conta${pag30.length===1?"":"s"}`),
    kpi("A receber em 30 dias",brl(soma(rec30)),`${rec30.length} conta${rec30.length===1?"":"s"}`),
    kpi(cart<0?"Fatura de cartão":"Vencidas",cart<0?brl(-cart):brl(soma(venc)),cart<0?`vencidas: ${brl(soma(venc))}`:`${venc.length} em atraso`,venc.length?"fn-neg":"")
  ].join("");
  const al=[];
  if(venc.length) al.push(`<div class="falta fn-al">${venc.length} conta${venc.length===1?"":"s"} vencida${venc.length===1?"":"s"} (${brl(soma(venc))}). <button type="button" class="link" data-fnir="vencidas">Ver</button></div>`);
  const pendA=pendencias("atual"), pendR=pendencias("retro"), pend=fnPendModo==="retro"?pendR:pendA;
  $("#fn-alertas").innerHTML=al.join(""); renderAgenda();
  $("#fn-alertas").querySelectorAll("[data-fnir]").forEach(b=>b.onclick=()=>{fnFiltro=b.dataset.fnir;show("fin_contas")});
  // contas
  $("#fn-contas").innerHTML=fnContas.length?fnContas.map(c=>`<article class="fn-conta" style="--c:var(${c.tipo==="cartao"?"--s2":c.tipo==="coop"?"--t-colheita":c.tipo==="especie"?"--s4":"--accent"})">
      <div class="rec-top"><b>${esc(c.nome)}</b><span class="note">${FN_TIPOS[c.tipo]||""}</span></div>
      <div class="fn-saldo ${(s[c.id]||0)<0?"neg":""}">${brl(s[c.id]||0)}</div>
      <div class="rec-actions"><button type="button" class="link" data-fcext="${c.id}">Extrato</button><button type="button" class="link" data-fced="${c.id}">Editar</button><button type="button" class="link danger" data-fcdel="${c.id}">Excluir</button></div>
    </article>`).join(""):`<div class="empty">Nenhuma conta cadastrada.<br>Cadastre a conta do banco, a da cooperativa, o caixinha em dinheiro e o cartão.</div>`;
  $("#fn-contas").querySelectorAll("[data-fced]").forEach(b=>b.onclick=()=>contaForm(fnContas.find(c=>c.id===b.dataset.fced)));
  $("#fn-contas").querySelectorAll("[data-fcext]").forEach(b=>b.onclick=()=>{lcConta=b.dataset.fcext; show("fin_caixa")});
  $("#fn-contas").querySelectorAll("[data-fcdel]").forEach(b=>b.onclick=()=>{
    const usos=fnLanc.filter(l=>l.contaId===b.dataset.fcdel||l.contaDestino===b.dataset.fcdel).length;
    if(usos){b.textContent=`Tem ${usos} lançamento(s): não dá para excluir`; return}
    confirmar(b,"Confirmar exclusão",async()=>{await db.collection("fin_contas").doc(b.dataset.fcdel).delete()})});
  renderFluxo(s); renderFamilia(); renderContratos(); renderRecs();
  // pendências
  const retro=fnPendModo==="retro";
  $("#fn-pend-modo").innerHTML=[["atual",`A partir de ${brDate(inicio())}`,pendA.length],["retro","Retroativos",pendR.length]].map(([k,l,n])=>`<button type="button" class="chip" aria-pressed="${k===fnPendModo}" data-k="${k}">${l}${n?` <b>${n}</b>`:""}</button>`).join("");
  $("#fn-pend-modo").querySelectorAll("button").forEach(b=>b.onclick=()=>{fnPendModo=b.dataset.k; renderResumo()});
  $("#fn-pend-txt").innerHTML=retro?
    `Lançamentos do Diário <b>anteriores a ${brDate(inicio())}</b>. Para o histórico, o mais rápido é <b>Já pago</b>: entra no livro caixa e no resultado da safra na data do Diário, sem mexer no saldo atual das contas (que conta a partir da data do saldo de cada conta). Se algum ainda estiver em aberto, use <b>Lançar</b>.`:
    `Compras, vendas e serviços lançados no Diário a partir de <b>${brDate(inicio())}</b> que ainda não estão no Financeiro. Toque em <b>Lançar</b> para escolher vencimento e forma de pagamento — nada é digitado de novo. <button type="button" class="link" id="fn-ini-ed">Mudar a data</button>`;
  $("#fn-ini-ed")?.addEventListener("click",iniEditar);
  $("#fn-pend-n").textContent=pend.length?`${pend.length} para lançar`:"";
  $("#fn-lote").hidden=!(retro&&pend.length>1);
  if(retro&&pend.length>1){
    const v=$("#fn-lote-c")?.value;
    $("#fn-lote").innerHTML=`<span>Lançar os <b>${pend.length}</b> como já pagos/recebidos na conta</span><select id="fn-lote-c" style="width:auto">${fnContas.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join("")||`<option value="">Cadastre uma conta acima</option>`}</select><button type="button" class="btn fn-mini" id="fn-lote-ok">Lançar todos</button><span class="note" id="fn-lote-st"></span>`;
    $("#fn-lote-c").value=v&&fnContas.some(c=>c.id===v)?v:contaPadrao();
    $("#fn-lote-ok").onclick=()=>confirmar($("#fn-lote-ok"),`Confirmar: lançar ${pend.length}`,async()=>{
      const c=$("#fn-lote-c").value; if(!c){$("#fn-lote-st").textContent="Cadastre uma conta primeiro.";return}
      let n=0; for(const p of pend){await jaPago(p,c); n++; if(n%5===0) $("#fn-lote-st").textContent=`Lançando… ${n} de ${pend.length}`}
    });
  }
  const max=40;
  $("#fn-pend").innerHTML=pend.length?pend.slice(0,max).map((p,i)=>`<article class="rec" style="--c:var(${p.natureza==="receber"?"--accent":"--t-aplicacao"})">
      <div class="rec-top"><span class="rec-tipo">${esc(p.descricao)}</span><span class="mov-q ${p.natureza==="receber"?"in":"out"}">${p.natureza==="receber"?"+":"−"}${brl(p.valor)}</span></div>
      <div class="rec-campos"><span>${brDate(p.data)}</span><span>De <b>${esc(p.fonte)}</b></span>${p.pessoa?`<span>${p.natureza==="receber"?"Comprador":"Fornecedor"} <b>${esc(p.pessoa)}</b></span>`:""}${p.itens.length>1?`<span>${p.itens.length} itens</span>`:""}</div>
      <div class="fn-baixa" id="pj-${i}" hidden></div>
      <div class="rec-actions"><button type="button" class="btn fn-mini" data-pdl="${i}">Lançar</button><button type="button" class="btn ghost fn-mini" data-pdp="${i}">${p.natureza==="receber"?"Já recebido":"Já pago"}</button><button type="button" class="link" data-pdi="${i}">Ignorar</button>${window.ligExcluirPend?`<button type="button" class="link danger" data-pdx="${i}">${p.fonte==="Estoque"?"Excluir do estoque":"Excluir do Diário"}</button>`:""}</div>
    </article>`).join("")+(pend.length>max?`<p class="note">Mostrando ${max} de ${pend.length}. Lance ou ignore estes para ver os outros.</p>`:""):
    `<div class="empty">${retro?"Nenhum lançamento antigo do Diário esperando.":"Tudo em dia: nada do Diário esperando para entrar no Financeiro."}</div>`;
  $("#fn-pend").querySelectorAll("[data-pdl]").forEach(b=>b.onclick=()=>{const p=pend[+b.dataset.pdl]; show("fin_contas"); formDePendencia(p)});
  const abrePj=i=>{
    const p=pend[i], box=$("#pj-"+i); fnPjAberto=p.k;
    box.hidden=false;
    box.innerHTML=`<div class="grid2"><div class="field"><label>${p.natureza==="receber"?"Recebido":"Pago"} em</label><input type="date" class="pj-d" value="${p.data}"></div>
      <div class="field"><label>Conta</label><select class="pj-c">${fnContas.map(c=>`<option value="${c.id}"${c.id===contaPadrao()?" selected":""}>${esc(c.nome)}</option>`).join("")||`<option value="">Cadastre uma conta acima</option>`}</select></div></div>
      <div class="row"><button type="button" class="btn fn-mini pj-ok">Confirmar</button><span class="falta pj-st"></span></div>`;
    box.querySelector(".pj-ok").onclick=async()=>{const c=box.querySelector(".pj-c").value; if(!c){box.querySelector(".pj-st").textContent="Cadastre uma conta primeiro.";return}
      box.querySelector(".pj-ok").disabled=true; fnPjAberto=null; try{await jaPago(p,c,box.querySelector(".pj-d").value||p.data); lembraConta(c)}catch(err){box.querySelector(".pj-st").textContent=erroTxt(err); box.querySelector(".pj-ok").disabled=false}};
  };
  $("#fn-pend").querySelectorAll("[data-pdp]").forEach(b=>b.onclick=()=>{const i=+b.dataset.pdp; if(!$("#pj-"+i).hidden){$("#pj-"+i).hidden=true; fnPjAberto=null; return} abrePj(i)});
  {const i=pend.slice(0,max).findIndex(p=>p.k===fnPjAberto); if(i>=0) abrePj(i)}
  $("#fn-pend").querySelectorAll("[data-pdx]").forEach(b=>b.onclick=()=>window.ligExcluirPend?.(pend[+b.dataset.pdx],b));
  $("#fn-pend").querySelectorAll("[data-pdi]").forEach(b=>b.onclick=()=>confirmar(b,"Confirmar: não lançar",async()=>{
    const p=pend[+b.dataset.pdi]; await salvaCfg({ignorados:[...(fnCfg.ignorados||[]),p.k]})}));
}
/* ---------- Contas com a família ---------- */
const NOMES_FAM=[[/nestor|\bpai\b/,"Nestor Griss"],[/mariang|\bmari\b|irma/,"Mariangélica Griss Livi"],[/\bluis\b/,"Luis Germano Griss"]];
const pessoaFam=l=>{if(l.categoria==="familia_pai") return "Nestor Griss"; /* v172: conta do pai paga por outra pessoa (ex.: Luis pagou e a lavoura reembolsou) é do pai */ const t=norm([l.pessoa,l.descricao].join(" ")); for(const [re,n] of NOMES_FAM) if(re.test(t)) return n; return l.pessoa||(l.categoria==="familia_pai"?"Nestor Griss":"Outros")};
let famAberto=null;
function renderFamilia(){
  const fam=fnLanc.filter(l=>l.natureza!=="transf"&&papel(l.categoria)==="familia"&&l.status==="pago");
  $("#fn-fam-box").hidden=!fam.length; if(!fam.length) return;
  const P={};
  for(const l of fam){const n=pessoaFam(l), x=P[n]||={saiu:0,entrou:0,n:0,ult:""}; x[l.natureza==="receber"?"entrou":"saiu"]+=vp(l); x.n++; const d=l.pagoEm||l.vencimento; if(d>x.ult) x.ult=d}
  $("#fn-fam").innerHTML=Object.entries(P).sort((a,b)=>(b[1].saiu+b[1].entrou)-(a[1].saiu+a[1].entrou)).map(([n,x])=>{const sal=x.saiu-x.entrou;
    return `<article class="fn-conta" style="--c:var(--t-benf)"><div class="rec-top"><b>${esc(n)}</b><span class="note">${x.n} lançamento${x.n===1?"":"s"}</span></div>
      <div class="fn-fam-l"><span>Saiu da lavoura</span><b class="mono">${brl(x.saiu)}</b></div><div class="fn-fam-l"><span>Entrou na lavoura</span><b class="mono">${brl(x.entrou)}</b></div>
      <div class="fn-fam-l fn-fam-t"><span>${sal>=0?"Lavoura repassou a mais":"Lavoura recebeu a mais"}</span><b class="mono">${brl(Math.abs(sal))}</b></div>
      <div class="rec-actions"><button type="button" class="link" data-famv="${esc(n)}">Ver lançamentos</button></div></article>`}).join("");
  $("#fn-fam").querySelectorAll("[data-famv]").forEach(b=>{b.textContent=famAberto===b.dataset.famv?"Esconder lançamentos":"Ver lançamentos";
    b.onclick=()=>{famAberto=famAberto===b.dataset.famv?null:b.dataset.famv; renderFamilia(); if(famAberto) setTimeout(()=>$("#fn-fam-ls").scrollIntoView({behavior:"smooth",block:"start"}),60)}});
  // v171: os lançamentos da pessoa aparecem aqui mesmo, cada um abre a conta
  const ls=$("#fn-fam-ls"), sel=famAberto&&P[famAberto]?fam.filter(l=>pessoaFam(l)===famAberto):null;
  ls.hidden=!sel; if(!sel){ls.innerHTML=""; return}
  sel.sort((a,b)=>String(b.pagoEm||b.vencimento||"").localeCompare(String(a.pagoEm||a.vencimento||""))||String(b.criadoEm||"").localeCompare(String(a.criadoEm||"")));
  ls.innerHTML=`<div class="fn-fam-cab"><b>Lançamentos com ${esc(famAberto)}</b> <span class="note">${sel.length} · toque para abrir</span><button type="button" class="link" id="fn-fam-x">Fechar</button></div>
    <div class="fn-fam-lista">${sel.map(l=>{const e=l.natureza==="receber"; return `<button type="button" class="fn-fam-it" data-famab="${l.id}">
      <span class="fn-fam-d mono">${brDate(l.pagoEm||l.vencimento)}</span>
      <span class="fn-fam-tx">${esc(l.descricao||catNome(l.categoria))}<small>${esc([l.pessoa,catNome(l.categoria),l.obs].filter(Boolean).join(" · "))}</small></span>
      <span class="fn-fam-v mono ${e?"ent":"sai"}">${e?"+ ":"− "}${brl(vp(l))}<small>${e?"entrou na lavoura":"saiu da lavoura"}</small></span></button>`}).join("")}</div>`;
  $("#fn-fam-x").onclick=()=>{famAberto=null; renderFamilia()};
  ls.querySelectorAll("[data-famab]").forEach(b=>b.onclick=()=>window.finEditar(b.dataset.famab));
}
/* ---------- Contratos e pedidos ---------- */
function renderContratos(){
  const G={};
  for(const l of fnLanc) if(l.contrato&&l.natureza!=="transf"){const x=G[l.contrato]||={pessoa:l.pessoa,total:0,aberto:0,prox:"",n:0,cats:new Set()}; x.total+=vp(l); x.n++; x.cats.add(catNome(l.categoria));
    if(l.status!=="pago"){x.aberto+=vp(l); if(!x.prox||l.vencimento<x.prox) x.prox=l.vencimento}}
  // cadastrados que ainda não têm nota (contrato novo): aparecem pelo valor total do cadastro
  for(const [k,c] of Object.entries(fnCfg.contratos||{})) if(c&&!G[k]&&!c.quitado&&(c.valorTotal||c.vencimento||c.fornecedor)){const cc=cdCult(c); G[k]={pessoa:c.fornecedor||"",total:Number(c.valorTotal)||0,aberto:Number(c.valorTotal)||0.005,prox:c.vencimento||"9999-12-31",n:0,cats:new Set([[cc.cultura,cc.safra?safraLab(cc.safra):""].filter(Boolean).join(" ")||"cadastrado"]),semNota:true}}
  const ab=Object.entries(G).filter(([,x])=>x.aberto>0.004).sort((a,b)=>a[1].prox.localeCompare(b[1].prox));
  $("#fn-ctr-box").hidden=!ab.length; if(!ab.length) return;
  $("#fn-ctr-n").textContent=`${ab.length} em aberto · ${brl(ab.reduce((t,[,x])=>t+x.aberto,0))}`;
  $("#fn-ctr").innerHTML=ab.slice(0,30).map(([c,x])=>`<button type="button" class="fn-lx fn-ctr-i" data-ctr="${esc(c)}"><div><b>${esc(ctrTxt(c))}${x.pessoa?` · ${esc(x.pessoa)}`:""}</b>
      <small>${esc([...x.cats].join(", "))}${x.prox&&x.prox<"9999"?` · vence ${brDate(x.prox)}`:""}${x.semNota?" · ainda sem notas":""}</small></div><span class="mono">${x.semNota?(x.total?brl(x.total):"–")+"<small>contrato</small>":`${brl(x.aberto)}<small>de ${brl(x.total)}</small>`}</span></button>`).join("");
  $("#fn-ctr").querySelectorAll("[data-ctr]").forEach(b=>b.onclick=()=>window.ctrRelatorio?window.ctrRelatorio(b.dataset.ctr):window.finVerContrato(b.dataset.ctr));
}
/* ---------- Descontos dos contratos (editor) ---------- */
let cdExtra=[];
const cdAnx={}; let cdAbertos=new Set();
// cultura antiga em texto livre ("Soja 26/27") vira cultura + safra
const cdCult=c=>{const t=String(c?.cultura||"").trim(), m=t.match(/(\d{2})\s*\/\s*(\d{2})/);
  return {cultura:t.replace(/\s*(safra\s*)?\d{2}\s*\/\s*\d{2}\s*/i," ").trim(), safra:c?.safra!=null&&c.safra!==""?Number(c.safra):m?2000+Number(m[1]):null}};
const cdCompleto=c=>!!(c&&c.fornecedor&&c.cultura&&(c.valorTotal||c.vencimento));
function renderDescontos(){
  const box=$("#fn-cdesc"); if(!box) return;
  // guarda o que está sendo digitado (e os arquivos já enviados) antes de redesenhar
  const rasc=box.querySelector(".fn-cd")?leDescontos(true):{};
  box.querySelectorAll(".fn-cd[open]").forEach(d=>cdAbertos.add(d.dataset.k));
  const G={};
  for(const l of fnLanc) if(l.contrato&&l.natureza==="pagar"){const x=G[l.contrato]||={pessoa:l.pessoa,n:0,total:0,cats:new Set()}; x.n++; x.total+=Number(l.valor)||0; x.cats.add(catNome(l.categoria))}
  const cs=fnCfg.contratos||{};
  const ks=[...new Set([...cdExtra,...Object.keys(cs),...Object.keys(G)])].sort((a,b)=>(cdExtra.includes(b)?1:0)-(cdExtra.includes(a)?1:0)||(cs[b]?1:0)-(cs[a]?1:0)||a.localeCompare(b,"pt-BR",{numeric:true}));
  const y0=safraDe(todayISO()), safras=[y0+1,y0,y0-1,y0-2,y0-3];
  const culturas=(typeof propCfg!=="undefined"?propCfg.culturas:null)||["Soja","Milho","Feijão","Trigo","Cevada","Aveia"];
  const forn=new Set([...(typeof propCfg!=="undefined"?propCfg.depositos:[]),...fnLanc.filter(l=>l.natureza==="pagar"&&l.contrato&&l.pessoa).map(l=>l.pessoa),...Object.values(cs).map(c=>c?.fornecedor).filter(Boolean)]);
  $("#fn-cd-forn").innerHTML=[...forn].map(x=>`<option value="${esc(x)}">`).join("");
  const nCad=Object.keys(cs).length;
  $("#fn-cdesc-n").textContent=`${ks.length} contrato${ks.length===1?"":"s"}/pedido${ks.length===1?"":"s"}${nCad<ks.length?` · ${ks.length-nCad} sem cadastro`:""}`;
  box.innerHTML=ks.length?ks.map(k=>{const c={...(cs[k]||{}),...(rasc[k]||{})}, g=G[k], d=c.desc||{}, cc=cdCult(c);
    if(!c.fornecedor&&g?.pessoa) c.fornecedor=g.pessoa;
    const cOpts=[...new Set([...culturas,...(cc.cultura?[cc.cultura]:[])])], sOpts=[...new Set([...safras,...(cc.safra?[cc.safra]:[])])].sort((a,b)=>b-a);
    const nAnx=(c.anexos||[]).length+(window.docDoContrato?.(k)||[]).reduce((s,d)=>s+(d.anexos||[]).length,0), pcts=DESC_CLS.filter(([ck])=>d[ck]).map(([ck,cl])=>`${String(d[ck]).replace(".",",")}% ${cl.split(" ")[0].toLowerCase()}`).join(" · ");
    const linha=[c.fornecedor,[cc.cultura,cc.safra?safraLab(cc.safra):""].filter(Boolean).join(" "),c.valorTotal?brl(c.valorTotal):g?`${g.n} nota${g.n>1?"s":""} · ${brl(g.total)}`:"",c.vencimento?"vence "+brDate(c.vencimento):""].filter(Boolean).join(" · ");
    return `<details class="fn-cd" data-k="${esc(k)}"${cdAbertos.has(k)?" open":""}>
      <summary class="fn-cd-top"><span><b>${esc(ctrTxt(k))}</b>${c.quitado?` <span class="fn-cd-ok">✓ pago</span>`:""}${!cs[k]&&!rasc[k]?` <span class="fn-cd-falta">falta cadastrar</span>`:""}<small>${esc(linha||"toque para preencher")}${pcts?`<br>Desconto: ${esc(pcts)}`:""}</small></span><span class="fn-cd-anxn">${nAnx?`📎 ${nAnx}`:""}</span></summary>
      <div class="fn-cd-corpo">
      <div class="grid2"><div class="field"><label>Fornecedor</label><input class="cd-forn" list="fn-cd-forn" value="${esc(c.fornecedor||"")}" placeholder="Ex.: Coamo, Casarão"></div>
        <div class="field"><label>Cultura</label><select class="cd-cult"><option value="">—</option>${cOpts.map(x=>`<option${x===cc.cultura?" selected":""}>${esc(x)}</option>`).join("")}</select></div>
        <div class="field"><label>Safra</label><select class="cd-safra"><option value="">—</option>${sOpts.map(y=>`<option value="${y}"${y===cc.safra?" selected":""}>${safraLab(y)}</option>`).join("")}</select></div>
        <div class="field"><label>Observação</label><input class="cd-obs" value="${esc(c.obs||"")}" placeholder="Ex.: plano safra, entrega futura"></div></div>
      <div class="grid2"><div class="field"><label>Valor total (R$)</label><input class="cd-vt" inputmode="decimal" value="${c.valorTotal?fmt2(c.valorTotal):""}" placeholder="Preço cheio, retirado ou não"></div>
        <div class="field"><label>Vencimento</label><input class="cd-venc" type="date" value="${esc(c.vencimento||"")}"></div>
        <div class="field"><label>Desconto por pagar antes (% ao mês)</label><span class="dv-pct"><input class="cd-ant" inputmode="decimal" value="${c.antecipa!=null?String(c.antecipa).replace(".",","):""}" placeholder="0">%</span></div>
        <div class="field"><label>O que falta retirar é</label><select class="cd-resto">${DESC_CLS.map(([ck,cl])=>`<option value="${ck}"${(c.restoCls||"defensivos")===ck?" selected":""}>${cl}</option>`).join("")}</select></div></div>
      <p class="note fn-cd-sub">Desconto no pagamento, por tipo de produto</p>
      <div class="fn-cd-g">${DESC_CLS.map(([ck,cl])=>`<label class="fn-cd-p"><span>${cl}</span><span class="dv-pct"><input class="cd-${ck}" inputmode="decimal" value="${d[ck]!=null?String(d[ck]).replace(".",","):""}" placeholder="0">%</span></label>`).join("")}</div>
      <div class="field"><label>Papéis do contrato (foto, PDF ou arquivo)</label><div class="cd-anx"></div></div>
      ${(()=>{const ds=window.docDoContrato?.(k)||[]; return ds.length?`<div class="note fn-cd-docs">Em Documentos, ligados a este contrato: ${ds.map(d=>`<span class="fn-cd-doc"><b>${esc(d.titulo)}</b> ${window.anxLinks?window.anxLinks(d.anexos||[],"Foto"):""}</span>`).join("")}</div>`:""})()}
      ${g?`<p class="note">${g.n} conta${g.n>1?"s":""} no Financeiro · ${brl(g.total)} · ${esc([...g.cats].join(", "))}</p>`:""}
      ${c.quitado?`<p class="note">✓ Contrato pago em ${brDate(c.quitado)}${c.quitadoValor?` · ${brl(c.quitadoValor)}`:""}. As notas que chegarem depois entram no estoque como retirada já paga.</p>`:""}
      <div class="row">${window.ctrRelatorio?`<button type="button" class="link" data-cdrel="${esc(k)}">📄 Relatório do contrato</button>`:""}${!g&&(cs[k]||cdExtra.includes(k))?`<button type="button" class="link danger" data-cddel="${esc(k)}">Excluir este cadastro</button>`:""}</div>
      </div>
    </details>`}).join(""):`<div class="empty">Nenhum contrato ainda. Use "+ Novo contrato ou pedido" acima; os números também aparecem aqui sozinhos quando uma nota com contrato ou pedido é lançada.</div>`;
  for(const el of box.querySelectorAll(".fn-cd")){const k=el.dataset.k, c={...(cs[k]||{}),...(rasc[k]||{})};
    // o arquivo fica guardado na hora (não precisa tocar em Salvar)
    cdAnx[k]=window.anxCampo?window.anxCampo(el.querySelector(".cd-anx"),{rotulo:"Anexar foto ou PDF do contrato",accept:"image/*,application/pdf,.pdf,.doc,.docx,.xls,.xlsx",muda:()=>cdSalvaAnx(k)}):null;
    cdAnx[k]?.set(c.anexos||[]);
  }
  box.querySelectorAll("[data-cdrel]").forEach(b=>b.onclick=()=>window.ctrRelatorio(b.dataset.cdrel));
  box.querySelectorAll("[data-cddel]").forEach(b=>b.onclick=()=>confirmar(b,"Confirmar: excluir o cadastro",async()=>{const k=b.dataset.cddel; cdExtra=cdExtra.filter(x=>x!==k); const r={...(fnCfg.contratos||{})}; delete r[k]; await salvaCfg({contratos:r}); delete cdAnx[k]; box.querySelector(`.fn-cd[data-k="${CSS.escape(k)}"]`)?.remove(); renderDescontos()}));
}
async function cdSalvaAnx(k){
  try{const el=$(`#fn-cdesc .fn-cd[data-k="${CSS.escape(k)}"]`), r=leDescontos(true)[k]||{}; await salvaCfg({contratos:{...(fnCfg.contratos||{}),[k]:{...((fnCfg.contratos||{})[k]||{}),...r}}}); flash("#fn-cdesc-st","Papel do contrato guardado."); if(el) el.querySelector(".fn-cd-anxn").textContent=(r.anexos||[]).length?`📎 ${r.anexos.length}`:""}
  catch(e){flash("#fn-cdesc-st",erroTxt(e))}
}
function leDescontos(tudo){
  const out={}, num2=v=>{const n=parseNum(v); return Number.isFinite(n)&&n>0?+n.toFixed(4):null};
  for(const el of document.querySelectorAll("#fn-cdesc .fn-cd")){
    const k=el.dataset.k, desc={}; let tem=false;
    for(const [ck] of DESC_CLS){const v=num2(el.querySelector(".cd-"+ck).value); if(v!=null){desc[ck]=v; tem=true}}
    const q=s=>el.querySelector(s), fornecedor=q(".cd-forn").value.trim(), cultura=q(".cd-cult").value.trim(), sf=q(".cd-safra").value, safra=sf?Number(sf):null, obs=q(".cd-obs").value.trim();
    const vt=num2(q(".cd-vt").value), venc=q(".cd-venc").value||"", ant=num2(q(".cd-ant").value), resto=q(".cd-resto").value, anexos=cdAnx[k]?.get()||[];
    const ant0=(fnCfg.contratos||{})[k]||{};
    if(tudo||tem||fornecedor||cultura||safra||obs||vt||venc||ant||anexos.length||ant0.quitado||ant0.criado||cdExtra.includes(k)){
      out[k]={...ant0,fornecedor,cultura,safra,obs,desc,valorTotal:vt,vencimento:venc,antecipa:ant,restoCls:resto,anexos,...(ant0.criado||!cdExtra.includes(k)?{}:{criado:new Date().toISOString()})}}
  }
  return out;
}
/* ---------- Contas que se repetem todo mês ---------- */
function renderRecs(){
  const rs=(fnCfg.recorrentes||[]).filter(r=>r.ativa!==false);
  $("#fn-recs-box").hidden=!rs.length; if(!rs.length) return;
  $("#fn-recs").innerHTML=rs.map(r=>`<article class="rec" style="--c:var(--muted)"><div class="rec-top"><span class="rec-tipo">${esc(r.descricao)}</span><span class="mov-q ${r.natureza==="receber"?"in":"out"}">${brl(r.valor)}</span></div>
    <div class="rec-campos"><span>Todo dia <b>${r.dia}</b></span><span>${esc(catNome(r.categoria))}</span>${r.pessoa?`<span>${esc(r.pessoa)}</span>`:""}<span>desde ${mesLab(r.inicio)}</span></div>
    <div class="rec-actions"><button type="button" class="link danger" data-recp="${r.id}">Parar de repetir</button></div></article>`).join("");
  $("#fn-recs").querySelectorAll("[data-recp]").forEach(b=>b.onclick=()=>confirmar(b,"Confirmar: parar",async()=>{
    await salvaCfg({recorrentes:(fnCfg.recorrentes||[]).map(r=>r.id===b.dataset.recp?{...r,ativa:false}:r)})}));
}
let gerando=false;
async function gerarRecorrentes(){
  if(gerando||!db||!fnCarregou) return;
  const rs=fnCfg.recorrentes||[], ate=addMes(hoje().slice(0,7)+"-01",1).slice(0,7); // cria até o mês que vem
  if(!rs.some(r=>r.ativa!==false&&r.geradoAte<ate)) return;
  gerando=true;
  try{
    const novos=[];
    for(const r of rs){
      if(r.ativa===false||r.geradoAte>=ate){novos.push(r);continue}
      let m=addMes(r.geradoAte+"-01",1).slice(0,7);
      while(m<=ate){
        const ult=new Date(+m.slice(0,4),+m.slice(5,7),0).getDate(), v=`${m}-${String(Math.min(r.dia,ult)).padStart(2,"0")}`;
        await db.collection("fin_lanc").doc(`rec_${r.id}_${m.replace("-","")}`).set({natureza:r.natureza||"pagar",descricao:r.descricao,pessoa:r.pessoa||"",categoria:r.categoria,forma:r.forma||"avista",
          competencia:v,vencimento:v,valor:r.valor,status:"aberto",nf:"",titular:"",itens:[],obs:"",contrato:r.contrato||"",cultura:r.cultura||"",talhoes:r.talhoes||[],safra:null,origem:`rec|${r.id}|${m}`,criadoEm:new Date().toISOString()});
        m=addMes(m+"-01",1).slice(0,7);
      }
      novos.push({...r,geradoAte:ate});
    }
    await salvaCfg({recorrentes:novos});
  }catch(e){console.error(e)} finally{gerando=false}
}
/* ---------- Editor de categorias ---------- */
let catsRascunho=null;
function renderCats(){
  const box=$("#fn-cats"); if(!box) return;
  catsRascunho={pagar:cats("pagar").map(c=>({...c})),receber:cats("receber").map(c=>({...c}))};
  const usadas=new Set(fnLanc.map(l=>l.categoria));
  const bloco=nat=>`<h4 class="fn-cat-h">${nat==="pagar"?"Despesas (a pagar)":"Receitas (a receber)"}</h4>`+catsRascunho[nat].map((c,i)=>`<div class="fn-cat-row" data-nat="${nat}" data-i="${i}">
      <input class="fc-l" value="${esc(c.l)}" aria-label="Nome da categoria">
      <select class="fc-p" aria-label="Como entra no resultado">${Object.entries(PAPEIS[nat]).map(([k,l])=>`<option value="${k}"${k===c.papel?" selected":""}>${l}</option>`).join("")}</select>
      <button type="button" class="rm" aria-label="Apagar categoria" ${usadas.has(c.k)||CAT_PADRAO[nat].some(([k])=>k===c.k)?"disabled title='Em uso ou padrão'":""}>×</button></div>`).join("")+
    `<button type="button" class="link" data-addcat="${nat}">+ Nova categoria de ${nat==="pagar"?"despesa":"receita"}</button>`;
  box.innerHTML=bloco("pagar")+bloco("receber");
  box.querySelectorAll(".fn-cat-row").forEach(r=>{const c=catsRascunho[r.dataset.nat][+r.dataset.i];
    r.querySelector(".fc-l").oninput=e=>c.l=e.target.value; r.querySelector(".fc-p").onchange=e=>c.papel=e.target.value;
    r.querySelector(".rm").onclick=()=>{c.apagar=true; r.remove()}});
  box.querySelectorAll("[data-addcat]").forEach(b=>b.onclick=()=>{const nat=b.dataset.addcat;
    const row=document.createElement("div"); row.className="fn-cat-row"; const c={k:"c_"+rid(),l:"",papel:nat==="pagar"?"custo":"receita",nova:true}; catsRascunho[nat].push(c);
    row.innerHTML=`<input class="fc-l" placeholder="Nome da nova categoria" aria-label="Nome da categoria"><select class="fc-p" aria-label="Como entra no resultado">${Object.entries(PAPEIS[nat]).map(([k,l])=>`<option value="${k}"${k===c.papel?" selected":""}>${l}</option>`).join("")}</select><button type="button" class="rm" aria-label="Apagar categoria">×</button>`;
    row.querySelector(".fc-l").oninput=e=>c.l=e.target.value; row.querySelector(".fc-p").onchange=e=>c.papel=e.target.value; row.querySelector(".rm").onclick=()=>{c.apagar=true; row.remove()};
    b.before(row); row.querySelector(".fc-l").focus()});
}
async function salvarCats(){
  if(!catsRascunho) return;
  const limpa=a=>a.filter(c=>!c.apagar&&c.l.trim()).map(({k,l,papel})=>({k,l:l.trim(),papel}));
  try{await salvaCfg({categorias:{pagar:limpa(catsRascunho.pagar),receber:limpa(catsRascunho.receber)}}); flash("#fn-cats-st","Categorias salvas."); renderCats(); fnSetNat(fnNat)}
  catch(err){flash("#fn-cats-st",erroTxt(err))}
}

/* Lança uma pendência do Diário direto como já paga/recebida (histórico) */
async function jaPago(p,conta,data){
  const d=data||p.data, b={natureza:p.natureza,descricao:p.descricao,pessoa:p.pessoa||"",categoria:p.categoria,forma:"avista",competencia:p.data,vencimento:d,
    valor:+Number(p.valor).toFixed(2),status:"pago",pagoEm:d,contaId:conta,nf:p.nf||"",titular:"",itens:p.itens||[],origem:p.k,obs:"",criadoEm:new Date().toISOString()};
  if(p.chave) b.chave=p.chave;
  await db.collection("fin_lanc").add(b);
}
const cfgDoc=()=>({inicio:fnCfg.inicio||null,ignorados:fnCfg.ignorados||[],categorias:fnCfg.categorias||null,recorrentes:fnCfg.recorrentes||[],apelidos:fnCfg.apelidos||{},contratos:fnCfg.contratos||{},corretivoSafras:fnCfg.corretivoSafras??null});
/* calcário/gesso: custo geral dividido em N safras (v151) */
const corrN=()=>Math.max(1,Math.min(6,Math.round(Number(fnCfg.corretivoSafras)||3)));
window.finCorrN=corrN;
async function salvaCfg(mud){fnCfg={...fnCfg,...mud}; await db.collection("config").doc("financeiro").set(cfgDoc())}
function iniEditar(){
  const box=$("#fn-pend-txt");
  box.innerHTML=`<span class="row">Trazer do Diário o que foi lançado a partir de <input type="date" id="fn-ini" value="${inicio()}" style="width:auto"> <button type="button" class="btn fn-mini" id="fn-ini-ok">Salvar</button></span>`;
  $("#fn-ini-ok").onclick=async()=>{const v=$("#fn-ini").value; if(!v) return; try{await salvaCfg({inicio:v})}catch{} renderResumo()};
}

/* Fluxo de caixa mensal: realizado (pago/recebido) para trás, previsto (em aberto) para frente */
function renderFluxo(s){
  const h=hoje(), ymH=h.slice(0,7);
  const meses=Array.from({length:12},(_,i)=>addMes(h.slice(0,7)+"-01",i-5).slice(0,7));
  const M=Object.fromEntries(meses.map(m=>[m,{ent:0,sai:0,pEnt:0,pSai:0}]));
  for(const l of fnLanc){
    if(l.natureza==="transf"||l.quitGraos||l.semCaixa) continue;
    if(l.status==="pago"){const ym=(l.pagoEm||l.vencimento||"").slice(0,7); if(M[ym]) M[ym][l.natureza==="receber"?"ent":"sai"]+=caixaDe(l)}
    else{let ym=(l.vencimento||"").slice(0,7); if(ym<ymH) ym=ymH; if(M[ym]) M[ym][l.natureza==="receber"?"pEnt":"pSai"]+=vp(l)}
  }
  // saldo no fim de cada mês: hoje para trás (tirando o realizado) e para frente (somando o previsto)
  const atual=caixaTotal(s)+cartaoTotal(s), fim={};
  let acc=atual;
  for(let i=meses.indexOf(ymH);i>=0;i--){const m=meses[i]; fim[m]=acc; acc-=M[m].ent-M[m].sai}
  // o mês atual ainda tem o previsto pela frente
  acc=atual+M[ymH].pEnt-M[ymH].pSai; fim[ymH]=acc;
  for(let i=meses.indexOf(ymH)+1;i<meses.length;i++){const m=meses[i]; acc+=M[m].pEnt-M[m].pSai; fim[m]=acc}
  $("#fn-fluxo-leg").innerHTML=`<span><i style="background:var(--s3)"></i>Entradas</span><span><i style="background:var(--s2)"></i>Saídas</span><span><i class="fn-prev"></i>Previsto (em aberto)</span><span><i class="p" style="border-top-color:var(--s1);border-top-style:solid"></i>Saldo no fim do mês</span>`;
  const el=$("#fn-fluxo"), W=Math.max(300,el.clientWidth||600), H=W<500?220:260, L=50,R=6,T=12,B=26, cw=(W-L-R)/12, bw=Math.min(16,cw*.32);
  const vals=meses.flatMap(m=>[M[m].ent+M[m].pEnt,M[m].sai+M[m].pSai,Math.abs(fim[m])]); const mx=Math.max(1,...vals);
  const mn=Math.min(0,...meses.map(m=>fim[m]));
  const passo=(()=>{const r=(mx-mn)/4,p=10**Math.floor(Math.log10(r||1));return [1,2,2.5,5,10].map(x=>x*p).find(x=>x>=r)})();
  const top=Math.ceil(mx/passo)*passo, bot=Math.floor(mn/passo)*passo;
  const y=v=>T+(H-T-B)*(top-v)/(top-bot||1);
  const k=v=>Math.abs(v)>=1e6?num(v/1e6)+"mi":Math.abs(v)>=1000?num(v/1000)+"k":num(v);
  let g=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Fluxo de caixa mês a mês">`;
  for(let v=bot;v<=top+1e-9;v+=passo) g+=`<line class="grid" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L-6}" y="${y(v)+4}" text-anchor="end">${k(v)}</text>`;
  const pts=[];
  meses.forEach((m,i)=>{const x0=L+cw*i, cx=x0+cw/2, d=M[m];
    const tip=`<b>${mesLab(m)}</b>${m===ymH?" (este mês)":""}<br>Entradas: <b>${brl(d.ent)}</b>${d.pEnt?` + previsto ${brl(d.pEnt)}`:""}<br>Saídas: <b>${brl(d.sai)}</b>${d.pSai?` + previsto ${brl(d.pSai)}`:""}<br>Saldo no fim: <b>${brl(fim[m])}</b>`;
    g+=`<rect class="hit" x="${x0}" y="${T}" width="${cw}" height="${H-T-B}" data-tip="${esc(tip)}"/><g class="mk">`;
    const barra=(xx,real,prev,cor)=>{let s2=""; if(real>0) s2+=`<rect x="${xx}" y="${y(real)}" width="${bw}" height="${Math.max(1,y(0)-y(real))}" rx="2" style="fill:var(${cor})"/>`;
      if(prev>0) s2+=`<rect x="${xx}" y="${y(real+prev)}" width="${bw}" height="${Math.max(1,y(real)-y(real+prev)-(real>0?1:0))}" rx="2" style="fill:var(${cor});opacity:.35"/>`; return s2};
    g+=barra(cx-bw-1,d.ent,d.pEnt,"--s3")+barra(cx+1,d.sai,d.pSai,"--s2")+`</g>`;
    const rot=cw<46?MESES[+m.slice(5,7)-1]+(i===0||m.endsWith("-01")?"/"+m.slice(2,4):""):mesLab(m);
    if(cw>=30||i%2===0||m===ymH) g+=`<text class="ax" x="${cx}" y="${H-8}" text-anchor="middle"${m===ymH?' style="font-weight:700;fill:var(--ink)"':""}>${rot}</text>`;
    pts.push([cx,y(fim[m])]);
  });
  g+=`<line x1="${L+cw*meses.indexOf(ymH)}" x2="${L+cw*meses.indexOf(ymH)}" y1="${T}" y2="${H-B}" stroke="var(--muted)" stroke-dasharray="3 3"/>`;
  g+=`<polyline points="${pts.map(p=>p.join(",")).join(" ")}" fill="none" stroke="var(--s1)" stroke-width="2" pointer-events="none"/>`+pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="2.6" fill="var(--s1)" pointer-events="none"/>`).join("");
  el.innerHTML=g+"</svg>";
  ligaTips(el.parentElement);
  $("#fn-fluxo-tbl").innerHTML=`<table class="tbl"><thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Saldo no fim</th></tr></thead><tbody>${meses.map(m=>{const d=M[m];
    return `<tr${m===ymH?' class="fn-hoje"':""}><td>${mesLab(m)}${m>ymH?" (previsto)":m===ymH?" (este mês)":""}</td><td>${brl(d.ent+d.pEnt)}</td><td>${brl(d.sai+d.pSai)}</td><td class="${fim[m]<0?"fn-neg":""}">${brl(fim[m])}</td></tr>`}).join("")}</tbody></table>`;
}

/* ---------- cartão de crédito (v136): compra no cartão = conta a pagar no vencimento de cada fatura ---------- */
const cartoes=()=>fnContas.filter(c=>c.tipo==="cartao");
const diaEm=(y,m,d)=>{const ult=new Date(y,m+1,0).getDate(); const t=new Date(y,m,Math.min(d,ult)); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`};
// compra até o dia anterior ao fechamento entra na fatura que fecha neste mês; no dia do fechamento ou depois, na do mês seguinte
function fatVenc(c,iso,k=0){ if(!c?.fechamento||!c?.vencDia||!iso) return null;
  const [y,m,d]=iso.split("-").map(Number); let mf=m-1+(d>=c.fechamento?1:0)+k;
  const mv=mf+(c.vencDia<=c.fechamento?1:0);
  return {fecha:diaEm(y,mf,c.fechamento),venc:diaEm(y,mv,c.vencDia)} }
window.finFatVenc=fatVenc;
function ccVis(){
  const on=fnNat==="pagar"&&$("#fn-forma").value==="cartao", cs=cartoes(); $("#fn-cc-box").hidden=!on; if(!on) return false;
  const v=$("#fn-cc").value; $("#fn-cc").innerHTML=cs.length?cs.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join(""):`<option value="">Nenhum cartão cadastrado</option>`;
  if(v&&cs.some(c=>c.id===v)) $("#fn-cc").value=v; $("#fn-cc-nf").hidden=$("#fn-cc-modo").value!=="parc"; return true}
function ccAplica(){
  if(!ccVis()) return; const c=cartoes().find(x=>x.id===$("#fn-cc").value), st=$("#fn-cc-st");
  if(!c){st.innerHTML=`Cadastre o cartão em <b>Resumo → Contas → + Nova conta</b> (tipo Cartão de crédito), com o dia de fechamento e de vencimento da fatura.`; return}
  const d=$("#fn-data").value||hoje(), f0=fatVenc(c,d);
  if(!f0){st.innerHTML=`Falta informar no cartão <b>${esc(c.nome)}</b> o dia de fechamento e o de vencimento da fatura (Resumo → Contas → Editar).`; return}
  const n=$("#fn-cc-modo").value==="parc"?Math.max(1,Math.min(48,parseInt($("#fn-cc-n").value)||1)):1;
  const atual=parcsLer(), total=atual.reduce((t,p)=>t+(p.valor>0?p.valor:0),0)||itensLer().reduce((t,i)=>t+(i.valor>0?i.valor:0),0);
  const cada=Math.floor(total/n*100)/100;
  parcsRender(Array.from({length:n},(_,i)=>({venc:fatVenc(c,d,i).venc,valor:total>0?(i===n-1?+(total-cada*(n-1)).toFixed(2):cada):null})));
  st.innerHTML=`Compra em ${brDate(d)}: entra na fatura que fecha em <b>${brDate(f0.fecha)}</b> e vence em <b>${brDate(f0.venc)}</b>.${n>1?` ${n} parcelas, uma em cada fatura (até ${brDate(fatVenc(c,d,n-1).venc)}).`:""} Fica em "A pagar" até você pagar a fatura (Contas → Faturas do cartão).`;
}
/* faturas em aberto: compras com cartaoId agrupadas por cartão + vencimento */
const fatAbertos=new Set();
function renderFaturas(){
  const box=$("#fn-fat-box"); if(!box) return;
  const ab=fnLanc.filter(l=>l.cartaoId&&l.natureza==="pagar"&&l.status!=="pago");
  if(!ab.length){box.innerHTML="";return}
  const g=new Map(); for(const l of ab){const k=l.cartaoId+"|"+l.vencimento; (g.get(k)||g.set(k,[]).get(k)).push(l)}
  const h=hoje(), porC=new Map(); for(const [k,ls] of g){const [cid,v]=k.split("|"); (porC.get(cid)||porC.set(cid,[]).get(cid)).push({k,v,ls})}
  const contasPg=fnContas.filter(c=>c.tipo!=="cartao");
  box.innerHTML=`<h3 class="sub-h">💳 Faturas do cartão</h3>`+[...porC].map(([cid,fs])=>{const c=fnContas.find(x=>x.id===cid);
    fs.sort((a,b)=>a.v.localeCompare(b.v)); const prox=fs.slice(0,3), resto=fs.slice(3);
    return prox.map(({k,v,ls})=>{const t=ls.reduce((s,l)=>s+vp(l),0), venc=v<h;
      return `<details class="fn-fat ${venc?"venc":""}" data-fat="${esc(k)}" ${fatAbertos.has(k)?"open":""}><summary><b>${esc(c?.nome||"Cartão")}</b> · fatura ${venc?"vencida em":"vence"} ${brDate(v)} <span class="fn-fat-v">${brl(t)}</span> <small class="note">(${ls.length} ${ls.length>1?"compras":"compra"})</small></summary>
        <div class="fn-fat-it">${ls.map(l=>`<div class="row"><span>${esc(l.descricao||"")}${l.parcela?` <small class="note">parcela ${esc(l.parcela)}</small>`:""}</span><b>${brl(vp(l))}</b></div>`).join("")}</div>
        <div class="row fn-fat-pg"><label>Pago em <input type="date" class="ft-d" value="${h}"></label><select class="ft-c">${contasPg.map(x=>`<option value="${x.id}">${esc(x.nome)}</option>`).join("")||`<option value="">Sem conta</option>`}</select><button type="button" class="btn fn-mini ft-ok">Pagar a fatura</button></div></details>`}).join("")
      +(resto.length?`<p class="note">Mais ${resto.length} fatura${resto.length>1?"s":""} futura${resto.length>1?"s":""} de ${esc(c?.nome||"cartão")} (${brl(resto.reduce((s,f)=>s+f.ls.reduce((a,l)=>a+vp(l),0),0))}) — parcelas que ainda vão vencer.</p>`:"")}).join("");
  box.querySelectorAll(".fn-fat").forEach(d=>{const k=d.dataset.fat;
    d.addEventListener("toggle",()=>d.open?fatAbertos.add(k):fatAbertos.delete(k));
    const cp=contaPadrao?.(); if(cp&&contasPg.some(x=>x.id===cp)) d.querySelector(".ft-c").value=cp;
    d.querySelector(".ft-ok").onclick=async ev=>{const b=ev.currentTarget, ls=g.get(k)||[]; if(!ls.length) return;
      if(!b.dataset.ok){b.dataset.ok="1"; b.textContent=`Confirmar: pagar ${brl(ls.reduce((s,l)=>s+vp(l),0))}`; return}
      b.disabled=true; const pagoEm=d.querySelector(".ft-d").value||hoje(), contaId=d.querySelector(".ft-c").value||null;
      try{for(const l of ls){const {id,...doc}=l; await db.collection("fin_lanc").doc(id).set({...doc,status:"pago",pagoEm,contaId,fatPaga:true})}
        window.ponte?.aviso?.("Fatura paga.",true)}catch(err){console.error(err); b.disabled=false; b.textContent="Não consegui. Tente de novo."}}});
}

/* ---------- cadastro de contas ---------- */
let fcEdit=null;
function contaForm(c){
  fcEdit=c?.id||null; $("#fn-conta-form").hidden=false;
  $("#fn-conta-tit").textContent=c?"Editar conta":"Nova conta";
  $("#fc-nome").value=c?.nome||""; $("#fc-tipo").value=c?.tipo||"banco"; $("#fc-saldo").value=c?f2(Number(c.saldoInicial)||0):""; $("#fc-data").value=c?.dataInicial||inicio();
  $("#fc-fecha").value=c?.fechamento||""; $("#fc-venc").value=c?.vencDia||""; fcCcVis();
  $("#fc-nome").focus();
}
function fcCcVis(){$("#fc-cc").hidden=$("#fc-tipo").value!=="cartao"}
function contaFecha(){fcEdit=null; $("#fn-conta-form").hidden=true}

/* ---------- formulário de lançamento ---------- */
function fnSetNat(n){
  fnNat=n;
  $("#fn-nat").innerHTML=Object.entries(FN_NAT).filter(([k])=>!fnEdit||k===n).map(([k,l])=>`<button type="button" class="chip" aria-pressed="${k===n}" data-k="${k}">${l}</button>`).join("");
  $("#fn-nat").querySelectorAll("button").forEach(b=>b.onclick=()=>fnSetNat(b.dataset.k));
  const tr=n==="transf";
  document.querySelectorAll('#fn-form [data-fn="norm"]').forEach(e=>e.hidden=tr);
  document.querySelectorAll('#fn-form [data-fn="transf"]').forEach(e=>e.hidden=!tr);
  $("#fn-xml-box").hidden=n!=="pagar"||!!fnEdit;
  estVis();
  $("#fn-pessoa-l").textContent=n==="receber"?"Comprador / pagador":"Fornecedor";
  const lista=cats(n==="receber"?"receber":"pagar"), atual=$("#fn-cat").value;
  $("#fn-cat").innerHTML=lista.map(c=>`<option value="${c.k}">${esc(c.l)}</option>`).join("");
  if(lista.some(c=>c.k===atual)) $("#fn-cat").value=atual;
  $("#fn-rec-box").hidden=tr||!!fnEdit;
  jurosVis();
  $("#fn-venc-l").textContent=n==="receber"?"Recebimentos":"Vencimentos";
  fnSetSit(fnSit);
  $("#fn-salvar").textContent=fnEdit?"Salvar alterações":tr?"Lançar transferência":n==="receber"?"Lançar conta a receber":"Lançar conta a pagar";
}
/* Conta a pagar já lançada → produtos no estoque (botão "📦 Lançar no estoque" no cartão) */
function noEstoque(l){
  if(/^est\|/.test(l.origem||"")) return true;
  const ref=l.grupo||l.id, nk=l.nf?nfKey(l.nf,l.pessoa):null;
  return (typeof estoque!=="undefined"?estoque:[]).some(e=>(e.entradas||[]).some(x=>x.finId===ref||x.finId===l.id||(l.chave&&x.chave===l.chave)||(nk&&x.nf&&nfKey(x.nf,x.origem)===nk)));
}
const CAT_EST=["insumos","sementes","defensivos","fertilizantes"];
const podeEstoque=l=>l.natureza==="pagar"&&l.categoria!=="combustivel"&&((l.itens||[]).some(i=>i.desc)||CAT_EST.includes(l.categoria))&&!noEstoque(l);
function paraEstoque(l){
  window.nfDoFinanceiro?.({data:l.competencia||l.vencimento,nf:l.nf||"",origem:l.pessoa||"",itens:(l.itens||[]).filter(i=>i.desc),anexos:l.anexos||[],ref:l.grupo||l.id,chave:l.chave||null});
}
function estVis(){ // "Lançar também no estoque": só conta a pagar nova que não veio do estoque
  const l=$("#fn-est-l"); if(!l) return; const esc_=fnNat!=="pagar"||!!fnEdit||/^(est|ds)\|/.test(fnOrigem||"")||$("#fn-cat")?.value==="combustivel";
  l.hidden=esc_; if(esc_) $("#fn-est").checked=false; $("#fn-est-n").hidden=!$("#fn-est").checked;
}
function jurosVis(){$("#fn-juros-box").hidden=$("#fn-cat").value!=="financ"; maqVis()}
/* máquina / benfeitoria da conta (categoria Manutenção / Benfeitorias): vale para os itens que não têm a sua */
function maqVis(v){
  const c=$("#fn-cat").value, liga=/^(mq|bf)\|/.test(fnOrigem||""), fill=(sel,lista,ph)=>{const cur=v?.[sel]??$(sel).value; $(sel).innerHTML=`<option value="">${ph}</option>`+lista.map(x=>`<option value="${x.id}">${esc(x.nome)}</option>`).join(""); if([...$(sel).options].some(o=>o.value===cur)) $(sel).value=cur};
  fill("#fn-maq",MAQS(),"— escolha a máquina —"); fill("#fn-bf",BFS(),"— escolha a benfeitoria —");
  $("#fn-maq-box").hidden=liga||fnNat!=="pagar"||c!=="manutencao"||!MAQS().length; $("#fn-bf-box").hidden=liga||fnNat!=="pagar"||c!=="benfeitorias"||!BFS().length;
}
const maqConta=()=>({maquinaId:!$("#fn-maq-box").hidden&&$("#fn-maq").value||null,benfId:!$("#fn-bf-box").hidden&&$("#fn-bf").value||null});
function fnSetSit(s){
  fnSit=s;
  const r=fnNat==="receber";
  $("#fn-sit").innerHTML=[["aberto",r?"A receber":"A pagar"],["pago",r?"Já recebido":"Já pago"]].map(([k,l])=>`<button type="button" class="chip" aria-pressed="${k===s}" data-k="${k}">${l}</button>`).join("");
  $("#fn-sit").querySelectorAll("button").forEach(b=>b.onclick=()=>fnSetSit(b.dataset.k));
  $("#fn-pago-box").hidden=s!=="pago";
  if(s==="pago"&&!$("#fn-pago-em").value) $("#fn-pago-em").value=$("#fn-data").value||hoje();
  if(s==="pago"&&!fnEdit&&contaPadrao()) $("#fn-conta").value=contaPadrao();
}
/* ---------- destino do gasto: safra, cultura, talhões ---------- */
function culturasLista(){
  const base=(typeof propCfg!=="undefined"&&propCfg.culturas?.length?propCfg.culturas:[]).concat(typeof CAMPOS!=="undefined"?CAMPOS.cultura.opts:["Soja","Milho","Trigo","Feijão"]);
  const usadas=[...registros.map(r=>r.campos?.cultura),...fnLanc.map(l=>l.cultura)].filter(Boolean).map(c=>typeof normCult==="function"?normCult(c):c);
  return [...new Set([...base,...usadas,"Soja","Milho","Trigo","Feijão","Aveia"])].filter(c=>c&&c!=="Pastagem");
}
function safrasLista(){
  const y=safraDe(hoje()), s=new Set([y+1,y,y-1,y-2,y-3]); for(const l of fnLanc) if(l.safra) s.add(+l.safra);
  return [...s].sort((a,b)=>b-a);
}
const safraLanc=l=>l.safra!=null&&l.safra!==""?+l.safra:safraDe(l.competencia||l.vencimento||hoje());
function destinoRender(d={}){
  $("#fn-safra").innerHTML=`<option value="">Pela data da compra</option>`+safrasLista().map(y=>`<option value="${y}">${safraLab(y)}</option>`).join("");
  $("#fn-safra").value=d.safra!=null?String(d.safra):"";
  $("#fn-cult").innerHTML=`<option value="">Todas / geral</option>`+culturasLista().map(c=>`<option>${esc(c)}</option>`).join("");
  $("#fn-cult").value=d.cultura||"";
  const sel=new Set(d.talhoes||[]);
  $("#fn-tal").innerHTML=TALHOES.map(t=>`<button type="button" class="chip" aria-pressed="${sel.has(t.n)}" data-t="${esc(t.n)}">${esc(t.n)}</button>`).join("");
  $("#fn-tal").querySelectorAll("button").forEach(b=>b.onclick=()=>b.setAttribute("aria-pressed",b.getAttribute("aria-pressed")!=="true"));
}
const destinoLer=()=>({safra:$("#fn-safra").value?+$("#fn-safra").value:null,cultura:$("#fn-cult").value||"",talhoes:[...$("#fn-tal").querySelectorAll('[aria-pressed="true"]')].map(b=>b.dataset.t)});
const ctrTxt=c=>!c?"":/^\d[\d.\/-]*$/.test(c)?"Contrato "+c:c;
const destTxt=l=>[l.cultura,(l.talhoes||[]).join(", "),l.safra!=null&&l.safra!==""?"safra "+safraLab(+l.safra):""].filter(Boolean).join(" · ");
function opcoesConta(sel,val,vazio){
  $(sel).innerHTML=(vazio?`<option value="">${vazio}</option>`:"")+fnContas.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join("");
  if(val) $(sel).value=val;
}
const FN_UN=["un","L","kg","sc","t","cx","pç","m","m²","m³","h","serv"];
const n2=v=>v!=null&&v!==""&&Number.isFinite(Number(v))?String(+Number(v).toFixed(4)).replace(".",","):"";
// texto do item para cartões, livro caixa e planilha: "Desc — 10 L × R$ 25,00"
window.itTxt=i=>`${i.desc||"Item"}${i.qtd!=null?` — ${num(i.qtd)} ${i.un||""}${i.vu!=null?` × ${brl(i.vu)}`:""}`:""}`;
function itensRender(list){
  $("#fn-itens").innerHTML=(list||[]).map(i=>`<div class="fn-item2">
    <div class="fi-l1"><input class="i-desc" placeholder="Produto / serviço" value="${esc(i.desc||"")}" aria-label="Produto ou serviço"><button type="button" class="rm" aria-label="Remover item">×</button></div>
    <div class="fi-l2">
      <label><span>Qtd</span><input class="i-q" inputmode="decimal" placeholder="0" value="${n2(i.qtd)}"></label>
      <label><span>Unid.</span><input class="i-un" list="dl-fn-un" placeholder="un" value="${esc(i.un||"")}"></label>
      <label><span>Valor unit. (R$)</span><input class="i-vu" inputmode="decimal" placeholder="0,00" value="${i.vu!=null?f2(Number(i.vu)):""}"></label>
      <label><span>Total (R$)</span><input class="i-val" inputmode="decimal" placeholder="0,00" value="${i.valor!=null?f2(Number(i.valor)):""}"></label>
    </div>${itDestHtml(i)}</div>`).join("")+`<datalist id="dl-fn-un">${FN_UN.map(u=>`<option value="${u}">`).join("")}</datalist>`;
  $("#fn-itens").querySelectorAll(".fn-item2").forEach(r=>{
    const q=r.querySelector(".i-q"), vu=r.querySelector(".i-vu"), t=r.querySelector(".i-val");
    const calc=()=>{const a=parseNum(q.value), b=parseNum(vu.value); if(a>0&&b>=0){t.value=f2(a*b); totalSt(); autoParc()}};
    q.addEventListener("input",calc); vu.addEventListener("input",calc);
    t.addEventListener("input",()=>{const a=parseNum(q.value), v=parseNum(t.value); if(a>0&&v>=0) vu.value=f2(v/a); totalSt(); autoParc()});
  });
  $("#fn-itens").querySelectorAll(".rm").forEach(b=>b.onclick=()=>{b.closest(".fn-item2").remove(); totalSt(); autoParc()});
  $("#fn-itens").querySelectorAll(".fn-item2").forEach(r=>itDestLiga(r));
}
/* Para onde vai cada item: categoria própria (ex.: mata-bicheira → Animais; peça → Manutenção) e a máquina ou benfeitoria */
function itDestHtml(i,{estoque,tira}={}){
  const c=i.cat||"";
  return `<div class="fi-l3">
    <label><span>${estoque||tira?"Vai para":"Categoria do item"}</span><select class="i-cat">${estoque?`<option value="__est"${c==="__est"?" selected":""}>📦 Estoque (insumo da lavoura)</option>`:tira?"":`<option value="">Igual à da conta</option>`}${cats("pagar").map(x=>`<option value="${x.k}"${x.k===c?" selected":""}>${esc(x.l)}</option>`).join("")}</select></label>
    <label class="i-maq-l" hidden><span>Máquina</span><select class="i-maq"><option value="">— nenhuma —</option>${MAQS().map(m=>`<option value="${m.id}"${m.id===i.maquinaId?" selected":""}>${esc(m.nome)}</option>`).join("")}</select></label>
    <label class="i-bf-l" hidden><span>Benfeitoria</span><select class="i-bf"><option value="">— nenhuma —</option>${BFS().map(b=>`<option value="${b.id}"${b.id===i.benfId?" selected":""}>${esc(b.nome)}</option>`).join("")}</select></label>
  </div>`;
}
function itDestLiga(r,catConta){
  const c=r.querySelector(".i-cat"); if(!c) return;
  const vis=()=>{const k=c.value||(typeof catConta==="function"?catConta():$("#fn-cat")?.value)||""; r.querySelector(".i-maq-l").hidden=k!=="manutencao"||!MAQS().length; r.querySelector(".i-bf-l").hidden=k!=="benfeitorias"||!BFS().length};
  c.addEventListener("change",vis); r._vis=vis; vis();
}
window.finItDestHtml=itDestHtml; window.finItDestLiga=itDestLiga;
const itDestLer=r=>{const o={}, c=r.querySelector(".i-cat")?.value; if(c) o.cat=c;
  const m=r.querySelector(".i-maq-l:not([hidden]) .i-maq")?.value, b=r.querySelector(".i-bf-l:not([hidden]) .i-bf")?.value; if(m) o.maquinaId=m; if(b) o.benfId=b; return o};
window.finItDestLer=itDestLer;
// uma parcela só e sem valor digitado à mão: acompanha o total dos itens
function autoParc(){
  const rs=document.querySelectorAll("#fn-parcs .fn-parc-row"); if(rs.length!==1) return;
  const v=rs[0].querySelector(".pc-v"); if(v.value&&!v.dataset.auto) return;
  const t=itensLer().reduce((s,i)=>s+(i.valor>0?i.valor:0),0); v.value=t>0?f2(t):""; v.dataset.auto=t>0?"1":""; totalSt();
}
const itensLer=()=>[...document.querySelectorAll("#fn-itens .fn-item2")].map(r=>{
  const v=parseNum(r.querySelector(".i-val").value), q=parseNum(r.querySelector(".i-q").value), vu=parseNum(r.querySelector(".i-vu").value), un=r.querySelector(".i-un").value.trim();
  const it={desc:r.querySelector(".i-desc").value.trim(),valor:Number.isFinite(v)?+v.toFixed(2):null};
  if(q>0){it.qtd=q; if(un) it.un=un; if(vu>=0&&r.querySelector(".i-vu").value.trim()) it.vu=+vu.toFixed(4)}
  Object.assign(it,itDestLer(r));
  return it}).filter(i=>i.desc||i.valor!=null);
function parcsRender(list){
  const n=list.length;
  $("#fn-parcs").innerHTML=list.map((p,i)=>`<div class="fn-parc-row"><span class="note">${n>1?`${i+1}/${n}`:"Data"}</span><input type="date" class="pc-d" value="${p.venc||""}" aria-label="Vencimento"><input class="pc-v" inputmode="decimal" placeholder="Valor R$" value="${p.valor!=null?f2(Number(p.valor)):""}" aria-label="Valor"></div>`).join("");
  $("#fn-parcs").querySelectorAll(".pc-v").forEach(i=>i.addEventListener("input",()=>{delete i.dataset.auto; totalSt()}));
  $("#fn-np").value=n; totalSt();
}
const parcsLer=()=>[...document.querySelectorAll("#fn-parcs .fn-parc-row")].map(r=>({venc:r.querySelector(".pc-d").value,valor:parseNum(r.querySelector(".pc-v").value)}));
function totalSt(){
  const t=parcsLer().reduce((s,p)=>s+(p.valor>0?p.valor:0),0), it=itensLer().reduce((s,i)=>s+(i.valor>0?i.valor:0),0);
  $("#fn-total-st").innerHTML=t>0?`Total: <b>${brl(t)}</b>${it>0&&Math.abs(it-t)>0.05?` <span class="falta">· itens somam ${brl(it)}</span>`:""}`:"";
}
function dividir(){
  const n=Math.max(1,Math.min(60,parseInt($("#fn-np").value)||1)), atual=parcsLer();
  const total=atual.reduce((s,p)=>s+(p.valor>0?p.valor:0),0)||itensLer().reduce((s,i)=>s+(i.valor>0?i.valor:0),0);
  const v0=atual[0]?.venc||$("#fn-data").value||hoje(), cada=Math.floor(total/n*100)/100;
  parcsRender(Array.from({length:n},(_,i)=>({venc:addMes(v0,i),valor:total>0?(i===n-1?+(total-cada*(n-1)).toFixed(2):cada):null})));
}
function fnReset(){
  fnAnx.limpar(); delete $("#fn-salvar").dataset.dup; fnEdit=null; fnOrigem=null; fnChave=null; fnXmlTxt=null; fnSit="aberto"; document.querySelector("#fn-np").closest(".fn-parc").hidden=false;
  ["#fn-desc","#fn-pessoa","#fn-nf","#fn-tit","#fn-obs","#fn-tval","#fn-tdesc","#fn-pago-em","#fn-juros","#fn-contrato"].forEach(s=>$(s).value="");
  $("#fn-rec").checked=false; if($("#fn-est")) $("#fn-est").checked=false; destinoRender(); delete $("#fn-conta").dataset.ok; delete $("#fn-salvar").dataset.semmaq; $("#fn-maq").value=""; $("#fn-bf").value="";
  $("#fn-data").value=hoje(); $("#fn-tdata").value=hoje(); $("#fn-forma").value="prazo";
  $("#fn-form-tit").textContent="Novo lançamento"; $("#fn-cancel").hidden=true; $("#fn-origem").hidden=true;
  itensRender([]); parcsRender([{venc:hoje(),valor:null}]);
  opcoesConta("#fn-conta",null,"Sem conta (só histórico)"); opcoesConta("#fn-de"); opcoesConta("#fn-para");
  fnSetNat(fnNat==="transf"&&!fnContas.length?"pagar":fnNat);
  $("#fn-cc-modo").value="avista"; $("#fn-cc-st").textContent=""; ccVis();
}
function origemTxt(t){$("#fn-origem").hidden=!t; $("#fn-origem").innerHTML=t||""}
function formDePendencia(p){
  fnReset(); fnSetNat(p.natureza);
  fnOrigem=p.k; fnChave=p.chave||null; fnAnx.set(p.anexos||[]); estVis();
  $("#fn-desc").value=p.descricao; $("#fn-pessoa").value=p.pessoa||""; $("#fn-cat").value=p.categoria; $("#fn-data").value=p.data; $("#fn-nf").value=p.nf||""; if(p.contrato) $("#fn-contrato").value=p.contrato;
  $("#fn-forma").value=p.natureza==="receber"?"avista":"prazo";
  itensRender(p.itens.length>1||p.natureza!=="receber"?p.itens:[]);
  parcsRender([{venc:p.data,valor:p.valor}]);
  if(p.cultura) destinoRender({cultura:p.cultura}); maqVis();
  origemTxt(`Vindo de <b>${esc(p.fonte)}</b> (${brDate(p.data)}). Ajuste o vencimento, as parcelas e a forma, e salve.`);
  $("#fn-form").scrollIntoView({block:"start",behavior:"smooth"});
}
function formEditar(l){
  fnReset(); fnEdit=l.id; fnOrigem=l.origem||null; fnChave=l.chave||null; estVis();
  $("#fn-form-tit").textContent=`Editar ${l.parcela?"parcela "+l.parcela:"lançamento"}`; $("#fn-cancel").hidden=false;
  fnSit=l.status==="pago"?"pago":"aberto";
  fnSetNat(l.natureza);
  if(l.natureza==="transf"){opcoesConta("#fn-de",l.contaId); opcoesConta("#fn-para",l.contaDestino); $("#fn-tdata").value=l.pagoEm||l.vencimento; $("#fn-tval").value=f2(Number(l.valor)); $("#fn-tdesc").value=l.descricao||""}
  else{
    $("#fn-desc").value=l.descricao||""; $("#fn-pessoa").value=l.pessoa||""; $("#fn-cat").value=l.categoria||""; $("#fn-data").value=l.competencia||l.vencimento;
    $("#fn-forma").value=l.forma||"prazo"; $("#fn-nf").value=l.nf||""; $("#fn-tit").value=l.titular||""; $("#fn-juros").value=l.juros!=null?f2(Number(l.juros)):""; jurosVis();
    $("#fn-contrato").value=l.contrato||""; destinoRender(l);
    {const fid=l.grupo||l.id, mq=(typeof manut!=="undefined"?manut:[]).find(x=>x.finId===fid), bf=(typeof bfServ!=="undefined"?bfServ:[]).find(x=>x.finId===fid);
     maqVis({"#fn-maq":l.maquinaId||mq?.maquinaId||"","#fn-bf":l.benfId||bf?.benfId||""})}
    itensRender(l.itens||[]); parcsRender([{venc:l.vencimento,valor:l.valor}]); fnAnx.set(l.anexos||[]);
    if(ccVis()&&l.cartaoId){$("#fn-cc").value=l.cartaoId; $("#fn-cc-st").textContent=l.parcela?`Parcela ${l.parcela} da compra no cartão.`:""}
    if(l.status==="pago"){$("#fn-pago-em").value=l.pagoEm||""; opcoesConta("#fn-conta",l.contaId||"","Sem conta (só histórico)")}
    fnSetSit(fnSit);
  }
  $("#fn-obs").value=l.obs||"";
  if(l.quitGraos) origemTxt(`Quitada com <b>${num(l.quitGraos.sacas)} sc de ${esc(l.quitGraos.cultura)}</b>.`);
  else {const lg=window.ligInfoConta?.(l); if(lg) origemTxt(lg)} // produtos desta nota no estoque (ligacoes.js)
  document.querySelector("#fn-np").closest(".fn-parc").hidden=true;
  $("#fn-form").scrollIntoView({block:"start",behavior:"smooth"});
}

async function salvarLanc(ev){
  ev.preventDefault();
  if(!db){flash("#fn-toast","Sem conexão com o banco de dados.");return}
  const agora=new Date().toISOString(), obs=$("#fn-obs").value.trim();
  if(fnNat==="transf"){
    const de=$("#fn-de").value, para=$("#fn-para").value, v=parseNum($("#fn-tval").value), d=$("#fn-tdata").value||hoje();
    if(!de||!para||de===para){flash("#fn-toast","Escolha duas contas diferentes.");return}
    if(!(v>0)){flash("#fn-toast","Informe o valor.");$("#fn-tval").focus();return}
    const body={natureza:"transf",descricao:$("#fn-tdesc").value.trim()||"Transferência",contaId:de,contaDestino:para,valor:v,status:"pago",pagoEm:d,vencimento:d,competencia:d,obs};
    $("#fn-salvar").disabled=true;
    try{ if(fnEdit){const o=fnLanc.find(x=>x.id===fnEdit); await db.collection("fin_lanc").doc(fnEdit).set({...body,criadoEm:o?.criadoEm||agora})} else await db.collection("fin_lanc").add({...body,criadoEm:agora});
      flash("#fn-toast",fnEdit?"Transferência atualizada.":"Transferência lançada."); fnReset()}
    catch(err){flash("#fn-toast",erroTxt(err))} finally{$("#fn-salvar").disabled=false}
    return;
  }
  const descricao=$("#fn-desc").value.trim(), parcs=parcsLer();
  if(!descricao){flash("#fn-toast","Escreva a descrição.");$("#fn-desc").focus();return}
  if(fnAnx.ocupado()){flash("#fn-toast","Aguarde o anexo terminar de enviar.");return}
  {const mc=maqConta(), its=itensLer(), cat=$("#fn-cat").value;
   const falta=fnNat==="pagar"&&!/^(mq|bf)\|/.test(fnOrigem||"")&&((cat==="manutencao"&&MAQS().length&&!mc.maquinaId&&!its.some(i=>i.maquinaId))||(cat==="benfeitorias"&&BFS().length&&!mc.benfId&&!its.some(i=>i.benfId)));
   if(falta&&$("#fn-salvar").dataset.semmaq!=="1"){$("#fn-salvar").dataset.semmaq="1"; flash("#fn-toast",`Escolha a ${cat==="manutencao"?"máquina":"benfeitoria"} para o gasto aparecer no histórico dela. Ou toque em Salvar de novo para salvar sem.`); ($(cat==="manutencao"?"#fn-maq":"#fn-bf")).focus(); return}}
  for(const p of parcs){ if(!p.venc){flash("#fn-toast","Informe a data de todas as parcelas.");return} if(!(p.valor>0)){flash("#fn-toast","Informe o valor de todas as parcelas.");return} }
  if(fnSit==="pago"&&!$("#fn-conta").value&&!fnEdit&&fnContas.length&&!$("#fn-conta").dataset.ok){$("#fn-conta").dataset.ok="1";flash("#fn-toast","Sem conta, não mexe no saldo. Toque em salvar de novo para confirmar, ou escolha a conta.");return}
  const comp=$("#fn-data").value||parcs[0].venc;
  const base={natureza:fnNat,descricao,pessoa:$("#fn-pessoa").value.trim(),categoria:$("#fn-cat").value,forma:$("#fn-forma").value,competencia:comp,
    nf:$("#fn-nf").value.trim(),titular:$("#fn-tit").value.trim(),itens:itensLer(),anexos:fnAnx.get(),obs,maquinaId:maqConta().maquinaId,benfId:maqConta().benfId,contrato:$("#fn-contrato").value.trim().replace(/^contrato\s*/i,""),...destinoLer()};
  if(fnOrigem) base.origem=fnOrigem; if(fnChave) base.chave=fnChave;
  if(fnNat==="pagar"&&base.forma==="cartao"&&$("#fn-cc").value) base.cartaoId=$("#fn-cc").value; else base.cartaoId=null;
  if(base.categoria==="financ"){const j=parseNum($("#fn-juros").value); base.juros=j>=0?+j.toFixed(2):null} else base.juros=null;
  const pago=fnSit==="pago"?{status:"pago",pagoEm:$("#fn-pago-em").value||parcs[0].venc,contaId:$("#fn-conta").value||null}:{status:"aberto"};
  if(!fnEdit&&fnNat==="pagar"&&(fnChave||base.nf)){ // mesma nota já lançada: avisa e só salva no 2º toque
    const ja=jaLancada(fnChave,base.nf,base.pessoa), k=fnChave||nfKey(base.nf,base.pessoa);
    if(ja&&$("#fn-salvar").dataset.dup!==k){$("#fn-salvar").dataset.dup=k; flash("#fn-toast",`⚠️ A NF ${base.nf||""} já está no Financeiro (${ja.descricao}${ja.vencimento?", vence "+brDate(ja.vencimento):""}). Se for outra nota, toque em Salvar de novo.`); return}
    const pv=!ja&&!fnChave&&nfProvavel(base.nf,base.pessoa,parcs.reduce((t,p)=>t+p.valor,0)), k2="pv|"+k;
    if(pv&&$("#fn-salvar").dataset.dup!==k2){$("#fn-salvar").dataset.dup=k2; flash("#fn-toast",`⚠️ Já existe a NF ${base.nf} ${pv.pessoa?"de "+pv.pessoa:"sem fornecedor"} com o mesmo valor (${pv.descricao}). Pode ser a mesma nota. Se for outra, toque em Salvar de novo.`); return}}
  $("#fn-salvar").disabled=true;
  try{
    if(fnEdit){
      const o=fnLanc.find(x=>x.id===fnEdit)||{}, {id:_,...resto}=o;
      const body={...resto,...base,vencimento:parcs[0].venc,valor:parcs[0].valor,...pago};
      if(pago.status!=="pago"){delete body.pagoEm; delete body.contaId; delete body.valorPago}
      else if(o.status==="pago"&&o.valorPago!=null) body.valorPago=o.valorPago;
      await db.collection("fin_lanc").doc(fnEdit).set(body); flash("#fn-toast","Lançamento atualizado.");
      if(body.natureza==="pagar"&&!/^(mq|bf)\|/.test(body.origem||"")) await criaServicos(body.itens,{data:body.competencia,fornecedor:body.pessoa,nf:body.nf,chave:body.chave,finId:body.grupo||fnEdit,catConta:body.categoria,maquinaId:body.maquinaId,benfId:body.benfId,desc:body.descricao,
        total:body.grupo?fnLanc.filter(x=>x.grupo===body.grupo).reduce((t,x)=>t+(x.id===fnEdit?Number(body.valor):Number(x.valor))||0,0):Number(body.valor)});
    }else{
      const grupo=parcs.length>1?rid():null;
      if($("#fn-rec").checked&&parcs.length===1){
        const rec={id:rid(),natureza:fnNat,descricao,pessoa:base.pessoa,categoria:base.categoria,forma:base.forma,valor:+parcs[0].valor.toFixed(2),dia:+parcs[0].venc.slice(8,10),
          inicio:parcs[0].venc.slice(0,7),geradoAte:parcs[0].venc.slice(0,7),contrato:base.contrato,cultura:base.cultura,talhoes:base.talhoes,ativa:true};
        base.origem=`rec|${rec.id}|${rec.inicio}`;
        await salvaCfg({recorrentes:[...(fnCfg.recorrentes||[]),rec]});
      }
      let primeiro=null;
      for(let i=0;i<parcs.length;i++){
        const b={...base,vencimento:parcs[i].venc,valor:+parcs[i].valor.toFixed(2),...pago,criadoEm:agora};
        if(pago.status==="pago"&&parcs.length>1) b.pagoEm=parcs[i].venc;
        if(grupo){b.grupo=grupo; b.parcela=`${i+1}/${parcs.length}`}
        const rf=await db.collection("fin_lanc").add(b); if(!primeiro) primeiro=rf?.id||null;
      }
      if(fnXmlTxt) window.danfeGuardar?.(fnXmlTxt);
      let sv=""; if(fnNat==="pagar"&&!/^(mq|bf)\|/.test(fnOrigem||"")) sv=await criaServicos(base.itens,{data:comp,fornecedor:base.pessoa,nf:base.nf,chave:base.chave,finId:grupo||primeiro,catConta:base.categoria,maquinaId:base.maquinaId,benfId:base.benfId,desc:descricao,total:parcs.reduce((t,p)=>t+p.valor,0)});
      flash("#fn-toast",(parcs.length>1?`${parcs.length} parcelas lançadas.`:"Lançamento salvo.")+sv);
      if(fnNat==="pagar"&&$("#fn-est")?.checked&&window.nfDoFinanceiro){
        const its=base.itens.filter(i=>i.desc);
        if(its.length){const d={data:comp,nf:base.nf,origem:base.pessoa,itens:its,anexos:base.anexos,ref:grupo||primeiro||true,chave:base.chave||null};
          setTimeout(()=>{window.fbFecha?.(); window.nfDoFinanceiro(d)},350)}
      }
    }
    fnReset();
  }catch(err){flash("#fn-toast",erroTxt(err))}
  finally{$("#fn-salvar").disabled=false}
}

/* Itens com máquina ou benfeitoria viram uma manutenção (Máquinas) / um serviço (Benfeitorias) ligado à conta (finId):
   aparecem no histórico da máquina e não viram pendência de novo. Não repete: uma por conta + máquina. */
async function criaServicos(itens,{data,fornecedor,nf,chave,finId,catConta,maquinaId,benfId,desc,total}){
  const ef=i=>i.cat||catConta||"", por=new Map();
  itens=(itens||[]).filter(i=>i.desc||Number(i.valor)>0);
  if(!itens.length&&(maquinaId||benfId)&&total>0) itens=[{desc:desc||"Gasto",valor:+Number(total).toFixed(2)}]; // conta sem itens
  itens=itens.map(i=>ef(i)==="manutencao"&&!i.maquinaId&&maquinaId?{...i,maquinaId}:ef(i)==="benfeitorias"&&!i.benfId&&benfId?{...i,benfId}:i);
  for(const i of itens){const k=ef(i)==="manutencao"&&i.maquinaId?"mq|"+i.maquinaId:ef(i)==="benfeitorias"&&i.benfId?"bf|"+i.benfId:null; if(k){const a=por.get(k)||[]; a.push(i); por.set(k,a)}}
  let n=0;
  for(const [k,its] of por){
    const [tp,id]=k.split("|"), its2=its.map(i=>({desc:window.itTxt(i),valor:Number(i.valor)||0}));
    const comum={data:data||hoje(),itens:its2,custoTotal:+its2.reduce((t,i)=>t+i.valor,0).toFixed(2),descricao:`NF ${nf||""}${fornecedor?" — "+fornecedor:""}`.trim(),servicos:[],fotos:[],nf:nf||"",chave:chave||"",finId:finId||null,doFinanceiro:true,criadoEm:new Date().toISOString()};
    if(tp==="mq"){ const ja=finId&&(typeof manut!=="undefined"?manut:[]).find(x=>x.finId===finId&&x.maquinaId===id);
      if(ja){ if(Math.abs((Number(ja.custoTotal)||0)-comum.custoTotal)>0.004||JSON.stringify(ja.itens)!==JSON.stringify(comum.itens)){const {id:jid,...d}=ja; await db.collection("manutencoes").doc(jid).set({...d,itens:comum.itens,custoTotal:comum.custoTotal,data:comum.data})} continue}
      await db.collection("manutencoes").add({...comum,maquinaId:id,oficina:fornecedor||"",horimetro:null,proxData:null,proxHoras:null}); n++}
    else{ const ja=finId&&(typeof bfServ!=="undefined"?bfServ:[]).find(x=>x.finId===finId&&x.benfId===id);
      if(ja){ if(Math.abs((Number(ja.custoTotal)||0)-comum.custoTotal)>0.004||JSON.stringify(ja.itens)!==JSON.stringify(comum.itens)){const {id:jid,...d}=ja; await db.collection("servicos_benf").doc(jid).set({...d,itens:comum.itens,custoTotal:comum.custoTotal,data:comum.data})} continue}
      await db.collection("servicos_benf").add({...comum,benfId:id,responsavel:fornecedor||"",status:"concluido",proxData:null}); n++}
  }
  return n?` ${n===1?"Também registrado":"Também registrados"} em ${[...por.keys()].map(k=>k.startsWith("mq")?"Máquinas":"Benfeitorias").filter((v,i,a)=>a.indexOf(v)===i).join(" e ")}.`:"";
}
window.finCriaServicos=criaServicos;
window.finAbrirLig=fid=>{const l=fnLanc.find(x=>x.id===fid)||fnLanc.find(x=>x.grupo===fid); if(l) window.finEditar(l.id); else window.ponte?.aviso?.("A conta desta manutenção não está mais no Financeiro.")};
/* Itens de nota de RETIRADA (já pagos no contrato) que não vão para o estoque (sal para os animais, peça…):
   viram um lançamento "só de custo" — pago, sem conta e fora do caixa (semCaixa), na data da nota e na categoria do item.
   Assim entram no Resultado e nos relatórios de gasto do ano, mas não mexem no saldo nem no livro caixa (o dinheiro saiu no pagamento do contrato). */
window.finCompetencia=async function(itens,{data,nf,origem,chave,contrato,titular,anexos}){
  if(!db||!itens?.length) return null;
  const t={}; for(const i of itens) t[i.cat]=(t[i.cat]||0)+(Number(i.valor)||0);
  const cat=Object.entries(t).sort((a,b)=>b[1]-a[1])[0][0], v=+itens.reduce((s,i)=>s+(Number(i.valor)||0),0).toFixed(2);
  const b={natureza:"pagar",descricao:`${itens.map(i=>i.desc).join(", ")}${nf?" — NF "+nf:""} (retirada do contrato${contrato?" "+contrato:""}, já pago)`,pessoa:origem||"",categoria:cat,forma:"avista",
    competencia:data,vencimento:data,valor:v,status:"pago",pagoEm:data,contaId:null,semCaixa:true,retirada:true,contrato:contrato||"",nf:nf||"",chave:chave||null,titular:titular||"",
    itens:itens.map(i=>({...i,cat:i.cat})),obs:"Já pago no pagamento do contrato: entra no custo, não no caixa.",criadoEm:new Date().toISOString()};
  if(anexos?.length) b.anexos=anexos;
  const rf=await db.collection("fin_lanc").add(b); return rf?.id||null;
};
window.finNovaConta=p=>{show("fin_contas"); setTimeout(()=>formDePendencia({k:null,fonte:"Estoque",itens:[],...p}),60)};
/* tirar do estoque um produto que não é insumo (peça, produto para animais…): as entradas saem do estoque,
   a conta da nota (se já está no Financeiro) passa a ter esse item na categoria certa, e a máquina/benfeitoria ganha o registro */
window.finTiraEstoque=async function(e,{cat,maquinaId,benfId}){
  const semFin=[], contasMud=new Map();
  const nomeW=norm(e.comercial).split(" ").filter(w=>w.length>2);
  for(const x of (e.entradas||[]).filter(y=>!y.devolucao)){
    const cs=fnLanc.filter(l=>l.natureza==="pagar"&&((x.chave&&l.chave===x.chave)||(x.finId&&(l.grupo===x.finId||l.id===x.finId))||(x.nf&&x.origem&&l.nf&&nfKey(l.nf,l.pessoa)===nfKey(x.nf,x.origem))));
    if(!cs.length&&x.origem&&Number(x.valorTotal)>0){const dd=d=>new Date((d||"")+"T12:00").getTime(); // sem NF na conta (ex.: diesel do Abastecimento): mesmo fornecedor, mesmo valor, até 7 dias
      for(const l of fnLanc) if(l.natureza==="pagar"&&l.pessoa&&norm(l.pessoa)===norm(x.origem)&&Math.abs((Number(l.valor)||0)-Number(x.valorTotal))<=0.05&&Math.abs(dd(l.competencia||l.vencimento)-dd(x.data))<=7*864e5) cs.push(l)}
    const desc=`${e.comercial} — ${num(x.quantidade)} ${e.unidade}`, it={desc:e.comercial,qtd:Number(x.quantidade)||null,un:e.unidade,valor:Number(x.valorTotal)||0,cat,...(maquinaId?{maquinaId}:{}),...(benfId?{benfId}:{})};
    if(cs.length){
      for(const l0 of cs){const l=contasMud.get(l0.id)||{...l0,itens:(l0.itens||[]).map(i=>({...i}))};
        // o item da nota: pelo nome do produto ou, se não achar, pelo valor
        let k=l.itens.findIndex(i=>!i.cat&&nomeW.some(w=>norm(i.desc).includes(w)));
        if(k<0) k=l.itens.findIndex(i=>!i.cat&&Math.abs((Number(i.valor)||0)-it.valor)<=0.05);
        if(k>=0) Object.assign(l.itens[k],{cat,...(maquinaId?{maquinaId}:{}),...(benfId?{benfId}:{})});
        else if(!l.itens.length) l.categoria=cat;
        contasMud.set(l.id,l)}
    } else if(x.retirada){const id=await window.finCompetencia([it],{data:x.data,nf:x.nf,origem:x.origem,chave:x.chave,contrato:x.contrato,anexos:x.anexos}); cs.push({id})}
    else semFin.push({x,desc,it});
    if(maquinaId||benfId) await criaServicos([it],{data:x.data,fornecedor:x.origem,nf:x.nf,chave:x.chave,finId:cs[0]?(cs[0].grupo||cs[0].id):null,catConta:cat});
  }
  for(const l of contasMud.values()){
    const t={}; for(const i of l.itens) {const c=i.cat||l.categoria; t[c]=(t[c]||0)+(Number(i.valor)||0)}
    const top=Object.entries(t).sort((a,b)=>b[1]-a[1])[0]; if(top&&l.itens.every(i=>i.cat)) l.categoria=top[0];
    const {id,...doc}=l; await db.collection("fin_lanc").doc(id).set(doc)}
  return {contas:contasMud.size,semFin};
};
/* Custo total de uma cultura numa safra, com a mesma conta do Resultado da safra (rateio por área):
   insumos aplicados (registros) ou compras de insumo, + custos diretos da cultura/talhões, + custos gerais rateados pela área plantada.
   Usado para dar valor à semente própria guardada no estoque (colheita-estoque.js). */
window.finCustoCultura=function(sy,cult){
  cult=nc(cult); const naS=d=>d&&safraDe(d)===sy;
  const lan=fnLanc.filter(l=>l.natureza==="pagar"&&safraLanc(l)===sy);
  const plant={};
  for(const r of registros) if((r.tipo==="plantio"||r.tipo==="colheita")&&!ehProg(r)&&naS(r.data)){const c=nc(r.campos?.cultura); if(!c) continue;
    for(const t of r.talhoes||[]) (plant[c]??={})[t]=Math.max(plant[c]?.[t]||0,Number(r.areas?.[t])||haDe(t))}
  const areaCult=c=>Object.values(plant[c]||{}).reduce((t,v)=>t+v,0), areaPlant=Object.keys(plant).reduce((t,c)=>t+areaCult(c),0);
  const naSR=r=>(typeof safraReg==="function"?safraReg(r):safraDe(r.data))===sy, cultR=r=>typeof culturaReg==="function"?culturaReg(r):r.campos?.cultura;
  let insReg=0, temReg=false;
  for(const r of registros) if(!ehProg(r)&&naSR(r)&&r.custoHa>0){temReg=true; if(nc(cultR(r))!==cult) continue;
    const h=Math.max(0,(Number(r.custoHaLiq??r.custoHa)||0)-(window.corr?.ha(r)||0)); // calcário/gesso vai para o geral (abaixo)
    for(const t of r.talhoes||[]) insReg+=h*(Number(r.areas?.[t])||haDe(t))}
  const corrS=window.corr?window.corr.daSafra(sy):{tot:0,it:[]}, corrReg=(window.corr?.lista().length||0)>0;
  const x={ins:temReg?insReg:0,dir:0,ger:0}; let geral=0; const det={ins:[],dir:[],ger:[]};
  if(corrS.tot>0){geral+=corrS.tot; for(const c of corrS.it) det.ger.push({id:null,data:c.r.data,descricao:`Correção de solo (parte ${c.k} de ${c.N})`,pessoa:"",categoria:"Calcário e gesso",valor:c.v,como:"geral",status:"pago"})}
  // calcário/gesso comprado (sem registros): geral, dividido em N safras
  if(!corrReg) for(const l of fnLanc) if(l.natureza==="pagar"){const s0=safraLanc(l); if(sy<s0||sy>=s0+corrN()) continue;
    const its=(l.itens||[]).filter(i=>Number(i.valor)>0), tot=its.reduce((t,i)=>t+Number(i.valor),0);
    const fr=l.categoria==="corretivos"&&!its.some(i=>i.cat&&i.cat!=="corretivos"&&i.cat!=="__est")?1:tot>0?its.filter(i=>(i.cat&&i.cat!=="__est"?i.cat:l.categoria)==="corretivos").reduce((t,i)=>t+Number(i.valor),0)/tot:0;
    const v=vp(l)*fr/corrN(); if(v>0){geral+=v; det.ger.push({id:l.id,data:l.competencia||l.vencimento,descricao:l.descricao,pessoa:l.pessoa,categoria:"Calcário e gesso",valor:v,como:`geral, 1/${corrN()} por safra`,status:l.status})}}
  for(const l of lan){
    const its=(l.itens||[]).filter(i=>Number(i.valor)>0), tot=its.reduce((t,i)=>t+Number(i.valor),0);
    const parts=its.some(i=>i.cat&&i.cat!==l.categoria&&i.cat!=="__est")?Object.entries(its.reduce((g,i)=>{const c=i.cat&&i.cat!=="__est"?i.cat:l.categoria; g[c]=(g[c]||0)+Number(i.valor); return g},{})).map(([c,v])=>[c,v/tot]):[[l.categoria,1]];
    for(const [catg,fr] of parts){
      if(catg==="corretivos") continue; // calcário/gesso: tratado acima (dividido em N safras)
      const pp=papel(catg); if(["invest","familia","pecuaria","receita","naoreceita","repasse"].includes(pp)) continue;
      let v=vp(l)*fr; if(pp==="financ") v=jurosDe(l)*fr; if(!(v>0)) continue;
      const ins=INSUMO_CATS.has(catg); if(ins&&temReg) continue;
      const campo=ins?"ins":"dir", ts=(l.talhoes||[]), c=nc(l.cultura), it=(val,como)=>({id:l.id,data:l.competencia||l.vencimento,descricao:l.descricao,pessoa:l.pessoa,categoria:catNome(catg),valor:val,como,status:l.status});
      if(c){ if(c===cult){x[campo]+=v; det[campo].push(it(v,"cultura marcada"))} continue }
      if(ts.length){const cs=Object.keys(plant).filter(k=>ts.some(t=>plant[k][t])); if(cs.includes(cult)){x[campo]+=v/cs.length; det[campo].push(it(v/cs.length,cs.length>1?`talhão marcado, dividido entre ${cs.length} culturas`:"talhão marcado"))} else if(!cs.length){geral+=v; det.ger.push(it(v,"geral"))} continue}
      geral+=v; det.ger.push(it(v,"geral"));
    }
  }
  x.ger=areaPlant?geral*areaCult(cult)/areaPlant:0;
  return {...x,custo:x.ins+x.dir+x.ger,area:areaCult(cult),det,geral,areaPlant,temReg,porCultura:Object.fromEntries(Object.keys(plant).map(c=>[c,areaCult(c)]))};
};
window.finVerContrato=c=>{fnFiltro="todas"; show("fin_contas"); $("#fn-busca").value=c; renderContas()};
window.finApi={lanc:()=>fnLanc,papel,catNome,vp,jurosDe,insumo:k=>INSUMO_CATS.has(k),abrir:id=>window.finEditar?.(id),liqPrev,pctLanc,ctrN:v=>ctrN(v),ctrTxt,contratoCfg:c=>contratoCfg(c),contratosCfg:()=>fnCfg.contratos||{},cultSafra:c=>cdCult(c),abrirCadastro:k=>{show("fin_resumo"); const d=$("#fn-cdesc-box"); d.open=true; renderDescontos(); const el=$(`#fn-cdesc .fn-cd[data-k="${CSS.escape(k)}"]`); if(el){el.open=true; setTimeout(()=>el.scrollIntoView({behavior:"smooth",block:"start"}),200)}},salvaContrato:async(k,dados)=>salvaCfg({contratos:{...(fnCfg.contratos||{}),[k]:{...((fnCfg.contratos||{})[k]||{}),...dados}}}),contas:()=>fnContas};
window.finCatsPagar=()=>cats("pagar"); window.finCatsReceber=()=>cats("receber").filter(c=>c.papel==="receita"||c.k==="outras_r");
/* Relatório "Gastos por categoria": cada conta a pagar pela data da nota (competência), dividida pelos itens que têm categoria própria */
window.finGastosRel=function(F){
  const sit=l=>l.semCaixa?`Já pago no contrato${l.contrato?" "+l.contrato:""}`:l.quitGraos?"Quitada em grãos":l.quitPontos&&l.status==="pago"?`${ptsAgendado(l)?"Pagamento com pontos agendado":"Pago com pontos"} (${l.quitPontos.programa||"Fideliza"}${l.quitPontos.dono?", "+l.quitPontos.dono:""})`:l.status==="pago"?"Pago":"Em aberto";
  const linhas=[], porCat={};
  for(const l of fnLanc){ if(l.natureza!=="pagar") continue; const d=l.competencia||l.vencimento; if(!F.dentro(d)) continue;
    const its=(l.itens||[]).filter(i=>Number(i.valor)>0), tot=its.reduce((t,i)=>t+Number(i.valor),0), v=vp(l);
    const g={}; if(its.some(i=>i.cat&&i.cat!==l.categoria)&&tot>0){for(const i of its){const c=i.cat||l.categoria; (g[c]||=[]).push(i)}} else g[l.categoria]=its;
    for(const [c,is] of Object.entries(g)){ if(F.fincat&&c!==F.fincat) continue;
      const parte=tot>0&&Object.keys(g).length>1?v*is.reduce((t,i)=>t+Number(i.valor),0)/tot:v;
      porCat[c]=(porCat[c]||0)+parte;
      linhas.push([d,`${l.descricao||""}${l.parcela?" ("+l.parcela+")":""}${Object.keys(g).length>1?" — "+is.map(i=>i.desc).join(", "):""}`,l.pessoa||"",l.nf||"",catNome(c),sit(l),+parte.toFixed(2)])}}
  linhas.sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  return {colunas:[["Data","data"],["Descrição"],["Fornecedor"],["NF"],["Categoria"],["Situação"],["Valor","brl"]],linhas,totais:{6:linhas.reduce((t,x)=>t+x[6],0)},
    resumo:Object.entries(porCat).sort((a,b)=>b[1]-a[1]).map(([c,v])=>[catNome(c),brl(v)])};
};
window.finClasseCat=(c,d)=>classeCat(c,d);
window.finCatNome=k=>catNome(k);

/* ---------- XML da NF-e ---------- */
const titulo=t=>String(t||"").toLowerCase().replace(/(^|[\s\/(-])([a-zà-ú])/g,(m,a,b)=>a+b.toUpperCase()).replace(/\b(De|Da|Do|Dos|Das|E)\b/g,x=>x.toLowerCase());
/* Nome do fornecedor: a Coamo põe a unidade (ex.: "S.DOMINGOS") no nome fantasia, então reconhece os depósitos cadastrados pela razão social */
window.finNomeEmit=function(xNome,xFant,xMun){
  // nome fantasia que é só a cidade/unidade (ex.: "PALOTINA", "S.DOMINGOS") não serve: usa a razão social
  {const f=norm(xFant).replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim(), m=norm(xMun).replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
   if(f&&m&&(f===m||m.includes(f)||f.includes(m)||m.split(" ").filter(w=>w.length>2).every(w=>f.includes(w))||(f.split(" ").filter(w=>w.length>2).length&&f.split(" ").filter(w=>w.length>2).every(w=>m.split(" ").includes(w))))) xFant="";}
  const n=norm(xNome), deps=(typeof DEPOSITOS!=="undefined"?DEPOSITOS:[]);
  const d=deps.find(x=>{const k=norm(x); return k&&(n===k||n.startsWith(k+" ")||n.includes(" "+k+" "))});
  if(d) return d;
  const ap=fnCfg.apelidos?.[n]; if(ap) return ap;
  return titulo(xFant&&norm(xFant).length>3&&norm(xFant)!==n?xFant:xNome).replace(/\s+(Ltda|Ltda\.?|S\.?a\.?|Me|Eireli|Epp)$/i,"")
    .replace(/(?<!\p{L})([B-DF-HJ-NP-TV-Zb-df-hj-np-tv-z]{2,4})(?!\p{L})/gu,w=>w.toUpperCase()).replace(/(?<!\p{L})(Hdi|Gga|Mec)(?!\p{L})/gu,w=>w.toUpperCase());
};
/* reconhece o depósito também quando o nome termina nele ("Cooperativa Agroindustrial Alfa") */
const nomeCurto=x=>{const n=norm(x); if(!n) return ""; const deps=(typeof DEPOSITOS!=="undefined"?DEPOSITOS:[]);
  return deps.find(d=>{const k=norm(d); return n===k||n.startsWith(k+" ")||n.includes(" "+k+" ")||n.endsWith(" "+k)})||fnCfg.apelidos?.[n]||window.finNomeEmit(x,"")};
/* contrato ou pedido escrito nas informações complementares da nota */
function contratoDoTexto(t){
  t=String(t||"").replace(/_/g," ");
  let m=t.match(/CONTRATO[^0-9]{0,60}?(\d[\d.]*\d)/i); if(m) return m[1].replace(/\./g,"");
  m=t.match(/PEDIDO\s*(?:N[RºO°.]*\s*:?\s*)?(\d+)/i); if(m) return "Pedido "+m[1];
  return "";
}
const prazoLongo=(emi,venc)=>emi&&venc&&dias(emi,venc)>90;
window.finDadosXml=function(doc){
  try{
    const g=(el,n)=>el?.getElementsByTagNameNS("*",n)[0]?.textContent?.trim()||"";
    const inf=doc.getElementsByTagNameNS("*","infNFe")[0], ide=doc.getElementsByTagNameNS("*","ide")[0];
    const emit=doc.getElementsByTagNameNS("*","emit")[0], dest=doc.getElementsByTagNameNS("*","dest")[0], tot=doc.getElementsByTagNameNS("*","ICMSTot")[0];
    const chave=(g(doc,"chNFe")||inf?.getAttribute("Id")||"").replace(/\D/g,"");
    const dups=[...doc.getElementsByTagNameNS("*","dup")].map(d=>({n:g(d,"nDup"),venc:g(d,"dVenc"),valor:+g(d,"vDup")||0})).filter(d=>d.valor>0);
    const itens=[...doc.getElementsByTagNameNS("*","det")].map(d=>{const p=d.getElementsByTagNameNS("*","prod")[0];const q=+g(p,"qCom")||0, v=+(((+g(p,"vProd")||0)-(+g(p,"vDesc")||0)).toFixed(2));
      const it={desc:g(p,"xProd"),valor:v}; if(q>0){it.qtd=q; it.un=g(p,"uCom"); it.vu=+(v/q).toFixed(4)} return it});
    return {chave,numero:g(ide,"nNF"),data:(g(ide,"dhEmi")||g(ide,"dEmi")).slice(0,10),emit:window.finNomeEmit(g(emit,"xNome"),g(emit,"xFant"),g(emit,"xMun")),emitRazao:g(emit,"xNome"),
      dest:titulo(g(dest,"xNome")),total:+g(tot,"vNF")||itens.reduce((s,i)=>s+i.valor,0),dups,itens,
      contrato:contratoDoTexto(g(doc,"infCpl")),categoria:catDosItens(itens),
      // nota de retirada: sem duplicata e com contrato ("vencimento conforme os termos do contrato…") = produto já pago no contrato, que estava no depósito
      retirada:contratoQuitado(contratoDoTexto(g(doc,"infCpl")))||!dups.length&&!!contratoDoTexto(g(doc,"infCpl"))&&/CONTRATO|ENTREGA\s+FUTURA|RETIRAD/i.test(g(doc,"infCpl"))&&!/CONDI[CÇ][AÃ]O DE PAGAMENTO:\s*A VISTA/i.test(g(doc,"infCpl"))};
  }catch{return null}
};
const formaNota=fin=>!fin.dups.length?"avista":fin.dups.some(d=>prazoLongo(fin.data,d.venc))?"safra":"prazo";
const nfKey=(nf,pessoa)=>String(nf||"").replace(/\D/g,"").replace(/^0+/,"")+"|"+norm(nomeCurto(pessoa)).split(" ")[0];
const jaLancada=(chave,nf,emit)=>(chave&&fnLanc.find(l=>l.chave===chave))||(nf&&emit&&fnLanc.find(l=>l.nf&&l.natureza==="pagar"&&nfKey(l.nf,l.pessoa)===nfKey(nf,emit)))||null;
// v130: mesma NF com fornecedor vazio/diferente e mesmo valor (ex.: lançada à mão sem fornecedor) = provável a mesma nota
const nfDig=nf=>String(nf||"").replace(/\D/g,"").replace(/^0+/,"");
const nfProvavel=(nf,emit,valor)=>{const d=nfDig(nf); if(!d) return null;
  const ls=fnLanc.filter(l=>l.natureza==="pagar"&&nfDig(l.nf)===d&&nfKey(l.nf,l.pessoa)!==nfKey(nf,emit)); if(!ls.length) return null;
  const grupos=new Map(); for(const l of ls){const k=l.chave||l.grupo||l.id; (grupos.get(k)||grupos.set(k,[]).get(k)).push(l)}
  for(const g of grupos.values()){const t=g.reduce((a,l)=>a+(+l.valor||0),0), semForn=!String(g[0].pessoa||"").trim();
    if(!(valor>0)||Math.abs(t-valor)<=Math.max(0.05,valor*0.005)||semForn&&!valor) return {...g[0],totalNota:t}}
  return null};
window.finTitulares=()=>[...new Set(fnLanc.map(l=>l.titular).filter(Boolean))];
window.finNfOpcao=function(fin){
  if(!fin) return "";
  const ja=jaLancada(fin.chave,fin.numero,fin.emit);
  if(ja) return `<p class="note">Esta nota já está no Financeiro (${esc(ja.descricao)}).</p>`;
  const pv=nfProvavel(fin.numero,fin.emit,fin.total);
  if(pv) return `<div class="nf-ret"><b>⚠️ A NF ${esc(fin.numero)} já parece estar no Financeiro</b><span>Conta "${esc(pv.descricao)}"${pv.pessoa?" de "+esc(pv.pessoa):" sem fornecedor"}, ${brl(pv.totalNota)}${pv.status==="pago"?", paga em "+brDate(pv.pagoEm||pv.vencimento):""}. Mesmo número e mesmo valor: provavelmente é esta mesma nota${pv.chave?"":" lançada à mão"}. Por isso a caixa abaixo veio desmarcada.</span></div>
    <label class="nf-chk fn-nfopt"><input type="checkbox" id="nf-fin"> Lançar mesmo assim no Financeiro (é outra nota)</label>`;
  const p=fin.dups.length?fin.dups.map(d=>`${brDate(d.venc)} ${brl(d.valor)}`).join(" · "):"sem parcelas na nota (vence na data da nota)";
  if(fin.retirada) return `<div class="nf-ret"><b>📦 Retirada do contrato ${esc(fin.contrato)}</b><span>Nota sem duplicata: o produto já foi pago no contrato e estava no depósito${fin.emit?" da "+esc(fin.emit):""}. Entra só no estoque, sem conta nova no Financeiro.</span></div>
    <label class="nf-chk fn-nfopt"><input type="checkbox" id="nf-fin"> Lançar mesmo assim no Financeiro (conta a pagar de ${brl(fin.total)})</label>`;
  return `<label class="nf-chk fn-nfopt"><input type="checkbox" id="nf-fin" checked> Lançar também no Financeiro (contas a pagar)</label>
    <p class="note">Total da nota ${brl(fin.total)}${fin.dest?` · em nome de ${esc(fin.dest)}`:""} · ${p}</p>`;
};
function parcelasDaNota(fin,data){
  return fin.dups.length?fin.dups.map(d=>({venc:d.venc,valor:d.valor})):[{venc:data||fin.data,valor:fin.total}];
}
/* para ligacoes.js: contas, mesma regra de nota+fornecedor, abrir uma conta para editar */
window.finLig={lanc:()=>fnLanc, pronto:()=>fnCarregou, nfKey, norm};
window.finEditar=id=>{const l=fnLanc.find(x=>x.id===id); if(!l) return; show("fin_contas"); setTimeout(()=>formEditar(l),60)};
window.finDaNota=async function(fin,{data,nf,origem,itens,anexos,itensCat}){
  window.finDaNota.ultimo=null;
  if(!db||!fin) return "";
  if(jaLancada(fin.chave,nf||fin.numero,origem||fin.emit)) return "";
  let cat=itens?.length?catDosItens(itens.map(i=>({classe:i.classe,desc:i.nome,valor:i.v}))):fin.categoria;
  if(itensCat){ // cada item com a sua categoria (estoque → pela classe; peça → manutenção; animais…)
    fin={...fin,itens:fin.itens.map((x,i)=>({...x,...(itensCat[i]||{})}))};
    const t={}; for(const i of fin.itens){const c=i.cat||cat; t[c]=(t[c]||0)+(Number(i.valor)||0)} cat=Object.entries(t).sort((a,b)=>b[1]-a[1])[0]?.[0]||cat;
    if(fin.itens.every(i=>(i.cat||cat)===cat)) fin.itens=fin.itens.map(({cat:_,...i})=>i);}
  const parcs=parcelasDaNota(fin,data), agora=new Date().toISOString(), grupo=parcs.length>1?rid():null;
  for(let i=0;i<parcs.length;i++){
    const b={natureza:"pagar",descricao:`Compra de ${catNome(cat).toLowerCase()} — NF ${nf||fin.numero}`,pessoa:origem||fin.emit,categoria:cat,forma:formaNota(fin),
      competencia:data||fin.data,vencimento:parcs[i].venc,valor:parcs[i].valor,status:"aberto",nf:nf||fin.numero,titular:fin.dest||"",chave:fin.chave,itens:fin.itens,obs:"",contrato:fin.contrato||"",criadoEm:agora};
    if(grupo){b.grupo=grupo; b.parcela=`${i+1}/${parcs.length}`}
    if(anexos?.length) b.anexos=anexos;
    const rf=await db.collection("fin_lanc").add(b); if(!window.finDaNota.ultimo) window.finDaNota.ultimo=grupo||rf?.id||null;
  }
  return ` ${parcs.length>1?parcs.length+" parcelas lançadas":"Conta a pagar lançada"} no Financeiro.`;
};
let fnXmlTxt=null;
async function importarXml(file){
  try{
    const txt=await file.text();
    const doc=new DOMParser().parseFromString(txt,"application/xml");
    if(doc.querySelector("parsererror")) throw 0;
    const fin=window.finDadosXml(doc); if(!fin||!fin.itens.length) throw 0;
    const ja=jaLancada(fin.chave,fin.numero,fin.emit);
    fnReset(); fnSetNat("pagar"); fnChave=fin.chave||null; fnXmlTxt=txt;
    $("#fn-desc").value=`Nota ${fin.numero} — ${fin.emit}`; $("#fn-pessoa").value=fin.emit; $("#fn-data").value=fin.data; $("#fn-nf").value=fin.numero; $("#fn-tit").value=fin.dest;
    $("#fn-cat").value=fin.categoria; jurosVis(); $("#fn-contrato").value=fin.contrato||"";
    $("#fn-forma").value=formaNota(fin);
    itensRender(fin.itens.map(i=>{const c=classeCat("",i.desc); return c&&c!==fin.categoria?{...i,cat:c}:i})); parcsRender(parcelasDaNota(fin));
    const noEst=(typeof estoque!=="undefined"?estoque:[]).some(e=>(e.entradas||[]).some(x=>x.chave&&x.chave===fin.chave));
    origemTxt(ja?`<span class="falta">Atenção: esta nota já foi lançada (${esc(ja.descricao)}).</span>`:
      `Nota ${esc(fin.numero)} lida: ${fin.itens.length} ite${fin.itens.length===1?"m":"ns"}, ${fin.dups.length||1} parcela(s). Confira a categoria e salve.`+
      (fin.retirada?` <span class="falta">Atenção: é uma nota de <b>retirada do contrato ${esc(fin.contrato)}</b> (sem duplicata) — o produto já foi pago no contrato. Salvar aqui cria uma conta a pagar nova; se o contrato já está no Financeiro, não salve.</span>`:"")+
      (noEst?"":` <span class="note">Se forem insumos para o estoque, importe pela aba <b>Estoque</b>: lá entra no estoque e no Financeiro de uma vez.</span>`)+
      ` <button type="button" class="link" id="fn-danfe">Ver DANFE</button>`);
    $("#fn-danfe").onclick=()=>window.danfeAbrir?.(fnXmlTxt);
    $("#fn-form").scrollIntoView({block:"start"}); // abre a janela do formulário (form-botao.js) já preenchido
  }catch{window.fbAbre?.("#fn-form"); flash("#fn-toast","Não consegui ler o XML. Confira se é o XML da NF-e.")}
}

/* Várias notas de uma vez (histórico): só no Financeiro, sem mexer no estoque */
let loteNotas=[];
async function importarLote(files){
  const box=$("#fn-lxml"); box.hidden=false; box.innerHTML=`<p class="note">Lendo ${files.length} notas…</p>`;
  const vistas=new Set(); loteNotas=[];
  for(const f of files){
    let fin=null, txt=""; try{txt=await f.text(); const doc=new DOMParser().parseFromString(txt,"application/xml"); if(!doc.querySelector("parsererror")) fin=window.finDadosXml(doc)}catch{}
    if(!fin||!fin.itens.length){loteNotas.push({arq:f.name,erro:"não é XML de NF-e"});continue}
    if(fin.chave&&vistas.has(fin.chave)){loteNotas.push({arq:f.name,fin,erro:"repetida na seleção"});continue}
    vistas.add(fin.chave);
    if(jaLancada(fin.chave,fin.numero,fin.emit)){loteNotas.push({arq:f.name,fin,erro:"já está no Financeiro"});continue}
    loteNotas.push({arq:f.name,fin,txt});
  }
  loteNotas.sort((a,b)=>String(a.fin?.data||"").localeCompare(String(b.fin?.data||"")));
  const boas=loteNotas.filter(x=>!x.erro), tot=boas.reduce((t,x)=>t+x.fin.total,0);
  box.innerHTML=`<div class="row" style="justify-content:space-between"><b>${boas.length} nota${boas.length===1?"":"s"} para lançar · ${brl(tot)}</b><button type="button" class="link" id="lx-fecha">Cancelar</button></div>
    <div class="fn-lx-lista">${loteNotas.map(x=>`<div class="fn-lx${x.erro?" off":""}"><div><b>${x.fin?`NF ${esc(x.fin.numero)} · ${esc(x.fin.emit)}`:esc(x.arq)}</b>
      <small>${x.erro?`<span class="falta">${esc(x.erro)}</span>`:`${x.fin.data?brDate(x.fin.data):""}${x.fin.dest?" · "+esc(x.fin.dest):""} · ${x.fin.dups.length||1} parcela${(x.fin.dups.length||1)===1?"":"s"}`}</small></div>
      <span class="mono">${x.fin?brl(x.fin.total):""}${x.txt&&x.fin?`<button type="button" class="link fn-lx-dn" data-lxdn="${loteNotas.indexOf(x)}">DANFE</button>`:""}</span></div>`).join("")}</div>
    <div class="grid2">
      <div class="field"><label for="lx-cat">Categoria</label><select id="lx-cat"><option value="">Pela classe dos produtos (automático)</option>${cats("pagar").map(c=>`<option value="${c.k}">${esc(c.l)}</option>`).join("")}</select></div>
      <div class="field"><label for="lx-sit">Situação</label><select id="lx-sit"><option value="pago">Já pagas na data do vencimento (as que vencem depois de hoje ficam em aberto)</option><option value="aberto">Em aberto</option></select></div>
      <div class="field" id="lx-conta-box"><label for="lx-conta">Conta</label><select id="lx-conta">${fnContas.map(c=>`<option value="${c.id}"${c.id===contaPadrao()?" selected":""}>${esc(c.nome)}</option>`).join("")||`<option value="">Cadastre uma conta no Resumo</option>`}</select></div>
    </div>
    <p class="note">Vão só para o Financeiro (contas e livro caixa), com os produtos discriminados. O estoque não muda — notas novas de insumo continuam sendo importadas pela aba Estoque.</p>
    <div class="row"><button type="button" class="btn" id="lx-ok"${boas.length?"":" disabled"}>Lançar ${boas.length} nota${boas.length===1?"":"s"}</button><span class="note" id="lx-st"></span></div>`;
  $("#lx-fecha").onclick=()=>{box.hidden=true;box.innerHTML="";loteNotas=[]};
  box.querySelectorAll("[data-lxdn]").forEach(b=>b.onclick=()=>window.danfeAbrir?.(loteNotas[+b.dataset.lxdn].txt));
  $("#lx-sit").onchange=()=>{$("#lx-conta-box").hidden=$("#lx-sit").value!=="pago"};
  $("#lx-ok").onclick=async()=>{
    const cat=$("#lx-cat").value, pago=$("#lx-sit").value==="pago", conta=$("#lx-conta").value;
    if(pago&&!conta){$("#lx-st").textContent="Cadastre uma conta no Resumo primeiro.";return}
    $("#lx-ok").disabled=true; let n=0;
    try{
      for(const x of loteNotas.filter(x=>!x.erro)){
        const fin=x.fin, parcs=parcelasDaNota(fin), grupo=parcs.length>1?rid():null, agora=new Date().toISOString();
        for(let i=0;i<parcs.length;i++){
          const b={natureza:"pagar",descricao:`Nota ${fin.numero} — ${fin.emit}`,pessoa:fin.emit,categoria:cat||fin.categoria,forma:formaNota(fin),competencia:fin.data,
            vencimento:parcs[i].venc,valor:parcs[i].valor,status:pago&&parcs[i].venc<=hoje()?"pago":"aberto",nf:fin.numero,titular:fin.dest||"",chave:fin.chave,itens:fin.itens,obs:"",contrato:fin.contrato||"",criadoEm:agora};
          if(b.status==="pago"){b.pagoEm=parcs[i].venc; b.contaId=conta}
          if(grupo){b.grupo=grupo; b.parcela=`${i+1}/${parcs.length}`}
          await db.collection("fin_lanc").add(b);
        }
        if(x.txt) window.danfeGuardar?.(x.txt);
        n++; $("#lx-st").textContent=`Lançando… ${n} de ${loteNotas.filter(x=>!x.erro).length}`;
      }
      if(pago) lembraConta(conta);
      box.innerHTML=`<p class="toast">${n} nota${n===1?"":"s"} lançada${n===1?"":"s"} no Financeiro.</p>`; setTimeout(()=>{box.hidden=true},5000); loteNotas=[];
    }catch(err){$("#lx-st").textContent=`Parei em ${n} notas: ${erroTxt(err)} Escolha os arquivos de novo — as já lançadas são puladas.`; $("#lx-ok").disabled=false}
  };
}

/* ---------- Importar a planilha "Consolidado" do Aegro ---------- */
const AEGRO_CAT={"manutencao de maquinas e equipamentos":"manutencao","defensivos":"defensivos","impostos":"impostos","salarios ordenados e comissoes":"maoobra",
  "fertilizantes":"fertilizantes","combustivel":"combustivel","despesas diversas":"outras_d","comunicacao telefone internet":"comunicacao","consorcio":"consorcio",
  "animais":"animais","pro labore":"prolabore","seguros":"seguro","financas nestor griss":"familia_pai","luz":"energia","manutencoes de benfeitorias":"benfeitorias",
  "sementes":"sementes","imposto de veiculo":"impveiculo","med trabalho":"medtrab","servicos tercerizados":"servicos","servicos terceirizados":"servicos",
  "aquisicao de maquinas e implementos":"investimento","emprestimos":"emprestimo","arrendamento":"arrendamento","financiamentos":"financ"};
const APELIDO_PADRAO={"abastecedora de combustiveis griss ltda":"Posto Griss"};
const hashTxt=t=>{let h1=0xdeadbeef,h2=0x41c6ce57; for(let i=0;i<t.length;i++){const c=t.charCodeAt(i); h1=Math.imul(h1^c,2654435761); h2=Math.imul(h2^c,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909); h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (4294967296*(2097151&h2)+(h1>>>0)).toString(36)};
const xlsData=v=>{if(v==null||v==="") return "";
  if(typeof v==="number") return new Date(Math.round((v-25569)*864e5)).toISOString().slice(0,10);
  if(v instanceof Date) return v.toISOString().slice(0,10);
  const m=String(v).match(/(\d{2})\/(\d{2})\/(\d{4})/); if(m) return `${m[3]}-${m[2]}-${m[1]}`;
  const m2=String(v).match(/(\d{4})-(\d{2})-(\d{2})/); return m2?m2[0]:""};
const xlsNum=v=>typeof v==="number"?v:v==null||v===""?0:(parseNum(String(v).replace(/[R$\s]/g,""))||0);
/* agrupadores do Aegro: "Contrato 80668", "SAFRA MILHO 25/26", "Trigo 25 - Talhão 2", "Pedido Casarão 3754"… */
function lerAgrupador(txt){
  const out={contrato:"",cultura:"",safra:null,talhoes:[],tags:[]};
  for(const p0 of String(txt||"").split(",").map(x=>x.trim()).filter(Boolean)){
    let p=p0, m;
    if((m=p.match(/contrato\s*n?[ºo°.]*\s*([\d.]+)/i))){out.contrato=out.contrato||m[1].replace(/\./g,""); continue}
    if((m=p.match(/pedido\D*(\d+)/i))){out.contrato=out.contrato||"Pedido "+m[1]; continue}
    const c=cultDoTexto(p); if(c&&!out.cultura) out.cultura=c;
    if((m=p.match(/\b(\d{2})\s*\/\s*(\d{2})\b/))&&+m[2]===(+m[1]+1)%100) out.safra=out.safra??2000+(+m[1]);
    if((m=norm(p).match(/talhao\s*(\d+)/))){const n=TALHOES.find(t=>norm(t.n)===norm("talhao "+m[1])); if(n&&!out.talhoes.includes(n.n)) out.talhoes.push(n.n)}
    if(!c&&!/talh/i.test(p)) out.tags.push(p0);
  }
  return out;
}
let aeg=null;
async function importarAegro(file){
  const box=$("#fn-aeg"); box.hidden=false; box.innerHTML=`<p class="note">Lendo ${esc(file.name)}…</p>`;
  try{
    if(typeof XLSX==="undefined") throw new Error("Não consegui abrir o leitor de planilhas. Verifique a internet.");
    const wb=XLSX.read(await file.arrayBuffer(),{type:"array"});
    const ws=wb.Sheets[wb.SheetNames.find(n=>/consolid/i.test(n))||wb.SheetNames[0]];
    const linhas=XLSX.utils.sheet_to_json(ws,{raw:true,defval:null});
    if(!linhas.length) throw new Error("A planilha está vazia.");
    const cab=Object.keys(linhas[0]), col=re=>cab.find(k=>re.test(norm(k)));
    const C={tipo:col(/^tipo$/),lanc:col(/lancamento/),venc:col(/vencimento/),pag:col(/pagamento/),nf:col(/nota fiscal/),forn:col(/fornecedor|origem/),prod:col(/produtor/),
      cat:col(/categoria/),agr:col(/agrupador/),desc:col(/descri/),parc:col(/parcela/),ent:col(/valor de entrada/),sai:col(/valor de saida/),real:col(/realizado/)};
    if(!C.tipo||!C.venc||!(C.ent||C.sai)) throw new Error("Esta planilha não tem as colunas do Aegro (Tipo, Data de Vencimento, Valor de Entrada/Saída).");
    const tx=v=>String(v??"").normalize("NFC").trim();
    const R=linhas.map((r,i)=>{
      const tipo=norm(r[C.tipo]), ent=xlsNum(r[C.ent]), sai=xlsNum(r[C.sai]), real=xlsNum(r[C.real]);
      return {i,nat:tipo.startsWith("entr")?"receber":"pagar",lanc:xlsData(r[C.lanc]),venc:xlsData(r[C.venc]),pag:xlsData(r[C.pag]),nf:tx(r[C.nf]),
        forn:tx(r[C.forn]),prod:tx(r[C.prod]),catA:tx(r[C.cat]),agr:tx(r[C.agr]),desc:tx(r[C.desc]),parc:tx(r[C.parc]),valor:tipo.startsWith("entr")?ent:(sai||real)}}).filter(r=>r.valor>0&&(r.venc||r.lanc));
    // categorias do Aegro → do app
    const catsA={}; for(const r of R){const k=r.catA||"(sem categoria)"; const x=catsA[k]||={n:0,v:0,nat:r.nat}; x.n++; x.v+=r.valor}
    const mapa={}; for(const [k,x] of Object.entries(catsA)){const nk=norm(k);
      mapa[k]=nk==="entradas"?"auto_r":AEGRO_CAT[nk]||[...cats("pagar"),...cats("receber")].find(c=>norm(c.l)===nk||norm(CURTO[c.k])===nk)?.k||(x.nat==="receber"?"outras_r":"novo")}
    const forns={}; for(const r of R) if(r.forn){const x=forns[r.forn]||={n:0,v:0}; x.n++; x.v+=r.valor}
    aeg={R,mapa,catsA,forns,arq:file.name};
    aegTela();
  }catch(e){box.innerHTML=`<p class="falta">${esc(e?.message||"Não consegui ler a planilha. Confira se é o .xlsx exportado do Aegro.")}</p><button type="button" class="link" id="aeg-x">Fechar</button>`; $("#aeg-x").onclick=()=>{box.hidden=true}}
}
const aegNome=f=>{const n=norm(f); return fnCfg.apelidos?.[n]||APELIDO_PADRAO[n]||nomeCurto(f).replace(/\s+\d{8,}$/,"")};
/* monta os lançamentos a partir das linhas (agrupa por nota/parcela) */
function aegMontar(){
  const {R,mapa}=aeg, ap={...APELIDO_PADRAO,...(fnCfg.apelidos||{})};
  document.querySelectorAll("#aeg-forn input").forEach(i=>{const v=i.value.trim(); if(v) ap[norm(i.dataset.f)]=v});
  document.querySelectorAll("#aeg-cats select").forEach(sel=>{mapa[sel.dataset.c]=sel.value});
  const nome=f=>f?(ap[norm(f)]||nomeCurto(f).replace(/\s+\d{8,}$/,"")):"";
  const titVar={}; for(const r of R) if(r.prod){const k=norm(r.prod); const t=titulo(r.prod); if(!titVar[k]||/[^\x00-\x7f]/.test(t)) titVar[k]=t}
  const catDe=r=>{const m=mapa[r.catA||"(sem categoria)"];
    if(m==="auto_r") return /venda agr/i.test(r.agr)||(/venda/i.test(r.desc)&&cultDoTexto(r.desc))?"graos":"outras_r";
    if(m==="novo") return "c_"+hashTxt(norm(r.catA)).slice(0,6);
    return m};
  const G=new Map(), ocorr={};
  for(const r of R){
    const cat=catDe(r), pm=r.parc.match(/^(\d+)\s*\/\s*(\d+)$/), nP=pm?+pm[2]:1, pessoa=nome(r.forn);
    let k;
    if(r.nf) k=`nf|${nfKey(r.nf,pessoa||r.forn)}|${cat}|${r.nat}`;
    else if(nP>1) k=`p|${norm(pessoa)}|${norm(r.desc)}|${r.lanc}|${nP}|${cat}|${r.nat}`;
    else {const base=`u|${r.lanc}|${r.venc}|${norm(r.desc).slice(0,60)}|${r.valor.toFixed(2)}|${cat}|${r.nat}`; ocorr[base]=(ocorr[base]||0)+1; k=base+"|"+ocorr[base]}
    const g=G.get(k)||{k,cat,nat:r.nat,nf:r.nf,pessoa,forn:r.forn,lanc:r.lanc,rows:[],parcs:new Map()};
    g.rows.push(r); if(r.lanc&&(!g.lanc||r.lanc<g.lanc)) g.lanc=r.lanc;
    const pk=`${pm?pm[1]:""}|${r.venc}|${r.pag}`; const pc=g.parcs.get(pk)||{n:pm?+pm[1]:0,N:nP,venc:r.venc||r.lanc,pag:r.pag,valor:0};
    pc.valor+=r.valor; g.parcs.set(pk,pc); G.set(k,g);
  }
  const existentes=new Set(fnLanc.map(l=>l.origem).filter(Boolean));
  const docs=[]; let jaOrig=0, jaNF=0;
  for(const g of G.values()){
    if(g.nf&&g.nat==="pagar"&&fnLanc.some(l=>l.nf&&!String(l.origem||"").startsWith("aegro|")&&nfKey(l.nf,l.pessoa)===nfKey(g.nf,g.pessoa))){jaNF++; continue}
    const descs={}; for(const r of g.rows) if(r.desc) descs[r.desc]=(descs[r.desc]||0)+r.valor;
    const ds=Object.keys(descs), agr=lerAgrupador(g.rows.map(r=>r.agr).filter(Boolean).join(","));
    const d0=ds[0]||catNome(g.cat);
    if(!agr.cultura&&/comiss|colheita|plantio/i.test(d0)) agr.cultura=cultDoTexto(d0);
    if(!agr.cultura&&g.cat==="graos") agr.cultura=cultDoTexto(d0);
    const itens=g.nf||ds.length>1?ds.map(d=>({desc:d,valor:+descs[d].toFixed(2)})):[];
    const prod=g.rows.find(r=>r.prod)?.prod, titular=prod?titVar[norm(prod)]:"";
    const ps=[...g.parcs.values()].sort((a,b)=>(a.n-b.n)||a.venc.localeCompare(b.venc)), N=ps.length, grupo=N>1?"aeg"+hashTxt(g.k):null;
    ps.forEach((pc,i)=>{
      const origem=`aegro|${g.k}|${pc.n}|${pc.venc}`; if(existentes.has(origem)){jaOrig++; return}
      const b={natureza:g.nat,descricao:g.nf?(ds.length===1?d0:`Nota ${g.nf} — ${g.pessoa||"fornecedor"}`):d0,pessoa:g.pessoa||(papel(g.cat)==="familia"?pessoaFam({pessoa:"",descricao:d0,categoria:g.cat}):""),
        categoria:g.cat,forma:pc.pag&&pc.pag===g.lanc&&pc.venc===g.lanc?"avista":prazoLongo(g.lanc,pc.venc)?"safra":"prazo",competencia:g.lanc||pc.venc,vencimento:pc.venc,
        valor:+pc.valor.toFixed(2),status:pc.pag?"pago":"aberto",nf:g.nf||"",titular,itens,obs:"",contrato:agr.contrato,cultura:agr.cultura,talhoes:agr.talhoes,safra:agr.safra,
        tags:agr.tags.join(", "),origem,criadoEm:new Date().toISOString()};
      if(pc.pag) b.pagoEm=pc.pag;
      if(grupo){b.grupo=grupo; b.parcela=`${i+1}/${N}`} else if(pc.N>1&&pc.n){b.parcela=`${pc.n}/${pc.N}`}
      docs.push({id:"aeg_"+hashTxt(origem),b});
    });
  }
  return {docs,jaOrig,jaNF,ap};
}
function aegTela(){
  const box=$("#fn-aeg"), {R,mapa,catsA,forns}=aeg;
  const {docs,jaOrig,jaNF}=aegMontar();
  const datas=R.map(r=>r.venc||r.lanc).filter(Boolean).sort(), ab=docs.filter(d=>d.b.status!=="pago");
  const somaN=n=>R.filter(r=>r.nat===n).reduce((t,r)=>t+r.valor,0);
  const opts=(nat,v)=>[...(nat==="receber"?[["auto_r","Venda agrícola ou outras receitas (automático)"]]:[]),...cats(nat).map(c=>[c.k,c.l]),...(nat==="pagar"?[["novo","Criar categoria com o nome do Aegro"]]:[])]
    .map(([k,l])=>`<option value="${k}"${k===v?" selected":""}>${esc(l)}</option>`).join("");
  box.innerHTML=`<div class="row" style="justify-content:space-between"><b>Planilha do Aegro · ${esc(aeg.arq)}</b><button type="button" class="link" id="aeg-x">Cancelar</button></div>
    <div class="stats fn-aeg-st"><div class="stat"><b>${R.length}</b><span>linhas (${brDate(datas[0])} a ${brDate(datas.at(-1))})</span></div>
      <div class="stat"><b>${docs.length}</b><span>lançamentos novos</span></div><div class="stat"><b>${ab.length}</b><span>em aberto · ${brlC(ab.reduce((t,d)=>t+d.b.valor,0))}</span></div></div>
    <p class="note">Entradas ${brl(somaN("receber"))} · saídas ${brl(somaN("pagar"))}. As linhas de cada nota e parcela viram uma conta só, com os produtos discriminados.${jaOrig?` ${jaOrig} já tinham sido importados antes e ficam de fora.`:""}${jaNF?` ${jaNF} nota${jaNF===1?"":"s"} já ${jaNF===1?"estava":"estavam"} no Financeiro (pelo XML ou pelo Diário) e ${jaNF===1?"fica":"ficam"} de fora.`:""}</p>
    <details class="fn-det" open><summary>Categorias do Aegro → categorias do app</summary><div id="aeg-cats" class="fn-aeg-l">${Object.entries(catsA).sort((a,b)=>b[1].v-a[1].v).map(([k,x])=>
      `<div class="fn-aeg-r"><span>${esc(k)} <small class="note">${x.n} linha${x.n===1?"":"s"} · ${brlC(x.v)}</small></span><select data-c="${esc(k)}" aria-label="Categoria para ${esc(k)}">${opts(x.nat,mapa[k])}</select></div>`).join("")}</div></details>
    <details class="fn-det"><summary>Nomes dos fornecedores (${Object.keys(forns).length})</summary><p class="note">Nome curto que vai aparecer no app. Coamo, Casarão, C.Vale, Baggio e Alfa são reconhecidos sozinhos.</p><div id="aeg-forn" class="fn-aeg-l">${Object.entries(forns).sort((a,b)=>b[1].n-a[1].n).map(([f,x])=>
      `<div class="fn-aeg-r"><span>${esc(f)} <small class="note">${x.n}</small></span><input data-f="${esc(f)}" value="${esc(aegNome(f))}" aria-label="Nome curto de ${esc(f)}"></div>`).join("")}</div></details>
    <div class="grid2"><div class="field"><label for="aeg-conta">Conta dos pagamentos já feitos</label><select id="aeg-conta"><option value="">Sem conta (só histórico, não mexe no saldo)</option>${fnContas.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join("")}</select></div></div>
    <p class="note">Contrato, safra, cultura e talhão vêm dos agrupadores ("Contrato 80668", "SAFRA MILHO 25/26", "Trigo 25 - Talhão 2"). Nada vai para o estoque nem para Grãos.</p>
    <div class="row"><button type="button" class="btn" id="aeg-ok"${docs.length?"":" disabled"}>Importar ${docs.length} lançamento${docs.length===1?"":"s"}</button><span class="note" id="aeg-st" role="status"></span></div>`;
  $("#aeg-x").onclick=()=>{box.hidden=true; box.innerHTML=""; aeg=null};
  box.querySelectorAll("#aeg-cats select").forEach(s=>s.onchange=()=>{aeg.mapa[s.dataset.c]=s.value; const n=aegMontar().docs.length; $("#aeg-ok").textContent=`Importar ${n} lançamento${n===1?"":"s"}`});
  $("#aeg-ok").onclick=aegImportar;
}
async function aegImportar(){
  const b=$("#aeg-ok"), st=t=>$("#aeg-st").textContent=t;
  if(!b.dataset.armed){b.dataset.armed="1"; b.textContent="Confirmar importação"; return}
  b.disabled=true;
  const {docs,ap}=aegMontar(), conta=$("#aeg-conta").value;
  try{
    // categorias novas e nomes curtos
    const novas=[]; for(const [k,v] of Object.entries(aeg.mapa)) if(v==="novo") novas.push({k:"c_"+hashTxt(norm(k)).slice(0,6),l:k,papel:"custo"});
    const catsP=cats("pagar").filter(c=>!novas.some(n=>n.k===c.k));
    await salvaCfg({apelidos:ap,...(novas.length?{categorias:{pagar:[...catsP,...novas],receber:cats("receber")}}:{})});
    let n=0, falhas=0;
    for(let i=0;i<docs.length;i+=20){
      await Promise.all(docs.slice(i,i+20).map(async({id,b:d})=>{if(conta&&d.status==="pago") d.contaId=conta;
        try{await db.collection("fin_lanc").doc(id).set(d); n++}catch{falhas++}}));
      st(`Importando… ${n+falhas} de ${docs.length}`);
    }
    $("#fn-aeg").innerHTML=`<p class="${falhas?"falta":"toast"}">${n} lançamento${n===1?"":"s"} importado${n===1?"":"s"} do Aegro.${falhas?` ${falhas} falharam: escolha a planilha de novo (o que já entrou é pulado).`:""}</p>`;
    aeg=null; fnFiltro="todas"; renderContas();
  }catch(e){st(erroTxt(e)); b.disabled=false}
}

/* ---------- AGENDA: contas a pagar e a receber por vencimento (Resumo) + aviso no topo ---------- */
const AG_PER=[["venc","Vencidas"],["hoje","Hoje"],["sem","Esta semana"],["mes","Este mês"],["ano","Este ano"]];
let agSel=null; // "pagar:hoje" etc.
function agLimites(){
  const h=hoje(), d=new Date(h+"T12:00:00"), dw=d.getDay(); d.setDate(d.getDate()+(dw===0?0:7-dw));
  return {h, sem:d.toISOString().slice(0,10), mes:h.slice(0,7)+"-31", ano:h.slice(0,4)+"-12-31"};
}
function agContas(nat,per){
  const L=agLimites(), ab=fnLanc.filter(l=>l.status!=="pago"&&l.natureza===nat&&l.vencimento);
  const f={venc:v=>v<L.h, hoje:v=>v===L.h, sem:v=>v>=L.h&&v<=L.sem, mes:v=>v>=L.h&&v<=L.mes, ano:v=>v>=L.h&&v<=L.ano}[per];
  return ab.filter(l=>f(l.vencimento)).sort((a,b)=>a.vencimento.localeCompare(b.vencimento)||vp(b)-vp(a));
}
function renderAgenda(){
  const box=$("#fn-ag"); if(!box) return;
  const soma=a=>a.reduce((t,l)=>t+vp(l),0);
  const linha=nat=>`<div class="ag-row ag-${nat}"><span class="ag-lab">${nat==="pagar"?"A pagar":"A receber"}</span><div class="ag-tiles">${AG_PER.map(([k,t])=>{const a=agContas(nat,k), sel=agSel===nat+":"+k;
    return `<button type="button" class="ag-tile${sel?" sel":""}${k==="venc"&&a.length?" ag-alerta":""}" data-ag="${nat}:${k}" aria-pressed="${sel}"><span>${t}</span><b>${a.length?brlC(soma(a)):"–"}</b><small>${a.length} conta${a.length===1?"":"s"}</small></button>`}).join("")}</div></div>`;
  let lista="";
  if(agSel){
    const [nat,per]=agSel.split(":"), a=agContas(nat,per), r=nat==="receber";
    lista=`<div class="ag-lista"><div class="row" style="justify-content:space-between"><b>${r?"A receber":"A pagar"} — ${AG_PER.find(x=>x[0]===per)[1].toLowerCase()}: ${brl(soma(a))}</b><button type="button" class="link" data-agx>Fechar</button></div>
      ${a.length?a.map(l=>`<div class="ag-it"><div class="ag-it-t"><b>${esc(l.descricao)}${l.parcela?` <small class="note">${esc(l.parcela)}</small>`:""}</b><small>${[l.pessoa,catNome(l.categoria)].filter(Boolean).map(esc).join(" · ")}</small></div>
        <div class="ag-it-v"><span class="mov-q ${r?"in":"out"}">${r?"+":"−"}${brl(vp(l))}</span>${situacao(l)}</div>
        <div class="ag-it-b"><button type="button" class="btn fn-mini" data-agpg="${l.id}">${r?"Receber":"Pagar"}</button><button type="button" class="link" data-agab="${l.id}">Ver</button></div></div>`).join(""):`<p class="note">Nenhuma conta ${r?"a receber":"a pagar"} neste período.</p>`}</div>`;
  }
  box.innerHTML=`<h3>Contas por vencimento <small>toque num quadro para ver a lista</small></h3>${linha("pagar")}${linha("receber")}${lista}`;
  box.querySelectorAll("[data-ag]").forEach(b=>b.onclick=()=>{agSel=agSel===b.dataset.ag?null:b.dataset.ag; renderAgenda()});
  box.querySelector("[data-agx]")?.addEventListener("click",()=>{agSel=null; renderAgenda()});
  const vai=(id,pagar)=>{const l=fnLanc.find(x=>x.id===id); if(!l) return; fnFiltro="abertas"; $("#fn-busca").value=""; fnBaixa=pagar?id:null; show("fin_contas");
    setTimeout(()=>{const a=$("#bx-"+id)?.closest("article"); if(a){a.classList.add("open"); a.scrollIntoView({block:"center",behavior:"smooth"})}},150)};
  box.querySelectorAll("[data-agpg]").forEach(b=>b.onclick=()=>vai(b.dataset.agpg,true));
  box.querySelectorAll("[data-agab]").forEach(b=>b.onclick=()=>vai(b.dataset.agab,false));
}
// aviso no topo do app (como o dos lembretes): contas vencidas ou que vencem hoje
const AG_DISP="fn-ag-dispensa";
function agAviso(){
  let box=$("#fn-alerta-top");
  if(!box){box=document.createElement("div"); box.className="lm-alerta fn-alerta-top"; box.id="fn-alerta-top"; box.hidden=true; box.setAttribute("role","status");
    box.innerHTML=`<span class="lm-al-ic" aria-hidden="true">💰</span><div class="lm-al-txt"><b id="fn-at-tit"></b><span id="fn-at-sub"></span></div><div class="lm-al-bt"><button type="button" class="btn" id="fn-at-ver">Ver</button><button type="button" class="link" id="fn-at-x">Agora não</button></div>`;
    ($("#lm-alerta")||$("#bk-alerta")||$("header")).after(box);
    $("#fn-at-x").onclick=()=>{try{localStorage.setItem(AG_DISP,box.dataset.k||"")}catch{} box.hidden=true};
    $("#fn-at-ver").onclick=()=>{agSel=box.dataset.ir||null; show("fin_resumo"); setTimeout(()=>$("#fn-ag")?.scrollIntoView({block:"start",behavior:"smooth"}),120)}}
  const pv=agContas("pagar","venc"), ph=agContas("pagar","hoje"), rv=agContas("receber","venc"), rh=agContas("receber","hoje");
  const n=pv.length+ph.length+rv.length+rh.length, h=hoje(), k=h+"|"+[pv,ph,rv,rh].map(a=>a.length).join(",");
  let disp=""; try{disp=localStorage.getItem(AG_DISP)||""}catch{}
  if(!n||disp===k||visivel("fin_resumo")){box.hidden=true;return}
  const soma=a=>a.reduce((t,l)=>t+vp(l),0), pt=(v,hj)=>[v.length?`${v.length} vencida${v.length>1?"s":""}`:"",hj.length?`${hj.length} vence${hj.length>1?"m":""} hoje`:""].filter(Boolean).join(" e ");
  const partes=[pv.length||ph.length?`a pagar: ${pt(pv,ph)} (${brlC(soma([...pv,...ph]))})`:"",rv.length||rh.length?`a receber: ${pt(rv,rh)} (${brlC(soma([...rv,...rh]))})`:""].filter(Boolean);
  $("#fn-at-tit").textContent="Contas "+partes.join(" · ");
  const prim=[...pv,...ph,...rv,...rh][0]; $("#fn-at-sub").textContent=prim.descricao+(n>1?` e mais ${n-1}`:"");
  box.dataset.k=k; box.dataset.ir=pv.length?"pagar:venc":ph.length?"pagar:hoje":rv.length?"receber:venc":"receber:hoje"; box.hidden=false;
}

{const sh=window.show; if(typeof sh==="function") window.show=function(){const r=sh.apply(this,arguments); try{agAviso()}catch{} return r}}

/* ---------- LISTA de contas a pagar e a receber ---------- */
function situacao(l){
  const h=hoje();
  if(l.semCaixa) return `<span class="pill ok">Já pago no contrato${l.contrato?" "+esc(l.contrato):""}</span>`;
  if(l.status==="pago"&&l.quitPontos) return ptsAgendado(l)?`<span class="pill prox">🎁 Pontos agendados ${brDate(l.pagoEm)}</span>`:`<span class="pill ok">${caixaDe(l)>0.004?"Pago com pontos + conta":"Pago com pontos"} ${brDate(l.pagoEm||l.vencimento)}</span>`;
  if(l.status==="pago") return l.quitGraos?`<span class="pill ok">Quitada em grãos</span>`:`<span class="pill ok">${l.natureza==="receber"?"Recebido":"Pago"} ${brDate(l.pagoEm||l.vencimento)}</span>`;
  const d=dias(h,l.vencimento);
  return d<0?`<span class="pill venc">Vencida há ${-d} dia${d===-1?"":"s"}</span>`:d===0?`<span class="pill venc">Vence hoje</span>`:d<=7?`<span class="pill prox">Vence em ${d} dia${d===1?"":"s"}</span>`:`<span class="pill">Vence ${brDate(l.vencimento)}</span>`;
}
function renderContas(){
  const h=hoje();
  const ab=fnLanc.filter(l=>l.status!=="pago"&&l.natureza!=="transf");
  const sm=a=>a.reduce((t,l)=>t+vp(l),0);
  $("#fn-s-pagar").textContent=brlC(sm(ab.filter(l=>l.natureza==="pagar")));
  $("#fn-s-receber").textContent=brlC(sm(ab.filter(l=>l.natureza==="receber")));
  const v=ab.filter(l=>l.vencimento<h); $("#fn-s-venc").textContent=v.length?brlC(sm(v)):"0";
  renderFaturas();
  $("#fn-filtro").innerHTML=Object.entries(FN_FILTROS).map(([k,l])=>`<button type="button" class="chip" aria-pressed="${k===fnFiltro}" data-k="${k}">${l}</button>`).join("");
  $("#fn-filtro").querySelectorAll("button").forEach(b=>b.onclick=()=>{fnFiltro=b.dataset.k;renderContas()});
  const q=norm($("#fn-busca").value);
  let vis=fnLanc.filter(l=>{
    switch(fnFiltro){case "abertas":return l.status!=="pago"&&l.natureza!=="transf"; case "pagar":return l.status!=="pago"&&l.natureza==="pagar";
      case "receber":return l.status!=="pago"&&l.natureza==="receber"; case "vencidas":return l.status!=="pago"&&l.natureza!=="transf"&&l.vencimento<h;
      case "pagas":return l.status==="pago"; default:return true}});
  if(q) vis=vis.filter(l=>norm([l.descricao,l.pessoa,l.nf,l.titular,l.obs,catNome(l.categoria),l.contrato,ctrTxt(l.contrato),destTxt(l),l.tags,...(l.itens||[]).map(i=>i.desc)].join(" ")).includes(q));
  vis.sort(fnFiltro==="pagas"||fnFiltro==="todas"?(a,b)=>dataLanc(b).localeCompare(dataLanc(a)):(a,b)=>a.vencimento.localeCompare(b.vencimento));
  $("#fn-lista").innerHTML=vis.length?vis.slice(0,300).map(l=>{
    const tr=l.natureza==="transf", r=l.natureza==="receber";
    const cor=tr?"--muted":l.status==="pago"?"--line":l.vencimento<h?"--danger":r?"--accent":"--t-aplicacao";
    return `<article class="rec fn-rec" style="--c:var(${cor})">
      <div class="rec-top"><span class="rec-tipo">${esc(l.descricao)}${l.parcela?` <small class="note">parcela ${esc(l.parcela)}</small>`:""}</span><span class="mov-q ${r?"in":"out"}">${tr?"":r?"+":"−"}${brl(vp(l))}</span></div>
      <div class="rec-top">${tr?`<span>${esc(nomeConta(l.contaId))} → ${esc(nomeConta(l.contaDestino))} · ${brDate(l.pagoEm)}</span>`:situacao(l)}<span class="note">${tr?"Transferência":esc(catNome(l.categoria))}</span></div>
      ${tr?"":`<div class="rec-campos">${l.pessoa?`<span>${r?"Comprador":"Fornecedor"} <b>${esc(l.pessoa)}</b></span>`:""}${l.nf?`<span>NF <b>${esc(l.nf)}</b></span>`:""}${l.forma?`<span>${esc(FN_FORMAS[l.forma]||l.forma)}</span>`:""}${(()=>{const p=pctLanc(l); if(!p||tr) return ""; return l.status==="pago"?`<span>Nota <b>${brl(l.valor)}</b></span>${l.valorPago!=null&&Number(l.valorPago)<Number(l.valor)?`<span>Desconto <b>${brl(Number(l.valor)-Number(l.valorPago))}</b></span>`:""}`:`<span>Nota <b>${brl(l.valor)}</b></span><span>Desconto do contrato <b>−${num(p*100)}% (${brl(Number(l.valor)-liqPrev(l))})</b></span>`})()}${l.categoria==="financ"?`<span>Juros <b>${l.juros!=null?brl(l.juros):"não informado"}</b></span>`:""}${l.titular?`<span>Em nome de <b>${esc(l.titular)}</b></span>`:""}${l.contrato?`<span><b>${esc(ctrTxt(l.contrato))}</b>${window.ctrRelatorio?` <button type="button" class="link" data-ctrrelc="${esc(l.contrato)}">relatório</button>`:""}</span>`:""}${destTxt(l)?`<span>Destino <b>${esc(destTxt(l))}</b></span>`:""}${l.status==="pago"&&!l.contaId&&!l.quitGraos&&!l.quitPontos?`<span class="note">sem conta (histórico)</span>`:""}${l.status==="pago"&&l.quitPontos?`<span>🎁 Pontos <b>${esc(l.quitPontos.programa||"Fideliza")}</b> <b>${brl(ptsDe(l))}</b>${l.quitPontos.dono?` de <b>${esc(l.quitPontos.dono)}</b>`:""}${ptsAgendado(l)?` · descontados em <b>${brDate(l.pagoEm)}</b>`:""}</span>`:""}${l.status==="pago"&&l.contaId&&(!l.quitPontos||caixaDe(l)>0.004)?`<span>Conta <b>${esc(nomeConta(l.contaId))}</b>${l.quitPontos?` <b>${brl(caixaDe(l))}</b>`:""}</span>`:""}${l.quitGraos?`<span>Quitada com <b>${num(l.quitGraos.sacas)} sc de ${esc(l.quitGraos.cultura)}</b></span>`:""}${l.valorPago!=null&&l.status==="pago"&&Math.abs(l.valorPago-l.valor)>0.004?`<span>Previsto <b>${brl(l.valor)}</b></span>`:""}</div>`}
      ${(l.itens||[]).length?`<details class="fn-det"><summary>${l.itens.length} ite${l.itens.length===1?"m":"ns"}</summary>${l.itens.map(i=>`<div class="fn-it"><span>${esc(itTxt(i))}</span><span class="mono">${i.valor!=null?brl(i.valor):""}</span></div>`).join("")}</details>`:""}
      ${(l.anexos||[]).length?`<div class="anx-links">${anxLinks(l.anexos)}</div>`:""}
      ${l.obs?`<p class="rec-desc">${esc(l.obs)}</p>`:""}
      ${assinatura(l)}
      <div class="fn-baixa" id="bx-${l.id}" hidden></div>
      <div class="rec-actions">${!tr&&l.status!=="pago"?`<button type="button" class="btn fn-mini" data-fbx="${l.id}">${r?"Receber":"Pagar"}</button>`:""}${!tr&&l.status==="pago"?`<button type="button" class="link" data-fdes="${l.id}">Desfazer ${r?"recebimento":"pagamento"}</button>`:""}${l.chave?`<button type="button" class="link" data-danfe="${l.chave}">DANFE</button>`:""}${podeEstoque(l)?`<button type="button" class="link" data-fnest="${l.id}">📦 Lançar no estoque</button>`:""}<button type="button" class="link" data-fed="${l.id}">Editar</button><button type="button" class="link danger" data-fdel="${l.id}">Excluir</button></div>
    </article>`}).join("")+(vis.length>300?`<p class="note">Mostrando 300 de ${vis.length}. Use a busca para achar os outros.</p>`:""):
    `<div class="empty">${fnLanc.length?"Nada com esse filtro.":"Nenhuma conta lançada ainda.<br>Use o formulário, importe o XML de uma nota ou traga do Diário pelo Resumo."}</div>`;
  const L=$("#fn-lista");
  L.querySelectorAll("[data-fed]").forEach(b=>b.onclick=()=>formEditar(fnLanc.find(x=>x.id===b.dataset.fed)));
  L.querySelectorAll("[data-fnest]").forEach(b=>b.onclick=()=>{const l=fnLanc.find(x=>x.id===b.dataset.fnest); if(l) paraEstoque(l)});
  L.querySelectorAll("[data-fdel]").forEach(b=>b.onclick=()=>{const fn=async()=>{await db.collection("fin_lanc").doc(b.dataset.fdel).delete()}; window.ligDel?window.ligDel("conta",b.dataset.fdel,b,fn):confirmar(b,"Confirmar exclusão",fn)});
  L.querySelectorAll("[data-fbx]").forEach(b=>b.onclick=()=>abreBaixa(fnLanc.find(x=>x.id===b.dataset.fbx)));
  L.querySelectorAll("[data-fdes]").forEach(b=>b.onclick=()=>confirmar(b,"Confirmar: voltar para em aberto",async()=>{
    const l=fnLanc.find(x=>x.id===b.dataset.fdes), {id,...d}=l;
    delete d.pagoEm; delete d.contaId; delete d.valorPago; d.status="aberto";
    if(d.quitGraos?.grId) await db.collection("graos").doc(d.quitGraos.grId).delete().catch(()=>{});
    delete d.quitGraos; delete d.quitPontos;
    await db.collection("fin_lanc").doc(id).set(d)}));
  if(fnBaixa){const l=fnLanc.find(x=>x.id===fnBaixa); if(l&&l.status!=="pago") abreBaixa(l,true); else fnBaixa=null}
}
const ptsDonos=()=>[...new Set([...PTS_DONOS,...fnLanc.map(x=>x.quitPontos?.dono).filter(Boolean)])];
function ptsDonoPadrao(l){const t=norm(l.titular||""); if(t){const d=ptsDonos().find(n=>norm(n).split(" ")[0]===t.split(" ")[0]); if(d) return d} let p=""; try{p=localStorage.getItem("fn-pdono")||""}catch{} return p||PTS_DONOS[0]}
const progLista=()=>[...new Set(["Fideliza Coamo",...fnLanc.map(x=>x.quitPontos?.programa).filter(Boolean)])];
function progPadrao(l){let p=""; try{p=localStorage.getItem("fn-prog")||""}catch{} const forn=String(l.pessoa||"").toLowerCase();
  return progLista().find(x=>forn&&x.toLowerCase().includes(forn.split(/\s+/)[0]))||p||"Fideliza Coamo"}
function abreBaixa(l,manter){
  document.querySelectorAll(".fn-baixa").forEach(x=>{if(x.id!=="bx-"+l.id){x.hidden=true;x.innerHTML=""}});
  const box=$("#bx-"+l.id); if(!box) return;
  if(!manter&&!box.hidden){box.hidden=true;box.innerHTML="";fnBaixa=null;return}
  fnBaixa=l.id; const r=l.natureza==="receber";
  if(box.innerHTML&&manter){box.hidden=false;return}
  const cults=[...new Set(["Soja","Milho","Trigo",...((typeof graos!=="undefined"?graos:[]).map(g=>g.cultura))].filter(Boolean))];
  const locs=[...new Set([...(typeof DEPOSITOS!=="undefined"?DEPOSITOS:[]),...((typeof graos!=="undefined"?graos:[]).map(g=>g.local))].filter(Boolean))];
  box.hidden=false;
  box.innerHTML=`<div class="chips fn-bx-modo">${[["dinheiro",r?"Recebi na conta":"Paguei com dinheiro / conta"],...(r?[]:[["pontos","🎁 Paguei com pontos (Fideliza)"],["graos","Paguei com grãos"]])].map(([k,t],i)=>`<button type="button" class="chip" aria-pressed="${i===0}" data-m="${k}">${t}</button>`).join("")}</div>
    <div class="grid2" data-bx="dinheiro">
      <div class="field"><label>Data</label><input type="date" class="bx-d" value="${hoje()}"></div>
      <div class="field"><label>Conta</label><select class="bx-c">${fnContas.length?fnContas.map(c=>`<option value="${c.id}"${c.id===contaPadrao()?" selected":""}>${esc(c.nome)}</option>`).join(""):`<option value="">Cadastre uma conta no Resumo</option>`}</select></div>
      <div class="field"><label>Valor ${r?"recebido":"pago"} (R$)</label><input class="bx-v" inputmode="decimal" value="${f2(pctLanc(l)?liqPrev(l):Number(l.valor))}"><small class="note bx-desc"></small></div>
    </div>
    <div data-bx="pontos" hidden>
      <div class="grid2">
        <div class="field"><label>Data em que os pontos pagam a conta</label><input type="date" class="bp-d" value="${l.vencimento&&l.vencimento>hoje()?l.vencimento:hoje()}">${l.vencimento&&l.vencimento>hoje()?`<small class="note">Já vem com o vencimento da duplicata (${brDate(l.vencimento)}). <button type="button" class="link bp-hoje">Usar hoje</button></small>`:""}</div>
        <div class="field"><label>Pontos de quem</label><input class="bp-dono" list="bp-donos" value="${esc(ptsDonoPadrao(l))}"><datalist id="bp-donos">${ptsDonos().map(p=>`<option value="${esc(p)}">`).join("")}</datalist></div>
        <div class="field"><label>Programa de pontos</label><input class="bp-prog" list="bp-progs" value="${esc(progPadrao(l))}"><datalist id="bp-progs">${progLista().map(p=>`<option value="${esc(p)}">`).join("")}</datalist></div>
        <div class="field"><label>Valor pago com os pontos (R$)</label><input class="bp-v" inputmode="decimal" value="${f2(pctLanc(l)?liqPrev(l):Number(l.valor))}"></div>
        <div class="field bp-resto" hidden><label>O resto saiu da conta</label><select class="bp-c">${fnContas.map(c=>`<option value="${c.id}"${c.id===contaPadrao()?" selected":""}>${esc(c.nome)}</option>`).join("")}</select></div>
      </div>
      <p class="note bp-txt"></p>
    </div>
    <div class="grid2" data-bx="graos" hidden>
      <div class="field"><label>Data</label><input type="date" class="bg-d" value="${hoje()}"></div>
      <div class="field"><label>Sacas</label><input class="bg-sc" inputmode="decimal" placeholder="0"></div>
      <div class="field"><label>Cultura</label><select class="bg-cult">${cults.map(c=>`<option>${esc(c)}</option>`).join("")}</select></div>
      <div class="field"><label>Depósito de onde saíram</label><select class="bg-loc">${locs.map(c=>`<option>${esc(c)}</option>`).join("")}</select></div>
      <label class="nf-chk" style="grid-column:1/-1"><input type="checkbox" class="bg-gr" checked> Tirar as sacas do saldo em Grãos (lança como venda pelo valor da conta)</label>
    </div>
    <p class="note">${r?"":pctLanc(l)?`Valor da nota ${brl(l.valor)}; já sugerido com o desconto do contrato (${num(pctLanc(l)*100)}%). Se o desconto foi outro, ajuste.`:"Juros ou desconto (ex.: pagamento adiantado)? Ajuste o valor pago; o valor da nota fica guardado."}</p>
    <div class="row"><button type="button" class="btn fn-mini bx-ok">Confirmar</button><button type="button" class="link bx-no">Cancelar</button><span class="falta bx-st"></span></div>`;
  let modo="dinheiro";
  {const iv=box.querySelector(".bx-v"), dsc=box.querySelector(".bx-desc"); const mostra=()=>{const v=parseNum(iv.value), b=Number(l.valor); dsc.textContent=r||!(v>0)||Math.abs(v-b)<0.005?"":v<b?`Desconto de ${brl(b-v)} (${num((b-v)/b*100)}%)`:`Acréscimo de ${brl(v-b)}`}; iv.addEventListener("input",mostra); mostra()}
  {const iv=box.querySelector(".bp-v"), tx=box.querySelector(".bp-txt"), rs=box.querySelector(".bp-resto"); const total=pctLanc(l)?liqPrev(l):Number(l.valor);
   const dt=box.querySelector(".bp-d");
   const mostra=()=>{const v=parseNum(iv.value), falta=total-(v||0), fut=dt.value&&dt.value>hoje(); rs.hidden=!(falta>0.004);
     tx.textContent=(!(v>0)?"Informe quanto os pontos pagaram.":falta>0.004?`Os pontos pagam ${brl(v)}; o resto (${brl(falta)}) sai da conta escolhida${fut?" nesse dia":""}.`:"A conta fica paga sem sair dinheiro do caixa: não entra no livro caixa nem no saldo das contas. No resultado da safra o custo continua contando (a nota foi paga, com os pontos).")+(fut&&v>0?` Fica agendado: até ${brDate(dt.value)} a conta aparece como "Pagamento com pontos agendado" e não entra nas contas a pagar em dinheiro.`:"")};
   iv.addEventListener("input",mostra); dt.addEventListener("input",mostra); dt.addEventListener("change",mostra);
   box.querySelector(".bp-hoje")?.addEventListener("click",()=>{dt.value=hoje(); mostra()}); mostra()}
  box.querySelectorAll(".fn-bx-modo .chip").forEach(b=>b.onclick=()=>{modo=b.dataset.m; box.querySelectorAll(".fn-bx-modo .chip").forEach(c=>c.setAttribute("aria-pressed",c===b)); box.querySelectorAll("[data-bx]").forEach(x=>x.hidden=x.dataset.bx!==modo)});
  box.querySelector(".bx-no").onclick=()=>{box.hidden=true;box.innerHTML="";fnBaixa=null};
  box.querySelector(".bx-ok").onclick=async()=>{
    const st=t=>box.querySelector(".bx-st").textContent=t, {id,...d}=l;
    try{
      if(modo==="dinheiro"){
        const c=box.querySelector(".bx-c").value, v=parseNum(box.querySelector(".bx-v").value), dt=box.querySelector(".bx-d").value||hoje();
        if(!c){st("Cadastre uma conta no Resumo.");return} if(!(v>0)){st("Informe o valor.");return}
        Object.assign(d,{status:"pago",pagoEm:dt,contaId:c}); lembraConta(c); if(Math.abs(v-Number(l.valor))>0.004) d.valorPago=v; else delete d.valorPago;
      }else if(modo==="pontos"){
        const v=parseNum(box.querySelector(".bp-v").value), dt=box.querySelector(".bp-d").value||hoje(), prog=box.querySelector(".bp-prog").value.trim()||"Fideliza", dono=box.querySelector(".bp-dono").value.trim(), total=pctLanc(l)?liqPrev(l):Number(l.valor);
        if(!(v>0)){st("Informe quanto os pontos pagaram.");return}
        const resto=+(total-v).toFixed(2);
        Object.assign(d,{status:"pago",pagoEm:dt,quitPontos:{programa:prog,valor:+v.toFixed(2),...(dono?{dono}:{})}}); delete d.quitGraos;
        if(resto>0.004){const c=box.querySelector(".bp-c").value; if(!c){st("Escolha a conta de onde saiu o resto.");return} d.contaId=c; lembraConta(c)} else delete d.contaId;
        const pago=+(v+Math.max(0,resto)).toFixed(2); if(Math.abs(pago-Number(l.valor))>0.004) d.valorPago=pago; else delete d.valorPago;
        try{localStorage.setItem("fn-prog",prog); if(dono) localStorage.setItem("fn-pdono",dono)}catch{}
      }else{
        const sc=parseNum(box.querySelector(".bg-sc").value), dt=box.querySelector(".bg-d").value||hoje(), cult=box.querySelector(".bg-cult").value, loc=box.querySelector(".bg-loc").value;
        if(!(sc>0)){st("Informe as sacas.");return}
        const q={sacas:sc,cultura:cult,local:loc};
        if(box.querySelector(".bg-gr").checked){
          const ref=await db.collection("graos").add({tipo:"venda",titular:"lavoura",data:dt,cultura:cult,local:loc,sacas:sc,valorTotal:Number(l.valor)||null,contrato:`Troca: ${l.descricao}`.slice(0,120),obs:`Pagamento de conta no Financeiro${l.pessoa?" ("+l.pessoa+")":""}`,finId:id,criadoEm:new Date().toISOString()});
          q.grId=ref?.id||null;
        }
        Object.assign(d,{status:"pago",pagoEm:dt,quitGraos:q}); delete d.contaId; delete d.valorPago;
      }
      box.querySelector(".bx-ok").disabled=true;
      fnBaixa=null; await db.collection("fin_lanc").doc(id).set(d);
    }catch(err){st(erroTxt(err)); box.querySelector(".bx-ok").disabled=false}
  };
}

/* ---------- LIVRO CAIXA ---------- */
let lcConta="";
function periodos(){
  const h=hoje(), out=[["mes:"+h.slice(0,7),"Este mês"],["mes:"+addMes(h.slice(0,7)+"-01",-1).slice(0,7),"Mês passado"]];
  const sy=safraDe(h), anos=new Set([sy]);
  for(const l of fnLanc) if(l.status==="pago") anos.add(safraDe(l.pagoEm||l.vencimento));
  for(const y of [...anos].sort((a,b)=>b-a)) out.push(["safra:"+y,"Safra "+safraLab(y)]);
  const cal=new Set([+h.slice(0,4)]); for(const l of fnLanc) if(l.status==="pago") cal.add(+(l.pagoEm||l.vencimento).slice(0,4));
  for(const y of [...cal].sort((a,b)=>b-a)) out.push(["ano:"+y,"Ano "+y]);
  out.push(["tudo","Tudo"]);
  return out;
}
function faixa(p){
  if(p.startsWith("mes:")){const m=p.slice(4); return [m+"-01",addMes(m+"-01",1).slice(0,8)+"00"]}
  if(p.startsWith("safra:")){const y=+p.slice(6); return [`${y}-07-01`,`${y+1}-06-30`]}
  if(p.startsWith("ano:")){const y=p.slice(4); return [`${y}-01-01`,`${y}-12-31`]}
  return ["0000","9999"];
}
function lcLinhas(){
  const per=$("#lc-per").value||"mes:"+hoje().slice(0,7), [a,b]=faixa(per), conta=$("#lc-conta").value, tit=$("#lc-tit").value;
  const movs=[];
  for(const l of fnLanc){
    if(l.status!=="pago"||l.quitGraos||l.semCaixa) continue;
    const d=l.pagoEm||l.vencimento, v=caixaDe(l); if(!(v>0)&&l.quitPontos) continue;
    if(l.natureza==="transf"){
      if(!conta) continue; // transferências entre contas não mudam o caixa total
      if(l.contaId===conta) movs.push({l,d,v:-v,c:conta}); if(l.contaDestino===conta) movs.push({l,d,v,c:conta});
      continue;
    }
    if(conta&&l.contaId!==conta) continue;
    if(tit&&norm(l.titular)!==tit) continue;
    movs.push({l,d,v:l.natureza==="receber"?v:-v,c:l.contaId});
  }
  movs.sort((x,y)=>x.d.localeCompare(y.d)||String(x.l.criadoEm).localeCompare(String(y.l.criadoEm)));
  // saldo antes do período (só faz sentido sem filtro de nome)
  let saldo=null;
  if(!tit){
    // o saldo só existe a partir da data do saldo inicial das contas; antes disso (histórico) a coluna some
    const cs=fnContas.filter(c=>!conta||c.id===conta), ini=Object.fromEntries(cs.map(c=>[c.id,c.dataInicial||""]));
    const primeiro=cs.map(c=>c.dataInicial||"").sort()[0];
    if(cs.length&&a>=(primeiro||"")){
      saldo=cs.reduce((t,c)=>t+(Number(c.saldoInicial)||0),0)+movs.filter(m=>m.d<a&&m.c in ini&&m.d>=ini[m.c]).reduce((t,m)=>t+m.v,0);
    }
  }
  const dentro=movs.filter(m=>m.d>=a&&m.d<=b);
  return {dentro,saldo,per,a,b};
}
function renderCaixa(){
  const keep=(id,html,def)=>{const v=$(id).value; $(id).innerHTML=html; if([...$(id).options].some(o=>o.value===v)) $(id).value=v; else if(def!=null) $(id).value=def};
  keep("#lc-per",periodos().map(([k,l])=>`<option value="${k}">${l}</option>`).join(""),"mes:"+hoje().slice(0,7));
  keep("#lc-conta",`<option value="">Todas as contas</option>`+fnContas.map(c=>`<option value="${c.id}">${esc(c.nome)}</option>`).join(""));
  if(lcConta){$("#lc-conta").value=lcConta; lcConta=""}
  const tits=[...new Map(fnLanc.filter(l=>l.titular).map(l=>[norm(l.titular),l.titular])).entries()];
  keep("#lc-tit",`<option value="">Todos</option>`+tits.map(([k,t])=>`<option value="${esc(k)}">${esc(t)}</option>`).join(""));
  const {dentro,saldo}=lcLinhas();
  const ent=dentro.filter(m=>m.v>0).reduce((t,m)=>t+m.v,0), sai=-dentro.filter(m=>m.v<0).reduce((t,m)=>t+m.v,0);
  $("#lc-ent").textContent=brlC(ent); $("#lc-sai").textContent=brlC(sai); $("#lc-res").textContent=brlC(ent-sai);
  let acc=saldo;
  const linhas=dentro.map(m=>{const l=m.l; if(acc!=null) acc+=m.v;
    const hist=l.natureza==="transf"?`${esc(l.descricao||"Transferência")} <small class="note">${esc(nomeConta(l.contaId))} → ${esc(nomeConta(l.contaDestino))}</small>`:
      `${esc(l.descricao)}${l.parcela?` <small class="note">(${esc(l.parcela)})</small>`:""}<small class="note fn-lc-sub">${[l.pessoa,catNome(l.categoria),nomeConta(l.contaId),l.nf?"NF "+l.nf:"",l.titular].filter(Boolean).map(esc).join(" · ")}</small>`+
      ((l.itens||[]).length?`<details class="fn-det"><summary>${l.itens.length} ite${l.itens.length===1?"m":"ns"}</summary>${l.itens.map(i=>`<div class="fn-it"><span>${esc(itTxt(i))}</span><span>${i.valor!=null?brl(i.valor):""}</span></div>`).join("")}</details>`:"");
    return `<tr><td class="fn-lc-d">${brDate(m.d).slice(0,5)}<small class="note">${m.d.slice(0,4)}</small></td><td class="fn-lc-h">${hist}</td><td class="fn-lc-v"><span class="${m.v>0?"fn-pos":"fn-neg"}">${m.v>0?"+":"−"}${brl(Math.abs(m.v))}</span>${acc!=null?`<small class="${acc<0?"fn-neg":""}">saldo ${brl(acc)}</small>`:""}</td></tr>`});
  $("#lc-tbl").innerHTML=dentro.length?`<thead><tr><th>Data</th><th style="text-align:left">Histórico</th><th>Valor${saldo!=null?" / saldo":""}</th></tr></thead><tbody>
    ${saldo!=null?`<tr class="fn-lc-ini"><td></td><td class="fn-lc-h">Saldo anterior</td><td class="fn-lc-v"><small>${brl(saldo)}</small></td></tr>`:""}${linhas.join("")}</tbody>`:
    `<tbody><tr><td class="empty" style="text-align:center">Nenhum pagamento ou recebimento neste período.</td></tr></tbody>`;
}
async function lcPlanilha(){
  const st=t=>$("#lc-st").textContent=t;
  if(typeof downloads==="undefined"||!downloads){st("Download indisponível neste aparelho.");return}
  const {dentro,saldo,per}=lcLinhas(); let acc=saldo;
  const rows=dentro.flatMap(m=>{const l=m.l; if(acc!=null) acc+=m.v;
    const base={"Data":brDate(m.d),"Histórico":l.descricao||"","Parcela":l.parcela||"","Fornecedor / comprador":l.pessoa||"","Categoria":l.natureza==="transf"?"Transferência":catNome(l.categoria),
      "Conta":l.natureza==="transf"?`${nomeConta(l.contaId)} → ${nomeConta(l.contaDestino)}`:nomeConta(l.contaId),"NF":l.nf||"","Em nome de":l.titular||"",
      "Entrada (R$)":m.v>0?+m.v.toFixed(2):"","Saída (R$)":m.v<0?+(-m.v).toFixed(2):"","Saldo (R$)":acc!=null?+acc.toFixed(2):"","Produto / item":"","Valor do item (R$)":""};
    return [base,...(l.itens||[]).map(i=>({...Object.fromEntries(Object.keys(base).map(k=>[k,""])),"Data":brDate(m.d),"Histórico":l.descricao||"","NF":l.nf||"","Produto / item":itTxt(i),"Valor do item (R$)":i.valor??""}))]});
  const wb=XLSX.utils.book_new(), ws=XLSX.utils.json_to_sheet(rows.length?rows:[{"Sem lançamentos":""}]);
  ws["!cols"]=Object.keys(rows[0]||{a:1}).map(k=>({wch:Math.min(50,Math.max(12,k.length+2,...rows.slice(0,200).map(r=>String(r[k]??"").length)))}));
  XLSX.utils.book_append_sheet(wb,ws,"Livro caixa");
  const nome=`Livro caixa - ${$("#lc-per").selectedOptions[0]?.textContent||"periodo"}.xlsx`.replace(/[\/\\:*?"<>|]/g,"-");
  try{const r=await downloads.save({filename:nome,data:new Blob([XLSX.write(wb,{bookType:"xlsx",type:"array"})])}); st(r?.status==="saved"?"Planilha salva.":"")}
  catch(e){st(e?.code==="declined"?"":"Não foi possível salvar o arquivo.")}
}

/* ---------- RESULTADO DA SAFRA ---------- */
const CULT_RE=[[/\bsoja\b/,"Soja"],[/\bmilho\b/,"Milho"],[/\btrigo\b/,"Trigo"],[/\bfeij/,"Feijão"],[/\baveia\b/,"Aveia"],[/\bcevada\b/,"Cevada"]];
const cultDoTexto=t=>{t=norm(t); for(const [re,c] of CULT_RE) if(re.test(t)) return c; return ""};
const nc=c=>c?(typeof normCult==="function"?normCult(c):c):"";
function renderSafra(){
  const sy0=safraDe(hoje());
  const anos=new Set([sy0]); for(const l of fnLanc) if(l.natureza!=="transf"&&(l.competencia||l.vencimento)) anos.add(safraLanc(l));
  for(const r of registros) if(r.tipo==="colheita"||r.tipo==="plantio") anos.add(safraDe(r.data));
  if(typeof safraReg==="function") for(const r of registros) if(!ehProg(r)&&r.custoHa>0) anos.add(safraReg(r));
  const keep=$("#rs-safra").value;
  $("#rs-safra").innerHTML=[...anos].sort((a,b)=>b-a).map(y=>`<option value="${y}">${safraLab(y)}</option>`).join("");
  if([...$("#rs-safra").options].some(o=>o.value===keep)) $("#rs-safra").value=keep;
  const sy=+$("#rs-safra").value, naS=d=>d&&safraDe(d)===sy, rateio=$("#rs-rateio").value==="area";
  const lan=fnLanc.filter(l=>l.natureza!=="transf"&&safraLanc(l)===sy);
  const area=TALHOES.reduce((t,x)=>t+x.ha,0);
  /* ---- receitas ---- */
  const vendas=grMovs().filter(m=>m.tipo==="venda"&&naS(m.data)&&Number(m.valorTotal)>0&&!(m.vendaId&&(m.titular||"lavoura")!=="lavoura")); // venda conjunta: a parte dos funcionários é repassada, não é receita
  const recCult={}, recC={};
  const addRec=(cult,lab,v)=>{if(cult) recCult[cult]=(recCult[cult]||0)+v; recC[lab]=(recC[lab]||0)+v};
  for(const m of vendas) addRec(nc(m.cultura),"Venda de "+nc(m.cultura),Number(m.valorTotal));
  const fora={invest:{},amort:0,fam:{saiu:0,entrou:0},pec:{desp:0,rec:0},emp:0};
  let semJuros=0; const cat={}, custos=[];
  const partes=l=>{const its=(l.itens||[]).filter(i=>Number(i.valor)>0); if(l.natureza!=="pagar"||!its.some(i=>i.cat&&i.cat!==l.categoria&&i.cat!=="__est")) return [[l,1]];
    const tot=its.reduce((t,i)=>t+Number(i.valor),0), g={}; for(const i of its){const c=i.cat&&i.cat!=="__est"?i.cat:l.categoria; g[c]=(g[c]||0)+Number(i.valor)}
    return Object.entries(g).map(([c,v])=>[{...l,categoria:c},v/tot])};
  {const N=corrN(), sel=$("#rs-corr"); if(sel&&sel.dataset.n!==String(N)){sel.innerHTML=[1,2,3,4,5,6].map(k=>`<option value="${k}"${k===N?" selected":""}>${k===1?"1 safra (sem dividir)":k+" safras"}</option>`).join(""); sel.dataset.n=String(N)}}
  for(const l0 of lan) for(const [l,fr] of partes(l0)){
    if(l.natureza==="pagar"&&l.categoria==="corretivos") continue; // calcário/gesso: entra abaixo, dividido em N safras
    const pp=papel(l.categoria), v=vp(l0)*fr;
    if(l.natureza==="receber"){
      if(pp==="receita"){ if(l.categoria==="graos"&&(/^grv?\|/.test(String(l.origem||""))||vendas.some(m=>Math.abs(m.valorTotal-v)<=m.valorTotal*.01&&Math.abs(dias(m.data,l.competencia||l.vencimento))<=5))) continue; // já contada pela venda do Diário
        const c=nc(l.cultura)||(l.categoria==="graos"?cultDoTexto(l.descricao):""); addRec(c,l.categoria==="graos"?(c?"Venda de "+c:"Venda de grãos"):catNome(l.categoria),v)}
      else if(pp==="familia") fora.fam.entrou+=v; else if(pp==="pecuaria") fora.pec.rec+=v; else fora.emp+=v;
      continue;
    }
    if(pp==="invest"){fora.invest[l.categoria]=(fora.invest[l.categoria]||0)+v; continue}
    if(pp==="familia"){fora.fam.saiu+=v; continue}
    if(pp==="repasse"){fora.rep=(fora.rep||0)+v; continue}
    if(pp==="pecuaria"){fora.pec.desp+=v; continue}
    let c=v; if(pp==="financ"){const j=jurosDe(l); fora.amort+=v-j; c=j; if(l.juros==null) semJuros++}
    if(c>0){cat[l.categoria]=(cat[l.categoria]||0)+c; custos.push({l,v:c})}
  }
  // calcário/gesso comprado: custo geral dividido em N safras a partir da safra da nota (sem talhão nem cultura)
  for(const l0 of fnLanc) if(l0.natureza==="pagar"){const s0=safraLanc(l0); if(sy<s0||sy>=s0+corrN()) continue;
    for(const [l,fr] of partes(l0)) if(l.categoria==="corretivos"){const c=vp(l0)*fr/corrN(); if(c>0){cat.corretivos=(cat.corretivos||0)+c; custos.push({l:{...l,cultura:null,talhoes:[]},v:c,corr:true})}}}
  // preço médio por cultura (desta safra; se não houver, de todas as vendas)
  const preco=c=>{const f=a=>{const v=a.filter(m=>nc(m.cultura)===c&&Number(m.valorTotal)>0); const sc=v.reduce((t,m)=>t+m.sacas,0); return sc>0?v.reduce((t,m)=>t+Number(m.valorTotal),0)/sc:null};
    return f(vendas)??f(grMovs().filter(m=>m.tipo==="venda"))};
  // arrendamento pago em sacas (Grãos), avaliado pelo preço médio, se não houver lançamento em dinheiro
  const arr=grMovs().filter(m=>m.tipo==="arrendamento"&&naS(m.data));
  let arrTxt="";
  if(!cat.arrendamento&&arr.length){const v=arr.reduce((t,m)=>t+m.sacas*(preco(nc(m.cultura))||0),0), sc=arr.reduce((t,m)=>t+m.sacas,0);
    if(v>0){cat.arrendamento=v; custos.push({l:{categoria:"arrendamento"},v}); arrTxt=`${num(sc)} sc pagas a ${[...new Set(arr.map(m=>titNome(m.para||"pai")))].join(", ")} valendo ${brlC(v)} pelo preço médio de venda`}}
  const custo=Object.values(cat).reduce((t,v)=>t+v,0), receita=Object.values(recC).reduce((t,v)=>t+v,0);
  const investT=Object.values(fora.invest).reduce((t,v)=>t+v,0);
  const kpi=(l,v,sub,cls)=>`<div class="kpi${cls?" "+cls:""}"><span>${l}</span><b>${v}</b>${sub?`<small>${sub}</small>`:""}</div>`;
  $("#rsf-kpis").innerHTML=[kpi("Receitas",brlC(receita),`${vendas.length} venda${vendas.length===1?"":"s"} de grãos no Diário`),kpi("Custos",brlC(custo),area?`${brl(custo/area)}/ha`:""),
    kpi("Resultado",brlC(receita-custo),receita?`${num((receita-custo)/receita*100)}% da receita`:"",receita-custo<0?"fn-neg":""),
    kpi("Fora do custo",brlC(investT+fora.amort+fora.fam.saiu+fora.pec.desp),"investimentos, dívidas, família e pecuária")].join("");
  const pend=pendencias("todas").filter(p=>naS(p.data)), al=[];
  if(pend.length) al.push(`<div class="falta fn-al">${pend.length} lançamento${pend.length===1?"":"s"} do Diário desta safra ainda não ${pend.length===1?"está":"estão"} no Financeiro — os custos podem estar incompletos. <button type="button" class="link" data-fnres>Ver no Resumo</button></div>`);
  if(semJuros) al.push(`<p class="note">${semJuros} parcela${semJuros===1?"":"s"} de financiamento desta safra sem os juros informados: ${semJuros===1?"conta":"contam"} como amortização (fora do custo). Edite a parcela em Contas e informe os juros.</p>`);
  if(arrTxt) al.push(`<p class="note">Arrendamento: ${esc(arrTxt)}.</p>`);
  $("#rsf-alertas").innerHTML=al.join(""); $("#rsf-alertas").querySelector("[data-fnres]")?.addEventListener("click",()=>show("fin_resumo"));
  const cores=["--s1","--s2","--s3","--s4","--t-adubacao","--t-mecanizacao","--t-diesel","--t-benf","--t-maquina","--t-chuva"];
  hbars("rsf-cat",Object.entries(cat).sort((a,b)=>b[1]-a[1]).map(([k,v],i)=>({l:catNome(k),v,cor:cores[i%cores.length],extra:area?`${brl(v/area)}/ha`:""})),{fmt:brlC});
  hbars("rsf-rec",Object.entries(recC).sort((a,b)=>b[1]-a[1]).map(([l,v])=>({l,v,cor:"--s3"})),{fmt:brlC});

  /* ---- áreas plantadas na safra: cultura → talhão → ha ---- */
  const plant={};
  for(const r of registros) if((r.tipo==="plantio"||r.tipo==="colheita")&&!ehProg(r)&&naS(r.data)){const c=nc(r.campos?.cultura); if(!c) continue;
    for(const t of r.talhoes||[]) (plant[c]??={})[t]=Math.max(plant[c]?.[t]||0,Number(r.areas?.[t])||haDe(t))}
  const areaCult=c=>Object.values(plant[c]||{}).reduce((t,v)=>t+v,0);
  const areaPlant=Object.keys(plant).reduce((t,c)=>t+areaCult(c),0);
  /* ---- insumos: aplicados (registros) quando houver; senão as compras do Financeiro ---- */
  const insReg={}, insRegC={};
  const naSR=r=>(typeof safraReg==="function"?safraReg(r):safraDe(r.data))===sy, cultR=r=>typeof culturaReg==="function"?culturaReg(r):r.campos?.cultura;
  const corrHa=r=>window.corr?.ha(r)||0;
  for(const r of registros) if(!ehProg(r)&&naSR(r)&&r.custoHa>0){const c=nc(cultR(r)), h=(Number(r.custoHaLiq??r.custoHa)||0)-corrHa(r);
    for(const t of r.talhoes||[]){const v=Math.max(0,h)*(Number(r.areas?.[t])||haDe(t)); insReg[t]=(insReg[t]||0)+v; if(c) insRegC[c]=(insRegC[c]||0)+v}}
  const corrS=window.corr?window.corr.daSafra(sy):{tot:0,it:[]};
  const usaReg=Object.keys(insReg).length>0, corrReg=(window.corr?.lista().length||0)>0; // calcário: pelas aplicações se houver alguma; senão pelas compras
  /* ---- distribui cada custo: talhões marcados → cultura marcada → geral (rateio) ---- */
  const T={}, C={}; for(const t of TALHOES) T[t.n]={ins:0,dir:0,ger:0}; for(const c of Object.keys(plant)) C[c]={ins:0,dir:0,ger:0};
  if(usaReg){for(const [t,v] of Object.entries(insReg)) if(T[t]) T[t].ins+=v; for(const [c,v] of Object.entries(insRegC)) (C[c]??={ins:0,dir:0,ger:0}).ins+=v}
  let geral=0, geralIns=corrReg?corrS.tot:0; // calcário/gesso aplicado: custo geral, a parte desta safra
  for(const {l,v,corr} of custos){
    if(corr){if(!corrReg) geralIns+=v; continue}
    const ins=INSUMO_CATS.has(l.categoria); if(ins&&usaReg) continue;
    const campo=ins?"ins":"dir", ts=(l.talhoes||[]).filter(t=>T[t]), c=nc(l.cultura);
    if(c) (C[c]??={ins:0,dir:0,ger:0})[campo]+=v;
    if(ts.length){const a=ts.reduce((x,t)=>x+haDe(t),0)||1; for(const t of ts) T[t][campo]+=v*haDe(t)/a}
    else if(c&&plant[c]){const a=areaCult(c)||1; for(const [t,h] of Object.entries(plant[c])) if(T[t]) T[t][campo]+=v*h/a}
    if(!c&&!ts.length){if(ins) geralIns+=v; else geral+=v}
    else if(!c&&ts.length){/* talhão sem cultura: reparte entre as culturas daquele talhão */ const cs=Object.keys(plant).filter(k=>ts.some(t=>plant[k][t]));
      if(cs.length) for(const k of cs) C[k][campo]+=v/cs.length; else if(ins) geralIns+=v; else geral+=v}
  }
  if(rateio){
    for(const t of TALHOES){T[t.n].ger+=area?geral*t.ha/area:0; T[t.n].ins+=area?geralIns*t.ha/area:0}
    for(const c of Object.keys(C)){const a=areaCult(c); C[c].ger+=areaPlant?geral*a/areaPlant:0; C[c].ins+=areaPlant?geralIns*a/areaPlant:0}
  }
  /* ---- por cultura ---- */
  const prodC={}; for(const p of grProducao(sy)){const c=nc(p.cultura); const x=prodC[c]||={sc:0,area:0}; x.sc+=p.sacas; x.area+=p.area}
  const culturas=[...new Set([...Object.keys(C),...Object.keys(recCult),...Object.keys(prodC)])].filter(Boolean);
  let tc={a:0,i:0,d:0,g:0,sc:0,r:0};
  $("#rsf-cult").innerHTML=culturas.length?`<thead><tr><th>Cultura</th><th>ha</th><th>Insumos</th><th>Diretos</th>${rateio?"<th>Gerais</th>":""}<th>Custo/ha</th><th>Sacas</th><th>sc/ha</th><th>Receita</th><th>Resultado</th></tr></thead><tbody>${culturas.map(c=>{
      const x=C[c]||{ins:0,dir:0,ger:0}, a=areaCult(c)||prodC[c]?.area||0, cu=x.ins+x.dir+x.ger, p=prodC[c]||{sc:0,area:0}, r=recCult[c]||0;
      tc.a+=a; tc.i+=x.ins; tc.d+=x.dir; tc.g+=x.ger; tc.sc+=p.sc; tc.r+=r;
      return `<tr><td>${esc(c)}</td><td>${a?num(a):"–"}</td><td>${brlC(x.ins)}</td><td>${brlC(x.dir)}</td>${rateio?`<td>${brlC(x.ger)}</td>`:""}<td>${a?brl(cu/a):"–"}</td><td>${p.sc?num(p.sc):"–"}</td><td>${p.area?num(p.sc/p.area):"–"}</td><td>${r?brlC(r):"–"}</td><td class="${r-cu<0?"fn-neg":""}">${brlC(r-cu)}</td></tr>`}).join("")}</tbody>
    <tfoot><tr><td>Total</td><td>${num(tc.a)}</td><td>${brlC(tc.i)}</td><td>${brlC(tc.d)}</td>${rateio?`<td>${brlC(tc.g)}</td>`:""}<td>–</td><td>${num(tc.sc)}</td><td>–</td><td>${brlC(tc.r)}</td><td class="${tc.r-tc.i-tc.d-tc.g<0?"fn-neg":""}">${brlC(tc.r-tc.i-tc.d-tc.g)}</td></tr></tfoot>`:
    `<tbody><tr><td class="empty" style="text-align:center;white-space:normal">Nenhum plantio, colheita ou lançamento com cultura nesta safra.</td></tr></tbody>`;
  const semCult=receita-Object.values(recCult).reduce((t,v)=>t+v,0);
  $("#rsf-cult-nota").textContent=`Insumos: ${usaReg?"o que foi aplicado (registros executados)":"compras de defensivos, fertilizantes e sementes do Financeiro (sem registros de aplicação nesta safra)"}. Diretos: lançamentos com a cultura ou o talhão marcado no destino. ${rateio?`Gerais: o que não tem destino (${brlC(geral+geralIns)}), dividido pela área plantada de cada cultura.`:"Custos sem destino não divididos."}${semCult>0.5?` ${brlC(semCult)} de receita sem cultura identificada fica só no total.`:""}${(corrReg?corrS.tot:cat.corretivos||0)>0.5?` Correção de solo (calcário, gesso e o que for lançado como correção): custo geral da propriedade, ${corrN()>1?`dividido em ${corrN()} safras a partir da aplicação`:"na safra da aplicação"} — nesta safra ${brlC(corrReg?corrS.tot:cat.corretivos)}${corrReg&&corrS.it.length?` (${corrS.it.map(x=>`${brDate(x.r.data)}: parte ${x.k} de ${x.N}`).join("; ")})`:""}, dentro dos Insumos e rateado pela área.`:""}`;
  /* ---- fora do custo ---- */
  const fr=[...Object.entries(fora.invest).map(([k,v])=>[catNome(k),v,"Investimento: entra no patrimônio, não no custo da safra"]),
    fora.amort>0?["Amortização de financiamentos",fora.amort,"Parte da parcela que paga a dívida (os juros estão no custo)"]:null,
    fora.emp>0?["Financiamentos e empréstimos recebidos",-fora.emp,"Entrou no caixa, mas não é receita"]:null,
    fora.rep>0?["Repasse aos funcionários",fora.rep,"Parte deles nos grãos vendidos junto com a Lavoura: não é custo"]:null,
    fora.fam.saiu>0?["Família — saiu da lavoura",fora.fam.saiu,"Veja o saldo de cada um no Resumo"]:null,
    fora.fam.entrou>0?["Família — entrou na lavoura",-fora.fam.entrou,""]:null,
    (fora.pec.desp||fora.pec.rec)?["Pecuária (despesas − vendas)",fora.pec.desp-fora.pec.rec,`Despesas ${brlC(fora.pec.desp)} · vendas ${brlC(fora.pec.rec)}`]:null].filter(Boolean);
  $("#rsf-fora").innerHTML=fr.length?`<thead><tr><th>O quê</th><th>Valor</th></tr></thead><tbody>${fr.map(([l,v,n])=>`<tr><td>${esc(l)}${n?`<small class="note fn-lc-sub">${esc(n)}</small>`:""}</td><td class="${v<0?"fn-pos":""}">${v<0?"+":""}${brlC(Math.abs(v))}</td></tr>`).join("")}</tbody>`:
    `<tbody><tr><td class="empty" style="text-align:center;white-space:normal">Nada fora do custo nesta safra.</td></tr></tbody>`;
  /* ---- por talhão ---- */
  const prod={}; for(const p of grProducao(sy)){const x=prod[p.talhao]||={sc:0,area:0,rec:0,cults:new Set()}; x.sc+=p.sacas; x.area+=p.area; x.rec+=p.sacas*(preco(nc(p.cultura))||0); x.cults.add(nc(p.cultura))}
  let tot={a:0,i:0,d:0,g:0,sc:0,r:0};
  const rows=TALHOES.map(t=>{const x=T[t.n], p=prod[t.n]||{sc:0,area:0,rec:0,cults:new Set()}, c=x.ins+x.dir+x.ger;
    tot.a+=t.ha; tot.i+=x.ins; tot.d+=x.dir; tot.g+=x.ger; tot.sc+=p.sc; tot.r+=p.rec;
    return `<tr><td>${esc(t.n)}${p.cults.size?` <small class="note">${esc([...p.cults].join(", "))}</small>`:""}</td><td>${num(t.ha)}</td><td>${brlC(x.ins)}</td><td>${brlC(x.dir)}</td>${rateio?`<td>${brlC(x.ger)}</td>`:""}<td>${brl(t.ha?c/t.ha:0)}</td><td>${p.sc?num(p.sc):"–"}</td><td>${p.area?num(p.sc/p.area):"–"}</td><td>${p.rec?brlC(p.rec):"–"}</td><td class="${p.rec-c<0?"fn-neg":""}">${p.rec?brlC(p.rec-c):"–"}</td></tr>`});
  const ct=tot.i+tot.d+tot.g;
  $("#rsf-tal").innerHTML=`<thead><tr><th>Talhão</th><th>ha</th><th>Insumos</th><th>Diretos</th>${rateio?"<th>Gerais</th>":""}<th>Custo/ha</th><th>Sacas</th><th>sc/ha</th><th>Receita</th><th>Resultado</th></tr></thead><tbody>${rows.join("")}</tbody>
    <tfoot><tr><td>Total</td><td>${num(tot.a)}</td><td>${brlC(tot.i)}</td><td>${brlC(tot.d)}</td>${rateio?`<td>${brlC(tot.g)}</td>`:""}<td>${brl(tot.a?ct/tot.a:0)}</td><td>${num(tot.sc)}</td><td>–</td><td>${brlC(tot.r)}</td><td class="${tot.r-ct<0?"fn-neg":""}">${brlC(tot.r-ct)}</td></tr></tfoot>`;
  $("#rsf-tal-nota").textContent=`Mesma divisão da tabela por cultura, mas os custos gerais aqui são divididos pela área de cada talhão. Receita: sacas colhidas × preço médio de venda.`;
  renderCtrRet(sy);
}
/* ---------- Contratos de insumos: pago no Financeiro × retirado (notas de retirada, sem duplicata) ---------- */
const ctrN=v=>{const t=String(v||"").trim(); return /^pedido/i.test(t)?t.toLowerCase().replace(/\s+/g," "):t.replace(/\D/g,"")};
let ctrTodos=false;
function renderCtrRet(sy){
  const box=$("#rsf-ctr"); if(!box) return;
  const M=new Map(), get=n=>{let o=M.get(n); if(!o){o={n,forn:"",pago:0,aberto:0,ret:0,rets:[],dup:0,datas:[]}; M.set(n,o)} return o};
  for(const l of fnLanc) if(l.natureza==="pagar"&&l.contrato){const n=ctrN(l.contrato); if(!n) continue; const o=get(n);
    if(l.semCaixa){const v=Number(l.valor)||0; o.ret+=v; o.rets.push({e:{comercial:(l.itens||[]).map(i=>i.desc).join(", ")||l.descricao,unidade:""},x:{data:l.competencia,nf:l.nf,valorTotal:v,quantidade:null}}); o.forn||=l.pessoa||""; o.datas.push(l.competencia); continue}
    if(l.status==="pago") o.pago+=Number(l.valorPago??l.valor)||0; else o.aberto+=vp(l); o.forn||=l.pessoa||""; o.datas.push(l.competencia||l.vencimento)}
  for(const e of (typeof estoque!=="undefined"?estoque:[])) for(const x of e.entradas||[]) if(x.contrato){const n=ctrN(x.contrato); if(!n) continue; const o=get(n);
    const v=Number(x.valorTotal)||0; if(x.retirada){o.ret+=v; o.rets.push({e,x})} else o.dup+=v; o.forn||=x.origem||""; o.datas.push(x.data)}
  const daSafra=o=>o.datas.some(d=>d&&safraDe(d)===sy);
  const todos=[...M.values()].filter(o=>o.ret>0||((o.pago>0||o.aberto>0)&&!o.dup)); // contrato de compra com duplicata (ex.: desconto Casarão) não entra
  const ls=(ctrTodos?todos:todos.filter(daSafra)).sort((a,b)=>(b.ret-(b.pago+b.aberto))-(a.ret-(a.pago+a.aberto)));
  const st=o=>{const pg=o.pago+o.aberto, dif=pg-o.ret;
    if(o.ret>0&&pg<=0) return ["ruim",`⚠️ Tem ${brl(o.ret)} retirado e o pagamento do contrato não está no Financeiro.`];
    if(!o.ret) return ["",o.dup>0?`Sem notas de retirada. Compras com duplicata neste contrato: ${brl(o.dup)} (entram no Financeiro pelas parcelas).`:"Nenhuma retirada ainda."];
    if(Math.abs(dif)<=Math.max(1,pg*.01)) return ["ok","✓ Tudo retirado: o valor retirado bate com o lançado no Financeiro."];
    if(dif>0) return ["atn",`Falta retirar ${brl(dif)} (produto ainda no depósito${o.forn?" da "+esc(o.forn):""}).`];
    return ["ruim",`Retirado ${brl(-dif)} a mais do que o lançado no Financeiro. Confira o valor do contrato (descontos, juros ou pagamento que falta lançar).`]};
  box.innerHTML=`<div class="row" style="justify-content:space-between;flex-wrap:wrap"><h3>Contratos de insumos <small>pago × retirado</small></h3>
      <label class="nf-chk"><input type="checkbox" id="ctr-todos" ${ctrTodos?"checked":""}> Todas as safras</label></div>
    <p class="note">As notas de retirada (sem duplicata) entram no estoque e no custo das aplicações, mas não no Financeiro: lá vale o <b>pagamento do contrato</b>. Aqui você confere se cada contrato está lançado e quanto ainda está no depósito.</p>
    ${ls.length?ls.map(o=>{const [c,t]=st(o); return `<div class="ctr-it"><b>Contrato ${esc(o.n)}${o.forn?` · ${esc(o.forn)}`:""}</b>
      <div class="ctr-nums"><div><span>Pago</span><b>${brl(o.pago)}</b></div><div><span>A pagar</span><b>${brl(o.aberto)}</b></div><div><span>Retirado</span><b>${brl(o.ret)}</b></div></div>
      <span class="ctr-st ${c}">${t}</span>${window.ctrRelatorio?` <button type="button" class="link" data-ctrrel="${esc(o.n)}">📄 Relatório do contrato</button>`:""}
      ${o.rets.length?`<details><summary class="note">${(n=>`${n} retirada${n>1?"s":""}`)(o.rets.filter(r=>!r.x.devolucao).length)}${o.rets.some(r=>r.x.devolucao)?` · ${o.rets.filter(r=>r.x.devolucao).length} devolução(ões)`:""}</summary><ul class="lg-lista">${o.rets.sort((a,b)=>String(a.x.data).localeCompare(String(b.x.data))).map(({e,x})=>`<li>${brDate(x.data)} · NF ${esc(x.nf||"")} · ${esc(e.comercial)} · ${brl(x.valorTotal)}</li>`).join("")}</ul></details>`:""}
      ${o.ret>0&&o.pago+o.aberto<=0?`<div class="row"><button type="button" class="btn fn-mini" data-ctrl="${esc(o.n)}">Lançar o pagamento do contrato</button></div>`:""}
    </div>`}).join(""):`<p class="note">Nenhum contrato ${ctrTodos?"":"nesta safra "}— o número do contrato vem da nota (informações complementares) ou do campo Contrato da conta.</p>`}`;
  $("#ctr-todos").onchange=e=>{ctrTodos=e.target.checked; renderCtrRet(sy)};
  box.querySelectorAll("[data-ctrrel]").forEach(b=>b.onclick=()=>window.ctrRelatorio(b.dataset.ctrrel));
  box.querySelectorAll("[data-ctrl]").forEach(b=>b.onclick=()=>{const o=M.get(b.dataset.ctrl); if(!o) return;
    const itens=o.rets.map(({e,x})=>({desc:`${e.comercial} — ${num(x.quantidade)} ${e.unidade==="emb"?"emb":e.unidade}`,valor:Number(x.valorTotal)||0,classe:e.classe}));
    const data=o.rets.map(r=>r.x.data).sort()[0]||hoje();
    show("fin_contas"); formDePendencia({k:null,natureza:"pagar",descricao:`Contrato ${o.n}${o.forn?" — "+o.forn:""}`,pessoa:o.forn,categoria:catDosItens(itens),data,nf:"",valor:+o.ret.toFixed(2),itens:itens.map(({classe,...i})=>i),contrato:o.n,fonte:`Contrato ${o.n} (retiradas)`});
    origemTxt(`Pagamento do <b>contrato ${esc(o.n)}</b>: veio preenchido com o valor das retiradas (${brl(o.ret)}). Ajuste para o valor e a data em que o contrato foi pago de verdade (com desconto, se teve), e marque se já está pago.`)});
}

/* ---------- ligação com o app ---------- */
window.finImportarXml=f=>importarXml(f);
window.finColecoes=()=>({fin_contas:fnContas,fin_lanc:fnLanc});
/* usado pelo "Lançar o mês" das notas antigas (lote-notas.js): conta a pagar por parcela, já paga no vencimento se pedir */
const lancarNota={};
window.finLote={
  ultimo:()=>lancarNota.ultimo,
  contas:()=>fnContas, contaPadrao, lembraConta,
  jaLancada:fin=>!!jaLancada(fin.chave,fin.numero,fin.emit),
  async lancarNota(fin,{pago,conta,itens,itensCat}){
    lancarNota.ultimo=null;
    if(!db||!fin||jaLancada(fin.chave,fin.numero,fin.emit)) return 0;
    let cat=itens?.length?catDosItens(itens.map(i=>({classe:i.classe,desc:i.nome,valor:i.v}))):fin.categoria;
    if(itensCat&&itensCat.length===(fin.itens||[]).length){ // v132: cada item com o seu destino (estoque → pela classe; peça → manutenção…)
      fin={...fin,itens:fin.itens.map((x,i)=>({...x,...(itensCat[i]||{})}))};
      const t={}; for(const i of fin.itens){const c=i.cat||cat; t[c]=(t[c]||0)+(Number(i.valor)||0)} cat=Object.entries(t).sort((a,b)=>b[1]-a[1])[0]?.[0]||cat;
      fin.itens=fin.itens.map(({cat:c,...i})=>c&&c!==cat?{...i,cat:c}:i);}
    const parcs=parcelasDaNota(fin), grupo=parcs.length>1?rid():null, agora=new Date().toISOString();
    for(let i=0;i<parcs.length;i++){
      const b={natureza:"pagar",descricao:`Compra de ${catNome(cat).toLowerCase()} — NF ${fin.numero}`,pessoa:fin.emit,categoria:cat,forma:formaNota(fin),competencia:fin.data,
        vencimento:parcs[i].venc,valor:parcs[i].valor,status:pago&&parcs[i].venc<=hoje()?"pago":"aberto",nf:fin.numero,titular:fin.dest||"",chave:fin.chave,itens:fin.itens,obs:"",contrato:fin.contrato||"",criadoEm:agora};
      if(b.status==="pago"){b.pagoEm=parcs[i].venc; b.contaId=conta}
      if(grupo){b.grupo=grupo; b.parcela=`${i+1}/${parcs.length}`}
      const rf=await db.collection("fin_lanc").add(b); if(!lancarNota.ultimo) lancarNota.ultimo={finId:grupo||rf?.id||null,cat,itens:fin.itens};
    }
    return parcs.length;
  }
};
window.finPlanilha=function(add,dt){
  const ord=[...fnLanc].sort((a,b)=>String(a.vencimento).localeCompare(String(b.vencimento)));
  add("Financeiro",ord.map(l=>({"Tipo":FN_NAT[l.natureza]||l.natureza,"Descrição":l.descricao||"","Parcela":l.parcela||"","Fornecedor / comprador":l.pessoa||"",
    "Categoria":l.natureza==="transf"?"Transferência":catNome(l.categoria),"Forma":FN_FORMAS[l.forma]||"","Data da compra/venda":dt(l.competencia),"Vencimento":dt(l.vencimento),
    "Valor (R$)":Number(l.valor)||0,"Situação":l.status==="pago"?(l.quitPontos?(ptsAgendado(l)?"Pontos agendados":"Pago com pontos"):l.quitGraos?"Quitada em grãos":l.natureza==="receber"?"Recebido":"Pago"):(l.vencimento<hoje()?"Vencida":"Em aberto"),
    "Pago/recebido em":dt(l.pagoEm),"Valor pago (R$)":l.status==="pago"?vp(l):"","Conta":l.natureza==="transf"?`${nomeConta(l.contaId)} → ${nomeConta(l.contaDestino)}`:nomeConta(l.contaId),
    "Grãos (sc)":l.quitGraos?`${l.quitGraos.sacas} sc ${l.quitGraos.cultura}`:"","Pago com pontos (R$)":l.quitPontos?Number(l.quitPontos.valor)||0:"","Programa de pontos":l.quitPontos?.programa||"","Pontos de quem":l.quitPontos?.dono||"","NF":l.nf||"","Em nome de":l.titular||"","Contrato / pedido":ctrTxt(l.contrato),"Safra":l.natureza==="transf"?"":safraLab(safraLanc(l)),"Cultura":l.cultura||"","Talhões":(l.talhoes||[]).join(", "),"Agrupadores (Aegro)":l.tags||"",
    "Juros (R$)":l.categoria==="financ"?jurosDe(l):"","Itens":(l.itens||[]).map(i=>`${itTxt(i)}${i.valor!=null?" "+brl(i.valor):""}`).join("; "),"Observação":l.obs||"","Lançado por":quem(l.criadoPor),"Pago/recebido por":l.status==="pago"?quem(l.pagoPor):""})));
  const s=saldos();
  add("Contas bancárias",fnContas.map(c=>({"Conta":c.nome,"Tipo":FN_TIPOS[c.tipo]||c.tipo,"Saldo inicial (R$)":Number(c.saldoInicial)||0,"Data do saldo inicial":dt(c.dataInicial),"Saldo atual (R$)":+(s[c.id]||0).toFixed(2)})));
};
window.finConfig=()=>cfgDoc();
window.finRender=function(view){
  if(!fnCarregou&&db) return;
  if(view==="fin_resumo") renderResumo();
  else if(view==="fin_contas"){renderContas(); if(!fnEdit){opcoesConta("#fn-conta",$("#fn-conta").value,"Sem conta (só histórico)"); opcoesConta("#fn-de",$("#fn-de").value); opcoesConta("#fn-para",$("#fn-para").value)}}
  else if(view==="fin_caixa") renderCaixa();
  else if(view==="fin_safra") renderSafra();
};
window.finAgenda=()=>{clearTimeout(window.finAgenda.t); window.finAgenda.t=setTimeout(()=>{
  gerarRecorrentes();
  window.nePintar?.();
  {const k=JSON.stringify(fnCfg.contratos||{})+fnLanc.length; if(k!==window.finAgenda.ctr){window.finAgenda.ctr=k; try{renderEstoque()}catch{}}} // custo com desconto no Estoque
  {const h=hoje(); window.marca?.("fin_contas",fnLanc.filter(l=>l.status!=="pago"&&l.natureza!=="transf"&&l.vencimento&&l.vencimento<h).length);
   try{window.marca?.("fin_resumo",pendencias("atual").length)}catch{}}
  for(const v of ["fin_resumo","fin_contas","fin_caixa","fin_safra"]) if(visivel(v)){try{window.finRender(v)}catch(e){console.error(e)}}
  try{agAviso()}catch(e){console.error(e)}
  const dl=[...new Set(fnLanc.map(l=>l.pessoa).filter(Boolean))]; $("#dl-fn-pessoa").innerHTML=dl.map(p=>`<option value="${esc(p)}">`).join("");
  $("#dl-fn-tit").innerHTML=[...new Set(fnLanc.map(l=>l.titular).filter(Boolean))].map(p=>`<option value="${esc(p)}">`).join("");
  $("#dl-fn-contrato").innerHTML=[...new Set(fnLanc.map(l=>l.contrato).filter(Boolean))].slice(-80).map(p=>`<option value="${esc(p)}">`).join("");
},200)};
let fnIniciou=false;
window.finInicia=function(){
  if(fnIniciou||!db) return; fnIniciou=true;
  let n=0; const pronto=()=>{if(++n>=3){fnCarregou=true; window.finAgenda()}};
  let a=false,b=false,c=false;
  db.collection("fin_contas").onSnapshot(s=>{fnContas=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.nome).sort((x,y)=>x.nome.localeCompare(y.nome,"pt-BR")); if(!a){a=true;pronto()} else window.finAgenda()},()=>{});
  db.collection("fin_lanc").onSnapshot(s=>{fnLanc=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.natureza&&(x.vencimento||x.pagoEm)); if(!b){b=true;pronto()} else window.finAgenda()},()=>{});
  db.collection("config").onSnapshot(s=>{const d=s.docs.find(x=>x.id==="financeiro")?.data(); fnCfg=d||{}; if(!c){c=true;pronto()} else window.finAgenda()},()=>{});
};

/* ---------- eventos fixos ---------- */
$("#fn-cat").innerHTML=""; $("#fn-forma").innerHTML=Object.entries(FN_FORMAS).map(([k,l])=>`<option value="${k}">${l}</option>`).join("");
$("#fc-tipo").innerHTML=Object.entries(FN_TIPOS).map(([k,l])=>`<option value="${k}">${l}</option>`).join("");
$("#fn-form").addEventListener("submit",salvarLanc);
$("#fn-est")?.addEventListener("change",estVis);
$("#fn-cancel").onclick=()=>fnReset();
$("#fn-catbox").addEventListener("toggle",()=>{if($("#fn-catbox").open) renderCats()});
$("#fn-cdesc-box").addEventListener("toggle",()=>{if($("#fn-cdesc-box").open) renderDescontos()});
$("#fn-cdesc-add").onclick=async()=>{const i=$("#fn-cdesc-novo"); const v=i.value.trim(); if(!v){i.focus();return}
  const dig=v.replace(/\D/g,""), k=$("#fn-cdesc-tipo").value==="pedido"?"Pedido "+(dig||v):(dig||v);
  if(!cdExtra.includes(k)) cdExtra.push(k); cdAbertos.add(k); i.value=""; renderDescontos();
  const el=$(`#fn-cdesc .fn-cd[data-k="${CSS.escape(k)}"]`); if(el){el.open=true; el.scrollIntoView({behavior:"smooth",block:"start"}); setTimeout(()=>el.querySelector(".cd-forn")?.focus(),300)}};
$("#fn-cdesc-salvar").onclick=async()=>{const b=$("#fn-cdesc-salvar"); b.disabled=true; try{await salvaCfg({contratos:{...(fnCfg.contratos||{}),...leDescontos()}}); cdExtra=[]; $("#fn-cdesc").innerHTML=""; renderDescontos(); flash("#fn-cdesc-st","Contratos salvos."); window.finAgenda()}catch(e){flash("#fn-cdesc-st",erroTxt(e))} finally{b.disabled=false}};
$("#fn-cats-salvar").onclick=salvarCats;
{const tip=$("#pn-tip"); if(tip&&tip.parentElement!==document.body) document.body.appendChild(tip)}
$("#fn-item-add").onclick=()=>{itensRender([...itensLer(),{desc:"",valor:null}]); const r=[...document.querySelectorAll("#fn-itens .i-desc")].pop(); r?.focus()};
$("#fn-dividir").onclick=dividir;
$("#fn-forma").addEventListener("change",ccAplica);
["#fn-cc","#fn-cc-modo"].forEach(x=>$(x).addEventListener("change",ccAplica));
$("#fn-cc-n").addEventListener("change",ccAplica);
$("#fn-data").addEventListener("change",()=>{if(!fnEdit&&$("#fn-forma").value==="cartao") ccAplica()});
$("#fc-tipo").addEventListener("change",fcCcVis);
$("#fn-cat").addEventListener("change",jurosVis);
$("#fn-cat").addEventListener("change",estVis);
$("#fn-cat").addEventListener("change",()=>document.querySelectorAll("#fn-itens .fn-item2").forEach(r=>r._vis?.()));
$("#fn-np").addEventListener("change",dividir);
$("#fn-aegro").addEventListener("change",e=>{const f=e.target.files[0]; e.target.value=""; if(f) importarAegro(f)});
$("#fn-xml").addEventListener("change",e=>{const fs=[...e.target.files]; e.target.value=""; if(fs.length===1) importarXml(fs[0]); else if(fs.length>1) importarLote(fs)});
$("#fn-busca").addEventListener("input",renderContas);
$("#fn-data").addEventListener("change",()=>{const r=parcsLer(); if(r.length===1&&!r[0].valor&&!fnEdit) parcsRender([{venc:$("#fn-data").value,valor:null}])});
$("#fn-conta-nova").onclick=()=>contaForm(null);
$("#fn-conta-cancel").onclick=contaFecha;
$("#fn-conta-form").addEventListener("submit",async ev=>{
  ev.preventDefault(); if(!db){flash("#fc-toast","Sem conexão com o banco de dados.");return}
  const nome=$("#fc-nome").value.trim(); if(!nome){flash("#fc-toast","Dê um nome para a conta.");$("#fc-nome").focus();return}
  const sv=parseNum($("#fc-saldo").value);
  const body={nome,tipo:$("#fc-tipo").value,saldoInicial:Number.isFinite(sv)?sv:0,dataInicial:$("#fc-data").value||hoje()};
  if(body.tipo==="cartao"){const dia=v=>{const n=parseInt(v,10); return n>=1&&n<=31?n:null}; body.fechamento=dia($("#fc-fecha").value); body.vencDia=dia($("#fc-venc").value)}
  $("#fc-salvar").disabled=true;
  try{ if(fcEdit){const o=fnContas.find(c=>c.id===fcEdit); await db.collection("fin_contas").doc(fcEdit).set({...body,criadoEm:o?.criadoEm||new Date().toISOString()})}
       else await db.collection("fin_contas").add({...body,criadoEm:new Date().toISOString()});
       contaFecha() }
  catch(err){flash("#fc-toast",erroTxt(err))} finally{$("#fc-salvar").disabled=false}
});
["#lc-per","#lc-conta","#lc-tit"].forEach(s=>$(s).addEventListener("change",renderCaixa));
$("#lc-xlsx").onclick=lcPlanilha;
["#rs-safra","#rs-rateio"].forEach(s=>$(s).addEventListener("change",renderSafra));
$("#rs-corr")?.addEventListener("change",async e=>{await salvaCfg({corretivoSafras:+e.target.value}); renderSafra(); window.rlvRefaz?.()});
addEventListener("resize",()=>{if(visivel("fin_resumo")) window.finAgenda()});
fnReset();
if(typeof col!=="undefined"&&col) window.finInicia(); // o banco já abriu antes deste arquivo carregar
})();
