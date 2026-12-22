ALTER TABLE "matches" ADD COLUMN "privacy" text DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "rooms" ADD COLUMN "privacy" text DEFAULT 'friends' NOT NULL;