-- Funções de consulta (security invoker: a RLS do usuário continua valendo)

-- Busca de alimentos sem acento, exigindo todas as palavras; próprios primeiro.
create or replace function public.search_foods(q text, lim integer default 30)
returns setof public.food_items
language sql stable security invoker
set search_path = ''
as $$
  with terms as (
    select t from unnest(string_to_array(public.normalize_text(q), ' ')) as t where t <> ''
  )
  select f.*
  from public.food_items f
  where f.archived_at is null
    and exists (select 1 from terms)
    and not exists (
      select 1 from terms where public.normalize_text(f.name || ' ' || coalesce(f.brand, '')) not like '%' || terms.t || '%'
    )
  order by
    (f.user_id is not null) desc,
    position((select t from terms limit 1) in public.normalize_text(f.name)) asc,
    char_length(f.name) asc
  limit least(greatest(lim, 1), 100);
$$;

-- Alimentos usados recentemente pelo usuário (atalho no diário).
create or replace function public.recent_foods(lim integer default 12)
returns setof public.food_items
language sql stable security invoker
set search_path = ''
as $$
  select f.*
  from public.food_items f
  join (
    select food_id, max(created_at) as last_used
    from public.meal_entries
    where food_id is not null
    group by food_id
  ) r on r.food_id = f.id
  where f.archived_at is null
  order by r.last_used desc
  limit least(greatest(lim, 1), 50);
$$;

grant execute on function public.search_foods(text, integer) to authenticated;
grant execute on function public.recent_foods(integer) to authenticated;
