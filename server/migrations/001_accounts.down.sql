-- Rollback for 001: removes every account table and all saved data.
drop table if exists sessions;
drop table if exists experiment_runs;
drop table if exists progress_imports;
drop table if exists solved_challenges;
drop table if exists users;
