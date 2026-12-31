// The signed-in parent's family, for the app's offline-first sync (prism-studio src/account/syncCore.ts).
//
// GET  /api/family?since=DAY&notes=N   children, progress, nights since DAY, newest N notes
// POST /api/family/children            { rows: [{ id, name, buddy, profile_rev }] }  add or change
// POST /api/family/children/delete     { ids: [...] }
// POST /api/family/progress            { child_id, progress, revs }  merged skill by skill, larger stamp wins
// POST /api/family/nights              { rows: [{ child_id, day, bead? }] }  a known night only gets a bead it didn't have
// POST /api/family/notes               { rows: [{ child_id, day, ended_at, headline, points }] }  same
// POST /api/family/wipe                deletes every child and everything about them
//
// Every request touches only the signed-in parent's rows. Each write is one transaction: all of it
// or none. A write refused for its data answers 422 with a Postgres-style code (23514 a check or a
// limit, 23503 a child that isn't this parent's), which the app sets aside instead of retrying.
import { Router, type IRouter } from "express";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool, query, reconnecting } from "@workspace/db";
import { requireParent } from "../lib/auth";

const router: IRouter = Router();
router.use("/family", requireParent);

const MAX_CHILDREN = 10;
const uuid = z.string().uuid();
const day = z.number().int().min(1).max(99_999);
const jsonSize = (v: unknown) => Buffer.byteLength(JSON.stringify(v));

const childRow = z.object({
  id: uuid,
  name: z.string().refine((s) => s.trim().length >= 1 && s.trim().length <= 40),
  buddy: z.enum(["pip", "mochi", "bibo", "lumi"]),
  profile_rev: z.union([z.number(), z.string()]).transform(Number).pipe(z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)),
});
const nightRow = z.object({ child_id: uuid, day, bead: z.number().int().min(0).max(4).nullish() });
const noteRow = z.object({
  child_id: uuid,
  day,
  ended_at: z.string().datetime({ offset: true }),
  headline: z.string().max(400),
  points: z.array(z.unknown()).max(8).refine((p) => jsonSize(p) <= 4096),
});
const progressBody = z.object({
  child_id: uuid,
  progress: z.record(z.string().max(64), z.unknown()).refine((p) => jsonSize(p) <= 65_536),
  revs: z.record(z.string().max(64), z.number().int().min(0)).refine((r) => jsonSize(r) <= 8192),
});

class Refused extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}
const refused = (code: string, message: string, status = 422) => new Refused(status, code, message);

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const r = schema.safeParse(value);
  if (!r.success) throw refused("23514", "A row didn't pass its checks.");
  return r.data;
}

/** Every write below is safe to repeat (stamps, "do nothing" on what is known), so a lost connection starts it over. */
const inTransaction = <T>(fn: (c: PoolClient) => Promise<T>): Promise<T> =>
  reconnecting(async () => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      const out = await fn(c);
      await c.query("commit");
      return out;
    } catch (err) {
      await c.query("rollback").catch(() => {});
      throw err;
    } finally {
      c.release();
    }
  });

/** Every child id must be one of this parent's children. */
async function ownChildren(c: PoolClient, parentId: string, ids: string[]): Promise<void> {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const { rows } = await c.query<{ n: string }>(
    `select count(*) as n from children where parent_id = $1 and id = any($2::uuid[])`,
    [parentId, unique],
  );
  if (Number(rows[0]?.n) !== unique.length) throw refused("23503", "A row points at a child that isn't in this family.");
}

