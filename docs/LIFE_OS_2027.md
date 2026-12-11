# LIFE OS 2027

## Documento Mestre de Produto, Funcionalidades e Especificação Técnica

**Versão:** 1.0\
**Data:** 11 de dezembro de 2026\
**Objetivo:** servir como documento central de produto e referência de
implementação para desenvolver o Life OS 2027 com auxílio do Claude
Code.

------------------------------------------------------------------------

# PARTE 1 --- VISÃO DO PRODUTO

## 1.1. O que é o Life OS 2027

O Life OS 2027 será um sistema pessoal integrado para organizar,
acompanhar e melhorar a execução das diferentes áreas da vida.

A proposta não é criar apenas mais um planner, calendário ou quadro de
tarefas. O objetivo é construir uma ferramenta que funcione como um
sistema operacional pessoal: um lugar único para planejar, registrar,
acompanhar e analisar objetivos, hábitos, rotina, saúde, alimentação,
treinos, finanças, estudos, trabalho, experiências e projetos.

O sistema deve estar disponível no computador e no celular, com uma
experiência rápida e simples nos dois dispositivos. Idealmente, deverá
ser instalável como PWA e, em uma etapa posterior, poderá ser empacotado
como aplicativo Android.

## 1.2. Problema que o produto precisa resolver

O usuário costuma começar o ano com planejamento e motivação,
organizando metas, hábitos, viagens, compras, eventos e compromissos.
Historicamente, esse planejamento acaba ficando em ferramentas como
Trello e deixa de ser consultado depois de algumas semanas.

O problema central não é a falta de ideias ou de objetivos, mas a
dificuldade de manter consistência, acompanhar a execução e transformar
intenções em ações recorrentes.

O Life OS precisa reduzir a distância entre planejar e executar. Deve
facilitar o registro diário, mostrar o que merece atenção, permitir
revisões e ajudar o usuário a retomar o ritmo quando ficar alguns dias
sem usar o sistema.

## 1.3. Princípios fundamentais

1.  **Execução acima de planejamento:** planejar deve levar rapidamente
    a uma ação concreta.
2.  **Baixa fricção:** registrar uma refeição, um gasto, um treino ou um
    hábito deve exigir poucos toques.
3.  **Uma fonte central de informação:** evitar ferramentas e cadastros
    desconectados.
4.  **Visão integrada:** os dados de diferentes áreas devem formar uma
    visão coerente da vida.
5.  **Flexibilidade:** metas, rotinas, categorias, refeições e treinos
    precisam ser configuráveis.
6.  **Dados confiáveis:** especialmente em finanças e nutrição, não
    inventar valores nem esconder estimativas.
7.  **Retomada sem culpa:** períodos de inatividade não devem gerar uma
    experiência punitiva.
8.  **Privacidade e segurança:** os dados são pessoais e devem ser
    protegidos desde a arquitetura inicial.
9.  **Simplicidade visual:** interface moderna, limpa e sofisticada, sem
    excesso de cards, gráficos, cores ou elementos decorativos.
10. **Custo controlado:** priorizar ferramentas com planos gratuitos ou
    de baixo custo e evitar serviços pagos desnecessários.

------------------------------------------------------------------------

# PARTE 2 --- PERFIL DE USO E ESCOPO

## 2.1. Áreas que o sistema deve contemplar

-   Planejamento anual, mensal, semanal e diário.
-   Objetivos, projetos, etapas, tarefas e compromissos.
-   Construção e interrupção de hábitos.
-   Trabalho, negócios, produtividade e foco.
-   Universidade, estudos e entregas acadêmicas.
-   Saúde, alimentação, hidratação e composição corporal.
-   Musculação e registro detalhado de treinos.
-   Outras atividades esportivas, como tênis, muay thai e jiu-jitsu.
-   Controle financeiro pessoal.
-   Cartões, faturas, parcelas, contas e fluxo de caixa.
-   Patrimônio, ativos, passivos e evolução do patrimônio líquido.
-   Viagens, festas, feriados, eventos, compras e experiências.
-   Revisões semanais, mensais e anuais.
-   Relatórios e análises de evolução.

## 2.2. O que não deve acontecer

-   O sistema não deve se transformar em uma lista infinita de tarefas.
-   O usuário não deve precisar preencher formulários longos para
    registrar ações simples.
-   O dashboard não deve exibir dezenas de indicadores sem prioridade.
-   A IA não deve ser requisito para as funcionalidades essenciais.
-   O app não deve depender de vários serviços pagos para funcionar.
-   Não se deve implementar automações complexas antes de validar os
    fluxos básicos.
-   Não se deve sacrificar a confiabilidade dos dados em favor de uma
    interface visualmente impressionante.

------------------------------------------------------------------------

# PARTE 3 --- ARQUITETURA E TECNOLOGIA

## 3.1. Stack sugerida

A stack inicial sugerida é:

-   **Frontend:** Next.js com React e TypeScript.
-   **Estilização:** Tailwind CSS.
-   **Componentes:** biblioteca acessível e consistente, evitando
    dependências visuais excessivas.
-   **Backend e banco:** Supabase com PostgreSQL.
-   **Autenticação:** Supabase Auth.
-   **Hospedagem:** Vercel.
-   **Versionamento:** GitHub, em repositório pessoal e exclusivo do
    projeto.
-   **Formato mobile inicial:** PWA instalável.
-   **Possível aplicativo Android futuro:** Capacitor, após validar a
    versão web/PWA.

Essa stack é uma recomendação inicial. O Claude Code deve avaliar se há
alguma razão técnica concreta para alterá-la, considerando custo,
simplicidade, manutenção, segurança e experiência mobile.

## 3.2. Contas e infraestrutura

Criar contas pessoais e independentes para:

-   GitHub.
-   Supabase.
-   Vercel.

Não misturar a infraestrutura do Life OS com contas, projetos ou
recursos da agência Get.

Começar nos planos gratuitos, acompanhando limites de uso,
armazenamento, tráfego, banco de dados e backups. Não contratar serviços
pagos sem uma necessidade concreta.

## 3.3. Requisitos técnicos

-   Layout responsivo para desktop e celular.
-   PWA instalável, com ícone e comportamento adequado em dispositivos
    móveis.
