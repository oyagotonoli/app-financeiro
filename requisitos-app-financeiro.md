# Requisitos — App Gestor Financeiro Pessoal

Versão 2.0 · 16/12/2026 · Autor: Yago (com apoio do Claude)

> **Novidades da v1.1:** inclui as decisões da revisão do plano (seção 11). Os trechos afetados nas seções 3 a 5 foram ajustados e indicam a decisão correspondente, por exemplo "(C4)".

## 1. Visão geral

App pessoal de controle financeiro para **iPhone**, com lançamentos manuais. Ele responde a duas perguntas:

1. **"Agora":** quanto ainda posso gastar até o salário cair (dia 25), sem mexer no que já está comprometido?
2. **"Próximo salário":** quanto do salário que ainda vai cair já está reservado (fatura do cartão e compromissos fixos)?

O app é **uso pessoal e projeto de aprendizado**. Não haverá distribuição nem loja de apps. O usuário é Business Analyst e quer entender as decisões de arquitetura. **Explique cada decisão técnica relevante** enquanto constrói.

## 2. Princípios e restrições

- **Sem integração bancária.** Nenhuma API, Open Finance ou conexão com banco. Todo dado entra manualmente.
- **O app é a fonte da verdade.** Se o saldo não bater com o banco, o usuário corrige os lançamentos. Não existe ajuste automático.
- **Local por padrão.** Sincronização opcional após login e confirmação explícita (seção 12).
- **Preparado para crescer.** A arquitetura deve permitir, no futuro, trocar o armazenamento local por nuvem com login sem reescrever as telas (ver seção 8).
- **Dinheiro de terceiros fica fora.** O aluguel da casa do pai, a caixinha de reformas, os repasses ligados a ele e as compras de terceiros no cartão do usuário não são lançados. Ver a premissa P1.

## 3. Conceitos e regras de negócio

### 3.1 Contas e meios

| Meio | Comportamento |
|---|---|
| **Conta corrente** | Débitos e créditos alteram o saldo na data do lançamento. |
| **Cartão de crédito** | A compra não altera o saldo na hora. Ela entra na **fatura** do ciclo e só sai da conta quando a fatura é paga. |

### 3.2 Ciclo do salário e do cartão

- O **salário** cai todo **dia 25**. Deve ser configurável.
- A **fatura do cartão fecha no dia 24** e é paga no dia 25 com o salário. Os dois dias devem ser configuráveis.
- **Ciclo** = do dia 25 de um mês ao dia 24 do mês seguinte. Todas as visões giram em torno do ciclo, não do mês do calendário.
- Uma compra no cartão feita entre o dia 25 e o dia 24 do mês seguinte pertence à fatura paga no dia 25 seguinte.
- O pagamento da fatura é um débito na conta corrente, ligado à fatura (e não às categorias, para não contar o gasto duas vezes).
- **(C3)** O ciclo do cartão é calculado à parte, pelo dia de fechamento. A fatura entra no "Próximo salário" quando o **vencimento** dela cai no próximo ciclo do salário. Com fechamento no dia 24 e vencimento no dia 25, o resultado é igual ao descrito acima.
- **(L7)** Se um dia configurado não existir no mês (ex.: 31 em fevereiro), vale o último dia do mês. Fins de semana e feriados não deslocam datas no MVP.

### 3.3 Lançamento

Campos mínimos: data, descrição, valor, tipo (débito ou crédito), meio (conta corrente ou cartão), categoria, status (**previsto** ou **realizado**) e observação opcional.

- Qualquer lançamento pode ser **editado ou excluído**. Os totais recalculam na hora.
- Um lançamento previsto vira realizado quando o usuário **confirma**, podendo ajustar o valor final.
- **(C5)** Nada vira realizado sozinho. Um previsto com data passada continua previsto e aparece marcado como **"atrasado"** na lista.
- **(L6)** Qualquer lançamento pode ser **repetido**: o botão "Repetir lançamento" cria uma cópia com a data de hoje (útil para o commute, lançado cerca de 17 vezes por mês).

### 3.4 Previstos: recorrências e parcelas

