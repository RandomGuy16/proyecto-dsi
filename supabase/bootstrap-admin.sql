-- 1. Crea tu primer usuario en Supabase Dashboard > Authentication > Users.
-- 2. Sustituye el correo siguiente y ejecuta este bloque UNA VEZ.
-- No crea ni guarda contraseñas en SQL.
begin;
do $$
declare admin_id uuid;
begin
 select id into admin_id from auth.users where lower(email)=lower('REEMPLAZAR_CORREO_ADMIN');
 if admin_id is null then raise exception 'Primero crea el usuario y sustituye REEMPLAZAR_CORREO_ADMIN'; end if;
 insert into public.profiles(id,full_name,email) select id,coalesce(raw_user_meta_data->>'full_name','Administrador'),email from auth.users where id=admin_id on conflict(id) do update set status='ACTIVE';
 if exists(select 1 from public.distributors where profile_id=admin_id) then raise exception 'No usar una cuenta de distribuidor como administrador'; end if;
 insert into public.profile_roles(profile_id,role_code) values(admin_id,'ADMIN') on conflict do nothing;
end $$;
commit;
