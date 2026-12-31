# Team Lead

## OpenAI suggestions

Set `OPENAI_API_KEY` in `backend/.env` and restart the backend. Optionally set
`OPENAI_MODEL` to a model supporting structured Responses output. The default is
`gpt-4.1-mini`. Project names, categories, phase names and instructions are sent
to OpenAI to generate editable suggestions. API usage may incur charges.
Suggestions do not save themselves. Phase saving uses the existing phase API.
Checklist suggestions can be added to the manual list and saved to a selected
project member. Each title creates an individual work item under the phase.

The Team Lead dashboard refreshes every 15 seconds while visible. A member
submission ticks its matching work item. The member client can submit using
`POST /api/team-member/individual-tasks/:individualTaskId/submissions` with
`description` and optionally `files` containing `fileName`, `fileUrl`,
`fileType` and `fileSize`. File URLs must already exist. The Team Member UI
must call this endpoint for its submissions to reach the database.

The existing dashboard is in `TeamLeadDashboard.jsx` and `dashboard/`.
Its ERP entry is `/team-lead`.

## Current integration

`GET /api/team-lead/my-projects` loads the assigned projects, members,
phases, technical tasks, individual tasks, checklist items and submissions.
The dashboard maps the returned graph using `data/workspaceRecords.js`.

`POST /api/team-lead/projects/:projectId/phases` submits a phase with a
name and deadline. It creates review requests and notifications for the
Project Lead and assigned Technical Leads. The corresponding `PUT` route at
`/api/team-lead/projects/:projectId/phases/:phaseId` handles revisions.
Project Lead decisions are recorded by the existing review route. A Technical
Lead decision route and combined approval handling are still missing.

General task assignment, submission review and overall report upload remain
unavailable. Checklist work assignment and AI suggestions are implemented as
described above. Existing work and proof can be displayed when returned by the
project route.

## VP data relationships

| Dashboard data | Prisma records |
| --- | --- |
| Projects and members | `Project`, `ProjectMember`, `TeamLead`, `TechLead`, `TeamMember` |
| Phases and review | `ProjectPhase`, `PhaseReview` |
| Technical and individual work | `Task`, `IndividualTask` |
| Individual checklists | `TaskChecklistItem` through `IndividualTask` |
| Submitted proof and review | `Submission`, `SubmissionFile`, `SubmissionReview` |

## Database status

Prisma validation and client generation passed. PostgreSQL is reachable, but
its migration history still contains the old initial migration. The VP initial
migration has not been applied. See
`backend/prisma/migration-history/README.md`. No migration or reset was run.
The live Team Lead workflow cannot be verified until the data-preserving
schema upgrade is reconciled.

## Verification

From `frontend`, run `node --test src/TEAMLEAD/data/workspaceRecords.test.js`
for the mapping tests. The frontend build and backend syntax check also pass.
Test fixtures are not loaded by the dashboard.
