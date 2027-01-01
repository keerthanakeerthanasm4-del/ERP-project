import { useState } from "react";
import { UserRound, X } from "lucide-react";
import { memberWork } from "./memberWork.js";
import MemberCompletionGraph from "./MemberCompletionGraph.jsx";
import MemberPerformanceLine from "./MemberPerformanceLine.jsx";

function Portrait({ member }) {
  return <div className="directory-portrait">{member.profileImage
    ? <img src={member.profileImage} alt={`${member.name}'s profile`} />
    : <UserRound aria-label="No profile photo" />}</div>;
}

function MemberProfileEditor({ member, onClose, onSave }) {
  const [name, setName] = useState(member.name ?? "");
  const [usn, setUsn] = useState(member.usn ?? "");
  const [photo, setPhoto] = useState(member.profileImage ?? "");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const readPhoto = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setError("Choose an image file."); return; }
    setReading(true);
    setError("");
    const reader = new FileReader();
    reader.onload = () => { setPhoto(reader.result); setReading(false); };
    reader.onerror = () => { setError("Could not read this photo."); setReading(false); };
    reader.readAsDataURL(file);
  };
  return <div className="editor-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="editor member-profile-editor" role="dialog" aria-modal="true" aria-label="Edit member profile"
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <div className="page-heading"><h2>Edit Profile</h2>
        <button type="button" className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
      <form onSubmit={(e) => { e.preventDefault(); onSave({ name: name.trim(), usn: usn.trim(), profileImage: photo }); }}>
        <div className="member-editor-photo"><Portrait member={{ name, profileImage: photo }} />
          <label className="photo-upload">Change photo<input type="file" accept="image/*" onChange={(e) => readPhoto(e.target.files?.[0])} /></label>
          {photo && <button type="button" className="key" disabled={reading} onClick={() => setPhoto("")}>Delete photo</button>}
        </div>
        <label className="form-field"><span>Name</span><input autoFocus value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label className="form-field"><span>USN</span><input value={usn} onChange={(e) => setUsn(e.target.value)} /></label>
        {error && <p role="alert">{error}</p>}
        <div className="actions"><button type="submit" className="key primary" disabled={reading || !name.trim()}>Save profile</button>
          <button type="button" className="key" onClick={onClose}>Cancel</button></div>
      </form>
    </section>
  </div>;
}

export default function MemberDirectory({ data, memberHistory = {}, onEditMember, expanded = false }) {
  const [editingId, setEditingId] = useState(null);
  const editing = data.members.find((m) => m.id === editingId);
  if (!data.members.length) return <p className="empty-state">No members assigned.</p>;
  return <>
    <div className={`directory-grid ${expanded ? "directory-expanded" : ""}`}>
      {data.members.map((member) => {
        const work = memberWork(data, member.id);
        return <article className="directory-card" key={member.id}>
          <Portrait member={member} />
          <div className="directory-identity"><strong>{member.name}</strong>
            <span className="directory-username">USN: {member.usn || "Not provided"}</span></div>
          <div className="directory-counts">
            <span>Assigned <b>{work.assigned}</b></span>
            <span>Completed <b>{work.completed}</b></span>
            <span>Pending <b>{work.pending}</b></span>
          </div>
          {onEditMember && <button type="button" className="key member-edit-button" onClick={() => setEditingId(member.id)}>Edit Profile</button>}
          <MemberCompletionGraph work={work} name={member.name} />
          <MemberPerformanceLine series={memberHistory[member.id] ?? []} member={member} />
        </article>;
      })}
    </div>
    {editing && onEditMember && <MemberProfileEditor key={editing.id} member={editing}
      onClose={() => setEditingId(null)} onSave={(changes) => { onEditMember(editing.id, changes); setEditingId(null); }} />}
  </>;
}
