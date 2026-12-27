# Migration history

The archived 20261130095134 SQL is the previous checkout's initial migration.
The VP schema uses a different initial migration in `../migrations`.
Both create tables including Project, ProjectMember, ProjectPhase, Task and
Submission.

The live database migration history could not be checked during this merge.
Do not deploy the VP initial migration to an existing database until its
history and data-preserving upgrade path have been reconciled. No database
migration or reset was run as part of this merge.