-   Autenticação segura.
-   Banco de dados relacional.
-   Regras de segurança no banco, incluindo Row Level Security (RLS).
-   Validação de dados no cliente e no servidor.
-   Tratamento de erros e estados de carregamento.
-   Estratégia de backup e exportação dos dados.
-   Sincronização confiável entre dispositivos.
-   Preparação para uso offline em fluxos selecionados.
-   Código organizado, tipado e documentado.
-   Segredos e chaves armazenados em variáveis de ambiente, nunca no
    repositório.
-   Migrações de banco versionadas.
-   Testes para cálculos financeiros, nutricionais e de treino.

## 3.4. Offline e sincronização

A experiência deve continuar útil mesmo quando a conexão estiver
instável.

Priorizar: - Abertura rápida do app. - Cache dos recursos essenciais. -
Possibilidade de registrar ações simples offline, quando tecnicamente
seguro. - Fila de sincronização para registros pendentes. -
Identificação e tratamento de conflitos. - Indicação clara do estado de
sincronização.

Não implementar uma arquitetura offline excessivamente complexa no MVP.
Primeiro, definir quais telas e ações realmente precisam funcionar sem
conexão.

------------------------------------------------------------------------

# PARTE 4 --- EXPERIÊNCIA E NAVEGAÇÃO

## 4.1. Navegação principal

A navegação deve permitir acessar rapidamente:

1.  Início / Dashboard.
2.  Planejamento.
3.  Objetivos e projetos.
4.  Hábitos.
5.  Saúde.
6.  Alimentação.
7.  Treinos.
8.  Finanças.
9.  Produtividade.
10. Relatórios e revisões.
11. Configurações.

No celular, usar navegação compacta e acessível, com as ações mais
frequentes próximas ao polegar.

## 4.2. Dashboard

O dashboard deve ser a tela inicial e responder rapidamente:

-   O que é importante hoje?
-   Quais são as próximas tarefas e compromissos?
-   Quais hábitos precisam ser realizados?
-   Como está o progresso das metas?
-   Como está a alimentação do dia?
-   Quanto de água já foi consumido?
-   Existe um treino programado?
-   Como está a situação financeira relevante?
-   Há algum alerta ou pendência importante?

O dashboard deve ser configurável, mas começar enxuto. Mostrar primeiro
o que exige ação, não todos os dados disponíveis.

Possíveis blocos: - Saudação e data. - Prioridades do dia. - Agenda e
tarefas. - Hábitos de hoje. - Resumo de alimentação e hidratação. -
Treino programado. - Resumo financeiro relevante. - Progresso das metas
principais. - Atalho de registro rápido.

## 4.3. Registro rápido

Criar uma ação global de registro rápido para adicionar, sem navegar por
várias telas:

-   Despesa.
-   Receita.
-   Refeição/alimento.
-   Água.
-   Hábito realizado.
-   Treino ou atividade.
-   Tarefa.
-   Nota ou ideia.

O sistema pode sugerir categorias e valores com base no histórico, mas
deve permitir correção antes de salvar.

------------------------------------------------------------------------

# PARTE 5 --- PLANEJAMENTO, OBJETIVOS E EXECUÇÃO

## 5.1. Planejamento por períodos

Permitir planejamento em quatro níveis:

-   **Anual:** visão geral de 2027, objetivos, grandes eventos, viagens,
    compras e marcos.
-   **Mensal:** foco do mês, metas, compromissos, entregas e orçamento.
-   **Semanal:** prioridades, tarefas e distribuição de tempo.
-   **Diário:** agenda, tarefas prioritárias e hábitos.

Os níveis devem se conectar. Uma meta anual pode ter marcos mensais,
projetos e tarefas semanais.

## 5.2. Calendário

O calendário deve comportar: - Eventos. - Compromissos. - Viagens. -
Feriados. - Festas. - Provas e entregas acadêmicas. - Prazos
profissionais. - Marcos de objetivos. - Tarefas com data.

Diferenciar visualmente eventos com horário, eventos de dia inteiro e
prazos.

## 5.3. Objetivos

Cada objetivo deve permitir: - Nome. - Descrição. - Área da vida. -
Motivo ou importância. - Data de início. - Prazo. - Indicador de
sucesso. - Valor inicial e valor desejado, quando mensurável. -
Status. - Prioridade. - Marcos intermediários. - Projetos e tarefas
relacionados. - Histórico de progresso.

Exemplos de áreas: carreira, negócios, universidade, finanças, saúde,
físico, relacionamentos, experiências e desenvolvimento pessoal.

## 5.4. Projetos e tarefas

Um objetivo pode conter projetos; projetos podem conter etapas e
tarefas.

Cada tarefa deve permitir: - Título e descrição. - Projeto ou objetivo
relacionado. - Data de vencimento. - Prioridade. - Status. - Estimativa
de duração opcional. - Tempo efetivamente gasto, se aplicável. -
Recorrência, quando necessário. - Notas.

Evitar excesso de campos obrigatórios. A criação de uma tarefa simples
deve ser rápida.

## 5.5. Caixa de entrada

Criar uma área para capturar ideias, tarefas, compras, experiências e
lembretes sem precisar organizá-los imediatamente.

Depois, o usuário pode transformar cada item em: - Tarefa. - Objetivo. -
Projeto. - Evento. - Compra planejada. - Nota arquivada.

## 5.6. Compras e experiências planejadas

Permitir registrar compras e experiências futuras com: - Nome. -
Categoria. - Valor estimado. - Prioridade. - Data desejada. - Prazo ou
ocasião. - Status: ideia, planejado, economizando, comprado/realizado ou
cancelado. - Relação com uma meta financeira, se houver.

Exemplos: eletrônicos, roupas, viagens, festas, shows, cursos e
experiências.

------------------------------------------------------------------------

# PARTE 6 --- HÁBITOS

## 6.1. Cadastro de hábitos

Cada hábito deve ter: - Nome. - Descrição opcional. - Categoria. -
Frequência (diária, dias específicos, semanal ou personalizada). - Meta
de quantidade ou duração, quando aplicável. - Horário desejado
opcional. - Data de início. - Status ativo/inativo. - Cor ou ícone
discreto, se necessário.

## 6.2. Registro diário

