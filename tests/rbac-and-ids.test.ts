import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { allocateNextTransmittalId } from "../src/lib/sequences.ts";
import { nextDrawingCode } from "../src/lib/format.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function setupTempDb(): Database.Database {
  const db = new Database(":memory:");
  const schema = fs.readFileSync(path.join(__dirname, "..", "src", "lib", "schema.sql"), "utf8");
  db.exec(schema);
  db.prepare("INSERT INTO users (email, name, role) VALUES (?, ?, ?)").run("staff@vssangath.org", "Staff", "employee");
  return db;
}

test("allocates sequential transmittal IDs per year", () => {
  const db = setupTempDb();
  const id1 = allocateNextTransmittalId(db, 2026);
  assert.equal(id1, "VS-TR-2026-001");

  db.prepare(
    `INSERT INTO transmittals (transmittal_id, project_name, recipient_name, issue_date, purpose, created_by)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id1, "Museum", "Consultant A", "2026-12-21", "For Approval", 1);

  const id2 = allocateNextTransmittalId(db, 2026);
  assert.equal(id2, "VS-TR-2026-002");
  assert.equal(allocateNextTransmittalId(db, 2027), "VS-TR-2027-001");
});

test("computes next unique drawing code per discipline", () => {
  assert.equal(nextDrawingCode([], "Architectural"), "A-001");
  assert.equal(nextDrawingCode(["A-001", "A-002", "A-010"], "Architectural"), "A-011");
  assert.equal(nextDrawingCode(["S-101", "S-005"], "Structural"), "S-102");
  assert.equal(nextDrawingCode(["M-001"], "MEP"), "M-002");
});
