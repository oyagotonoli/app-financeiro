# Financeiro 2.0 • Manual técnico e implantação

## Arquitetura

Um build Vite/React/TypeScript atende iPhone e desktop. O GitHub Pages hospeda os arquivos estáticos. Dexie mantém a base IndexedDB financeiro na origem do navegador. O service worker guarda os recursos do build. Chamadas HTTPS ao Supabase estão fora da origem do cache.

| Camada | Responsabilidade |
| --- | --- |
| src/ui/telas/TelaInicio.tsx e Painel.tsx | Painel compartilhado com navegação inferior abaixo de 940 px e lateral a partir de 940 px. Resumo.tsx apresenta os cálculos de saldo, ciclo e fatura. Rosquinha.tsx exibe o período selecionado. |
| src/domain | Datas locais AAAA-MM-DD, centavos inteiros, ciclo, saldo, fatura, rosquinhas, recorrências e agenda. |
| src/services | Casos de uso, backup, validação de cópias e decisão de sincronização. |
| src/data | Repositórios local e memória, cliente Supabase e operações condicionais. |
| src/ui/sincronizacao.tsx | Sessão, temporizadores, escolha de versão, exportação preventiva e status. |

**Modelo.** Configuração referencia a categoria do salário. Cartão referencia a conta de pagamento. Categoria pode apontar para uma categoria principal. Cada lançamento pertence à conta ou ao cartão e pode ter vínculo com uma série. O pagamento referencia cartão e competência. As faturas são calculadas. Uma série materializa as parcelas ou as previsões até o horizonte de doze meses, ampliado na inicialização. O contrato completo está em [tipos.ts](../src/domain/tipos.ts).

## Preparar e publicar

1. Use Node 24 e npm. Execute `npm ci`, `npm test`, `npm run build`. Use `npm run dev` para desenvolvimento e `npm run preview` para testar o build com cache. Sem variáveis, o modo local funciona normalmente.
2. Em um projeto Supabase dedicado, execute uma vez o [SQL da migração](../supabase/migrations/001_financeiro.sql) no editor SQL. Verifique RLS ativa e a política somente_dono. Desative cadastro público e crie manualmente o usuário pessoal no Auth com e-mail confirmado e senha forte. O app oferece login, sem tela pública de cadastro. A administração e recuperação da conta ficam no Supabase.
3. Configure as duas variáveis **antes do build**. Para testes locais use .env.local, ignorado pelo Git. Para Pages use variáveis de repositório do GitHub Actions. O workflow publicar.yml injeta os dois valores no build.

```dotenv
VITE_SUPABASE_URL=https://REFERENCIA.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_SUBSTITUIR
```

Troque a referência pelo identificador real em minúsculas. Use a URL HTTPS padrão e a chave publicável. Tudo com prefixo VITE_ pode ser lido pelo navegador. Nunca use chave secreta, service_role, senha de banco ou token administrativo. Não coloque backups, sessões ou credenciais no Git.

4. Teste primeiro em ambiente isolado com dados fictícios. Confira login, gravação e leitura em dois perfis. Teste que o usuário B não vê a linha de A e que anônimos não acessam a tabela. Confirme que nenhum dado real entrou nos logs ou no build.
5. Com Pages configurado para GitHub Actions, o proprietário publica com `git push` na main. Alterar variáveis exige novo build. Confira o workflow e a versão em Ajustes. No iPhone aceite a atualização e siga o [guia de migração funcional](funcional.md).

## Protocolo de sincronização

- A tabela public.financeiro tem uma linha por usuário. dono é chave primária ligada a auth.users. conteudo guarda texto JSON com formato app-financeiro, versão 1 e dados. O texto conserva a ordem de serialização comparada entre leituras. revisao é UUID renovado pelo banco em cada atualização. atualizado_em é horário do servidor.
- RLS compara dono com auth.uid(). O papel authenticated pode ler a própria linha, inserir dono e conteúdo e alterar só conteúdo. O cliente não recebe permissão de exclusão da linha. A remoção administrativa do usuário apaga a linha por cascata.
- A base local é lida em transação. O navegador grava em localStorage, sob financeiro.vinculo.v1, o identificador do dono, a revisão e um resumo SHA-256 da última base sincronizada. O resumo detecta mudança e não cifra o conteúdo. A sessão fica sob gestão do cliente Supabase. Um perfil já vinculado rejeita sincronização com outro dono.
- A primeira conexão exige confirmação. Dados coincidentes atualizam a referência. Se só o aparelho mudou, a gravação exige a revisão anterior. Se só o servidor mudou, o download valida a estrutura e compara novamente a base local dentro da transação de substituição. Uma revisão concorrente impede a gravação. Uma edição local concorrente cancela a substituição.
- Se ambos mudaram, o app pausa. A decisão inclui hash e revisão para evitar aplicar uma escolha obsoleta. A versão descartada é oferecida como JSON. Uma sincronização normal preserva ultimoBackupEm.
- Consulta automática no painel visível, após modificações locais agrupadas por 650 ms, retorno à tela, reconexão e a cada 60 segundos. Em Ajustes há envio manual. Em falhas a base local permanece disponível. Não há serviço permanente em segundo plano.

## Limites e operação

A cópia integral simplifica a consistência de dados relacionados, inclusive exclusões. Cada consulta transfere a base e a tabela aceita até 5 MiB por usuário. Antes de crescer, medir tráfego e migrar para leitura de revisão e alterações incrementais. Não há mesclagem automática, histórico remoto de versões, criptografia ponta a ponta ou bloqueio local por senha. Administradores do projeto têm acesso aos dados. Não hospede aplicações não confiáveis na mesma origem, porque o armazenamento do navegador é compartilhado por origem.

Em incidente, interrompa as edições e exporte JSON nos aparelhos. Para desabilitar a integração, saia nos clientes e retire as variáveis do próximo build. Clientes offline podem conservar o build anterior. Revogue o acesso no servidor se necessário. Não remova a tabela nem limpe o navegador antes de validar a recuperação.

## Verificação

Vitest cobre o domínio e serviços. painel.test.ts compara a renderização React das duas larguras. sincronizar.test.ts usa dois repositórios e transporte simulado. pwa/banco.test.ts executa a migração em PostgreSQL temporário via PGlite com auth.uid() simulado. Esses testes não cobrem o serviço de autenticação hospedado, políticas reais do projeto ou o ciclo de vida do Safari. Execute o roteiro de aceite funcional depois de configurar o ambiente.
