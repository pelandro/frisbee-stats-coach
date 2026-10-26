-- =====================================================================================
-- Frisbee Stats — archivio online (Fase 6)
-- Da incollare nel pannello di Supabase: SQL Editor → New query → incolla tutto → Run.
-- Si può eseguire più volte senza danni (non cancella dati esistenti).
--
-- Cosa crea:
--   * la tabella `docs`: una riga per documento di ciascun utente
--       id = 'roster'      → rosa, eventi, squadre
--       id = 'g_<id>'      → una partita
--     `u` = versione del documento (sale a ogni modifica; di solito è la data/ora in ms); `deleted` = partita eliminata
--     (si tiene una "lapide" perché l'eliminazione arrivi anche agli altri dispositivi)
--   * le regole di sicurezza (RLS): ognuno legge e scrive SOLO le proprie righe; l'accesso senza login è chiuso
--   * la funzione `put_docs`: scrive più documenti in una volta. Una versione più vecchia non sovrascrive mai una più
--     recente. Se il documento porta anche `base` (la versione online che il dispositivo conosceva) la scrittura passa
--     SOLO se online c'è ancora quella versione: se nel frattempo l'ha cambiata un altro dispositivo, non si sovrascrive
--     niente e l'app mostra la scelta guidata. Senza `base` vale la regola semplice (vince `u` più alto).
--     Se avevi già eseguito questo script: rieseguilo, così la funzione si aggiorna (i dati non si toccano).
-- =====================================================================================

create table if not exists public.docs (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  id         text        not null check (id ~ '^(roster|g_[A-Za-z0-9_-]{1,64})$'),
  data       jsonb,
  u          bigint      not null default 0,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (deleted or data is not null),
  check (data is null or octet_length(data::text) < 4000000)
);

alter table public.docs enable row level security;
alter table public.docs force row level security;

drop policy if exists docs_select on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;
create policy docs_select on public.docs for select to authenticated using (user_id = auth.uid());
create policy docs_insert on public.docs for insert to authenticated with check (user_id = auth.uid());
create policy docs_update on public.docs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy docs_delete on public.docs for delete to authenticated using (user_id = auth.uid());

-- Chi non è loggato (ruolo anon) non può fare niente; chi è loggato, solo ciò che le regole sopra permettono.
revoke all on table public.docs from anon;
revoke all on table public.docs from public;
grant select, insert, update, delete on table public.docs to authenticated;

-- Scrive più documenti. Input: [{ "id": "g_123", "data": {...}, "u": 1790000000000, "deleted": false }, ...]
-- Con "base" (numero): [{ "id": "g_123", "data": {...}, "u": 1790000000500, "base": 1790000000000 }, ...]
-- Output: per ogni documento { "id", "u", "ok" }: ok=true se è stato scritto; ok=false se online c'era già una versione
-- uguale o più recente, oppure (con "base") diversa da quella attesa (u = la versione online).
create or replace function public.put_docs(p_docs jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid   uuid := auth.uid();
  d     jsonb;
  r     record;
  del   boolean;
  base_v bigint;
  out   jsonb := '[]'::jsonb;
  now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if uid is null then
    raise exception 'accesso richiesto' using errcode = '28000';
  end if;
  if p_docs is null or jsonb_typeof(p_docs) <> 'array' or jsonb_array_length(p_docs) > 200 then
    raise exception 'richiesta non valida' using errcode = '22023';
  end if;
  for d in select value from jsonb_array_elements(p_docs) loop
    del := coalesce((d->>'deleted')::boolean, false);
    base_v := case when jsonb_typeof(d->'base') = 'number' then (d->>'base')::bigint else null end;
    if (d->>'u')::bigint > now_ms + 172800000 then
      raise exception 'orologio del dispositivo troppo avanti' using errcode = '22023';
    end if;
    insert into public.docs as t (user_id, id, data, u, deleted, updated_at)
    values (uid, d->>'id', case when del then null else d->'data' end, (d->>'u')::bigint, del, now())
    on conflict (user_id, id) do update
      set data = excluded.data, u = excluded.u, deleted = excluded.deleted, updated_at = now()
      where t.u < excluded.u and (base_v is null or t.u = base_v)
    returning t.id, t.u into r;
    if found then
      out := out || jsonb_build_array(jsonb_build_object('id', r.id, 'u', r.u, 'ok', true));
    else
      select x.id, x.u into r from public.docs x where x.user_id = uid and x.id = d->>'id';
      out := out || jsonb_build_array(jsonb_build_object('id', r.id, 'u', r.u, 'ok', false));
    end if;
  end loop;
  return out;
end;
$$;

revoke all on function public.put_docs(jsonb) from public;
revoke all on function public.put_docs(jsonb) from anon;
grant execute on function public.put_docs(jsonb) to authenticated;
