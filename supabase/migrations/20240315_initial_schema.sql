-- Create profiles table
create table profiles (
  id uuid references auth.users on delete cascade not null primary key,
  first_name text,
  last_name text,
  role text check (role in ('Student', 'Professional', 'Recruiter', 'Institution')),
  institution text,
  field_of_study text,
  trust_score integer default 40,
  passport_id text unique,
  github_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Create skills table
create table skills (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  name text not null,
  level text check (level in ('Beginner', 'Intermediate', 'Advanced')),
  years_of_experience text,
  is_verified boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Create certifications table
create table certifications (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  name text not null,
  issuer text not null,
  issue_date text,
  is_verified boolean default false,
  certificate_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Create activities table
create table activities (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  type text not null,
  description text not null,
  timestamp timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Set up Row Level Security (RLS)
alter table profiles enable row level security;
alter table skills enable row level security;
alter table certifications enable row level security;
alter table activities enable row level security;

-- Profiles: Users can view their own profile, anyone can view public profiles
create policy "Public profiles are viewable by everyone." on profiles
  for select using (true);

create policy "Users can insert their own profile." on profiles
  for insert with check (auth.uid() = id);

create policy "Users can update own profile." on profiles
  for update using (auth.uid() = id);

-- Skills/Certifications/Activities: Users can manage their own data
create policy "Users can view own skills." on skills for select using (auth.uid() = user_id);
create policy "Users can insert own skills." on skills for insert with check (auth.uid() = user_id);
create policy "Users can update own skills." on skills for update using (auth.uid() = user_id);

create policy "Users can view own certifications." on certifications for select using (auth.uid() = user_id);
create policy "Users can insert own certifications." on certifications for insert with check (auth.uid() = user_id);

create policy "Users can view own activities." on activities for select using (auth.uid() = user_id);
create policy "Users can insert own activities." on activities for insert with check (auth.uid() = user_id);
