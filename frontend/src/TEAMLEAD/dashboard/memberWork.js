import { isChecklistTicked } from "./checklistState.js";

const assignedTo = (item, id) => (item.memberIds ?? [item.memberId]).includes(id);

function workItems(data, id) {
  const tasks = data.tasks.filter((t) => assignedTo(t, id));
  const checklist = data.checklist.filter((c) => assignedTo(c, id) && !tasks.some((t) => t.checklistId === c.id));
  return [...tasks, ...checklist];
}

export function memberWork(data, id) {
  const work = workItems(data, id);
  const submissions = (data.submissions ?? []).filter((s) => s.memberId === id);
  const done = work.filter((item) => {
    const checklist = item.checklistId ? data.checklist.find((c) => c.id === item.checklistId) :
      data.checklist.find((c) => c === item);
    return checklist ? isChecklistTicked(checklist, submissions) : ["Approved", "Completed"].includes(item.status);
  }).length;
  return { assigned: work.length, completed: done, pending: work.length - done };
}
