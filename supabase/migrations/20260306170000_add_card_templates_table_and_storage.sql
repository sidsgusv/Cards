create table if not exists public.card_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_path text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.card_templates_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists card_templates_set_updated_at_trigger on public.card_templates;
create trigger card_templates_set_updated_at_trigger
before update on public.card_templates
for each row
execute function public.card_templates_set_updated_at();

alter table public.card_templates enable row level security;

drop policy if exists "card_templates_select_all" on public.card_templates;
create policy "card_templates_select_all"
on public.card_templates
for select
to public
using (true);

drop policy if exists "card_templates_insert_admin" on public.card_templates;
create policy "card_templates_insert_admin"
on public.card_templates
for insert
to authenticated
with check (public.is_admin());

drop policy if exists "card_templates_update_admin" on public.card_templates;
create policy "card_templates_update_admin"
on public.card_templates
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "card_templates_delete_admin" on public.card_templates;
create policy "card_templates_delete_admin"
on public.card_templates
for delete
to authenticated
using (public.is_admin());

insert into storage.buckets (id, name, public)
values ('card-templates', 'card-templates', true)
on conflict (id) do update
set public = excluded.public;

drop policy if exists "card_templates_storage_public_read" on storage.objects;
create policy "card_templates_storage_public_read"
on storage.objects
for select
to public
using (bucket_id = 'card-templates');

drop policy if exists "card_templates_storage_admin_insert" on storage.objects;
create policy "card_templates_storage_admin_insert"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'card-templates'
  and public.is_admin()
);

drop policy if exists "card_templates_storage_admin_update" on storage.objects;
create policy "card_templates_storage_admin_update"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'card-templates'
  and public.is_admin()
)
with check (
  bucket_id = 'card-templates'
  and public.is_admin()
);

drop policy if exists "card_templates_storage_admin_delete" on storage.objects;
create policy "card_templates_storage_admin_delete"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'card-templates'
  and public.is_admin()
);