O registro precisa ser extremamente rápido: - Realizado. - Não
realizado. - Parcial, quando fizer sentido. - Quantidade ou duração,
quando aplicável. - Nota opcional.

Não obrigar o usuário a registrar justificativas para cada falha.

## 6.3. Hábitos a construir e hábitos a reduzir

Além de hábitos positivos, permitir acompanhar comportamentos que o
usuário deseja reduzir ou interromper.

Exemplos: - Reduzir delivery. - Diminuir tempo em redes sociais. -
Evitar compras por impulso. - Evitar dormir muito tarde.

O registro deve ser configurável: frequência de ocorrência, dias sem
ocorrência, quantidade ou outro indicador adequado.

## 6.4. Métricas

Exibir: - Consistência por período. - Frequência semanal. - Evolução
mensal. - Histórico em calendário. - Tendência ao longo do tempo.

Evitar que uma sequência quebrada faça o usuário sentir que perdeu todo
o progresso. Priorizar consistência geral, não apenas streaks.

------------------------------------------------------------------------

# PARTE 7 --- SAÚDE, ALIMENTAÇÃO E HIDRATAÇÃO

## 7.1. Perfil corporal inicial

Permitir cadastrar e atualizar: - Data de nascimento ou idade. -
Altura. - Peso atual. - Histórico de peso. - Objetivo corporal (por
exemplo, ganhar peso/massa muscular, manter ou reduzir peso). - Nível de
atividade física. - Preferências e observações relevantes.

Dados de saúde devem ser tratados como privados e protegidos.

O sistema pode estimar necessidades energéticas a partir dos dados
informados, mas deve identificar claramente os valores como estimativas.
O usuário também deve poder definir metas indicadas por nutricionista ou
profissional de saúde.

Não apresentar o app como substituto de acompanhamento profissional nem
prescrever dietas clínicas.

## 7.2. Diário alimentar

O usuário deseja registrar o que come ao longo do dia, organizado por
refeições configuráveis.

Sugestão inicial de refeições: - Café da manhã. - Lanche da manhã. -
Almoço. - Lanche da tarde. - Café da tarde / outro lanche. - Jantar. -
Ceia.

O usuário pode renomear, adicionar, remover e reorganizar refeições.

### Exemplo de registro

No café da manhã: - 2 fatias de pão. - Queijo. - Manteiga. - Leite. -
Toddy ou outro achocolatado.

Para cada alimento, permitir: - Buscar pelo nome. - Selecionar o
alimento correto. - Informar quantidade. - Escolher unidade (g, ml,
unidade, fatia, colher, porção etc.), quando disponível. - Ajustar a
quantidade. - Ver os nutrientes calculados.

O sistema deve permitir editar ou remover itens de uma refeição.

## 7.3. Calorias e macronutrientes

Calcular automaticamente, por alimento, refeição e dia: - Calorias. -
Proteínas. - Carboidratos. - Gorduras.

Exibir: - Total por refeição. - Total acumulado no dia. - Meta diária. -
Quanto falta ou quanto ultrapassou. - Progresso de cada macronutriente.

A tela deve facilitar a resposta à pergunta: "Estou comendo o suficiente
hoje para alcançar meu objetivo?"

## 7.4. Base de dados nutricional

A confiabilidade dos dados é fundamental.

Prioridades de fontes: 1. **TBCA --- Tabela Brasileira de Composição de
Alimentos (USP)** como fonte primária para alimentos e preparações
brasileiras. 2. **USDA FoodData Central** como fonte complementar. 3.
**Rótulo do fabricante** para produtos de marca, sempre que houver
informação confiável disponível.

Regras obrigatórias: - Não inventar calorias ou macronutrientes. -
Exibir a fonte do dado nutricional. - Diferenciar alimento cru de
alimento cozido/preparado. - Não tratar alimentos parecidos como se
fossem idênticos. - Não presumir que toda unidade, fatia, colher ou
porção tenha o mesmo peso. - Usar conversões específicas do alimento
quando disponíveis. - Se não houver informação confiável, informar que o
dado está indisponível ou pedir que o usuário informe o rótulo. -
Permitir correção manual de dados, deixando claro quando o valor foi
editado pelo usuário.

## 7.5. Metas nutricionais

Permitir: - Definir meta calórica diária. - Definir metas de proteína,
carboidratos e gorduras. - Usar uma estimativa calculada pelo sistema
como ponto de partida. - Ajustar metas manualmente. - Registrar a origem
da meta (estimativa própria, orientação profissional ou definição
manual).

Não alterar metas automaticamente sem transparência e confirmação do
usuário.

## 7.6. Histórico e análises alimentares

Exibir: - Consumo por dia. - Médias semanais. - Evolução do peso em
relação ao consumo, quando houver dados suficientes. - Dias em que a
meta foi atingida. - Média de calorias e proteínas. - Refeições mais
frequentes. - Comparação entre períodos.

Evitar conclusões fortes com poucos registros. Indicar quando a amostra
de dados for pequena.

## 7.7. Recursos futuros de alimentação

Não são necessários no MVP, mas podem ser considerados depois: -
Refeições favoritas. - Refeições salvas. - Repetir refeição de outro
dia. - Receitas personalizadas. - Leitura de código de barras. -
Registro por voz. - Sugestões a partir de fotos. - Integração com
serviços de terceiros, caso exista benefício claro.

## 7.8. Hidratação

Criar um registro rápido de água: - Botões com quantidades configuráveis
(por exemplo, 200 ml, 300 ml, 500 ml). - Quantidade personalizada. -
Meta diária. - Total consumido. - Histórico por dia. - Progresso visual
simples. - Lembretes opcionais e configuráveis.

Não obrigar o usuário a registrar cada copo por meio de um formulário
longo.

------------------------------------------------------------------------

# PARTE 8 --- MUSCULAÇÃO E OUTRAS ATIVIDADES

## 8.1. Biblioteca de exercícios

Permitir cadastrar exercícios com: - Nome. - Grupo muscular. -
Equipamento. - Descrição e instruções. - Observações. - Link ou imagem
de referência opcional. - Configuração padrão de séries, repetições,
descanso e intensidade.

## 8.2. Montagem de treinos

O usuário deve conseguir criar sua própria divisão de treino, por
exemplo: - Treino A. - Treino B. - Treino C. - Outros modelos
personalizados.

