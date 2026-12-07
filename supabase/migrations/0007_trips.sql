create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  start_date date,
  end_date date,
  budget numeric check (budget is null or budget >= 0),
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (end_date is null or start_date is null or end_date >= start_date)
);
alter table trips enable row level security;
create policy "Users manage own trips" on trips for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
alter table entries add column if not exists trip_id uuid;
alter table entries add constraint entries_trip_owner_fkey foreign key (trip_id, user_id) references trips(id, user_id);
create index if not exists entries_trip_id_idx on entries(trip_id) where trip_id is not null;
