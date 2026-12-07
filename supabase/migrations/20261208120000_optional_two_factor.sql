-- Two-step sign-in becomes the owner's choice (Admin → Settings)
--
-- 1. private.is_admin() asks for an aal2 session (password plus a verified
--    authenticator code) only from accounts that have a verified second factor.
--    Without one, the password session (aal1) is enough. Supabase Auth refuses
--    to remove a verified factor, or to add another, from an aal1 session, so
--    someone holding only the password can't switch two-step sign-in off.
-- 2. public.admin_access() tells the app where the signed-in account stands,
--    using that same function, so the app and row-level security can't disagree.

-- ---------------------------------------------------------------------------
-- 1. Admin check: allowlisted, and aal2 once the account has a second factor
-- ---------------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1
      from public.admin_users
      where user_id = (select auth.uid())
    )
    and (
      coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
      or not exists (
        select 1
        from auth.mfa_factors
        where user_id = (select auth.uid())
          and status = 'verified'
      )
    );
$$;
comment on function private.is_admin() is
  'True when the JWT subject is in admin_users and, if the account has a verified second factor (two-step sign-in on), the session is aal2. SECURITY DEFINER so policies can read the allowlist and auth.mfa_factors; lives in a schema the Data API does not expose.';

-- ---------------------------------------------------------------------------
-- 2. Where the signed-in account stands, for the app
-- ---------------------------------------------------------------------------
create function public.admin_access()
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then 'signed-out'
    when not exists (
      select 1
      from public.admin_users
      where user_id = (select auth.uid())
    ) then 'not-admin'
    when (select private.is_admin()) then 'admin'
    else 'needs-second-factor'
  end;
$$;
comment on function public.admin_access() is
  'admin, needs-second-factor (two-step sign-in on and the code not entered in this session), not-admin or signed-out. Uses private.is_admin(), so the app applies the same rule as row-level security.';

revoke all on function public.admin_access() from public, anon, authenticated;
grant execute on function public.admin_access() to authenticated;
