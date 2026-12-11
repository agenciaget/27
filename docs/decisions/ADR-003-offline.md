# ADR-003 — Offline parcial com fila idempotente

**Status:** aceito · 11/12/2026

## Decisão
Só os registros rápidos e frequentes funcionam offline: água, hábitos e séries de treino. Eles entram numa fila no IndexedDB (Dexie) e são reenviados quando a conexão volta. Cada item leva um `client_id` ou id próprio, então reenviar não duplica.

## Motivo
Sincronização offline completa traz conflitos difíceis de resolver, principalmente em finanças. O ganho real está em registrar durante o treino ou sem sinal.