| Tipo | Exemplo | Valor | Fim |
|---|---|---|---|
| **Recorrente variável** | Entrada do apartamento (Trisul), evolução de obra (Caixa) | Muda mês a mês | Data final obrigatória |
| **Recorrente fixo** | Adestrador, assinaturas, salário | Igual todo mês | Data final opcional |
| **Parcelado** (cartão) | Geladeira em 10x | Fixo por parcela | Calculado pelo nº de parcelas, exibindo "3/10" |

Regras:
- O app gera automaticamente os lançamentos **previstos** de cada recorrência e parcela nos ciclos futuros.
- Ao editar uma ocorrência, o usuário escolhe **"só esta"** ou **"esta e as próximas"**, como num evento repetido do calendário. Ocorrências passadas não mudam.
- Uma compra parcelada gera todas as parcelas de uma vez, cada uma na fatura correta.
- **Lançamentos avulsos** (por exemplo, a parcela intermediária da Trisul) podem usar a mesma categoria de uma recorrência sem alterar a recorrência.
- Excluir uma recorrência pergunta se as ocorrências futuras previstas devem ser removidas.
- **(L5)** "Ocorrências passadas" é definido pelo **status**: um lançamento **realizado** nunca é alterado por uma edição de série. Previstos atrasados ainda podem ser alterados.
- **(L4)** Na recorrência variável, as ocorrências futuras repetem o **último valor confirmado** até o usuário ajustar.
- **(L1)** Um parcelado pode começar numa parcela já em andamento: o cadastro tem o campo **"parcela atual"** (ex.: 2 de 12).
- **(L2)** No parcelado, o usuário pode digitar o **valor total** ou o **valor da parcela**. Se digitar o total e a divisão não for exata, os centavos que sobram vão na 1ª parcela (ex.: R$ 10,00 em 3x = 3,34 + 3,33 + 3,33).
- **(L6)** No MVP, as recorrências são só mensais. Recorrência semanal fica para depois do MVP.

### 3.5 Saldo

- **Saldo inicial:** informado uma vez, com a data de início do uso.
- **Saldo calculado:** saldo inicial + créditos realizados − débitos realizados da conta corrente.
- **Conferência:** campo opcional onde o usuário digita o saldo que vê no banco. O app **só mostra a diferença** (ex.: "faltam R$ 37 em lançamentos") e não cria lançamento nenhum.

### 3.6 Categorias

Padrão inicial (editável: criar, renomear, mudar a cor e arquivar).

**(L3)** Subcategorias são categorias com uma categoria-pai (`categoriaPaiId`). Gráficos agrupam pela categoria principal, e a subcategoria herda a cor da categoria-pai.

| Categoria | Cor sugerida | Subcategorias de exemplo |
|---|---|---|
| Apartamento | Azul | Entrada (Trisul), Evolução de obra (Caixa), Parcela intermediária |
| Compromissos mensais | Laranja | Adestrador, Parcelas |
| Essenciais | Verde-água | Commute (Uber + ônibus), Saúde, Assinaturas |
| Lazer e compras | Amarelo | Comida e rolês, Compras e roupa |
| Imprevistos | Roxo | — |
| Receitas | — | Salário, Bônus, Outras entradas |

A cor da categoria é a mesma em todos os gráficos e listas.

## 4. Telas

### 4.1 Início (tela principal)

Ela contém exatamente estes elementos:

1. **Duas rosquinhas lado a lado** (ou empilhadas em telas estreitas):
   - **"Agora (até dia 25)"**, considerando **só a conta corrente (C1)**
     - Total = saldo no início do ciclo + créditos **realizados** do ciclo. Créditos previstos, inclusive o salário, só entram depois de confirmados **(C5)**.
     - Fatias: gastos realizados da conta corrente no ciclo por categoria, mais **"Fatura paga (mês)"** em cinza **(C2)**, mais "Comprometido até dia 24" (débitos previstos da conta antes do salário, **inclusive os atrasados (C5)**), mais "Disponível".
     - **Centro:** o valor disponível, em destaque. Se ficar negativo, mostra "Faltam R$ X" em vermelho **(C6)**.
     - Compras no cartão **não** aparecem aqui, só em "Próximo salário" **(C1)**.
   - **"Próximo salário (dia 25)"**
     - Total = salário previsto.
     - Fatias **(C4)**: a fatura do cartão em aberto (lançamentos realizados **e** previstos dela) por categoria, mais os **débitos previstos da conta corrente** no próximo ciclo (Trisul, Caixa…), mais "Livre". Recorrências pagas no cartão (adestrador, assinaturas) entram só pela fatura, nunca duas vezes.
     - **Centro:** o valor livre. Se ficar negativo, mostra "Faltam R$ X" em vermelho.
   - **Alerta "Salário não confirmado" (C5, D3):** aparece na tela inicial a partir do **próprio dia** do salário previsto, enquanto ele não for confirmado.
   - Tocar numa fatia mostra a categoria e o valor.