Cada treino pode conter exercícios em ordem definida, com: - Número de
séries. - Faixa ou alvo de repetições. - Descanso entre séries. - Carga
inicial sugerida. - Observações. - Parâmetros de intensidade, quando
usados.

Permitir reorganizar, adicionar e remover exercícios sem refazer o
treino inteiro.

## 8.3. Execução de uma sessão

O fluxo de treino é uma das funcionalidades mais importantes do módulo.

1.  O usuário abre o treino programado.
2.  Toca em **Iniciar treino**.
3.  O app abre a sessão ativa e mostra o primeiro exercício.
4.  O usuário registra a série executada.
5.  Ao marcar a série como concluída, o app inicia automaticamente o
    cronômetro de descanso configurado.
6.  O usuário pode pausar, encerrar, pular ou ajustar o descanso.
7.  Ao terminar o descanso, o app sinaliza que está na hora da próxima
    série.
8.  O usuário continua até concluir ou encerrar a sessão.

O fluxo deve funcionar muito bem no celular, com botões grandes,
informação legível e o mínimo de navegação.

## 8.4. Registro por série

Registrar, por série: - Número da série. - Repetições realizadas. -
Carga utilizada. - Status (planejada, concluída ou pulada). - RIR ou RPE
opcional. - Observação opcional.

O usuário tem interesse em métodos de baixo volume e alta intensidade.
Por isso, o registro de séries efetivas e intensidade é relevante, mas
não deve tornar o treino burocrático.

O RIR/RPE deve ser opcional e configurável. O app deve permitir começar
com registro básico de carga e repetições.

## 8.5. Cronômetro de descanso

-   Descanso configurável por exercício.
-   Sugestões iniciais de 1 a 2 minutos, sem impor esse intervalo.
-   Início automático após a conclusão de uma série.
-   Contagem regressiva visível.
-   Alertas sonoros ou vibração, se suportados e autorizados.
-   Botões para adicionar tempo, reduzir, pausar ou encerrar.
-   O usuário não deve precisar ficar olhando para o celular o tempo
    todo.

## 8.6. Histórico e evolução

Registrar sessões concluídas e permitir consultar: - Cargas
anteriores. - Repetições anteriores. - Volume de treino. - Séries
realizadas. - Frequência por grupo muscular. - Evolução por exercício. -
Histórico de sessões.

Não confundir volume total com qualidade ou efetividade do treino.
Permitir que o usuário analise a progressão sem impor uma metodologia
única.

## 8.7. Outras atividades esportivas

Tênis, muay thai, jiu-jitsu e outras atividades devem ter um registro
mais simples, sem o modelo de séries e repetições da musculação.

Registrar: - Modalidade. - Data e horário. - Duração. - Intensidade
opcional. - Observações. - Local opcional.

Essas atividades podem alimentar o histórico de atividade física e o
planejamento semanal.

------------------------------------------------------------------------

# PARTE 9 --- FINANÇAS PESSOAIS

## 9.1. Objetivo do módulo

O módulo financeiro deve ajudar o usuário a entender para onde o
dinheiro está indo, organizar recebimentos e pagamentos, controlar
cartões e parcelas, evitar a dependência recorrente do cartão de crédito
e construir patrimônio ao longo do tempo.

Não deve ser apenas um controle de gastos. Deve fornecer análises úteis
para decisões e mudanças de comportamento.

## 9.2. Receitas e despesas

Permitir registrar: - Receitas. - Despesas. - Transferências entre
contas próprias. - Estornos e reembolsos, quando necessário.

Cada lançamento deve conter: - Descrição. - Valor. - Data de
competência/ocorrência. - Data de pagamento ou recebimento, quando
aplicável. - Categoria. - Subcategoria. - Conta ou meio de pagamento. -
Forma de pagamento. - Observação opcional. - Status (previsto, pendente,
pago/recebido, cancelado).

Categorias e subcategorias devem ser personalizáveis.

Exemplos de categorias: - Alimentação. - Mercado. - Delivery. -
Transporte. - Moradia. - Saúde. - Esportes. - Educação. - Assinaturas. -
Lazer. - Viagens. - Compras pessoais. - Negócios. - Receitas
profissionais. - Outros.

## 9.3. Formas de lançamento

A experiência deve priorizar registro rápido, sem perder a capacidade de
detalhamento.

Possibilidades: - Lançamento manual. - Sugestão automática de categoria
com base no histórico. - Categorias favoritas. - Modelos de despesas
recorrentes. - Importação de CSV/OFX em uma etapa futura.

A importação bancária não precisa fazer parte do MVP, mas a arquitetura
deve evitar bloquear essa possibilidade.

## 9.4. Cartões de crédito

Permitir cadastrar: - Nome do cartão. - Instituição. - Limite. - Dia de
fechamento. - Dia de vencimento. - Conta usada para pagamento. - Status
ativo/inativo.

Registrar compras no cartão com: - Data da compra. - Valor. -
Descrição. - Categoria. - Número de parcelas. - Cartão utilizado. -
Fatura correspondente.

Acompanhar: - Fatura atual. - Faturas futuras. - Compras parceladas. -
Parcelas restantes. - Vencimentos. - Pagamentos de fatura.

### Regra contábil essencial

Uma compra feita no cartão deve ser contabilizada como despesa no
momento da compra, de acordo com a regra de competência escolhida para o
sistema.

O pagamento da fatura não pode gerar uma segunda despesa. Ele deve ser
tratado como liquidação de uma obrigação/transferência entre a conta
bancária e o saldo do cartão.

Transferências entre contas próprias também não devem ser contabilizadas
como receita ou despesa.

Essa regra é indispensável para evitar duplicidade nos relatórios.

## 9.5. Parcelamentos e recorrências

Permitir: - Compra parcelada. - Visualização das parcelas futuras. -
Valor de cada parcela. - Quantidade total e restante. - Data prevista de
cada parcela. - Despesas recorrentes mensais ou em outras frequências. -
Assinaturas e cobranças periódicas.

O sistema deve deixar claro o que já foi pago e o que ainda compromete a
renda futura.

## 9.6. Contas e fluxo de caixa

Permitir cadastrar contas: - Conta corrente. - Conta digital. - Dinheiro
em espécie. - Carteira ou outra reserva. - Outras contas personalizadas.

