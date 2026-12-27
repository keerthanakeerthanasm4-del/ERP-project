// Preview-only fixtures. These records never go to the API.
export const demoProjects = [
  {
    id: "demo-nexus", name: "Nexus ERP",
    phases: [{ id: "demo-dev", name: "Development" }, { id: "demo-test", name: "Testing" }, { id: "demo-design", name: "Design" }],
    teamLeads: [{ userId: 101, name: "Navya S" }, { userId: 102, name: "Keerthana R" }, { userId: 103, name: "Thanuja M" }],
  },
  {
    id: "demo-campus", name: "Campus Portal",
    phases: [{ id: "demo-build", name: "Build" }, { id: "demo-review", name: "Review" }],
    teamLeads: [{ userId: 104, name: "Archana K" }, { userId: 101, name: "Navya S" }],
  },
];

export const demoTasks = [
  ["Design Dashboard UI", 101, "HIGH", "IN_PROGRESS", "2026-12-28"],
  ["Implement Task APIs", 102, "MEDIUM", "TODO", "2026-12-30"],
  ["Testing & Bug Fixes", 103, "HIGH", "COMPLETED", "2026-12-26"],
  ["API Documentation", 101, "MEDIUM", "IN_PROGRESS", "2026-12-29"],
  ["Build Navigation", 102, "LOW", "TODO", "2026-12-31"],
  ["Review Components", 101, "LOW", "COMPLETED", "2027-01-04"],
].map(([title, teamLeadId, priority, status, deadline], index) => ({
  id: `demo-task-${index}`, projectId: "demo-nexus", projectName: "Nexus ERP",
  phaseId: "demo-dev", teamLeadId, teamLeadName: demoProjects[0].teamLeads.find((lead) => lead.userId === teamLeadId).name,
  title, priority, status, deadline, description: "Sample task for the interactive preview.",
}));