2. **Botão "Novo lançamento"** em destaque.
3. **Quadro de lançamentos com rolagem interna**: a lista dos lançamentos do ciclo, do mais recente ao mais antigo. Cada linha mostra a data, a descrição, a **categoria (com a cor dela)**, o meio (conta ou cartão), o valor e se é previsto ou realizado. Tocar numa linha abre a edição.

### 4.2 Novo / editar lançamento
- Formulário rápido, para lançar em poucos segundos: o valor vem primeiro, com teclado numérico.
- Campos: valor, descrição, categoria, meio (conta ou cartão), data (padrão: hoje), débito ou crédito, e "repetir" (nenhum, recorrente ou parcelado em N vezes).
- Botões de editar e excluir; nos previstos, o botão "Confirmar pagamento".
- Botão **"Repetir lançamento" (L6)**: duplica o lançamento com a data de hoje.
- No parcelado: campo "parcela atual" **(L1)** e escolha entre digitar o valor total ou o da parcela **(L2)**.

### 4.3 Lançamentos (lista completa)
- Filtros: ciclo, meio (conta corrente ou cartão), categoria e status.

### 4.4 Previstos
- Lista das recorrências e dos parcelamentos ativos, com o valor atual e a data de término.
- **Linha do tempo "quando cada compromisso acaba"**: mostra mês a mês como o custo fixo diminui.

### 4.5 Ajustes
- Saldo inicial e conferência de saldo.
- Dia do salário, dia de fechamento e dia de vencimento do cartão.
- Categorias.
- **Backup:** exportar e importar (ver 5.3), com a data do último backup e um lembrete se passar de 7 dias.

## 5. Requisitos técnicos

### 5.1 Plataforma
- **PWA** (app web instalável) para uso no **iPhone via Safari → "Adicionar à Tela de Início"**. Não é app de loja.
- Layout mobile-first e uso confortável com uma mão.
- Funcionar **offline** depois de instalado.
- Para instalar no iPhone, o app precisa ser servido por HTTPS. Sugira uma hospedagem estática gratuita (ex.: GitHub Pages, Vercel ou Netlify) e explique os passos. A hospedagem estática é separada da sincronização.

### 5.2 Dados
- Armazenamento local no navegador, de preferência **IndexedDB**.
- **Valores em centavos** (inteiros), nunca em ponto flutuante.
- Datas em ISO 8601 e identificador único (UUID) em toda entidade.
- Entidades armazenadas: `Lancamento`, `Categoria`, `Conta`, `Cartao`, `Recorrencia` (com tipo: variável, fixa ou parcelada) e `Configuracao`.
- **(D1)** A `Fatura` é **calculada**, não armazenada: o total vem das compras no cartão; "paga" vem de um débito em conta marcado como pagamento dela; "aberta/fechada" vem da data de hoje.
- **(D2)** A `Configuracao` guarda a **categoria do salário** (padrão: subcategoria "Salário"), usada no total de "Próximo salário" e no alerta.
- **(L9)** O modelo suporta várias contas e vários cartões. A interface do MVP assume uma conta corrente e um cartão.

### 5.3 Backup
- **Exportar** para Excel (.xlsx), com uma aba por entidade, legível no Numbers. Também em JSON, para restauração fiel. CSV é opcional **(L8)**.
- **Importar** a partir do arquivo **JSON** exportado, com confirmação antes de sobrescrever **(L8)**. O xlsx serve só para leitura.

### 5.4 Qualidade
- **Testes unitários para as regras de cálculo**: ciclo, fatura, disponível, livre, recorrências e parcelas. É a parte que não pode errar.
- Código em TypeScript.
- Interface em português do Brasil, moeda em R$ (formato 1.234,56).

## 6. Escopo

### MVP (primeira versão)
Telas 4.1, 4.2 e 4.5 (saldo, configurações do ciclo e backup), regras 3.1 a 3.6, recorrências e parcelas simples.

