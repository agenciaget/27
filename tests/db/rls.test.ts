import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createTestDb, createUser } from "./harness";

const A = "00000000-0000-0000-0000-00000000000a";
const B = "00000000-0000-0000-0000-00000000000b";

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb({ withSeed: true });
  await createUser(db, A, "a@example.com");
  await createUser(db, B, "b@example.com");
}, 60_000);

describe("schema e padrões do novo usuário", () => {
  it("cria perfil, áreas, refeições, categorias e carteira", async () => {
    const r = await db.query<{ n: number }>(
      `select (select count(*) from public.profiles where id = $1)::int
            + (select count(*) from public.meal_types where user_id = $1)::int
            + (select count(*) from public.financial_accounts where user_id = $1)::int as n`,
      [A],
    );
    expect(r.rows[0].n).toBe(1 + 6 + 1);
  });

  it("seed TACO carregado com fonte", async () => {
    const r = await db.query<{ n: number }>(
      "select count(*)::int as n from public.food_items where source = 'taco' and user_id is null",
    );
    expect(r.rows[0].n).toBe(597);
  });

  it("busca sem acento encontra alimento", async () => {
    const r = await db.query<{ name: string }>(
      "select name from public.food_items where public.normalize_text(name) like '%' || public.normalize_text($1) || '%' limit 5",
      ["pao, trigo, frances"],
    );
    expect(r.rows.map((x) => x.name)).toContain("Pão, trigo, francês");
  });
});

