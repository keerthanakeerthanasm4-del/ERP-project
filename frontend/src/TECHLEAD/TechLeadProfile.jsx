import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Camera, Crown, IdCard, Layers, Mail, Pencil, UserRound, X } from "lucide-react";
import { currentToken, techLeadApi } from "./techLeadApi.js";
import "./TechLeadProfile.css";
import profileHeadingAvatar from "../assets/png/profile-heading-avatar.png";

function ProfileHeadingBoy() {
  return <img className="tl-p-heading-boy" src={profileHeadingAvatar} alt="" aria-hidden="true" />;
}
const demoProfile = {
  name: "Ananya Sharma", email: "ananya@example.com", usn: "15V22CS123",
  department: "Computer Science", role: "TECH_LEAD", phone: "", profileImage: null,
};
const demoModeKey = "techLeadProfileDemoMode";
const demoProfileKey = "techLeadProfileDemoData";

function readSession(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
function writeSession(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch { /* The page still works when storage is unavailable. */ }
}
function cachedAccount() {
  try {
    if (!currentToken()) return {};
    return JSON.parse(localStorage.getItem("user") || sessionStorage.getItem("user") || "{}") || {};
  } catch { return {}; }
}
function savedDemoProfile() {
  try { return JSON.parse(readSession(demoProfileKey)) || demoProfile; } catch { return demoProfile; }
}

function ProfileArtwork() {
  return <svg className="tl-p-art" viewBox="0 0 320 185" aria-hidden="true">
    <defs>
      <linearGradient id="profile-art-panel" x2="1" y2="1">
        <stop stopColor="#69428b" /><stop offset="1" stopColor="#30213f" />
      </linearGradient>
      <linearGradient id="profile-art-figure" x2="0" y2="1">
        <stop stopColor="#e2baff" /><stop offset="1" stopColor="#9258c2" />
      </linearGradient>
    </defs>
    <ellipse cx="164" cy="147" rx="142" ry="25" fill="none" stroke="#ba8aee" strokeWidth="2" opacity=".65" />
    <ellipse cx="165" cy="155" rx="102" ry="15" fill="#7947a5" opacity=".55" />
    <g transform="translate(83 13) skewY(-7)">
      <rect width="157" height="105" rx="11" fill="url(#profile-art-panel)" stroke="#bb8bea" strokeWidth="2" />
      <circle cx="17" cy="17" r="7" fill="#c79afa" />
      <path d="m13 17 3 3 5-6" fill="none" stroke="#432653" strokeWidth="2" />
      <text x="29" y="21" fill="#f4e6ff" fontSize="11" fontWeight="600">Project</text>
      {[10, 57, 104].map((x) => <g key={x}>
        <rect x={x} y="34" width="42" height="57" rx="5" fill="#40294f" />
        <rect x={x + 5} y="40" width="32" height="9" rx="3" fill="#c18df3" />
        <path d={`M${x + 6} 60h27m-27 9h20m-20 9h24`} stroke="#9567bb" strokeWidth="4" strokeLinecap="round" />
      </g>)}
    </g>
    {[{ x: 47, y: 100, s: 1 }, { x: 257, y: 102, s: 1 }, { x: 79, y: 127, s: .68 }, { x: 230, y: 128, s: .65 }].map(({ x, y, s }) =>
      <g key={x} transform={`translate(${x} ${y}) scale(${s})`} fill="url(#profile-art-figure)">
        <circle cx="0" cy="0" r="13" /><path d="M-23 35c1-15 9-23 23-23s22 8 23 23z" />
      </g>)}
    <path d="m133 125 10 8 12-17 12 17 12-8-5 23h-36z" fill="#9a65bf" stroke="#f1c1e4" strokeWidth="3" strokeLinejoin="round" />
    <path d="m24 81 10 4m-5-17 8 9m239-5 11-7m-8 20 15-2" stroke="#c795f3" strokeWidth="3" strokeLinecap="round" />
  </svg>;
}

export default function TechLeadProfile() {
  const [params] = useSearchParams();
  const requestedPreview = params.get("preview");
  const preview = requestedPreview === "1" || (requestedPreview !== "0" && readSession(demoModeKey) === "1");
  useEffect(() => {
    if (requestedPreview === "1") writeSession(demoModeKey, "1");
    if (requestedPreview === "0") writeSession(demoModeKey, null);
  }, [requestedPreview]);
  return <ProfileContent key={preview ? "demo" : "live"} preview={preview} />;
}

function ProfileContent({ preview }) {
  const [profile, setProfile] = useState(() => preview ? savedDemoProfile() : cachedAccount());
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState(null);
  const [dialogError, setDialogError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const photoInput = useRef(null);
  const dialogRef = useRef(null);
  const opener = useRef(null);

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    techLeadApi.getProfile(controller.signal).then((result) => {
      if (!controller.signal.aborted) setProfile(result.profile);
    }).catch((err) => {
      if (!controller.signal.aborted) setError(err.message || "Unable to load profile.");
    });
    return () => controller.abort();
  }, [preview, attempt]);

  const dialogOpen = !!draft;
  useEffect(() => {
    if (!dialogOpen) return;
    const previous = opener.current;
    return () => previous?.focus();
  }, [dialogOpen]);
  useEffect(() => {
    if (!dialogOpen) return;
    function handleKey(event) {
      if (event.key === "Escape" && !saving) setDraft(null);
      if (event.key !== "Tab") return;
      const controls = [...(dialogRef.current?.querySelectorAll("button:not(:disabled), input:not(:disabled)") || [])];
      if (!controls.length) return;
      if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [dialogOpen, saving]);

  function edit() {
    opener.current = document.activeElement;
    setDialogError("");
    setDraft({ ...profile });
  }
  function choosePhoto(event, camera = false) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const fail = (message) => camera ? setNotice(message) : setDialogError(message);
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 2900000) {
      fail("Choose a PNG, JPEG or WebP image under 2.9 MB."); return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (camera) { setDialogError(""); setDraft({ ...profile, profileImage: reader.result }); }
      else { setDialogError(""); setDraft((current) => ({ ...current, profileImage: reader.result })); }
    };
    reader.onerror = () => fail("Unable to read this image.");
    reader.readAsDataURL(file);
  }
  async function save(event) {
    event.preventDefault();
    setDialogError("");
    if (preview) {
      setProfile(draft); writeSession(demoProfileKey, JSON.stringify(draft));
      setDraft(null); setNotice("Demo profile updated."); return;
    }
    setSaving(true);
    try {
      const result = await techLeadApi.saveProfile({
        name: draft.name, email: draft.email, phone: draft.phone || "", profileImage: draft.profileImage || null,
      });
      setProfile(result.profile); setDraft(null); setNotice("Profile updated.");
    } catch (err) { setDialogError(err.message || "Unable to save profile."); }
    finally { setSaving(false); }
  }

  const role = "Tech Lead";
  const usn = profile?.usn || profile?.USN || "—";
  const rows = [
    [UserRound, "Name", profile?.name], [Mail, "Email", profile?.email],
    [IdCard, "USN", usn], [Layers, "Department", profile?.department], [Crown, "Role", role],
  ];
  return <section className="tl-profile">
    <header className="tl-p-page-heading">
      <h1>My <span className="tl-p-heading-mascot">Profile<ProfileHeadingBoy /></span></h1>
      <span className="tl-p-heading-description">Your account and role details</span>
    </header>
    {error && <div className="tl-p-notice" role="status"><span>Live details could not be refreshed. {error}</span>
      {!currentToken() ? <Link to="/login">Sign in</Link> : <button onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Try again</button>}
    </div>}
    {preview && <div className="tl-p-notice">Demo profile <Link to="?preview=0">Return to live profile</Link></div>}
    {notice && <div className="tl-p-notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss message"><X size={16} /></button></div>}
    {<>
      <header className="tl-p-hero">
        <div className="tl-p-avatar-wrap">
          <div className="tl-p-avatar">{profile.profileImage ? <img src={profile.profileImage} alt="Profile" /> :
            profile.name ? profile.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() : <UserRound size={36} />}</div>
          <button className="tl-p-camera" aria-label="Change profile photo" onClick={() => { opener.current = document.activeElement; photoInput.current?.click(); }}><Camera size={18} /></button>
          <input hidden ref={photoInput} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => choosePhoto(event, true)} />
        </div>
        <div className="tl-p-identity"><h2>{profile.name || "Your profile"}</h2>
          <span className="tl-p-role"><Crown size={16} /> {role}</span>
          <p><IdCard size={18} /> USN : {usn}</p>
        </div>
        <ProfileArtwork />
      </header>
      <section className="tl-p-information">
        <div className="tl-p-info-heading"><h2><span className="tl-p-icon"><IdCard size={22} /></span> Profile Information</h2>
          <button className="tl-p-edit" onClick={edit}><Pencil size={16} /> Edit Profile</button></div>
        <dl className="tl-p-info-list">{rows.map(([Icon, label, value]) => <div key={label}>
          <dt><span className="tl-p-icon"><Icon size={19} /></span>{label}</dt><span className="tl-p-colon" aria-hidden="true">:</span>
          <dd>{label === "Role" ? <span className="tl-p-role">{value}</span> : value || "—"}</dd>
        </div>)}</dl>
      </section>
    </>}
    {draft && <div className="tl-p-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setDraft(null); }}>
      <section className="tl-p-dialog" ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="profile-edit-title">
        <div className="tl-p-info-heading"><h2 id="profile-edit-title">Edit Profile</h2>
          <button onClick={() => setDraft(null)} disabled={saving} aria-label="Close"><X size={20} /></button></div>
        <form onSubmit={save}>
          <label>Full name<input autoFocus required value={draft.name || ""} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
          <label>Email<input required type="email" value={draft.email || ""} onChange={(event) => setDraft({ ...draft, email: event.target.value })} /></label>
          <label>Phone<input type="tel" value={draft.phone || ""} onChange={(event) => setDraft({ ...draft, phone: event.target.value })} /></label>
          {draft.profileImage && <img className="tl-p-photo-preview" src={draft.profileImage} alt="Selected profile photo" />}
          <label>Profile photo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => choosePhoto(event)} /></label>
          {dialogError && <p role="alert">{dialogError}</p>}
          <div className="tl-p-actions"><button type="button" onClick={() => setDraft(null)} disabled={saving}>Cancel</button>
            <button className="tl-p-edit" disabled={saving}>{saving ? "Saving…" : "Save Profile"}</button></div>
        </form>
      </section>
    </div>}
  </section>;
}
