# Slace — Roteiro do App Review da Meta

Guia para gravar os vídeos e preencher o envio. Os textos em **inglês** dentro dos blocos cinza são para **copiar e colar** no formulário da Meta. O resto é para você.

Painel: **https://insta.woschsoftware.com** · App ID `1081599204896498` · 5 permissões:

| # | Permissão | Tela do Slace | Vídeo |
|---|---|---|---|
| 1 | `instagram_basic` | Login → **Profile** | Vídeo 1 |
| 2 | `instagram_content_publish` | **Profile → New post** | Vídeo 2 |
| 3 | `instagram_manage_comments` | **Profile → post → Manage comments** | Vídeo 3 |
| 4 | `instagram_manage_messages` | **Direct** + **Automations → Comments** | Vídeo 4 |
| 5 | `instagram_manage_insights` | **Overview** + insights do post | Vídeo 5 |

---

## Parte 1 — Antes de gravar (uma vez só)

### 1.1 No painel da Meta (developers.facebook.com/apps/1081599204896498)

- [ ] **App settings → Basic**
  - Display name: **Slace**
  - App icon: `public/brand/slace-icon-1024-square.png`
  - Privacy Policy URL: `https://insta.woschsoftware.com/privacy`
  - Terms of Service URL: `https://insta.woschsoftware.com/terms`
  - User data deletion: callback `https://insta.woschsoftware.com/meta/data-deletion`
  - Category e contact email preenchidos
- [ ] **Webhooks** (Instagram): callback `https://insta.woschsoftware.com/webhooks/instagram`, campos **comments** e **messages** assinados (já está feito — só confira).
- [ ] **Business verification** do portfólio `907294935037332` concluída (a Meta exige para dar *Advanced Access*).
- [ ] **App roles**: sua conta do Facebook como Admin.

### 1.2 Contas de teste

| Conta | Para quê | Onde fica aberta durante a gravação |
|---|---|---|
| **Conta A** — @wosch.software (profissional, a conectada no Slace) | É a conta "do cliente" | No Slace (aba 1 do Chrome) |
| **Conta B** — uma conta pessoal qualquer (ex.: @bwoschs_) | Comentar e mandar Direct para a conta A, e mostrar as respostas chegando | Instagram no celular **ou** instagram.com num **outro perfil do Chrome** (janela 2) |

Na **conta A**, no app do Instagram: **Configurações → Mensagens e respostas de story → Ferramentas conectadas → Permitir acesso a mensagens = ligado**. Sem isso o Direct não chega pela API.

### 1.3 Conta do revisor no Slace

O revisor da Meta precisa entrar no Slace. Crie uma conta só para ele:

1. Abra `https://insta.woschsoftware.com/#/signup` numa janela anônima.
2. Cadastre: nome **Meta Reviewer**, um telefone e CPF válidos seus/da empresa, e-mail tipo `reviewer@woschsoftware.com`, uma senha forte.
3. Escolha o plano **Pro** (libera tudo). Na tela de pagamento, só feche — o plano já fica reservado.
4. Clique em **Connect Instagram** e conecte a **conta A**.
5. Guarde e-mail e senha: vão no campo de credenciais do formulário (nunca aparecem no vídeo).

### 1.4 Preparar o conteúdo

- [ ] A conta A tem pelo menos 3 posts publicados (fotos).
- [ ] Separe no computador **1 foto JPG** bonita para publicar no vídeo 2 (ex.: `public/brand/og-image.png` não serve — use uma foto quadrada).
- [ ] Em **Automations → Comments**, apague automações de teste antigas (para a lista ficar limpa).
- [ ] A conta B já mandou pelo menos 1 mensagem para a conta A **nas últimas 24h** (senão a resposta pelo Direct é bloqueada pelo Instagram).

### 1.5 Preparar a gravação

