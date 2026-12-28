create table if not exists public.friends_sessions (
  id uuid primary key default gen_random_uuid(),
  session_token_hash text unique not null,
  session_name text not null default '',
  host_participant_id uuid,
  participant_limit integer not null check (participant_limit between 2 and 8),
  photos_per_participant integer not null check (photos_per_participant between 1 and 8),
  selected_layout text not null default 'side-by-side',
  layout_configuration jsonb not null default '{}'::jsonb,
  session_status text not null default 'CREATED',
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table if not exists public.friends_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.friends_sessions(id) on delete cascade,
  display_name text not null,
  participant_role text not null check (participant_role in ('HOST','FRIEND')),
  participant_order integer not null check (participant_order >= 1),
  participant_status text not null default 'INVITED',
  access_hash text not null,
  joined_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (session_id, participant_order),
  unique (session_id, access_hash)
);

alter table public.friends_sessions
  add constraint friends_sessions_host_fk
  foreign key (host_participant_id) references public.friends_participants(id);

create table if not exists public.friends_photos (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.friends_sessions(id) on delete cascade,
  participant_id uuid not null references public.friends_participants(id) on delete cascade,
  photo_index integer not null check (photo_index >= 1),
  storage_path text not null,
  capture_timestamp timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (session_id, participant_id, photo_index)
);

create table if not exists public.friends_session_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.friends_sessions(id) on delete cascade,
  participant_id uuid references public.friends_participants(id) on delete set null,
  event_type text not null,
  event_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists friends_photos_session_idx on public.friends_photos(session_id, participant_id, photo_index);
create index if not exists friends_events_session_idx on public.friends_session_events(session_id, created_at desc);
create index if not exists friends_participants_session_idx on public.friends_participants(session_id, participant_order);

alter table public.friends_sessions enable row level security;
alter table public.friends_participants enable row level security;
alter table public.friends_photos enable row level security;
alter table public.friends_session_events enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('friends-sessions', 'friends-sessions', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
