# Bora Rachar 🏀🔥

> Chamou, fechou, jogou.

PWA mobile-first para organizar, divulgar e reunir jogadores para **rachas de basquete de rua** por cidade.

- Feed de rachas da cidade do perfil, ranqueado por **Hype** (1 por jogador por racha)
- Criação de racha com regras, formato, vagas e localização: busca de quadras, praças e ruas (OpenStreetMap) que preenche nome, endereço e a rota do Waze/Maps; ou link colado / GPS do celular
- Check-in ("Vou colar!") com lista pública de confirmados e limite de vagas atômico no banco
- "Como chegar" com deep links para **Waze** e **Google Maps**
- Lembretes por **Web Push** (15 min a 2 h antes) que abrem a rota direto ao tocar
- Login por e-mail/senha ou Google, setup de perfil obrigatório e tour guiado
- Tema escuro por padrão + tema claro (inspirado no mockup de referência), instalável no Android e iOS
- Rachas semanais (série de até 8 semanas), edição e cancelamento com aviso aos jogadores
- Lista de espera automática: se alguém sai, o primeiro da fila entra e recebe push
- "Perto de mim" (ordena por distância) e ranking "Em alta" que mistura hype com a proximidade do jogo
- "Cheguei!" na quadra (30 min antes até o fim) e taxa de presença no perfil
- Push opcional de racha novo na cidade
- Link público `/r/:id` com prévia (Open Graph) para WhatsApp, sem precisar de login
- Banner do racha + moderação por denúncia, com limites anti-abuso e painel `/admin/reports`
- Posição e nível de cada confirmado (com resumo "2 armadores · 3 alas") e nível recomendado do racha
- XP, níveis com títulos, conquistas bronze/prata/ouro, sequência semanal e ranking da cidade
- Quadras favoritas: push quando marcarem racha nelas
- Previsão do tempo no horário do jogo (Open-Meteo) e aviso de chuva no lembrete
- Mural do racha em tempo real, com denúncia e moderação pelo organizador
- Mapa dos rachas da cidade (Leaflet + OpenStreetMap)
- Seguir jogadores, com perfil público e push quando eles confirmam ou marcam um racha
- Adicionar à agenda (Google Agenda ou arquivo `.ics` com alerta 1 h antes)

## Stack

Next.js 16 (App Router, `proxy.ts`) · React 19 · TypeScript estrito · Tailwind CSS 4 · Motion (Framer Motion) · Supabase (Auth, Postgres + RLS, Storage, Realtime) · Zod 4 · web-push · Vitest

## Arquitetura

```
src/
├── proxy.ts                      # Renova a sessão Supabase e protege rotas privadas
├── app/
│   ├── (app)/                    # Área autenticada (exige onboarding concluído)
│   │   ├── page.tsx              # Feed: formatos, próximos rachas, ranking de hype
│   │   ├── events/new/           # Criar racha
│   │   ├── events/[id]/          # Detalhes: hype, check-in, rota, lembrete
│   │   ├── events/[id]/edit/     # Editar racha (organizador)
│   │   ├── my-games/             # Confirmados, lista de espera e organizados
│   │   ├── admin/reports/        # Moderação de fotos (is_admin)
│   │   └── profile/              # Perfil, tema, instalar app, sair
│   ├── r/[id]/                   # Link público + imagem Open Graph (sem login)
│   ├── login/ · onboarding/ · offline/
│   ├── auth/callback/route.ts    # Troca o code do OAuth/e-mail por sessão
│   ├── api/cron/reminders/       # Dispara lembretes vencidos (protegido por CRON_SECRET)
│   ├── actions/                  # Server Actions: validam (Zod) → chamam services
│   └── manifest.ts               # Web App Manifest
├── services/                     # Regras de negócio + acesso a dados (server-only)
├── components/
│   ├── ui/                       # Primitivos (Button, Field, Sheet, Avatar)
│   ├── events/                   # Cards, HypeButton + FireBurst, CheckinBar, Directions…
│   ├── forms/ · location/ · layout/ · onboarding/ · pwa/
└── lib/                          # Domínio puro: validação, deep links, formatação, tipos
supabase/migrations/              # Schema, triggers, RLS, storage, realtime
public/sw.js                      # Service worker: offline + push + clique na notificação
```