router.get("/family", async (req, res, next) => {
  try {
    const parentId = req.parent!.id;
    const since = Math.max(0, Math.min(99_999, Number(req.query.since) || 0));
    const notes = Math.max(1, Math.min(2000, Number(req.query.notes) || 1000));
    const [kids, progress, nights, noteRows] = await Promise.all([
      query(`select id, name, buddy, profile_rev from children where parent_id = $1`, [parentId]),
      query(`select child_id, progress, revs from child_progress where parent_id = $1`, [parentId]),
      query(`select child_id, day, bead from child_nights where parent_id = $1 and day >= $2`, [parentId, since]),
      query(
        `select child_id, day, ended_at, headline, points from child_notes where parent_id = $1
          order by ended_at desc limit $2`,
        [parentId, notes],
      ),
    ]);
    res.json({
      children: kids.rows.map((r) => ({ ...r, profile_rev: Number(r.profile_rev) })),
      progress: progress.rows,
      nights: nights.rows,
      notes: noteRows.rows.map((r) => ({ ...r, ended_at: new Date(r.ended_at).toISOString() })),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/family/children", async (req, res, next) => {
  try {
    const parentId = req.parent!.id;
    const rows = parse(z.array(childRow).max(50), req.body?.rows);
    await inTransaction(async (c) => {
      // One parent's writes queue up here, so two devices can't both add the 10th child.
      await c.query(`select id from parents where id = $1 for update`, [parentId]);
      const ids = rows.map((r) => r.id);
      const existing = await c.query<{ id: string; parent_id: string }>(
        `select id, parent_id from children where id = any($1::uuid[])`,
        [ids],
      );
      if (existing.rows.some((r) => r.parent_id !== parentId)) throw refused("42501", "That child belongs to another family.", 403);
      const known = new Set(existing.rows.map((r) => r.id));
      const added = new Set(ids.filter((id) => !known.has(id))).size;
      if (added) {
        const { rows: count } = await c.query<{ n: string }>(`select count(*) as n from children where parent_id = $1`, [parentId]);
        if (Number(count[0]?.n) + added > MAX_CHILDREN) throw refused("23514", "A family can have at most 10 children.");
      }
      for (const r of rows) {
        // An older edit arriving late keeps what is there.
        await c.query(
          `insert into children (id, parent_id, name, buddy, profile_rev) values ($1, $2, $3, $4, $5)
           on conflict (id) do update
             set name = excluded.name, buddy = excluded.buddy, profile_rev = excluded.profile_rev, updated_at = now()
             where children.parent_id = excluded.parent_id and excluded.profile_rev >= children.profile_rev`,
          [r.id, parentId, r.name.trim(), r.buddy, r.profile_rev],
        );
      }
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/family/children/delete", async (req, res, next) => {
  try {
    const ids = parse(z.array(uuid).max(500), req.body?.ids);
    if (ids.length) await query(`delete from children where parent_id = $1 and id = any($2::uuid[])`, [req.parent!.id, ids]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/family/progress", async (req, res, next) => {
  try {
    const parentId = req.parent!.id;
    const body = parse(progressBody, req.body);
    await inTransaction(async (c) => {
      const child = await c.query(`select 1 from children where id = $1 and parent_id = $2`, [body.child_id, parentId]);
      if (!child.rowCount) throw refused("P0002", "No such child.", 404);
      await c.query(
        `insert into child_progress (child_id, parent_id) values ($1, $2) on conflict (child_id) do nothing`,
        [body.child_id, parentId],
      );
      const { rows } = await c.query<{ progress: Record<string, unknown>; revs: Record<string, number> }>(
        `select progress, revs from child_progress where child_id = $1 for update`,
        [body.child_id],
      );
      const progress = { ...rows[0]!.progress };
      const revs = { ...rows[0]!.revs };
      for (const k of Object.keys(body.progress)) {
        const incoming = body.revs[k] ?? 0;
        if (incoming > (revs[k] ?? -1)) {
          progress[k] = body.progress[k];
          revs[k] = incoming;
        }
      }
      if (jsonSize(progress) > 65_536) throw refused("23514", "This child's progress is too large.");
      await c.query(
        `update child_progress set progress = $2, revs = $3, updated_at = now() where child_id = $1`,
        [body.child_id, JSON.stringify(progress), JSON.stringify(revs)],
      );
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/family/nights", async (req, res, next) => {
  try {
    const parentId = req.parent!.id;
    const rows = parse(z.array(nightRow).max(5000), req.body?.rows);
    await inTransaction(async (c) => {
      await ownChildren(c, parentId, rows.map((r) => r.child_id));
      if (!rows.length) return;
      await c.query(
        // The same night twice in one request would stop the whole insert, so each is taken once.
        `insert into child_nights (child_id, parent_id, day, bead)
           select x.child_id, $1, x.day, max(x.bead) from unnest($2::uuid[], $3::int[], $4::smallint[]) as x(child_id, day, bead)
            group by x.child_id, x.day
         on conflict (child_id, day) do update set bead = excluded.bead
           where child_nights.bead is null and excluded.bead is not null`,
        [parentId, rows.map((r) => r.child_id), rows.map((r) => r.day), rows.map((r) => r.bead ?? null)],
      );
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/family/notes", async (req, res, next) => {
  try {
    const parentId = req.parent!.id;
    const rows = parse(z.array(noteRow).max(2000), req.body?.rows);
    const latest = Date.now() + 86_400_000;
    if (rows.some((r) => new Date(r.ended_at).getTime() > latest)) throw refused("23514", "A note can't end in the future.");
    await inTransaction(async (c) => {
      await ownChildren(c, parentId, rows.map((r) => r.child_id));
      for (const r of rows) {
        await c.query(
          `insert into child_notes (child_id, parent_id, day, ended_at, headline, points) values ($1, $2, $3, $4, $5, $6)
           on conflict (child_id, ended_at) do nothing`,
          [r.child_id, parentId, r.day, r.ended_at, r.headline, JSON.stringify(r.points)],
        );
      }
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/family/wipe", async (req, res, next) => {
  try {
    await query(`delete from children where parent_id = $1`, [req.parent!.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export { Refused };
export default router;
