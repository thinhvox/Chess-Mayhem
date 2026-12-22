ALTER TABLE "users" ADD COLUMN "bot_difficulty" text;
--> statement-breakpoint
-- PLAN-M4 A-04: the three computer opponents. "!" is not a valid Argon2 hash, so no password can
-- ever match, and login also refuses accounts with a bot_difficulty.
INSERT INTO "users" ("id", "username", "password_hash", "role", "status", "created_at", "bot_difficulty") VALUES
  ('00000000-0000-4000-8000-0000000000e1', 'cpu_easy', '!', 'player', 'active', now(), 'easy'),
  ('00000000-0000-4000-8000-0000000000e2', 'cpu_medium', '!', 'player', 'active', now(), 'medium'),
  ('00000000-0000-4000-8000-0000000000e3', 'cpu_hard', '!', 'player', 'active', now(), 'hard')
ON CONFLICT DO NOTHING;
