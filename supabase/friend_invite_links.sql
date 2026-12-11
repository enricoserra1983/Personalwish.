-- Inviti di amicizia con token monouso, generati dal mittente.
-- Eseguire nel SQL Editor di Supabase prima di distribuire il codice.

create table if not exists public.friend_invite_links (
  token uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null
);

alter table public.friend_invite_links enable row level security;
revoke all on public.friend_invite_links from anon, authenticated;

create or replace function public.create_friend_invite_link()
returns uuid
language plpgsql
security definer
set search_path = public, auth
set row_security = off
as $$
declare v_token uuid;
begin
  if auth.uid() is null then raise exception 'Devi accedere per creare un invito.'; end if;
  insert into public.friend_invite_links(inviter_id)
  values(auth.uid())
  returning token into v_token;
  return v_token;
end;
$$;

create or replace function public.complete_friend_invite(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public, auth
set row_security = off
as $$
declare
  v_inviter uuid;
  v_low uuid;
  v_high uuid;
  v_request_id uuid;
begin
  if auth.uid() is null then raise exception 'Devi accedere per completare l''invito.'; end if;

  select inviter_id into v_inviter
  from public.friend_invite_links
  where token = p_token
    and used_at is null
    and expires_at > now()
  for update;

  if v_inviter is null then
    -- Consente di ripetere in sicurezza il callback dello stesso account.
    if exists(select 1 from public.friend_invite_links where token=p_token and used_by=auth.uid()) then
      return true;
    end if;
    raise exception 'Link di invito non valido, già utilizzato o scaduto.';
  end if;

  if v_inviter = auth.uid() then raise exception 'Non puoi utilizzare un tuo invito.'; end if;

  if not exists(select 1 from public.profiles where id=auth.uid()) then
    raise exception 'Completa prima la registrazione del tuo profilo.';
  end if;

  if not coalesce((select allow_friend_requests from public.profiles where id=auth.uid()), true) then
    raise exception 'Hai disattivato la possibilità di ricevere richieste di amicizia.';
  end if;

  v_low := least(v_inviter, auth.uid());
  v_high := greatest(v_inviter, auth.uid());

  if not exists(select 1 from public.friendships where user_low=v_low and user_high=v_high) then
    select id into v_request_id
    from public.friend_requests
    where requester_id=v_inviter and recipient_id=auth.uid()
      and wishlist_id is null and status='pending'
    limit 1;

    if v_request_id is null then
      insert into public.friend_requests(requester_id, recipient_id, wishlist_id)
      values(v_inviter, auth.uid(), null);
    end if;
  end if;

  update public.friend_invite_links
  set used_at=now(), used_by=auth.uid()
  where token=p_token;

  return true;
end;
$$;

revoke all on function public.create_friend_invite_link() from public;
revoke all on function public.complete_friend_invite(uuid) from public;
grant execute on function public.create_friend_invite_link() to authenticated;
grant execute on function public.complete_friend_invite(uuid) to authenticated;
