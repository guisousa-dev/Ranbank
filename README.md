# Ranbank Future Lab

Aplicação acadêmica que combina uma interface bancária com módulos interativos sobre segurança digital, IA, Big Data, IoT, nuvem, automação, sustentabilidade, RA/VR, robótica, autenticação, Open Finance e auditoria encadeada.

## Links

- Site: https://ranbank.com.br
- Fundação (cursos): https://ranbank.com.br/fundacao/cursos
- Endereço antigo, que continua no ar: https://www.ranbank-future-lab.workers.dev
- Repositório: https://github.com/guisousa-dev/Ranbank

## Recursos principais

- Conta demo criada pelo próprio usuário, login multiusuário por CPF ou conta, sessão persistente e PIN transacional separado.
- Recuperação do PIN de acesso por código enviado ao e-mail cadastrado, ou pelo PIN transacional.
- Cartão "Banco fictício" no canto da tela também dentro do banco (login e conta), como no site e na Fundação.
- Administração de contas com listagem, desativação, reativação e remoção lógica com anonimização.
- Pix entre duas contas com resolução do destinatário, idempotência, liquidação atômica e comprovante.
- Gerenciamento de chaves Pix por e-mail, CPF, telefone ou chave aleatória.
- Extrato pesquisável, cartão virtual com controle de limite e cofrinho.
- Notificações persistentes com atualização em tempo real via SSE.
- RanFlow com execuções persistidas e trilha automática para cada Pix.
- Future Lab com IA explicável, Big Data, IoT, nuvem, automação e cibersegurança.
- Open Finance com consentimentos revogáveis e visão consolidada.
- Ledger de auditoria com hashes encadeados e jornada antifraude integrada.
- Aplicação web instalável (PWA), com atalho próprio e tela offline segura.
- Portal de Impacto com projetos sociais simulados, critérios de seleção, metas e referências públicas oficiais.

## Arquitetura

- **Frontend:** React 19, TypeScript e Vinext.
- **Backend:** Java 21 e Spring Boot 3.5.
- **Banco:** H2 para desenvolvimento local e PostgreSQL para ambientes persistentes, com migrations Flyway.
- **Chatbot:** base educacional local, sem API externa.

## Executar localmente

No Windows, use `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/start-local.ps1`
para verificar os pré-requisitos e iniciar frontend e backend juntos. Veja
[operação e estabilidade](OPERACAO_ESTABILIDADE.md) para diagnóstico, limites e hospedagem.


Use Node.js 22.13 ou superior e Java 21 (confira com `node --version` e
`java -version`). Se houver mais de um Java instalado, configure `JAVA_HOME`
para o JDK 21 e adicione seu diretório `bin` ao `Path` do terminal do backend.

Crie `.env.local` na raiz com a configuração local do frontend:

```text
NEXT_PUBLIC_API_URL=/api
RANBANK_BACKEND_URL=http://localhost:8080/api
```

O backend usa H2 local por padrão, sem precisar configurar PostgreSQL.

Backend:

```powershell
cd backend
mvn spring-boot:run
```

Frontend, em outro terminal:

```powershell
npm install
npm run dev
```

Abra `http://localhost:3000`.

Se as dependências já estiverem instaladas e o comando `npm` não estiver no
`Path`, o frontend também pode iniciar com `node node_modules/vinext/dist/cli.js dev`.
A integração da Cloudflare é ativada nos builds e no script
`deploy:cloudflare`. O desenvolvimento local usa o servidor Node.js.

### Só o site e a Fundação (sem o backend Java)

Para mexer nas páginas e nos cursos basta o Node.js 22:

```powershell
npm ci
npm run dev
```

Sem banco configurado, as rotas que usam o Postgres (`/api/health`, login da
Fundação, certificados) respondem 503. O resto do site funciona normalmente.

Antes de enviar uma mudança, rode as três checagens:

