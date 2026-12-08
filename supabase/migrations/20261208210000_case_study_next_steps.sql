-- Case studies gain a "Next steps" section: what would come next, following
-- from the limitations. Plain text like the other narrative fields; lines that
-- start with "- " render as a list. Table-level grants and the existing row
-- policies cover the new column, so a draft's next steps stay private.
alter table public.projects
  add column next_steps text not null default '' check (char_length(next_steps) <= 20000);

comment on column public.projects.next_steps is
  'What would come next, following from the limitations. Plans, not claims: no unsupported metrics.';
