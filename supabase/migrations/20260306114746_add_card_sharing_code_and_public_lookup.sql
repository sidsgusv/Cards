alter table public.cards
  add column if not exists sharing_code char(5);

create or replace function public.generate_card_sharing_code()
returns char(5)
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
begin
  loop
    candidate := '';

    for i in 1..5 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;

    exit when not exists (
      select 1
      from public.cards c
      where c.sharing_code = candidate::char(5)
    );
  end loop;

  return candidate::char(5);
end;
$$;

create or replace function public.cards_assign_sharing_code()
returns trigger
language plpgsql
as $$
begin
  if new.sharing_code is null or btrim(new.sharing_code::text) = '' then
    new.sharing_code = public.generate_card_sharing_code();
  end if;

  return new;
end;
$$;

drop trigger if exists cards_assign_sharing_code_trigger on public.cards;
create trigger cards_assign_sharing_code_trigger
before insert or update of sharing_code on public.cards
for each row
execute function public.cards_assign_sharing_code();

update public.cards
set sharing_code = public.generate_card_sharing_code()
where sharing_code is null;

alter table public.cards
  alter column sharing_code set default public.generate_card_sharing_code(),
  alter column sharing_code set not null;

create unique index if not exists cards_sharing_code_unique_idx
  on public.cards (sharing_code);

drop policy if exists "cards_select_own" on public.cards;
create policy "cards_select_own"
on public.cards
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "cards_insert_own" on public.cards;
create policy "cards_insert_own"
on public.cards
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "cards_update_own" on public.cards;
create policy "cards_update_own"
on public.cards
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "cards_delete_own" on public.cards;
create policy "cards_delete_own"
on public.cards
for delete
to authenticated
using (auth.uid() = user_id);

create or replace function public.get_shared_card_by_code(p_sharing_code text)
returns table (
  id uuid,
  person_name text,
  image_template text,
  greeting_text text,
  card_date timestamptz,
  sharing_code char(5),
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    c.id,
    c.person_name,
    c.image_template,
    c.greeting_text,
    c.card_date,
    c.sharing_code,
    c.created_at
  from public.cards c
  where p_sharing_code is not null
    and length(trim(p_sharing_code)) = 5
    and c.sharing_code = upper(trim(p_sharing_code))::char(5)
  limit 1;
$$;

revoke all on function public.get_shared_card_by_code(text) from public;
grant execute on function public.get_shared_card_by_code(text) to anon, authenticated;
