-- User-owned subcategories. A composite foreign key keeps each drop's
-- subcategory within its category and prevents cross-account assignments.
create unique index if not exists categories_id_user_unique on categories (id, user_id);
create table if not exists subcategories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  foreign key (category_id, user_id) references categories(id, user_id) on delete cascade,
  unique (id, category_id, user_id)
);
create unique index if not exists subcategories_unique_name on subcategories (user_id, category_id, lower(trim(name)));
alter table subcategories enable row level security;
create policy "Users manage their own subcategories" on subcategories for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
alter table entries add column if not exists subcategory_id uuid;
alter table entries add constraint entries_subcategory_owner_category_fk foreign key (subcategory_id, category_id, user_id) references subcategories(id, category_id, user_id);
create index if not exists entries_subcategory_idx on entries (subcategory_id);
