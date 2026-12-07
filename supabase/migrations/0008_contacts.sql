-- Contacts remain available after a trip ends.
create table if not exists contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trip_id uuid,
  name text not null check (length(trim(name)) between 1 and 120),
  phone text check (phone is null or length(phone) <= 80),
  instagram text check (instagram is null or length(instagram) <= 30),
  notes text not null default '' check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (trip_id, user_id) references trips(id, user_id),
  check (phone is not null or instagram is not null)
);
alter table contacts enable row level security;
create policy "Users manage own contacts" on contacts for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists contacts_user_trip_idx on contacts(user_id, trip_id);