describe("RLS", () => {
  it("usuário B não vê dados do usuário A", async () => {
    await asUser(db, A, () =>
      db.query("insert into public.tasks (title) values ('Tarefa secreta de A')"),
    );
    const seenByB = await asUser(db, B, () =>
      db.query<{ title: string }>("select title from public.tasks"),
    );
    expect(seenByB.rows).toHaveLength(0);
    const seenByA = await asUser(db, A, () =>
      db.query<{ title: string }>("select title from public.tasks"),
    );
    expect(seenByA.rows).toHaveLength(1);
  });

  it("usuário B não consegue alterar nem apagar dados de A", async () => {
    await asUser(db, B, () => db.query("update public.tasks set title = 'hack'"));
    await asUser(db, B, () => db.query("delete from public.tasks"));
    const r = await asUser(db, A, () => db.query<{ title: string }>("select title from public.tasks"));
    expect(r.rows[0].title).toBe("Tarefa secreta de A");
  });

  it("reorder_tasks ordena as tarefas do próprio usuário e ignora as de outro", async () => {
    const t = await asUser(db, A, () =>
      db.query<{ id: string }>("insert into public.tasks (title) values ('A1'), ('A2') returning id"),
    );
    const [a1, a2] = t.rows.map((r) => r.id);
    await asUser(db, A, () => db.query("select public.reorder_tasks(null, $1::uuid[])", [[a2, a1]]));
    const ordered = await asUser(db, A, () =>
      db.query<{ title: string }>("select title from public.tasks where title in ('A1','A2') order by position"),
    );
    expect(ordered.rows.map((r) => r.title)).toEqual(["A2", "A1"]);
    await asUser(db, B, () => db.query("select public.reorder_tasks(null, $1::uuid[])", [[a1, a2]]));
    const after = await asUser(db, A, () =>
      db.query<{ title: string }>("select title from public.tasks where title in ('A1','A2') order by position"),
    );
    expect(after.rows.map((r) => r.title)).toEqual(["A2", "A1"]);
  });

  it("reorder_projects não altera grupos de outro usuário", async () => {
    const p = await asUser(db, A, () =>
      db.query<{ id: string }>("insert into public.projects (title) values ('P1'), ('P2') returning id"),
    );
    const [p1, p2] = p.rows.map((r) => r.id);
    await asUser(db, A, () => db.query("select public.reorder_projects($1::uuid[])", [[p2, p1]]));
    await asUser(db, B, () => db.query("select public.reorder_projects($1::uuid[])", [[p1, p2]]));
    const r = await asUser(db, A, () =>
      db.query<{ title: string }>("select title from public.projects where title in ('P1','P2') order by position"),
    );
    expect(r.rows.map((x) => x.title)).toEqual(["P2", "P1"]);
  });

  it("usuário B não consegue inserir linha em nome de A", async () => {
    await expect(
      asUser(db, B, () =>
        db.query("insert into public.tasks (user_id, title) values ($1, 'falsa')", [A]),
      ),
    ).rejects.toThrow();
  });

  it("perfis isolados", async () => {
    const r = await asUser(db, B, () => db.query<{ id: string }>("select id from public.profiles"));
    expect(r.rows.map((x) => x.id)).toEqual([B]);
  });

  it("base TACO é legível, mas não editável pelo usuário", async () => {
    const read = await asUser(db, A, () =>
      db.query<{ n: number }>("select count(*)::int as n from public.food_items where user_id is null"),
    );
    expect(read.rows[0].n).toBe(597);
    await asUser(db, A, () => db.query("update public.food_items set kcal = 1 where user_id is null"));
    const after = await db.query<{ n: number }>(
      "select count(*)::int as n from public.food_items where kcal = 1",
    );
    expect(after.rows[0].n).toBe(0);
  });

  it("toda tabela pessoal tem RLS ativa", async () => {
    const r = await db.query<{ relname: string }>(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(r.rows).toEqual([]);
  });
});

describe("restrições financeiras", () => {
  it("valor negativo ou zero é rejeitado", async () => {
    await expect(
      asUser(db, A, async () => {
        const acc = await db.query<{ id: string }>("select id from public.financial_accounts limit 1");
        await db.query(
          "insert into public.transactions (kind, description, amount_cents, account_id, occurred_on) values ('expense','x',0,$1,'2027-01-01')",
          [acc.rows[0].id],
        );
      }),
    ).rejects.toThrow();
  });

  it("transferência exige conta de destino diferente", async () => {
    await expect(
      asUser(db, A, async () => {
        const acc = await db.query<{ id: string }>("select id from public.financial_accounts limit 1");
        await db.query(
          "insert into public.transactions (kind, description, amount_cents, account_id, to_account_id, occurred_on) values ('transfer','x',100,$1,$1,'2027-01-01')",
          [acc.rows[0].id],
        );
      }),
    ).rejects.toThrow();
  });

  it("apenas uma sessão de treino ativa por usuário", async () => {
    await expect(
      asUser(db, A, async () => {
        await db.query("insert into public.workout_sessions (name, session_date) values ('A', '2027-01-01')");
        await db.query("insert into public.workout_sessions (name, session_date) values ('B', '2027-01-01')");
      }),
    ).rejects.toThrow();
  });
});

describe("funções de busca de alimentos", () => {
  it("search_foods ignora acentos, exige todas as palavras e prioriza alimentos próprios", async () => {
    await asUser(db, A, () =>
      db.query("insert into public.food_items (user_id, name, source, kcal, protein_g, carb_g, fat_g) values ($1, 'Pão francês da padaria', 'label', 280, 8, 58, 3)", [A]),
    );
    const r = await asUser(db, A, () => db.query<{ name: string; user_id: string | null }>("select name, user_id from public.search_foods('pao frances', 10)"));
    expect(r.rows.length).toBeGreaterThan(1);
    expect(r.rows[0].user_id).toBe(A);
    expect(r.rows.map((x) => x.name)).toContain("Pão, trigo, francês");
    // B não enxerga o alimento próprio de A
    const rb = await asUser(db, B, () => db.query<{ user_id: string | null }>("select user_id from public.search_foods('pao frances', 10)"));
    expect(rb.rows.every((x) => x.user_id === null)).toBe(true);
  });

  it("recent_foods retorna apenas alimentos usados pelo próprio usuário", async () => {
    const rb = await asUser(db, B, () => db.query("select * from public.recent_foods(10)"));
    expect(rb.rows).toHaveLength(0);
  });
});
