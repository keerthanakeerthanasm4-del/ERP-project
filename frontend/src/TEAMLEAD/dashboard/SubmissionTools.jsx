import { useState } from "react";
import { Download, ExternalLink, X } from "lucide-react";

export function SubmissionEditor({ type, project, phases, members, checklist, user, onClose, onSave }) {
  const [phaseId, setPhaseId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const overall = type === "OVERALL";
  const submit = async (e) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const files = [...form.getAll("files"), ...form.getAll("folder")].filter((f) => f instanceof File && f.size);
    const url = String(form.get("url") ?? "").trim();
    if (!files.length && !url) { setError("Add a file, folder, or link before submitting."); return; }
    if (!overall && !form.get("checklistId")) { setError("Select a checklist item."); return; }
    setSaving(true);
    setError("");
    try {
      await onSave({
      projectId: project.id, phaseId, type, title: form.get("title"), memberId: overall ? "" : form.get("memberId"),
      submittedBy: overall ? user.name : "", checklistId: form.get("checklistId") || "",
      date: new Date().toISOString().slice(0, 10), submittedAt: new Date().toISOString(), status: "Pending Review", url,
      files: files.map((f) => ({ name: f.webkitRelativePath || f.name, type: f.type, blob: f, url: URL.createObjectURL(f) })),
      });
    } catch { setError("Could not save the submission in this browser. Please try again."); setSaving(false); }
  };
  return <div className="editor-backdrop"><section className="editor pink-editor" role="dialog" aria-modal="true" aria-label="Upload submission">
    <div className="page-heading"><h2>{overall ? "Upload Overall Submission" : "Add Individual Submission"}</h2>
      <button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
    <p className="muted">{overall ? `Submitted by ${user.name} · Team Lead` : "Record the member's individual proof."}</p>
    <form onSubmit={submit}>
      <label className="form-field"><span>Submission title</span><input name="title" required /></label>
      <label className="form-field"><span>Phase</span><select value={phaseId} onChange={(e) => setPhaseId(e.target.value)} required>
        <option value="">Select phase</option>{phases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      {!overall && <>
        <label className="form-field"><span>Team member</span><select name="memberId" value={memberId} onChange={(e) => setMemberId(e.target.value)} required>
          <option value="">Select member</option>{members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="form-field"><span>Checklist item</span><select name="checklistId" key={`${phaseId}-${memberId}`} required>
          <option value="">Select checklist item</option>{checklist.filter((c) => {
            const assigned = c.memberIds ?? (c.memberId ? [c.memberId] : []);
            return c.phaseId === phaseId && memberId && (!assigned.length || assigned.includes(memberId));
          }).map((c) =>
            <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
      </>}
      <label className="form-field"><span>Files, photos, screenshots or documents</span>
        <input name="files" type="file" multiple /></label>
      <>
        <label className="form-field"><span>Folder</span><input name="folder" type="file" multiple {...{ webkitdirectory: "", directory: "" }} /></label>
        <label className="form-field"><span>Link to proof or folder</span><input name="url" type="url" placeholder="https://" /></label>
      </>
      {error && <p role="alert" className="inline-notice">{error}</p>}
      <div className="actions"><button className="key primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Submit for review"}</button>
        <button className="key" type="button" onClick={onClose}>Cancel</button></div>
    </form>
  </section></div>;
}

export function Evidence({ submission }) {
  const files = submission.files ?? [];
  return <div className="evidence">
    {files.map((file) => <div className="evidence-file" key={file.url}>
      {file.type?.startsWith("image/") && <img src={file.url} alt={file.name} />}
      {file.type?.startsWith("video/") && <video src={file.url} controls preload="metadata" />}
      {file.type === "application/pdf" && <details><summary>Preview PDF</summary><iframe src={file.url} title={file.name} /></details>}
      <span>{file.name}</span>
      <div className="actions"><a className="key" href={file.url} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open</a>
        <a className="key" href={file.url} download={file.name.split("/").pop()}><Download size={15} /> Download</a></div>
    </div>)}
    {submission.url && <a className="key" href={submission.url} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Open proof link</a>}
    {!files.length && !submission.url && <p className="muted">No proof file or link attached.</p>}
  </div>;
}
