begin;
set local lock_timeout = '3s';

create or replace function public.guard_profile_role_plan_update()
returns trigger
language plpgsql
set search_path = ''
as $guard$
begin
  if current_user in ('anon', 'authenticated') or auth.role() in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.role is distinct from 'user' or new.plan is distinct from 'free' then
        raise exception 'Profile role and plan are server managed' using errcode = '42501';
      end if;
    elsif new.role is distinct from old.role or new.plan is distinct from old.plan then
      raise exception 'Profile role and plan are server managed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$guard$;

revoke all on function public.guard_profile_role_plan_update() from public, anon, authenticated;
drop trigger if exists zz_guard_profile_role_plan_update on public.profiles;
create trigger zz_guard_profile_role_plan_update
before insert or update on public.profiles
for each row execute function public.guard_profile_role_plan_update();

commit;
