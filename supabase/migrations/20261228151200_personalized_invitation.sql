alter table public.friends_sessions
  add column if not exists invitation_message text not null default '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'friends_sessions_invitation_message_length'
      and conrelid = 'public.friends_sessions'::regclass
  ) then
    alter table public.friends_sessions
      add constraint friends_sessions_invitation_message_length
      check (char_length(invitation_message) <= 500);
  end if;
end;
$$;

notify pgrst, 'reload schema';
