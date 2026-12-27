// lib/db's answer to a connection the database closed (no database needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { connectionLost, reconnecting } from "../../../lib/db/src/reconnect.ts";

const pgError = (code, message = "x") => Object.assign(new Error(message), { code });

test("a lost connection is told apart from a refused statement", () => {
  for (const e of [pgError("57P01"), pgError("08006"), pgError("ECONNRESET"), new Error("Connection terminated unexpectedly")]) {
    assert.equal(connectionLost(e), true, e.code ?? e.message);
  }
  for (const e of [pgError("23505"), pgError("42P01"), new Error("timeout exceeded when trying to connect"), null, undefined]) {
    assert.equal(connectionLost(e), false, String(e?.code ?? e));
  }
});

test("work is run again after a lost connection, and only then", async () => {
  let runs = 0;
  assert.equal(await reconnecting(async () => { if (++runs === 1) throw pgError("57P01"); return "done"; }), "done");
  assert.equal(runs, 2);

  runs = 0;
  await assert.rejects(reconnecting(async () => { runs++; throw pgError("23505"); }), { code: "23505" });
  assert.equal(runs, 1);

  runs = 0;
  await assert.rejects(reconnecting(async () => { runs++; throw pgError("57P01"); }), { code: "57P01" });
  assert.equal(runs, 3, "a database that stays away is given up on");
});