- Chrome em janela de **1280 × 800** (ou tela cheia em 1440 × 900), zoom **100%**.
- Feche abas, notificações (**Não perturbe** ligado no Mac) e extensões que aparecem na barra.
- Gravador: **Cmd + Shift + 5 → Gravar a tela selecionada** (ou Loom). Sem áudio é aceito; se quiser narrar, fale em inglês.
- Cada vídeo: **1 a 3 minutos**, MP4 ou MOV, **menos de 100 MB**.
- **Ligue o modo de gravação:** abra `https://insta.woschsoftware.com/?review=1`. A interface fica em inglês e aparece uma **legenda** embaixo de cada tela dizendo o passo e a permissão usada (o revisor entende sem áudio). Para sair depois, abra `https://insta.woschsoftware.com/?review=0` (volta para o português).
- Mova o mouse devagar e **pare 2 segundos** em cada resultado (o revisor precisa ver).

> **Regra de ouro de cada vídeo:** mostrar (1) qual conta está logada, (2) o usuário fazendo a ação no Slace, (3) o **resultado no Instagram de verdade**.

---

## Parte 2 — Roteiro de gravação

### 🎬 Vídeo 1 — `instagram_basic` (login + perfil) · ~2 min

Comece **deslogado** do Slace e com o Facebook **deslogado** no Chrome (para a tela de permissões aparecer inteira).

| # | Onde clicar | O que aparece / o que mostrar |
|---|---|---|
| 1 | Abra `https://insta.woschsoftware.com/?review=1` | Tela de login do Slace, legenda **LOGIN** |
| 2 | Digite e-mail e senha do revisor → **Log in** | Entra no Slace |
| 3 | Sem Instagram vinculado, o Slace abre direto na tela de conexão → clique **Connect Instagram** *(se já houver conta vinculada: seletor de conta → **Connect account** → **Connect new account**)* | Legenda **STEP 1 · CONNECT · Unified Login** |
| 4 | Faça login no Facebook | Janela da Meta |
| 5 | Escolha a conta do Instagram **A** e **pare 3 s na tela de permissões** mostrando as 5 permissões → **Continue/Save** | Isto é o mais importante do vídeo 1 |
| 6 | Volta para o Slace → clique em **Profile** na barra lateral | Legenda **STEP 2 · PROFILE · instagram_basic**: foto, @usuário, posts, seguidores, seguindo, bio e a grade de posts |
| 7 | Clique em um post da grade | Abre o post com legenda, curtidas e comentários |
| 8 | Clique em **Open on Instagram** | Mostra o **mesmo post** no Instagram (prova que os dados são reais) |

### 🎬 Vídeo 2 — `instagram_content_publish` (publicar) · ~2 min

| # | Onde clicar | O que mostrar |
|---|---|---|
| 1 | Mostre o topo: conta **@wosch.software** selecionada | Qual conta está logada |
| 2 | **Profile → New post** | Legenda **STEP 3 · PUBLISH · instagram_content_publish**; contador "x / 100 posts in 24h" |
| 3 | Format: **Photo** → **Select an image** → escolha a foto JPG | Prévia à direita |
| 4 | Em **Caption** escreva: `Hello from Slace 👋 #test` | |
| 5 | When: **Publish now** → clique **Publish** | "Publishing on Instagram…" e depois **STEP 3 · RESULT** com "Published" |
| 6 | Na lista **Publications**, mostre o status **Published** → clique **Open on Instagram** | O post aparece **no Instagram** com a mesma foto e legenda. Pare 3 s |
| 7 *(opcional)* | Repita com **Schedule** para daqui 2 minutos → espere → mostre mudar para **Published** | Prova do agendamento |

### 🎬 Vídeo 3 — `instagram_manage_comments` (comentários) · ~2 min

Antes de gravar: com a **conta B**, comente `What is the price?` no post publicado no vídeo 2.

| # | Onde clicar | O que mostrar |
|---|---|---|
| 1 | Mostre a conta **@wosch.software** no topo | |
| 2 | **Profile** → clique no post → **Manage comments** | Legenda **STEP 4 · COMMENTS · instagram_manage_comments**; à esquerda os posts, à direita o comentário da conta B |
| 3 | No comentário, clique **Reply** → escreva `Thanks! I sent you the details 😊` → enviar | Legenda **STEP 4 · RESULT** |
| 4 | Clique **Open post** (ou mostre a janela/celular da conta B) | A resposta aparece **embaixo do comentário no Instagram**. Pare 3 s |
| 5 *(opcional)* | Clique **Hide** e depois **Unhide** no comentário | Mostra moderação |

