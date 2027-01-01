// Keep existing checklist records when a draft is edited or confirmed.
export function draftChecklistItems(phase, checklist) {
  const remaining = checklist.filter((c) => c.phaseId === phase.id)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const titles = (phase.plannedChecklist ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const planned = titles.map((title) => {
    const index = remaining.findIndex((item) => item.title === title);
    return index < 0 ? { title } : remaining.splice(index, 1)[0];
  });
  return [...planned, ...remaining];
}

export function confirmPhasePlan(data, projectId, makeId) {
  const checklist = [];
  const orders = new Map();
  const phases = data.phases.map((phase) => {
    if (phase.projectId !== projectId || (phase.reviewStatus && phase.reviewStatus !== "Draft") ||
        !phase.plannedChecklist?.trim()) return phase;
    draftChecklistItems(phase, data.checklist).forEach((item, index) => {
      if (item.id) orders.set(item.id, index + 1);
      else checklist.push({
        id: makeId(), phaseId: phase.id, title: item.title, order: index + 1, memberIds: [], status: "Pending",
      });
    });
    return { ...phase, reviewStatus: "Confirmed", teamApproved: true };
  });
  return { ...data, phases, checklist: [
    ...data.checklist.map((item) => orders.has(item.id) ? { ...item, order: orders.get(item.id) } : item),
    ...checklist,
  ] };
}
