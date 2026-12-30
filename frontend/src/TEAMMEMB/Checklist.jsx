import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft, Bell, ChevronDown, ClipboardList as NavClipboard, History, House, Menu, Moon, Sun, UserRound,
  CalendarDays, Check, ChevronRight, ClipboardCheck, ClipboardList,
  ListChecks, Pencil, Plus, Search, Send, Sparkles,
  Trash2, X,
} from "lucide-react";
import { API_URL } from "../api.js";
import { useNavigate } from "react-router-dom";
import "./Checklist.css";

// Self-contained Home artwork and colour mode.
function useNexusMode() {
  const [mode, update] = useState(() => {
    let value = "dark";
    try { value = localStorage.getItem("nexus-theme") === "marigold" ? "light" : "dark"; } catch { /* Storage unavailable. */ }
    document.documentElement.dataset.nexusMode = value;
    return value;
  });
  useEffect(() => {
    const sync = () => update(document.documentElement.dataset.nexusMode || "dark");
    window.addEventListener("team-member-theme", sync);
    return () => window.removeEventListener("team-member-theme", sync);
  }, []);
  return mode;
}
function setNexusMode(mode) {
  document.documentElement.dataset.nexusMode = mode;
  const value = mode === "light" ? "marigold" : "lumen";
  try { localStorage.setItem("nexus-theme", value); } catch { /* Storage unavailable. */ }
  window.dispatchEvent(new Event("team-member-theme"));
  window.dispatchEvent(new StorageEvent("storage", { key: "nexus-theme", newValue: value }));
}

const navigation = [
  { label: "Home", icon: House },
  { label: "Task", icon: NavClipboard },
  { label: "Submission History", icon: History },
  { label: "Checklist", icon: ListChecks },
  { label: "Profile", icon: UserRound },
];


function NexusTree() {
  const nodes = [[659,160,43],[479,230,40],[836,230,40],[338,344,39],
    [977,344,39],[247,498,39],[1068,498,39],[521,425,39],
    [794,425,39],[317,642,39],[997,642,39]];
  const branch = "M350 383 Q362 455 435 500 Q599 574 598 681 V729 Q598 843 488 843 H362 M291 498 H434 M521 464 V550 M350 614 Q424 508 520 550 M490 843 Q438 881 432 923 M659 788 Q651 850 583 890 Q534 923 534 967";
  return (
    <svg viewBox="185 95 950 935" className="tm-tree" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="23" strokeLinecap="round" strokeLinejoin="round">
        <path d="M659 203 V1005 M509 259 L659 410 L805 259"/>
        <path d={branch}/>
        <path d={branch} transform="translate(1316 0) scale(-1 1)"/>
        {nodes.map(([cx,cy,r]) => <circle key={cx + "-" + cy} cx={cx} cy={cy} r={r}/>)}
      </g>
    </svg>
  );
}

function useTeamMemberTheme() {
  const mode = useNexusMode();
  return [mode === "light" ? "silver" : "dark", () => setNexusMode(mode === "dark" ? "light" : "dark")];
}

function TeamMemberHeader({ theme, onToggleTheme, breadcrumb }) {
  const navigate = useNavigate();
  const ThemeIcon = theme === "dark" ? Moon : Sun;
  return <header className="tm-header">
    {breadcrumb && <div className="tm-breadcrumb">{breadcrumb}</div>}
    <div className="tm-header-controls">
      <button className="tm-icon-button" onClick={() => navigate("/team-member/notifications")} aria-label="Open notifications" title="Notifications"><Bell size={24}/></button>
      <button className="tm-icon-button tm-theme-button" onClick={onToggleTheme}
        aria-label={theme === "dark" ? "Switch to Sun mode" : "Switch to Moon mode"}
        title={theme === "dark" ? "Switch to Sun mode" : "Switch to Moon mode"}><ThemeIcon size={20}/></button>
      <span className="tm-divider"/>
      <button className="tm-user-button" onClick={() => navigate("/team-member/profile")} aria-label="Open profile">
        <span className="tm-avatar"><UserRound size={21}/></span><span>Team Member</span><ChevronDown size={16}/>
      </button>
    </div>
  </header>;
}