### 🎬 Vídeo 4 — `instagram_manage_messages` (Direct) · ~3 min

Antes de gravar: com a **conta B**, mande `Hi! Do you ship to Brazil?` no Direct da conta A.

**Parte A — responder no Direct**

| # | Onde clicar | O que mostrar |
|---|---|---|
| 1 | **Direct** na barra lateral | Legenda **STEP 5 · DIRECT · instagram_manage_messages**; a conversa da conta B no topo |
| 2 | Clique na conversa | Mensagem da conta B |
| 3 | Escreva `Yes! We ship to all of Brazil 🚚` → enviar | Legenda **STEP 5 · RESULT** |
| 4 | Mostre a janela/celular da **conta B** | A resposta **chegou no Direct da conta B**. Pare 3 s |

**Parte B — automação de comentário (resposta privada)**

| # | Onde clicar | O que mostrar |
|---|---|---|
| 5 | **Automations → Comments → New automation** | Legenda **AUTOMATIONS · COMMENTS** |
| 6 | Passo 1: marque o post do vídeo 2 → **Next** | |
| 7 | Passo 2: digite `price` + Enter → **Next** | |
| 8 | Passo 3: deixe **Reply in the comments** ligado (`@{username} I sent you a message in Direct! 📩`) e **Send a message in Direct** com `Hi {username}! Our prices: https://…` → **Turn on automation** | A automação aparece na lista com a capa do post |
| 9 | Na janela da **conta B**, comente `price` nesse post | |
| 10 | Mostre a conta B recebendo a **resposta no comentário** e a **mensagem no Direct** | Pare 3 s |
| 11 | Volte ao Slace → clique na automação | Relatório com **People 1 / Replies 1 / In Direct 1** e o comentário respondido |

> ⚠️ **Não mostre Campaigns nem Audiences neste vídeo.** Envio para listas de pessoas é a parte que a Meta mais olha com desconfiança. O vídeo deve mostrar só respostas a quem falou primeiro (Direct e comentário).

### 🎬 Vídeo 5 — `instagram_manage_insights` (métricas) · ~1,5 min

| # | Onde clicar | O que mostrar |
|---|---|---|
| 1 | **Overview** na barra lateral | Legenda **STEP 6 · INSIGHTS · instagram_manage_insights**; "@wosch.software · last 28 days" |
| 2 | Clique **7d**, depois **28d** | Os números mudam com o período |
| 3 | Role devagar: **Daily reach**, **New followers per day**, **Interactions**, **Top posts** | |
| 4 | Clique num post em **Top posts** (ou **Profile → post**) | Bloco **Post insights** com alcance, curtidas, salvamentos etc. |

---

## Parte 3 — Preencher o formulário

Em **App Review → Permissions and features**, para cada uma das 5 permissões clique em **Request advanced access**. Em cada uma: cole o texto abaixo, envie o vídeo correspondente e marque a confirmação.

### `instagram_basic`
```
Slace is a management panel for Instagram professional accounts. After the business owner logs in with Facebook Login for Business and selects their Instagram professional account, we use instagram_basic to show the account's username, profile picture, biography, follower/following/media counts and its posts (with like and comment counts) on the "Profile" screen. The user also picks one of these posts to publish replies, create comment automations or read metrics. The data is only shown to the account owner inside the panel.
```

### `instagram_content_publish`
```
In "Profile > New post" the user selects a photo (or carousel, reel or story), writes the caption and clicks "Publish" or schedules a date. Slace creates the media container and publishes it on the user's own Instagram professional account. Nothing is ever published without the user's explicit action. The video shows the post being created in Slace and then the same post live on Instagram.
```

### `instagram_manage_comments`
```
In "Profile > post > Manage comments" the user reads the comments on their own posts and replies to them, or hides/deletes them. In "Automations > Comments" the user can also create a rule for selected posts: when a comment contains a keyword chosen by the user (for example "price"), Slace replies publicly to that comment. Replies are only posted on the user's own media, in response to comments people left first.
```

