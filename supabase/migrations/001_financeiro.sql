-- Aplicar uma vez, em um projeto Supabase dedicado.
create table public.financeiro (
  dono uuid primary key references auth.users(id) on delete cascade,
  revisao uuid not null default gen_random_uuid(),
  conteudo text not null check (octet_length(conteudo) between 1 and 5242880),
  atualizado_em timestamptz not null default now()
);
alter table public.financeiro enable row level security;
revoke all on public.financeiro from public, anon, authenticated;
grant select, insert(dono,conteudo), update(conteudo) on public.financeiro to authenticated;
create policy somente_dono on public.financeiro for all to authenticated
  using (dono = (select auth.uid())) with check (dono = (select auth.uid()));

create function public.financeiro_revisar() returns trigger language plpgsql
set search_path = '' as $$
begin
  new.revisao := gen_random_uuid();
  new.atualizado_em := now();
  return new;
end;
$$;
create trigger revisar before update on public.financeiro
  for each row execute function public.financeiro_revisar();