```powershell
npx tsc --noEmit
npm run lint
npm test
```

`npm test` faz o build e roda `tests/*.test.mjs`. Um dos testes carrega todos os
cursos e confere se cada aula segue o padrão (de 2 a 4 objetivos, de 3 a 5
tópicos, atividade e resumo em 3 pontos).

### Fundação RanBank: onde fica cada coisa

- **Catálogo:** `app/foundation-courses.ts` (12 cursos, categorias e trilha inicial).
- **Aulas:** `app/foundation-content/<id do curso>.ts`, registradas em `COURSE_CONTENT`
  (`app/foundation-lessons.ts`, que também descreve o padrão de uma aula).
- **Telas:** `app/FoundationCatalog.tsx` (catálogo e modo aula),
  `app/FoundationQuiz.tsx` (desafio final e certificado),
  `app/FoundationLessonExtras.tsx` ("Ouvir esta aula" e "Encontrou um erro"),
  `app/FoundationCertificateCheck.tsx` (conferir certificado) e `app/foundation.css`.
- **API:** `app/api/[...path]/fundacao.ts` (login com Google, progresso,
  certificados e avisos de erro). As tabelas são criadas sozinhas no Postgres.
- **Regra:** os cursos e os certificados nunca mostram o nome de quem fez o curso.

## Rotas públicas

- `/`: site institucional do RanBank.
- `/banco`: conta digital demonstrativa e Future Lab.
- `/instituto`: tecnologias emergentes, pesquisa e educação.
- `/projetos`: Portal de Impacto e carteira simulada de investimento social privado.
- `/fundacao`: vitrine da Fundação RanBank.
- `/fundacao/cursos`: catálogo e aulas (`?curso=<id>&aula=<n>` abre uma aula).
- `/fundacao/certificado`: confere um certificado pelo código.
- `/seguranca`: Central de Segurança RanBank.
- `/privacidade`: política de privacidade e preferências de cookies.

As iniciativas, metas e possíveis parcerias apresentadas em `/projetos` são
educacionais e demonstrativas. A página referencia fontes públicas oficiais sem
indicar vínculo, certificação ou parceria institucional.

## Acesso demonstrativo

```text
CPF: 123.456.789-09
PIN de acesso: 2580
Senha de 4 dígitos para Pix: 7314
```

O login cria uma sessão temporária persistida e envia apenas o token em cookie `HttpOnly`. O PIN de acesso e a senha
transacional são diferentes e ficam armazenados no H2 somente como hashes BCrypt.
Após cinco tentativas de login ou três tentativas da senha transacional, a respectiva
credencial é bloqueada temporariamente. Todas as credenciais são fictícias.

Na tela de login também é possível criar uma nova conta educacional. E-mail, CPF e telefone
são cadastrados automaticamente como chaves Pix, e a conta recebe saldo inicial fictício.
Os campos de CPF e telefone aplicam a máscara brasileira durante a digitação. Para demonstrar uma
transferência a partir da conta de apresentação, use `maria@ranbank.demo` como destino.
O link **Esqueci meu PIN** manda um código de 6 dígitos para o e-mail cadastrado na conta
(vale 15 minutos, uma vez só, com até 5 tentativas; no máximo um código por minuto). Sem acesso
ao e-mail, dá para usar o CPF ou a conta, o e-mail cadastrado e o PIN transacional. As duas
formas invalidam as sessões anteriores da conta. Rodando `npm run dev:banco`, o código aparece
no terminal da API em vez de ir por e-mail.

Depois de entrar, use **Gerenciar minhas chaves** na área Pix. Contas administrativas
também exibem **Gerenciar contas** no Future Lab. A exclusão é lógica: os dados pessoais
são anonimizados, as sessões e chaves Pix são removidas e o histórico financeiro é mantido.

## Endpoints evolutivos