Fluxo de dados: **Server Component / Server Action → `services/*` → Supabase (RLS)**. Contadores (`hype_count`, `checkin_count`) são mantidos só por triggers `security definer`; o cliente não tem permissão de escrita nessas colunas.

## Setup

1. **Dependências**
   ```bash
   npm install
   ```
2. **Supabase**: crie um projeto e aplique a migration
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
   (ou cole `supabase/migrations/20261207000000_init.sql` no SQL Editor).
3. **Auth**
   - *Authentication → URL Configuration*: Site URL = `NEXT_PUBLIC_SITE_URL` e adicione `<SITE_URL>/auth/callback` em Redirect URLs.
   - *Authentication → Providers → Google*: habilite com o Client ID/Secret do Google Cloud.
4. **Variáveis de ambiente**: copie `.env.example` para `.env.local` e preencha. Gere as chaves VAPID com:
   ```bash
   npm run vapid
   ```
5. **Rodar**
   ```bash
   npm run dev
   ```
   Para testar instalação e push no celular use HTTPS (ex.: deploy de preview ou `next dev --experimental-https`).

## Lembretes (agendamento)

`/api/cron/reminders` reivindica atomicamente os lembretes vencidos (`UPDATE … RETURNING`, sem envio duplicado), envia o push para todos os dispositivos do jogador e remove inscrições expiradas (404/410).

- **Vercel**: `vercel.json` agenda a cada 5 min. O plano Hobby só permite cron diário — no Hobby use a opção abaixo.
- **Supabase pg_cron + pg_net** (qualquer host):
  ```sql
  select cron.schedule('pickup-reminders', '*/5 * * * *', $$
    select net.http_get(
      url := 'https://SEU-DOMINIO/api/cron/reminders',
      headers := jsonb_build_object('Authorization', 'Bearer ' || 'SEU_CRON_SECRET')
    );
  $$);
  ```

Ao tocar na notificação abre a rota no Google Maps; no Android/desktop há também o botão "Abrir no Waze". No iPhone, push só funciona com o app adicionado à Tela de Início (iOS 16.4+).

## Fotos e moderação

- O organizador pode anexar um **banner** ao criar o racha. A foto é comprimida no navegador (WebP, até 1600 px, sem EXIF/GPS) e enviada para o bucket `event-banners/<user_id>/`. É obrigatório confirmar que a foto respeita todos.
- Banners e avatares podem ser **denunciados** por qualquer jogador (uma vez por foto, nunca a própria).
- Com **3 denúncias de jogadores diferentes**, um trigger tira a foto do ar (o racha volta para a ilustração padrão) e bloqueia aquela URL para não ser reutilizada. O arquivo continua no Storage para revisão.
- Só denuncia quem tem e-mail confirmado e conta com mais de 24h, no máximo 10 denúncias por dia. Cada jogador cria no máximo 20 rachas por dia.
- Quem tem a foto removida recebe um push.
- **Painel de moderação** em `/admin/reports` (o link aparece no Perfil). Para dar acesso:
  ```sql
  update public.profiles set is_admin = true where username = 'SEU_APELIDO';
  ```
  O jogador não consegue alterar `is_admin` em si mesmo (permissão por coluna).

## Busca de endereços

