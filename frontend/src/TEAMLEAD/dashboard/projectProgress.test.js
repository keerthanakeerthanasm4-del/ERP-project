import test from "node:test";
import assert from "node:assert/strict";
import { recordedProjectSeries } from "./projectProgress.js";

test("overall progress uses recorded dates and the current checklist scope", () => {
  const rows = recordedProjectSeries([
    { id: "1", completedInWorkspace: true, completedAt: "2026-12-01T10:00:00Z" },
    { id: "2", completedInWorkspace: true, completedAt: "2026-12-03T10:00:00Z" },
    { id: "3", completedInWorkspace: false },
  ], [], "2026-12-04");
  assert.deepEqual(rows.map(r => [r.date, r.approved, r.percent]), [
    ["2026-12-01", 1, 33], ["2026-12-02", 1, 33], ["2026-12-03", 2, 67], ["2026-12-04", 2, 67],
  ]);
  assert.deepEqual(rows.map(r => r.recordedThatDay), [1, 0, 1, 0]);
});

test("undated completion is counted today and empty projects have no series", () => {
  assert.deepEqual(recordedProjectSeries([], [], "2026-12-04"), []);
  assert.deepEqual(recordedProjectSeries([{ id: "1", completedInWorkspace: true }], [], "2026-12-04"),
    [{ date: "2026-12-04", approved: 1, total: 1, recordedThatDay: 0, percent: 100 }]);
});

test("project start provides a daily baseline before the first completion", () => {
  const rows = recordedProjectSeries([{ id: "1", completedInWorkspace: true, completedAt: "2026-12-03" }], [], "2026-12-04", "2026-12-01");
  assert.deepEqual(rows.map(r => r.percent), [0, 0, 100, 100]);
});
