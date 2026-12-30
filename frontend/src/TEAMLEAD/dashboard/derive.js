import { isChecklistTicked } from "./checklistState.js";

const MS_DAY = 86400000;
const parse = (date) => {
  const [y, m, d] = date.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const daysUntil = (date) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((parse(date) - today) / MS_DAY);
};
export const showDate = (date) =>
  parse(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
export const percent = (done, total) => (total ? Math.round((done / total) * 100) : 0);

// Shared selector for role dashboards consuming the same phase records.
export const isPhaseApproved = (phase) => phase.reviewStatus === "Confirmed" && phase.teamApproved === true;
export function approvedProjectPhases(data, projectId) {
  return data.phases.filter((p) => p.projectId === projectId && isPhaseApproved(p))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

// Select the records for the project opened by the host application.
export function selectProjectData(data, projectId, { includeDrafts = false } = {}) {
  const projects = data.projects.filter((p) => p.id === projectId);
  const phases = data.phases.filter((p) => p.projectId === projectId && (includeDrafts || isPhaseApproved(p)));
  const phaseIds = new Set(phases.map((p) => p.id));
  const checklist = data.checklist.filter((c) => phaseIds.has(c.phaseId));
  const tasks = data.tasks.filter((t) => t.projectId === projectId);
  const memberIds = new Set([
    ...projects.flatMap((p) => p.memberIds ?? []),
    ...checklist.flatMap((c) => c.memberIds ?? [c.memberId]),
    ...tasks.flatMap((t) => t.memberIds ?? [t.memberId]),
  ]);
  const related = (r) => r.projectId === projectId || phaseIds.has(r.phaseId);
  return {
    ...data, projects, phases, checklist, tasks,
    members: data.members.filter((m) => memberIds.has(m.id) || m.projectIds?.includes(projectId)),
    ...Object.fromEntries(["submissions", "links", "dailyProgress", "messages", "announcements", "meetings", "activities", "notifications"]
      .map((key) => [key, (data[key] ?? []).filter(related)])),
  };
}

// Turns raw records into everything the dashboard shows.
export function derive(data) {
  const { projects, members, phases, checklist, tasks } = data;
  const progress = (items) => {
    const done = items.filter((c) => isChecklistTicked(c, data.submissions)).length;
    return { done, total: items.length, value: percent(done, items.length) };
  };

  const phaseRows = phases.map((p) => ({
    ...p,
    project: projects.find((x) => x.id === p.projectId)?.name ?? "",
    ...progress(checklist.filter((c) => c.phaseId === p.id)),
  }));
  const projectRows = projects.map((p) => {
    const own = phaseRows.filter((h) => h.projectId === p.id);
    const sum = own.reduce((n, h) => n + (h.total ? (h.done / h.total) * 100 : 0), 0);
    return { ...p, phases: own.length, value: own.length ? Math.round(sum / own.length) : 0 };
  });
  const memberRows = members.map((m) => ({
    ...m, ...progress(checklist.filter((c) => (c.memberIds ?? [c.memberId]).includes(m.id))),
  }));

  const open = tasks.filter((t) => t.status !== "Completed");
  const deadlines = [
    ...phaseRows.filter((p) => isPhaseApproved(p) && !p.finalApproved)
      .map((p) => ({ id: p.id, title: `${p.name} phase`, date: p.deadline, priority: p.priority })),
    ...open.map((t) => ({ id: t.id, title: t.title, date: t.deadline, priority: t.priority })),
  ].filter((d) => d.date && daysUntil(d.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));

  return {
    phases: phaseRows,
    projects: projectRows,
    members: memberRows,
    checklist: progress(checklist),
    completedPhases: phases.filter((p) => isPhaseApproved(p) && p.finalApproved).length,
    tasks: {
      Received: tasks.filter((t) => !t.delegated).length,
      Delegated: tasks.filter((t) => t.delegated).length,
      Completed: tasks.length - open.length,
      Pending: open.length,
      Overdue: open.filter((t) => t.deadline && daysUntil(t.deadline) < 0).length,
    },
    reviews: checklist.filter((c) => c.status === "Pending Review").map((c) => ({
      ...c,
      member: members.find((m) => m.id === c.memberId)?.name ?? "",
      phase: phases.find((p) => p.id === c.phaseId)?.name ?? "",
    })),
    deadlines,
    unread: data.notifications.filter((n) => !n.read).length,
  };
}

