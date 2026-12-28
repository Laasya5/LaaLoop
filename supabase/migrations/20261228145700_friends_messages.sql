alter table public.friends_participants
  add column if not exists message_to_friend text not null default '';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'friends_participants_message_length'
      and conrelid = 'public.friends_participants'::regclass
  ) then
    alter table public.friends_participants
      add constraint friends_participants_message_length
      check (char_length(message_to_friend) <= 500);
  end if;
end;
$$;
