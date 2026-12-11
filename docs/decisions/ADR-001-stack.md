# ADR-001 — Stack: Next.js + Supabase + PWA

**Status:** aceito · 11/12/2026

## Contexto
O app tem um único usuário, precisa de custo zero, uso diário no celular e dados financeiros/pessoais protegidos.

## Decisão
Usar Next.js 16 (App Router, Server Actions) na Vercel e Supabase (Postgres + Auth). O app é um PWA instalável, sem app nativo.

## Consequências
- Mutações passam por Server Actions com validação Zod. Não há API REST própria.
- O banco aplica RLS em todas as tabelas: mesmo um bug no app não expõe dados de outro usuário.
- O app não usa a chave `service_role`.