- `POST /api/demo-accounts`: cria e autentica uma conta educacional.
- `POST /api/auth/recover-pin/email`: manda o código de recuperação para o e-mail cadastrado.
- `POST /api/auth/recover-pin/code`: confere o código e define o novo PIN de acesso.
- `POST /api/auth/recover-pin`: redefine o PIN de acesso após validar e-mail e PIN transacional.
- `GET`, `POST` e `DELETE /api/pix/keys`: lista, cria e remove chaves da conta autenticada.
- `GET /api/pix/recipients/resolve`: confirma o recebedor antes do Pix.
- `POST /api/pix/transfers`: transfere com `Idempotency-Key` e PIN transacional.
- `GET /api/pix/transfers/{id}/receipt`: recupera o comprovante.
- `GET /api/notifications` e `GET /api/notifications/stream`: central e SSE.
- `GET /api/automation/executions`: histórico persistido do RanFlow.
- `GET /api/admin/insights/summary`: métricas globais restritas ao papel administrativo.
- `GET /api/admin/accounts`: lista contas para a administração.
- `PATCH /api/admin/accounts/{id}/status`: desativa ou reativa uma conta.
- `DELETE /api/admin/accounts/{id}`: remove logicamente e anonimiza uma conta.

## Qualidade e persistência

- Nove migrations Flyway criam o esquema e suas relações em H2 ou PostgreSQL.
- Testes de integração cobrem autenticação, recuperação de PIN, ciclo de vida das contas,
  chaves Pix, idempotência, reset bilateral e migrations.
- O teste PostgreSQL usa Testcontainers e é executado automaticamente quando Docker está disponível.
- O `render.yaml` provisiona um PostgreSQL gerenciado e injeta as credenciais sem gravá-las no repositório.

## Variáveis de hospedagem

Frontend:

```text
NEXT_PUBLIC_API_URL=https://endereco-do-backend/api
```

Backend:

```text
PORT=8080
H2_CONSOLE_ENABLED=false
APP_CORS_ALLOWED_ORIGIN_PATTERNS=https://endereco-do-frontend
RANBANK_DEMO_LOGIN_ID=12345678909
RANBANK_DEMO_ACCESS_PIN=2580
RANBANK_DEMO_TRANSACTION_PIN=7314
RANBANK_SESSION_MINUTES=30
```

Configure `APP_CORS_ALLOWED_ORIGIN_PATTERNS` somente com as origens exatas dos
frontends autorizados, separadas por vírgula. Não use curingas como
`https://*.onrender.com` junto de cookies de sessão com credenciais.

Para PostgreSQL, ative o perfil e informe uma URL JDBC:

```text
SPRING_PROFILES_ACTIVE=postgresql
SPRING_DATASOURCE_URL=jdbc:postgresql://host:5432/ranbank
SPRING_DATASOURCE_USERNAME=ranbank
SPRING_DATASOURCE_PASSWORD=senha-segura
```

Como alternativa, o backend aceita `DATABASE_URL` no formato
`postgresql://usuario:senha@host:5432/banco`. Esse é o formato injetado pelo Blueprint
atual do Render e também é aceito pelo Neon. Para o Neon, prefira a URL agrupada
(`-pooler`) da região de São Paulo.

Conta da Fundação (login com Google), no Worker da Cloudflare:

```text
GOOGLE_CLIENT_ID=<ID do cliente OAuth, termina em .apps.googleusercontent.com>
GOOGLE_CLIENT_SECRET=<chave secreta do cliente; cadastre como segredo, nunca no código>
```

As duas ficam em Workers & Pages > www > Settings > Variables and Secrets. No Google
Cloud, o cliente OAuth precisa aceitar a volta em `https://ranbank.com.br/api/auth/google/callback`
(e em `www.` e `http://localhost:3000`, se usar). As tabelas da Fundação (`foundation_users`
e `foundation_sessions`) são criadas sozinhas no Neon no primeiro acesso.

