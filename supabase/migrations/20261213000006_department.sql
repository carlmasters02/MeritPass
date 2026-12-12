-- MeritPass migration 0006 — opportunity department (design brief, screen 2). Optional free text, shown to candidates.
alter table opportunities add column department text check (char_length(department) <= 120);
