-- Ten tester logins: user names admin001 … admin010, passwords pass001 … pass010.
-- Run this once in Supabase (SQL Editor -> New query -> paste -> Run), AFTER schema.sql.
-- They sign in on login.html -> Sign in -> Password, typing just "admin001" (it means admin001@member.local).
-- They are ordinary MEMBERS despite the name: they can use My Satsang (tracker, layout), comment, suggest edits
-- and upload for review, but cannot open the admin back office. No email or mobile check is needed:
-- they come in through the pass PASS-TESTERS. Admin -> Demo pass links -> "Switch off" on that pass
-- shuts all ten out at once. These passwords are easy to guess, so switch the pass off when testing is done.
-- Safe to run again: accounts that already exist are skipped.

insert into public.passes (code, label) values ('PASS-TESTERS', '10 tester logins (admin001–admin010)')
  on conflict (code) do update set revoked = false;

do $$
declare i int; uid uuid; em text; n text;
begin
  for i in 1..10 loop
    n  := lpad(i::text, 3, '0');
    em := 'admin' || n || '@member.local';
    if exists (select 1 from auth.users where email = em) then continue; end if;
    uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', em,
            extensions.crypt('pass' || n, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}',
            jsonb_build_object('name', 'Tester ' || right(n, 2), 'pass', 'PASS-TESTERS'),
            now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', em, 'email_verified', true),
            'email', now(), now(), now());
  end loop;
end $$;

select p.name, u.email as sign_in_as, p.role, p.status, p.pass_code
  from public.profiles p join auth.users u on u.id = p.id
 where p.pass_code = 'PASS-TESTERS' order by u.email;