### `instagram_manage_messages`
```
The "Direct" screen lists the conversations that people started with the business account and lets the user read and answer them from the panel, within Instagram's 24-hour messaging window. Slace never starts conversations with people who did not contact the account first.
```

### `instagram_manage_insights`
```
The "Overview" screen shows the account's metrics for the period the user selects (7, 14, 28 or 30 days): reach, views, interactions, likes, comments, shares, saves, follower growth and top posts. Clicking a post shows that post's insights. The business owner uses this to follow the results of their content. The metrics are only shown to the account owner inside the panel.
```

### Instruções para o revisor (campo "App verification / Reviewer instructions")
```
Slace is a web panel for Instagram professional accounts: https://insta.woschsoftware.com

LOGIN
1. Open https://insta.woschsoftware.com/?review=1 (English interface with a caption on every screen showing the step and the permission in use).
2. Log in with the Slace test user (email and password in the credentials field below). The Instagram professional account @wosch.software is already connected to this user.
   To test the login yourself: account selector (top of the sidebar) > "Connect account" > "Connect new account", then log in with Facebook and select the Instagram account.

instagram_basic: click "Profile" in the sidebar. Username, picture, bio, counts and the post grid are shown. Click a post to open it.
instagram_content_publish: "Profile" > "New post" > Photo > select a JPEG > write a caption > "Publish". The post appears in "Publications" with status "Published" and an "Open on Instagram" link.
instagram_manage_comments: "Profile" > click a post > "Manage comments" > "Reply" on a comment. The reply appears under the comment on Instagram.
instagram_manage_messages: send a Direct message to @wosch.software from any Instagram account, then open "Direct" in the sidebar, open the conversation and reply. Comment automations: "Automations" > "Comments" > "New automation" (choose a post, a keyword, a public reply and a Direct message) > comment the keyword on that post from another account.
instagram_manage_insights: click "Overview" in the sidebar, change the period (7d / 28d) and click a post in "Top posts" for post insights.

All actions are performed only by the logged-in owner on their own account. Slace never starts conversations in bulk with people who did not contact the account first.
```

### Credenciais (campo próprio do formulário)
- **Slace:** e-mail e senha do revisor (item 1.3).
- **Facebook** (só se a Meta pedir): uma conta com acesso à conta A. Use uma conta de teste, não a sua pessoal.

---

## Parte 4 — Checklist final antes de enviar

- [ ] App renomeado para **Slace**, ícone novo, URLs de privacidade/termos/exclusão abrindo.
- [ ] 5 vídeos, cada um mostrando: conta logada → ação no Slace → resultado no Instagram.
- [ ] Nenhum vídeo mostra senha, token, App Secret, Campaigns ou Audiences.
- [ ] Texto colado em cada permissão + instruções do revisor + credenciais.
- [ ] Conta do revisor testada numa janela anônima (entra e vê a conta A).
- [ ] Conta A com **Permitir acesso a mensagens** ligado.
- [ ] Data handling questions (Data Use Checkup): responda que os dados ficam no servidor próprio do Slace (VPS Hostinger), tokens criptografados (AES-256-GCM), sem venda/compartilhamento, exclusão pelo callback e por `/data-deletion`.

## Motivos comuns de reprovação (e como o roteiro evita)

| Motivo | Como evitamos |
|---|---|
| "O vídeo não mostra o login / a tela de permissões" | Vídeo 1 começa deslogado e para 3 s na tela de permissões |
| "Não ficou claro como a permissão é usada" | Legenda **English · App Review** em cada tela, com o nome da permissão |
| "Não conseguimos testar" | Conta do revisor pronta com a conta A conectada + instruções passo a passo |
| "Mensagens em massa / spam" | Vídeo 4 mostra só respostas a quem escreveu primeiro; Campaigns não aparece |
| "O resultado não aparece no Instagram" | Todo vídeo termina mostrando o post, a resposta ou o Direct no Instagram |
| Interface em outro idioma | Modo **English · App Review** força inglês |
