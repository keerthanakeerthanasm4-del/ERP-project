import test from "node:test";
import assert from "node:assert/strict";
import { teamLeadWorkspaceRecords } from "./workspaceRecords.js";
import { derive, selectProjectData } from "../dashboard/derive.js";
import { isChecklistTicked, latestChecklistSubmission } from "../dashboard/checklistState.js";

test("maps the VP schema's nested work and proof records", () => {
  const records = teamLeadWorkspaceRecords({
    projectId: "P1", projectName: "Project",
    memberships: [{ user: { userId: 2, name: "Member" }, teamMember: {} }],
    phases: [{
      phaseId: 3, phaseName: "Build", phaseOrder: 1, status: "IN_PROGRESS",
      tasks: [{
        taskId: 4, title: "Technical task", status: "IN_PROGRESS",
        individualTasks: [{
          individualTaskId: 5, assignedToId: 2, assignedById: 1, status: "SUBMITTED",
          checklistItems: [{ itemId: 6, title: "Verify output", itemOrder: 1, isCompleted: true }],
          submissions: [{ submissionId: 7, status: "SUBMITTED",
            files: [{ fileName: "proof.pdf", fileType: "application/pdf", fileUrl: "/proof.pdf" }] }],
        }],
      }],
    }],
  }, { userId: 1, name: "Lead" });
  assert.equal(records.projects[0].id, "P1");
  assert.equal(records.phases[0].name, "Build");
  assert.equal(records.members[0].id, "2");
  assert.equal(records.checklist[0].completedInWorkspace, true);
  assert.equal(records.checklist[0].phaseId, "3");
  assert.equal(records.tasks[1].delegated, true);
  assert.equal(records.submissions[0].files[0].url, "/proof.pdf");
});

test("keeps the existing schema and empty relations usable", () => {
  const records = teamLeadWorkspaceRecords({
    project_id: "P2", project_name: "Project", phases: [
      { phase_id: 8, phase_name: "Plan", phase_order: 1,
        checklists: [{ id: 9, title: "Plan work", status: "Completed" }] },
    ],
  }, null);
  assert.equal(records.checklist[0].completedInWorkspace, true);
  assert.deepEqual(records.submissions, []);
  assert.deepEqual(teamLeadWorkspaceRecords(null, null).projects, []);
});

test("the dashboard can select and derive VP project work and notifications", () => {
  const records = teamLeadWorkspaceRecords({
    project_id: "P3", project_name: "Campus", projectLead: "Project Lead",
    memberships: [
      { user: { userId: 1, name: "Lead" }, teamLead: {} },
      { user: { userId: 2, name: "Engineer" }, teamMember: {} },
      { user: { userId: 3, name: "Technical Lead" }, techLead: {} },
    ],
    phases: [{ phaseId: 10, phaseName: "Build", phaseOrder: 1, status: "PENDING_REVIEW",
      tasks: [{ taskId: 20, title: "Implement", status: "IN_PROGRESS", individualTasks: [{
        individualTaskId: 30, assignedToId: 2, assignedById: 1, status: "COMPLETED",
        checklistItems: [{ itemId: 40, title: "Test", isCompleted: true }],
        submissions: [{ submissionId: 50, status: "SUBMITTED", files: [{ fileName: "proof.pdf", fileUrl: "/proof", fileType: "application/pdf" }] }],
      }] }],
    }],
  }, { userId: 1, name: "Lead" }, [
    { notificationId: 60, projectId: "P3", message: "New submission", readAt: null },
  ]);
  const selected = selectProjectData(records, "P3", { includeDrafts: true });
  const view = derive(selected);
  assert.equal(selected.projects[0].technicalLead, "Technical Lead");
  assert.equal(selected.phases[0].reviewStatus, "Pending Review");
  assert.deepEqual(selected.checklist[0].memberIds, ["2"]);
  assert.equal(view.checklist.done, 1);
  assert.equal(view.tasks.Delegated, 1);
  assert.equal(selected.submissions[0].files[0].url, "/proof");
  assert.equal(view.unread, 1);
});

test("a submission ticks only its own work and a correction clears the tick", () => {
  const records = teamLeadWorkspaceRecords({ projectId: "P", memberships: [], phases: [{ phaseId: 1,
    tasks: [{ taskId: 2, title: "Build", individualTasks: [{ individualTaskId: 3, assignedToId: 4,
      checklistItems: [{ itemId: 5, title: "Build", isCompleted: false }],
      submissions: [{ submissionId: 6, status: "SUBMITTED", submittedAt: "2026-12-01" }],
    }, { individualTaskId: 7, assignedToId: 8, checklistItems: [{ itemId: 9, title: "Test", isCompleted: false }], submissions: [] }] }],
  }] });
  assert.equal(isChecklistTicked(records.checklist[0], records.submissions), true);
  assert.equal(isChecklistTicked(records.checklist[1], records.submissions), false);
  assert.equal(latestChecklistSubmission(records.checklist[0], records.submissions).status, "Pending Review");
  const corrected = [...records.submissions, { ...records.submissions[0], status: "Correction Required", date: "2026-12-02" }];
  assert.equal(isChecklistTicked(records.checklist[0], corrected), false);
});
