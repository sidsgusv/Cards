drop policy if exists "cards_select_own" on public.cards;
create policy "cards_select_own"
on public.cards
for select
to authenticated
using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users and admins can view profile"
on public.profiles
for select
to authenticated
using (auth.uid() = id or public.is_admin());
