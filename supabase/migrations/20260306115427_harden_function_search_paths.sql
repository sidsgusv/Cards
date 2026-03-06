create or replace function public.generate_card_sharing_code()
returns char(5)
language plpgsql
set search_path = public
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
set search_path = public
as $$
begin
  if new.sharing_code is null or btrim(new.sharing_code::text) = '' then
    new.sharing_code = public.generate_card_sharing_code();
  end if;

  return new;
end;
$$;

create or replace function public.cards_set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