Exibir: - Saldo atual. - Entradas e saídas. - Saldo previsto. -
Compromissos futuros. - Fluxo de caixa por período.

## 9.7. Análises e inteligência financeira

O sistema deve ajudar a responder: - Quanto gastei neste mês? - Quanto
gasto em média por dia? - Quais categorias mais consomem dinheiro? - Em
quais dias da semana gasto mais? - Quanto gasto com delivery/iFood? -
Quanto gasto em alimentação fora de casa? - Quanto comprometi com
parcelas futuras? - Quanto da minha renda já está comprometida? - Quanto
sobra depois das despesas recorrentes? - Como meus gastos mudaram em
relação ao mês anterior?

Relatórios e filtros: - Por categoria e subcategoria. - Por data,
semana, mês e ano. - Por dia da semana. - Por forma de pagamento. - Por
cartão. - Por estabelecimento, quando registrado. - Por despesas
recorrentes versus pontuais. - Por despesas essenciais versus
discricionárias, se o usuário classificar dessa forma.

Médias e comparações devem usar períodos equivalentes e explicar a base
do cálculo.

## 9.8. Ciclo de dependência do cartão

O usuário quer interromper o ciclo de receber dinheiro, pagar a fatura,
ficar sem saldo e voltar a usar o cartão para as despesas seguintes.

O sistema deve ajudar a visualizar: - Quanto da renda já está
comprometido antes de começar o mês. - Quanto da fatura corresponde a
gastos antigos e parcelamentos. - Quanto resta de dinheiro disponível
após compromissos. - Quanto do consumo atual está sendo empurrado para o
futuro. - Qual seria o impacto de reduzir determinadas categorias.

As sugestões devem ser baseadas nos dados registrados, sem julgamento
moral ou recomendações genéricas.

## 9.9. Patrimônio e construção de riqueza

Permitir acompanhar: - Ativos. - Passivos. - Investimentos. -
Reservas. - Dívidas. - Bens e outros patrimônios.

Cada item pode conter: - Nome. - Tipo. - Valor atual. - Data de
atualização. - Instituição ou local opcional. - Observações.

Calcular: - Total de ativos. - Total de passivos. - Patrimônio
líquido. - Evolução do patrimônio ao longo do tempo.

Valores de ativos que variam precisam ser atualizados pelo usuário ou
por integração futura. Não apresentar valores antigos como se fossem
atuais.

## 9.10. Metas financeiras

Permitir criar metas como: - Reserva de emergência. - Viagem. - Compra
de equipamento. - Quitação de dívida. - Investimento. - Patrimônio
desejado.

Cada meta deve conter: - Valor-alvo. - Valor atual. - Prazo. -
Contribuições. - Progresso. - Relação com contas ou ativos, quando
aplicável.

## 9.11. Decisões de escopo financeiro ainda pendentes

As seguintes escolhas precisam ser confirmadas antes de fechar o desenho
do módulo:

1.  **Lançamentos:** começar com registro manual simples, registro
    rápido com sugestões de categoria ou manual agora e importação
    CSV/OFX posteriormente? A recomendação é manual + sugestões,
    deixando importação para uma fase futura.
2.  **Cartões:** implementar controle completo de cartões, faturas e
    parcelas desde o início ou começar com registro básico de compras e
    faturas? A recomendação é implementar os conceitos corretamente
    desde a base, mas liberar a interface em etapas.
3.  **Patrimônio:** incluir ativos, passivos, investimentos e patrimônio
    líquido ou começar apenas com metas de economia? A recomendação é
    preparar o modelo de dados e liberar o acompanhamento patrimonial em
    uma fase posterior.
4.  **Orçamento:** definir limites por categoria e alertas? Deve ser
    opcional, para não transformar o sistema em uma ferramenta rígida.

------------------------------------------------------------------------

# PARTE 10 --- PRODUTIVIDADE, TRABALHO E ESTUDOS

## 10.1. Organização por contexto

Permitir separar atividades por: - Trabalho / negócios. -
Universidade. - Projetos pessoais. - Rotina doméstica. - Outros
contextos configuráveis.

## 10.2. Foco

Criar um modo de foco simples: - Escolher uma tarefa. - Definir
duração. - Iniciar sessão. - Registrar conclusão ou interrupção. -
Histórico de tempo focado.

Pode oferecer temporizador estilo Pomodoro, mas sem obrigar o usuário a
seguir intervalos fixos.

## 10.3. Análises

Exibir: - Tempo focado por semana. - Tempo por projeto ou contexto. -
Tarefas concluídas. - Tarefas atrasadas. - Evolução de consistência.

Não transformar estimativas de tempo em métricas de produtividade
absoluta.

------------------------------------------------------------------------

# PARTE 11 --- RELATÓRIOS E REVISÕES

## 11.1. Revisão semanal

Criar uma revisão semanal simples, que ajude o usuário a refletir: - O
que foi concluído? - Quais objetivos avançaram? - Quais hábitos foram
consistentes? - Como foi a alimentação e a atividade física? - Como
foram os gastos? - O que ficou pendente? - O que precisa ser prioridade
na próxima semana?

Permitir notas e decisões para a semana seguinte.

## 11.2. Revisão mensal

Incluir: - Resumo de objetivos e projetos. - Hábitos e consistência. -
Alimentação e peso, se registrados. - Treinos e atividades. - Receitas,
despesas e saldo. - Evolução patrimonial, quando houver dados. -
Principais conquistas. - Dificuldades e aprendizados. - Prioridades do
próximo mês.

## 11.3. Revisão anual

Permitir visualizar: - Objetivos atingidos e não atingidos. - Evolução
por área. - Hábitos construídos ou abandonados. - Evolução financeira. -
Experiências realizadas. - Principais marcos. - Aprendizados. -
Planejamento do próximo ano.

## 11.4. Retomada após inatividade

Esse é um requisito importante.

Se o usuário ficar vários dias sem abrir o app: - Não exibir uma tela de
culpa ou uma lista enorme de tarefas vencidas. - Oferecer um resumo
curto do que importa agora. - Permitir reagendar, arquivar ou cancelar
pendências. - Sugerir uma retomada com poucas prioridades. - Preservar o
histórico sem tratar dias não registrados como fracasso.

