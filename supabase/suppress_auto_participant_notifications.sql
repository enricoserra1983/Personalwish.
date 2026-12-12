-- MyPersonalWish: non notificare il proprietario quando un amico
-- viene aggiunto automaticamente ai partecipanti semplicemente aprendo
-- una lista privata già condivisa con tutti gli amici.
-- Eseguire questo script nel SQL Editor di Supabase.

create or replace function public.notify_list_participant()
returns trigger language plpgsql security definer set search_path=public set row_security=off as $$
declare v_owner uuid; v_title text; v_name text;
begin
  if current_setting('app.suppress_list_participant_notification', true) = 'on' then
    return new;
  end if;

  select owner_id,title into v_owner,v_title from public.wishlists where id=new.wishlist_id;
  if v_owner is not null and v_owner<>new.user_id then
    select display_name into v_name from public.profiles where id=new.user_id;
    insert into public.notifications(user_id,actor_id,type,title,body,wishlist_id)
    values(v_owner,new.user_id,'list_participant','Nuovo partecipante alla lista',
           coalesce(v_name,'Un utente')||' partecipa alla lista "'||v_title||'".',new.wishlist_id);
  end if;
  return new;
end; $$;

revoke all on function public.notify_list_participant() from public, anon, authenticated;


-- PersonalWish: restituisce l'elenco dei partecipanti quando la privacy della lista lo consente.
-- Eseguire una volta nel SQL Editor di Supabase.

create or replace function public.get_shared_wishlist(p_share_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
set row_security = off
as $$
declare
  v_w public.wishlists%rowtype;
  v_items jsonb;
  v_participants jsonb := '[]'::jsonb;
  v_can_see_participants boolean := false;
begin
  select * into v_w
  from public.wishlists
  where share_token = p_share_token;

  if not found then
    return null;
  end if;

  -- Mantiene le regole di accesso già previste per le liste private.
  if not v_w.is_public
     and auth.uid() is distinct from v_w.owner_id
     and not exists (
       select 1 from public.wishlist_members m
       where m.wishlist_id = v_w.id and m.user_id = auth.uid()
     )
     and not (
       v_w.private_access_mode = 'all_friends'
       and exists (
         select 1 from public.friendships f
         where (f.user_low = auth.uid() and f.user_high = v_w.owner_id)
            or (f.user_high = auth.uid() and f.user_low = v_w.owner_id)
       )
     ) then
    return jsonb_build_object('access_required', true, 'owner_id', v_w.owner_id);
  end if;

  -- Gli amici ammessi alle liste private condivise con tutti gli amici
  -- vengono registrati come partecipanti, come già previsto dall'app.
  if not v_w.is_public
     and auth.uid() is not null
     and auth.uid() <> v_w.owner_id
     and v_w.private_access_mode = 'all_friends'
     and exists (
       select 1 from public.friendships f
       where (f.user_low = auth.uid() and f.user_high = v_w.owner_id)
          or (f.user_high = auth.uid() and f.user_low = v_w.owner_id)
     ) then
    -- Questa membership è automatica perché l'amico ha già accesso alla lista.
    -- Impedisce al trigger notifiche di scambiarla per un ingresso volontario.
    perform set_config('app.suppress_list_participant_notification', 'on', true);
    insert into public.wishlist_members(wishlist_id, user_id, role)
    values (v_w.id, auth.uid(), 'participant')
    on conflict (wishlist_id, user_id) do nothing;
    perform set_config('app.suppress_list_participant_notification', 'off', true);
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'title', i.title,
        'description', i.description,
        'image_url', i.image_url,
        'product_url', i.product_url,
        'price', i.price,
        'currency', i.currency
      ) order by i.position, i.created_at
    ),
    '[]'::jsonb
  )
  into v_items
  from public.wishlist_items i
  where i.wishlist_id = v_w.id;

  -- Il creatore usa la propria preferenza; un partecipante quella dedicata
  -- agli altri partecipanti. I visitatori non iscritti non vedono i nomi.
  v_can_see_participants :=
    (auth.uid() = v_w.owner_id and coalesce(v_w.owner_sees_participants, false))
    or
    (auth.uid() is not null
      and exists (
        select 1 from public.wishlist_members m
        where m.wishlist_id = v_w.id
          and m.user_id = auth.uid()
          and m.role = 'participant'
      )
      and coalesce(v_w.participants_see_participants, false));

  if v_can_see_participants then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'user_id', m.user_id,
          'display_name', coalesce(nullif(btrim(p.display_name), ''), nullif(btrim(p.username), ''), 'Utente')
        ) order by coalesce(nullif(btrim(p.display_name), ''), nullif(btrim(p.username), ''), 'Utente')
      ),
      '[]'::jsonb
    )
    into v_participants
    from public.wishlist_members m
    join public.profiles p on p.id = m.user_id
    where m.wishlist_id = v_w.id
      and m.role = 'participant';
  end if;

  return jsonb_build_object(
    'id', v_w.id,
    'title', v_w.title,
    'description', v_w.description,
    'items', v_items,
    'participants', v_participants,
    'owner_id', v_w.owner_id,
    'is_public', v_w.is_public
  );
end;
$$;

revoke all on function public.get_shared_wishlist(text) from public;
grant execute on function public.get_shared_wishlist(text) to anon, authenticated;

