-- PersonalWish: eliminazione definitiva dell'account da parte del proprietario.
-- Eseguire questo aggiornamento nell'SQL Editor del progetto Supabase.
-- I file Storage vengono rimossi dal client tramite Storage API prima di
-- invocare questa funzione: non cancellare direttamente storage.objects.

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Devi aver effettuato l''accesso per eliminare l''account.';
  end if;

  -- La cancellazione dell'utente Auth attiva le FK ON DELETE CASCADE
  -- definite nello schema PersonalWish per profilo, liste e dati collegati.
  delete from auth.users
  where id = v_user_id;

  if not found then
    raise exception 'Account non trovato.';
  end if;
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
