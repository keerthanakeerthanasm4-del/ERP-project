import { daysUntil } from "./derive.js";

const levels = { High: 3, Medium: 2, Low: 1 };
export function deadlineBars(deadlines, daysFromToday = daysUntil) {
  return deadlines.filter((d) => d.date).map((deadline) => {
    const explicit = Object.keys(levels).find((p) => p.toLowerCase() === String(deadline.priority ?? "").toLowerCase());
    const days = daysFromToday(deadline.date);
    const priority = explicit ?? (days <= 3 ? "High" : days <= 7 ? "Medium" : "Low");
    return { ...deadline, priority, level: levels[priority], estimated: !explicit };
  }).sort((a, b) => b.level - a.level || a.date.localeCompare(b.date));
}
