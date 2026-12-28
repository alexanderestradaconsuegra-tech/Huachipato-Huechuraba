-- Hectiva: cuentas, fincas, equipo y datos sincronizados.
-- Se pega completo en Supabase > SQL Editor > Run. Se puede volver a correr: no borra datos.
--
-- Cómo se separan los dueños: ningún usuario puede leer ni escribir las tablas directamente (RLS activo, sin permisos).
-- Todo pasa por las funciones de abajo, y cada una revisa primero, con la sesión de quien llama, si pertenece a esa finca y con qué rol.
begin;

create table if not exists public.fincas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 60),
  dueno uuid not null references auth.users (id) on delete restrict,
  version bigint not null default 0, -- sube 1 con cada guardado; ordena los cambios
  creada timestamptz not null default now()
);
create unique index if not exists fincas_una_por_dueno on public.fincas (dueno);

create table if not exists public.miembros (
  finca uuid not null references public.fincas (id) on delete cascade,
  usuario uuid not null references auth.users (id) on delete cascade,
  rol text not null check (rol in ('dueno', 'admin', 'capataz')),
  desde timestamptz not null default now(),
  primary key (finca, usuario)
);
create index if not exists miembros_usuario on public.miembros (usuario);

create table if not exists public.invitaciones (
  finca uuid not null references public.fincas (id) on delete cascade,
  correo text not null check (correo = lower(correo) and correo ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  rol text not null check (rol in ('admin', 'capataz')),
  creada timestamptz not null default now(),
  primary key (finca, correo)
);
create index if not exists invitaciones_correo on public.invitaciones (correo);

create table if not exists public.registros (
  finca uuid not null references public.fincas (id) on delete cascade,
  coleccion text not null,
  id bigint not null check (id > 0),
  datos jsonb,            -- null cuando está borrado
  version bigint not null, -- versión de la finca en que cambió por última vez
  por uuid references auth.users (id) on delete set null,
  actualizado timestamptz not null default now(),
  primary key (finca, coleccion, id)
);
create index if not exists registros_version on public.registros (finca, version);

alter table public.fincas enable row level security;
alter table public.miembros enable row level security;
alter table public.invitaciones enable row level security;
alter table public.registros enable row level security;
revoke all on public.fincas, public.miembros, public.invitaciones, public.registros from public, anon, authenticated;

-- ---------- ayudas internas (nadie las puede llamar desde fuera) ----------
create or replace function public._rol(p_finca uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare r text;
begin
  select m.rol into r from public.miembros m where m.finca = p_finca and m.usuario = auth.uid();
  if r is null then raise exception 'sin_acceso' using errcode = '42501'; end if;
  return r;
end $$;

-- lo que cada rol puede ver y escribir. El capataz no ve ventas, clientes ni gastos.
create or replace function public._puede(p_rol text, p_coleccion text, p_escribe boolean) returns boolean
language sql immutable set search_path = '' as $$
  select case
    when p_rol in ('dueno', 'admin') then p_coleccion in ('ajustes', 'cuarteles', 'insumos', 'labores', 'cosechas', 'clientes', 'ventas', 'gastos', 'personas', 'jornadas', 'marcas')
    when p_rol = 'capataz' and p_escribe then p_coleccion in ('insumos', 'labores', 'cosechas', 'jornadas', 'marcas')
    when p_rol = 'capataz' then p_coleccion in ('ajustes', 'cuarteles', 'insumos', 'labores', 'cosechas', 'personas', 'jornadas', 'marcas')
    else false end
$$;

-- el correo de la sesión, solo si está confirmado
create or replace function public._correo() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null
$$;

-- ---------- cuenta ----------
create or replace function public.mi_cuenta() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  return jsonb_build_object(
    'fincas', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nombre', f.nombre, 'rol', m.rol) order by m.desde)
      from public.miembros m join public.fincas f on f.id = m.finca where m.usuario = auth.uid()), '[]'::jsonb),
    'invitaciones', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'nombre', f.nombre, 'rol', i.rol, 'de', d.email) order by i.creada)
      from public.invitaciones i join public.fincas f on f.id = i.finca join auth.users d on d.id = f.dueno where i.correo = public._correo()), '[]'::jsonb));
end $$;

