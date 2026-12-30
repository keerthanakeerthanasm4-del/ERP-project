export function latestChecklistSubmission(item, submissions = []) {
  const assigned = item.memberIds ?? (item.memberId ? [item.memberId] : []);
  return submissions.filter((s) => s.type === "INDIVIDUAL" && s.checklistId === item.id &&
    (!s.phaseId || s.phaseId === item.phaseId) &&
    (!assigned.length || assigned.includes(s.memberId)))
    .reduce((latest, submission) => {
      const date = submission.submittedAt || submission.date || "";
      const previous = latest?.submittedAt || latest?.date || "";
      return !latest || date >= previous ? submission : latest;
    }, null);
}

export function isChecklistTicked(item, submissions) {
  const latest = latestChecklistSubmission(item, submissions);
  if (latest?.status === "Correction Required") return false;
  if (latest && ["Pending Review", "Approved"].includes(latest.status) && item.submissionCoversTask) return true;
  if (typeof item.completedInWorkspace === "boolean") return item.completedInWorkspace;
  return Boolean(latest && ["Pending Review", "Approved"].includes(latest.status) &&
    (latest.url || latest.files?.some((file) => file.url || file.blob)));
}
