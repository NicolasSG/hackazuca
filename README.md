# Hackazuca

Um site que reúne hackathons abertos a quem está no Brasil.

Uma coleta automática procura eventos com IA na web e confere cada um na página de origem. Uma segunda IA precisa citar os trechos que comprovam nome, datas e local, e o código confere se esses trechos existem mesmo na fonte. Tudo fica salvo como **pendente**: nenhum evento entra no site sem a aprovação do administrador.

O projeto tem duas partes: o **back-end**, uma API REST com cadastro, login, favoritos e a revisão dos eventos coletados, e o **front-end**, o site em React, com a lista dos eventos, os favoritos de cada pessoa e a página de revisão do administrador.

## Endereços

- Site: https://hackazuca-frontend.vercel.app
- API: `https://hackazuca.vercel.app/api` (a lista pública, que não pede login: https://hackazuca.vercel.app/api/hackathons)

## O site

| Página | Quem vê | O que tem |
|---|---|---|
| `/` | todos | Os hackathons aprovados, com filtros (Situação, Duração, Formato) e ordenação, feitos no navegador. No celular, os filtros ficam atrás de um botão "Filtros", que mostra quantos estão ativos, e os cards aparecem logo abaixo do título. Cada card mostra a data que importa agora, o local, a organização, os temas, as datas, quem pode participar, a premiação, o link para o site do evento e o coração de favoritar, no canto superior direito. Para o administrador, um lápis no canto inferior esquerdo abre a correção do evento ali mesmo, sem ir até `/admin`. |
| `/favoritos` | quem entrou | Os eventos que a pessoa salvou. Sem login, a página leva para `/` com o popup "Entrar" aberto e, depois do login, volta para `/favoritos`. |
| `/admin` | administrador | A revisão dos eventos coletados, separados em pendentes, aprovados e rejeitados. Cada evento mostra o parecer da IA, os trechos que comprovam cada campo, um possível evento repetido e as datas que mudaram na fonte. Dá para aprovar, rejeitar (com motivo) e corrigir os dados. |
| `/como-conferimos` | todos | Como a coleta e a revisão funcionam |

- **Entrar e criar conta** abrem em popups, com validação nos campos. Criar a conta já faz o login.
- **O login fica salvo:** o token vai para o `localStorage` e é conferido com a API (`/users/me`) sempre que o site abre. "Sair" apaga o token e volta para `/`.
- **No celular, o cabeçalho tem um menu:** para quem entrou, o botão de menu abre um painel com o nome, Revisão (para o administrador), Favoritos e Sair. Sem login, "Entrar" continua à vista.
- **Tema claro e escuro:** o botão redondo do cabeçalho, antes da conta, troca o tema (lua no claro, sol no escuro). A escolha fica salva no `localStorage`; até a pessoa escolher, o site segue o tema do sistema, inclusive quando ele muda com o site aberto. Um script no `index.html` aplica o tema antes de a página aparecer, para o tema escuro não piscar claro ao abrir.
- **Todas as chamadas à API** estão em `frontend/src/utils/api.js`, feitas com `fetch`. Quando uma falha, o site mostra a mensagem da API ou um aviso de conexão.
- **Para ver a página de revisão,** crie uma conta no site, rode `npm run make-admin -- <seu e-mail>` em `backend/` e recarregue a página. O link "Revisão" aparece no cabeçalho.
- **Localmente, o banco começa vazio:** os eventos aparecem depois de uma coleta (que gasta créditos do OpenRouter) e da aprovação em `/admin`. O site publicado já tem os eventos aprovados.

## Tecnologias

- **Site:** React 19, React Router 8 e Vite 8, com CSS puro organizado em blocos BEM. Fontes Fraunces e Inter, servidas junto com o site (SIL Open Font License).
- **API:** Node.js 22.12 ou mais novo, Express 5, MongoDB com Mongoose 9
- **Segurança:** JWT (jsonwebtoken), senhas com bcryptjs, helmet, limite de requisições (express-rate-limit), CORS só para o endereço do site
- **Validação:** esquemas do Joi checados num middleware próprio (`middlewares/validation.js`) antes de cada controller, e os validadores do Mongoose antes de salvar
- **Logs:** winston e express-winston
- **Coleta:** OpenRouter (busca na web com Gemini, conferência com Claude Haiku) e cheerio para ler as páginas
- **Qualidade:** ESLint com `airbnb-base` e testes com `node --test`

## Como rodar

Você vai precisar de:

- **Node.js 22.22 ou mais novo.** O React Router 8 pede a 22.22. A API sozinha roda a partir da 22.12.
- **MongoDB** rodando em `localhost:27017`.

```bash
cd backend
npm install
npm run dev     # API em http://localhost:3000/api, reinicia a cada alteração
```

Em outro terminal, o site:

```bash
cd frontend
npm install
npm run dev     # abre o site no navegador, em http://localhost:5173, usando a API local
```

- `npm start` sobe a mesma API sem reiniciar sozinha.
- Em desenvolvimento não é preciso ter `.env`: o `utils/config.js` usa o banco local `hackathons`, um segredo JWT de desenvolvimento e aceita chamadas do site em `http://localhost:5173`.
- Para rodar em modo produção, crie `backend/.env` a partir de `backend/.env.example`, com `NODE_ENV=production`, `DB_URL`, um `JWT_SECRET` longo e `ALLOWED_ORIGINS` (o endereço do site; vários separados por vírgula). O `.env` fica fora do git. Sem uma dessas três variáveis, a API em produção não sobe.

Outros comandos, também dentro de `backend/`:

| Comando | O que faz |
|---|---|
| `npm test` | Roda os testes. Os que usam o banco ficam como "skipped" se o MongoDB estiver desligado. |
| `npm run lint` | ESLint em todo o back-end |
| `npm run make-admin -- <email>` | Dá o papel de administrador a um usuário que já se cadastrou |

Dentro de `frontend/`:

| Comando | O que faz |
|---|---|
| `npm run lint` | ESLint em todo o front-end, com as regras dos hooks do React |
| `npm run build` | Gera o site em `frontend/dist`. Exige `VITE_API_URL` com o endereço da API publicada (a publicada é `https://hackazuca.vercel.app/api`), para o site publicado não chamar `localhost`. |

## Rotas

Todas ficam sob `/api`. As rotas com login exigem o cabeçalho `Authorization: Bearer <token>`, com o token devolvido por `/signin`.

| Método e rota | Login | O que faz |
|---|---|---|
| `POST /signup` | não | Cria um usuário com `email`, `password` (8 a 72 caracteres) e `name` (2 a 30). Devolve `_id`, `email`, `name` e `role`, nunca a senha. |
| `POST /signin` | não | Recebe `email` e `password` e devolve `{ token }`, válido por 7 dias |
| `GET /hackathons` | não | Lista os hackathons aprovados: primeiro os próximos, pela próxima data importante; depois os sem data; por último os que já terminaram, do mais recente ao mais antigo |
| `GET /users/me` | sim | E-mail, nome e papel do usuário logado |
| `GET /favorites` | sim | Os favoritos do usuário, cada um com os dados públicos do hackathon, do mais recente ao mais antigo |
| `POST /favorites` | sim | Salva um hackathon aprovado: `{ "hackathonId": "..." }` |
| `DELETE /favorites/:favoriteId` | sim | Remove um favorito. Só o dono pode remover. |
| `GET /admin/hackathons?status=pending` | admin | Eventos para revisar, com o parecer da IA e os trechos citados (`status` também aceita `approved` e `rejected`) |
| `PATCH /admin/hackathons/:hackathonId` | admin | Aprova ou rejeita um evento e corrige os campos públicos, se for preciso |

Todo erro responde em JSON, no formato `{ "message": "..." }`:

| Código | Quando |
|---|---|
| 400 | Dados inválidos (a mensagem diz quais campos), JSON malformado ou id inválido |
| 401 | Sem login, token inválido ou expirado, e-mail ou senha incorretos |
| 403 | Apagar o favorito de outra pessoa, ou rota de admin para quem não é admin |
| 404 | Usuário, hackathon, favorito ou rota que não existe |
| 409 | E-mail já cadastrado ou hackathon já salvo nos favoritos |
| 413 | Corpo grande demais |
| 429 | Mais de 100 requisições do mesmo IP em 15 minutos |
| 500 | Erro inesperado, com uma mensagem genérica |

### Por que a lista de hackathons é pública

Além de `/signin` e `/signup`, só a `GET /api/hackathons` funciona sem login, porque ela é o conteúdo da página inicial, que qualquer pessoa pode ver.

Essa rota só lê: mostra apenas eventos aprovados e apenas os campos públicos. Nada de parecer da IA, status ou trechos citados. Todas as outras rotas exigem login.

### Administrador

Ninguém vira administrador pela API: o cadastro recusa o campo `role`. Depois de se cadastrar no site, rode `npm run make-admin -- <email>`, que muda o papel direto no banco de `DB_URL`. A permissão é lida do banco a cada requisição, então vale na hora, com o mesmo token.

## Coleta de hackathons

```bash
npm run collect -- --dry-run   # busca e confere, mas não grava nada
npm run collect                # grava os eventos como pendentes
```

- A coleta precisa de `OPENROUTER_API_KEY` em `backend/.env` e gasta créditos do OpenRouter, cerca de US$ 0,15 por coleta. A API funciona sem ela.
- Os eventos do Devpost são conferidos só pelos trechos que a busca devolve: os termos do site proíbem acesso por script.

## Deploy na Vercel

A API roda como uma função da Vercel (Root Directory `backend`), com o banco no MongoDB Atlas. As variáveis `DB_URL`, `JWT_SECRET` e `ALLOWED_ORIGINS` (`https://hackazuca-frontend.vercel.app`) ficam em Environment Variables, no projeto da Vercel. O site é outro projeto da Vercel (Root Directory `frontend`), com `VITE_API_URL` apontando para a API.

Só o endereço do site recebe a permissão de CORS: um navegador em qualquer outro site não consegue ler as respostas da API.

Dois pontos mudam na Vercel, porque a função não tem arquivo `.env` e o disco dela é somente leitura:

- **Segredo do JWT:** fica nas Environment Variables da Vercel, que também ficam fora do git, e o código lê de `process.env` do mesmo jeito. Localmente, o modo produção usa o `backend/.env`.
- **Logs:** localmente, as requisições vão para `backend/request.log` e os erros para `backend/error.log`, os dois fora do git. Na Vercel, as mesmas linhas JSON vão para o console e aparecem na aba Logs do projeto.

## Estrutura

```
backend/
  app.js            ordem dos middlewares e inicialização
  routes/           index.js liga todas as rotas, sob /api
  controllers/      usuários, favoritos, hackathons e admin
  models/           user, favorite, hackathon, collectionRun
  middlewares/      validação, auth, admin, logs, limite, erros, banco
  errors/           uma classe por erro, todas estendem HttpError
  utils/            config, constantes (mensagens em português), conexão com o banco
  scripts/          make-admin, e o preenchimento de temas, resumo e premiação dos eventos antigos
  collector/        a coleta: busca, repetidos, leitura da fonte, conferência
  evals/            casos salvos para medir a IA que confere os eventos
  tests/
frontend/
  src/
    components/     App e um componente por pasta (Header, Catalog, HackathonCard, Favorites, Admin, ReviewItem...)
    contexts/       CurrentUserContext, com o usuário logado
    hooks/          useFormValidation, a validação dos formulários
    blocks/         o CSS, um arquivo por bloco BEM
    utils/          api.js (todas as chamadas à API), config.js (as constantes), token.js (o token no
                    localStorage), validation.js (as regras dos formulários), hackathons.js (situação,
                    duração, filtros e ordem), review.js (a página de revisão)
    vendor/         normalize.css e as fontes
    images/         o logo
docs/
  decisions.md      todas as decisões do projeto
  design/           o layout feito no Claude Design, usado como referência
```
