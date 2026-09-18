create extension if not exists pgcrypto;

create table if not exists capsules (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  message text not null,
  reveal_date date not null,
  created_at timestamptz not null default now(),
  delivered_at timestamptz,
  delivery_token uuid not null default gen_random_uuid()
);

create index if not exists idx_capsules_due on capsules (reveal_date) where delivered_at is null;
create unique index if not exists idx_capsules_delivery_token on capsules (delivery_token);

create table if not exists rate_limits (
  ip text not null,
  day date not null,
  count integer not null default 0,
  primary key (ip, day)
);