### Depois do MVP
- Tela de Previstos completa com a linha do tempo (4.4).
- Indicador "% do próximo salário já gasto no cartão" e meta de transição para pagar a fatura sem depender do salário seguinte.
- Tetos por categoria com alerta de estouro.
- Importação de extrato CSV ou OFX.
- Recorrência semanal (ex.: commute) **(L6)**.
- Login e sincronização foram antecipados para a versão 2.0 (seção 12).

## 7. Premissas conhecidas

- **P1:** a fatura no app pode ser menor que a fatura do banco, porque compras de terceiros no cartão do usuário (ex.: um celular parcelado reembolsado mensalmente) não são lançadas. Isso é esperado, não é bug.
- **P2:** valores de recorrências variáveis (Trisul, Caixa) são estimativas até o usuário confirmar o valor real.

## 8. Orientações de arquitetura

- Separe as camadas: **telas → regras de negócio → repositório de dados**. As telas nunca acessam o IndexedDB diretamente.
- Defina uma interface de repositório. A implementação atual é local; uma futura pode ser remota (API ou nuvem) sem mudar as camadas de cima.
- As regras de cálculo ficam em funções puras (sem acesso a dados), para facilitar os testes.

## 9. Dados iniciais de exemplo (opcional)

Para testar com números realistas (valores aproximados de dez/2026):

- Salário líquido: R$ 5.986,18, dia 25 (recorrente fixo)
- Trisul (entrada do apartamento): R$ 1.574,24/mês, recorrente variável até out/2027
- Caixa (evolução de obra): ~R$ 1.200/mês, recorrente variável até nov/2027
- Adestrador: R$ 480/mês, recorrente fixo, pago no cartão
- Geladeira: ~R$ 450 × 10 no cartão, a partir da fatura de dez/2026
- Parcelas menores no cartão: R$ 52,42 (2/12) e R$ 92,19 (1/6)
- Assinaturas: ~R$ 150/mês no cartão
- Commute: ~R$ 22,70 por dia presencial (Uber + 2 passagens de ônibus), cerca de 4 dias por semana, no débito

## 10. Como conduzir o desenvolvimento (para o Claude Code)

1. Leia este documento inteiro. Antes de escrever código, **apresente um plano**: stack sugerida, estrutura de pastas, modelo de dados e ordem de construção. Aponte dúvidas ou conflitos nos requisitos.
2. Construa em etapas pequenas e testáveis, nesta ordem: esqueleto e publicação no GitHub Pages **(C7)** → modelo de dados e regras de cálculo com testes → lançamentos (criar, editar, excluir) → tela inicial com as rosquinhas → recorrências e parcelas → ajustes e backup → PWA completo (offline e ícone).
3. Ao fim de cada etapa, explique o que foi feito e como testar no navegador e no iPhone.
4. Explique as decisões de arquitetura em linguagem simples. O usuário quer aprender com o projeto.

## 11. Decisões da revisão (v1.1)

Decisões tomadas em 06/12/2026, na revisão do plano. Elas prevalecem sobre qualquer trecho anterior que as contradiga.

### Regras de cálculo

| # | Assunto | Decisão |
|---|---|---|
| C1 | Cartão na rosquinha "Agora" | "Agora" considera **só a conta corrente**. Compras no cartão aparecem apenas em "Próximo salário". Evita contar a mesma compra duas vezes. |
| C2 | Pagamento da fatura em "Agora" | Fatia própria, **cinza**, "Fatura paga (mês)". O pagamento não tem categoria, mas reduz o disponível. |
| C3 | Vencimento do cartão configurável | O ciclo do cartão é calculado à parte, pelo **fechamento**. Em "Próximo salário" entram as faturas que **vencem no próximo ciclo do salário**. |
| C4 | Composição de "Próximo salário" | Fatura em aberto (realizados **e** previstos dela) + **débitos previstos da conta corrente** no próximo ciclo. Recorrências pagas no cartão entram só pela fatura. Corrige a v1.0, que listava o adestrador junto das recorrências. |
| C5 | Previstos não confirmados (regra conservadora e assimétrica) | **Créditos previstos** (inclusive o salário) **não entram** no Disponível até serem confirmados; se o salário estiver atrasado, a tela inicial mostra o alerta **"Salário não confirmado"**. **Débitos previstos entram** no comprometido mesmo atrasados. **Nada vira realizado sozinho**; previstos com data passada aparecem como **"atrasado"**. |
| C6 | Disponível negativo | Mostra **"Faltam R$ X" em vermelho**, como o Livre. |