------------------------------------------------------------------------

# PARTE 12 --- CAMADA DE INTELIGÊNCIA ARTIFICIAL

A IA deve ser uma camada complementar, não a fundação do produto.

Possíveis funcionalidades futuras: - Resumir a semana. - Identificar
padrões de gastos. - Sugerir categorias de despesas. - Identificar
hábitos inconsistentes. - Ajudar a transformar objetivos em projetos e
tarefas. - Responder perguntas sobre os dados pessoais do usuário. -
Sugerir ajustes de planejamento com base no histórico. - Facilitar
registros por linguagem natural.

Regras: - Não enviar dados a provedores de IA sem consentimento claro. -
Não executar alterações financeiras ou apagar dados sem confirmação. -
Não inventar informações quando não houver dados suficientes. -
Diferenciar fatos, estimativas e sugestões. - Controlar custos com
limites, cache e uso sob demanda. - Não depender de IA para cálculos
essenciais de nutrição ou finanças.

------------------------------------------------------------------------

# PARTE 13 --- DESIGN E INTERFACE

## 13.1. Direção visual

A interface deve ser: - Minimalista. - Moderna. - Sofisticada. -
Funcional. - Consistente. - Fácil de ler. - Rápida no desktop e no
celular.

Evitar: - Estética gamer. - Neon e cores excessivamente saturadas. -
Muitos gradientes. - Cards repetidos para toda informação. - Ícones
decorativos sem função. - Gráficos que não ajudam a tomar decisões. -
Aparência genérica de dashboard gerado por IA.

## 13.2. Hierarquia visual

-   Uma ação principal por tela, quando possível.
-   Informações secundárias discretas.
-   Tipografia legível.
-   Espaçamento consistente.
-   Cores usadas para significado, não decoração.
-   Gráficos simples e contextualizados.
-   Estados vazios que expliquem o próximo passo.
-   Feedback claro ao salvar, concluir ou registrar algo.

## 13.3. Experiência mobile

Priorizar: - Alvos de toque confortáveis. - Botões e controles próximos
ao polegar. - Registro rápido. - Telas de treino utilizáveis durante o
exercício. - Leitura rápida de macros e hidratação. - Navegação curta. -
Bom desempenho em celulares.

------------------------------------------------------------------------

# PARTE 14 --- MODELO DE DADOS INICIAL

O modelo abaixo é uma referência de domínio, não uma exigência de nomes
definitivos. O Claude Code deve propor um esquema relacional
consistente, normalizado quando necessário e com migrações versionadas.

Possíveis entidades/tabelas:

## Usuário e configurações

-   `profiles`
-   `user_settings`
-   `notification_preferences`

## Planejamento

-   `life_areas`
-   `goals`
-   `goal_milestones`
-   `projects`
-   `tasks`
-   `calendar_events`
-   `inbox_items`
-   `planned_purchases`

## Hábitos

-   `habits`
-   `habit_schedules`
-   `habit_logs`

## Saúde e alimentação

-   `body_metrics`
-   `meal_types`
-   `food_items`
-   `food_sources`
-   `meals`
-   `meal_entries`
-   `nutrition_targets`
-   `hydration_logs`

## Treinos

-   `exercises`
-   `workout_plans`
-   `workout_plan_exercises`
-   `workout_sessions`
-   `workout_session_exercises`
-   `workout_sets`
-   `sports_activities`

## Finanças

-   `financial_accounts`
-   `transactions`
-   `categories`
-   `subcategories` ou categorias hierárquicas
-   `credit_cards`
-   `credit_card_purchases`
-   `invoices`
-   `installments`
-   `recurring_transactions`
-   `assets`
-   `liabilities`
-   `financial_goals`
-   `net_worth_snapshots`

## Produtividade e revisões

-   `focus_sessions`
-   `weekly_reviews`
-   `monthly_reviews`
-   `annual_reviews`
-   `notes`

## Requisitos do banco

-   Todas as tabelas pessoais devem ter relação inequívoca com o usuário
    proprietário.
-   Ativar RLS em tabelas expostas ao cliente.
-   Criar políticas que impeçam um usuário de ler ou alterar dados de
    outro.
-   Usar tipos numéricos adequados para valores monetários; evitar ponto
    flutuante para dinheiro.
-   Definir datas, fusos horários e regras de recorrência de forma
    consistente.
-   Criar índices para consultas frequentes.
-   Evitar exclusão em cascata acidental de dados importantes.
-   Definir estratégia de arquivamento e exclusão.
-   Versionar todas as mudanças de schema.

------------------------------------------------------------------------

# PARTE 15 --- REGRAS DE NEGÓCIO CRÍTICAS

## 15.1. Finanças

-   Compra no cartão é despesa uma única vez.
-   Pagamento da fatura liquida uma obrigação; não cria nova despesa.
-   Transferência entre contas próprias não é receita nem despesa.
-   Estorno deve compensar o lançamento original ou ser claramente
    relacionado.
-   Parcelas futuras devem aparecer como compromissos, sem duplicar a
    compra original.
-   Valores monetários devem usar precisão decimal apropriada.

## 15.2. Nutrição

-   Não inventar valores nutricionais.
-   Guardar fonte e referência dos dados.
-   Diferenciar alimento cru, cozido e preparado.
-   Conversões de unidades precisam ser específicas do alimento.
-   Valores estimados devem ser identificados como estimativas.
-   Alterações manuais devem ser rastreáveis.

## 15.3. Treino

-   Uma sessão iniciada deve poder ser retomada se o app fechar.
-   Uma série só deve ser considerada concluída quando o usuário
    confirmar.
-   O timer não deve apagar os dados registrados.
-   O descanso deve ser configurável.
-   RIR/RPE não pode ser obrigatório.

## 15.4. Hábitos e planejamento

-   Dias sem registro não devem ser automaticamente interpretados como
    falha, salvo se o usuário escolher essa regra.
-   Tarefas vencidas devem poder ser reagendadas, canceladas ou
    arquivadas.
-   Alterar uma meta não deve apagar seu histórico.

------------------------------------------------------------------------

# PARTE 16 --- DESENVOLVIMENTO POR FASES

A implementação deve ser incremental. O objetivo é colocar uma versão
útil em funcionamento cedo e melhorar com uso real.

