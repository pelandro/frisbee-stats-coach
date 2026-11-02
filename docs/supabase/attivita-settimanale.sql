-- =====================================================================================
-- Frisbee Stats — funzione «ping» per tenere attivo il progetto (piano gratuito di Supabase)
-- Da incollare nel pannello di Supabase: SQL Editor → New query → incolla tutto → Run. Si può rilanciare senza danni.
--
-- Il piano gratuito mette in pausa il progetto dopo circa una settimana senza richieste. Un'attività pianificata di GitHub
-- (.github/workflows/supabase-attivo.yml sul ramo main) chiama questa funzione due volte a settimana: esegue una query vera
-- sul database e risponde 1. Non legge né scrive dati di nessuno; può chiamarla anche chi non ha fatto l'accesso.
-- =====================================================================================

create or replace function public.ping()
returns integer
language sql
stable
security invoker
set search_path = public
as $$ select 1 $$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
