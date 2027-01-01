import { Router, type IRouter } from "express";
import { bedtime } from "../lib/bedtime";

const router: IRouter = Router();

/** An iPhone only offers to add an event that comes from an address, so the app can't make it by itself. */
router.get("/bedtime.ics", (req, res) => {
  const { from, at, for: friend } = req.query;
  const event = typeof from === "string" && typeof at === "string" && (friend === undefined || typeof friend === "string") ? bedtime(from, at, friend) : null;
  if (!event) {
    res.status(400).json({ error: { code: "400", message: "That isn't a day and a time." } });
    return;
  }
  res.set({ "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="ten-minutes-with-nora.ics"' });
  res.send(event);
});

export default router;
