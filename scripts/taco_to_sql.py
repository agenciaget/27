"""Gera a migration de seed da TACO a partir do JSON extraído por taco_extract.py.

Uso: python scripts/taco_extract.py Taco_4a_edicao_2011.xls taco.json
     python scripts/taco_to_sql.py taco.json supabase/migrations/20261211000002_seed_taco.sql
Fonte: NEPA/UNICAMP, Tabela Brasileira de Composição de Alimentos (TACO), 4ª ed. revisada e ampliada, 2011.
A reprodução é permitida desde que citada a fonte.
"""
import json, sys, re

def prep(name):
    n = name.lower()
    if re.search(r'\bcru[a]?s?\b', n): return 'raw'
    if re.search(r'cozid|grelhad|frit|assad|refogad|ensopad|torrad|bife|ao vapor|braseado|cozido', n): return 'cooked'
    return None

def q(s):
    return "'" + s.replace("'", "''") + "'"

def num(v):
    # Carboidrato na TACO é calculado por diferença; 4 itens têm valores levemente
    # negativos (-0,01 a -0,05 g), que são registrados como 0.
    if v is None: return 'null'
    return repr(max(0.0, float(v)))

foods = json.load(open(sys.argv[1], encoding='utf-8'))
rows = []
for f in foods:
    trace = '{' + ','.join({'kcal':'kcal','protein':'protein_g','fat':'fat_g','carb':'carb_g','fiber':'fiber_g','sodium':'sodium_mg'}[t] for t in f['trace']) + '}'
    p = prep(f['name'])
    rows.append(
        f"({q(f['name'])},{q(f['category'])},{'null' if p is None else q(p)},{num(f['kcal'])},{num(f['protein'])},"
        f"{num(f['carb'])},{num(f['fat'])},{num(f['fiber'])},{num(f['sodium'])},{q(trace)},'taco',{q(str(f['id']))})")
with open(sys.argv[2], 'w', encoding='utf-8', newline='\n') as out:
    out.write('-- Seed: TACO 4ª edição (NEPA/UNICAMP, 2011). Valores por 100 g de parte comestível.\n')
    out.write('-- Gerado por scripts/taco_to_sql.py a partir da planilha oficial. NULL = dado indisponível na fonte ("*", "NA" ou em branco).\n')
    out.write('-- Carboidratos por diferença levemente negativos na fonte (4 itens) foram registrados como 0.\n')
    out.write('-- "Tr" (traço) foi registrado como 0 e o campo listado em trace_fields.\n')
    out.write('insert into public.food_items (name, category, preparation, kcal, protein_g, carb_g, fat_g, fiber_g, sodium_mg, trace_fields, source, source_ref) values\n')
    out.write(',\n'.join(rows))
    out.write('\non conflict (source, source_ref) where user_id is null do nothing;\n')
print(len(rows), 'rows')
