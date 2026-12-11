# Premissas e decisões da v1

A v1 foi construída de ponta a ponta sem consulta intermediária. As perguntas abertas da proposta técnica foram respondidas com as escolhas abaixo; todas podem ser revistas.

## Respostas às perguntas da proposta

| Pergunta | Decisão adotada |
|---|---|
| Compra parcelada: como contabilizar? | Despesa **inteira na data da compra** (competência). As parcelas aparecem nas faturas, no fluxo de caixa e em "compromissos futuros", sem duplicar o gasto. |
| Categoria do lançamento | Manual, com **sugestão automática** pelo histórico de descrições (o usuário confirma ou troca). |
| Cartão de crédito | Modelo completo: cartão é uma conta de passivo, com fechamento, vencimento, limite, faturas, parcelas, estornos e pagamento de fatura como transferência. |
| Patrimônio | Incluído na v1 (itens + histórico de valores) e soma automática dos saldos das contas. |
| RIR/RPE no treino | Opcional: desligado por padrão, ativável em Ajustes. |
| Nome e visual | "Life OS", acento verde, tema claro/escuro automático. |
| Repositório | `agenciaget/27`. |

## Regras de negócio adotadas

- **Fatura do cartão** é identificada pelo mês de fechamento. Compras **no dia do fechamento ou depois** entram na fatura seguinte. Se o dia não existe no mês (ex.: 31), usa-se o último dia.
- **Parcelas**: o resto da divisão em centavos fica na **primeira** parcela.
- **Estorno** abate a categoria da despesa original. No cartão, abate a fatura em que cai.
- **Previstos** (recorrências) não entram nos totais até serem confirmados. São gerados para os próximos 90 dias.
- **Transferências** nunca são receita nem despesa.
- **Tarefas recorrentes**: ao concluir, a próxima ocorrência é criada.
- **Foco do dia**: no máximo 3 tarefas.
- **Retomada**: após 3 dias sem abrir o app, a tela Hoje oferece reagendar/arquivar pendências em lote, sem lista de culpa.
- **Hábitos**: dias sem registro não contam como falha; consistência = feitos ÷ dias programados registráveis.
- **Nutrição**: a TACO 4ª ed. não traz alguns valores (ex.: 6 alimentos sem kcal). Esses campos ficam **vazios** e os totais mostram "dados incompletos". "Traços" viram 0 e são marcados.
- **Alimentos de referência** (TACO) são somente leitura: "editar" cria uma cópia pessoal.
- **Treino**: a sessão sugere a última carga usada no exercício. Ao concluir, séries não feitas ficam como "puladas". O cronômetro usa o horário absoluto de término, então sobrevive a tela bloqueada e recarregamento.
- **Offline**: apenas água, hábitos e séries de treino entram na fila offline, com envio idempotente. O resto exige conexão.
- **Meta calórica**: a estimativa usa Mifflin-St Jeor × fator de atividade e é rotulada como estimativa. Metas de um profissional podem ser registradas como tal.

## Limitações conhecidas

- O alerta de fim de descanso com a tela bloqueada depende do sistema. No iOS, só funciona com o PWA instalado, e pode atrasar.
- A busca no USDA é em inglês e serve apenas como fonte complementar.
- Não há importação de extrato bancário nem integração com bancos (fora do escopo, sem serviços pagos).
- O app ainda não foi testado contra um projeto Supabase real. Schema, RLS e funções foram validados no PGlite (Postgres em memória).
