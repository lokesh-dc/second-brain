-- A plan is saved atomically with its trip; estimates never become expenses.
alter table trips add column if not exists itinerary jsonb;
alter table trips add column if not exists planner_preferences jsonb;
