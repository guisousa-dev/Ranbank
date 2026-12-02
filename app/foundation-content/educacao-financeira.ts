// Curso: Educação financeira pessoal. 5 módulos e 11 aulas.
// Cada módulo tem as próprias ferramentas (diagnóstico, gasto formiga, mês de tentações, orçamento, parcelas,
// comparador, juros compostos) e um quiz curto. Nada de "separar em dois grupos": as interações são do curso.
// Cada ideia aparece uma vez; as aulas seguintes só lembram dela quando usam. Segue app/foundation-lessons.ts.

import type { CourseContent } from "../foundation-lessons";
import { PROVA_EDUCACAO_FINANCEIRA } from "./educacao-financeira-prova";

export const EDUCACAO_FINANCEIRA: CourseContent = {
  note: "Material educativo. As informações sobre crédito e investimentos são introdutórias e não são recomendação de contratar ou aplicar em nada.",
  quiz: PROVA_EDUCACAO_FINANCEIRA,
  closing: "Educação financeira se constrói aos poucos. Você não precisa mudar tudo de uma vez: comece com uma atitude possível, acompanhe e ajuste sempre que precisar.",
  cover: { color: "#d99b9e", ink: "#94535b", glow: "#f2bcc0", desk: "mesa-rosa" },
  stickers: [
    { id: "ponto-de-partida", name: "Ponto de partida", how: "Fez o diagnóstico inicial." },
    { id: "prioridades-claras", name: "Prioridades claras", how: "Escolheu as suas três prioridades." },
    { id: "mente-fria", name: "Mente fria", how: "Terminou o mês da Lia com a meta e sem parcelas." },
    { id: "mestre-do-modulo-1", name: "Mestre do módulo", how: "Acertou 4 ou mais no quiz do Módulo 1." },
    { id: "orcamento-fechado", name: "Conta fechada", how: "Montou um orçamento sem faltar dinheiro e com algo para as metas." },
    { id: "mestre-do-modulo-2", name: "Orçamento na mão", how: "Acertou 4 ou mais no quiz do Módulo 2." },
    { id: "parcela-que-cabe", name: "Parcela que cabe", how: "Testou uma compra nova sem passar de 20% da renda em nenhum mês." },
    { id: "mestre-do-modulo-3", name: "Crédito sob controle", how: "Acertou 5 ou mais no quiz do Módulo 3." },
    { id: "etiqueta-decifrada", name: "Etiqueta decifrada", how: "Comparou duas ou mais opções pelo preço por unidade." },
    { id: "mestre-do-modulo-4", name: "Consumidor atento", how: "Acertou 4 ou mais no quiz do Módulo 4." },
    { id: "juros-a-favor", name: "Juros a favor", how: "Simulou um investimento com os seus próprios números." },
    { id: "mestre-do-modulo-5", name: "Futuro planejado", how: "Acertou 5 ou mais no quiz do Módulo 5." },
  ],
  modules: [
    {
      title: "Mentalidade financeira",
      lessons: [
        {
          id: "comportamento-e-habitos",
          title: "Para onde vai o seu dinheiro",
          summary: "O seu ponto de partida, o piloto automático das compras e o peso dos gastos pequenos.",
          goals: ["Descobrir o seu ponto de partida com um diagnóstico rápido", "Reconhecer o ciclo do hábito e as armadilhas que fazem gastar no automático", "Calcular o peso de um gasto pequeno no mês e no ano"],
          sections: [
            {
              title: "Seu ponto de partida",
              body: [
                "Educação financeira é usar o dinheiro de forma consciente, de acordo com as suas prioridades e a sua realidade. Ela vale para qualquer renda: com pouco dinheiro, cada real pesa mais. E não é cortar todo o lazer: é escolher, em vez de gastar no automático.",
                "Antes de falar de orçamento, juros ou investimentos, o curso começa por quem toma as decisões: você. Responda pensando nos últimos três meses. Não é prova e não tem nota.",
                { tool: "diagnostico-financeiro" },
              ],
            },
            {
              title: "O piloto automático das compras",
              body: [
                "Muitas compras não são decisões pensadas: são respostas automáticas a uma situação ou a uma emoção. Isso não é defeito de caráter, é o cérebro repetindo o que já conhece. Todo hábito segue um ciclo de três partes:",
                {
                  cards: [
                    { title: "Gatilho", text: "A situação ou emoção que dispara a ação.", tag: "Chego cansada do trabalho." },
                    { title: "Ação", text: "O comportamento repetido.", tag: "Abro o app e peço comida." },
                    { title: "Recompensa", text: "A sensação boa que reforça o ciclo.", tag: "Alívio, conforto, prazer." },
                  ],
                },
                "Os gatilhos mais comuns são cansaço, tédio, tristeza, comemoração (\"eu mereço\"), comparação com os outros e urgência (\"só hoje\"). Sentir vontade não é o problema. O risco é agir sempre do mesmo jeito sem perceber o que está por trás.",
              ],
            },
            {
              title: "Armadilhas da mente",
              body: [
                "Algumas tendências do nosso pensamento, estudadas pela economia comportamental, deixam as decisões com dinheiro mais difíceis:",
                {
                  table: {
                    caption: "Armadilhas que aparecem nas compras",
                    head: ["Armadilha", "Como funciona", "Exemplo"],
                    rows: [
                      ["Viés do presente", "Valorizamos muito mais o prazer de agora do que um benefício no futuro.", "Gastar hoje o que seria guardado para a viagem."],
                      ["Ancoragem", "O primeiro número que vemos vira referência e faz o segundo parecer barato.", "\"De R$ 300 por R$ 199.\""],
                      ["Efeito manada", "Se muita gente está fazendo, parece certo fazer também.", "Comprar o produto que \"todo mundo tem\"."],
                      ["Gastos formiga", "Valores pequenos e frequentes passam despercebidos, mas somam muito.", "Café, lanche, taxa de entrega, apostas."],
                      ["Pagamento sem dor", "Quanto mais fácil pagar, menos sentimos o dinheiro saindo.", "Cartão salvo no app, Pix com um toque."],
                    ],
                  },
                },
                { box: "chave", title: "Ideia-chave", text: "Perceber o motivo de uma compra é o que transforma uma reação automática em uma escolha. A pergunta \"por que eu quero isso agora?\" já é uma ferramenta." },
              ],
            },
            {
              title: "Quanto custa um gasto formiga",
              body: [
                "Rafael compra um café (R$ 8) e um salgado (R$ 12) todos os dias úteis, 5 dias por semana. Parece pouco. Veja a conta:",
                {
                  table: {
                    caption: "O lanche do Rafael",
                    head: ["Passo", "Conta", "Resultado"],
                    rows: [
                      ["Por dia", "R$ 8 + R$ 12", "R$ 20"],
                      ["Por semana", "R$ 20 × 5 dias", "R$ 100"],
                      ["Por mês", "R$ 100 × 52 semanas ÷ 12 meses", "≈ R$ 433"],
                      ["Por ano", "R$ 100 × 52 semanas", "R$ 5.200"],
                    ],
                  },
                },
                "Rafael não quis abrir mão do café. Decidiu levar lanche de casa em 3 dos 5 dias: R$ 12 × 3 = R$ 36 por semana, cerca de R$ 156 por mês. Ele mantém o prazer do café e libera dinheiro para uma meta.",
                { box: "exemplo", title: "Por que 52 ÷ 12?", text: "Um mês tem, em média, 4,33 semanas. Multiplicar por 4 deixa alguns dias de fora e faz o gasto parecer menor do que é." },
                "Agora faça a conta com um gasto seu:",
                { tool: "gasto-formiga" },
              ],
            },
            {
              title: "Como mudar um hábito",
              body: [
                "Força de vontade sozinha costuma falhar. Funciona melhor mexer no ciclo do hábito e no ambiente:",
                {
                  ordered: true,
                  list: [
                    "Troque a ação, mantenha a recompensa. Se o delivery traz descanso, busque outro descanso: um banho demorado, uma série, uma comida simples já planejada.",
                    "Crie atrito para o impulso. Tire o cartão salvo dos aplicativos, desative as notificações de promoções e saia dos grupos de ofertas.",
                    "Facilite o hábito bom. Programe uma transferência para a meta no dia em que o dinheiro entra. O que é automático acontece.",
                    "Comece pequeno. Mudar um hábito por vez é mais realista do que mudar tudo na segunda-feira.",
                  ],
                },
                { box: "pratica", title: "Desafio dos 7 dias", text: "Durante sete dias seguidos, anote tudo o que gastar, inclusive valores pequenos, Pix e compras no cartão. Ao lado de cada gasto, escreva N (necessidade) ou D (desejo) e o que você sentia na hora. No fim, some e multiplique por 52 ÷ 12 para ter uma ideia do mês. Guarde esse registro: ele vira a base do seu orçamento na Aula 3." },
              ],
            },
          ],
          activity: {
            title: "Meu mapa de gatilhos",
            steps: [
              "Lembre de uma compra recente que não estava nos seus planos.",
              "Preencha o ciclo dela e pense numa alternativa para a próxima vez, usando uma das quatro estratégias.",
            ],
            fields: [
              "Situação (o gatilho):",
              "Como eu me sentia:",
              "O que eu fiz (e quanto gastei):",
              "O que vou fazer da próxima vez (nova ação e atrito que vou criar):",
            ],
            answer: [
              "A recompensa fica: se a compra trazia alívio ou descanso, a nova ação precisa trazer o mesmo, gastando menos.",
              "O atrito é concreto, como tirar o cartão salvo ou desativar as notificações. \"Vou me controlar\" não é atrito.",
              "Tem prazo para conferir: em duas semanas, veja se funcionou e ajuste.",
            ],
          },
          recap: [
            "Educação financeira é escolher com consciência, em qualquer renda, sem cortar todo o lazer.",
            "Muitas compras são automáticas: gatilho, ação e recompensa.",
            "Gasto pequeno e repetido pesa (semana × 52 ÷ 12), e criar atrito funciona melhor que força de vontade.",
          ],
        },
        {
          id: "necessidades-desejos-prioridades",
          title: "Necessidades, desejos e prioridades",
          summary: "Separar o essencial do adiável, pensar antes de comprar e testar tudo num mês de tentações.",
          goals: ["Separar a parte necessária e a parte desejada de uma compra", "Usar as 5 perguntas e a regra da espera antes de comprar", "Escolher as suas prioridades e testá-las num mês de tentações"],
          sections: [
            {
              title: "Necessidade ou desejo?",
              body: [
                {
                  cards: [
                    { title: "Necessidade", text: "O que mantém o seu bem-estar, a sua segurança e a rotina funcionando: moradia, alimentação, saúde, transporte para trabalhar ou estudar, contas básicas." },
                    { title: "Desejo", text: "O que gostaríamos de ter ou fazer, mas pode esperar ou ser trocado: um modelo mais novo, uma roupa a mais, um passeio. Desejos não são vilões: dão prazer à vida e podem ser planejados." },
                  ],
                },
                "O contexto muda tudo. Um notebook é ferramenta de trabalho para quem é designer e diversão para quem só assiste a filmes. E muitas compras têm uma parte de cada.",
                { box: "exemplo", title: "O celular do Bruno", text: "O celular de Bruno quebrou, e ele recebe os pedidos do trabalho de entregador por ele. Ficou entre um modelo de R$ 1.400, que faz tudo o que o trabalho exige, e o lançamento de R$ 5.000. O celular é necessidade; os R$ 3.600 a mais, que pagam câmera e status, são desejo. Ele comprou o de R$ 1.400 e, se ainda quiser o lançamento, pode planejar essa compra depois." },
              ],
            },
            {
              title: "Antes de comprar",
              body: [
                "Para uma compra que não é essencial, faça estas cinco perguntas. Se der \"não\" em duas ou mais, vale esperar.",
                {
                  cards: [
                    { title: "Preciso?", text: "Resolve uma necessidade real?" },
                    { title: "Já tenho?", text: "Tenho algo parecido que funciona?" },
                    { title: "Cabe?", text: "Cabe no mês sem afetar o essencial?" },
                    { title: "Comparei?", text: "Pesquisei preço, frete e qualidade?" },
                    { title: "Vou querer?", text: "Ainda vou querer depois de esperar?" },
                  ],
                },
                { box: "chave", title: "A regra da espera", text: "Para compras pequenas não planejadas, espere 24 horas. Para compras maiores, anote o item numa lista de desejos e espere 30 dias. Se a vontade continuar e a compra couber no plano, ela deixa de ser impulso e passa a ser escolha." },
              ],
            },
            {
              title: "Suas prioridades",
              body: [
                "Duas pessoas com a mesma renda podem fazer escolhas muito diferentes, porque têm objetivos e valores diferentes. Saber o que é prioridade para você ajuda a dizer não, sem culpa, para o que não é.",
                "Isso vale também para as redes sociais: elas mostram momentos escolhidos, não a fatura do cartão. A melhor comparação é com o seu mês anterior, não com a vida dos outros.",
                { tool: "prioridades" },
              ],
            },
            {
              title: "Simulação: um mês de tentações",
              body: [
                "Lia tem 24 anos e trabalha como auxiliar administrativa. Ela recebe R$ 2.400 por mês. Depois de pagar o essencial (aluguel dividido, contas, mercado e transporte, que somam R$ 1.750), sobram R$ 650 livres para o mês.",
                "A meta da Lia é guardar R$ 250 neste mês para um curso que ela quer fazer. Ou seja: o saldo livre precisa terminar o mês com pelo menos R$ 250. Tome as decisões por ela e veja como cada escolha muda o fim do mês.",
                { tool: "simulacao-lia" },
                { box: "chave", title: "Lazer também é escolha consciente", text: "A simulação não premia quem gasta zero. Ir ao show ou pedir comida pode ser uma ótima decisão, desde que caiba no plano e venha de uma escolha, não de um impulso." },
              ],
            },
          ],
          activity: {
            title: "Uma compra que eu quero fazer",
            steps: ["Pense em algo que você quer comprar e que não é essencial."],
            fields: [
              "O que é e quanto custa:",
              "Qual parte é necessidade e qual parte é desejo:",
              "Em quais das 5 perguntas a resposta foi não:",
              "Minha decisão (comprar agora, esperar 24 horas ou ir para a lista de desejos por 30 dias) e por quê:",
            ],
            answer: [
              "Se a compra resolve uma necessidade, procure a opção mais simples que resolve, como fez o Bruno. O que passar disso é desejo.",
              "Dois ou mais \"não\" pedem espera: 24 horas para compras pequenas e 30 dias na lista de desejos para as maiores.",
              "Se a vontade continuar depois da espera e a compra couber no plano, ela é uma escolha, não um impulso.",
            ],
          },
          recap: [
            "Muitas compras têm uma parte necessidade e uma parte desejo: separe as duas.",
            "As 5 perguntas e a regra da espera transformam impulso em escolha.",
            "Saber as suas prioridades ajuda a dizer não sem culpa e a usar o lazer a seu favor.",
          ],
        },
      ],
      quiz: {
        sticker: { id: "mestre-do-modulo-1", min: 4 },
        questions: [
          // Padrão das perguntas: 4 opções plausíveis (as erradas são enganos comuns), sem pistas de tamanho ou de
          // "sempre/nunca", em situações e contas que só quem fez as aulas resolve com segurança. Nenhuma repete a prova final.
          { question: "Sempre que termina uma semana de provas, Gui passa na loja de jogos e compra alguma coisa \"para comemorar\". No ciclo do hábito, o que é a recompensa?", options: ["Terminar a semana de provas.", "Entrar na loja de jogos.", "O jogo que ele leva para casa.", "A sensação de prêmio depois do esforço."], answer: 3, why: "Terminar as provas é o gatilho, comprar é a ação, e a recompensa é a sensação de prêmio, não o objeto. Por isso a aula sugere trocar a ação e manter a recompensa: outra forma de comemorar, que não precise de compra." },
          { question: "Um aplicativo mostra: \"De R$ 300 por R$ 199. Só hoje!\". Quais dois recursos o próprio anúncio usa para apressar a compra?", options: ["Ancoragem e urgência.", "Efeito manada e gasto formiga.", "Viés do presente e pagamento sem dor.", "Ancoragem e efeito manada."], answer: 0, why: "\"De R$ 300\" é a âncora que faz R$ 199 parecer barato, e \"só hoje\" é o gatilho de urgência. O anúncio não diz que todo mundo está comprando (efeito manada) nem facilita o pagamento." },
          { question: "O notebook de Júlio, designer autônomo, parou de funcionar. Ele está entre um modelo de R$ 3.200, que roda os programas de trabalho, e um de R$ 5.000, mais fino e com tela maior. Como a aula classificaria essa compra?", options: ["Tudo é desejo, porque notebook não é item básico como comida.", "R$ 3.200 são necessidade, e os R$ 1.800 a mais são desejo.", "Tudo é necessidade, porque ele trabalha com o notebook.", "Depende só de ele conseguir parcelar sem juros."], answer: 1, why: "É o raciocínio do celular do Bruno: o trabalho torna o notebook uma necessidade, e o modelo de R$ 3.200 já atende. Os R$ 1.800 a mais pagam conforto e aparência, ou seja, desejo. Parcelar não muda a classificação." },
          { question: "Ana quer uma caixa de som de R$ 900. Ela já tem uma que funciona e não comparou preços, mas o valor cabe no mês. Pelas 5 perguntas e pela regra da espera, o melhor é:", options: ["Comprar agora, porque cabe no mês sem afetar o essencial.", "Esperar 24 horas e comprar amanhã se a vontade continuar.", "Comprar se achar um cupom, já que não pesquisou o preço.", "Anotar na lista de desejos e esperar 30 dias."], answer: 3, why: "\"Já tenho?\" e \"Comparei?\" deram não: com dois ou mais nãos, vale esperar. Como é uma compra maior, a regra é a lista de desejos e 30 dias. As 24 horas são para compras pequenas, e caber no mês sozinho não basta." },
          { question: "Na simulação, Lia tem R$ 650 livres e quer guardar R$ 250. Se ela for a um show de R$ 180 e pedir comida 4 vezes, a R$ 45 cada, como termina o mês?", options: ["Abaixo da meta: faltam R$ 40.", "Acima da meta: sobram R$ 470.", "Acima da meta: sobram R$ 290.", "Abaixo da meta: sobram só R$ 110."], answer: 2, why: "4 × R$ 45 = R$ 180. R$ 650 − R$ 180 − R$ 180 = R$ 290, ou seja, R$ 40 acima da meta de R$ 250. R$ 470 esquece os pedidos de comida. E o lazer cabe: foi uma escolha dentro do plano." },
        ],
      },
    },
    {
      title: "Organização financeira",
      lessons: [
        {
          id: "montando-o-orcamento",
          title: "Montando o orçamento",
          summary: "Saber quanto entra de verdade, separar os tipos de gasto e fazer a conta do mês fechar.",
          goals: ["Planejar com a renda líquida, mesmo quando ela varia", "Separar despesas fixas, variáveis e esporádicas", "Montar o orçamento e ajustar quando a conta não fecha"],
          sections: [
            {
              title: "Quanto entra de verdade",
              body: [
                "O orçamento começa pelo que entra. O valor que importa é a renda líquida: o que cai na conta depois de descontos como INSS e vale-transporte. Planejar com o salário bruto é contar com um dinheiro que nunca chega. Some também bicos, vendas, pensão ou bolsa, se entram com frequência.",
                { box: "exemplo", title: "Bruto ou líquido?", text: "Rita tem salário de R$ 2.500, mas R$ 220 são descontados em folha. A renda dela para o orçamento é R$ 2.280, não R$ 2.500." },
                { box: "atencao", title: "Renda que muda todo mês", text: "Para quem trabalha por conta, com comissão ou por aplicativo, use como base o menor valor dos últimos três meses, e não a média nem o melhor mês. O que vier a mais vai direto para uma meta ou para a reserva. Assim o mês fraco não pega você de surpresa." },
              ],
            },
            {
              title: "Para onde sai",
              body: [
                "Do lado das despesas, ajuda separar os gastos em três tipos:",
                {
                  cards: [
                    { title: "Fixas", text: "Mesmo valor (ou quase) todo mês: aluguel, internet, mensalidade, plano do celular.", tag: "Fáceis de prever" },
                    { title: "Variáveis", text: "Mudam conforme o uso: mercado, luz, água, transporte por aplicativo, lazer.", tag: "Pedem acompanhamento" },
                    { title: "Esporádicas", text: "Aparecem poucas vezes por ano: IPVA, IPTU, material escolar, presentes de fim de ano, manutenção.", tag: "As que mais surpreendem" },
                  ],
                },
                "As esporádicas são as que mais bagunçam o orçamento, porque a gente esquece delas até a hora de pagar. A saída é dividir o valor do ano por 12 e guardar um pouco todo mês: os R$ 960 de um IPVA que vence em março viram R$ 80 por mês.",
                "Para saber quanto você gasta nas variáveis, use o registro do desafio dos 7 dias, da Aula 1. Anote também o Pix, o débito e as compras no cartão no dia em que foram feitas, e não só quando a fatura chegar.",
              ],
            },
            {
              title: "O orçamento em quatro passos",
              body: [
                "Orçamento é o plano de como usar a renda do mês, decidido com calma e antes do mês começar.",
                {
                  ordered: true,
                  list: [
                    "Anote a renda líquida do mês.",
                    "Liste as despesas em três grupos: necessidades, desejos, e metas e dívidas.",
                    "Faça a conta: receitas − despesas = saldo.",
                    "Se o saldo for negativo, ajuste antes do mês começar. Se for positivo, dê um destino para ele: dinheiro sem destino vai embora no automático.",
                  ],
                },
                "Para dividir a renda, uma referência muito usada é a 50-30-20:",
                {
                  table: {
                    caption: "A divisão 50-30-20 numa renda de R$ 2.000",
                    head: ["Grupo", "Parte da renda", "Valor", "Exemplos"],
                    rows: [
                      ["Necessidades", "50%", "R$ 1.000", "Moradia, contas, mercado, transporte, saúde"],
                      ["Desejos", "30%", "R$ 600", "Lazer, delivery, assinaturas, roupas além do básico"],
                      ["Metas e dívidas", "20%", "R$ 400", "Reserva, objetivos, parcelas e dívidas"],
                    ],
                  },
                },
                "É um ponto de partida, não uma regra. Em muitas famílias brasileiras, só as necessidades já passam de 50% da renda, principalmente por causa do aluguel. Tudo bem: ajuste os percentuais à sua realidade, por exemplo 65-20-15. Só não deixe as metas zeradas: mesmo um valor pequeno todo mês cria o hábito.",
              ],
            },
            {
              title: "O orçamento do Diego",
              body: [
                "Diego, 26 anos, é auxiliar de logística e recebe R$ 2.200 líquidos. Ele montou o orçamento pela primeira vez e levou um susto:",
                {
                  table: {
                    caption: "O mês do Diego",
                    head: ["Grupo", "Despesas", "Total"],
                    rows: [
                      ["Necessidades", "Aluguel R$ 750, contas R$ 210, mercado R$ 480, transporte R$ 180, celular R$ 50", "R$ 1.670"],
                      ["Desejos", "Saídas R$ 200, delivery R$ 160, assinaturas R$ 75, academia R$ 125", "R$ 560"],
                      ["Metas e dívidas", "Parcela do celular novo R$ 150 (faltam 5 meses)", "R$ 150"],
                      ["Saldo", "R$ 2.200 − R$ 2.380", "− R$ 180"],
                    ],
                  },
                },
                "Só as necessidades somam 76% da renda. E o mês fecha no vermelho: todo mês faltavam R$ 180, que iam para o cheque especial. Veja como ele ajustou, sem cortar tudo:",
                {
                  ordered: true,
                  list: [
                    "Cancelou duas das três assinaturas: − R$ 50.",
                    "Reduziu o delivery para um pedido por semana: − R$ 100.",
                    "Trocou o plano de internet por um mais barato com a mesma velocidade: − R$ 30.",
                    "Diminuiu um pouco as saídas: − R$ 30.",
                  ],
                },
                "Total: R$ 210 a menos. O saldo passou de − R$ 180 para + R$ 30, e Diego manteve academia, saídas e um delivery por semana. Quando a parcela do celular acabar, daqui a 5 meses, os R$ 150 vão direto para a reserva, em vez de virarem uma parcela nova.",
              ],
            },
            {
              title: "Quando a conta não fecha",
              body: [
                "Se as despesas passam da renda, siga esta ordem:",
                {
                  ordered: true,
                  list: [
                    "Proteja as necessidades: moradia, comida, contas básicas, saúde e transporte vêm primeiro.",
                    "Reveja os desejos e as assinaturas, como fez o Diego.",
                    "Renegocie as despesas fixas: planos de internet e celular, tarifas do banco, seguros.",
                    "Procure aumentar a renda de forma pontual, com um bico ou a venda de algo parado.",
                  ],
                },
                { box: "atencao", title: "Crédito não fecha orçamento", text: "Cobrir a diferença com cheque especial ou cartão só empurra o problema para o mês seguinte, agora com juros. Você vai ver por que no Módulo 3." },
                "Agora é a sua vez. Monte o seu orçamento abaixo, com valores reais ou de exemplo:",
                { tool: "orcamento" },
              ],
            },
          ],
          activity: {
            title: "Meu plano de ajuste",
            steps: ["Olhe para o orçamento que você montou na ferramenta acima.", "Se sobrou dinheiro, decida o destino. Se faltou, escolha os ajustes seguindo a ordem da aula."],
            fields: [
              "Meu saldo do mês (receitas − despesas):",
              "Dois ajustes que eu posso fazer, e quanto cada um libera:",
              "Para onde vai a sobra (ou o dinheiro que os ajustes liberarem):",
            ],
            answer: [
              "Se faltou: comece pelos desejos e pelas assinaturas, depois renegocie o que é fixo. Não use crédito para fechar a conta.",
              "Se sobrou: decida o destino antes do mês começar, nem que seja pequeno: uma meta, a reserva ou um lazer escolhido.",
              "Confira se a conta usa a renda líquida e se as despesas esporádicas entraram, divididas por 12.",
            ],
          },
          recap: [
            "Planeje com a renda líquida; se ela varia, use o menor mês recente.",
            "Despesas esporádicas viram um valor por mês (÷ 12), e o 50-30-20 é ponto de partida, sem zerar as metas.",
            "Se não fecha: proteja o essencial, corte desejos, renegocie fixos e não cubra com crédito.",
          ],
        },
        {
          id: "metas-e-acompanhamento",
          title: "Metas e acompanhamento",
          summary: "Transformar prioridades em metas com valor e prazo, guardar primeiro e acompanhar sem desistir.",
          goals: ["Escrever uma meta com o quê, quanto e até quando", "Calcular quanto guardar por mês e ajustar o prazo", "Acompanhar o planejado e o realizado"],
          sections: [
            {
              title: "Meta boa tem valor e prazo",
              body: [
                "As prioridades que você escolheu na Aula 2 viram metas aqui. \"Quero viajar\" é um sonho; uma meta responde três perguntas:",
                {
                  cards: [
                    { title: "O quê?", text: "O objetivo, bem específico: um curso, uma viagem, a reserva de emergência." },
                    { title: "Quanto?", text: "O valor aproximado, pesquisado. Chute costuma sair baixo." },
                    { title: "Até quando?", text: "Um prazo possível, com mês e ano." },
                  ],
                },
                { box: "exemplo", title: "De sonho a meta", text: "\"Quero fazer um curso de inglês\" vira \"Juntar R$ 1.200 até dezembro para o curso de inglês\". Agora dá para calcular, acompanhar e saber quando chegou." },
              ],
            },
            {
              title: "Quanto guardar por mês",
              body: [
                "A conta é simples: valor da meta ÷ número de meses = quanto guardar por mês.",
                { box: "exemplo", title: "A meta do Igor", text: "Igor quer R$ 1.800 em 6 meses: seriam R$ 300 por mês. Mas o orçamento dele só tem espaço para R$ 200. Em vez de desistir, ele aumentou o prazo: 1.800 ÷ 200 = 9 meses." },
                "Se o valor não cabe no orçamento, você tem três caminhos: aumentar o prazo, diminuir o valor da meta ou abrir espaço no orçamento. O que não funciona é manter uma meta que não cabe e \"guardar o que sobrar\": quase nunca sobra.",
              ],
            },
            {
              title: "Pague-se primeiro",
              body: [
                "Pagar-se primeiro é separar a parte da meta assim que o dinheiro entra, antes de qualquer outro gasto, como se fosse uma conta a pagar.",
                {
                  list: [
                    "Programe uma transferência automática para o dia do salário.",
                    "Guarde a meta num lugar separado da conta do dia a dia, como uma conta ou \"caixinha\" só para isso.",
                    "Dê um nome para esse dinheiro: \"Curso de inglês\" é mais difícil de gastar do que \"sobra\".",
                  ],
                },
              ],
            },
            {
              title: "Acompanhar e ajustar",
              body: [
                "Uma vez por mês, compare o planejado com o realizado. A diferença não é fracasso: é informação.",
                {
                  table: {
                    caption: "O acompanhamento de março da Sol",
                    head: ["Categoria", "Planejado", "Realizado", "O que ela decidiu"],
                    rows: [
                      ["Mercado", "R$ 300", "R$ 390", "Planejou baixo demais: vai planejar R$ 360 e fazer lista antes de ir"],
                      ["Lazer", "R$ 150", "R$ 110", "Sobraram R$ 40, que foram para a meta"],
                      ["Meta da viagem", "R$ 200", "R$ 200", "Guardou no dia do salário, como combinado"],
                    ],
                  },
                },
                "Imprevistos vão acontecer. Quando a meta atrasar, ajuste o prazo ou o valor, mas não abandone o plano. Um plano realista e ajustado vale mais do que um plano perfeito abandonado em março.",
              ],
            },
          ],
          activity: {
            title: "Minha primeira meta",
            steps: ["Escolha uma das prioridades que você marcou na Aula 2 e transforme em meta."],
            fields: [
              "O quê:",
              "Quanto (valor pesquisado):",
              "Até quando (mês e ano):",
              "Quanto guardar por mês (valor ÷ meses) e se isso cabe no meu orçamento:",
              "Como vou me pagar primeiro (dia e lugar onde vou guardar):",
            ],
            answer: [
              "A meta tem as três respostas: o quê, quanto e até quando.",
              "O valor por mês cabe no orçamento. Se não couber, aumente o prazo, diminua o valor ou abra espaço no orçamento.",
              "A transferência está marcada para o dia em que o dinheiro entra, num lugar separado da conta do dia a dia.",
            ],
          },
          recap: [
            "Meta tem o quê, quanto e até quando; valor ÷ meses diz quanto guardar.",
            "Se não cabe, ajuste o prazo, o valor ou o orçamento. \"Guardar o que sobrar\" não funciona.",
            "Pague-se primeiro e compare planejado com realizado todo mês.",
          ],
        },
      ],
      quiz: {
        sticker: { id: "mestre-do-modulo-2", min: 4 },
        questions: [
          { question: "Rita tem salário de R$ 2.500, mas R$ 220 são descontados em folha. As despesas dela somam R$ 1.850. Quanto sobra de verdade no mês?", options: ["R$ 650", "R$ 870", "R$ 430", "R$ 210"], answer: 2, why: "O orçamento usa a renda líquida: R$ 2.500 − R$ 220 = R$ 2.280. R$ 2.280 − R$ 1.850 = R$ 430. R$ 650 é a conta com o salário bruto, que nunca chega inteiro na conta." },
          { question: "No orçamento do Diego, só as necessidades somam 76% da renda. O que a aula diz sobre isso?", options: ["O orçamento está errado e ele precisa se mudar logo.", "O 50-30-20 é ponto de partida; ele ajusta à realidade dele.", "Ele precisa zerar o lazer até as necessidades caírem para 50%.", "Ele pode usar o cartão para cobrir a parte acima dos 50%."], answer: 1, why: "Em muitas famílias as necessidades passam de 50%, principalmente pelo aluguel. A divisão se adapta, sem zerar as metas. Cortar todo o lazer não se sustenta, e crédito não fecha orçamento." },
          { question: "O orçamento de Rose não fecha: faltam R$ 120 todo mês. Pela ordem da aula, qual deve ser o primeiro ajuste?", options: ["Rever desejos e assinaturas e renegociar contas fixas.", "Cortar parte do mercado, que é o maior gasto variável.", "Usar o cheque especial até a renda melhorar.", "Atrasar o aluguel um mês para equilibrar."], answer: 0, why: "Primeiro se protegem as necessidades (mercado e aluguel entram aqui). Depois vêm desejos e assinaturas e a renegociação de fixos. O cheque especial só adia o problema, com juros." },
          { question: "Qual destas metas tem tudo o que a aula pede: o quê, quanto e até quando?", options: ["Juntar R$ 900 para comprar uma bicicleta para ir ao trabalho.", "Comprar uma bicicleta para ir ao trabalho até julho, sem falta.", "Guardar R$ 100 por mês, sem data para parar.", "Juntar R$ 900 até julho para a bicicleta do trabalho."], answer: 3, why: "Só a D tem objetivo (a bicicleta), valor (R$ 900) e prazo (julho). A A não tem prazo, a B não tem valor, e a C não tem objetivo nem prazo." },
          { question: "Igor quer R$ 1.800 em 6 meses, mas só cabem R$ 200 por mês no orçamento. Qual ajuste a aula sugere?", options: ["Manter os 6 meses e guardar o que der.", "Pegar um empréstimo para completar o que faltar.", "Aumentar o prazo para 9 meses.", "Desistir da meta até ganhar mais."], answer: 2, why: "1.800 ÷ 200 = 9 meses. Aumentar o prazo mantém a meta possível. \"Guardar o que der\" quase nunca dá, e empréstimo para meta é pagar juros para guardar dinheiro." },
        ],
      },
    },
    {
      title: "Crédito e dívidas",
      lessons: [
        {
          id: "credito-e-juros",
          title: "Crédito e juros",
          summary: "O que é crédito, como os juros crescem e como comparar o custo real de um empréstimo.",
          goals: ["Entender que crédito é dinheiro adiantado, não renda extra", "Ver como os juros compostos fazem uma dívida crescer", "Comparar empréstimos pelo CET"],
          sections: [
            {
              title: "Crédito não é dinheiro a mais",
              body: [
                "Crédito é usar agora um dinheiro que você vai pagar depois, conforme um contrato. Cartão de crédito, cheque especial, empréstimo, financiamento e crediário de loja são formas de crédito.",
                "Ele pode ajudar: comprar uma geladeira que quebrou, financiar um estudo, atravessar um aperto. O problema é tratar o crédito como se fosse renda. Todo real usado vai sair da sua renda dos próximos meses, quase sempre com um custo a mais: os juros.",
                { box: "chave", title: "Ponto-chave", text: "O limite do cartão ou do cheque especial não é seu dinheiro: é quanto o banco aceita adiantar. Quem usa o limite como se fosse salário está gastando a renda do futuro." },
              ],
            },
            {
              title: "Juros: o preço do dinheiro no tempo",
              body: [
                "Juros são o valor cobrado por usar um dinheiro que não é seu, ou o valor que você recebe quando empresta o seu (por exemplo, ao investir). Em quase toda dívida, os juros são compostos: cada mês, eles são calculados sobre o valor que já cresceu. São juros sobre juros.",
                {
                  table: {
                    caption: "Uma dívida de R$ 1.000 a 5% ao mês, sem nenhum pagamento",
                    head: ["Depois de", "Juros simples (só sobre os R$ 1.000)", "Juros compostos (juros sobre juros)"],
                    rows: [
                      ["1 mês", "R$ 1.050", "R$ 1.050"],
                      ["6 meses", "R$ 1.300", "R$ 1.340"],
                      ["12 meses", "R$ 1.600", "R$ 1.796"],
                      ["24 meses", "R$ 2.200", "R$ 3.225"],
                    ],
                  },
                },
                "No começo a diferença é pequena. Com o tempo, ela dispara. É por isso que uma dívida esquecida cresce tão rápido, e é a mesma força que, a seu favor, faz um investimento render (Módulo 5).",
              ],
            },
            {
              title: "Os tipos de crédito e o custo de cada um",
              body: [
                {
                  table: {
                    caption: "Do mais barato ao mais caro (em geral)",
                    head: ["Crédito", "Como funciona", "Custo"],
                    rows: [
                      ["Consignado", "A parcela é descontada direto do salário ou do benefício", "Entre os juros mais baixos, porque o risco para o banco é menor"],
                      ["Financiamento", "Para um bem específico, como carro ou casa, que fica como garantia", "Baixo a médio, mas por muitos anos"],
                      ["Empréstimo pessoal", "Valor na conta, pago em parcelas fixas", "Médio a alto"],
                      ["Cheque especial", "Limite que entra quando a conta fica negativa", "Alto: por regra, no máximo 8% ao mês"],
                      ["Rotativo do cartão", "O que fica sem pagar na fatura", "Entre os mais altos do mercado, em geral acima de 10% ao mês"],
                    ],
                  },
                },
                { box: "atencao", title: "Compare pelo CET", text: "A taxa de juros não conta tudo. O CET (Custo Efetivo Total) soma juros, tarifas, seguros e impostos, e o banco é obrigado a informar. Dois empréstimos com a mesma taxa podem ter CETs bem diferentes. Compare também o valor total que você vai pagar, e não só se a parcela cabe." },
              ],
            },
          ],
          activity: {
            title: "Meus créditos",
            steps: ["Liste os créditos que você usa ou já usou. Se não usa nenhum, pense em alguém da família ou num exemplo."],
            fields: [
              "Quais tipos de crédito eu uso (cartão, cheque especial, crediário, empréstimo...):",
              "Qual deles tem os juros mais altos:",
              "Uma situação em que o crédito me ajudou e uma em que ele me atrapalhou:",
            ],
            answer: "Repare se o crédito mais usado é também o mais caro, como o rotativo do cartão ou o cheque especial. É o mais comum, e é por onde vale começar a mudar.",
          },
          recap: [
            "Crédito é renda do futuro usada agora, quase sempre com juros.",
            "Juros compostos são juros sobre juros: a dívida cresce cada vez mais rápido.",
            "Compare empréstimos pelo CET e pelo valor total pago, não só pela parcela.",
          ],
        },
        {
          id: "cartao-de-credito",
          title: "Cartão de crédito sem susto",
          summary: "Fatura, pagamento mínimo e parcelas que se acumulam: como usar o cartão a seu favor.",
          goals: ["Entender fechamento, vencimento e o melhor dia de compra", "Saber o que acontece quando se paga só o mínimo", "Enxergar o peso das parcelas somadas nos próximos meses"],
          sections: [
            {
              title: "Como a fatura funciona",
              body: [
                "Tudo o que você compra no cartão durante o mês entra numa fatura. Ela tem duas datas:",
                {
                  cards: [
                    { title: "Fechamento", text: "Até esse dia, as compras entram na fatura atual. Depois dele, vão para a próxima." },
                    { title: "Vencimento", text: "O dia de pagar. Costuma ser cerca de 7 a 10 dias depois do fechamento." },
                  ],
                },
                { box: "exemplo", title: "O melhor dia de compra", text: "A fatura de Leo fecha no dia 5 e vence no dia 15. Uma compra no dia 6 só entra na próxima fatura, que vence no dia 15 do mês seguinte: quase 40 dias para pagar. Uma compra no dia 4 vence já no dia 15, em 11 dias." },
              ],
            },
            {
              title: "Pagar só o mínimo",
              body: [
                "A fatura mostra um pagamento mínimo, bem menor que o total. Pagar só o mínimo não é ficar em dia: o que sobra entra no crédito rotativo, um dos juros mais caros do mercado.",
                { box: "exemplo", title: "A fatura da Ana", text: "A fatura de Ana veio de R$ 1.000 e ela pagou o mínimo, R$ 150. Os R$ 850 restantes entram no rotativo e, com juros de cerca de 13% ao mês, viram mais de R$ 960 na fatura seguinte, antes de qualquer compra nova." },
                "Pela regra atual, o rotativo só pode ser usado até a fatura seguinte. Depois disso, o banco precisa oferecer o parcelamento do saldo, também com juros. Desde 2024, os juros e encargos do rotativo e do parcelamento da fatura não podem passar do valor da dívida original, mas mesmo assim uma dívida de R$ 850 pode chegar a R$ 1.700.",
                { box: "atencao", title: "Se não der para pagar tudo", text: "Pague o máximo que puder, não só o mínimo, e pare de usar o cartão até organizar o orçamento. Se a fatura não cabe de jeito nenhum, procure o banco para negociar antes do vencimento: o parcelamento costuma sair mais barato que o rotativo." },
              ],
            },
            {
              title: "Parcelas que se acumulam",
              body: [
                "\"Sem juros\" não quer dizer \"sem custo\". Cada parcela ocupa um pedaço da renda dos próximos meses. Sozinha, parece leve; somadas, as parcelas deixam pouco espaço para o resto.",
                { box: "exemplo", title: "As parcelas da Júlia", text: "Júlia tem três parcelas: R$ 120 (faltam 2 meses), R$ 80 (faltam 5) e R$ 150 (faltam 10). Hoje ela paga R$ 350 por mês. No terceiro mês, a primeira acaba e sobram R$ 230. Só no décimo primeiro mês a renda fica livre de parcelas." },
                "Antes de parcelar, pergunte: somando com o que já tenho, quanto fica comprometido em cada um dos próximos meses? Teste na linha do tempo abaixo. A renda é a do Diego, R$ 2.200, e a linha de alerta é 20% da renda, a parte de metas e dívidas da divisão 50-30-20.",
                { tool: "parcelas" },
              ],
            },
          ],
          activity: {
            title: "O raio-x do meu cartão",
            steps: ["Abra a fatura do seu cartão (ou use um exemplo) e responda."],
            fields: [
              "Dia de fechamento, dia de vencimento e o meu melhor dia de compra:",
              "Quantas parcelas eu tenho e quanto elas somam por mês:",
              "Em que mês a última parcela termina:",
              "Uma regra que vou seguir no cartão daqui para a frente:",
            ],
            answer: [
              "O melhor dia de compra é o dia seguinte ao fechamento.",
              "Uma boa regra é simples e concreta: \"pago sempre o total da fatura\", \"não faço parcela nova enquanto tiver três ativas\" ou \"anoto cada compra no dia\".",
              "Se as parcelas somadas passam de 20% da renda, segure as novas até algumas acabarem.",
            ],
          },
          recap: [
            "Comprar logo depois do fechamento dá mais prazo para pagar.",
            "Pagar só o mínimo joga o resto no rotativo, um dos juros mais altos que existem.",
            "Parcelas somadas ocupam a renda futura: olhe o mês a mês antes de parcelar.",
          ],
        },
        {
          id: "saindo-das-dividas",
          title: "Saindo das dívidas",
          summary: "Organizar as dívidas, decidir o que pagar primeiro, negociar e fugir dos golpes.",
          goals: ["Montar a lista das dívidas", "Decidir a ordem de pagamento", "Negociar com segurança e reconhecer golpes"],
          sections: [
            {
              title: "Primeiro, a lista",
              body: [
                "Dívida que não se olha cresce. O primeiro passo é colocar todas no papel, com cinco informações: com quem é, quanto falta, os juros ao mês, o valor da parcela e se está em dia ou atrasada.",
                {
                  table: {
                    caption: "As dívidas do Wesley (renda de R$ 2.000)",
                    head: ["Dívida", "Quanto falta", "Juros", "Situação"],
                    rows: [
                      ["Rotativo do cartão", "R$ 1.200", "cerca de 13% ao mês", "Pagando o mínimo"],
                      ["Cheque especial", "R$ 400", "8% ao mês", "Conta negativa há 2 meses"],
                      ["Conta de luz", "R$ 180", "Multa e juros de atraso", "Atrasada, com aviso de corte"],
                      ["Crediário da loja", "4 × R$ 90", "Sem juros", "Em dia"],
                    ],
                  },
                },
                "Só de juros, o rotativo custa a Wesley cerca de R$ 156 por mês (13% de R$ 1.200), e o cheque especial mais R$ 32. É dinheiro que não diminui a dívida.",
              ],
            },
            {
              title: "A ordem de pagamento",
              body: [
                {
                  ordered: true,
                  list: [
                    "Primeiro, as contas essenciais com risco de corte ou despejo: luz, água, aluguel. Sem elas, a vida para.",
                    "Depois, as dívidas de juros mais altos, como rotativo e cheque especial. Cada mês delas custa caro.",
                    "Por último, as de juros baixos ou sem juros que estão em dia, como o crediário do Wesley: basta mantê-las em dia.",
                  ],
                },
                "Uma estratégia possível é trocar uma dívida cara por uma mais barata: por exemplo, um empréstimo pessoal ou consignado a 4% ao mês para quitar o rotativo de 13%. Só funciona com uma condição: parar de usar o cartão até o orçamento estar organizado. Senão, em poucos meses a pessoa tem as duas dívidas.",
              ],
            },
            {
              title: "Negociar com segurança",
              body: [
                {
                  list: [
                    "Procure o credor pelos canais oficiais: o aplicativo, o site ou a agência. Mutirões de renegociação organizados por órgãos oficiais também costumam ter boas condições.",
                    "Antes de aceitar, pergunte o CET e o valor total que vai pagar, não só a parcela.",
                    "Só aceite uma parcela que caiba no orçamento. Um acordo quebrado costuma piorar a dívida.",
                    "Peça tudo por escrito e guarde os comprovantes.",
                  ],
                },
                { box: "atencao", title: "Golpes comuns", text: "Ninguém do banco pede senha, código recebido por SMS ou que você faça um Pix para \"cancelar uma compra\". Se receber uma ligação assim, desligue e ligue você mesmo para o número que está no verso do cartão ou no aplicativo. Desconfie também de quem cobra para \"limpar o seu nome\": a negociação é feita direto com o credor." },
                "Se as dívidas já passaram do que é possível pagar sem faltar o básico, a lei do superendividamento permite uma renegociação conjunta de todas elas. O Procon e a Defensoria Pública da sua cidade orientam de graça.",
              ],
            },
          ],
          activity: {
            title: "Meu plano para as dívidas",
            steps: ["Se você não tem dívidas, use as do Wesley e monte o plano dele."],
            fields: [
              "A lista das dívidas (com quem, quanto falta, juros e situação):",
              "A ordem em que vou pagar e por quê:",
              "Uma dívida que vale negociar e o que vou perguntar antes de aceitar:",
            ],
            answer: [
              "1º, a conta de luz (R$ 180), pelo risco de corte.",
              "2º, o rotativo (13% ao mês): negociar o parcelamento com o banco ou trocar por um crédito mais barato, parando de usar o cartão.",
              "3º, o cheque especial (8% ao mês).",
              "O crediário está em dia e sem juros: basta continuar pagando.",
              "Em qualquer negociação: perguntar o CET e o valor total, e aceitar só parcela que cabe no orçamento.",
            ],
          },
          recap: [
            "Coloque todas as dívidas no papel: com quem, quanto, juros e situação.",
            "Primeiro as essenciais com risco de corte, depois as de juros mais altos.",
            "Negocie pelos canais oficiais, olhe o CET e nunca passe senha ou código.",
          ],
        },
      ],
      quiz: {
        sticker: { id: "mestre-do-modulo-3", min: 5 },
        questions: [
          { question: "Maria tem renda de R$ 1.800 e um limite de R$ 3.000 no cartão. O que a aula diz sobre esse limite?", options: ["É quanto ela pode gastar por mês com segurança.", "É crédito: o que ela usar vai sair da renda dos próximos meses.", "Pode servir de reserva de emergência, já que está sempre disponível.", "Usar o limite todo todo mês ajuda a aumentá-lo no futuro."], answer: 1, why: "O limite é quanto o banco aceita adiantar, não dinheiro dela. Tratar o limite como renda ou como reserva é gastar o futuro, quase sempre com juros." },
          { question: "Bruno precisa de R$ 2.000. O banco A oferece 12 × R$ 230. O banco B anuncia \"a menor parcela\": 18 × R$ 175. O que ele deve concluir?", options: ["O B é melhor, porque a parcela menor cabe mais fácil no orçamento.", "Os dois custam parecido, porque a diferença de parcela é só R$ 55.", "O B sai R$ 390 mais caro; compare o CET e o total pago.", "O A é pior, porque pagar mais por mês aperta o orçamento à toa."], answer: 2, why: "No A ele paga R$ 2.760 no total; no B, R$ 3.150. A parcela menor veio de um prazo maior. A aula manda comparar o CET e o valor total, não só se a parcela cabe." },
          { question: "A fatura de Ana veio de R$ 1.000 e ela pagou o mínimo, R$ 150. O que acontece com os R$ 850 restantes?", options: ["Passam para a próxima fatura sem custo, se ela pagar em dia.", "São parcelados pelo banco sem juros adicionais.", "Ficam bloqueados no limite até ela quitar, sem juros.", "Entram no rotativo, com juros entre os mais altos do mercado."], answer: 3, why: "O que fica sem pagar entra no rotativo, com juros em geral acima de 10% ao mês. Na fatura seguinte, os R$ 850 já passam de R$ 960, antes de qualquer compra nova." },
          { question: "A fatura de Leo fecha no dia 5 e vence no dia 15. Para ter o maior prazo para pagar uma compra, em que dia ele deveria comprar?", options: ["No dia 4.", "No dia 6.", "No dia 14.", "No dia 15."], answer: 1, why: "No dia 6 a fatura já fechou: a compra vai para a próxima, que vence no dia 15 do mês seguinte, quase 40 dias depois. No dia 4 ela ainda entra na fatura que vence em 11 dias." },
          { question: "Wesley tem rotativo (13% ao mês), cheque especial (8% ao mês), conta de luz atrasada com aviso de corte e um crediário sem juros em dia. O que ele deve resolver primeiro?", options: ["O rotativo do cartão, que tem os juros mais altos.", "O cheque especial, para a conta parar de ficar negativa.", "A conta de luz, pelo risco de corte.", "O crediário, para não sujar o nome."], answer: 2, why: "Primeiro vêm as contas essenciais com risco de corte. Depois, as de juros mais altos, começando pelo rotativo. O crediário está em dia e sem juros: basta continuar pagando." },
          { question: "Wesley conseguiu um empréstimo a 4% ao mês para quitar o rotativo de 13%. O que a aula diz que é indispensável para isso dar certo?", options: ["Pegar um valor maior que a dívida, para sobrar um pouco.", "Escolher o prazo mais longo, para a parcela ficar mínima.", "Continuar pagando o mínimo do cartão por segurança.", "Parar de usar o cartão até organizar o orçamento."], answer: 3, why: "Trocar dívida cara por barata só funciona se a cara não voltar. Se ele continuar usando o cartão, em poucos meses terá o empréstimo e um rotativo novo. Prazo longo demais aumenta o total pago." },
        ],
      },
    },
    {
      title: "Consumo consciente",
      lessons: [
        {
          id: "comprar-com-consciencia",
          title: "Quanto custa de verdade",
          summary: "Custo por uso, custo de ter, preço por unidade, frete e as promoções que não são promoção.",
          goals: ["Calcular o custo por uso e o custo de ter um produto", "Comparar pelo preço por unidade e pelo preço final, com frete", "Decidir entre à vista e parcelado e reconhecer desconto falso"],
          sections: [
            {
              title: "Custo por uso",
              body: [
                "Na Aula 2 você viu como separar necessidade e desejo. Aqui o foco é outro: quando a compra é planejada, como saber se ela vale o que custa? Uma boa conta é o custo por uso: o preço dividido pelo número de vezes que você vai usar.",
                {
                  table: {
                    caption: "Os tênis da Carla",
                    head: ["Tênis", "Preço", "Usos até gastar", "Custo por uso"],
                    rows: [
                      ["Mais barato", "R$ 120", "cerca de 80", "R$ 1,50"],
                      ["Mais resistente", "R$ 300", "cerca de 300", "R$ 1,00"],
                    ],
                  },
                },
                "O mesmo vale ao contrário: uma blusa de R$ 80 \"com 50% de desconto\" que Carla usaria só 4 vezes custa R$ 20 por uso. O desconto não muda o fato de que ela quase não seria usada.",
                {
                  check: {
                    question: "Uma furadeira de R$ 250 seria usada umas 5 vezes por ano. Um vizinho aluga uma por R$ 20 o dia. Pelo custo por uso, o que faz mais sentido no primeiro ano?",
                    options: ["Comprar, porque a furadeira fica para sempre.", "Alugar: 5 dias custam R$ 100, menos da metade do preço.", "Comprar, porque R$ 250 é um valor baixo para uma ferramenta."],
                    answer: 1,
                    why: "Comprando, o primeiro ano sai a R$ 50 por uso. Alugando, R$ 20 por uso, e o dinheiro fica livre. Comprar passa a valer a pena se o uso aumentar bastante.",
                  },
                },
              ],
            },
            {
              title: "O custo de ter",
              body: [
                "Muitos produtos continuam custando depois da compra: acessórios, manutenção, assinatura, energia, seguro. Antes de decidir, some tudo o que vem junto.",
                { box: "exemplo", title: "O videogame do Nando", text: "O console custa R$ 2.500. Nando compra uns 4 jogos por ano, a R$ 250 cada, e precisa da assinatura online de R$ 40 por mês para jogar com os amigos. No primeiro ano, o videogame custa R$ 2.500 + R$ 1.000 + R$ 480 = R$ 3.980, e a partir do segundo, R$ 1.480 por ano." },
                "Com carro é ainda mais forte: além da parcela, entram combustível, seguro, IPVA, licenciamento, manutenção e estacionamento.",
              ],
            },
            {
              title: "Preço por unidade e preço final",
              body: [
                "Embalagens diferentes escondem o preço real. O jeito de comparar é dividir o preço pela quantidade: quanto sai o quilo, o litro ou a unidade. Nos supermercados, a etiqueta da prateleira costuma mostrar esse valor em letras pequenas.",
                {
                  table: {
                    caption: "O sabão da Patrícia",
                    head: ["Embalagem", "Preço", "Preço por litro"],
                    rows: [
                      ["1 litro", "R$ 12,00", "R$ 12,00"],
                      ["3 litros", "R$ 30,00", "R$ 10,00"],
                    ],
                  },
                },
                "A embalagem maior só compensa se você vai usar tudo antes de estragar ou vencer. E, na internet, compare sempre o preço final, com frete e taxas: o produto mais barato pode sair mais caro quando chega na sua casa.",
                { box: "atencao", title: "A embalagem que encolhe", text: "Às vezes o preço fica igual e a quantidade diminui. Um biscoito que tinha 200 g passa a ter 160 g pelos mesmos R$ 5: o preço a cada 100 g sobe de R$ 2,50 para cerca de R$ 3,13, uma alta de 25%. Olhe o peso, não só o preço." },
                "Teste no comparador abaixo. Ele faz a conta do preço por quilo, litro ou unidade, já com o frete.",
                { tool: "comparador" },
              ],
            },
            {
              title: "À vista ou parcelado?",
              body: [
                "\"Em 10 vezes sem juros\" parece de graça. Mas, se a loja dá desconto para quem paga à vista, o parcelado custa mais: a diferença é o juro escondido.",
                { box: "exemplo", title: "A geladeira da Vitória", text: "A geladeira custa R$ 3.000 em 10 × R$ 300 ou R$ 2.700 à vista. Parcelando, Vitória paga R$ 300 a mais. Ela já tinha guardado o dinheiro para essa compra, separado da reserva de emergência, então pagar à vista foi o melhor negócio." },
                "Se não há desconto à vista e as parcelas cabem no orçamento, parcelar sem juros pode fazer sentido. E, se a pessoa não tem o dinheiro, juntar antes de comprar costuma sair mais barato que parcelar com juros.",
              ],
            },
            {
              title: "Desconto falso e loja falsa",
              body: [
                "Em datas como a Black Friday, algumas lojas aumentam o preço semanas antes para depois anunciar um \"desconto\". O desconto real se mede pelo preço de antes: acompanhe o histórico em sites comparadores e faça a lista do que você precisa antes da data.",
                { box: "atencao", title: "Loja falsa", text: "Golpistas criam sites e perfis bonitos com preço bem abaixo de todos os outros, quase sempre pedindo Pix e com \"últimas unidades\". Antes de uma compra grande, confira CNPJ, endereço e a reputação da loja, por exemplo no consumidor.gov.br, e prefira pagar por meios que permitem contestar, como cartão ou boleto de empresa conhecida." },
              ],
            },
          ],
          activity: {
            title: "O custo de verdade",
            steps: ["Escolha uma compra que você fez ou quer fazer e faça as contas."],
            fields: [
              "O produto, o preço e quantas vezes vou usar (o custo por uso):",
              "Os custos que vêm depois da compra:",
              "O preço final em outra loja ou embalagem, com o frete:",
              "Depois das contas, essa compra vale a pena? Por quê?",
            ],
            answer: [
              "Não existe resposta única: o objetivo é decidir com os números na mão.",
              "Custo por uso alto não proíbe a compra, mas mostra que ela é um desejo, e desejos entram nos 30% do orçamento, não no lugar das metas.",
              "Na comparação, use sempre o preço final, com frete, dividido pela mesma unidade.",
            ],
          },
          recap: [
            "Custo por uso é o preço dividido pelas vezes que você vai usar; some também o custo de ter.",
            "Compare pelo preço por unidade e pelo preço final, com frete.",
            "Com desconto à vista, o parcelado \"sem juros\" custa mais; e desconto real se mede pelo preço de antes.",
          ],
        },
        {
          id: "direitos-do-consumidor",
          title: "Seus direitos de consumidor",
          summary: "O que o Código de Defesa do Consumidor garante, o que ele proíbe e onde reclamar.",
          goals: ["Conhecer o direito de arrependimento e os prazos para defeito", "Reconhecer cobrança indevida e venda casada", "Reclamar no lugar certo, com as provas guardadas"],
          sections: [
            {
              title: "O que a lei garante",
              body: [
                "O Código de Defesa do Consumidor protege quem compra. Conhecer os pontos principais evita prejuízo e discussão no balcão.",
                {
                  table: {
                    caption: "Situações comuns",
                    head: ["Situação", "O que a lei diz"],
                    rows: [
                      ["Compra pela internet, telefone ou fora da loja", "Você tem 7 dias para desistir, sem precisar explicar, contados do recebimento. O dinheiro volta todo, com o frete."],
                      ["Produto com defeito", "Você tem 30 dias (não duráveis, como alimentos) ou 90 dias (duráveis, como eletrodomésticos) para reclamar. Se o conserto não sair em 30 dias, você escolhe: troca, dinheiro de volta ou desconto no preço."],
                      ["Troca por tamanho, cor ou gosto, em loja física", "A lei não obriga. Vale o que a loja prometeu, então pergunte antes e peça por escrito."],
                      ["Preço da etiqueta diferente do caixa", "Você paga o menor preço."],
                    ],
                  },
                },
              ],
            },
            {
              title: "Cobrança indevida e venda casada",
              body: [
                "Quem paga uma cobrança indevida tem direito a receber de volta o dobro do que pagou a mais, com correção, a não ser que a empresa prove que foi um engano justificável. Por isso vale conferir a fatura e o extrato todo mês.",
                "A lei também proíbe a venda casada: condicionar um produto à compra de outro. Exigir um seguro para liberar o empréstimo ou dizer que a garantia estendida é obrigatória são exemplos. Lembra do CET do Módulo 3? Seguro embutido sem você pedir é justamente o que encarece um crédito.",
              ],
            },
            {
              title: "Onde reclamar",
              body: [
                {
                  ordered: true,
                  list: [
                    "Primeiro, o atendimento da própria loja. Anote o número do protocolo, a data e o nome de quem atendeu.",
                    "Se não resolver, registre a reclamação no consumidor.gov.br, o site oficial em que a empresa precisa responder.",
                    "Ainda sem solução, procure o Procon da sua cidade. Em casos maiores, o Juizado Especial Cível atende sem advogado para valores de até 20 salários mínimos.",
                  ],
                },
                "Guarde sempre a nota fiscal, o comprovante de pagamento e as conversas com a loja. Sem prova, fica difícil exigir o direito.",
              ],
            },
          ],
          activity: {
            title: "Meus direitos na prática",
            steps: ["Pense numa compra que deu problema, sua ou de alguém próximo, ou numa compra que você vai fazer."],
            fields: [
              "O que aconteceu (ou pode acontecer):",
              "O que a lei garante nesse caso e qual é o prazo:",
              "Onde eu reclamaria primeiro e que provas eu tenho:",
            ],
            answer: [
              "Veja primeiro onde a compra foi feita: fora da loja vale o arrependimento de 7 dias; na loja física, só defeito ou o que a loja prometeu.",
              "Defeito: conte o prazo (30 ou 90 dias) e lembre que o conserto tem 30 dias para sair.",
              "Sem nota fiscal, comprovante e conversas guardadas, o direito fica difícil de exigir.",
            ],
          },
          recap: [
            "Compra fora da loja tem 7 dias de arrependimento; defeito tem 30 ou 90 dias; troca por gosto na loja física depende da loja.",
            "Cobrança indevida volta em dobro, e venda casada é proibida.",
            "Reclame na loja, depois no consumidor.gov.br e no Procon, sempre com as provas guardadas.",
          ],
        },
      ],
      quiz: {
        sticker: { id: "mestre-do-modulo-4", min: 4 },
        questions: [
          { question: "O console de Nando custa R$ 2.500. Ele compra 4 jogos por ano a R$ 250 e paga uma assinatura online de R$ 40 por mês. Quanto o videogame custa no primeiro ano?", options: ["R$ 2.500", "R$ 3.500", "R$ 2.980", "R$ 3.980"], answer: 3, why: "R$ 2.500 do console + R$ 1.000 em jogos + R$ 480 de assinatura (12 × R$ 40) = R$ 3.980. Olhar só a etiqueta esconde o custo de ter o produto." },
          { question: "Um biscoito tinha 200 g e passou a ter 160 g, pelos mesmos R$ 5. O que aconteceu com o preço?", options: ["Não mudou, porque o pacote continua custando R$ 5.", "Subiu 20%, a mesma redução que teve o peso.", "Subiu 25%: de R$ 2,50 para cerca de R$ 3,13 a cada 100 g.", "Caiu, porque o pacote menor custa menos para fabricar."], answer: 2, why: "R$ 5 ÷ 2 = R$ 2,50 a cada 100 g antes; R$ 5 ÷ 1,6 ≈ R$ 3,13 depois. O peso caiu 20%, mas o preço por grama subiu 25%. Por isso vale olhar o peso, não só o preço." },
          { question: "A geladeira custa R$ 3.000 em 10 × R$ 300 sem juros, ou R$ 2.700 à vista. Vitória já tem os R$ 2.700 guardados, fora da reserva. Qual é a melhor escolha?", options: ["Pagar à vista: o parcelado custa R$ 300 a mais.", "Parcelar, porque sem juros o preço final é o mesmo.", "Parcelar e deixar os R$ 2.700 rendendo para cobrir a diferença.", "Tanto faz, já que as parcelas caberiam no orçamento dela."], answer: 0, why: "Com desconto à vista, o \"sem juros\" tem juros escondidos: R$ 300. Deixar o dinheiro rendendo não cobre isso, porque o saldo cai R$ 300 a cada mês e rende bem menos que 10% no período." },
          { question: "A máquina de lavar de Sílvio parou com 2 meses de uso. Ele mandou para a assistência há 30 dias e ainda não consertaram. O que ele pode fazer?", options: ["Esperar o conserto, porque a lei não define prazo.", "Escolher entre troca, dinheiro de volta ou desconto no preço.", "Nada, porque a garantia legal é de só 30 dias.", "Pedir só um novo conserto, já que a troca não é prevista."], answer: 1, why: "Máquina de lavar é durável: são 90 dias para reclamar do defeito. Se o conserto não sai em 30 dias, o consumidor escolhe entre troca, dinheiro de volta ou abatimento." },
          { question: "Caio comprou uma camiseta numa loja física. Ela não tem defeito, mas ele não gostou da cor. O que diz a lei?", options: ["Ele tem 7 dias para trocar, como em qualquer compra.", "Ele tem 30 dias para trocar, por ser um produto não durável.", "A loja é obrigada a trocar se ele apresentar a nota fiscal.", "A troca não é obrigatória: vale o que a loja prometeu."], answer: 3, why: "Os 7 dias valem para compras fora da loja, e os 30 ou 90 dias, para defeitos. Troca por gosto em loja física depende do que a loja prometeu, por isso vale perguntar antes." },
        ],
      },
    },
    {
      title: "Poupança e investimentos",
      lessons: [
        {
          id: "reserva-de-emergencia",
          title: "Reserva de emergência",
          summary: "O que é uma emergência, quanto guardar e onde deixar esse dinheiro.",
          goals: ["Separar emergência de gasto previsível", "Calcular o tamanho da sua reserva", "Saber o que procurar num lugar para guardar a reserva"],
          sections: [
            {
              title: "O que é uma emergência",
              body: [
                "Emergência é um gasto necessário que você não tinha como prever: a moto de trabalho que quebrou, um remédio urgente, a renda que parou por um tempo. A reserva existe para isso não virar dívida no cartão ou no cheque especial.",
                "Promoção não é emergência. Gasto que se repete todo ano também não: IPVA e material escolar são despesas esporádicas, que entram no orçamento divididas por mês (Aula 3). E a viagem com data marcada é uma meta, com poupança própria.",
              ],
            },
            {
              title: "Quanto guardar",
              body: [
                "A referência mais usada é ter de 3 a 6 meses das suas despesas essenciais. Quem tem renda variável, trabalha por conta própria ou sustenta outras pessoas deve mirar mais perto de 6 meses, ou até mais.",
                { box: "exemplo", title: "A reserva do Diego", text: "No orçamento da Aula 3, as despesas essenciais de Diego (moradia, contas, mercado e transporte) somam R$ 1.620. A reserva dele fica entre R$ 4.860 (3 meses) e R$ 9.720 (6 meses). A conta usa as despesas essenciais, não o salário." },
                "Parece muito, e é. Por isso vale começar com um primeiro degrau: R$ 500, R$ 1.000 ou um mês de despesas. Guardando R$ 150 por mês, Diego chega a um mês de despesas em 11 meses, e cada degrau já evita uma dívida.",
                { box: "pratica", title: "Usou, reponha", text: "Usar a reserva numa emergência é exatamente o que ela deve fazer. Depois, volte a guardar até chegar ao valor de antes." },
              ],
            },
            {
              title: "Onde guardar",
              body: [
                "A reserva precisa de duas coisas antes do rendimento:",
                {
                  cards: [
                    { title: "Segurança", text: "O risco de perder dinheiro deve ser muito baixo. Nada de ações, criptomoedas ou aplicações que você não entende." },
                    { title: "Liquidez", text: "Você precisa conseguir resgatar rápido, no mesmo dia ou no seguinte, sem multa e sem perder rendimento." },
                  ],
                },
                "Opções comuns são a poupança, CDBs ou contas remuneradas com liquidez diária de bancos cobertos pelo FGC, e o Tesouro Selic. Elas rendem diferente, mas todas atendem às duas regras. Deixe a reserva separada da conta do dia a dia, para não gastar sem perceber.",
              ],
            },
          ],
          activity: {
            title: "O tamanho da minha reserva",
            steps: ["Use as despesas essenciais do seu orçamento da Aula 3. Se não tiver, use as do Diego."],
            fields: [
              "Minhas despesas essenciais por mês (R$):",
              "Minha reserva de 3 meses e de 6 meses (R$):",
              "Meu primeiro degrau e quanto vou guardar por mês para chegar nele:",
              "Onde vou guardar e por quê:",
            ],
            answer: [
              "Reserva: as despesas essenciais × 3 e × 6, nunca o salário.",
              "Primeiro degrau: valor ÷ quanto dá para guardar por mês. R$ 1.000 com R$ 100 por mês levam 10 meses.",
              "Lugar: seguro, com resgate rápido e separado da conta do dia a dia.",
            ],
          },
          recap: [
            "Emergência é gasto necessário e imprevisto; despesa que se repete todo ano vai no orçamento.",
            "A reserva vai de 3 a 6 meses das despesas essenciais; comece por um primeiro degrau.",
            "Guarde em algo seguro e com resgate rápido, separado da conta do dia a dia.",
          ],
        },
        {
          id: "poupar-e-investir",
          title: "Investir e montar o seu plano",
          summary: "Por que dinheiro parado perde valor, como os juros compostos ajudam, o que olhar antes de investir e em que ordem fazer as coisas.",
          goals: ["Entender a inflação e o rendimento real", "Avaliar rentabilidade, liquidez e risco e reconhecer golpes", "Montar o seu plano na ordem certa"],
          sections: [
            {
              title: "A inflação come o dinheiro parado",
              body: [
                "Inflação é o aumento geral dos preços. Com inflação de 5% ao ano, o que custa R$ 100 hoje passa a custar R$ 105. Quem guarda R$ 1.000 na gaveta continua com R$ 1.000, mas eles compram o que antes custava cerca de R$ 952.",
                "Poupar é separar dinheiro. Investir é aplicar esse dinheiro para ele render, aceitando regras, prazos e algum risco. Poupar vem primeiro; investir faz o dinheiro poupado não perder para a inflação.",
                { box: "chave", title: "Rendimento real", text: "O que importa é quanto o investimento rende acima da inflação. Se ele rendeu 6% no ano e a inflação foi de 5%, o ganho real foi de cerca de 1%. Se rendeu 4%, você perdeu poder de compra, mesmo com o saldo maior." },
              ],
            },
            {
              title: "Juros compostos a seu favor",
              body: [
                "No Módulo 3, os juros sobre juros faziam a dívida crescer. Investindo, a mesma força trabalha para você: o rendimento de cada mês também passa a render.",
                { box: "exemplo", title: "R$ 200 por mês durante 10 anos", text: "Guardando R$ 200 por mês, a pessoa deposita R$ 24.000 em 10 anos. Com rendimento de 10% ao ano, chega a cerca de R$ 40.000: uns R$ 16.000 vieram dos juros. Com inflação de 4% ao ano, esses R$ 40.000 valem uns R$ 27.000 em dinheiro de hoje, ainda bem acima do que foi depositado." },
                "O que mais pesa é o tempo. Teste no simulador: mude os anos e veja quanto dos juros aparece no fim.",
                { tool: "juros-compostos" },
              ],
            },
            {
              title: "Rentabilidade, liquidez e risco",
              body: [
                {
                  cards: [
                    { title: "Rentabilidade", text: "Quanto o investimento rende. Olhe o rendimento depois de taxas e Imposto de Renda." },
                    { title: "Liquidez", text: "Em quanto tempo o dinheiro volta para a sua conta quando você resgata." },
                    { title: "Risco", text: "A chance de o resultado ser diferente do esperado, inclusive com perda." },
                  ],
                },
                "Nenhum investimento tem o máximo dos três. Em geral, quem quer mais rendimento aceita mais risco ou menos liquidez. Por isso a escolha depende do objetivo e do prazo: para metas de até um ano, segurança e liquidez pesam mais; para metas de muitos anos, dá para buscar mais rendimento.",
                {
                  table: {
                    caption: "Alguns investimentos comuns",
                    head: ["Investimento", "Como funciona", "Proteção e risco"],
                    rows: [
                      ["Poupança", "Rende menos que boa parte da renda fixa; isenta de Imposto de Renda", "Coberta pelo FGC"],
                      ["CDB", "Você empresta ao banco; há opções com liquidez diária", "Coberto pelo FGC até R$ 250 mil por CPF em cada instituição"],
                      ["Tesouro Selic", "Você empresta ao governo federal; resgate rápido", "Garantido pelo Tesouro Nacional, risco muito baixo"],
                      ["Ações e fundos de ações", "Você vira sócio de empresas; o valor sobe e desce", "Sem garantia: risco alto, para prazos longos"],
                    ],
                  },
                },
              ],
            },
            {
              title: "Promessa boa demais",
              body: [
                {
                  list: [
                    "Rendimento garantido muito acima do mercado, como \"1% ao dia\" ou \"dobre em 3 meses\".",
                    "Pressão para decidir rápido e pedido de Pix para pessoa física.",
                    "Ganho que depende de trazer mais gente: é pirâmide, e os primeiros a receber pagam com o dinheiro dos novos.",
                  ],
                },
                { box: "atencao", title: "Antes de investir", text: "Confira se a empresa é autorizada pelo Banco Central ou pela CVM, nos sites oficiais de cada um. Pirâmides costumam pagar direitinho no começo, e é assim que convencem mais gente. Não invista em nada que você não consegue explicar." },
              ],
            },
            {
              title: "A ordem do seu plano",
              body: [
                "Você já tem as peças: o diagnóstico da Aula 1, o orçamento da Aula 3, as metas da Aula 4 e a lista de dívidas da Aula 7. Falta a ordem:",
                {
                  ordered: true,
                  list: [
                    "Orçamento no azul: as despesas cabem na renda.",
                    "Um primeiro degrau da reserva, para o próximo imprevisto não virar dívida.",
                    "Sair das dívidas caras, como rotativo e cheque especial.",
                    "Completar a reserva de emergência.",
                    "Investir para as metas, de acordo com o prazo de cada uma.",
                  ],
                },
                "Investir antes de quitar uma dívida cara não compensa: o rotativo cobra mais de 10% ao mês, e nenhum investimento seguro rende perto disso.",
                {
                  check: {
                    question: "Marcos tem o orçamento no azul, nenhuma dívida e nenhuma reserva. Recebeu R$ 1.000 a mais este mês. Pela ordem do plano, o que vem primeiro?",
                    options: ["Investir em ações, pensando na aposentadoria.", "Começar a reserva de emergência.", "Antecipar a troca do celular, já que sobrou."],
                    answer: 1,
                    why: "Sem dívidas, o passo seguinte ao orçamento no azul é a reserva. Investir para metas longas vem depois que ela estiver pronta.",
                  },
                },
              ],
            },
          ],
          activity: {
            title: "Meu plano financeiro pessoal",
            steps: ["Preencha com os seus dados ou com valores de exemplo. É a sua ficha do curso: dá para voltar e atualizar quando quiser."],
            fields: [
              "Em que passo da ordem do plano eu estou hoje:",
              "Meu próximo objetivo (o quê, quanto e até quando):",
              "Quanto posso separar por mês e onde vou guardar:",
              "Quando vou revisar o plano (por exemplo, todo mês, no dia do salário):",
            ],
            answer: [
              "Confira se a conta fecha: o valor por mês vezes o número de meses precisa chegar ao total. Se não fechar, aumente o prazo, diminua a meta ou ajuste um gasto.",
              "Dívida cara vem antes de investir, e o primeiro degrau da reserva vem antes das metas longas.",
              "O lugar combina com o prazo: resgate rápido para o que é curto, mais rendimento só para o que é longo.",
            ],
          },
          recap: [
            "A inflação tira poder de compra; o que importa é o rendimento acima dela, e o tempo é o que mais pesa.",
            "Nenhum investimento tem o máximo de rentabilidade, liquidez e segurança; desconfie de ganho garantido alto.",
            "A ordem: orçamento no azul, primeiro degrau da reserva, dívidas caras, reserva completa e investimentos.",
          ],
        },
      ],
      quiz: {
        sticker: { id: "mestre-do-modulo-5", min: 5 },
        questions: [
          { question: "Qual destes gastos é um bom motivo para usar a reserva de emergência?", options: ["O IPVA que vence em janeiro.", "Uma TV pela metade do preço na Black Friday.", "O conserto da moto que Rafa usa para trabalhar.", "O presente de aniversário da mãe, no mês que vem."], answer: 2, why: "A reserva é para gastos necessários e imprevistos. O IPVA e o presente são previsíveis e entram no orçamento; a TV é uma oportunidade, não uma emergência." },
          { question: "Duda vai começar a reserva de emergência. Qual destas opções atende ao que a aula pede para a reserva?", options: ["Um CDB que só pode ser resgatado daqui a 3 anos, porque rende mais.", "Ações de empresas grandes, que costumam se recuperar das quedas.", "Criptomoedas, que podem ser vendidas a qualquer hora do dia.", "Um CDB com liquidez diária, de um banco coberto pelo FGC."], answer: 3, why: "A reserva pede segurança e resgate rápido. O CDB de 3 anos prende o dinheiro; ações e criptomoedas podem estar em queda justo no dia do imprevisto." },
          { question: "Sol guarda R$ 300 por mês numa gaveta para uma viagem daqui a 2 anos. Como a aula descreve o que ela está fazendo?", options: ["Está investindo, porque guarda todo mês com disciplina.", "Está investindo, porque o objetivo é de longo prazo.", "Não está poupando, porque poupar é usar a caderneta de poupança.", "Está poupando, mas não investindo: o dinheiro perde para a inflação."], answer: 3, why: "Poupar é separar o dinheiro; investir é aplicá-lo para render. Parado na gaveta, ele perde poder de compra para a inflação." },
          { question: "Um conhecido oferece um investimento com rendimento garantido alto, resgate quando quiser e \"risco zero\". O que fazer?", options: ["Desconfiar: nenhum investimento reúne as três coisas.", "Investir pouco para testar e aumentar se pagar certo.", "Aceitar se a empresa tiver um site bonito e muitos seguidores.", "Aceitar se um amigo já recebeu os rendimentos."], answer: 0, why: "Alta rentabilidade, liquidez total e risco zero não existem juntos. Pirâmides pagam os primeiros para atrair os próximos, então testar com pouco e o amigo que recebeu são justamente a isca." },
          { question: "Paulo tinha R$ 20 mil num CDB de um banco que quebrou. O que acontece com esse dinheiro?", options: ["Ele perde tudo, porque CDB é um investimento de risco.", "Ele recebe de volta pelo FGC, que cobre até R$ 250 mil por CPF em cada instituição.", "Ele só recebe de volta o que tivesse na poupança, não no CDB.", "Ele recebe de volta pelo Tesouro Nacional, que garante os bancos."], answer: 1, why: "O FGC protege poupança e CDB até R$ 250 mil por CPF em cada instituição. O Tesouro Nacional garante os títulos do Tesouro Direto, não os bancos." },
          { question: "Tati tem R$ 1.000 no rotativo, já tem um pequeno degrau de reserva e juntou mais R$ 800. Ela quer começar a investir a cerca de 1% ao mês. O que o plano da aula indica?", options: ["Investir os R$ 800 e continuar pagando o mínimo do cartão.", "Dividir: R$ 400 no investimento e R$ 400 no cartão.", "Usar os R$ 800 para abater o rotativo antes de investir.", "Investir tudo e quitar o cartão com o rendimento."], answer: 2, why: "O rotativo custa mais de 10% ao mês, e o investimento rende cerca de 1%. Abater a dívida cara vale muito mais. Na ordem do plano, ela vem antes dos investimentos." },
        ],
      },
    },
  ],
};
