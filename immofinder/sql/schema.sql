-- ImmoFinder — schéma Supabase (PostgreSQL).
-- ⚠️ Non testé sur une instance Supabase : la version de démonstration utilise un magasin en mémoire
--    (lib/store/index.js) avec la même logique. À valider avant la mise en production.

create extension if not exists pgcrypto;

-- Profils : lien avec auth.users (Supabase Auth) et rôle applicatif.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'actif' check (status in ('actif', 'desactive')),
  created_at timestamptz not null default now()
);

-- Sources : portails, agences, flux partenaires.
create table if not exists public.sources (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('portail', 'agence', 'partenaire', 'open-data')),
  color text not null default '#1e3a5f',
  url text,
  mode text not null default 'lien' check (mode in ('demo', 'api', 'lien')),
  adapter text,                       -- identifiant de l'adaptateur de code (lib/services/collector.js)
  active boolean not null default true,
  last_run_at timestamptz,
  last_status text not null default 'jamais collectée'
);

-- Annonces collectées.
create table if not exists public.listings (
  id text primary key,                -- "<source>:<identifiant source>"
  source_id text not null references public.sources (id) on delete cascade,
  source_listing_id text not null,
  title text not null,
  transaction text not null check (transaction in ('achat', 'location')),
  type text not null check (type in ('appartement', 'maison', 'studio')),
  price numeric not null check (price > 0),
  surface numeric not null check (surface > 0),
  rooms integer,
  city text not null,
  zip text,
  district text,
  lat double precision not null,
  lng double precision not null,
  dpe text,
  features jsonb not null default '{}'::jsonb,
  description text,
  photos jsonb not null default '[]'::jsonb,
  url text not null check (url like 'https://%'),
  published_at timestamptz,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expired_at timestamptz,             -- renseigné quand l'annonce n'est plus revue lors des collectes
  link_status text not null default 'non vérifié',
  link_checked_at timestamptz,
  hidden boolean not null default false,
  duplicate_of text references public.listings (id)
);
create index if not exists listings_city_idx on public.listings (city, transaction) where expired_at is null and hidden = false;
create index if not exists listings_geo_idx on public.listings (lat, lng);

-- Historique des collectes (erreurs et volumes).
create table if not exists public.collection_runs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.sources (id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check (status in ('ok', 'erreur')),
  fetched integer not null default 0,
  created integer not null default 0,
  updated integer not null default 0,
  expired integer not null default 0,
  rejected integer not null default 0,
  errors jsonb not null default '[]'::jsonb
);

-- Points d'intérêt (OpenStreetMap) et transactions DVF.
create table if not exists public.points_of_interest (
  id text primary key,
  city text not null,
  category text not null check (category in ('ecole', 'universite', 'transport', 'commerce', 'hopital', 'service')),
  kind text,
  level text,
  name text not null,
  lat double precision not null,
  lng double precision not null
);
create table if not exists public.dvf_transactions (
  id bigserial primary key,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  surface numeric not null,
  price numeric not null,
  year integer
);

-- Sécurité (RLS) : lecture publique des annonces visibles, écriture réservée aux administrateurs.
alter table public.profiles enable row level security;
alter table public.sources enable row level security;
alter table public.listings enable row level security;
alter table public.collection_runs enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and p.status = 'actif');
$$;

create policy "annonces visibles publiquement" on public.listings for select
  using (hidden = false and expired_at is null);
create policy "admin lit toutes les annonces" on public.listings for select using (public.is_admin());
create policy "admin modifie les annonces" on public.listings for all using (public.is_admin()) with check (public.is_admin());

create policy "sources lisibles" on public.sources for select using (true);
create policy "admin gère les sources" on public.sources for all using (public.is_admin()) with check (public.is_admin());

create policy "admin lit les collectes" on public.collection_runs for select using (public.is_admin());
create policy "admin écrit les collectes" on public.collection_runs for insert with check (public.is_admin());

create policy "profil visible par son titulaire" on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "admin gère les profils" on public.profiles for update using (public.is_admin()) with check (public.is_admin());