O campo "Quadra / praça" sugere locais do **OpenStreetMap** via [Photon](https://photon.komoot.io) (sem chave, sem custo). As buscas passam por `/api/places` (exige sessão, valida a entrada com Zod, timeout de 4 s, cache) e priorizam a cidade escolhida. Ao escolher uma sugestão, o formulário preenche nome, endereço e coordenadas. Com "usar minha localização", o endereço vazio é preenchido pela rua mais próxima. Se o Photon estiver fora do ar, o organizador preenche à mão. O servidor público do Photon não tem garantia de disponibilidade; para volume alto, hospede uma instância própria.

## Quadras favoritas e selos

- **Favoritar quadra** fica no endereço do racha; os dados da quadra vêm do próprio racha (nunca do cliente). Máximo de 20 por jogador, listadas e removíveis no Perfil.
- Um racha novo é da mesma quadra quando fica a até **150 m** dela (ou tem o mesmo nome, se faltar coordenada). A regra está em `public.court_matches` e espelhada em `src/lib/courts.ts`.
- Quem tem a quadra favorita recebe "⭐ Racha novo na sua quadra"; se também ativou o alerta da cidade, recebe só esse push.

## Mural, seguidores, mapa, tempo e agenda

- **Mural** (`event_comments`): recados de até 280 caracteres, aberto até 24 h depois do jogo, 20 recados por hora. O autor apaga o próprio recado e o organizador apaga qualquer um do racha. Com 3 denúncias de jogadores diferentes (mesmas regras anti-abuso das fotos) o recado some. Novos recados chegam ao vivo via Realtime.
- **Seguir** (`follows`): o grafo de quem segue quem é visível para jogadores logados (contagem de seguidores). Quando alguém que você segue confirma presença ou marca um racha futuro, você recebe push. Uma série semanal gera um aviso só, ninguém recebe aviso de racha em que já está e há no máximo 5 desses pushes por dia. Limite de 500 seguidos.
- **Mapa** em `/map`: pinos dos rachas da cidade com coordenadas (os sem localização ficam listados abaixo). Usa os tiles públicos do OpenStreetMap, que pedem uso moderado; com muito tráfego, troque por um provedor de tiles.
- **Tempo**: Open-Meteo (grátis, sem chave), até 15 dias antes do jogo. Sem coordenadas, usa o centro da cidade. Se o serviço falhar, o bloco simplesmente não aparece.
- **Agenda**: link do Google Agenda e `/api/events/:id/calendar` (`.ics`, exige login).

## XP, níveis e conquistas

O XP premia o que acontece na quadra. É dado **só por triggers do banco** e registrado em `xp_events` com chave única por ação: não dá para ganhar duas vezes nem forjar pelo cliente (`profiles.xp` não tem permissão de escrita para jogadores).

| Ação | XP |
| --- | --- |
| "Cheguei!" na quadra | +50 |
| Jogar em semanas seguidas (bônus por semana) | +25 |
| Organizador, por jogador que chega | +15 |
| Confirmar presença (sai se você desistir) | +10 |
| Hype recebido no seu racha | +2 |
| Recado no mural (até 5 por dia; sai se apagar) | +2 |

- **Níveis**: o nível *n* começa em 50·n·(n−1) XP (nível 2 = 100, 5 = 1.000, 10 = 4.500), com títulos de "Calouro" a "Lenda da quadra". Fórmula em `public.xp_level` e `src/lib/levels.ts`. Subir de nível manda push.
- **Conquistas** (`src/lib/achievements.ts`): bronze, prata e ouro para rachas jogados, presença, sequência semanal, quadras diferentes, rachas organizados, hype, seguidores e recados. São calculadas do histórico.
- **Comemoração**: ao subir de nível ou desbloquear conquista, o app mostra uma tela de comemoração uma vez por aparelho.
- **Ranking** em `/ranking`: XP ganho na semana, no mês ou no total, por cidade (`public.city_leaderboard`).
- A migration credita retroativamente o que os jogadores já fizeram.

## Notificações

O mesmo cron (`/api/cron/reminders`) envia os lembretes e esvazia a `notification_outbox`, que os triggers do banco preenchem quando: um racha é cancelado ou muda de horário, alguém sai da lista de espera, surge racha novo na cidade (para quem ativou) ou uma foto é removida. Mensagens com mais de 6 h são descartadas.

## Testes do banco

`supabase/tests/database/*.test.sql` (pgTAP, 88 testes) cobre hype único, contadores protegidos, lista de espera e promoção, janela do "Cheguei", cancelamento, denúncias, bloqueio de `is_admin` e as RPCs públicas/admin. Com o Docker Desktop aberto:

```bash
npx supabase start
npx supabase test db
```

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (config do Next) |
| `npm test` | Testes unitários (Vitest) |
| `npm run icons` | Regenera os PNGs do app a partir de `public/icons/icon.svg` |
| `npm run vapid` | Gera par de chaves VAPID |

## Tipos do banco

`src/lib/database.types.ts` espelha a migration. Após mudar o schema, regenere:

```bash
npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts
```
