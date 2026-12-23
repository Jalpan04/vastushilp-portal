import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { createBookingAtomic } from "../src/lib/bookings.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function setupTempDb(): Database.Database {
  const db = new Database(":memory:");
  const schema = fs.readFileSync(path.join(__dirname, "..", "src", "lib", "schema.sql"), "utf8");
  db.exec(schema);
  db.prepare("INSERT INTO users (email, name, role) VALUES (?, ?, ?)").run("staff@vssangath.org", "Staff", "employee");
  db.prepare("INSERT INTO users (email, name, role) VALUES (?, ?, ?)").run("admin@vssangath.org", "Admin", "admin");
  db.prepare("INSERT INTO rooms (name, capacity) VALUES (?, ?)").run("Main Conference Room", 12);
  return db;
}

test("rejects overlapping bookings and allows adjacent slots", () => {
  const db = setupTempDb();
  const first = createBookingAtomic(
    db,
    {
      room_id: 1,
      user_id: 1,
      title: "Design Review",
      project_name: "P1",
      organizer_name: "Staff",
      start_at: "2026-12-22T10:00:00",
      end_at: "2026-12-22T11:00:00",
      attendees: 4,
      notes: "",
    },
    false
  );
  assert.equal(first.ok, true);

  const overlap = createBookingAtomic(
    db,
    {
      room_id: 1,
      user_id: 1,
      title: "Overlap Attempt",
      project_name: "P2",
      organizer_name: "Staff",
      start_at: "2026-12-22T10:30:00",
      end_at: "2026-12-22T11:30:00",
      attendees: 3,
      notes: "",
    },
    false
  );
  assert.equal(overlap.ok, false);
  if (!overlap.ok) assert.equal(overlap.code, "CONFLICT");

  const adjacent = createBookingAtomic(
    db,
    {
      room_id: 1,
      user_id: 1,
      title: "Back-to-Back Review",
      project_name: "P3",
      organizer_name: "Staff",
      start_at: "2026-12-22T11:00:00",
      end_at: "2026-12-22T12:00:00",
      attendees: 2,
      notes: "",
    },
    false
  );
  assert.equal(adjacent.ok, true);
});

test("allows admin override and records reason on displaced booking", () => {
  const db = setupTempDb();
  const initial = createBookingAtomic(
    db,
    {
      room_id: 1,
      user_id: 1,
      title: "Internal Sync",
      project_name: "P1",
      organizer_name: "Staff",
      start_at: "2026-12-22T14:00:00",
      end_at: "2026-12-22T15:00:00",
      attendees: 5,
      notes: "",
    },
    false
  );
  assert.equal(initial.ok, true);

  const overridden = createBookingAtomic(
    db,
    {
      room_id: 1,
      user_id: 2,
      title: "Urgent Partner Review",
      project_name: "P0",
      organizer_name: "Admin",
      start_at: "2026-12-22T14:00:00",
      end_at: "2026-12-22T15:30:00",
      attendees: 8,
      notes: "",
      override: true,
      override_reason: "Client flew in",
    },
    true
  );
  assert.equal(overridden.ok, true);
  if (overridden.ok) assert.equal(overridden.overriddenCount, 1);

  const displaced = db.prepare("SELECT status, override_reason FROM bookings WHERE id = 1").get() as {
    status: string;
    override_reason: string;
  };
  assert.equal(displaced.status, "overridden");
  assert.equal(displaced.override_reason, "Client flew in");
});
