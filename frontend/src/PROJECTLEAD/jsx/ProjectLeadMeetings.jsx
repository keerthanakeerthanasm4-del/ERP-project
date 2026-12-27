import { useCallback, useEffect, useState } from "react";
import { CalendarDays, Clock3, MapPin, Plus } from "lucide-react";
import { API_URL } from "../../api.js";
import "../css/ProjectLeadMeetings.css";

const token = () => localStorage.getItem("token") || sessionStorage.getItem("token");

async function jsonResponse(response) {
  const type = response.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new Error("Meeting service did not return data. Check that the backend is running.");
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Meeting request failed.");
  return data;
}

function statusClass(status = "Pending") {
  return status.toLowerCase().replaceAll(" ", "-");
}

function to24Hour(value) {
  const match = value.trim().match(/^(0?[1-9]|1[0-2]):([0-5]\d)\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hour += 12;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

function format12Hour(value) {
  const match = value?.match(/^(\d{2}):(\d{2})$/);
  if (!match) return value || "";
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" })
    .format(new Date(Date.UTC(2000, 0, 1, Number(match[1]), Number(match[2]))));
}

export default function ProjectLeadMeetings() {
  const [meetings, setMeetings] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ title: "", projectId: "", date: "", startTime: "", endTime: "", venue: "" });

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const headers = { Authorization: `Bearer ${token()}` };
      const [meetingResult, projectResult] = await Promise.all([
        fetch(`${API_URL}/api/project-lead/meetings`, { headers }).then(jsonResponse),
        fetch(`${API_URL}/api/project-lead/my-projects`, { headers }).then(jsonResponse),
      ]);
      setMeetings(meetingResult.meetings || []);
      setProjects(projectResult.projects || []);
    } catch (err) {
      setError(err.message || "Unable to load meetings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault();
    const startTime = to24Hour(form.startTime);
    const endTime = to24Hour(form.endTime);
    if (!startTime || !endTime) {
      setError("Enter meeting times in 12-hour format, for example 02:30 PM.");
      return;
    }
    if (endTime <= startTime) {
      setError("End time must be after start time.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/api/project-lead/meetings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token()}` },
        body: JSON.stringify({ ...form, startTime, endTime }),
      });
      const data = await jsonResponse(response);
      setMessage(data.message || "Meeting request sent to the HOD.");
      setForm({ title: "", projectId: "", date: "", startTime: "", endTime: "", venue: "" });
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err.message || "Unable to request meeting.");
    } finally {
      setSaving(false);
    }
  }

  return <main className="pl-meetings-page">
    <header className="pl-meetings-heading"><div><span>PROJECT LEAD WORKSPACE</span><h1>Meetings</h1><p>Request department meetings and track HOD decisions.</p></div><button type="button" onClick={() => setShowForm(value => !value)}><Plus size={17} />{showForm ? "Close form" : "Request meeting"}</button></header>
    {error && <p className="pl-meetings-feedback is-error" role="alert">{error}</p>}
    {message && <p className="pl-meetings-feedback" role="status">{message}</p>}
    {showForm && <form className="pl-meeting-form" onSubmit={submit}>
      <label>Meeting title<input value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} required maxLength={160} placeholder="Project review meeting" /></label>
      <label>Project (optional)<select value={form.projectId} onChange={event => setForm({ ...form, projectId: event.target.value })}><option value="">Department meeting</option>{projects.map(project => <option key={project.project_id} value={project.project_id}>{project.project_name}</option>)}</select></label>
      <label>Date<input type="date" value={form.date} onChange={event => setForm({ ...form, date: event.target.value })} required /></label>
      <label>Start time<input type="text" inputMode="text" value={form.startTime} onChange={event => setForm({ ...form, startTime: event.target.value })} required placeholder="02:30 PM" aria-describedby="meeting-time-format" /></label>
      <label>End time<input type="text" inputMode="text" value={form.endTime} onChange={event => setForm({ ...form, endTime: event.target.value })} required placeholder="03:30 PM" aria-describedby="meeting-time-format" /></label>
      <small id="meeting-time-format" className="pl-meeting-time-hint">Use 12-hour time, such as 02:30 PM.</small>
      <label>Venue<input value={form.venue} onChange={event => setForm({ ...form, venue: event.target.value })} required maxLength={160} placeholder="Meeting room / online" /></label>
      <button type="submit" disabled={saving}>{saving ? "Sending request…" : "Send to HOD for approval"}</button>
    </form>}
    {loading ? <p className="pl-meetings-state">Loading meetings…</p> : meetings.length === 0 ? <section className="pl-meetings-empty"><CalendarDays size={26} /><h2>No meeting requests yet</h2><p>Request a meeting to coordinate with your department.</p></section> : <section className="pl-meeting-list">{meetings.map(meeting => <article className="pl-meeting-card" key={meeting.meeting_id}>
      <div className="pl-meeting-card-top"><span className="pl-meeting-icon"><CalendarDays size={19} /></span><span className={`pl-meeting-status ${statusClass(meeting.status)}`}>{meeting.status}</span></div>
      <h2>{meeting.title}</h2><p>{meeting.projectName || "Department meeting"}</p>
      <div className="pl-meeting-meta"><span><CalendarDays size={15} />{meeting.date}</span><span><Clock3 size={15} />{format12Hour(meeting.startTime)}–{format12Hour(meeting.endTime)}</span><span><MapPin size={15} />{meeting.venue}</span></div>
      {meeting.reviewComment && <p className="pl-meeting-review"><strong>HOD feedback:</strong> {meeting.reviewComment}</p>}
    </article>)}</section>}
  </main>;
}