create or replace function public.crear_finca(p_nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare f uuid;
begin
  if auth.uid() is null then raise exception 'sin_sesion' using errcode = '42501'; end if;
  if coalesce(char_length(btrim(p_nombre)), 0) not between 1 and 60 then raise exception 'nombre_invalido' using errcode = '22023'; end if;
  begin
    insert into public.fincas (nombre, dueno) values (btrim(p_nombre), auth.uid()) returning id into f;
  exception when unique_violation then raise exception 'ya_tiene_finca' using errcode = '22023';
  end;
  insert into public.miembros (finca, usuario, rol) values (f, auth.uid(), 'dueno');
  return f;
end $$;

create or replace function public.responder_invitacion(p_finca uuid, p_acepta boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r text;
begin
  delete from public.invitaciones where finca = p_finca and correo = public._correo() returning rol into r;
  if r is null then raise exception 'sin_invitacion' using errcode = '22023'; end if;
  if p_acepta then insert into public.miembros (finca, usuario, rol) values (p_finca, auth.uid(), r) on conflict (finca, usuario) do nothing; end if;
end $$;

-- ---------- equipo: lo ve y lo cambia solo el dueño ----------
create or replace function public.equipo(p_finca uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if public._rol(p_finca) <> 'dueno' then raise exception 'solo_dueno' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(x order by x ->> 'estado', x ->> 'correo') from (
    select jsonb_build_object('correo', lower(u.email), 'rol', m.rol, 'estado', 'activo') x from public.miembros m join auth.users u on u.id = m.usuario where m.finca = p_finca
    union all select jsonb_build_object('correo', i.correo, 'rol', i.rol, 'estado', 'invitado') from public.invitaciones i where i.finca = p_finca) t), '[]'::jsonb);
end $$;

create or replace function public.invitar(p_finca uuid, p_correo text, p_rol text) returns void
language plpgsql security definer set search_path = '' as $$
declare c text := lower(btrim(p_correo)); u uuid;
begin
  if public._rol(p_finca) <> 'dueno' then raise exception 'solo_dueno' using errcode = '42501'; end if;
  if p_rol is null or p_rol not in ('admin', 'capataz') then raise exception 'rol_invalido' using errcode = '22023'; end if;
  if c is null or c !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then raise exception 'correo_invalido' using errcode = '22023'; end if;
  select m.usuario into u from public.miembros m join auth.users x on x.id = m.usuario where m.finca = p_finca and lower(x.email) = c;
  if u is not null then -- ya está en el equipo: cambia su rol
    if exists (select 1 from public.fincas where id = p_finca and dueno = u) then raise exception 'es_dueno' using errcode = '22023'; end if;
    update public.miembros set rol = p_rol where finca = p_finca and usuario = u;
    return;
  end if;
  if (select count(*) from public.invitaciones where finca = p_finca) >= 50 then raise exception 'demasiadas_invitaciones' using errcode = '22023'; end if;
  insert into public.invitaciones (finca, correo, rol) values (p_finca, c, p_rol) on conflict (finca, correo) do update set rol = excluded.rol;
end $$;

create or replace function public.quitar_del_equipo(p_finca uuid, p_correo text) returns void
language plpgsql security definer set search_path = '' as $$
declare c text := lower(btrim(p_correo));
begin
  if public._rol(p_finca) <> 'dueno' then raise exception 'solo_dueno' using errcode = '42501'; end if;
  delete from public.invitaciones where finca = p_finca and correo = c;
  delete from public.miembros m using auth.users u where m.finca = p_finca and u.id = m.usuario and lower(u.email) = c and m.rol <> 'dueno';
end $$;

-- ---------- datos ----------
-- Lo que cambió después de la versión p_desde. c = colección, i = id, d = datos (null: borrado)
create or replace function public.traer(p_finca uuid, p_desde bigint) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r text := public._rol(p_finca);
begin
  return (select jsonb_build_object('version', f.version, 'nombre', f.nombre, 'rol', r, 'filas',
      coalesce((select jsonb_agg(jsonb_build_object('c', x.coleccion, 'i', x.id, 'd', x.datos) order by x.version, x.coleccion, x.id)
        from public.registros x where x.finca = p_finca and x.version > p_desde and public._puede(r, x.coleccion, false)), '[]'::jsonb))
    from public.fincas f where f.id = p_finca);
end $$;

-- Guarda todo o nada. Si otro equipo guardó antes (p_base ya no es la versión actual) no toca nada y responde conflicto:
-- el sistema trae lo nuevo, lo junta con lo propio e intenta otra vez.
create or replace function public.guardar(p_finca uuid, p_base bigint, p_cambios jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r text := public._rol(p_finca); v bigint; x jsonb;
begin
  if jsonb_typeof(p_cambios) is distinct from 'array' or jsonb_array_length(p_cambios) not between 1 and 5000 then raise exception 'cambios_invalidos' using errcode = '22023'; end if;
  select f.version into v from public.fincas f where f.id = p_finca for update;
  if v is distinct from p_base then return jsonb_build_object('conflicto', true, 'version', v); end if;
  v := v + 1;
  for x in select * from jsonb_array_elements(p_cambios) loop
    if not public._puede(r, coalesce(x ->> 'c', ''), true) then raise exception 'sin_permiso' using errcode = '42501'; end if;
    if jsonb_typeof(x -> 'd') is distinct from 'object' and jsonb_typeof(x -> 'd') is distinct from 'null' then raise exception 'cambios_invalidos' using errcode = '22023'; end if;
    if pg_column_size(x -> 'd') > 65536 then raise exception 'registro_muy_grande' using errcode = '22023'; end if;
    insert into public.registros (finca, coleccion, id, datos, version, por)
      values (p_finca, x ->> 'c', (x ->> 'i')::bigint, nullif(x -> 'd', 'null'::jsonb), v, auth.uid())
      on conflict (finca, coleccion, id) do update set datos = excluded.datos, version = excluded.version, por = excluded.por, actualizado = now();
    if x ->> 'c' = 'ajustes' and coalesce(btrim(x -> 'd' ->> 'fundo'), '') <> '' then
      update public.fincas set nombre = left(btrim(x -> 'd' ->> 'fundo'), 60) where id = p_finca;
    end if;
  end loop;
  update public.fincas set version = v where id = p_finca;
  return jsonb_build_object('conflicto', false, 'version', v);
end $$;

-- ---------- permisos: Supabase deja llamar funciones a cualquiera; aquí solo con sesión, y las internas nadie ----------
revoke all on function public._rol(uuid), public._puede(text, text, boolean), public._correo(), public.mi_cuenta(), public.crear_finca(text),
  public.responder_invitacion(uuid, boolean), public.equipo(uuid), public.invitar(uuid, text, text), public.quitar_del_equipo(uuid, text),
  public.traer(uuid, bigint), public.guardar(uuid, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.mi_cuenta(), public.crear_finca(text), public.responder_invitacion(uuid, boolean), public.equipo(uuid),
  public.invitar(uuid, text, text), public.quitar_del_equipo(uuid, text), public.traer(uuid, bigint), public.guardar(uuid, bigint, jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';
