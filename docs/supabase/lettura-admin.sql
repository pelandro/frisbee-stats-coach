-- =====================================================================================
-- Frisbee Stats — viste di LETTURA per il proprietario del progetto (facoltativo)
-- Da incollare in Supabase: SQL Editor → New query → incolla tutto → Run. Si può rilanciare senza danni.
--
-- Rende leggibili i dati di tutti gli utenti (la colonna `data` della tabella `docs` è JSON):
--   admin.utenti    una riga per utente: email, quante partite, peso dei dati, ultimo salvataggio
--   admin.partite   una riga per partita: utente, nome, data, evento, squadra, punteggio, stato
--   admin.giocatori una riga per giocatore: utente, nome, numero di maglia
--
-- SICUREZZA: le viste stanno nello schema `admin`, che l'API di Supabase NON espone (di default espone solo `public`),
-- e nessun ruolo dell'app (anon, authenticated) ha il permesso di usarlo. Si leggono solo da qui, dal pannello
-- (SQL Editor o Table Editor → menu «schema» → admin), che gira con i permessi del proprietario del progetto.
-- NON creare queste viste nello schema `public`: lì l'API le renderebbe raggiungibili e mostrerebbero i dati di tutti.
-- =====================================================================================

create schema if not exists admin;
revoke all on schema admin from public;
revoke all on schema admin from anon;
revoke all on schema admin from authenticated;

create or replace view admin.utenti as
select u.email,
       count(*) filter (where d.id <> 'roster' and not d.deleted)  as partite,
       count(*) filter (where d.deleted)                           as eliminate,
       pg_size_pretty(coalesce(sum(octet_length(d.data::text)), 0)) as peso_dati,
       max(d.updated_at)                                           as ultimo_salvataggio,
       u.last_sign_in_at                                           as ultimo_accesso,
       u.id                                                        as user_id
from auth.users u
left join public.docs d on d.user_id = u.id
group by u.id, u.email, u.last_sign_in_at
order by max(d.updated_at) desc nulls last;

-- Il punteggio si calcola come nell'app: una meta è «nostra» se l'ultimo evento è un goal, «loro» se è «them».
create or replace view admin.partite as
select u.email,
       d.data->>'name'                                         as partita,
       d.data->>'date'                                         as data_partita,
       (select e->>'name' from jsonb_array_elements(coalesce(r.data->'ev', '[]'::jsonb)) e where e->>'id' = d.data->>'ev'   limit 1) as evento,
       (select t->>'name' from jsonb_array_elements(coalesce(r.data->'tm', '[]'::jsonb)) t where t->>'id' = d.data->>'team' limit 1) as squadra,
       (select count(*) from jsonb_array_elements(coalesce(d.data->'points', '[]'::jsonb)) p where p->'events'->-1->>'t' = 'goal') as punti_noi,
       (select count(*) from jsonb_array_elements(coalesce(d.data->'points', '[]'::jsonb)) p where p->'events'->-1->>'t' = 'them') as punti_loro,
       jsonb_array_length(coalesce(d.data->'points', '[]'::jsonb)) as mete,
       case when jsonb_typeof(d.data->'tend') = 'number' then
              case when (d.data->>'tend')::numeric > 1 then 'conclusa' else 'in corso' end
            else 'in corso' end                                as stato,
       to_timestamp(d.u / 1000.0)                              as modificata,
       d.id                                                    as id_documento
from public.docs d
join auth.users u on u.id = d.user_id
left join public.docs r on r.user_id = d.user_id and r.id = 'roster' and not r.deleted
where d.id <> 'roster' and not d.deleted
order by u.email, d.u desc;

create or replace view admin.giocatori as
select u.email,
       p->>'name' as giocatore,
       p->>'num'  as maglia
from public.docs d
join auth.users u on u.id = d.user_id
cross join lateral jsonb_array_elements(coalesce(d.data->'list', '[]'::jsonb)) p
where d.id = 'roster' and not d.deleted
order by u.email, nullif(regexp_replace(p->>'num', '\D', '', 'g'), '')::numeric nulls last, p->>'name';

-- Esempi d'uso (in una nuova query):
--   select * from admin.utenti;
--   select * from admin.partite where email = 'qualcuno@esempio.it';
--   select * from admin.giocatori where email = 'qualcuno@esempio.it';