let sidebarCollapsed = true;

function useTeamMemberSidebar() {
  const [collapsed, setCollapsed] = useState(sidebarCollapsed);
  function toggleSidebar() {
    sidebarCollapsed = !sidebarCollapsed;
    setCollapsed(sidebarCollapsed);
  }
  return [collapsed, toggleSidebar];
}

function TeamMemberSidebar({ active, collapsed, onToggle }) {
  const navigate = useNavigate();
  return <aside className="tm-sidebar" aria-label="Dashboard sidebar">
    <div className="tm-brand">
      {!collapsed && <div className="tm-brand-name"><NexusTree/><span><b>nexus</b></span></div>}
      <button className="tm-icon-button tm-collapse" onClick={onToggle} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}><Menu size={23}/></button>
    </div>
    <nav className="tm-nav" aria-label="Dashboard navigation">{navigation.map(({ label, icon: Icon }) => {
      const path = label === "Home" ? "/team-member/dashboard" : label === "Task" ? "/team-member/task" : label === "Checklist" ? "/team-member/checklist" : label === "Profile" ? "/team-member/profile" : label === "Submission History" ? "/team-member/submissionhistory" : null;
      return <button key={label} disabled={!path} className={label === active ? "tm-active" : ""}
        onClick={path ? () => navigate(path) : undefined} title={collapsed || !path ? label : undefined}
        aria-label={label} aria-current={label === active ? "page" : undefined}>
        <Icon size={24}/>{!collapsed && <span>{label}</span>}
      </button>;
    })}
      <button className="tm-nav-back" onClick={() => navigate("/welcome")} aria-label="Back to welcome page" title="Back to welcome page">
        <ArrowLeft size={24}/>{!collapsed && <span>Back</span>}
      </button>
    </nav>
  </aside>;
}



function generateItems(task) {
  return ["Review requirements for " + task.name, "Complete the assigned work", "Verify the result", "Update the project documentation"]
    .map((text, index) => ({ id: index + 1, text, completed: false, source: "AI" }));
}

function dateLabel(value) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" })
    .format(new Date(value + "T12:00:00"));
}

