# ADR-004 — Fontes nutricionais: TACO como base, sem valores inventados

**Status:** aceito · 11/12/2026

## Decisão
- A base de referência é a TACO 4ª edição (NEPA/Unicamp, 597 alimentos), extraída da planilha oficial por `scripts/taco_extract.py`.
- O USDA FoodData Central entra como fonte complementar, importada sob demanda.
- O usuário pode cadastrar alimentos pelo rótulo.
- Cada registro de refeição guarda um **snapshot** dos nutrientes, para que editar um alimento não altere o passado.
- Valores ausentes ficam `null`, nunca 0. Os totais informam quantos itens estão incompletos.
- Quatro alimentos com carboidrato levemente negativo na TACO (calculado por diferença) foram ajustados para 0, como documentado no seed.