### Código de professor (Turmas)

Cadastre `CODIGO_PROFESSOR` como Secret no Worker. Só cria turma quem digitar esse código ao
criar a conta (campo opcional) ou depois, em Turmas > **Sou professor**. Sem a variável,
qualquer adulto cria turma. Quem já tinha turma continua podendo criar.

Cada turma nasce com R$ 2.000 no caixa, que não aumentam quando alguém entra. A carteira do
aluno é o saldo da própria conta, o aluno fica em uma turma por vez, e ao sair ou quando a
turma é encerrada o dinheiro continua na conta dele.

### E-mail de recuperação (Esqueci meu PIN)

O código sai por SMTP, de um e-mail educacional (ou qualquer outro). Cadastre no Worker,
em Workers & Pages > www > Settings > Variables and Secrets:

```text
SMTP_HOST=smtp.gmail.com          # Google Workspace for Education; Microsoft 365: smtp.office365.com
SMTP_PORT=465                     # 465 (SSL) ou 587 (STARTTLS, o do Microsoft 365)
SMTP_USER=professor@escola.edu.br
SMTP_PASS=<senha de app; cadastre como segredo, nunca no código>
SMTP_FROM_NAME=RanBank (banco fictício)   # opcional
SMTP_FROM=                                # opcional, se o remetente for outro endereço
```

**Recomendado (contas do Senac e de outras escolas):** mandar de um endereço do próprio
`ranbank.com.br` pelo Resend (gratuito até 100 e-mails por dia). Os códigos continuam chegando
no e-mail educacional de cada aluno. Crie a conta em resend.com, adicione o domínio
`ranbank.com.br` (a configuração automática com a Cloudflare cria os registros DNS), gere uma
API key e cadastre:

```text
SMTP_HOST=smtp.resend.com
SMTP_PORT=465
SMTP_USER=resend
SMTP_PASS=<API key do Resend>
SMTP_FROM=nao-responda@ranbank.com.br
```

No Google, a senha de app é criada em Conta do Google > Segurança > Senhas de app (precisa da
verificação em duas etapas ligada; em algumas escolas, o administrador precisa liberar). No
Microsoft 365, o administrador precisa permitir "SMTP autenticado" para a caixa usada. Sem
essas variáveis, o site continua funcionando e a tela de recuperação oferece o PIN transacional.

O backend contém um `Dockerfile` pronto para serviços compatíveis com contêineres Java.
Na publicação recomendada, o frontend usa `/api` e encaminha as chamadas para a URL HTTPS
do backend definida em `RANBANK_BACKEND_URL`.

## Instalar no celular

O cache offline e o convite de instalação estão temporariamente desativados nesta
versão para evitar que instalações antigas preservem telas e erros já corrigidos.
O acesso atual deve ser feito pelo navegador. As instruções abaixo se aplicam quando
a instalação PWA voltar a ser habilitada.


Em uma versão publicada por HTTPS, abra o Ranbank no Chrome ou Edge e use o botão
**Instalar Ranbank**. No Android, a opção também aparece em **Adicionar à tela inicial**.
No iPhone, abra no Safari, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.
O aplicativo instalado continua sendo uma aplicação web: operações bancárias exigem conexão
e a tela offline não guarda respostas da API nem dados financeiros no cache.

## Hospedagem sem tela de espera

A publicação recomendada usa Cloudflare Workers no frontend, Cloud Run em São Paulo para a
API e Neon em São Paulo para o PostgreSQL. Durante eventos, mantenha uma instância mínima da
API e limite a escala máxima; depois, volte a instância mínima para zero para reduzir custos.
O procedimento completo, incluindo migração dos dados, teste de carga e rollback para o
Render, está em `DEPLOY_CLOUD_GRATUITO.md`. O plano gratuito pode cobrir uso leve, mas manter
uma instância ativa no Cloud Run pode gerar uma pequena cobrança.