function readSaved() {
  try {
    const value = JSON.parse(sessionStorage.getItem("tm-checklists") || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

// Files stay in this browser for the demo. Checklist metadata is kept in session storage.
function attachmentStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("tm-checklist-attachments", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("files");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function storeAttachment(key, file) {
  const db = await attachmentStore();
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction("files", "readwrite");
      transaction.objectStore("files").put(file, key);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally { db.close(); }
}

async function downloadAttachment(key, name) {
  const db = await attachmentStore();
  try {
    const file = await new Promise((resolve, reject) => {
      const request = db.transaction("files", "readonly").objectStore("files").get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    if (!file) throw new Error("File unavailable");
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally { db.close(); }
}

function validSubmissionUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}

function ChecklistArtwork() {
  return <div className="ck-art" aria-hidden="true">
    <svg viewBox="0 0 300 145" className="ck-art-scene">
      <defs>
        <linearGradient id="ck-board" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--ck-art-light)"/><stop offset="1" stopColor="var(--ck-art-mid)"/>
        </linearGradient>
        <linearGradient id="ck-edge" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--ck-art-mid)"/><stop offset="1" stopColor="var(--ck-art-dark)"/>
        </linearGradient>
        <radialGradient id="ck-orb" cx=".3" cy=".25"><stop stopColor="var(--ck-art-light)"/><stop offset="1" stopColor="var(--ck-art-mid)"/></radialGradient>
        <radialGradient id="ck-bead" cx=".3" cy=".25"><stop stopColor="var(--ck-art-light)"/><stop offset=".45" stopColor="var(--ck-accent)"/><stop offset="1" stopColor="var(--ck-art-dark)"/></radialGradient>
      </defs>
      <g className="ck-art-landscape" fill="none" stroke="var(--tm-blue)" strokeWidth=".7" opacity=".28">
        <path d="M4 113 Q54 89 104 108 T204 104 T296 70"/>
        <path d="M3 119 Q54 95 104 114 T204 110 T297 76"/>
        <path d="M5 125 Q54 101 104 120 T204 116 T298 82"/>
        <path d="M13 133 Q60 110 109 127 T211 123 T299 89"/>
        <path d="M21 141 Q66 119 115 134 T218 130 T298 98"/>
        <path d="M18 108 L2 143 M39 105 L26 143 M60 105 L51 143 M81 109 L78 143 M213 102 L238 143 M236 91 L267 143 M260 81 L295 135"/>
      </g>
      <g className="ck-art-sparks" fill="var(--ck-accent)">
        <path d="M34 34 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2Z"/>
        <path d="M266 19 l1.5 4.5 4.5 1.5 -4.5 1.5 -1.5 4.5 -1.5 -4.5 -4.5 -1.5 4.5 -1.5Z"/>
        <circle cx="68" cy="20" r="1.6"/><circle cx="282" cy="54" r="1.8"/>
      </g>
      <g className="ck-art-circuit" fill="none" stroke="var(--tm-lavender)" strokeWidth="1.3" opacity=".65">
        <path d="M16 76 H40 L49 67 H70 M233 50 H251 L260 41 H288"/>
        <circle cx="16" cy="76" r="2.5"/><circle cx="70" cy="67" r="2.5"/>
        <circle cx="233" cy="50" r="2.5"/><circle cx="288" cy="41" r="2.5"/>
      </g>
      <ellipse cx="144" cy="126" rx="76" ry="9" fill="var(--ck-art-dark)" opacity=".25"/>
      <ellipse cx="155" cy="103" rx="104" ry="26" transform="rotate(-12 155 103)" fill="none" stroke="var(--ck-accent)" strokeWidth="2" opacity=".35"/>
      <g className="ck-art-board">
        <path d="M104 29 Q104 24 111 23 L176 16 Q182 16 183 23 L193 111 Q194 118 187 120 L120 128 Q113 129 112 122Z" fill="url(#ck-edge)"/>
        <path d="M98 25 Q98 19 105 18 L171 11 Q178 10 179 17 L189 106 Q190 112 183 113 L115 121 Q108 122 107 115Z" fill="url(#ck-board)" stroke="var(--ck-art-light)" strokeWidth="1.5"/>
        <path d="M125 14 Q124 6 135 5 Q147 3 149 12 L159 11 160 21 120 26 119 16Z" fill="url(#ck-edge)" stroke="var(--ck-art-light)"/>
        {[0,1,2].map(i => <g key={i} transform={"translate(" + (i * 1.3) + " " + (i * 25) + ")"} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M111 39 l9 -1 -1 10 -9 1Z" stroke="var(--ck-art-dark)" strokeWidth="2"/>
          <path className="ck-art-check" d="M112 42 l3 3 7 -9" stroke="var(--ck-accent)" strokeWidth="3"/>
          <path d="M129 40 l33 -4 M130 46 l23 -3" stroke="var(--ck-art-dark)" strokeWidth="3"/>
        </g>)}
      </g>
      <g className="ck-art-disc"><circle cx="222" cy="42" r="17" fill="url(#ck-edge)"/><circle cx="219" cy="39" r="15" fill="url(#ck-orb)" stroke="var(--ck-art-light)"/>
        <path d="M211 39 l6 6 11 -13" fill="none" stroke="var(--ck-accent)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
      </g>
      <path d="M54 122 C65 145 123 137 177 126 S254 97 256 82" fill="none" stroke="var(--ck-accent)" strokeWidth="2.5" opacity=".8"/>
      <g className="ck-orbit-bead"><circle r="5" fill="url(#ck-bead)"/></g>
      <g className="ck-orbit-bead ck-orbit-bead-two"><circle r="3.5" fill="url(#ck-bead)"/></g>
    </svg>
  </div>;
}

function TaskDetails({ task }) {
  const Icon = ClipboardList;
  return <div className="ck-task-details">
    <span className="ck-task-icon"><Icon size={23}/></span>
    <div><span className="ck-detail-label">Task Name</span><strong>{task.name}</strong>
      <div className="ck-detail-meta"><span>{task.project}</span><span className={"ck-priority ck-priority-" + task.priority.toLowerCase()}>{task.priority}</span><span><CalendarDays size={14}/> {dateLabel(task.deadline)}</span></div>
    </div>
  </div>;
}

export default function Checklist() {
  const [theme, cycleTheme] = useTeamMemberTheme();
  const [collapsed, toggleSidebar] = useTeamMemberSidebar();
 const [tasks, setTasks] = useState([]);
  const [checklists, setChecklists] = useState(readSaved);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState("choose");
  const [method, setMethod] = useState(null);
  const [draft, setDraft] = useState([]);
  const [submitId, setSubmitId] = useState(null);
  const [note, setNote] = useState("");
  const [submissionLink, setSubmissionLink] = useState("");
  const [submissionFile, setSubmissionFile] = useState(null);
  const [submissionError, setSubmissionError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [checklistError, setChecklistError] = useState("");
  const panelRef = useRef(null);
  const selected = tasks.find(task => task.id === selectedId);
  const items = checklists[selectedId] || [];
  const filtered = useMemo(() => tasks.filter(task =>
    (task.name + " " + task.project + " " + task.priority).toLowerCase().includes(query.trim().toLowerCase())
  ), [tasks, query]);

    useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      sessionStorage.getItem("token");

    if (!token) return;

    const controller = new AbortController();

    async function loadAssignedTasks() {
      try {
        const response = await fetch(
          `${API_URL}/api/team-member/tasks`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load assigned tasks.");
        }

        const priorityLabels = {
          LOW: "Low",
          MEDIUM: "Medium",
          HIGH: "High",
          URGENT: "Urgent",
        };

        setTasks((data.tasks || []).map(task => ({
          id: task.individualTaskId,
          name: task.title || "",
          project: task.project?.projectName || "",
          priority: priorityLabels[task.priority] || "Medium",
          deadline: task.deadline
            ? String(task.deadline).slice(0, 10)
            : "",
        })));

        setChecklists(
          Object.fromEntries(
            (data.tasks || []).map(task => [
              task.individualTaskId,
              (task.checklistItems || []).map(item => ({
                id: item.itemId,
                text: item.title,
                completed: item.isCompleted,
                source: item.source,
              })),
            ])
          )
        );
      }
       catch (error) {
        if (!controller.signal.aborted) {
          console.error("Unable to load checklist tasks:", error);
        }
      }
    }

    loadAssignedTasks();

    return () => controller.abort();
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem("tm-checklists", JSON.stringify(checklists)); } catch { /* Storage may be unavailable. */ }
  }, [checklists]);

  useEffect(() => {
    if (selectedId && window.matchMedia("(max-width: 1150px)").matches) {
      panelRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
  }, [selectedId]);

  function openTask(task) {
    setSelectedId(task.id); setChecklistError("");
    setMode(checklists[task.id] ? "view" : "choose");
    setDraft([]); setSubmitId(null); setNote(""); setMethod(null);
  }
  function closePanel() { setSelectedId(null); setSubmitId(null); setNote(""); }
  function startManual() {
    setMethod("manual");
    setDraft([{ id: 1, text: "", completed: false }]);
    setMode("manual");
  }
  function generate() {
    if (!selected) return;
    setMethod("ai");
    setDraft(generateItems(selected)); setMode("generated");
  }
  function startEdit() {
    setDraft(items.map(item => ({ ...item }))); setMode("edit"); setSubmitId(null);
  }
  function addItem() {
    setDraft(previous => [...previous, { id: Math.max(0, ...previous.map(item => item.id)) + 1, text: "", completed: false }]);
  }
  function updateText(id, text) {
    setDraft(previous => previous.map(item => item.id === id ? { ...item, text } : item));
  }
  async function persistChecklist(taskId, entries) {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) throw new Error("Sign in to save your checklist.");
    const response = await fetch(`${API_URL}/api/team-member/tasks/${taskId}/checklist`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ items: entries.map(item => ({
        title: item.text.trim(),
        isCompleted: Boolean(item.completed),
        source: item.source === "AI" ? "AI" : "MANUAL",
      })) }),
    });
    const data = await response.json();
    if (!response.ok || !data.success) throw new Error(data.message || "Unable to save checklist.");
    return (data.items || []).map((item, index) => ({
      ...entries[index], id: item.itemId, text: item.title,
      completed: item.isCompleted, source: item.source,
    }));
  }
  async function save() {
    if (!selectedId || !draft.length || draft.some(item => !item.text.trim()) || savingChecklist) return;
    setSavingChecklist(true); setChecklistError("");
    try {
      const saved = await persistChecklist(selectedId, draft);
      setChecklists(previous => ({ ...previous, [selectedId]: saved }));
      closePanel();
    } catch (error) {
      setChecklistError(error.message || "Unable to save checklist.");
    } finally { setSavingChecklist(false); }
  }
  function openSubmission(item) {
    setSubmitId(item.id);
    setNote(item.note || "");
    setSubmissionLink(item.submissionUrl || "");
    setSubmissionFile(null);
    setSubmissionError("");
  }
  function toggleItem(id) {
    const item = items.find(entry => entry.id === id);
    if (!item) return;
    if (!item.completed) { openSubmission(item); return; }
    if (savingChecklist) return;
    const next = items.map(entry => entry.id === id ? { ...entry, completed: false } : entry);
    setSavingChecklist(true); setChecklistError("");
    void persistChecklist(selectedId, next).then(saved => {
      setChecklists(previous => ({ ...previous, [selectedId]: saved }));
    }).catch(error => setChecklistError(error.message || "Unable to save checklist."))
      .finally(() => setSavingChecklist(false));
  }
  async function submitItem() {
    const item = items.find(entry => entry.id === submitId);
    if (!item || !selectedId || submitting) return;
    const link = submissionLink.trim() ? validSubmissionUrl(submissionLink.trim()) : "";
    if (submissionLink.trim() && !link) {
      setSubmissionError("Enter a valid link starting with http:// or https://.");
      return;
    }
    if (!submissionFile && !link && !item.submissionFileKey) {
      setSubmissionError("Attach a file or enter a link to submit this item.");
      return;
    }
    setSubmitting(true); setSubmissionError("");
    let fileKey = item.submissionFileKey || "";
    let fileName = item.submissionFileName || "";
    try {
      if (submissionFile) {
        fileKey = selectedId + ":" + submitId + ":" + Date.now();
        await storeAttachment(fileKey, submissionFile);
        fileName = submissionFile.name;
      }
    } catch {
      setSubmissionError("The file could not be saved in this browser. Try a link instead.");
      setSubmitting(false);
      return;
    }
    try {
      const next = items.map(entry => entry.id === submitId ? { ...entry, completed: true, note: note.trim(),
        submissionUrl: link, submissionFileKey: fileKey, submissionFileName: fileName } : entry);
      const saved = await persistChecklist(selectedId, next);
      setChecklists(previous => ({ ...previous, [selectedId]: saved }));
    } catch (error) {
      setSubmissionError(error.message || "Unable to save checklist.");
      setSubmitting(false);
      return;
    }
    setSubmitting(false); setSubmitId(null); setNote("");
  }
  const completed = items.filter(item => item.completed).length;
  const percent = items.length ? Math.round(completed / items.length * 100) : 0;
  const editing = ["manual", "generated", "edit"].includes(mode);

  return <div className={"tm-dashboard ck-shell" + (collapsed ? " tm-collapsed" : "")} data-theme={theme}>
    <TeamMemberSidebar active="Checklist" collapsed={collapsed} onToggle={toggleSidebar}/>
    <main className="tm-main ck-main">
      <TeamMemberHeader theme={theme} onToggleTheme={cycleTheme} breadcrumb={<>Workspace <ChevronRight size={15}/> <strong>Checklist</strong></>}/>
      <section className="ck-intro">
        <div><h1>Checklist</h1><p>Create and manage checklists for your assigned tasks.</p><span className="ck-underline"/></div>
        <ChecklistArtwork/>
      </section>
      <div className={"ck-content" + (selected ? " ck-with-panel" : "")}>
        <section className="ck-task-card" aria-labelledby="ck-task-title">
          <div className="ck-card-heading"><h2 id="ck-task-title"><ClipboardCheck size={25}/> My Tasks</h2>
            <label className="ck-search"><Search size={18}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search tasks..." aria-label="Search tasks"/></label>
          </div>
          <div className="ck-table-head" aria-hidden="true"><span>Task name</span><span>Priority</span><span>Deadline</span><span>Action</span></div>
          <div className="ck-task-list">{filtered.map(task => {
            const Icon = ClipboardList;
            return <article className={"ck-row" + (selectedId === task.id ? " ck-selected" : "")} key={task.id}>
              <div className="ck-row-name"><span className="ck-task-icon"><Icon size={22}/></span><div><strong>{task.name}</strong><small>{task.project}</small></div></div>
              <span className={"ck-priority ck-priority-" + task.priority.toLowerCase()}>{task.priority}</span>
              <span className="ck-date"><CalendarDays size={15}/> {dateLabel(task.deadline)}</span>
              <button className="ck-row-action" onClick={() => openTask(task)}><ListChecks size={15}/>{checklists[task.id] ? "View Checklist" : "Create Checklist"}<ChevronRight size={15}/></button>
            </article>;
          })}{!filtered.length && <div className="ck-empty"><ClipboardList size={30}/><p>{query.trim() ? "No matching tasks." : "No tasks assigned yet."}</p></div>}</div>
        </section>
        {selected && <aside ref={panelRef} className="ck-panel" aria-label="Checklist panel">
          <div className="ck-panel-heading">
            <span className="ck-panel-icon"><ClipboardList size={26}/></span>
            <div><h2>{mode === "view" ? "Checklist Details" : mode === "edit" ? "Update Checklist" : editing ? "Create Checklist" : "Checklist"}</h2>
              <p>{mode === "view" ? "Track your checklist progress" : mode === "edit" ? "Edit your checklist items" : editing ? "Review and save your checklist items" : "Create a checklist for the task"}</p></div>
            <button className="ck-close" onClick={closePanel} aria-label="Close checklist"><X size={22}/></button>
          </div>
          <TaskDetails task={selected}/>
          {mode === "choose" && <><h3>Choose Method</h3><div className="ck-methods">
            <div className={"ck-method" + (method === "ai" ? " ck-method-selected" : "")} onClick={() => setMethod("ai")}>
              <button className="ck-method-select" aria-pressed={method === "ai"} onClick={() => setMethod("ai")}><Sparkles size={30}/><strong>AI Generated</strong><span>Generate a starting checklist for this task.</span></button>
              <button className={method === "ai" ? "ck-primary" : "ck-secondary"} onClick={generate}>Generate</button>
            </div>
            <div className={"ck-method" + (method === "manual" ? " ck-method-selected" : "")} onClick={() => setMethod("manual")}>
              <button className="ck-method-select" aria-pressed={method === "manual"} onClick={() => setMethod("manual")}><Pencil size={30}/><strong>Manual</strong><span>Create your own checklist items.</span></button>
              <button className={method === "manual" ? "ck-primary" : "ck-secondary"} onClick={startManual}>Create Manually</button>
            </div>
          </div></>}
          {editing && <div className="ck-editor">
            <h3>{mode === "generated" ? "Generated Checklist" : "Checklist Items"}</h3>
            <ul className="ck-items">{draft.map((item, index) => <li key={item.id}>
              <span className="ck-item-number">{index + 1}</span>
              <input className="ck-item-input" aria-label={"Checklist item " + (index + 1)} placeholder="Enter checklist item" value={item.text} maxLength={200} onChange={event => updateText(item.id, event.target.value)}/>
              <button className="ck-remove" aria-label={"Remove item " + (index + 1)} onClick={() => setDraft(previous => previous.filter(entry => entry.id !== item.id))}><Trash2 size={17}/></button>
            </li>)}</ul>
            <button className="ck-secondary" onClick={addItem}><Plus size={16}/> Add Item</button>
            <div className="ck-panel-actions">
              <button className="ck-secondary" onClick={() => mode === "edit" ? setMode("view") : setMode("choose")}>Cancel</button>
              <button className="ck-primary" disabled={savingChecklist || !draft.length || draft.some(item => !item.text.trim())} onClick={save}><Send size={16}/> {mode === "edit" ? "Update" : "Submit"}</button>
            </div>
          </div>}
          {checklistError && <p className="ck-submission-error" role="alert">{checklistError}</p>}
          {mode === "view" && <div className="ck-editor">
            <div className="ck-progress-label"><strong>Progress</strong><span>{percent}%</span></div>
            <div className="ck-progress-track" role="progressbar" aria-label="Checklist progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: percent + "%" }}/></div>
            <ul className="ck-items ck-view-items">{items.map(item => <li key={item.id}>
              <label className={item.completed ? "ck-done" : ""}><input type="checkbox" checked={Boolean(item.completed)} onChange={() => toggleItem(item.id)}/><span>{item.text}</span></label>
              <button className="ck-secondary ck-item-submit" onClick={() => openSubmission(item)}>{item.completed ? "Review" : "Submit"}</button>
              {submitId === item.id && <form className="ck-submit-card" onSubmit={event => { event.preventDefault(); void submitItem(); }}>
                <strong>Submit checklist item</strong><p>{item.text}</p>
                <p className="ck-required-hint">A file or link is required.</p>
                <label className="ck-attachment-field">Attach file
                  <input type="file" onChange={event => setSubmissionFile(event.target.files?.[0] || null)}/>
                </label>
                {item.submissionFileKey && !submissionFile && <button type="button" className="ck-secondary" onClick={() => {
                  void downloadAttachment(item.submissionFileKey, item.submissionFileName).catch(() => setSubmissionError("The saved file is unavailable."));
                }}>Download {item.submissionFileName}</button>}
                <label className="ck-attachment-field">Or paste a link
                  <input type="url" placeholder="https://example.com/work" value={submissionLink} onChange={event => setSubmissionLink(event.target.value)}/>
                </label>
                <textarea aria-label="Submission note" placeholder="Add a note (optional)" value={note} onChange={event => setNote(event.target.value)} maxLength={500}/>
                {submissionError && <p className="ck-submission-error" role="alert">{submissionError}</p>}
                <div className="ck-panel-actions"><button type="button" className="ck-secondary" disabled={submitting} onClick={() => setSubmitId(null)}>Cancel</button><button className="ck-primary" type="submit" disabled={submitting}><Check size={16}/> {submitting ? "Saving…" : "Confirm"}</button></div>
              </form>}
            </li>)}</ul>
            <button className="ck-secondary" onClick={startEdit}><Pencil size={16}/> Update Checklist</button>
          </div>}
          {mode === "choose" && <p className="ck-note">You can always edit the checklist later.</p>}
        </aside>}
      </div>
    </main>
  </div>;
}

