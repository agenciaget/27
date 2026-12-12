-- Ordem manual das tarefas (arrastar e soltar).
-- Novas tarefas recebem o horário de criação como posição: entram no fim da lista.
alter table public.tasks
  add column if not exists position double precision not null default extract(epoch from now());

update public.tasks set position = extract(epoch from created_at) where position = 0 or position is null;

create index if not exists tasks_user_project_position_idx on public.tasks (user_id, project_id, position);

-- Reordena um grupo (e move tarefas para ele) em uma única chamada.
-- security invoker: a RLS garante que só as tarefas do próprio usuário são alteradas.
create or replace function public.reorder_tasks(p_project uuid, p_ids uuid[])
returns void
language sql volatile security invoker
set search_path = ''
as $$
  update public.tasks t
     set position = o.idx, project_id = p_project
    from unnest(p_ids) with ordinality as o(id, idx)
   where t.id = o.id;
$$;

grant execute on function public.reorder_tasks(uuid, uuid[]) to authenticated;
