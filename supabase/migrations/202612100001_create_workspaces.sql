create table public.klip_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  document jsonb not null,
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  constraint workspace_shape check (
    jsonb_typeof(document) = 'object'
    and document ?& array['links', 'collections']
    and jsonb_typeof(document -> 'links') = 'array'
    and jsonb_typeof(document -> 'collections') = 'array'
    and octet_length(document::text) <= 4194304
  )
);

alter table public.klip_workspaces enable row level security;
revoke all on public.klip_workspaces from public, anon, authenticated;
grant select, insert, update on public.klip_workspaces to authenticated;

create policy workspace_read on public.klip_workspaces for select to authenticated
  using ((select auth.uid()) = user_id);
create policy workspace_create on public.klip_workspaces for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 1);
create policy workspace_update on public.klip_workspaces for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.klip_workspace_revision() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id <> old.user_id or new.revision <> old.revision + 1 then
    raise exception 'Invalid workspace revision or owner';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger klip_workspace_revision before update on public.klip_workspaces
  for each row execute function public.klip_workspace_revision();