### Processo

| # | Assunto | Decisão |
|---|---|---|
| C7 | Quando publicar | Publicar no **GitHub Pages já na etapa 0**, para testar no iPhone desde o início. O PWA completo (offline e ícone) fica para o final. |

### Lacunas preenchidas

| # | Assunto | Decisão |
|---|---|---|
| L1 | Parcelamento em andamento | Campo **"parcela atual"** no cadastro do parcelado. |
| L2 | Valor do parcelado | Digita-se o **total ou a parcela**. Na divisão do total, os centavos que sobram vão na **1ª parcela**. |
| L3 | Subcategorias | `Categoria` com `categoriaPaiId` opcional. A rosquinha agrupa pela categoria principal, e a cor vem da categoria-pai. |
| L4 | Valor da recorrência variável | Ocorrências futuras repetem o **último valor confirmado**. |
| L5 | "Ocorrências passadas não mudam" | Definido pelo **status**: lançamentos realizados nunca mudam numa edição de série. |
| L6 | Commute | Lançado como **avulso** no MVP, com o botão **"Repetir lançamento"** (cópia com a data de hoje). Recorrência semanal fica para depois do MVP. |
| L7 | Dias 29 a 31 e fins de semana | Dia inexistente no mês vira o **último dia do mês**. Fins de semana e feriados **não deslocam** datas no MVP. |
| L8 | Formatos de backup | **Importação pelo JSON** (restauração fiel). O xlsx, com uma aba por entidade, é para ler no Numbers. CSV é opcional. |
| L9 | Quantidade de contas e cartões | O modelo suporta vários; a interface do MVP assume **uma conta e um cartão**. |

### Ajustes da etapa 1

| # | Assunto | Decisão |
|---|---|---|
| D1 | Entidade `Fatura` | **Calculada, não armazenada.** Total = compras no cartão (realizadas e previstas, menos estornos). Paga = existe débito realizado em conta marcado como pagamento dela. Aberta/fechada = comparação com a data de fechamento. Evita uma segunda "verdade" que poderia ficar desatualizada. |
| D2 | Identificar o salário | A `Configuracao` guarda a **categoria do salário** (padrão: subcategoria "Salário"). |
| D3 | Quando avisar "Salário não confirmado" | A partir do **próprio dia** do salário. Na lista, a marca "atrasado" continua valendo só a partir do dia seguinte. |

### Riscos do iPhone (registrados para referência)

- O Safari e o app instalado na tela de início **não compartilham dados**. Use sempre o app instalado.
- Os dados ficam presos ao endereço do site. Trocar de hospedagem exige restaurar pelo backup JSON.
- Apagar o ícone do app apaga os dados. Por isso o lembrete de backup de 7 dias é essencial. O app pedirá armazenamento persistente (`navigator.storage.persist()`).
- No GitHub Pages gratuito, o **código** fica público. As bases locais não são publicadas. A sincronização envia uma cópia ao Supabase quando ativada.

## 12. Web e sincronização · versão 2.0

Aprovação de 16/12/2026. Esta seção atualiza as restrições da versão 1.1 para desktop e nuvem.

- W1. Mesmo aplicativo e endereço. Layout compacto no iPhone e painel com menu lateral em janelas de pelo menos 940 px.
- W2. Visão do ciclo com rosquinhas, saldos, últimos realizados e agenda. Consultas de lançamentos, faturas, séries e relatórios. Ajustes e cadastro compartilhados.
- S1. Login opcional por e-mail e senha em dispositivos pessoais. Banco local disponível offline. Confirmação antes do primeiro envio ou substituição.
- S2. Sincronização de toda a base financeira por conta. Alterações concorrentes exigem escolha explícita da versão a preservar. Exportações manuais continuam disponíveis.
- S3. Um usuário por perfil local. Encerrar sessão mantém dados no aparelho. Não usar em computador compartilhado.

Detalhes e critérios de aceite em [Guia funcional](docs/funcional.md) e [Manual técnico](docs/tecnica.md).
