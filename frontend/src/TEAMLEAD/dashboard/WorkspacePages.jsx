import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, Plus, UserRound, X } from "lucide-react";
import TaskIllustration from "./TaskIllustration.jsx";
import { CompletionChart, PhaseCube } from "./Charts.jsx";
import { Evidence, SubmissionEditor } from "./SubmissionTools.jsx";
import MemberDirectory from "./MemberDirectory.jsx";
import PhaseDraftAssistant, { ChecklistAssistant } from "./PhaseDraftAssistant.jsx";
import { confirmPhasePlan, draftChecklistItems } from "./phasePlan.js";
import { derive, isPhaseApproved, showDate } from "./derive.js";
import { BulletGraph, DeadlineGraph } from "./WorkflowCharts.jsx";
import { isChecklistTicked, latestChecklistSubmission } from "./checklistState.js";
import { savePreviewSubmission } from "../data/submissionStore.js";

const TITLES = {
  phases: "Project Phases", checklists: "Checklists",
  tasks: "Tasks", team: "Team Members", submissions: "Submissions", daily: "Daily Progress",
  deadlines: "Deadlines", meetings: "Meetings",
  notifications: "Notifications", announcements: "Announcements", profile: "Profile",
};
const uid = () => globalThis.crypto?.randomUUID?.() ?? `preview-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const dateLabel = (date) => date ? showDate(date) : "Not set";
const field = (name, label, type = "text", extra = {}) => ({ name, label, type, ...extra });
const options = (rows) => rows.map((r) => ({ value: r.id, label: r.name ?? r.title }));
const selectedMembers = (item) => item.memberIds ?? (item.memberId ? [item.memberId] : []);

function Editor({ title, fields, initial, onClose, onSave, children }) {
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const values = Object.fromEntries(form.entries());
    fields.filter((f) => f.type === "multiple").forEach((f) => { values[f.name] = form.getAll(f.name); });
    try { await onSave(values); } catch (error) { setError(error.message || "Could not save this change. Please try again."); }
  };
  return (
    <div className="editor-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className={`editor ${title === "Assign Task" ? "pink-editor" : ""}`} role="dialog" aria-modal="true" aria-label={title}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
        <div className="page-heading"><h2>{title}</h2><button className="icon-button" type="button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
        {title === "Assign Task" && <p className="assign-task-name">{initial.title}</p>}
        <form onSubmit={submit}>
          {fields.map((f, index) => (
            <label className="form-field" key={f.name}>
              <span>{f.label}</span>
              {f.type === "textarea" ? <textarea name={f.name} defaultValue={initial[f.name] ?? ""} required={f.required} rows={3} />
                : f.type === "select" || f.type === "multiple" ? (
                  <select name={f.name} multiple={f.type === "multiple"} required={f.required}
                    defaultValue={initial[f.name] ?? (f.type === "multiple" ? [] : "")}>
                    {f.type === "select" && <option value="">Select {f.label.toLowerCase()}</option>}
                    {(f.options ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                ) : <input autoFocus={index === 0 && f.type === "text"} name={f.name} type={f.type}
                  defaultValue={f.type === "file" ? undefined : initial[f.name] ?? f.defaultValue ?? ""}
                  required={f.required} min={f.type === "number" ? 1 : undefined} accept={f.accept} />}
            </label>
          ))}
          {error && <p role="alert">{error}</p>}
          <div className="actions"><button className="key primary" type="submit">{title === "Assign Task" ? "Assign Task" : title === "Publish announcement" ? "Publish" : "Save"}</button><button className="key" type="button" onClick={onClose}>Cancel</button></div>
        </form>
      </section>
    </div>
  );
}

function Heading({ title, subtitle, action, onAction, showTitle = false }) {
  if (!showTitle && !subtitle && !action) return null;
  return <div className="page-heading"><div>{showTitle && <h2>{title}</h2>}{subtitle && <p className="muted">{subtitle}</p>}</div>
    {action && <button className="key primary" type="button" onClick={onAction}><Plus size={16} />{action}</button>}</div>;
}

export default function WorkspacePages({ page, data, memberHistory, onDataChange, onReview, onGo, initialWorkspace, onAction, capabilities, projectOptions: assignedProjectOptions = [], onProjectSelect, workspaceLoading, workspaceError, onRetry }) {
  const projectId = initialWorkspace?.projectId ?? "";
  const [tab, setTab] = useState(initialWorkspace?.tab ?? "overview");
  const [editor, setEditor] = useState(null);
  const [filter, setFilter] = useState("");
  const [taskType, setTaskType] = useState(initialWorkspace?.taskType ?? "received");
  const [submissionType, setSubmissionType] = useState("INDIVIDUAL");
  const [selectedPhaseId, setSelectedPhaseId] = useState(initialWorkspace?.phaseId ?? "");
  const [draftId, setDraftId] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const toggleChecklist = async (item) => {
    setChecking(true);setCheckError("");
    try {await onAction("check-status", {phaseId:item.phaseId,id:item.id});}
    catch (error) {setCheckError(error.message || "Could not update the checklist item.");}
    finally {setChecking(false);}
  };
  const project = data.projects.find((p) => p.id === projectId);
  const scoped = useMemo(() => {
    if (!project) return data;
    const phases = data.phases.filter((p) => p.projectId === project.id);
    const phaseIds = new Set(phases.map((p) => p.id));
    const checklist = data.checklist.filter((c) => phaseIds.has(c.phaseId));
    const tasks = data.tasks.filter((t) => t.projectId === project.id);
    const memberIds = new Set([
      ...(project.memberIds ?? []), ...checklist.flatMap(selectedMembers), ...tasks.flatMap(selectedMembers),
    ]);
    return {
      ...data, projects: [project], phases, checklist,
      members: data.members.filter((m) => m.projectIds?.includes(project.id) || memberIds.has(m.id)),
      tasks,
      ...Object.fromEntries(["links", "dailyProgress", "submissions", "messages", "announcements", "meetings"].map((key) =>
        [key, (data[key] ?? []).filter((r) => r.projectId === project.id)])),
    };
  }, [data, project]);
  const view = derive(scoped);
  const sortedPhases = [...scoped.phases].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const current = project ? tab : page;
  const update = (fn) => onDataChange ? onDataChange(fn) : onAction?.("unavailable");
  const editMember = (id, changes) => update((old) => ({
    ...old, members: old.members.map((m) => m.id === id ? { ...m, ...changes } : m),
  }));
  const setLeadPhoto = (file) => {
    if (file === null) { update((old) => ({ ...old, user: { ...old.user, profileImage: "" } })); return; }
    if (!file?.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => update((old) => ({ ...old, user: { ...old.user, profileImage: reader.result } }));
    reader.readAsDataURL(file);
  };
  const openEditor = (kind, initial = {}, fields = []) => {
    if (onAction && !["phase", "checklist", "task", "review"].includes(kind)) { onAction("unavailable"); return; }
    setEditor({ kind, initial, fields });
  };
  const closeEditor = () => setEditor(null);
  const saveSubmission = async (submission) => {
    const record = { ...submission, id: uid() };
    await savePreviewSubmission(record);
    update((old) => ({
      ...old,
      submissions: [...(old.submissions ?? []), record],
      checklist: old.checklist.map((c) => c.id === record.checklistId ? { ...c, status: "Pending Review" } : c),
    }));
    closeEditor();
  };
  const reviewSubmission = (submission, nextStatus) => openEditor("review", { ...submission, nextStatus }, [
    field("feedback", nextStatus === "Approved" ? "Review notes" : "Correction feedback", "textarea", { required: nextStatus !== "Approved" }),
  ]);
  const publishedPhases = onAction ? scoped.phases : scoped.phases.filter(isPhaseApproved);
  const phaseOptions = options(publishedPhases);
  const memberOptions = options(scoped.members);
  const projectOptions = options(data.projects);
  const contextProject = project ? project.id : "";
  const projectField = field("projectId", "Project", "select", { options: projectOptions, required: true });
  const phaseField = field("phaseId", "Phase", "select", { options: phaseOptions, required: true });
  const memberField = field("memberIds", "Assigned members", "multiple", { options: memberOptions, required: true });
  const phaseFields = onAction ? [field("name", "Phase name", "text", { required: true }), field("deadline", "Deadline", "date")] : [
    field("name", "Phase name", "text", { required: true }), field("description", "Description", "textarea"),
    field("order", "Phase order", "number", { required: true }),
    field("deadline", "Deadline", "date"), field("outcomes", "Expected outcomes", "textarea"),
    field("plannedChecklist", "Checklist items, one per line", "textarea", { required: true }),
  ];
  const checklistFields = onAction ? [phaseField, field("title", "Checklist title", "text", { required: true })] : [phaseField, field("title", "Checklist title", "text", { required: true }),
    field("description", "Description", "textarea"), field("order", "Item order", "number", { required: true }),
    memberField, field("deadline", "Deadline", "date"), field("proof", "Required submission proof", "textarea")];
  const taskFields = [field("memberId", "Team member", "select", { options: memberOptions, required: true }),
  field("priority", "Priority", "select", { options: ["Low", "Medium", "High"].map((v) => ({ value: v, label: v })), required: true }),
  field("deadline", "Deadline", "date", { required: true })];
  const startPhase = (item = {}) => openEditor("phase", {
    projectId: contextProject, order: scoped.phases.length + 1, ...item,
    ...(item.id ? { plannedChecklist: draftChecklistItems(item, scoped.checklist).map((c) => c.title).join("\n") } : {}),
  }, phaseFields);
  const addDrafts = (suggestions) => {
    setFilter("");
    update((old) => {
      const lastOrder = Math.max(0, ...old.phases.filter((p) => p.projectId === contextProject).map((p) => Number(p.order) || 0));
      const phases = suggestions.map((p, index) => ({
        id: uid(), projectId: contextProject, name: p.name, description: p.description,
        plannedChecklist: p.checklist.join("\n"), order: lastOrder + index + 1,
        reviewStatus: "Draft", teamApproved: false,
      }));
      return { ...old, phases: [...old.phases, ...phases] };
    });
  };
  const startChecklist = (item = {}) => openEditor("checklist", {
    phaseId: selectedPhaseId, order: scoped.checklist.length + 1, ...item, memberIds: selectedMembers(item),
  }, checklistFields);
  const startTask = (task) => openEditor("task", { parentTaskId: task.taskId ?? task.id, phaseId: task.phaseId, title: task.title, description: task.description }, taskFields);
  const confirmPlan = () => {
    if (sortedPhases.some((p) => (!p.reviewStatus || p.reviewStatus === "Draft") && !p.plannedChecklist?.trim())) {
      setFilter("Add at least one checklist item to each draft before confirming.");
      return;
    }
    setFilter("");
    update((old) => confirmPhasePlan(old, contextProject, uid));
  };
  const save = async (values) => {
    const { kind, initial } = editor;
    if (onAction) {
      await onAction(kind, values, initial);
      closeEditor();
      return;
    }
    const record = { ...initial, ...values, id: initial.id || uid(), projectId: contextProject || values.projectId || initial.projectId };
    if (kind === "phase") {
      record.order = Number(record.order);
      record.finalApproved ??= false;
      record.reviewStatus = "Draft";
      record.teamApproved = false;
    }
    if (kind === "checklist") {
      record.order = Number(record.order);
      record.memberId = record.memberIds[0];
      record.status ??= "Pending";
    }
    if (kind === "meeting") record.status = "Requested";
    if (kind === "profile") {
      update((old) => ({ ...old, user: { ...old.user, ...values } }));
      closeEditor();
      return;
    }
    if (kind === "announcement" || kind === "message") {
      record.author = data.user.name;
      record.date = new Date().toISOString().slice(0, 10);
      if (kind === "announcement") record.audience = "All project members";
    }
    if (kind === "review") {
      const { nextStatus, ...original } = initial;
      const reviewed = { ...original, status: nextStatus, feedback: values.feedback, reviewedAt: new Date().toISOString().slice(0, 10) };
      await savePreviewSubmission(reviewed);
      update((old) => ({
        ...old,
        submissions: (old.submissions ?? []).map((s) => s.id === initial.id
          ? reviewed : s),
        checklist: old.checklist.map((c) => c.id === initial.checklistId ? { ...c, status: initial.nextStatus } : c),
      }));
      closeEditor();
      return;
    }
    if (kind === "submission" || kind === "overall") {
      const file = values.file;
      record.fileName = file?.name || "";
      record.url = file instanceof File && file.size ? URL.createObjectURL(file) : values.url;
      record.type = kind === "overall" ? "OVERALL" : "INDIVIDUAL";
      record.status = "Pending Review";
      record.date = new Date().toISOString().slice(0, 10);
      delete record.file;
    }
    const collection = { phase: "phases", checklist: "checklist", task: "tasks", meeting: "meetings",
      link: "links", daily: "dailyProgress", message: "messages", announcement: "announcements", submission: "submissions", overall: "submissions" }[kind];
    update((old) => {
      const rows = old[collection] ?? [];
      if (kind === "task") {
        return { ...old, tasks: [...rows, {
          ...record, memberIds: [record.memberId], delegated: true, status: "Pending", assignedBy: old.user.name,
        }] };
      }
      return { ...old, [collection]: initial.id ? rows.map((r) => r.id === initial.id ? record : r) : [...rows, record] };
    });
    if (kind === "task") setTaskType("assigned");
    closeEditor();
  };
  const remove = (kind, item) => {
    const collection = kind === "phase" ? "phases" : "checklist";
    const dependent = kind === "phase"
      ? data.checklist.some((c) => c.phaseId === item.id) || data.tasks.some((t) => t.phaseId === item.id)
      : data.tasks.some((t) => t.checklistId === item.id);
    if (dependent) { setFilter("Remove linked work before deleting this item."); return; }
    if (window.confirm("Delete this item?")) update((old) => ({ ...old, [collection]: old[collection].filter((r) => r.id !== item.id) }));
  };
  const reorder = (kind, item, direction) => {
    const collection = kind === "phase" ? "phases" : "checklist";
    const rows = [...scoped[collection]].filter((r) => kind === "phase" || r.phaseId === item.phaseId)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const index = rows.findIndex((r) => r.id === item.id);
    const other = rows[index + direction];
    if (!other) return;
    [rows[index], rows[index + direction]] = [rows[index + direction], rows[index]];
    update((old) => ({ ...old, [collection]: old[collection].map((r) => {
      const position = rows.findIndex((s) => s.id === r.id);
      return position < 0 ? r : { ...r, order: position + 1,
        ...(kind === "phase" && r.order !== position + 1
          ? { reviewStatus: "Draft", teamApproved: false } : {}),
      };
    }) }));
  };
  const itemActions = (kind, item, edit) => onAction ? null : <div className="actions">
    <button className="key" type="button" onClick={() => edit(item)}>Edit</button>
    <button className="icon-button" type="button" aria-label="Move up" onClick={() => reorder(kind, item, -1)}><ArrowUp size={16} /></button>
    <button className="icon-button" type="button" aria-label="Move down" onClick={() => reorder(kind, item, 1)}><ArrowDown size={16} /></button>
    <button className="key" type="button" onClick={() => remove(kind, item)}>Delete</button>
  </div>;
  const nameOf = (rows, id) => rows.find((r) => r.id === id)?.name ?? rows.find((r) => r.id === id)?.title ?? "—";
  const list = (rows, render, empty = "No records yet.") => rows.length
    ? <div className="work-list">{rows.map((r) => <div className="work-row" key={r.id}>{render(r)}</div>)}</div>
    : <p className="empty-state">{empty}</p>;
  const requireProject = () => <p className="empty-state">Open an assigned project from the welcome page.</p>;
  const overview = () => <div className="workspace-grid">
    <section className="work-panel"><h2>Project details</h2><dl className="details">
      {[
        ["Project ID", project.id], ["Description", project.description || "Not provided"],
        ["Project Lead", project.projectLead], ["Technical Lead", project.technicalLead],
        ["Start date", dateLabel(project.startDate)], ["Deadline", dateLabel(project.deadline)],
        ["Status", project.status], ["Members", scoped.members.map((m) => m.name).join(", ")],
      ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Not provided"}</dd></div>)}
    </dl></section>
    <section className="work-panel"><h2>Progress</h2><CompletionChart {...view.checklist} />
      <p>Project progress · {view.projects[0]?.value ?? 0}%</p>
      <div className="flat-track"><i style={{ width: `${view.projects[0]?.value ?? 0}%` }} /></div>
      <p className="center muted">{view.completedPhases} of {view.phases.length} phases finally approved</p></section>
  </div>;
  const content = () => {
    switch (current) {
      case "overview": return overview();
      case "phases": {
        if (!project) return onAction ? <><PhaseDraftAssistant onAction={onAction}
          projectAvailable={false} workspaceError={workspaceError} workspaceLoading={workspaceLoading} onRetry={onRetry}
          suggestionsAvailable={capabilities?.phaseSuggestions !== false} /></> : requireProject();
        const drafts = onAction ? [] : sortedPhases.filter((p) => !p.reviewStatus || p.reviewStatus === "Draft");
        const draft = drafts.find((p) => p.id === draftId);
        return <>
          <Heading title="Phases" showTitle={current !== page} action="Create Phase" onAction={() => startPhase()} />
          <PhaseDraftAssistant projectName={project.name} onDrafts={addDrafts} onAction={onAction} suggestionsAvailable={capabilities?.phaseSuggestions !== false} />
          {!onAction && <section className="plan-review">
            <div><b>Phase drafts</b><small>{drafts.length} drafts</small></div>
            {!!drafts.length && <>
              <label className="form-field"><span>Edit a draft</span><select value={draftId} onChange={(e) => setDraftId(e.target.value)}>
                <option value="">Select draft</option>{drafts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></label>
              {draft && <button type="button" className="key" onClick={() => startPhase(draft)}>Edit draft</button>}
              <details className="review-plan-details"><summary>View draft checklists</summary>
                <ol>{drafts.map((p) => <li key={p.id}><b>{p.name}</b>
                  {p.plannedChecklist && <ul>{p.plannedChecklist.split(/\r?\n/).filter(Boolean).map((item, i) => <li key={i}>{item}</li>)}</ul>}
                </li>)}</ol>
              </details>
              <button type="button" className="key primary" onClick={confirmPlan}>Confirm phases</button>
            </>}
          </section>}
          {!onAction && <h2 className="published-heading">Confirmed phases</h2>}
          {publishedPhases.length ? <div className="phase-boxes">
            {publishedPhases.map((p, index) => {
              const value = view.phases.find(row => row.id === p.id)?.value ?? 0;
              return <button key={p.id} type="button" className={`phase-cube-button ${value === 100 ? "complete" : value > 0 ? "partial" : "pending"}`}
              onClick={() => { setSelectedPhaseId(p.id); setTab("checklists"); }}>
              <PhaseCube name={p.name} number={index + 1} value={value} />
              <span className="phase-cube-caption"><b>{p.name}</b><small>{value}% complete</small></span>
              {(p.reviews ?? []).filter(review => review.phaseVersion === p.version).map(review =>
                <small key={review.reviewId}>{review.reviewerRole === "PL" ? "Project Lead" : "Technical Lead"} · {review.decision.replaceAll("_", " ")}</small>)}
            </button>})}
          </div> : <p className="empty-state">Phases appear here after the Team Lead confirms them.</p>}
        </>;
      }
      case "checklists": return !project ? (onAction ? <>
        <section className="work-panel" role="status">
          <h2>{workspaceLoading ? "Loading project phases…" : workspaceError ? "Project data could not be loaded" : "No assigned project"}</h2>
          <p className="muted">{workspaceLoading ? "Fetching your assigned projects." : workspaceError || "Ask the Project Lead to assign a project to this Team Lead account."}</p>
          {!workspaceLoading && <button type="button" className="key" onClick={onRetry}>Refresh projects</button>}
        </section></> : requireProject()) : <>
        <button type="button" className="key" onClick={() => page === "phases" ? setTab("phases") : onGo("phases")}>Back to phases</button>
        <Heading title={selectedPhaseId ? `Checklist · ${nameOf(sortedPhases, selectedPhaseId)}` : "Checklists"}
          showTitle={Boolean(selectedPhaseId) || current !== page}
          action={!onAction && publishedPhases.length && (!selectedPhaseId || publishedPhases.some((p) => p.id === selectedPhaseId)) ? "Add Checklist Item" : undefined}
          onAction={() => startChecklist()} />
        {onAction && <ChecklistAssistant phases={sortedPhases} members={scoped.members} onAction={onAction} phaseId={selectedPhaseId} setPhaseId={setSelectedPhaseId} capabilities={capabilities} />}
        <p className="muted">{capabilities?.checklistManualTicks === false ? "Items tick automatically when the assigned member submits their work. A correction request clears the tick." : capabilities?.checklistWrites === false ? "Checklist completion is read-only until the update API is available." : onAction ? "Tick the box beside a saved title when the work is done." : "Items tick after a matching individual submission with proof. A correction request clears the tick."}</p>
        {checkError && <p role="alert">{checkError}</p>}
        {!onAction && <label className="form-field"><span>Phase</span><select value={selectedPhaseId} onChange={(e) => setSelectedPhaseId(e.target.value)}>
          <option value="">All phases</option>{sortedPhases.map((p) => <option key={p.id} value={p.id}>{p.name}{onAction || isPhaseApproved(p) ? "" : " (Draft)"}</option>)}
        </select></label>}
        {!sortedPhases.length && <div className="empty-state"><p>No phases or checklists have been created for this project yet.</p>
          <button type="button" className="key primary" onClick={() => onGo("phases")}>Create phases and checklists</button></div>}
        {sortedPhases.filter((p) => !selectedPhaseId || p.id === selectedPhaseId).map((phase) => {
          if (!onAction && !isPhaseApproved(phase)) {
            const items = draftChecklistItems(phase, scoped.checklist);
            return <section className="phase-checklist-group" key={phase.id}>
              <div className="page-heading"><h2>{phase.name}</h2><span className="status-badge">Draft</span></div>
              <p className="muted">Draft checklist · Confirm in Phases to activate these items.</p>
              {items.length ? <div className="work-list">{items.map((item, i) => <div className="work-row" key={item.id ?? `draft-${i}`}>
                <div className="checklist-tick"><input type="checkbox" checked={false} disabled aria-label={item.title} /><b>{item.title}</b></div>
              </div>)}</div> : <p className="empty-state">No checklist items in this draft yet.</p>}
              <div className="actions"><button type="button" className="key" onClick={() => startPhase(phase)}>Edit draft checklist</button>
                <button type="button" className="key primary" onClick={() => onGo("phases")}>Go to phase confirmation</button></div>
            </section>;
          }
          const items = scoped.checklist.filter((c) => c.phaseId === phase.id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          const ticked = items.filter((c) => isChecklistTicked(c, scoped.submissions)).length;
          return <section className="phase-checklist-group" key={phase.id}>
            <div className="page-heading"><h2>{phase.name}</h2><span className="status-badge">{ticked} of {items.length} {onAction ? "completed" : "submitted"}</span></div>
            {list(items, (c) => {
              const submission = latestChecklistSubmission(c, scoped.submissions);
              const checked = isChecklistTicked(c, scoped.submissions);
              return <>
                <div className="row-heading">
                  <label className="checklist-tick"><b>{c.title}</b><input type="checkbox" checked={checked}
                    disabled={!onAction || checking || capabilities?.checklistManualTicks === false || capabilities?.checklistWrites === false || Boolean(phase.is_completed)}
                    onChange={() => onAction && toggleChecklist(c)} /></label>
                  <span className="status-badge">{onAction ? (submission?.status === "Correction Required" ? "Correction required" : submission?.status === "Approved" ? "Approved" : submission && checked ? "Submitted" : checked ? "Completed" : "Pending") : checked ? submission?.status === "Approved" ? "Approved" : "Submitted" :
                    submission?.status === "Correction Required" ? "Correction required" : "Not submitted"}</span>
                </div>
                <small>{selectedMembers(c).map((id) => nameOf(scoped.members, id)).join(", ") || "Unassigned"}</small>
                {!checked && c.status === "Approved" && <small>Previous approval has no linked submission with proof.</small>}
                <p>{c.description}</p>{itemActions("checklist", c, startChecklist)}
              </>;
            }, "No checklist items in this phase yet.")}
          </section>;
        })}
      </>;
      case "tasks": return <div className="task-workspace">
        <div className="section-cards" aria-label="Task categories">
          {[["received", "Received Tasks"], ["assigned", "Assigned Tasks"]].map(([id, label]) =>
            <button key={id} type="button" className={`section-choice task-choice ${id}`} aria-current={taskType === id ? "page" : undefined}
              onClick={() => setTaskType(id)}>
              <span className="task-choice-icon" aria-hidden="true"><TaskIllustration kind={id} /></span>
              <span className="task-choice-copy"><strong>{label}</strong>
                <span>{scoped.tasks.filter((t) => id === "assigned" ? t.delegated : !t.delegated).length} tasks</span>
              </span>
              <ChevronRight className="task-choice-arrow" size={19} aria-hidden="true" />
            </button>)}
        </div>
        {["received", "assigned"].filter((type) => taskType === "all" || taskType === type).map((type) =>
          <section className="task-cards" key={type}>
            <BulletGraph type={type} tasks={scoped.tasks.filter((t) => type === "assigned" ? t.delegated : !t.delegated)} />
            {list(scoped.tasks.filter((t) => type === "assigned" ? t.delegated : !t.delegated), (t) => <>
              <div className="row-heading"><b>{t.title}</b><span className="status-badge">{t.status}</span></div>
              <p>Deadline · {dateLabel(t.deadline)}</p>
              {t.priority && <p>Priority · {t.priority}</p>}
              {t.delegated && t.memberId && <p>Assigned to · {nameOf(data.members, t.memberId)}</p>}
              {!t.delegated && t.assignedBy && <p>Received from · {t.assignedBy}</p>}
              {t.instructions && <p>{t.instructions}</p>}
              {!t.delegated && <button type="button" className="key primary" onClick={() => startTask(t)}>Assign Task</button>}
            </>)}
          </section>)}
      </div>;
      case "team": return <>
        <p className="muted">{scoped.members.length} members</p>
        <MemberDirectory data={scoped} memberHistory={memberHistory} onEditMember={editMember} expanded />
      </>;
      case "submissions": return <>
        <div className="section-cards" aria-label="Submission type">
          {[["INDIVIDUAL", "Individual Submissions"], ["OVERALL", "Overall Submissions"]].map(([type, label]) =>
            <button key={type} type="button" className="section-choice illustrated-choice" aria-current={submissionType === type ? "page" : undefined}
              onClick={() => setSubmissionType(type)}>
              <TaskIllustration kind={type === "INDIVIDUAL" ? "submissions" : "report"} />
              <span className="illustrated-choice-copy"><strong>{label}</strong>
                <span>{scoped.submissions.filter((s) => s.type === type).length} submissions</span>
              </span>
            </button>)}
        </div>
        {project && <div className="actions">
          <button type="button" className="key primary" onClick={() => onAction ? onAction("unavailable") : setEditor({ kind: submissionType === "INDIVIDUAL" ? "individual-upload" : "overall-upload" })}>
              {submissionType === "INDIVIDUAL" ? "Add Individual Submission" : "Upload Overall Submission"}
          </button>
        </div>}
        {[submissionType].map((type) => <section className="submission-section" key={type}>
          {list(scoped.submissions.filter((s) => s.type === type), (s) => <>
            <div className="row-heading"><b>{s.title || nameOf(scoped.phases, s.phaseId)}</b><span className="status-badge">{s.status}</span></div>
            <small>Submitted by {type === "OVERALL" ? s.submittedBy || data.user.name : nameOf(data.members, s.memberId)} · {dateLabel(s.date)}</small>
            <small>Phase · {nameOf(data.phases, s.phaseId)}</small>
            <Evidence submission={s} />
            {s.feedback && <p>Feedback: {s.feedback}</p>}
            {type === "INDIVIDUAL" && s.status === "Pending Review" && <div className="actions">
              <button type="button" className="key primary" onClick={() => reviewSubmission(s, "Approved")}>Approve</button>
              <button type="button" className="key" onClick={() => reviewSubmission(s, "Correction Required")}>Request correction</button>
            </div>}
          </>)}
        </section>)}
      </>;
      case "daily": return <>
        <Heading title="Daily Progress" subtitle="Review daily updates and blockers." />
        <label className="form-field"><span>Filter by member</span><select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All members</option>{memberOptions.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
        {list((scoped.dailyProgress ?? []).filter((r) => !filter || r.memberId === filter), (r) => <>
          <b>{nameOf(data.members, r.memberId)}</b><small>{dateLabel(r.date)}</small><p>{r.work}</p><p>Blockers: {r.blockers || "None"}</p></>)}
      </>;
      case "links": return <>
        <Heading title="Project Links" action="Add Link" onAction={() => openEditor("link", {}, [
          field("title", "Resource name", "text", { required: true }), field("url", "URL", "url", { required: true }), ])} />
        {list(scoped.links, (r) => <a href={r.url} target="_blank" rel="noreferrer">{r.title}</a>)}
      </>;
      case "messages": return <>
        <Heading title="Messages" action="Write Message" onAction={() => openEditor("message", {}, [
          field("body", "Message", "textarea", { required: true })])} />
        {list(scoped.messages, (r) => <><b>{r.author}</b><small>{dateLabel(r.date)}</small><p>{r.body}</p></>)}
      </>;
      case "deadlines": return <><Heading title="Deadlines" />
        <DeadlineGraph deadlines={view.deadlines} formatDate={dateLabel} />
      </>;
      case "meetings": return <>
        <Heading title="Meetings" action="Request Meeting" onAction={() => openEditor("meeting", {}, [
          projectField, field("title", "Meeting title", "text", { required: true }), field("purpose", "Purpose", "textarea"),
          field("date", "Preferred date", "date", { required: true }), field("time", "Preferred time", "time", { required: true }),
        ])} />
        {list(scoped.meetings, (r) => <><b>{r.title}</b><small>{dateLabel(r.date)} · {r.time} · {r.status}</small></>)}
      </>;
      case "notifications": return <>{list(data.notifications, (r) => <><b>{r.title}</b><small>{r.read ? "Read" : "New"}</small></>)}
        <h2>Recent activity</h2>{list(data.activities ?? [], (r) => <><b>{r.title}</b><small>{r.when}</small></>)}</>;
      case "profile": return <><Heading title="Team Lead Profile" action="Edit Profile" onAction={() => openEditor("profile", data.user, [
        field("name", "Name", "text", { required: true }), field("username", "Username"), field("email", "Email", "email"),
      ])} /><section className="work-panel lead-profile">
        <div className="directory-portrait">{data.user.profileImage ? <img src={data.user.profileImage} alt="Team Lead profile" /> : <UserRound />}</div>
        <div><h2>{data.user.name}</h2><p>{data.user.username || "Team Lead"}</p><p>{data.user.email}</p>
          <label className="photo-upload">Upload profile photo<input type="file" accept="image/*" onChange={(e) => setLeadPhoto(e.target.files?.[0])} /></label>
          {data.user.profileImage && <button type="button" className="key" onClick={() => setLeadPhoto(null)}>Delete photo</button>}
        </div>
      </section></>;
      case "announcements": return <>
        <Heading title="Announcements" subtitle="Publish a message to all members of this project." action="Publish Announcement"
          onAction={() => openEditor("announcement", {}, [
            field("title", "Announcement title", "text", { required: true }),
            field("body", "Message for all members", "textarea", { required: true }),
          ])} />
        {list(scoped.announcements ?? [], (r) => <><b>{r.title}</b><small>{r.author} · {dateLabel(r.date)} · {r.audience}</small><p>{r.body}</p></>)}
      </>;
      default: return null;
    }
  };
  return (
    <div className="workspace-page">
      {onAction && ["phases", "checklists"].includes(page) && assignedProjectOptions.length > 1 && <label className="form-field">
        <span>Assigned project</span><select value={projectId} onChange={e => onProjectSelect?.(e.target.value)}>
          {assignedProjectOptions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>}
      {filter && current !== "daily" && <p className="inline-notice" role="status">{filter}</p>}
      {content()}
      {(editor?.kind === "individual-upload" || editor?.kind === "overall-upload") &&
        <SubmissionEditor type={editor.kind === "overall-upload" ? "OVERALL" : "INDIVIDUAL"} project={project}
          phases={publishedPhases} members={scoped.members} checklist={scoped.checklist} user={data.user}
          onClose={closeEditor} onSave={saveSubmission} />}
      {editor && !["individual-upload", "overall-upload"].includes(editor.kind) && <Editor key={editor.kind} title={editor.kind === "task" ? "Assign Task" : editor.kind === "announcement" ? "Publish announcement" : editor.kind === "review" ? `${editor.initial.nextStatus} review` : `${editor.initial.id ? "Edit" : "Create"} ${editor.kind}`}
        fields={editor.fields} initial={editor.initial} onClose={closeEditor} onSave={save} />}
    </div>
  );
}
