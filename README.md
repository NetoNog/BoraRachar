# PickUp 🏀🔥

PWA mobile-first para organizar, divulgar e reunir jogadores para **rachas de basquete de rua** por cidade.

- Feed de rachas da cidade do perfil, ranqueado por **Hype** (1 por jogador por racha)
- Criação de racha com regras, formato, vagas e localização (link do Maps/Waze ou GPS do celular)
- Check-in ("Vou colar!") com lista pública de confirmados e limite de vagas atômico no banco
- "Como chegar" com deep links para **Waze** e **Google Maps**
- Lembretes por **Web Push** (15 min a 2 h antes) que abrem a rota direto ao tocar
- Login por e-mail/senha ou Google, setup de perfil obrigatório e tour guiado
- Tema escuro por padrão + tema claro (inspirado no mockup de referência), instalável no Android e iOS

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
│   │   ├── my-games/             # Rachas confirmados e organizados
│   │   └── profile/              # Perfil, tema, instalar app, sair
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
- Para revisar: no SQL Editor, `select * from media_reports order by created_at desc;`. Para reabilitar uma foto, apague as denúncias dela.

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
