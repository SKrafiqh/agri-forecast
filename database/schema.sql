-- AgriForecast Extended Schema v2.0
-- Supports: Farmers, Buyers, Admins, e-NAM prices, Listings, Bids, Alerts

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- =============================================
-- USERS PROFILE
-- =============================================
create table if not exists users_profile (
  id uuid references auth.users not null primary key,
  full_name text,
  role text default 'farmer' check (role in ('farmer', 'buyer', 'admin')),
  phone text,
  location text,
  company text,         -- for buyers
  avatar text,          -- emoji avatar
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- MARKETS (e-NAM mandis)
-- =============================================
create table if not exists markets (
  id serial primary key,
  name text not null,
  location text,
  state text,
  apmc_code text,
  latitude decimal(9,6),
  longitude decimal(9,6),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- CROPS
-- =============================================
create table if not exists crops (
  id serial primary key,
  name text not null,
  category text,     -- Cereal, Vegetable, Fruit, Oilseed, etc.
  icon text,         -- emoji icon
  season text,       -- kharif | rabi | zaid
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- HISTORICAL PRICES
-- =============================================
create table if not exists historical_prices (
  id serial primary key,
  market_id integer references markets(id),
  crop_id integer references crops(id),
  price decimal(10, 2) not null,   -- INR per quintal
  date date not null,
  min_price decimal(10,2),
  max_price decimal(10,2),
  arrivals_tonnes decimal(10,2),
  source text default 'manual',   -- manual | ennam | csv
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- FORECASTS (cached predictions)
-- =============================================
create table if not exists forecasts (
  id serial primary key,
  market_id integer references markets(id),
  crop_id integer references crops(id),
  user_id uuid references auth.users,
  predicted_price decimal(10, 2),
  confidence_score decimal(4, 3),
  trend_direction integer,   -- 1=up, 0=stable, -1=down
  input_prices jsonb,        -- array of prices used
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- LISTINGS (farmers posting crops for sale)
-- =============================================
create table if not exists listings (
  id serial primary key,
  farmer_id uuid references auth.users not null,
  crop_name text not null,
  quantity_kg decimal(10, 2) not null,
  asking_price decimal(10, 2) not null,   -- per quintal
  location text not null,
  description text,
  contact text,
  status text default 'active' check (status in ('active', 'sold', 'expired', 'removed')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  expires_at timestamp with time zone
);

-- =============================================
-- BIDS (buyers bidding on listings)
-- =============================================
create table if not exists bids (
  id serial primary key,
  listing_id integer references listings(id) on delete cascade,
  buyer_id uuid references auth.users not null,
  bid_price decimal(10, 2) not null,
  message text,
  status text default 'pending' check (status in ('pending', 'accepted', 'rejected', 'withdrawn')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- PRICE ALERTS
-- =============================================
create table if not exists price_alerts (
  id serial primary key,
  user_id uuid references auth.users not null,
  crop_name text not null,
  target_price decimal(10, 2) not null,
  condition text default 'above' check (condition in ('above', 'below')),
  triggered boolean default false,
  triggered_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- e-NAM PRICE CACHE
-- =============================================
create table if not exists ennam_cache (
  id serial primary key,
  commodity text not null,
  market text not null,
  state text,
  min_price decimal(10, 2),
  max_price decimal(10, 2),
  modal_price decimal(10, 2),
  arrival_date date,
  fetched_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- =============================================
-- ROW LEVEL SECURITY
-- =============================================
alter table users_profile enable row level security;
alter table listings enable row level security;
alter table bids enable row level security;
alter table price_alerts enable row level security;

-- Users can read their own profile
create policy "Users can view own profile" on users_profile for select using (auth.uid() = id);
create policy "Users can update own profile" on users_profile for update using (auth.uid() = id);
create policy "Users can insert own profile" on users_profile for insert with check (auth.uid() = id);

-- Listings are publicly readable, only farmer can insert/update their own
create policy "Anyone can view active listings" on listings for select using (status = 'active');
create policy "Farmers can create listings" on listings for insert with check (auth.uid() = farmer_id);
create policy "Farmers can update own listings" on listings for update using (auth.uid() = farmer_id);
create policy "Farmers can delete own listings" on listings for delete using (auth.uid() = farmer_id);

-- Bids: buyers can create, listing owner and bid owner can view
create policy "Buyers can place bids" on bids for insert with check (auth.uid() = buyer_id);
create policy "Bid owner can view bids" on bids for select using (auth.uid() = buyer_id);

-- Price alerts: users manage their own
create policy "Users manage own alerts" on price_alerts for all using (auth.uid() = user_id);

-- =============================================
-- SEED DATA
-- =============================================
insert into markets (name, location, state, apmc_code) values
  ('Azadpur Mandi', 'Delhi', 'Delhi', 'DL001'),
  ('Vashi APMC', 'Mumbai', 'Maharashtra', 'MH001'),
  ('Kolar APMC', 'Kolar', 'Karnataka', 'KA001'),
  ('Nashik APMC', 'Nashik', 'Maharashtra', 'MH002'),
  ('Kolkata Koley Market', 'Kolkata', 'West Bengal', 'WB001'),
  ('Chennai Koyambedu', 'Chennai', 'Tamil Nadu', 'TN001')
on conflict do nothing;

insert into crops (name, category, icon, season) values
  ('Wheat', 'Cereal', '🌾', 'rabi'),
  ('Rice', 'Cereal', '🍚', 'kharif'),
  ('Onion', 'Vegetable', '🧅', 'rabi'),
  ('Tomato', 'Vegetable', '🍅', 'kharif'),
  ('Potato', 'Vegetable', '🥔', 'rabi'),
  ('Maize', 'Cereal', '🌽', 'kharif'),
  ('Soybean', 'Oilseed', '🫘', 'kharif'),
  ('Cotton', 'Fiber', '☁️', 'kharif'),
  ('Sugarcane', 'Cash Crop', '🎋', 'annual'),
  ('Mango', 'Fruit', '🥭', 'zaid')
on conflict do nothing;
