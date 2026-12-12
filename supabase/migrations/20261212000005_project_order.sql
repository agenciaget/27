-- Ordem manual dos grupos (projetos) na tela de tarefas.
alter table public.projects
  add column if not exists position double precision not null default extract(epoch from now());

update public.projects set position = extract(epoch from created_at);

create or replace function public.reorder_projects(p_ids uuid[])
returns void
language sql volatile security invoker
set search_path = ''
as $$
  update public.projects p
     set position = o.idx
    from unnest(p_ids) with ordinality as o(id, idx)
   where p.id = o.id;
$$;

grant execute on function public.reorder_projects(uuid[]) to authenticated;
