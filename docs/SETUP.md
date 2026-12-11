# Configuração (Supabase + Vercel)

Tempo estimado: 15 minutos. Tudo cabe nos planos gratuitos.

## 1. Criar o projeto no Supabase

1. Acesse https://supabase.com/dashboard e crie um projeto novo (região **São Paulo** recomendada).
2. Guarde a senha do banco em um gerenciador de senhas.

## 2. Criar o banco (migrações)

**Opção A — SQL Editor (mais simples)**

1. Gere o arquivo único: `npm run db:bundle` → cria `supabase/bundle.sql`.
2. No painel do Supabase, abra **SQL Editor → New query**, cole o conteúdo inteiro e execute (**Run**).
   - Alternativa: execute, nesta ordem, os 3 arquivos de `supabase/migrations/`.

**Opção B — Supabase CLI**

```bash
npx supabase login
npx supabase link --project-ref SEU_PROJECT_REF
npx supabase db push
```

Execute as migrações **uma única vez** em um projeto novo.

## 3. Autenticação

1. **Authentication → URL Configuration**
   - *Site URL*: a URL da Vercel (ex.: `https://life-os.vercel.app`). Em desenvolvimento: `http://localhost:3000`.
   - *Redirect URLs*: adicione `https://SEU-DOMINIO/auth/callback` e `http://localhost:3000/auth/callback`.
2. Abra o app, vá em **Criar conta** e cadastre seu e-mail e senha (confirme pelo e-mail recebido, se a confirmação estiver ligada).
3. **Depois de criar sua conta**, desligue novos cadastros: **Authentication → Sign In / Providers → Allow new users to sign up = off**. O app é de um único usuário.

Ao criar a conta, o banco cria automaticamente: perfil, 7 áreas da vida, 4 contextos, 6 refeições, 17 categorias financeiras e a conta "Carteira".

## 4. Variáveis de ambiente

Em **Project Settings → API** copie a URL e a chave `anon`/`publishable`:

| Variável | Obrigatória | Observação |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | sim | `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sim | chave pública; a segurança vem do RLS |

Se a Vercel recusar o prefixo `NEXT_PUBLIC_`, use `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` (sem prefixo): o `next.config.ts` as injeta no build.
| `USDA_API_KEY` | não | chave gratuita em https://fdc.nal.usda.gov/api-key-signup (sem ela usa `DEMO_KEY`, com limite baixo) |

Localmente: `.env.local`. **Nunca** use a chave `service_role` no app.

## 5. Deploy na Vercel

1. **Add New → Project** e importe o repositório do GitHub.
2. Framework: Next.js (detectado). Não altere comandos.
3. Em **Environment Variables**, adicione as variáveis da seção 4.
4. Deploy. Depois, atualize a *Site URL* e as *Redirect URLs* do Supabase com o domínio final.

## 6. Instalar no celular (PWA)

- **Android/Chrome**: menu ⋮ → *Instalar app*.
- **iPhone/Safari**: compartilhar → *Adicionar à Tela de Início*. Notificações do cronômetro no iOS só funcionam com o app instalado na tela inicial (iOS 16.4+), e o alerta pode atrasar com a tela bloqueada; o tempo restante é sempre recalculado ao voltar.

## 7. Backup semanal (opcional, recomendado)

O workflow `.github/workflows/backup.yml` faz `pg_dump` toda segunda e guarda o arquivo **criptografado** como artefato (90 dias). Também evita que o projeto gratuito seja pausado por inatividade.

No GitHub: **Settings → Secrets and variables → Actions → New repository secret**:

- `SUPABASE_DB_URL`: **Project Settings → Database → Connection string → Session pooler** (com a senha do banco).
- `BACKUP_PASSPHRASE`: uma senha longa só para os backups (guarde-a: sem ela o backup não abre).

Restaurar: `gpg -d lifeos.dump.gpg > lifeos.dump` e `pg_restore -d "<connection string>" --no-owner lifeos.dump`.

Além disso, **Ajustes → Exportar meus dados** baixa um JSON completo a qualquer momento.
