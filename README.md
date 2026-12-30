# Slace — SaaS de campanhas, Direct e automações para Instagram

Sistema (interface em inglês, para a revisão da Meta) para gerenciar contas profissionais do Instagram pela **Instagram API com Unified Login** (configuração do Facebook Login for Business com ativos do Instagram; a Meta não oferece mais o “login do Instagram” para apps novos):

| Tela | O que faz | Permissão |
|---|---|---|
| **All accounts (home)** | Cartões de todas as contas conectadas (seguidores, posts, agendamentos, campanhas, conversas) e **Connect new account** | `instagram_basic` |
| **Profile** | Igual ao perfil do Instagram: foto, @, posts/seguidores/seguindo (com variação de 7 dias), bio, link, abas Posts / Reels / Scheduled e grade 3×3; clique abre o post com métricas | `instagram_basic` · `instagram_manage_insights` |
| **Dashboard** | Relatório com período (7/14/28/30d): seguidores, alcance, taxa de engajamento, views, interações, curtidas, comentários, shares, saves, toques no link (com variação vs período anterior), alcance diário, novos seguidores, interações por tipo, desempenho por formato, melhores dias, top posts, Direct, campanhas e publicação. Cache de 15 min | `instagram_manage_insights` |
| **Campaigns** | Disparo no Direct: **título + público + conteúdo + data/hora de início** (ou rascunho para enviar manualmente). Na hora do envio, só recebe quem mandou mensagem nas últimas 24h (regra do Instagram); os demais contam como *skipped*. Relatório por pessoa (enviado / pulado / falhou), pausa automática se a Meta limitar e botão Resume | `instagram_manage_messages` |
| **Audiences** | **All Direct conversations** (pronto, com botão *Sync* que importa todas as conversas), **planilha** (.xlsx ou .csv com @, nome ou link do Instagram — cruzada com as conversas; quem nunca conversou aparece como *never messaged*) e lista de conversas com quem *pode receber agora* | `instagram_manage_messages` |
| **Content** | Biblioteca de conteúdos: sequência de até 10 mensagens (texto com {username}, imagem, vídeo até 25 MB), com pré-visualização | `instagram_manage_messages` |
| **New post** | Foto, carrossel, reel e story; legenda; publicar agora ou agendar | `instagram_content_publish` |
| **Direct** | Caixa de entrada com tipos de mensagem, foto do contato quando a Meta libera, janela de 24h | `instagram_manage_messages` |
| **Comments** | Responder, ocultar, excluir, resposta privada no Direct | `instagram_manage_comments` |
| **Automations** | Regras sempre ativas por palavra-chave (sem período) e status do webhook | `instagram_manage_comments` · `instagram_manage_messages` |
| **API health / Settings** | Chamadas e erros da API; permissões, contas, legendas de revisão, exclusão de dados | — |

> **Sobre "disparar campanhas no Direct":** a API não permite iniciar conversas em massa com seguidores. O sistema faz isso do jeito permitido: **automação por gatilho** (alguém comenta uma palavra-chave → resposta privada; alguém manda Direct → resposta automática), dentro das regras de 1 resposta privada por comentário em até 7 dias e janela de 24h. Descreva o recurso assim no App Review.

Mesma base do *Wosch Software ADS* (Node 20+, Express, sem build): tokens criptografados (AES-256-GCM) no servidor, log de todas as chamadas sem token, legendas de revisão (`?review=1`), páginas `/privacy`, `/terms`, `/data-deletion`.

---

## 1. Rodar localmente

```bash
cp .env.example .env
```

Preencha `META_APP_SECRET` (ver 3.1), `SESSION_SECRET` e `WEBHOOK_VERIFY_TOKEN` (textos aleatórios). App ID e config ID já vêm preenchidos.

```bash
npm install
```

```bash
npm run dev
```

Abra http://localhost:3001. Localmente o login e a leitura funcionam, mas **publicar não**: o Instagram baixa a mídia de `BASE_URL/media/...`, que precisa ser HTTPS público. Teste publicação, Direct e webhooks no servidor.

## 2. Servidor e deploy (insta.woschsoftware.com)

Mesmo servidor do ADS (`76.13.172.186`), app em `/root/projects/post-wosch-ads`, PM2 `post-wosch-ads`, porta **3041**, Nginx + Certbot. `client_max_body_size 300M` para vídeos.

1. DNS: registro **A** `insta` → `76.13.172.186`. Confira com `make dns`.
2. Preencha `META_APP_SECRET` no `.env.production` (os demais já estão preenchidos).
3. Primeira instalação:

```bash
make setup
```

No dia a dia:

```bash
make deploy
```