## Fase 0 --- Preparação e arquitetura

-   Criar repositório GitHub.
-   Configurar Next.js e TypeScript.
-   Configurar Supabase.
-   Configurar Vercel.
-   Configurar variáveis de ambiente.
-   Definir autenticação.
-   Definir RLS.
-   Criar design system inicial.
-   Definir estrutura de pastas e convenções.
-   Documentar decisões arquiteturais.

## Fase 1 --- Estrutura e navegação

-   Login.
-   Layout responsivo.
-   Navegação principal.
-   Dashboard inicial.
-   Configurações básicas.
-   PWA inicial.

## Fase 2 --- Planejamento e execução

-   Áreas da vida.
-   Objetivos.
-   Projetos.
-   Tarefas.
-   Calendário.
-   Caixa de entrada.
-   Hábitos.
-   Revisão semanal simples.

Essa fase deve permitir que o usuário comece a utilizar o sistema no
cotidiano, sem esperar pelos outros módulos.

## Fase 3 --- Saúde, alimentação e hidratação

-   Perfil corporal.
-   Histórico de peso.
-   Diário alimentar.
-   Cadastro e busca de alimentos.
-   Integração com fonte nutricional confiável.
-   Cálculo de macros.
-   Metas nutricionais.
-   Hidratação.
-   Histórico e médias.

Validar os cálculos com casos reais antes de considerar o módulo pronto.

## Fase 4 --- Musculação e atividades

-   Biblioteca de exercícios.
-   Montagem de treinos.
-   Execução de sessão.
-   Registro por série.
-   Timer de descanso.
-   Histórico e progressão.
-   Registro simples de outras atividades.

## Fase 5 --- Finanças

-   Contas.
-   Receitas e despesas.
-   Categorias.
-   Cartões.
-   Faturas.
-   Parcelamentos.
-   Recorrências.
-   Relatórios.
-   Fluxo de caixa.

Testar especialmente a regra de não duplicar despesas ao pagar faturas.

## Fase 6 --- Patrimônio e análises

-   Ativos e passivos.
-   Investimentos.
-   Patrimônio líquido.
-   Histórico patrimonial.
-   Metas financeiras.
-   Análises avançadas de gastos.

## Fase 7 --- Produtividade e relatórios

-   Sessões de foco.
-   Análises por contexto.
-   Revisões semanais e mensais.
-   Relatórios integrados.

## Fase 8 --- Refinamento

-   Melhorias offline.
-   Notificações.
-   Exportação de dados.
-   Importação CSV/OFX.
-   Otimizações de desempenho.
-   Testes de segurança.
-   Melhorias de acessibilidade.
-   Preparação para empacotamento Android, se fizer sentido.

## Fase 9 --- IA opcional

-   Resumos e análises.
-   Sugestões.
-   Registro por linguagem natural.
-   Integrações sob demanda e com controle de custo.

------------------------------------------------------------------------

# PARTE 17 --- TESTES E CRITÉRIOS DE ACEITAÇÃO

## 17.1. Critérios gerais

-   O app funciona em desktop e celular.
-   O usuário consegue entrar e sair com segurança.
-   Os dados persistem após atualizar ou fechar o app.
-   Dados de usuários diferentes não podem ser acessados entre si.
-   A interface não apresenta erros graves em telas pequenas.
-   Ações de registro são rápidas e previsíveis.
-   Estados de erro, carregamento e ausência de dados são tratados.

## 17.2. Testes de finanças

-   Criar uma despesa em dinheiro.
-   Criar uma compra no cartão.
-   Conferir a fatura.
-   Registrar o pagamento da fatura.
-   Confirmar que a despesa não foi duplicada.
-   Transferir dinheiro entre contas próprias.
-   Confirmar que a transferência não alterou receitas ou despesas.
-   Criar compra parcelada e validar as parcelas futuras.
-   Conferir totais por categoria e período.

## 17.3. Testes de alimentação

-   Registrar alimentos com gramas e mililitros.
-   Registrar alimento por unidade/fatia quando houver conversão
    confiável.
-   Conferir cálculo por alimento, refeição e dia.
-   Comparar o resultado com a fonte nutricional.
-   Validar alimento cru versus cozido.
-   Confirmar que dados sem fonte não são apresentados como exatos.

## 17.4. Testes de treino

-   Criar treino com múltiplos exercícios.
-   Iniciar sessão.
-   Registrar carga e repetições.
-   Concluir série.
-   Verificar início do timer.
-   Ajustar o descanso.
-   Fechar e reabrir o app durante a sessão.
-   Confirmar que os dados continuam disponíveis.
-   Concluir a sessão e consultar o histórico.

## 17.5. Testes de hábitos e retomada

-   Criar hábito diário e semanal.
-   Registrar execução.
-   Consultar histórico.
-   Ficar alguns dias sem registrar.
-   Confirmar que a retomada não é punitiva.
-   Reagendar tarefas atrasadas em lote, se necessário.

------------------------------------------------------------------------

# PARTE 18 --- DECISÕES A CONFIRMAR

As decisões abaixo devem ser tratadas como pendentes e não presumidas
como aprovadas:

1.  No financeiro, o fluxo inicial será manual com sugestões automáticas
    de categorias? Recomendação: sim.
2.  O controle de cartão será completo desde o início ou liberado em
    etapas? Recomendação: modelar corretamente desde o início e liberar
    progressivamente.
3.  O patrimônio completo entra no MVP ou em fase posterior?
    Recomendação: fase posterior, com arquitetura preparada.
4.  O usuário quer registrar RIR/RPE em todos os treinos, apenas quando
    desejar ou não usar esse indicador? Recomendação: opcional por
    série.
5.  Quais refeições devem vir pré-configuradas e quais serão
    personalizadas pelo usuário?
6.  Quais hábitos e indicadores devem aparecer no dashboard inicial?
7.  Quais módulos entram na primeira versão utilizável, considerando
    tempo e custo?

------------------------------------------------------------------------

# PARTE 19 --- ORIENTAÇÕES PARA O CLAUDE CODE

O Claude Code deve tratar este documento como especificação de produto
inicial, não como autorização para construir tudo de uma vez.

## 19.1. Primeira etapa: análise antes de codificar

Antes de escrever código, deve:

