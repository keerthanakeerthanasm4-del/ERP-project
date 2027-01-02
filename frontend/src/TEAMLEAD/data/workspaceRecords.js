const list = value => Array.isArray(value) ? value : [];
const textId = value => value == null ? undefined : String(value);
const statusLabel = value => ({
  TODO: "Pending", IN_PROGRESS: "In Progress", SUBMITTED: "Pending Review",
  UNDER_REVIEW: "Pending Review", COMPLETED: "Completed", APPROVED: "Approved",
  CHANGES_REQUESTED: "Correction Required",
}[value] ?? value);

const emptyRecords = user => ({
  user, projects: [], members: [], phases: [], checklist: [], tasks: [],
  submissions: [], links: [], dailyProgress: [], messages: [], announcements: [],
  meetings: [], activities: [], notifications: [],
});

// Convert an already-loaded project graph into the dashboard's display shape.
// Missing relations remain empty. This function does not load or save data.
export function teamLeadWorkspaceRecords(project, me, notifications = []) {
  const user = { ...me, user_id: me?.user_id ?? me?.userId, username: me?.username ?? me?.usn,
    name: me?.name || "Team Lead" };
  const notificationRows = list(notifications).map(n => ({ ...n,
    id: textId(n.notificationId), projectId: n.projectId == null ? undefined : textId(n.projectId),
    title: n.message, read: Boolean(n.readAt),
  }));
  if (!project) return { ...emptyRecords(user), notifications: notificationRows };
  const projectId = textId(project.project_id ?? project.projectId);
  const meetings = list(project.meetings).map(m => ({ ...m,
    id: textId(m.meetingId ?? m.meeting_id), projectId, time: m.startTime ?? m.time,
  }));
  const sourcePhases = list(project.phases);
  const modern = project.projectId != null || project.memberships != null ||
    sourcePhases.some(phase => phase.phaseId != null);

  if (!modern) {
    const people = list(project.members).filter(m => m.user).map(m => ({
      ...m.user, id: textId(m.user.user_id), projectIds: [projectId],
    }));
    const phases = sourcePhases.map(p => ({
      ...p, id: textId(p.phase_id), projectId, name: p.phase_name, order: p.phase_order,
    }));
    const checklist = sourcePhases.flatMap(p => list(p.checklists).map(c => ({
      ...c, id: textId(c.id), phaseId: textId(p.phase_id),
      completedInWorkspace: String(c.status || "").toLowerCase() === "completed",
    })));
    const tasks = list(project.tasks).map(t => ({
      ...t, id: textId(t.task_id), projectId,
      memberId: textId(t.assignedToId), delegated: t.assignedById === user.user_id,
    }));
    return {
      ...emptyRecords(user), projects: [{ ...project, id: projectId, name: project.project_name,
        memberIds: people.map(m => m.id) }],
      members: people, phases, checklist, tasks, meetings,
    };
  }

  const people = list(project.memberships).filter(m => m.user).map(m => ({
    ...m.user, id: textId(m.user.userId), projectIds: [projectId],
    role: m.teamLead ? "TEAM_LEAD" : m.techLead ? "TECH_LEAD" : m.teamMember ? "TEAM_MEMBER" : undefined,
  }));
  const phases = sourcePhases.map(p => ({
    ...p, id: textId(p.phaseId), projectId, name: p.phaseName, order: p.phaseOrder,
    phase_id: p.phaseId, phase_name: p.phaseName, phase_order: p.phaseOrder,
    is_completed: p.status === "COMPLETED", finalApproved: p.status === "COMPLETED",
    reviewStatus: ({ PENDING_REVIEW: "Pending Review", CHANGES_REQUESTED: "Correction Required",
      APPROVED: "Confirmed", IN_PROGRESS: "Confirmed", COMPLETED: "Confirmed" })[p.status] ?? "Draft",
    teamApproved: ["APPROVED", "IN_PROGRESS", "COMPLETED"].includes(p.status),
  }));
  const checklist = [];
  const tasks = [];
  const submissions = [];
  for (const phase of sourcePhases) {
    const phaseId = textId(phase.phaseId);
    for (const task of list(phase.tasks)) {
      // Show assignments to this lead, rather than a second copy of each task.
      if (!list(task.individualTasks).length && task.createdById === user.user_id) {
        tasks.push({ ...task, id: "task:" + task.taskId, projectId, phaseId,
          title: task.title, status: statusLabel(task.status), delegated: true });
      }
      for (const individual of list(task.individualTasks)) {
        const memberId = textId(individual.assignedToId);
        if (individual.assignedToId === user.user_id || individual.assignedById === user.user_id) tasks.push({ ...individual, taskId: task.taskId, id: "individual:" + individual.individualTaskId, projectId, phaseId,
          memberId, memberIds: memberId ? [memberId] : [], title: individual.title ?? task.title,
          instructions: individual.description ?? task.description, assignedBy: individual.assignedBy?.name,
          status: statusLabel(individual.status), delegated: individual.assignedById === user.user_id });
        const individualItems = list(individual.checklistItems);
        for (const item of individualItems) {
          checklist.push({ ...item, id: textId(item.itemId), projectId, phaseId, memberId,
            memberIds: memberId ? [memberId] : [],
            individualTaskId: individual.individualTaskId, submissionCoversTask: individualItems.length === 1,
            order: item.itemOrder, status: item.isCompleted ? "Completed" : "Pending",
            completedInWorkspace: Boolean(item.isCompleted) });
        }
        for (const submission of list(individual.submissions)) {
          submissions.push({ ...submission, id: textId(submission.submissionId), projectId, phaseId,
            memberId, individualTaskId: individual.individualTaskId,
            checklistId: individualItems.length === 1 ? textId(individualItems[0].itemId) : undefined,
            title: individual.title ?? task.title, submittedBy: submission.submittedBy?.name,
            feedback: list(submission.reviews).map(r => r.feedback).filter(Boolean).join("\n"),
            type: "INDIVIDUAL", date: submission.submittedAt,
            status: statusLabel(submission.status),
            files: list(submission.files).map(file => ({
              ...file, name: file.fileName, type: file.fileType, url: file.fileUrl,
            })),
          });
        }
      }
    }
  }
  return {
    ...emptyRecords(user), notifications: notificationRows,
    projects: [{ ...project, id: projectId, name: project.projectName ?? project.project_name,
      startDate: project.startDate ?? project.start_date,
      technicalLead: people.filter(p => p.role === "TECH_LEAD").map(p => p.name).join(", "),
      memberIds: people.map(m => m.id) }],
    members: people, phases, checklist, tasks, submissions, meetings,
  };
}