Também: `make env`, `make status`, `make logs`, `make restart`, `make backup`, `make ssh`. O deploy nunca apaga `data/` (tokens, agendamentos, mensagens, automações) nem `.env`.

## 3. Configurar o app "Slace" na Meta (antes chamado "Post Wosch Ads")

| Dado | Valor |
|---|---|
| Meta App ID | `1081599204896498` — painel: https://developers.facebook.com/apps/1081599204896498/ |
| Business Portfolio ID | `907294935037332` |
| Unified Login config ID (`META_LOGIN_CONFIG_ID`) | `2362871810920110` — *Instagram API (Unified Login)*, token de system user que não expira |

### 3.1 Use cases → Instagram API → API setup with Unified login  ✅ feito

1. Configuração **Instagram API (Unified Login)** criada (`2362871810920110`): token de system user que não expira, ativos Instagram (obrigatório) + Ad account (opcional), permissões `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_messages`, `instagram_manage_insights` (+ `ads_read`/`ads_management` do modelo da Meta, não usadas pelo painel).
2. Redirect URL registrada: `https://insta.woschsoftware.com/auth/instagram/callback`.
3. `.env.production`: `META_APP_ID=1081599204896498`, `META_LOGIN_CONFIG_ID=2362871810920110` e **`META_APP_SECRET`** (App settings → Basic → App secret — cole você mesmo; se ele já foi compartilhado, clique em *Reset* antes).
4. **Configure webhooks** (depois do deploy, porque a Meta testa a URL):
   - Callback URL: `https://insta.woschsoftware.com/webhooks/instagram`
   - Verify token: o valor de `WEBHOOK_VERIFY_TOKEN` do `.env.production`
   - Assine os campos **comments** e **messages**. Cada conta conectada é assinada no login (`POST /{ig-user-id}/subscribed_apps`); em *Automations → Webhook* há o botão *Subscribe this account*.
   - Limitação da Meta: se a conta do Instagram for compartilhada sem a Página do Facebook ligada a ela, eventos de mensagem podem não chegar por webhook; o painel também lê a API de conversas.
5. **App roles → Roles**: quem for testar precisa ter função no app (em modo de desenvolvimento só pessoas com função conseguem logar).

**Como funciona o login:** `facebook.com/dialog/oauth?client_id&config_id&redirect_uri&response_type=code&prompt=login` → a pessoa escolhe a conta do Instagram → o servidor troca o `code` em `graph.facebook.com/oauth/access_token` → lista as contas em `GET /me/assigned_instagram_accounts` → todas as chamadas vão para `graph.facebook.com/{ig-user-id}/...`.

### 3.2 App settings → Basic

- App domains: `insta.woschsoftware.com`
- Privacy Policy URL: `https://insta.woschsoftware.com/privacy`
- Terms of Service URL: `https://insta.woschsoftware.com/terms`
- User data deletion: `https://insta.woschsoftware.com/data-deletion`
- Ícone, categoria e e-mail de contato.

### 3.3 Contas de teste

- **Conta A (profissional, a conectada)**: Business ou Creator, com alguns posts e de preferência 100+ seguidores (abaixo disso, algumas métricas e o público não aparecem — o painel avisa quais).
- **Conta B (pessoal)**: para comentar e mandar Direct na conta A durante a gravação.
- Na conta A: Configurações → Mensagens → *Ferramentas conectadas* → **Permitir acesso a mensagens** ativado (sem isso o Direct não chega pela API).

## 4. App Review

O roteiro completo — preparação, o que clicar em cada um dos 5 vídeos, textos para colar no formulário e instruções do revisor — está em **[docs/APP_REVIEW_ROTEIRO.md](docs/APP_REVIEW_ROTEIRO.md)**.

Para gravar, abra `/?review=1` (para sair, `/?review=0`): interface em inglês + legenda com o passo e a permissão em cada tela.

## 5. Limites da API que o sistema já trata

- Imagens só **JPEG** → o navegador converte PNG/WebP para JPEG e ajusta a proporção (4:5 a 1.91:1) com margem branca.
- **100 publicações por 24h** → mostrado em *Create post*.
- Vídeos (reels) são processados pela Meta → o servidor consulta `status_code` até `FINISHED`; a lista atualiza sozinha.
- Agendamentos ficam salvos em `data/store.json` e sobrevivem a reinícios (checagem a cada 20 s). Mantenha **1 instância** no PM2.
- Token de system user (Unified Login) sem expiração; `AUTO_SYNC_MINUTES` só registra seguidores e limpa uploads.
- Uploads ficam em `data/uploads` e são apagados após 7 dias (exceto os de posts ainda não publicados).
- Métricas indisponíveis para a conta (ex.: menos de 100 seguidores) não quebram a tela: aparecem como "Not available".