1.  Ler o documento inteiro.
2.  Identificar requisitos ambíguos, conflitos e riscos.
3.  Propor arquitetura técnica.
4.  Propor estrutura de diretórios.
5.  Propor modelo de dados e relacionamentos.
6.  Explicar a estratégia de autenticação e RLS.
7.  Explicar como tratar datas, fuso horário, dinheiro, recorrências e
    sincronização.
8.  Propor estratégia PWA e offline.
9.  Propor design system e navegação.
10. Separar MVP, fases posteriores e funcionalidades futuras.
11. Identificar serviços externos necessários e seus custos/limites.
12. Propor plano de testes.

Não começar a implementar o produto inteiro sem antes apresentar essa
análise e receber aprovação.

## 19.2. Princípios de implementação

-   Trabalhar em etapas pequenas e verificáveis.
-   Não criar funcionalidades que não estejam justificadas pelo escopo.
-   Não adicionar dependências sem explicar o motivo.
-   Não expor chaves ou segredos.
-   Criar migrações para mudanças de banco.
-   Implementar RLS desde o início.
-   Escrever testes para regras críticas.
-   Não usar dados fictícios como se fossem dados reais.
-   Não inventar informações nutricionais.
-   Não implementar integração paga sem aprovação.
-   Manter o app funcional ao final de cada etapa.
-   Atualizar a documentação quando decisões mudarem.
-   Antes de concluir uma fase, apresentar o que foi feito, como testar
    e quais limitações restam.

## 19.3. Entregáveis da primeira resposta do Claude Code

A primeira resposta deve conter: - Resumo do entendimento do produto. -
Riscos e pontos ambíguos. - Stack recomendada e justificativa. -
Arquitetura geral. - Estrutura inicial de diretórios. - Modelo de dados
proposto. - Estratégia de segurança. - Estratégia de PWA e offline. -
Direção visual. - Plano de implementação em fases. - Estimativa
qualitativa de complexidade e pontos de custo. - Perguntas realmente
necessárias antes de iniciar.

------------------------------------------------------------------------

# PARTE 20 --- RESULTADO ESPERADO

Ao longo do desenvolvimento, o Life OS deve se tornar uma ferramenta
pessoal confiável para:

-   Saber o que precisa ser feito hoje.
-   Manter objetivos e projetos em movimento.
-   Construir hábitos consistentes.
-   Retomar o ritmo depois de períodos de inatividade.
-   Acompanhar alimentação, calorias e macronutrientes com dados
    confiáveis.
-   Registrar treinos de musculação série por série, com descanso
    automático.
-   Acompanhar outras atividades esportivas sem burocracia.
-   Entender para onde o dinheiro está indo.
-   Controlar cartões, faturas e parcelas sem duplicidade.
-   Visualizar fluxo de caixa e compromissos futuros.
-   Construir e acompanhar patrimônio.
-   Analisar o próprio comportamento com dados reais.
-   Fazer revisões semanais, mensais e anuais.
-   Ter uma visão integrada da evolução pessoal.

O critério de sucesso não é a quantidade de funcionalidades. É o quanto
o sistema ajuda o usuário a executar melhor, tomar decisões mais
conscientes e manter consistência durante o ano.

------------------------------------------------------------------------

# PARTE 21 --- PROMPT INICIAL PARA O CLAUDE CODE

O texto abaixo pode ser enviado ao Claude Code junto com este documento:

> Quero desenvolver o **Life OS 2027**, um sistema pessoal integrado
> para planejamento, execução e acompanhamento de diferentes áreas da
> minha vida.
>
> Leia integralmente o documento `LIFE_OS_2027.md` antes de propor
> qualquer implementação. Ele contém a visão do produto, os módulos, os
> requisitos funcionais, as regras de negócio, a arquitetura inicial, as
> fases de desenvolvimento e os critérios de aceitação.
>
> **Não comece a programar tudo imediatamente.** Primeiro, faça uma
> análise técnica e de produto. Quero que você:
>
> 1.  Resuma o que entendeu do produto e dos problemas que ele precisa
>     resolver.
> 2.  Identifique requisitos ambíguos, conflitos, riscos técnicos e
>     decisões pendentes.
> 3.  Recomende a arquitetura mais simples, segura e econômica que
>     suporte o escopo.
> 4.  Avalie a stack sugerida no documento e proponha mudanças apenas
>     quando houver justificativa concreta.
> 5.  Proponha a estrutura de pastas e os principais módulos do código.
> 6.  Desenhe o modelo relacional do banco de dados, incluindo
>     relacionamentos, índices e políticas RLS.
> 7.  Explique como serão tratados autenticação, segurança, datas, fuso
>     horário, valores monetários, recorrências e sincronização.
> 8.  Proponha uma estratégia realista para PWA, uso mobile e
>     funcionalidades offline.
> 9.  Defina um design system inicial e uma navegação simples, moderna e
>     responsiva.
> 10. Separe claramente o que entra no MVP e o que deve ficar para fases
>     posteriores.
> 11. Identifique APIs, bases de dados ou serviços externos necessários,
>     seus limites e possíveis custos.
> 12. Proponha testes para as regras críticas, especialmente cálculos
>     nutricionais, compras no cartão, pagamento de fatura,
>     transferências e execução de treinos.
>
> Quero evitar complexidade desnecessária, dependências pagas e
> funcionalidades que não agreguem valor real. O produto precisa ser
> confiável, fácil de manter e utilizável no cotidiano.
>
> Dê prioridade à experiência mobile e à velocidade dos registros. Não
> quero um dashboard genérico cheio de cards, gráficos e elementos
> decorativos.
>
> **Importante:** as decisões financeiras e de RIR/RPE listadas como
> pendentes no documento ainda não foram confirmadas. Não as trate como
> decisões fechadas. Faça apenas as perguntas indispensáveis.
>
> Ao final, apresente seu plano de implementação em etapas pequenas, com
> entregáveis e critérios de conclusão. Aguarde minha aprovação antes de
> começar a codificar.

------------------------------------------------------------------------

## Observação final

Este documento é a especificação inicial. Ele deve evoluir conforme o
produto for testado e utilizado. Mudanças de escopo devem ser
registradas, e decisões importantes de arquitetura e regras de negócio
devem ser documentadas para evitar inconsistências entre módulos.
