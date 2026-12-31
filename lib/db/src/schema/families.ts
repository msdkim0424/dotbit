// FiveStudy Kids families: a parent (signed in by an emailed link) and their children's nightly progress.
//
// What we keep about a child, and nothing more (COPPA: the least we can): a first name or nickname,
// the friend they picked, what the tutor has learned about their skills, which nights they played (with the
// colour of the bead they gave Nora), and the short notes written for the parent. No birth dates, photos,
// voice, location or contact details. No child signs in.
//
// Every child row carries parent_id, and the composite foreign keys make sure a child's rows always
// belong to that child's parent. The API server (artifacts/api-server/src/routes/family.ts) only ever
// reads and writes rows of the signed-in parent, sets the times itself and enforces the limits.
//
// Conflicts between devices are settled by stamps that only move forward (`profile_rev`, and one stamp
// per skill in `child_progress.revs`): the server keeps the larger one, so a device pushing an older
// copy can't undo a newer change.
import { sql } from "drizzle-orm";
import {
  bigint, check, foreignKey, index, integer, jsonb, pgTable, primaryKey, smallint, text, timestamp, unique, uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const parentsTable = pgTable("parents", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Lower-cased before it is stored.
  email: text("email").notNull().unique(),
  createdAt: createdAt(),
});

/** A signed-in browser. The cookie holds a random token; only its SHA-256 is kept here. */
export const parentSessionsTable = pgTable(
  "parent_sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    parentId: uuid("parent_id").notNull().references(() => parentsTable.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("parent_sessions_parent_idx").on(t.parentId)],
);

/**
 * An emailed sign-in: a link, and a six-digit code to type where the link can't reach (an app on an iPad's
 * home screen has its own sign-in, and links open in Safari). Each works once, for a few minutes. Only
 * hashes are kept.
 */
export const signInLinksTable = pgTable(
  "sign_in_links",
  {
    tokenHash: text("token_hash").primaryKey(),
    email: text("email").notNull(),
    createdAt: createdAt(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    codeHash: text("code_hash"),
    // Codes typed for this address while this one was open. A few wrong ones close it.
    codeTries: integer("code_tries").notNull().default(0),
    codeUsedAt: timestamp("code_used_at", { withTimezone: true }),
  },
  (t) => [index("sign_in_links_email_idx").on(t.email, t.createdAt)],
);

export const childrenTable = pgTable(
  "children",
  {
    // The device makes the id, so a child created offline keeps the same id once synced.
    id: uuid("id").primaryKey(),
    parentId: uuid("parent_id").notNull().references(() => parentsTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    buddy: text("buddy").notNull().default("pip"),
    // When the name or buddy last changed, by the device's forward-only clock. Larger wins.
    profileRev: bigint("profile_rev", { mode: "number" }).notNull().default(0),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("children_id_parent_id_key").on(t.id, t.parentId),
    index("children_parent_idx").on(t.parentId),
    check("children_name_check", sql`char_length(btrim(${t.name})) between 1 and 40`),
    check("children_buddy_check", sql`${t.buddy} in ('pip', 'mochi', 'bibo', 'lumi')`),
    check("children_profile_rev_check", sql`${t.profileRev} >= 0`),
  ],
);

const childOf = (cols: { childId: any; parentId: any }, name: string) =>
  foreignKey({ name, columns: [cols.childId, cols.parentId], foreignColumns: [childrenTable.id, childrenTable.parentId] })
    .onDelete("cascade");

export const childProgressTable = pgTable(
  "child_progress",
  {
    childId: uuid("child_id").primaryKey(),
    parentId: uuid("parent_id").notNull(),
    // The tutor's Progress object: per skill, recent evidence, level, review step, due day.
    progress: jsonb("progress").notNull().default({}),
    // Per skill, the stamp of the copy in `progress`.
    revs: jsonb("revs").notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    childOf(t, "child_progress_child_fk"),
    index("child_progress_parent_idx").on(t.parentId),
  ],
);

export const childNightsTable = pgTable(
  "child_nights",
  {
    childId: uuid("child_id").notNull(),
    parentId: uuid("parent_id").notNull(),
    // Whole local days since 1970 (engine.ts dayNumber).
    day: integer("day").notNull(),
    // The bead the child picked for Nora's wool that night: its place in the app's list of five.
    bead: smallint("bead"),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ name: "child_nights_pkey", columns: [t.childId, t.day] }),
    childOf(t, "child_nights_child_fk"),
    index("child_nights_parent_idx").on(t.parentId),
    check("child_nights_day_check", sql`${t.day} between 1 and 99999`),
    check("child_nights_bead_check", sql`${t.bead} between 0 and 4`),
  ],
);

export const childNotesTable = pgTable(
  "child_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    childId: uuid("child_id").notNull(),
    parentId: uuid("parent_id").notNull(),
    day: integer("day").notNull(),
    // When the session ended. One note per session, so this is the note's identity across devices.
    endedAt: timestamp("ended_at", { withTimezone: true }).notNull(),
    headline: text("headline").notNull(),
    points: jsonb("points").notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [
    unique("child_notes_child_id_ended_at_key").on(t.childId, t.endedAt),
    childOf(t, "child_notes_child_fk"),
    index("child_notes_parent_idx").on(t.parentId),
    check("child_notes_day_check", sql`${t.day} between 1 and 99999`),
    check("child_notes_headline_check", sql`char_length(${t.headline}) <= 400`),
  ],
);
