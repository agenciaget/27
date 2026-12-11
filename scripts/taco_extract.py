import xlrd, sys, json
s = xlrd.open_workbook(sys.argv[1]).sheet_by_index(0)
def val(v):
    if isinstance(v, float): return round(v, 2), False
    t = str(v).strip()
    if t == 'Tr': return 0.0, True
    return None, False
foods, cat, bad = [], None, 0
for r in range(3, s.nrows):
    c0 = s.cell_value(r, 0)
    if isinstance(c0, str):
        if c0.strip() and s.cell_value(r, 1) == '' and not c0.startswith(('Legenda','*','Número')) and len(c0) > 3 and c0[0].isalpha():
            cat = c0.strip()
        continue
    tid = int(c0)
    if s.cell_value(r, 13) not in ('', c0): bad += 1
    name = str(s.cell_value(r, 1)).strip()
    out = {"id": tid, "name": name, "category": cat}
    trace = []
    for key, col in [("kcal",3),("protein",5),("fat",6),("carb",8),("fiber",9),("sodium",17)]:
        v, tr = val(s.cell_value(r, col)); out[key] = v
        if tr: trace.append(key)
    out["trace"] = trace
    foods.append(out)
print(len(foods), "foods; mismatched id cols:", bad, file=sys.stderr)
print(sorted(set(f["category"] for f in foods)), file=sys.stderr)
print("missing kcal:", [f["name"] for f in foods if f["kcal"] is None], file=sys.stderr)
json.dump(foods, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=0)
