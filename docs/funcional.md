# Financeiro 2.0 • Guia funcional

## Onde começar

Abra o endereço do GitHub Pages em um computador pessoal. A partir de 940 px de largura aparece o painel. Em janelas menores e no iPhone o layout é compacto. No iPhone, abra uma vez com internet pelo ícone instalado para atualizar o cache. Para instalar, no Safari escolha Compartilhar → Adicionar à Tela de Início.

A base existente permanece no navegador onde foi criada. Antes de conectar aparelhos, abra Ajustes → Fazer backup (JSON) no aparelho com os lançamentos corretos. Guarde o arquivo em local privado. Não apague o aplicativo para atualizar.

## Lançamentos e ajustes

Em Novo lançamento, escolha Débito ou Crédito no cartão do valor. Preencha Detalhes e Movimentação, escolha a repetição e toque em Salvar. A edição usa os mesmos cartões.

Em Ajustes, use os atalhos Conta, Saldo, Datas, Categorias, Backup e Sobre. Datas reúne o dia do salário e os dias de fechamento e vencimento do cartão. No computador, os atalhos ficam à esquerda.

## Como ler o painel

No iPhone, a barra inferior abre Início, Lançamentos, Agenda, Cartão e Ajustes. No computador, o menu lateral também oferece Recorrências e Relatórios. O olho no cabeçalho desfoca valores no painel. É um recurso visual temporário.

O anel mostra a porcentagem ainda disponível do total do ciclo. O cartão Próximo salário mostra o valor livre após débitos e faturas. Para conferir o salário previsto, escolha Próximo em Distribuição.

| Área | Pergunta que responde | Ação |
| --- | --- | --- |
| Visão do ciclo | Quanto posso gastar até o salário e quanto sobrará do próximo? | Alterne entre Agora e Próximo e consulte o gráfico, os cinco últimos realizados do ciclo e os cinco primeiros eventos pendentes. |
| Lançamentos | Onde está um gasto, inclusive fora do ciclo? | Busque pela descrição. Abra a linha para editar, confirmar, repetir hoje ou excluir. |
| Agenda | O que está pendente? | Veja atrasados, previstos, fechamento e vencimento. Uma previsão abre o lançamento. Uma data de fatura abre Faturas. |
| Faturas | O que compõe cada cobrança? | Expanda a data de vencimento. Use Pagar quando a fatura estiver fechada e pendente. |
| Recorrências | Quais ocorrências foram geradas? | Expanda a série. Edite só aquela ocorrência ou as próximas previstas. |
| Relatórios | Quanto movimentou cada meio neste ciclo? | Expanda débitos e créditos realizados de conta e cartão. |
| Ajustes | Como conferir ou proteger os dados? | Configure saldo, categorias, dias, conta na nuvem e backups. |

O ciclo padrão vai de 25 a 24. O saldo calculado começa no saldo inicial e considera os lançamentos realizados da conta desde a data de início. A conferência com o banco apenas informa a diferença.

**Agora** desconta do saldo os débitos previstos até o fim do ciclo, inclusive atrasados, e faturas ainda devidas até essa data. Créditos previstos não aumentam o disponível. O aviso de salário pode aparecer no próprio dia do recebimento. O percentual mostra a parcela que ainda resta do total representado no anel.

**Próximo salário** desconta do salário previsto as faturas que vencerão no próximo ciclo e os débitos previstos em conta desse ciclo. Uma assinatura no cartão entra pela fatura. Fechamento e vencimento na agenda representam fases da mesma cobrança. Não some as duas linhas. Também não some o relatório da conta ao do cartão para medir despesas, pois o primeiro inclui o pagamento da fatura.

**Exemplo de conferência.** Se o saldo em conta é R$ 4.775,74 e há R$ 1.200,00 comprometidos, ficam R$ 3.575,74. Uma compra de R$ 300 no cartão com vencimento no ciclo seguinte reduz o livre do próximo salário em R$ 300 e preserva o disponível atual.

## Cadastro e correções

1. Em Novo lançamento, escolha tipo, valor, descrição, categoria, meio e data. Digite 2270 para R$ 22,70. Confira a marca Previsto.
2. Para salário ou mensalidade, escolha Todo mês. Valores variáveis exigem data final. A confirmação pode atualizar as previsões seguintes. Para compras parceladas, informe o total ou o valor de cada parcela e a posição atual. O resto em centavos vai à primeira parcela.
3. Confirme pagamentos e recebimentos com o valor efetivo. A passagem do tempo não confirma lançamentos. Alterações de série preservam realizados. Arquivar uma categoria mantém o histórico.
4. Antes de alterar fechamento ou vencimento, faça backup. Esses dias também afetam a classificação de compras antigas.

## Conectar iPhone e computador

O administrador precisa concluir a [ativação técnica](tecnica.md). Sem configuração, o app mostra **Somente local**. Não há integração com o banco.

1. No aparelho que tem o histórico correto, entre em Ajustes → Conta e sincronização com o e-mail e senha provisionados. Confira a conta e o número de lançamentos.
2. Se a nuvem estiver vazia, escolha **Usar dados deste aparelho** e confirme o envio. Aguarde Sincronizado.
3. No segundo aparelho, entre na mesma conta e selecione **Usar dados da nuvem**. Salve a cópia anterior oferecida. Confira o saldo, as parcelas e as categorias. Nunca envie uma base vazia por cima do histórico.
4. Faça uma alteração de teste, volte ao painel e confira o outro aparelho. Em Ajustes, use Sincronizar agora para antecipar a consulta. Sair mantém os dados locais acessíveis. Use somente em perfil pessoal.

**Sem conexão.** Continue lançando. Após reconectar, volte ao painel com a sessão ativa. A hora em Sincronizado indica a última conferência bem-sucedida. Se ficar pendente, confira a internet, a sessão e a configuração. Evite editar nos dois aparelhos até concluir.

**Conflito.** O app pausa e mostra quantidades e data da cópia remota. A escolha vale para a base inteira. Faça um backup separado de cada aparelho, escolha qual versão manter e registre manualmente os itens exclusivos da outra. Cancelar preserva a situação atual. O download ou compartilhamento precisa ser concluído pelo usuário.

**Recuperação.** JSON restaura a base inteira. Excel é para leitura. A sincronização replica exclusões e restaurações. Para recuperar, interrompa as edições nos outros aparelhos, guarde um backup atual, restaure o JSON correto e confira antes de voltar ao painel. Faça backup semanal mesmo com nuvem.

## Aceite após ativação

- Conferir os mesmos totais no iPhone e no computador usando a mesma base e data.
- Confirmar uma previsão no computador e verificar a mudança no iPhone.
- Editar offline e reconectar. O novo valor deve aparecer uma única vez.
- Editar nos dois aparelhos desconectados. A segunda sincronização deve pedir decisão.
- Testar restauração e cancelamento com dados fictícios antes de migrar dados pessoais.
