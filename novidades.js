/* Novidades das atualizações (v118).
   A cada versão publicada, acrescente UMA entrada no começo de NOVIDADES:
     {v: número da versão, data: "DD/MM/AAAA", titulo, texto (parágrafos separados por linha em branco; "- " no começo vira item),
      onde: [{view: tela do app (ex. "fin_resumo") ou "config", sel: seletor do lugar dentro da tela (opcional), l: nome do lugar}]}
   Cada pessoa tem a sua leitura: novidades_lidas/{uid} {lidas:{"118": iso}, vistos:{"118|fin_resumo": iso}, desde}.
   - Faixa amarela #nv-alerta logo abaixo da linha das chuvas enquanto houver novidade não lida. "Ler" abre a janela #nv-modal e marca como lida.
   - Bolinha amarela (.nv-dot) na aba, no menu lateral e no lugar (sel) até a pessoa abrir aquela tela (ou 15 dias depois de ler).
   - Configurações → "Histórico de atualizações" (#nv-hist, abaixo do "Procurar atualização") com todas.
   Entradas com antiga:true já contam como lidas (histórico de antes deste recurso). */
(function(){
const NOVIDADES=[
  {v:172,data:"22/12/2026",titulo:"Contas com a família: gastos do pai sempre no quadro do Nestor",tags:["família","nestor","financeiro"],
   texto:"Lançamento na categoria \"Finanças Nestor Griss\" agora conta sempre no quadro do Nestor, mesmo quando o dinheiro foi para outra pessoa (ex.: o Pix do sensor Fusion, que o Luis pagou para o pai e a lavoura reembolsou).",
   onde:[{view:"fin_resumo",sel:"#fn-fam-box",l:"Financeiro → Resumo → Contas com a família"}]},
  {v:171,data:"22/12/2026",titulo:"Contas com a família: ver os lançamentos ali mesmo",tags:["família","nestor","mariangélica","financeiro","lançamentos"],
   texto:"No Resumo do Financeiro, em \"Contas com a família\", o \"Ver lançamentos\" agora abre a lista logo abaixo dos quadros, com todos os lançamentos daquela pessoa (data, descrição, quanto saiu ou entrou na lavoura), do mais novo para o mais antigo.\n\nTocar num lançamento abre ele para conferir ou corrigir. \"Fechar\" esconde a lista.",
   onde:[{view:"fin_resumo",sel:"#fn-fam-box",l:"Financeiro → Resumo → Contas com a família"}]},
  {v:170,data:"18/12/2026",titulo:"Notas dos produtos usados em cada lavoura",tags:["notas","financeiro","pagar","em aberto","pago","resultado","lavoura","feijão","casarão","pedido"],
   texto:"No Resultado de cada lavoura apareceu a parte \"Notas dos produtos usados\": as notas de compra de tudo o que foi aplicado naquela lavoura, com o que está em aberto e o que já foi pago.\n\n- No topo: total das notas em aberto (com o 1º vencimento), notas pagas e compras sem conta no Financeiro.\n- Em cada nota: fornecedor, NF, pedido ou contrato, situação (em aberto, vence em…, paga em…), os produtos usados e, à direita, quanto da nota foi usado nesta lavoura e o valor da nota inteira.\n- Tocar na nota abre a conta; DANFE abre a nota.\n\nOs produtos saem das compras mais antigas primeiro. Também sai no Imprimir / PDF.",
   onde:[{view:"fin_safra",sel:"#rlv-box",l:"Financeiro → Resultado → Resultado de cada lavoura"}]},
  {v:169,data:"18/12/2026",titulo:"Tela do talhão: data dentro do quadro",tags:["talhão","painel","data","programada","cevada","soja"],
   texto:"Na tela do talhão (Painel → tocar no talhão), cada quadro agora traz a data dentro dele:\n\n- Executada: \"Executada em\" com a data grande, o dia da semana e os dias do plantio.\n- Se a atividade tinha sido programada, aparece embaixo, bem pequeno: \"programada para 25/11 · feita 5 dias depois\" — para ver se foi feita como planejado.\n- Programada: \"Programada para\" em vermelho, com \"daqui a N dias\" ou \"atrasada N dias\".\n\nTambém corrigido: no \"Tudo\", o talhão mostrava as atividades da cultura que já saiu (a cevada do Talhão 1). Agora começa no início das lavouras que estão no campo (as sojas).",
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → Talhões hoje → tocar no talhão"}]},
  {v:168,data:"17/12/2026",titulo:"Estoque separado por tipo de produto",tags:["estoque","defensivos","fertilizantes","adubo","sementes"],
   texto:"A lista de produtos do Estoque agora tem botões: Defensivos · Fertilizantes · Sementes · Todos (com quantos produtos com saldo há em cada um).\n\n- Fertilizantes: só os sólidos de plantio e a lanço — adubos, ureia, sulfato, cloreto, calcário, gesso.\n- Defensivos: herbicidas, fungicidas, inseticidas, adjuvantes, reguladores e os foliares.\n- Sementes: todas as sementes.\n\nO app separa pela classe do produto (Editar produto) e, quando não tem classe, pelo nome. A busca procura em todos. O último botão escolhido fica guardado.",
   onde:[{view:"estoque",sel:"#es-grupos",l:"Lavoura → Estoque → Produtos"}]},
  {v:167,data:"15/12/2026",titulo:"Linha do tempo: culturas seguidas na mesma linha",tags:["linha do tempo","aveia","dessecação","manejo","talhão"],
   texto:"Quando uma cultura vem logo depois da outra na mesma área (ex.: aveia e depois soja, milho ou feijão), as duas agora ficam na mesma linha. Antes a parte clara do manejo antes do plantio (dessecação) encostava na aveia e jogava a cultura nova para uma segunda linha.\n\nDuas linhas só aparecem quando as lavouras estão no campo ao mesmo tempo em áreas diferentes do talhão.",
   onde:[{view:"linhatempo",l:"Painel → Linha do tempo"}]},
  {v:166,data:"15/12/2026",titulo:"Duas lavouras da mesma cultura na mesma safra",tags:["feijão","lavoura","resultado","atividades","histórico da área","talhão"],
   texto:"Quando a mesma cultura é plantada duas vezes na mesma safra em épocas diferentes (ex.: os dois feijões do Talhão 1, de setembro e de fevereiro), cada uma agora é uma lavoura separada também no \"resultado\" e nas \"atividades\" — antes abria as duas juntas.\n\nVale quando o plantio vem mais de 60 dias depois do outro ou depois de uma colheita dessa cultura.",
   onde:[{view:"linhatempo",l:"Painel → Linha do tempo"}]},
  {v:165,data:"15/12/2026",titulo:"Manutenções repetidas tiradas",tags:["manutenção","máquinas","repetida","pulverizador","case","mercedes"],
   texto:"Saíram as 3 manutenções que estavam em dobro (estão na Lixeira por 30 dias):\n\n- Case Maxxum 165: a cópia da revisão da Bugiu (NF 19800/19801) que tinha ficado presa a uma conta apagada.\n- Mercedes 1938 Frontal: a cópia do Evaldo Anghinoni de 11/11 (ficou a de 12/11, ligada à conta).\n- Pulverizador 4730: a troca de bicos lançada à mão em 10/08/2024 foi juntada na manutenção da NF 23334 do Casarão — a sua descrição e o horímetro passaram para ela.\n\nA revisão da Bugiu (NF 19800/19801) foi dividida: R$ 7.794,07 no Case 165 e R$ 5.150,82 no Farmal 80 (a conta no Financeiro é a mesma).",
   onde:[{view:"maquinas",l:"Estrutura → Máquinas"}]},
  {v:164,data:"15/12/2026",titulo:"Safra 25/26 do Aegro acertada pelas suas anotações",tags:["aegro","linha do tempo","anotação","produtividade","replante","talhão"],
   texto:"As lavouras da safra 25/26 que vieram do Aegro foram acertadas pelo que você anotou no Histórico da área (a sua anotação vale; o Aegro só completa com as aplicações e adubações):\n\n- Variedade com o nome curto (Neo 510, Zeus, Titanium, CD 1303, Agroceres 8707, Agroeste 1757) no lugar do nome da nota.\n- Talhão 3: Neo 510 em 62,5 ha, replante de Titanium em 54 ha e Zeus em 8,5 ha; colheita nos 62,5 ha.\n- Talhão 4: replante de Titanium nos 50 ha; colheita de 11 a 15/04/2026.\n- Talhão 1: soja Zeus em 37,1 ha; feijão colhido em 07/01.\n- Talhão 2: trigo plantado em 05/07/2025 (a anotação também).\n\nAs sacas que faltavam nos romaneios do Aegro entraram num romaneio \"Ajuste pela anotação\" (fora do saldo de grãos, é safra passada). A produtividade agora é a que você anotou.",
   onde:[{view:"linhatempo",l:"Painel → Linha do tempo"}]},
  {v:163,data:"15/12/2026",titulo:"Linha do tempo sem culturas repetidas",tags:["linha do tempo","rotação","histórico da área","anotação","repetida","talhão"],
   texto:"Quando uma safra anotada à mão no Histórico da área é a mesma lavoura que já está lançada no app (por exemplo, importada do Aegro), a anotação não aparece mais na linha do tempo nem no histórico.\n\nNo Painel → Linha do tempo (e na tela do talhão) aparece uma caixa amarela com as anotações repetidas, comparando a anotação com o que está lançado (área e produtividade), com \"apagar esta\" em cada uma e um botão para apagar todas.\n\nTambém: duas lavouras da mesma cultura no mesmo talhão e na mesma safra (ex.: feijão das águas e feijão da safrinha) agora aparecem separadas, cada uma com a sua barra.",
   onde:[{view:"linhatempo",sel:".rot-rep",l:"Painel → Linha do tempo"}]},
  {v:162,data:"14/12/2026",titulo:"Observações e fabricante nas máquinas",tags:["máquina","benfeitoria","fabricante","placa","renavam","observações","aegro","patrimônio"],
   texto:"Máquinas e benfeitorias ganharam o campo Observações (no botão Editar do cartão) — bom para placa, Renavam, número de série, o que acompanha a máquina etc. Aparece no cartão, na planilha e no Perguntar.\n\nCom as telas do Aegro, o app preencheu sozinho (só onde estava vazio):\n- O fabricante de 27 máquinas (John Deere, Case IH, Stara, Jan, Kuhn, Stihl…).\n- As placas da Ranger, dos dois Mercedes, da Bros e da carroceria Guerra. O Renavam, se quiser, digite em Observações.\n- Observações da STS (plataforma 622 incluída no valor), da plataforma de milho, da bazuca estacionária e da balança bovina.",
   onde:[{view:"maquinas",l:"Estrutura → Máquinas → Editar"}]},
  {v:161,data:"14/12/2026",titulo:"Zoom nas fotos e documentos",tags:["foto","zoom","ampliar","documento","pdf","nota","máquina"],
   texto:"Agora dá para ampliar as fotos e os documentos para ver os detalhes (número de série, valores da nota etc.).\n\n- No celular: abra dois dedos sobre a foto, ou toque duas vezes no ponto que quer ver. Com a foto ampliada, arraste com um dedo para andar por ela.\n- No computador: clique duas vezes no ponto, use Ctrl + roda do mouse (ou a pinça do trackpad) e arraste com o mouse.\n- Embaixo aparecem os botões − 100% + (o 100% volta ao tamanho normal).\n\nVale para todas as fotos do app (máquinas, benfeitorias, lançamentos, notas) e também para os PDFs, que ficam mais nítidos quando ampliados.",
   onde:[{view:"maquinas",l:"Estrutura → Máquinas → Fotos e documentos"}]},
  {v:160,data:"13/12/2026",titulo:"Revisão geral: correções",tags:["backup","estoque","contagem","romaneio","aegro","fotos"],
   texto:"Revisão completa do app, com estas correções:\n\n- Contagem do galpão com data passada: agora compara com o saldo daquele dia (antes usava o saldo de hoje).\n- Romaneio: a ordem dos descontos guardada para cada depósito não estava sendo carregada; agora volta a valer.\n- Backup: passa a guardar também os produtos marcados \"São diferentes\", as ligações de produtos do Aegro e as notas marcadas como diferentes. O backup automático do Drive agora guarda todas as configurações (inclusive as safras anotadas no Histórico da área e as plantadeiras).\n- Atividades do Aegro: os tratamentos de semente tinham ficado com a área igual ao peso da semente (ex.: 7.020 ha). A área foi corrigida para a do talhão, sem mudar a quantidade nem o custo.\n- Fotos e mapa: menos avisos de erro escondidos.",
   onde:[{view:"relatorios",sel:"#backup-box",l:"Painel → Relatórios → Backup"}]},
  {v:159,data:"11/12/2026",titulo:"Compra de terra paga em sacas",tags:["terra","compra","área","parcela","sacas","soja","investimento"],
   texto:"Nova tela em Estrutura → Terras, para acompanhar a compra de área paga em sacas (ex.: a área do Dodair Paludo).\n\n- Cadastre a área, o vendedor, o talhão, a entrada e as parcelas: o app monta o calendário (uma parcela por ano).\n- Mostra o total, o que já foi pago, o que falta e a próxima parcela, com aviso 60 dias antes do vencimento.\n- Em cada parcela, \"Registrar pagamento\": data, sacas, depósito, em nome de quem, e o preço da saca no dia (opcional).\n- Se a soja estava lançada em Grãos, pode tirar do saldo. Com o preço, vai para o Financeiro como investimento (compra de terra), fora do custo da safra e sem mexer no caixa.\n- Dá para anexar o contrato.",
   onde:[{view:"terras",sel:"#tr-box",l:"Estrutura → Terras"}]},
  {v:158,data:"11/12/2026",titulo:"Contagem: conferido também quando bate",tags:["estoque","contagem","inventário","conferir"],
   texto:"Na Contagem do galpão, o produto que você contou e deu igual ao app agora também é gravado, como \"✓ conferido\" (sem mudar nada no saldo).\n\n- Assim o \"Conferir estoque\" para de apontar problemas antigos desse produto (uso antes da compra, atividade sem dose), porque a contagem passa a ser o ponto de partida.",
   onde:[{view:"estoque",sel:"#iv-abrir",l:"Estoque → Produtos → Contagem do galpão"}]},
  {v:157,data:"11/12/2026",titulo:"Abastecer no posto",tags:["diesel","combustível","posto","ranger","abastecimento","km"],
   texto:"Em Abastecimento há a opção nova \"Abastecer no posto\", para o que é abastecido direto no posto (ex.: a Ranger), sem passar pelo tanque.\n\n- Escolha o veículo, o combustível (Diesel S10, S500, gasolina, etanol, Arla), os litros, a quilometragem (máquina: horímetro), o valor e o posto.\n- O nível do tanque não muda.\n- Em \"Consumo por máquina\" aparece o km/L do veículo e o custo real pago no posto.\n- Com valor, vira pendência no Financeiro → Resumo como Combustível. Se a conta já foi lançada no Financeiro (mesmo posto, mesmo valor, até 7 dias), não aparece de novo.",
   onde:[{view:"diesel",sel:"#view-diesel .fb-bt",l:"Estrutura → Abastecimento → Abastecer no posto"}]},
  {v:156,data:"11/12/2026",titulo:"Diesel não entra mais no estoque",tags:["diesel","combustível","estoque","nota","tanque"],
   texto:"Nota de diesel, gasolina ou Arla conferida no Estoque agora vai por padrão para o Financeiro como \"Combustível\", e não para o estoque de produtos. O diesel do tanque continua em Abastecimento.\n\nPara tirar um diesel que já está no estoque: abra o produto → Editar produto → \"Este produto não é de estoque\" (já vem com Combustível) → Tirar do estoque. A conta do Financeiro e o tanque não mudam.",
   onde:[{view:"estoque",sel:"#es-busca",l:"Estoque → Produtos"}]},
  {v:155,data:"11/12/2026",titulo:"Contagem do galpão (inventário)",tags:["estoque","inventário","contagem","galpão","saldo","acerto"],
   texto:"Em Estoque → Produtos há um botão novo: \"📋 Contagem do galpão (inventário)\". Ele lista os produtos com o saldo que o app calcula; você digita quanto tem de verdade e o app grava um acerto em cada produto que estiver diferente.\n\n- Nada é apagado: notas, atividades, Financeiro e custo médio continuam iguais. O acerto aparece na lista de entradas do produto (📋) e pode ser excluído.\n- Deixe em branco o que não conferiu. \"Imprimir lista\" dá uma folha para levar ao galpão.\n- Semente por embalagem tem uma linha para cada embalagem (bags, sacos).\n- Depois da contagem, o \"Conferir estoque\" não aponta mais falta de produto antes dela.\n\nTambém: os produtos que você marcou \"Não controlar no estoque\" na importação do Aegro não aparecem mais em \"Conferir estoque\".",
   onde:[{view:"estoque",sel:"#iv-abrir",l:"Estoque → Produtos → Contagem do galpão"}]},
  {v:154,data:"11/12/2026",titulo:"Importar as atividades antigas do Aegro",tags:["aegro","importar","atividades","histórico","estoque","safra","colheita","romaneio"],
   texto:"No Histórico há um botão novo: \"📥 Importar atividades do Aegro\". Escolha as planilhas que o Aegro exportou de cada safra (Atividades… e Registros de colheita…) e o app monta uma conferência antes de lançar.\n\n- Cada atividade vira um lançamento executado (plantio, aplicação, adubação, rolagem, colheita), com data, talhão, área, cultura, produtos e doses.\n- Os produtos do Aegro são ligados aos do estoque (o app sugere; dá para trocar). \"Não controlar\" lança com o nome do Aegro, sem baixar do estoque. A escolha fica guardada.\n- O que já está no app (mesma data, talhão e produto) vem desmarcado.\n- Colheitas entram com os romaneios, para a produtividade aparecer no Histórico da área e na linha do tempo, mas não mexem no saldo de grãos (esses grãos já foram vendidos).\n- Safra que você anotou à mão no Histórico da área pode ser trocada pelo lançamento de verdade (caixa amarela).\n\nAs atividades baixam do estoque os produtos das notas antigas. O que sobrar diferente do galpão acertamos depois com a contagem.",
   onde:[{view:"historico",sel:"#ag-abrir",l:"Histórico → Importar atividades do Aegro"}]},
  {v:153,data:"11/12/2026",titulo:"\"Sem conta (só histórico)\" de volta no lançamento já pago",tags:["financeiro","conta","histórico","pago","saldo"],
   texto:"Correção: no Financeiro → Contas, ao lançar uma conta já paga, a opção \"Sem conta (só histórico)\" sumia da lista de contas depois de abrir a tela. Agora ela aparece sempre. Use para pagamentos antigos que não devem mexer no saldo atual.",
   onde:[{view:"fin_contas",l:"Financeiro → Contas → Novo lançamento → Já pago"}]},
  {v:152,data:"11/12/2026",titulo:"Correção de solo na linha do tempo",tags:["linha do tempo","calcário","gesso","cloreto","corretivo","correção","talhão","safras"],
   texto:"A linha do tempo agora mostra as aplicações de correção de solo, numa linha fininha logo abaixo das culturas de cada talhão.\n\n- Losango marrom = calcário ou gesso; losango roxo = outros corretivos (cloreto, fósforo, boro… lançados com a finalidade \"Correção de solo\").\n- A faixa clara que sai do losango mostra as safras em que o custo está sendo dividido (3 safras, ou o que estiver em Financeiro → Resultado). Quando a faixa acaba, é hora de pensar em nova análise de solo.\n- Toque no losango para ver a data, os produtos, a dose, a área e o custo por safra, com \"Abrir o lançamento\".\n- A caixa \"Mostrar correção de solo\" liga e desliga os losangos.\n\nVale para a tela do talhão e para Painel → Linha do tempo. Talhão que só teve correção (sem cultura lançada, como o potreiro) também aparece.",
   onde:[{view:"linhatempo",sel:"#lt-geral",l:"Painel → Linha do tempo"}]},
  {v:151,data:"10/12/2026",titulo:"Correção de solo: custo geral dividido em safras",tags:["calcário","gesso","corretivo","correção","potássio","fósforo","boro","custo","resultado","safra","adubação"],
   texto:"A Adubação ganhou o campo \"Finalidade\". A correção de solo (o que a análise pede: calcário, gesso, fósforo, potássio, boro…) agora é custo geral da propriedade, e não só do talhão onde foi aplicada. O valor é dividido em 3 safras, começando pela safra da aplicação.\n\n- Correção de solo: o custo de todos os produtos do lançamento vai para o custo geral, dividido nas safras.\n- Adubação da cultura: fica no custo da lavoura, como sempre (ex.: cloreto no milho).\n- Em branco: calcário e gesso contam como correção, e o resto como adubação da cultura.\n- No Resultado da safra e no Resultado de cada lavoura, cada safra recebe a sua parte, rateada pela área de todas as lavouras. A tela do talhão e o Painel não somam a correção no custo do talhão.\n- Para mudar o número de safras: Financeiro → Resultado → \"Correção de solo: dividir em\" (de 1 a 6).\n- No Financeiro há uma categoria nova, \"Corretivos de solo (calcário, gesso)\". Notas de calcário e gesso entram nela sozinhas.",
   onde:[{view:"lancar",sel:"#tipos",l:"Lançar → Adubação → Finalidade"},{view:"fin_safra",sel:"#rs-corr",l:"Financeiro → Resultado → Correção de solo"}]},
  {v:150,data:"09/12/2026",titulo:"Produtividade na linha do tempo e campo de número que mudava sozinho",tags:["linha do tempo","produtividade","área","número","rolar","mouse"],
   texto:"- Na Linha do tempo, cada barra mostra a produtividade (sc/ha) logo abaixo do nome da cultura. Quando a barra é estreita, aparece só o número; a cultura dá para saber pela cor.\n- Correção: no computador, rolar a página com o mouse ou o trackpad em cima de um campo de número que estava com o cursor dentro mudava o valor (30 ha virava 29,5 ha). Agora a página rola e o número fica como você digitou. Vale para todos os campos de número do app.\n\nConfira as anotações e lançamentos que você editou no computador hoje: algum número pode ter mudado assim.",
   onde:[{view:"linhatempo",sel:"#lt-geral",l:"Painel → Linha do tempo"}]},
  {v:149,data:"09/12/2026",titulo:"Linha do tempo de todos os talhões no Painel",tags:["linha do tempo","talhões","safras","rotação","painel","zoom"],
   texto:"O Painel tem uma aba nova, \"Linha do tempo\", ao lado de Relatórios e Documentos. Ela mostra todos os talhões, um embaixo do outro, com as culturas de cada safra no mesmo calendário.\n\n- Zoom: Tudo, 5 safras, 2 safras ou 1 safra (arraste para o lado).\n- Os botões dos talhões escondem ou mostram cada um (\"Todos\" volta a mostrar todos).\n- Toque numa barra para ver os detalhes, com \"Abrir o talhão\", \"Ver atividades\" e \"Resultado da lavoura\".\n\nA linha do tempo de um talhão só continua na tela do talhão.",
   onde:[{view:"linhatempo",sel:"#lt-geral",l:"Painel → Linha do tempo"}]},
  {v:148,data:"09/12/2026",titulo:"Linha do tempo do talhão",tags:["linha do tempo","histórico da área","rotação","safras","talhão","zoom"],
   texto:"Na tela do talhão há uma caixa nova, \"Linha do tempo\", logo acima do Histórico da área. Cada cultura aparece como uma barra colorida, do plantio até a colheita, com todas as safras lado a lado: as lançadas no app e as que você anotou.\n\n- Botões de zoom: Tudo, 5 safras, 2 safras e 1 safra (arraste para o lado para ver as outras).\n- Toque numa barra para ver as datas, a área e a produtividade, com \"Ver atividades\" e \"Resultado da lavoura\" (ou \"Editar anotação\", nas safras anotadas).\n- A parte mais clara da barra é o manejo antes do plantio. Contorno tracejado = data aproximada (safra anotada sem as datas). A linha vermelha é hoje.",
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → toque no talhão → Linha do tempo"}]},
  {v:147,data:"09/12/2026",titulo:"Produção da safra passada em sacas, kg ou por hectare",tags:["histórico da área","rotação","safra passada","produtividade","produção","sacas","kg"],
   texto:"Ao anotar uma safra passada, o campo \"Produção\" agora tem a unidade ao lado: sacas no total, kg no total, sc/ha ou kg/ha. Coloque o número que você tem (por exemplo, o total da colheita) e o app calcula a produtividade pela área.\n\nExemplo: 3.608 sacas no total em 50 ha = 72,2 sc/ha.\n\nAnotações antigas com o total digitado como sc/ha (valores acima de 200 sc/ha) passam a ser lidas como sacas no total.",
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → toque no talhão → Histórico da área → + Anotar safra passada"}]},
  {v:146,data:"09/12/2026",titulo:"Safra passada anotada pelas datas",tags:["histórico da área","rotação","safra passada","anotar","trigo","plantio","colheita"],
   texto:"Em \"Histórico da área\" → \"+ Anotar safra passada\", agora você informa a data do plantio e, se quiser, a da colheita. O app descobre sozinho a safra e a época, e mostra o ciclo em dias.\n\nExemplo: trigo plantado em 20/06/2023 e colhido em 20/11/2023 fica na safra 22/23, inverno, ciclo de 153 dias (a safra conta pela data do plantio, de julho a junho).\n\nSem a data, dá para escolher só a safra, como antes.",
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → toque no talhão → Histórico da área → + Anotar safra passada"}]},
  {v:145,data:"09/12/2026",titulo:"Editando um lançamento, o tipo não muda mais",tags:["editar","tipo","colheita","plantio","lançar"],
   texto:"Quando um lançamento está aberto para editar (por exemplo um plantio), os outros tipos ficam apagados. Antes, tocar em \"Colheita\" nessa hora transformava o próprio plantio em colheita, e o plantio sumia.\n\nPara lançar uma coisa nova, toque primeiro em \"Cancelar edição\".",
   onde:[{view:"lancar",sel:"#tipos",l:"Lançar → tipos"}]},
  {v:144,data:"09/12/2026",titulo:"Ordem dos descontos e romaneios por data",tags:["romaneio","colheita","desconto","ordem","cascata","depósito","alfa"],
   texto:"Cada depósito faz a classificação numa ordem diferente. Agora, na classificação do romaneio, as setinhas ▲▼ ao lado de cada desconto (impureza, umidade…) mudam a ordem, para ficar igual ao papel do romaneio.\n\nA ordem fica guardada para aquele depósito: o próximo romaneio da Alfa, por exemplo, já abre na mesma ordem.\n\nNo cálculo em cascata, a ordem muda quanto sai em cada desconto, mas o peso líquido final fica o mesmo.\n\nOs romaneios de uma colheita agora ficam sempre em ordem de data (e hora), não importa em que ordem foram digitados: no formulário, no Histórico e na planilha.",
   onde:[{view:"lancar",l:"Lançar → Colheita → romaneio → Peso bruto e descontos"}]},
  {v:143,data:"09/12/2026",titulo:"Descontos do romaneio em cascata",tags:["romaneio","colheita","desconto","umidade","impureza","classificação","cascata"],
   texto:"Na classificação do romaneio, cada desconto agora é calculado sobre o peso que sobrou do anterior, como nos romaneios da Alfa: a impureza sai do peso bruto, a umidade sai do que sobrou depois da impureza, e assim por diante.\n\nAntes o app calculava tudo sobre o peso bruto, e por isso a umidade e os outros defeitos davam a mais e precisavam ser corrigidos à mão.\n\nSe algum depósito calcular tudo sobre o peso bruto, é só desmarcar a caixa \"Cada desconto sobre o peso que sobrou do anterior\" naquele romaneio.",
   onde:[{view:"lancar",l:"Lançar → Colheita → romaneio → Peso bruto e descontos"}]},
  {v:142,data:"09/12/2026",titulo:"Atividades das safras passadas no Histórico da área",tags:["histórico da área","rotação","safra passada","editar","atividades","talhão"],
   texto:"Na tela do talhão, em \"Histórico da área\", cada cultura tem agora o link \"atividades\": abre a lista de tudo o que foi feito naquela lavoura, naquele talhão (plantio, aplicações, adubações, colheita…), da mais recente para a mais antiga.\n\nTocar numa atividade abre para editar. Ao salvar ou cancelar, o app volta para o talhão, com a lista aberta onde você estava.\n\nAs culturas de cada safra também aparecem agora em ordem de data, da mais recente para a mais antiga.",
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → toque no talhão → Histórico da área"}]},
  {v:141,data:"09/12/2026",titulo:"Histórico de preços de cada produto",tags:["preço","histórico","compra","estoque","zapp","contrato","relatório"],
   texto:"No Estoque, abra um produto: tem a caixa 📈 Histórico de preços, com:\n\n- um gráfico do preço por litro (ou kg) de cada compra ao longo do tempo;\n- por safra: quanto comprou, o menor e o maior preço, e o preço médio (também com o desconto do contrato, quando ele está cadastrado);\n- a lista das compras com data, NF, contrato e preço.\n\nEm Painel → Relatórios → \"Compras de insumos\" agora dá para escolher o Produto, e baixar em PDF ou Excel só as compras dele.",
   onde:[{view:"estoque",l:"Estoque → abra um produto → Histórico de preços"},{view:"relatorios",sel:"#rl-tipo",l:"Relatórios → Compras de insumos"}]},
  {v:140,data:"09/12/2026",titulo:"Correção: tela branca ao escolher vários XML",tags:["xml","notas","tela branca","carta de correção","lote"],
   texto:"Escolher vários XML de uma vez deixava o app em branco quando junto vinha um arquivo de carta de correção (o que começa com \"CCe\"). Agora esse arquivo é deixado de fora com um aviso, e as notas abrem normalmente para conferir.",
   onde:[{view:"estoque",l:"Estoque → Entrada → Escolher XML"}]},
  {v:139,data:"08/12/2026",titulo:"Gravar áudio direto no lançamento",tags:["áudio","gravar","microfone","gravação","visita","técnico"],
   texto:"No Lançar, em \"Vídeos, áudios e PDF\", tem o botão 🎤 Gravar áudio: toque, fale, e toque em ⏹ Parar e guardar. O áudio fica anexado ao lançamento, sem passar pelo WhatsApp nem pelos Arquivos do iPhone.\n\nNa primeira vez o iPhone pergunta se pode usar o microfone: toque em Permitir.\n\n- Cancelar descarta a gravação.\n- A gravação para sozinha em 15 minutos.\n- Cada minuto ocupa só uns 0,5 MB.",
   onde:[{view:"lancar",sel:"#f-anx .anx-rec-go",l:"Lançar → Gravar áudio"}]},
  {v:138,data:"08/12/2026",titulo:"Botão Colar ao lado de todo botão de anexar",tags:["colar","copiar","área de transferência","foto","vídeo","áudio","pdf","anexo","whatsapp"],
   texto:"Agora, ao lado de todo botão de anexar foto, vídeo, áudio ou PDF, tem o botão 📋 Colar.\n\nCopie o arquivo no WhatsApp ou na Galeria (segure em cima → Copiar), volte ao app e toque em Colar. Se o celular pedir, toque em \"Colar\" de novo na mensagem que aparece.\n\nSe o celular não deixar colar direto, abre um quadro: toque e segure dentro dele e escolha Colar. No computador, clique no quadro e aperte Ctrl+V.\n\nFoto colada funciona em qualquer celular. Vídeo e PDF dependem do aparelho: se não colar, salve o arquivo no celular e use o botão de anexar.",
   onde:[{view:"lancar",sel:"#f-anx .cl-bt",l:"Lançar → Vídeos, áudios e PDF"}]},
  {v:137,data:"08/12/2026",titulo:"Visita técnica, fitotoxicidade e vídeos/áudios nos lançamentos",tags:["visita","técnico","agrônomo","recomendação","fito","fitotoxicidade","ocorrência","vídeo","áudio","foto","emergência"],
   texto:"- Novo tipo no Lançar: \"Visita técnica\" — técnico, lavoura, estádio da cultura, observações e recomendações, com fotos, vídeos, áudios e PDF. Aparece no Histórico e na tela do talhão, junto do plantio, aplicações e colheita.\n- No cartão da visita, \"📅 Programar a recomendação\" abre uma aplicação programada nas mesmas lavouras, com o texto da recomendação.\n- Ocorrência ganhou as categorias Fitotoxicidade, Daninha e Emergência / estande. Na fito dá para apontar a aplicação suspeita.\n- Todo lançamento agora aceita vídeo, áudio e PDF (além das fotos). Para pôr a foto que faltou: Histórico → Editar o lançamento.",
   onde:[{view:"lancar",sel:"#tipos",l:"Lavoura → Lançar → Visita técnica / Ocorrência"}]},
  {v:136,data:"08/12/2026",titulo:"Cartão de crédito com fatura e parcelas",tags:["financeiro","cartão","cartao","fatura","parcelado","contas a pagar"],
   texto:"O cartão de crédito agora tem o dia de fechamento e o dia de vencimento da fatura (Resumo → Contas → Editar o cartão).\n\nAo lançar uma compra com a forma \"Cartão de crédito\", escolha o cartão e se foi à vista ou parcelado (em quantas vezes). O app calcula em qual fatura cada parcela cai e já lança as parcelas futuras em \"A pagar\", cada uma no vencimento da sua fatura.\n\nEm Contas aparece a caixa \"💳 Faturas do cartão\": cada fatura com as compras dela e o botão \"Pagar a fatura\", que dá baixa em todas de uma vez na conta escolhida.",
   onde:[{view:"fin_contas",sel:"#fn-fat-box",l:"Financeiro → Contas → Faturas do cartão"},{view:"fin_resumo",l:"Financeiro → Resumo → Contas (cadastro do cartão)"}]},
  {v:135,data:"08/12/2026",titulo:"Mover uma compra para o produto certo",tags:["estoque","entrada","mover","produto errado","nota"],
   texto:"Quando uma compra entrou no produto errado do estoque (ex.: \"Nativo Plus\" lançado dentro do \"Nativo\"), abra o produto, toque em \"Editar\" na entrada e use \"Esta compra é de outro produto? Mover para outro produto\".\n\nDá para escolher um produto que já existe ou cadastrar um novo com o nome certo. A entrada vai junto com a nota, o valor e a ligação com o Financeiro.",
   onde:[{view:"estoque",l:"Estoque → abrir o produto → Entradas → Editar"}]},
  {v:134,data:"08/12/2026",titulo:"Conferir estoque: cadastrar como produto novo à vista",tags:["estoque","produto","cadastrar","vincular","conferir"],
   texto:"Em Estoque → Conferir estoque, cada produto digitado que não está no estoque agora mostra, embaixo, os botões \"+ Cadastrar como produto novo\" e \"Não controlar no estoque\" (antes ficavam escondidos no fim da lista).\n\nNo cadastro, a classe vem preenchida pela lista do MAPA quando o nome é conhecido, em vez de \"Semente\".",
   onde:[{view:"estoque",sel:"#vc-box",l:"Estoque → Conferir estoque"}]},
  {v:133,data:"08/12/2026",titulo:"Editar conta com vários itens voltou a funcionar",tags:["financeiro","editar","conta","nota","itens"],
   texto:"Contas com dois ou mais itens (por exemplo, uma nota com 5 produtos) não abriam ao tocar em \"Editar\". Agora abrem normalmente.",
   onde:[{view:"fin_contas",l:"Financeiro → Contas → Editar"}]},
  {v:132,data:"07/12/2026",titulo:"Vários XML: cada produto escolhe para onde vai",tags:["notas","xml","estoque","manutenção","máquina","financeiro","categoria"],
   texto:"Ao lançar vários XML de uma vez (ou \"Lançar o mês\" das notas antigas), cada produto agora tem \"Vai para\" em vez da caixinha \"Estoque\":\n- 📦 Estoque, para os insumos da lavoura;\n- ou uma conta do Financeiro: manutenção de máquina, combustível, animais, benfeitorias, despesas diversas…\n\nCom Manutenção dá para escolher a máquina, e com Benfeitorias a benfeitoria: a manutenção ou o serviço já fica registrado no cartão dela. O app já sugere o destino (peças → manutenção, diesel → combustível).\n\nNotas já lançadas: no Relatório de notas, abra a nota e toque em \"✏️ Corrigir\" (ao lado de \"No Financeiro como\") para mudar a categoria de cada item. Vale para todas as parcelas da nota, e com Manutenção + máquina a manutenção fica registrada no cartão dela.",
   onde:[{view:"estoque",l:"Estoque → Entrada → Escolher XML (vários arquivos)"},{view:"estoque",sel:"#rn-rel",l:"Estoque → Notas fiscais → Relatório de notas → abrir a nota → ✏️ Corrigir"}]},
  {v:131,data:"07/12/2026",titulo:"Quem pagou cada conta",tags:["financeiro","pago por","lançado por","quem","notas"],
   texto:"Cada conta paga agora guarda quem deu a baixa. Aparece em letra pequena, embaixo do cartão da conta: \"Lançado por … · pago por …\".\n\nNo Relatório de notas, o detalhe da nota também mostra quem lançou e quem pagou. A planilha do Financeiro ganhou a coluna \"Pago/recebido por\".\n\nPagamentos feitos antes desta versão não têm essa informação.",
   onde:[{view:"fin_contas",l:"Financeiro → Contas (cartão da conta)"}]},
  {v:130,data:"04/12/2026",titulo:"Nota lançada duas vezes com fornecedor diferente",tags:["notas","nota","repetida","dobro","duplicada","financeiro"],
   texto:"O Relatório de notas agora acha também a nota lançada duas vezes quando uma ficou sem fornecedor ou com outro nome (ex.: uma lançada à mão e a outra pelo XML): mesmo número de NF e mesmo valor.\n\nElas aparecem com o selo \"⚠️ Pode ser a mesma nota\" e uma caixa com as duas lado a lado:\n- \"Ficar com esta e apagar a outra\" (2 toques): a foto/PDF da outra passa para a que fica, e o que sair vai para a Lixeira (30 dias);\n- \"São notas diferentes\": não avisa mais sobre esse par.\n\nE para não acontecer de novo: ao importar o XML ou lançar uma conta com o mesmo número de NF e o mesmo valor, o app avisa antes.",
   onde:[{view:"estoque",sel:"#rn-rel",l:"Estoque → Notas fiscais → Relatório de notas"}]},
  {v:129,data:"03/12/2026",titulo:"Fim do \"Comprar 0 L\" no estoque",tags:["estoque","programação","comprar","saldo","falta"],
   texto:"Na Programação, \"Produtos necessários × estoque\" mostrava \"Comprar 0 L\" quando o que precisava era igual ao saldo (ex.: Versatilis 45 L × 45 L). A dose fica gravada com algumas casas e, multiplicada pela área, dá 45,00002 L, e o app tratava essa sobra de arredondamento como falta.\n\nAgora o app inteiro usa uma regra só: diferença menor que 0,05% (ou menos de meio mL/grama) não é falta. Vale para a Programação, para os avisos no Lançar e para as sementes por embalagem.",
   onde:[{view:"programacao",sel:"#pg-nec-box",l:"Lavoura → Programação → Produtos necessários × estoque"}]},
  {v:128,data:"03/12/2026",titulo:"DAP e \"desde a aplicação anterior\" pela lavoura",tags:["DAP","DAE","DAA","aplicação","lavoura","talhão"],
   texto:"Nos lançamentos (Histórico, tela do talhão e Programação), o Ciclo (DAP/DAE) e o \"Desde a aplicação anterior\" agora contam só a lavoura do lançamento. Antes, num talhão com duas lavouras, o app usava o plantio mais novo e a última aplicação do talhão inteiro. Por isso a 1ª Fungicida da Soja Neo 510 aparecia com 3 DAP e 3 dias, contando a Soja BMX Titanium.\n\nQuando o lançamento é do talhão todo, aparece o DAP de cada lavoura.",
   onde:[{view:"historico",l:"Lavoura → Histórico"}]},
  {v:127,data:"03/12/2026",titulo:"Mesma variedade plantada em datas diferentes",tags:["talhão","lavoura","variedade","plantio","DAP","dividir"],
   texto:"Quando a mesma variedade é plantada no mesmo talhão com mais de 5 dias de diferença, cada plantio vira uma lavoura, com o seu DAP. Exemplo: Talhão 3, Soja DM 54i57 · plantio 19/10 · 40 ha e Soja DM 54i57 · plantio 27/10 · 22,5 ha.\n\nAté 5 dias de diferença (parada por chuva, por exemplo) continua sendo a mesma lavoura.\n\nUma aplicação feita no talhão todo (ex.: a limpa nos 62,5 ha) continua sendo lançada uma vez só. Ao marcar como executada, ela vira um lançamento para cada plantio, com a área de cada um. No Resultado da lavoura (Financeiro), a variedade continua junta.",
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → Talhões hoje"}]},
  {v:126,data:"03/12/2026",titulo:"Lavouras: cultura + variedade + área, o talhão é só o lugar",tags:["talhão","lavoura","variedade","agrônomo","enviar","área","partes","dividir","resultado"],
   texto:"Agora o principal é a lavoura: cultura + variedade + área, por exemplo \"Soja Neo 510 · 40,5 ha do Talhão 1\". O talhão é só o lugar onde ela está (como era no Aegro).\n\n- Lançar: no topo aparece \"Lavouras no campo\". Toque nas lavouras da aplicação (uma ou várias, de talhões diferentes) e o talhão e a área já vêm certos. Ainda dá para escolher o talhão, com \"Área livre / a plantar\" (dessecação antes do plantio) e \"Talhão todo\".\n- Tela do talhão (Painel → Talhões hoje): botões com cada lavoura. Escolhendo uma, aparecem só os lançamentos dela, com DAP, custo e chuva dela.\n- Enviar ao agrônomo: escolha na janela qual lavoura vai na mensagem (uma ou mais).\n\nOs lançamentos antigos foram separados pela área e pela cultura de cada um. A dessecação de 38 ha da resteva da cevada, por exemplo, ficou com a Titanium, e não com a Neo 510.\n\nUm lançamento só para vários talhões ou lavouras: a aplicação, adubação ou mecanização executada vira um lançamento para cada talhão/lavoura, com os mesmos produtos e doses e a área de cada um. Se a área digitada for um pouco maior ou menor que a das lavouras, a diferença é repartida entre elas pelo tamanho de cada uma. Isso vale ao salvar como executada e ao tocar em \"Executada como programado\". O aviso amarelo embaixo das áreas mostra como vai ficar. A programação continua uma só.\n\nResultado de cada lavoura (Financeiro → Resultado): cada variedade agora tem o seu resultado (Soja · Neo 510, Soja · BMX Titanium…), e o da cultura inteira continua lá. A venda da soja é repartida entre as variedades pela produção de cada uma.",
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → Talhões hoje"},{view:"lancar",sel:"#areas",l:"Lavoura → Lançar → área do talhão"},{view:"fin_safra",sel:"#rlv-box",l:"Financeiro → Resultado → Resultado de cada lavoura"}]},
  {v:125,data:"02/12/2026",titulo:"Pontos: de quem são e pagamento agendado",tags:["pontos","fideliza","pagamento","agendar","vencimento"],
   texto:"No pagamento com pontos (Financeiro → Contas → Pagar → 🎁 Paguei com pontos) agora tem:\n\n- \"Pontos de quem\": Luis, Mariangélica ou Nestor (ou outro nome).\n- A data já vem com o vencimento da duplicata. Assim dá para lançar hoje um pagamento que os pontos só vão fazer no vencimento. Até essa data a conta mostra \"🎁 Pontos agendados\" e não aparece como conta a pagar em dinheiro. Para pagar na hora, toque em \"Usar hoje\".",
   onde:[{view:"fin_contas",l:"Financeiro → Contas → Pagar → 🎁 Paguei com pontos"}]},
  {v:124,data:"02/12/2026",titulo:"Pagar conta com pontos (Fideliza)",tags:["pontos","fideliza","pagamento","pagar","coamo"],
   texto:"Agora dá para pagar uma conta com os pontos das cooperativas (ex. Fideliza da Coamo), sem usar dinheiro.\n\n- Em Contas, toque em Pagar e escolha \"🎁 Paguei com pontos (Fideliza)\".\n- Informe o programa e quanto foi pago em pontos (em reais).\n- Se os pontos não cobrirem tudo, escolha a conta de onde saiu o resto.\n\nO que foi pago com pontos não sai do saldo das contas nem aparece no Livro caixa, mas o custo continua contando no Resultado da safra. O cartão da conta mostra \"Pago com pontos\".",
   onde:[{view:"fin_contas",l:"Financeiro → Contas → Pagar → 🎁 Paguei com pontos"}]},
  {v:123,data:"27/11/2026",titulo:"Documento ligado a um contrato ou pedido",tags:["contrato","pedido","documento","vincular","ligar"],
   texto:`Em Painel → Documentos, ao guardar um documento agora tem o campo "Contrato ou pedido".

- Escolha o contrato (ex.: 84865 · Coamo) ou o pedido (ex.: Pedido 3754 · Casarão). A cultura e a safra do cadastro do contrato já vêm preenchidas.
- O documento aparece também no Relatório do contrato (em "Papéis do contrato") e no cadastro do contrato em Financeiro → Resumo → Contratos e pedidos.
- No Relatório do contrato tem o atalho "+ Guardar outro documento ligado a este contrato".
- Na lista de Documentos, o documento ligado mostra o número do contrato e o botão "Abrir o contrato".`,
   onde:[{view:"documentos",sel:"#dc-mais > summary",l:"Painel → Documentos → + Guardar documento"}]},
  {v:122,data:"27/11/2026",titulo:"PDF do resultado da lavoura com a lista completa",tags:["imprimir","pdf","relatorio"],
   texto:`No "Resultado de cada lavoura", a lista de custos gerais mostra só os 8 maiores na tela (com "Mostrar todas"). Agora, no "Imprimir / PDF", a lista sai sempre completa, mesmo sem tocar em "Mostrar todas".`,
   onde:[{view:"fin_safra",sel:"#rlv-box h3",l:"Financeiro → Resultado → Resultado de cada lavoura"}]},
  {v:121,data:"27/11/2026",titulo:"Documentos no resultado da lavoura",tags:["relatorio","resultado","foto","arquivo","documento"],
   texto:`O "Resultado de cada lavoura" (Financeiro → Resultado → Resultado de cada lavoura) agora mostra também os papéis da lavoura.

- "📎 Documentos da lavoura": os documentos guardados com a mesma cultura e safra (receitas, planejamentos, recomendações) e os papéis dos contratos e pedidos daquela cultura. Toque no nome para abrir a foto ou o PDF.
- Na lista de atividades, cada lançamento com foto ou arquivo (inclusive o papel do romaneio da colheita) mostra o 📷/📄 para abrir ali mesmo.
- No "Imprimir / PDF" sai a lista com o nome de cada documento.`,
   onde:[{view:"fin_safra",sel:"#rlv-box h3",l:"Financeiro → Resultado → Resultado de cada lavoura"}]},
  {v:120,data:"27/11/2026",titulo:"Contratos e pedidos com os papéis, e a tela Documentos",tags:["arquivo","arquivos","pdf","foto","papel","papeis","receita","planejamento","guardar"],
   texto:`Contratos e pedidos: em Financeiro → Resumo, a caixa que se chamava "Descontos dos contratos" agora é "Contratos e pedidos".

- "+ Novo contrato ou pedido": escolha Contrato ou Pedido, digite o número e preencha fornecedor (Coamo, Casarão…), cultura, safra, valor, vencimento e descontos.
- "Papéis do contrato": tire a foto ou escolha o PDF do contrato. O arquivo fica guardado na hora, sem precisar tocar em Salvar. Os papéis também aparecem no Relatório do contrato, onde dá para anexar mais.
- O contrato cadastrado já aparece em "Contratos e pedidos em aberto", mesmo antes de chegar a primeira nota.

Documentos (Painel → Documentos): lugar para guardar receitas, planejamentos de aplicação, recomendações do agrônomo, análises de solo e outros papéis.

- "+ Guardar documento": nome, tipo, cultura, safra, talhões (opcional) e a foto ou o PDF.
- Busca por palavra e filtros por tipo, cultura e safra. Os papéis dos contratos aparecem junto.
- Na tela do talhão (Painel → Talhões hoje → tocar no talhão) aparece "Documentos da cultura", com os documentos da cultura e da safra que estão naquele talhão.`,
   onde:[{view:"fin_resumo",sel:"#fn-cdesc-box > summary",l:"Financeiro → Resumo → Contratos e pedidos"},{view:"documentos",sel:"#dc-mais > summary",l:"Painel → Documentos"}]},
  {v:119,data:"27/11/2026",titulo:"Busca no histórico de atualizações",tags:["procurar","pesquisar","buscar"],
   texto:`O "Histórico de atualizações" (Configurações, abaixo do "Procurar atualização") ganhou uma caixa de busca.

- Digite uma palavra ou assunto: financeiro, contrato, grãos, estoque, talhão…
- Não precisa acento, e palavras do mesmo assunto também valem: "dinheiro" ou "pagar" acham as novidades do Financeiro; "soja" ou "venda" acham as de Grãos.
- As palavras encontradas ficam marcadas em amarelo.`,
   onde:[{view:"config",sel:".nv-h-busca",l:"Configurações → Histórico de atualizações"}]},
  {v:118,data:"27/11/2026",titulo:"Avisos das atualizações",
   texto:`Agora, toda vez que o app for atualizado, aparece esta faixa amarela logo abaixo da linha das chuvas, contando o que mudou.

- Tocou em "Ler", a novidade sai da sua tela. Na tela da sua irmã ela continua até ela ler também (cada um tem a sua leitura).
- Uma bolinha amarela mostra onde fica o que mudou (na aba, no menu e no próprio lugar). Ela some depois que você passar por lá.
- Todas as novidades ficam guardadas em Configurações → "Histórico de atualizações", logo abaixo do "Procurar atualização".`,
   onde:[{view:"config",sel:"#nv-hist > summary",l:"Configurações → Histórico de atualizações"}]},
  {v:117,data:"26/11/2026",titulo:"Relatório do contrato e pagamento com desconto",
   texto:`Cada contrato de insumos tem agora um relatório próprio: o que foi comprado (notas a preço cheio), o desconto, o que já foi pago, o que está em aberto, o que já foi retirado, o que falta retirar e onde cada produto foi aplicado.

- Abrir: Financeiro → Resumo → "Contratos e pedidos em aberto" → toque no contrato (também no cartão da conta → "relatório" e em Resultado → Contratos de insumos).
- O 84865 já vem cadastrado: 19% nos químicos, 3% no fertilizante, valor total R$ 124.121,61, vencimento 01/04/27 e 1,3% ao mês de desconto por antecipação.
- Caixa "Pagar o contrato": escolha a data e a conta, o app calcula o valor com a antecipação (dias também contam) e dá baixa em tudo de uma vez. Se errar, "Desfazer o pagamento" volta tudo.
- Os descontos dos outros contratos ficam em Financeiro → Resumo → "Descontos dos contratos" (agora com valor total, vencimento e % ao mês).`,
   onde:[{view:"fin_resumo",sel:"#fn-ctr-box .sub-h",l:"Financeiro → Resumo → Contratos e pedidos em aberto"}]},
  {v:116,data:"25/11/2026",antiga:true,titulo:"Custos gerais divididos entre todas as lavouras",
   texto:`No resultado de cada lavoura, os custos gerais da safra (diesel, manutenção, mão de obra, arrendamento…) são divididos 100% entre as lavouras que ocuparam a terra naquela safra, pela área × dias de cada uma. Enquanto a safra não termina, a parte de cada lavoura muda um pouco a cada dia.`,
   onde:[{view:"fin_safra",l:"Financeiro → Resultado → Resultado de cada lavoura"}]},
  {v:115,data:"24/11/2026",antiga:true,titulo:"Resultado de cada lavoura",
   texto:`Relatório completo de uma lavoura do começo ao fim (ex. a cevada do talhão 1): atividades e insumos, produção, vendas, custos diretos e gerais, custo por hectare e lucro.

- Abrir: Financeiro → Resultado → "Resultado de cada lavoura", ou no Histórico da área do talhão → "resultado".
- A área colhida não soma mais em dobro quando a colheita é feita em dias diferentes.
- "Encerrar lavoura sem colheita" saiu do Painel: fica só na tela do talhão, pede a data e confirmação, e tem "Desfazer o encerramento".`,
   onde:[{view:"fin_safra",l:"Financeiro → Resultado"}]},
  {v:114,data:"23/11/2026",antiga:true,titulo:"Zerar sobra dos grãos",
   texto:`Quando sobra um restinho (menos de 1 saca) num depósito depois de vender tudo, aparece "Zerar sobra" no cartão da cultura em Grãos. Não mexe no Financeiro nem no resultado, e tem "Desfazer o acerto".`,
   onde:[{view:"graos",l:"Lavoura → Grãos"}]},
  {v:113,data:"23/11/2026",antiga:true,titulo:"Venda de várias pessoas juntas",
   texto:`Em Grãos → Movimentar saldo, a caixa "Várias pessoas na mesma venda" deixa vender a parte da Lavoura e dos funcionários numa venda só. O Financeiro recebe o total e cria o repasse a pagar para cada funcionário.`,
   onde:[{view:"graos",l:"Lavoura → Grãos → Movimentar saldo"}]},
  {v:112,data:"22/11/2026",antiga:true,titulo:"Histórico da área (rotação de culturas)",
   texto:`Cada talhão mostra o que foi plantado nas safras anteriores: no Painel (linha "↻" em Talhões hoje) e na tela do talhão ("Histórico da área"), onde também dá para anotar safras de antes do app.`,
   onde:[{view:"painel",sel:"#ci-box",l:"Painel → Talhões hoje"}]},
  {v:111,data:"21/11/2026",antiga:true,titulo:"Lavoura encerrada",
   texto:`O talhão é só referência: quando outra cultura é plantada e não cabe mais na área, a lavoura mais antiga (primeiro a cobertura) é encerrada sozinha. O plantio ganhou o campo "Lavoura encerrada em" para encerrar à mão.`,
   onde:[{view:"painel",l:"Painel → Talhões hoje"}]},
  {v:110,data:"20/11/2026",antiga:true,titulo:"Dessecação encerra a cobertura",
   texto:`Uma dessecação ou rolagem que cita o nome da cultura (ex. "Dessecação Aveia Cobertura") encerra aquela lavoura no talhão.`,
   onde:[{view:"painel",l:"Painel → Talhões hoje"}]},
];
window.NOVIDADES=NOVIDADES;
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const DIA=864e5;
let est=null, ref=null; // estado da pessoa: {lidas, vistos}
const lida=n=>n.antiga||!!est?.lidas?.[n.v];
const naoLidas=()=>est?NOVIDADES.filter(n=>!lida(n)):[];
// bolinha: novidade lida há menos de 15 dias (ou não lida) e lugar ainda não visitado
const comPonto=()=>est?NOVIDADES.filter(n=>!n.antiga&&(!est.lidas?.[n.v]||Date.now()-new Date(est.lidas[n.v])<15*DIA)):[];
const pontoEm=(n,o)=>!est.vistos?.[n.v+"|"+o.view];

function grava(d){
  if(!ref) return; est={...est,...d,lidas:{...est.lidas,...(d.lidas||{})},vistos:{...est.vistos,...(d.vistos||{})}};
  try{ref.set(est)}catch(e){console.error(e)}
  pinta();
}
function marcaLidas(lista){const ag=new Date().toISOString(), l={}; for(const n of lista) l[n.v]=ag; if(lista.length) grava({lidas:l})}
function visitou(view){
  if(!est) return; const v={};
  for(const n of comPonto()) for(const o of n.onde||[]) if(o.view===view&&pontoEm(n,o)&&lida(n)) v[n.v+"|"+o.view]=new Date().toISOString();
  if(Object.keys(v).length) grava({vistos:v});
}

// a bolinha fica enquanto a pessoa está na tela (para ver onde é) e some quando ela sai de lá
let atual=null;
function saiu(view){ if(atual===null) atual=view; if(atual!==view){visitou(atual); atual=view} }

/* ---------- textos ---------- */
function corpo(t){
  return String(t||"").split(/\n\s*\n/).map(p=>{
    const ls=p.split("\n").map(x=>x.trim()).filter(Boolean);
    if(ls.length&&ls.every(x=>x.startsWith("- "))) return `<ul>${ls.map(x=>`<li>${esc(x.slice(2))}</li>`).join("")}</ul>`;
    return `<p>${esc(ls.join(" "))}</p>`}).join("");
}
const ondeBts=n=>(n.onde||[]).length?`<div class="nv-onde">${n.onde.map((o,i)=>`<button type="button" class="link nv-ir" data-nvir="${n.v}|${i}">📍 ${esc(o.l||o.view)}</button>`).join("")}</div>`:"";
const cartao=(n,novo)=>`<article class="nv-it${novo?" nv-novo":""}"><header><b>${esc(n.titulo)}</b><small>Versão ${n.v} · ${esc(n.data)}${novo?" · nova":""}</small></header>${corpo(n.texto)}${ondeBts(n)}</article>`;

/* ---------- faixa ---------- */
function instala(){
  if($("#nv-alerta")) return;
  const box=document.createElement("div"); box.className="nv-alerta"; box.id="nv-alerta"; box.hidden=true; box.setAttribute("role","status");
  box.innerHTML=`<span class="nv-al-ic" aria-hidden="true">✨</span><div class="nv-al-txt"><b id="nv-al-tit"></b><span id="nv-al-sub"></span></div><button type="button" class="btn" id="nv-al-ler">Ler</button>`;
  $("header.head").after(box);
  $("#nv-al-ler").onclick=()=>abreModal(naoLidas());
  const m=document.createElement("div"); m.id="nv-modal"; m.className="nv-modal"; m.hidden=true;
  m.innerHTML=`<div class="nv-jan" role="dialog" aria-modal="true" aria-labelledby="nv-m-tit"><div class="nv-m-bar"><b id="nv-m-tit">Novidades</b><button type="button" class="link" id="nv-m-x" aria-label="Fechar">✕</button></div><div class="nv-m-corpo" id="nv-m-corpo"></div><div class="nv-m-rod"><button type="button" class="btn" id="nv-m-ok">Entendi</button></div></div>`;
  document.body.append(m);
  const fecha=()=>{m.hidden=true; document.body.classList.remove("nv-aberto")};
  $("#nv-m-x").onclick=fecha; $("#nv-m-ok").onclick=fecha;
  m.addEventListener("click",e=>{if(e.target===m) fecha()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!m.hidden) fecha()});
  // "📍 lugar": fecha a janela e vai até lá
  document.addEventListener("click",e=>{const b=e.target.closest("[data-nvir]"); if(!b) return;
    const [v,i]=b.dataset.nvir.split("|"), n=NOVIDADES.find(x=>String(x.v)===v), o=n?.onde?.[+i]; if(!o) return;
    fecha(); vaiPara(o)});
}
function vaiPara(o){
  if(o.view==="config"){ $("#cfg-abrir")?.click(); const d=$("#nv-hist"); if(d) d.open=true }
  else if(typeof window.show==="function") window.show(o.view);
  setTimeout(()=>{const el=o.sel&&document.querySelector(o.sel); (el||document.querySelector(".wrap")).scrollIntoView({behavior:"smooth",block:"center"}); if(el){el.classList.add("nv-pisca"); setTimeout(()=>el.classList.remove("nv-pisca"),2600)}},250);
}
function abreModal(lista,tit){
  if(!lista.length) return;
  $("#nv-m-tit").textContent=tit||(lista.length>1?`${lista.length} novidades no app`:"Novidade no app");
  $("#nv-m-corpo").innerHTML=lista.map(n=>cartao(n,!lida(n))).join("");
  $("#nv-modal").hidden=false; document.body.classList.add("nv-aberto");
  marcaLidas(lista.filter(n=>!lida(n)));
}

/* ---------- histórico em Configurações ---------- */
// busca no histórico: sem acento, pelo começo das palavras, e entende palavras do mesmo assunto ("dinheiro" acha o financeiro)
const norm=x=>String(x||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const ASSUNTOS=[
  "financeiro dinheiro conta contas pagar pagamento pago paga receber recebimento custo custos gasto gastos despesa desconto descontos valor preco lucro resultado reais parcela parcelas vencimento juros",
  "graos grao saca sacas venda vender vendido vendida deposito soja milho cevada trigo feijao colheita romaneio sobra repasse funcionario funcionarios",
  "documento documentos arquivo arquivos papel papeis pdf foto receita receitas planejamento",
  "estoque produto produtos insumo insumos defensivo defensivos quimico quimicos adubo fertilizante semente sementes nota notas aplicado aplicacao",
  "contrato contratos coamo cooperativa pedido retirada retirado antecipacao",
  "talhao talhoes area lavoura lavouras cultura culturas plantio plantado rotacao safra safras cobertura aveia encerrar encerrada encerramento dessecacao colhida",
  "aviso avisos atualizacao atualizacoes novidade novidades bolinha historico versao"
].map(g=>g.split(" "));
const casa=(tok,w)=>tok.startsWith(w)||(w.length>=4&&w.startsWith(tok)&&tok.length>=4);
function termos(q){ // cada palavra digitada vira a lista de palavras que valem por ela
  // a digitada vale pelo começo ("contr" acha contrato); as do mesmo assunto só a palavra inteira (ou plural)
  return norm(q).split(/[^a-z0-9]+/).filter(w=>w.length>=2).map(w=>{
    const t=[{w,p:true}]; for(const g of ASSUNTOS) if(g.some(x=>casa(x,w))) for(const x of g) if(x!==w) t.push({w:x,p:false}); return t});
}
const bate=(tok,o)=>o.p?casa(tok,o.w):(tok===o.w||tok===o.w+"s"||tok===o.w+"es");
const tokens=n=>norm([n.titulo,n.texto,...(n.onde||[]).map(o=>o.l||""),...(n.tags||[]),"versao "+n.v].join(" ")).split(/[^a-z0-9]+/).filter(Boolean);
const acha=(n,T)=>{const tk=tokens(n); return T.every(ws=>ws.some(o=>tk.some(t=>bate(t,o))))};
function marcaTexto(el,T){ // destaca as palavras encontradas
  const ws=T.flat(); if(!ws.length) return;
  const tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), nos=[]; while(tw.nextNode()) nos.push(tw.currentNode);
  for(const no of nos){const tx=no.nodeValue, nz=norm(tx); if(nz.length!==tx.length) continue;
    const re=/[a-z0-9]+/g, par=[]; let m; while((m=re.exec(nz))) if(ws.some(o=>bate(m[0],o))) par.push([m.index,m.index+m[0].length]);
    if(!par.length) continue;
    const fr=document.createDocumentFragment(); let i=0;
    for(const [x,y] of par){fr.append(tx.slice(i,x)); const mk=document.createElement("mark"); mk.className="nv-mk"; mk.textContent=tx.slice(x,y); fr.append(mk); i=y}
    fr.append(tx.slice(i)); no.replaceWith(fr)}
}
let busca="";
function hist(){
  let d=$("#nv-hist");
  if(!d){const vb=$("#versao-box"); if(!vb) return;
    d=document.createElement("details"); d.id="nv-hist"; d.className="nv-hist"; vb.after(d);
    d.innerHTML=`<summary></summary><div class="nv-h-busca"><input type="search" id="nv-q" placeholder="Buscar: financeiro, contrato, grãos, talhão…" aria-label="Buscar nas atualizações" autocomplete="off"><span class="note" id="nv-q-n" role="status"></span></div><div class="nv-h-lista" id="nv-h-lista"></div>`;
    const q=d.querySelector("#nv-q");
    q.addEventListener("input",()=>{busca=q.value; lista()});
    d.querySelector("summary").addEventListener("click",e=>{if(e.target.closest(".nv-h-ler")){e.preventDefault(); marcaLidas(naoLidas())}});
  }
  const nl=naoLidas().length;
  d.querySelector("summary").innerHTML=`Histórico de atualizações <small>(${NOVIDADES.length}${nl?` · ${nl} não lida${nl>1?"s":""}`:""})</small>${nl?`<button type="button" class="link nv-h-ler">Marcar como lidas</button>`:""}`;
  lista();
}
function lista(){
  const box=$("#nv-h-lista"); if(!box) return;
  const T=termos(busca), achou=T.length?NOVIDADES.filter(n=>acha(n,T)):NOVIDADES;
  box.innerHTML=achou.length?achou.map(n=>cartao(n,!lida(n))).join(""):`<p class="note nv-h-nada">Nenhuma atualização com “${esc(busca.trim())}”. Tente outra palavra (ex.: financeiro, estoque, grãos, contrato, talhão).</p>`;
  if(T.length) marcaTexto(box,T);
  $("#nv-q-n").textContent=T.length?(achou.length?`${achou.length} de ${NOVIDADES.length}`:""):"";
}

/* ---------- pintar faixa, bolinhas e histórico ---------- */
function pinta(){
  if(!$("#nv-alerta")) return;
  const nl=naoLidas(), box=$("#nv-alerta");
  if(nl.length){const n=nl[0];
    $("#nv-al-tit").textContent=nl.length>1?`${nl.length} novidades no app`:`Novidade no app (versão ${n.v})`;
    $("#nv-al-sub").textContent=nl.length>1?nl.map(x=>x.titulo).join(" · "):n.titulo;
    box.hidden=false} else box.hidden=true;
  hist(); pontos();
}
function pontos(){
  document.querySelectorAll(".nv-dot").forEach(x=>x.remove());
  if(!est) return;
  const dot=t=>{const s=document.createElement("span"); s.className="nv-dot"; s.title=t; s.setAttribute("aria-label","Novidade: "+t); return s};
  const G=typeof GRUPOS!=="undefined"?GRUPOS:{}, grupos=new Set(), feitos=new Set();
  for(const n of comPonto()) for(const o of n.onde||[]){
    if(!pontoEm(n,o)) continue;
    const put=(el,k)=>{if(el&&!feitos.has(k)){feitos.add(k); el.append(dot(n.titulo))}};
    if(o.view==="config") put($("#cfg-abrir"),"cfg");
    else{
      put(document.querySelector(`#tabs-s [data-view="${o.view}"]`),"s|"+o.view);
      put(document.querySelector(`#side [data-view="${o.view}"]`),"d|"+o.view);
      const g=Object.keys(G).find(k=>G[k].v.includes(o.view)); if(g) grupos.add(g);
    }
    if(o.sel) put(document.querySelector(o.sel),"e|"+o.sel);
  }
  for(const g of grupos) document.querySelector(`#tabs-g [data-g="${g}"]`)?.append(dot("Novidade"));
}

/* ---------- ligar ---------- */
window.nvInicia=function(){
  const uid=typeof meuId!=="undefined"?meuId:null;
  if(ref||typeof db==="undefined"||!db||!uid) return;
  instala();
  ref=db.collection("novidades_lidas").doc(uid);
  ref.onSnapshot(s=>{const d=s.exists?s.data()||{}:null;
    est=d?{lidas:d.lidas||{},vistos:d.vistos||{},desde:d.desde||null}:{lidas:{},vistos:{},desde:new Date().toISOString()};
    pinta()},()=>{});
};
// as abas e o menu são redesenhados a cada troca de tela: repõe as bolinhas
const pm=window.pintaMarcas;
if(pm) window.pintaMarcas=function(){const r=pm.apply(this,arguments); try{pontos()}catch{} return r};
const orig=window.show;
if(orig) window.show=show=function(view){const r=orig.apply(this,arguments); try{saiu(view); pontos()}catch(e){console.error(e)} return r};
document.addEventListener("click",e=>{if(e.target.closest("#cfg-abrir")) setTimeout(()=>{saiu("config"); hist(); pontos()},0)});
// mudou algo na tela (listas redesenhadas): repõe a bolinha do lugar
let t=null; new MutationObserver(()=>{clearTimeout(t); t=setTimeout(()=>{if(est&&comPonto().some(n=>(n.onde||[]).some(o=>o.sel&&pontoEm(n,o)&&!document.querySelector(o.sel+" .nv-dot")&&document.querySelector(o.sel)))) pontos()},300)}).observe(document.body,{childList:true,subtree:true});
})();
// o login pode terminar antes ou depois deste arquivo carregar: tenta agora e de novo até ligar
(function tenta(n){try{window.nvInicia()}catch(e){console.error(e)} if(!document.getElementById("nv-alerta")&&n<120) setTimeout(()=>tenta(n+1),500)})(0);
