-- MyPersonalWish: blocca alla fonte le notifiche generate
-- dall'aggiunta automatica di amici alle liste condivise con tutti gli amici.
-- Eseguire questo script DOPO gli altri script SQL delle notifiche.

create or replace function public.notify_list_participant()
returns trigger
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_owner uuid;
  v_title text;
  v_name text;
  v_private_access_mode text;
  v_is_public boolean;
  v_is_owner_friend boolean := false;
begin
  select w.owner_id, w.title, w.private_access_mode, w.is_public
    into v_owner, v_title, v_private_access_mode, v_is_public
  from public.wishlists w
  where w.id = new.wishlist_id;

  -- Non notificare quando il membro viene aggiunto automaticamente
  -- perché è già amico e la lista privata è aperta a tutti gli amici.
  if coalesce(v_is_public, false) = false
     and v_private_access_mode = 'all_friends'
     and v_owner is not null
     and v_owner <> new.user_id then

    select exists (
      select 1
      from public.friendships f
      where (f.user_low = v_owner and f.user_high = new.user_id)
         or (f.user_low = new.user_id and f.user_high = v_owner)
    ) into v_is_owner_friend;

    if v_is_owner_friend then
      return new;
    end if;
  end if;

  -- Conserva la soppressione esplicita per gli inserimenti automatici
  -- che impostano il flag transazionale.
  if current_setting('app.suppress_list_participant_notification', true) = 'on' then
    return new;
  end if;

  if v_owner is not null and v_owner <> new.user_id then
    select p.display_name into v_name
    from public.profiles p
    where p.id = new.user_id;

    insert into public.notifications(user_id, actor_id, type, title, body, wishlist_id)
    values (
      v_owner,
      new.user_id,
      'list_participant',
      'Nuovo partecipante alla lista',
      coalesce(v_name, 'Un utente') || ' partecipa alla lista "' || v_title || '".',
      new.wishlist_id
    );
  end if;

  return new;
end;
$$;

revoke all on function public.notify_list_participant() from public, anon, authenticated;

drop trigger if exists trg_notify_list_participant on public.wishlist_members;
create trigger trg_notify_list_participant
after insert on public.wishlist_members
for each row execute function public.notify_list_participant();
