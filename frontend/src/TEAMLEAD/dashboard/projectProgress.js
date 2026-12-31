import { isChecklistTicked, latestChecklistSubmission } from "./checklistState.js";

const DAY_MS = 86400000;
const datePart = value => typeof value === "string" ? value.slice(0, 10) : "";
function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const time = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === day;
}

// Reconstruct daily completion for the current checklist scope. Missing dates
// carry the previous count forward. Undated completions are observed today.
export function recordedProjectSeries(checklist, submissions = [], today = localDay(), startDate = null) {
  if (!checklist.length) return [];
  const counts = new Map();
  let undated = 0;
  for (const item of checklist) {
    if (!isChecklistTicked(item, submissions)) continue;
    const submission = latestChecklistSubmission(item, submissions);
    const stamp = submission?.submittedAt || item.completedAt;
    const day = datePart(stamp);
    if (!validDay(day) || day > today) { undated++; continue; }
    counts.set(day, (counts.get(day) || 0) + 1);
  }
  const start = datePart(startDate);
  const dates = [...counts.keys(), today];
  if (validDay(start) && start <= today) dates.push(start);
  const first = dates.sort()[0];
  let approved = 0;
  const rows = [];
  for (let time = Date.parse(`${first}T00:00:00Z`), end = Date.parse(`${today}T00:00:00Z`); time <= end; time += DAY_MS) {
    const date = new Date(time).toISOString().slice(0, 10);
    const count = counts.get(date) || 0;
    approved += count;
    if (date === today) approved += undated;
    rows.push({ date, approved, total: checklist.length, recordedThatDay: count,
      percent: Math.round(100 * approved / checklist.length) });
  }
  return rows;
}

export function localDay(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function recordDailyProgress(history, projectId, date, checklist, submissions = []) {
  const total = checklist.length;
  const approved = checklist.filter((item) => isChecklistTicked(item, submissions)).length;
  return recordDailyCounts(history, projectId, date, total, approved);
}

export function recordDailyCounts(history, key, date, total, approved) {
  if (!key) return history;
  const rows = history[key] ?? [];
  const previous = rows.find((row) => row.date === date);
  if ((!total && !previous) || (previous?.total === total && previous?.approved === approved)) return history;
  const next = [...rows.filter((row) => row.date !== date), { date, total, approved }]
    .sort((a, b) => a.date.localeCompare(b.date));
  return { ...history, [key]: next };
}

export function dailySeries(history, projectId) {
  return (history[projectId] ?? []).filter((row) => row.total > 0)
    .map((row) => ({ ...row, percent: Math.round(row.approved / row.total * 100) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

