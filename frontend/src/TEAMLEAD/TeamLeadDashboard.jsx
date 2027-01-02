import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity, ArrowDown, ArrowUp, ArrowUpRight, Bell, CalendarDays, ChartNoAxesCombined,
  CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, ClipboardList, Clock,
  Clock3, Download, Ellipsis, ExternalLink, FileCheck, FileCheck2, FileText, Flag,
  FolderKanban, Home, Layers, LayoutDashboard, Link as LinkIcon, ListChecks, Megaphone,
  Menu, MessageSquare, Moon, Palette, Plus, Search, Send, Sparkles, Sun, Trash2,
  UserRound, Users, Video, X,
} from "lucide-react";
import NexusMark from "./NexusMark.jsx";
import artwork from "./assets/dashboard-art.png";
import girl from "./assets/girl.webp";
import "./TeamLeadDashboard.css";
import "./dashboard/dashboard.css";
import "./dashboard/animations/pageArt.css";
import { teamLeadWorkspaceRecords } from "./data/workspaceRecords.js";
import {
  useTeamLeadProjects, saveTeamLeadPhase, generateTeamLeadSuggestions,
  assignTeamLeadTasks, reviewTeamLeadSubmission, saveTeamLeadChecklist,
  requestTeamLeadMeeting, updateTeamLeadProfile,
} from "./data/teamLeadApi.js";
import {
  approvedProjectPhases, daysUntil, derive, isPhaseApproved, selectProjectData, showDate,
} from "./dashboard/derive.js";
import { memberWork } from "./dashboard/memberWork.js";
import { localDay, recordedProjectSeries } from "./dashboard/projectProgress.js";
import { useProjectHistory } from "./dashboard/useProjectHistory.js";
import { useMemberHistory } from "./dashboard/useMemberHistory.js";
import { confirmPhasePlan, draftChecklistItems } from "./dashboard/phasePlan.js";
import { isChecklistTicked, latestChecklistSubmission } from "./dashboard/checklistState.js";
import { savePreviewSubmission } from "./data/submissionStore.js";
import { deadlineBars } from "./dashboard/deadlinePriority.js";
import team from "./dashboard/animations/team.webp";
import teamStill from "./dashboard/animations/team-still.png";
import pageChecklist from "./dashboard/animations/checklist.webp";
import checklistStill from "./dashboard/animations/checklist-still.png";
import phaseArtImage from "./dashboard/animations/phases.webp";
import phasesStill from "./dashboard/animations/phases-still.png";
import submissions from "./dashboard/animations/submissions.webp";
import submissionsStill from "./dashboard/animations/submissions-still.png";
import layers from "./dashboard/animations/task-cinematic-layers.json";
import scene from "./dashboard/animations/task-cinematic-scene.png";
import desk from "./dashboard/animations/task-cinematic-desk.png";
import plant from "./dashboard/animations/task-cinematic-plant.png";
import cup from "./dashboard/animations/task-cinematic-cup.png";
import progress from "./dashboard/animations/task-cinematic-progress.png";
import chart from "./dashboard/animations/task-cinematic-chart.png";
import taskChecklistAsset from "./dashboard/animations/task-cinematic-checklist.png";
import bell from "./dashboard/animations/task-cinematic-bell.png";
import profile from "./dashboard/animations/task-cinematic-profile.png";
import { mountTaskCinematic } from "./dashboard/animations/Cinematic.js";
import { createTaskFaceRenderer, taskFacePatch } from "./dashboard/animations/taskFaceMotion.js";

const THEMES = [
  ["midnight", "Midnight", Moon], ["silver", "Silver", Sun],
  ["emerald", "Emerald", Palette], ["team-lead", "Team Lead", Palette]
];
const NAV = [
  ["Home", Home], ["Projects", FolderKanban], ["Tasks", ListChecks],
  ["Team", Users], ["Submissions", FileCheck2]
];
const MORE = ["Daily Progress", "Review and Approval", "Reports", "Analytics",
  "Deadlines", "Meetings", "Announcements", "Notifications", "Profile"];
const SECTIONS = ["Overview", "Project Phases", "Checklists", "Tasks", "Team Members",
  "Submissions", "Daily Progress", "Reports", "Analytics", "Project Links", "Deadlines"];
const key = "nexus-team-lead-theme";
const list = value => Array.isArray(value) ? value : [];
const statusLabel = value => ({TODO:"Pending",IN_PROGRESS:"In Progress",SUBMITTED:"Pending Review",UNDER_REVIEW:"Pending Review",COMPLETED:"Completed",APPROVED:"Approved",CHANGES_REQUESTED:"Correction Required"})[value] ?? value;
const phases = p => list(p?.phases).map(phase => {
  const phaseId = phase.phase_id ?? phase.phaseId;
  const nestedChecks = list(phase.checklists).length ? phase.checklists : list(phase.tasks).flatMap(task =>
    list(task.individualTasks).flatMap(individual => list(individual.checklistItems).map(item => ({
      ...item, id: item.itemId, phaseId, memberId: individual.assignedToId,
      status: item.isCompleted ? "Completed" : "Pending", completedInWorkspace: Boolean(item.isCompleted),
    }))));
  return { ...phase, phase_id: phaseId, phase_name: phase.phase_name ?? phase.phaseName,
    phase_order: phase.phase_order ?? phase.phaseOrder, checklists: nestedChecks };
}).sort((a,b)=>(a.phase_order || 0)-(b.phase_order || 0));
const baseTasks = p => phases(p).flatMap(phase => list(phase.tasks).map(task => ({
  ...task, task_id: task.task_id ?? task.taskId, phase_id: phase.phase_id, phaseId: phase.phase_id,
})));
const tasks = p => list(p?.tasks).length ? list(p.tasks) : phases(p).flatMap(phase => list(phase.tasks).flatMap(task =>
  list(task.individualTasks).map(individual => ({
    ...individual, task_id: individual.individualTaskId, taskId: task.taskId, parentTaskId: task.taskId,
    phaseId: phase.phase_id, phase_id: phase.phase_id, title: individual.title || task.title,
    description: individual.description || task.description, assignedTo: individual.assignedTo,
    assignedBy: individual.assignedBy?.name, status: statusLabel(individual.status),
  }))));
const members = p => list(p?.members).length ? list(p.members).map(member => {
  const rawUser = member.user ?? member;
  const user = { ...rawUser, user_id: rawUser.user_id ?? rawUser.userId };
  return { ...member, user, role: member.role ?? (member.teamLead ? "TEAM_LEAD" : member.techLead ? "TECH_LEAD" : member.teamMember ? "TEAM_MEMBER" : "UNASSIGNED") };
}) : list(p?.memberships).map(member => {
  const rawUser = member.user ?? {};
  return { ...member, user: { ...rawUser, user_id: rawUser.user_id ?? rawUser.userId },
    role: member.teamLead ? "TEAM_LEAD" : member.techLead ? "TECH_LEAD" : member.teamMember ? "TEAM_MEMBER" : "UNASSIGNED" };
});
const complete = item => String(item?.status || "").toLowerCase() === "completed";
const percent = p => checks(p).length ? Math.round(100*checks(p).filter(complete).length/checks(p).length) : 0;
const phasePercent = f => list(f.checklists).length ? Math.round(100*list(f.checklists).filter(complete).length/list(f.checklists).length) : 0;
const date = value => value && !Number.isNaN(new Date(value).getTime())
  ? new Date(value).toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}) : "Not set";
const dbTaskId = value => {
  if (value == null || value === "") return null;
  const match = String(value).match(/^(?:task:)?(\d+)$/);
  return match ? Number(match[1]) : null;
};
const day = value => value ? String(value).slice(0,10) : "";
const today = () => {const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const overdue = t => !complete(t) && day(t.deadline) && day(t.deadline)<today();
const taskStatus = t => overdue(t) ? "Overdue" : t.status || "Pending";
const initials = name => (name || "TL").split(/\s+/).map(s=>s[0]).join("").slice(0,2).toUpperCase();
const readTheme = () => {try { const t=localStorage.getItem(key); return THEMES.some(x=>x[0]===t)?t:"midnight" } catch {return "midnight"}};

function dashboardRecords(project, me, notifications) {
  return teamLeadWorkspaceRecords(project, me, notifications);
}

const unavailableMessage = "This operation is not available in the current VP Team Lead API.";
function Count({value}) {
  const [n,setN]=useState(value);
  useEffect(()=>{
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){setN(value);return}
    let frame; const start=performance.now();
    function tick(t){const x=Math.min(1,(t-start)/650);setN(Math.round(value*(1-(1-x)**3)));if(x<1)frame=requestAnimationFrame(tick)}
    frame=requestAnimationFrame(tick);return()=>cancelAnimationFrame(frame);
  },[value]);
  return <span aria-label={String(value)}>{n.toLocaleString()}</span>;
}
function Empty({children}) {return <div className="tlm-empty"><ClipboardList size={30}/><span>{children}</span></div>}
function Badge({children}) {
  const s=String(children).toLowerCase();
  const tone=["completed","approved"].includes(s)?"good":["overdue","correction required"].includes(s)?"bad":s.includes("progress")?"active":"wait";
  return <span className={"tlm-badge "+tone}>{children}</span>;
}
function Modal({title,onClose,children}) {
  const ref=useRef(null);
  useEffect(()=>{ref.current?.showModal()},[]);
  return <dialog ref={ref} className="tlm-dialog" onCancel={onClose}>
    <div className="tlm-dialog-head"><h2>{title}</h2><button className="tlm-icon" onClick={onClose} aria-label="Close"><X size={19}/></button></div>
    {children}
  </dialog>;
}
function Bar({value}) {return <div className="tlm-bar" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><i style={{width:value+"%"}}/></div>}
function Panel({title,icon:Icon,action,children}) {
  return <section className="tlm-panel"><div className="tlm-panel-head"><h2>{Icon&&<Icon size={19}/ >}{title}</h2>{action}</div>{children}</section>;
}
function ProjectCard({project:p,open}) {
  return <button className="tlm-project" onClick={()=>open(p)}>
    <div className="tlm-row"><span className="tlm-id">{p.project_id}</span><Badge>{p.status || "Not set"}</Badge></div>
    <h3>{p.project_name}</h3><p>{p.description || "No description provided."}</p>
    <div className="tlm-row"><span>Checklist progress</span><strong>{percent(p)}%</strong></div><Bar value={percent(p)}/>
    <div className="tlm-row"><small><Layers size={14}/> {phases(p).length} phases</small><small><CalendarDays size={14}/> {date(p.deadline)}</small><ArrowUpRight size={17}/></div>
  </button>;
}
function PhaseStrip({project:p}) {
  if(!phases(p).length)return <Empty>No phases created for this project.</Empty>;
  return <div className="tlm-phases">{phases(p).map(f=>{
    const n=phasePercent(f);
    return <div key={f.phase_id} className={"tlm-phase "+(n===100?"finished":n?"partial":"")} style={{"--phase-progress":n+"%"}}>
      <strong>{f.phase_name}</strong><small>{n}% · {date(f.deadline)}</small>
    </div>
  })}</div>;
}
function Field({label,children}) {return <label className="tlm-field"><span>{label}</span>{children}</label>}

function Editor({kind,project:p,phaseId,parentTaskId,onClose,onSave}) {
  const [phase,setPhase]=useState(String(phaseId || phases(p)[0]?.phase_id || ""));
  const [parent,setParent]=useState(parentTaskId == null ? "" : String(parentTaskId));
  const [recipients,setRecipients]=useState([]);
  const [items,setItems]=useState([{title:""}]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [brief,setBrief]=useState("");
  function move(i,delta){setItems(a=>{const b=a.slice(),j=i+delta;if(j<0||j>=b.length)return a;[b[i],b[j]]=[b[j],b[i]];return b})}
  async function generate(){
    setError(unavailableMessage);
  }
  async function submit(e){
    e.preventDefault();setError("");setBusy(true);
    const form=Object.fromEntries(new FormData(e.currentTarget));
    let body={project_id:p.project_id,kind};
    if(kind==="phase"||kind==="checklist"){
      const cleaned=items.map(x=>({title:x.title.trim(),...(kind==="phase"&&x.deadline?{deadline:x.deadline}:{})})).filter(x=>x.title);
      if(!cleaned.length){setError("Enter at least one title.");setBusy(false);return}
      body={...body,items:cleaned,...(kind==="checklist"?{phaseId:Number(phase)}:{})};
    }else if(kind==="task"){
      if(!recipients.length){setError("Select at least one team member.");setBusy(false);return}
      body={...body,title:form.title,description:form.description,deadline:form.deadline,priority:form.priority,
        to:recipients.map(Number),phaseId:phase?Number(phase):null,parentTaskId:parent?Number(parent):null};
    }
    try{await onSave(body);onClose()}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <Modal title={kind==="phase"?"Create Phase":kind==="checklist"?"Create Checklist":"Assign Task"} onClose={onClose}>
    <form onSubmit={submit}>
      <p className="tlm-muted">{p.project_name} · {p.project_id}</p>
      {(kind==="checklist"||kind==="task")&&<Field label="Phase"><select value={phase} onChange={e=>setPhase(e.target.value)} required>
        <option value="">Select phase</option>{phases(p).map(f=><option key={f.phase_id} value={f.phase_id}>{f.phase_name}</option>)}
      </select></Field>}
      {(kind==="phase"||kind==="checklist")&&<>
        {kind==="checklist"&&<><Field label="Context for suggestions"><textarea value={brief} onChange={e=>setBrief(e.target.value)} placeholder="Expected outcomes or technical instructions"/></Field>
        <button type="button" className="tlm-secondary" disabled={busy||!phase} onClick={generate}><Sparkles size={16}/> Generate AI Checklist</button>
        <p className="tlm-muted">Review and edit suggestions before saving.</p></>}
        {items.map((item,i)=><div className="tlm-edit-item" key={i}>
          <input required value={item.title} placeholder={kind==="phase"?"Phase name":"Checklist title"} onChange={e=>setItems(a=>a.map((v,j)=>j===i?{...v,title:e.target.value}:v))}/>
          {kind==="phase"&&<input type="date" aria-label="Phase deadline" value={item.deadline||""} onChange={e=>setItems(a=>a.map((v,j)=>j===i?{...v,deadline:e.target.value}:v))}/>}
          <div className="tlm-row"><button type="button" className="tlm-icon" disabled={!i} onClick={()=>move(i,-1)} aria-label="Move up"><ArrowUp size={15}/></button>
            <button type="button" className="tlm-icon" disabled={i===items.length-1} onClick={()=>move(i,1)} aria-label="Move down"><ArrowDown size={15}/></button>
            <button type="button" className="tlm-icon" disabled={items.length===1} onClick={()=>setItems(a=>a.filter((_,j)=>j!==i))} aria-label="Remove"><Trash2 size={15}/></button></div>
        </div>)}
        <button type="button" className="tlm-secondary" onClick={()=>setItems(a=>[...a,{title:""}])}><Plus size={16}/> Add item</button>
      </>}
      {kind==="task"&&<>
        <Field label="Parent technical task"><select value={parent} onChange={e=>setParent(e.target.value)}><option value="">None</option>
          {baseTasks(p).filter(t=>!complete(t)).map(t=><option key={t.task_id} value={t.task_id}>{t.title}</option>)}</select></Field>
        <Field label="Task title"><input name="title" required maxLength={160}/></Field>
        <Field label="Instructions"><textarea name="description" maxLength={2000}/></Field>
        <div className="tlm-form-grid"><Field label="Priority"><select name="priority"><option>Low</option><option>Medium</option><option>High</option></select></Field>
          <Field label="Deadline"><input name="deadline" type="date" required/></Field></div>
        <fieldset className="tlm-members-select"><legend>Assigned team members</legend>
          {members(p).filter(m=>m.role==="TEAM_MEMBER").map(m=><label key={m.user.user_id}><input type="checkbox" checked={recipients.includes(m.user.user_id)} onChange={e=>setRecipients(a=>e.target.checked?[...a,m.user.user_id]:a.filter(id=>id!==m.user.user_id))}/>{m.user.name}</label>)}
          {!members(p).some(m=>m.role==="TEAM_MEMBER")&&<p className="tlm-muted">No team members assigned.</p>}
        </fieldset>
      </>}
      {error&&<p className="tlm-error" role="alert">{error}</p>}
      <div className="tlm-dialog-actions"><button type="button" className="tlm-secondary" onClick={onClose}>Cancel</button><button className="tlm-primary" disabled={busy}>{busy?"Working…":"Save"}</button></div>
    </form>
  </Modal>;
}

export default function TeamLeadDashboard() {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const requestedProjectId = location.state?.selectedProjectId;
  const [theme,setTheme]=useState(readTheme);
  const {data:workspace,loading,error,status,retry}=useTeamLeadProjects();
  const [notice,setNotice]=useState("");
  const [page,setPage]=useState(()=>requestedProjectId ? "Project" : "Home");
  const [projectId,setProjectId]=useState(()=>requestedProjectId ?? "");
  const [section,setSection]=useState("Overview");
  const [menu,setMenu]=useState("");
  const [query,setQuery]=useState("");
  const [editor,setEditor]=useState(null);
  const [detail,setDetail]=useState(null);
  const [phaseFilter,setPhaseFilter]=useState("");
  const searchRef=useRef(null);
  useEffect(()=>{try{localStorage.setItem(key,theme)}catch{}},[theme]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(""),4000);return()=>clearTimeout(timer)},[notice]);
  const projects=list(workspace?.projects);
  useEffect(()=>{
    if(requestedProjectId == null || requestedProjectId === "" || loading || error) return;
    const membership = projects.find(p=>String(p.project_id)===String(requestedProjectId));
    if(!membership) routerNavigate("/welcome",{replace:true});
  },[requestedProjectId,loading,error,projects,routerNavigate]);
  const allTasks=projects.flatMap(p=>tasks(p).map(t=>({...t,project:p})));
  const allPhases=projects.flatMap(p=>phases(p));
  const allChecks=allPhases.flatMap(f=>list(f.checklists));
  const currentUserId=workspace?.me?.user_id ?? workspace?.me?.userId;
  const received=allTasks.filter(t=>Number(t.assignedToId)===Number(currentUserId));
  const delegated=allTasks.filter(t=>Number(t.assignedById)===Number(currentUserId));
  const deadlines=allTasks.filter(t=>!complete(t)&&t.deadline).sort((a,b)=>a.deadline.localeCompare(b.deadline));
  const alerts=deadlines.filter(t=>{const d=new Date(t.deadline);return d.getTime()<=Date.now()+7*86400000});
  const project=projects.find(p=>String(p.project_id)===String(projectId));
  const themeIndex=THEMES.findIndex(t=>t[0]===theme);
  const ThemeIcon=THEMES[themeIndex][2];
  function navigate(next){setPage(next);setMenu("");setQuery("");setPhaseFilter("");window.scrollTo({top:0,behavior:"smooth"})}
  function openProject(p,tab="Overview"){setProjectId(p.project_id);setSection(tab);navigate("Project")}
  function openEditor(kind,p=project,phaseId){if(p)setEditor({kind,p,phaseId})}
  async function save(body){
    if(body?.kind==="task") {
      const p=projects.find(item=>item.project_id===body.project_id);
      const memberIds=list(body.memberIds ?? body.to).map(Number).filter(Number.isSafeInteger);
      const phaseId=Number(body.phaseId);
      const parentTaskId=dbTaskId(body.parentTaskId);
      if(!p || !Number.isSafeInteger(phaseId) || phaseId<1 || !memberIds.length || !body.title?.trim() || !body.deadline) {
        throw new Error("Select a project phase and team member, then enter a task title and deadline.");
      }
      await assignTeamLeadTasks(p.project_id, {
        title:body.title.trim(), description:body.description || "", deadline:body.deadline,
        priority:body.priority || "MEDIUM", phaseId, memberIds, parentTaskId,
      });
      retry();setNotice("Task assigned to the selected Team Member(s).");
      return;
    }
    if(body?.kind!=="phase") throw new Error(unavailableMessage);
    const p=projects.find(item=>item.project_id===body.project_id);
    const items=list(body.items);
    if(!p || !items.length || items.some(item=>!item.title?.trim() || !item.deadline)) {
      throw new Error("Select a project and enter a name and deadline for every phase.");
    }
    let saved=0;
    try {
      for(const item of items) {
        await saveTeamLeadPhase(p,item.title.trim(),item.deadline,item.editingId || null);
        saved++;
      }
    } catch(e) {
      if(saved) {retry();throw new Error(`${saved} of ${items.length} phases were saved. Refresh before retrying the remaining phases. ${e.message}`);}
      throw e;
    }
    retry();setNotice("Phases saved to the ERP database.");
  }
  const results=useMemo(()=>{
    const q=query.trim().toLowerCase();if(!q)return [];
    const matches=projects.filter(p=>(p.project_name+" "+p.project_id).toLowerCase().includes(q)).map(p=>({label:p.project_name,type:"Project",p}));
    projects.forEach(p=>{
      tasks(p).filter(t=>t.title?.toLowerCase().includes(q)).forEach(t=>matches.push({label:t.title,type:"Task",p,t}));
      phases(p).filter(f=>f.phase_name?.toLowerCase().includes(q)).forEach(f=>matches.push({label:f.phase_name,type:"Phase",p}));
      members(p).filter(m=>m.user?.name?.toLowerCase().includes(q)).forEach(m=>matches.push({label:m.user.name,type:"Member",p,m}));
    });
    return matches.slice(0,8);
  },[projects,query]);
  const metrics=[
    ["Assigned projects",projects.length,FolderKanban,"Projects","pink"],
    ["Received tasks",received.length,ClipboardList,"Tasks","lavender"],
    ["Total phases",allPhases.length,Layers,"Project Phases","blue"],
    ["Completed items",allChecks.filter(complete).length,CheckCircle2,"Checklists","mint"]
  ];
  function metricOpen(target){
    if(target==="Project Phases"||target==="Checklists"){if(projects.length===1)openProject(projects[0],target);else navigate("Projects")}
    else navigate(target);
  }
  function taskRows(rows) {
    return rows.length?<div className="tlm-list">{rows.map(t=><button className="tlm-list-row" key={t.task_id} onClick={()=>setDetail({type:"task",t,p:t.project})}>
      <span className="tlm-row-icon"><ClipboardList size={18}/></span><span className="tlm-grow"><strong>{t.title}</strong><small>{t.project.project_name} · {t.assignedTo?.name || "Unassigned"}</small></span>
      <span className="tlm-date">{date(t.deadline)}</span><Badge>{taskStatus(t)}</Badge>
    </button>)}</div>:<Empty>No tasks to display.</Empty>;
  }
  function phasePanel(p){
    return <Panel title="Project phases" icon={Layers} action={<button className="tlm-primary" onClick={()=>openEditor("phase",p)}><Plus size={16}/> Create Phase</button>}>
      <PhaseStrip project={p}/>
    </Panel>;
  }
  function checklistPanel(p){
    return <Panel title="Phase checklists" icon={ListChecks} action={<button className="tlm-primary" disabled={!phases(p).length} onClick={()=>openEditor("checklist",p)}><Plus size={16}/> Create Checklist</button>}>
      {phases(p).length?phases(p).map(f=><div className="tlm-check-group" key={f.phase_id}>
        <div className="tlm-row"><h3>{f.phase_name}</h3><button className="tlm-secondary" onClick={()=>openEditor("checklist",p,f.phase_id)}><Plus size={15}/> Add item</button></div>
        {list(f.checklists).length?list(f.checklists).map(c=><div className="tlm-simple-row" key={c.id}><span>{c.title}</span><Badge>{c.status || "Pending"}</Badge></div>):<p className="tlm-muted">No checklist items yet.</p>}
      </div>):<Empty>Create a phase before adding checklist items.</Empty>}
    </Panel>;
  }
  function teamPanel(p){
    const people=p?members(p):projects.flatMap(members);
    const unique=[...new Map(people.map(m=>[m.user.user_id,m])).values()];
    return <Panel title="Team members" icon={Users}>{unique.length?<div className="tlm-team-grid">{unique.map(m=><button className="tlm-person" key={m.user.user_id} onClick={()=>setDetail({type:"member",m,p})}>
      {m.user.profileImage?<img className="tlm-person-avatar" src={m.user.profileImage} alt=""/>:<span className="tlm-person-avatar">{initials(m.user.name)}</span>}
      <strong>{m.user.name}</strong><small>{m.user.usn || "USN not set"}</small><Badge>{m.role.replaceAll("_"," ")}</Badge>
      <small>{allTasks.filter(t=>t.assignedToId===m.user.user_id&&(!p||t.project.project_id===p.project_id)).length} assigned tasks</small>
    </button>)}</div>:<Empty>No assigned members.</Empty>}</Panel>;
  }
  function projectSection(p,tab){
    if(tab==="Overview")return <><Panel title={p.project_name} icon={FolderKanban}><p className="tlm-muted">{p.description || "No description provided."}</p>
      <div className="tlm-row"><span>Deadline · {date(p.deadline)}</span><Badge>{p.status || "Not set"}</Badge></div>
      <div className="tlm-row"><span>Checklist completion</span><strong>{percent(p)}%</strong></div><Bar value={percent(p)}/></Panel>{phasePanel(p)}</>;
    if(tab==="Project Phases")return phasePanel(p);
    if(tab==="Checklists")return checklistPanel(p);
    if(tab==="Tasks")return <Panel title="Project tasks" icon={ListChecks} action={<button className="tlm-primary" onClick={()=>openEditor("task",p)}><Plus size={16}/> Assign Task</button>}>{taskRows(tasks(p).map(t=>({...t,project:p})))}</Panel>;
    if(tab==="Team Members")return teamPanel(p);
    if(tab==="Analytics"||tab==="Reports")return <Panel title={tab} icon={ChartNoAxesCombined}><div className="tlm-row"><span>Checklist completion</span><strong>{percent(p)}%</strong></div><Bar value={percent(p)}/><PhaseStrip project={p}/></Panel>;
    if(tab==="Deadlines")return <Panel title="Project deadlines" icon={CalendarDays}>{taskRows(deadlines.filter(t=>t.project.project_id===p.project_id))}</Panel>;
    return <Panel title={tab} icon={FileCheck2}><Empty>This section is not available from the current Team Lead API.</Empty></Panel>;
  }
  function dashboard(){
    const done=allChecks.filter(complete).length;
    const completion=allChecks.length?Math.round(100*done/allChecks.length):0;
    return <>
      <section className="tlm-hero">
        <img className="tlm-hero-art" src={artwork} alt="3D illustration of a team lead working at a laptop"/>
        <div className="tlm-hero-copy"><span className="tlm-kicker"><Sparkles size={14}/> TEAM LEAD</span>
          <h1>Project <em>overview</em></h1><p>Track your projects, assignments and team progress.</p>
        </div>
      </section>
      <div className="tlm-metrics">{metrics.map(([label,value,Icon,target,tone],i)=><button key={label} className={"tlm-stat "+tone} style={{"--i":i}} onClick={()=>metricOpen(target)}>
        <span className="tlm-stat-icon"><Icon size={21}/></span><span className="tlm-grow"><strong><Count value={value}/></strong><span>{label}</span></span><ArrowUpRight size={16}/>
      </button>)}</div>
      <div className="tlm-dashboard-grid">
        <Panel title="Project progress" icon={Activity}>
          {projects.length?<div className="tlm-progress-list">{projects.map(p=><button key={p.project_id} onClick={()=>openProject(p)}>
            <div className="tlm-row"><strong>{p.project_name}</strong><span>{percent(p)}%</span></div><Bar value={percent(p)}/>
            <small>{phases(p).length} phases · {checks(p).filter(complete).length}/{checks(p).length} items completed</small>
          </button>)}</div>:<Empty>No projects assigned yet.</Empty>}
        </Panel>
        <Panel title="Checklist completion" icon={CheckCircle2}>
          <div className="tlm-ring-layout"><div className="tlm-ring" style={{"--value":completion+"%"}}><div><strong>{completion}%</strong><small>Complete</small></div></div>
            <div className="tlm-ring-legend"><span><i/>{done} completed</span><span><i/>{allChecks.length-done} remaining</span></div></div>
        </Panel>
      </div>
      <div className="tlm-dashboard-grid">
        <Panel title="Received tasks" icon={ClipboardList} action={<button className="tlm-text-button" onClick={()=>navigate("Tasks")}>View all <ArrowUpRight size={15}/></button>}>{taskRows(received.slice(0,4))}</Panel>
        <Panel title="Upcoming deadlines" icon={CalendarDays} action={<button className="tlm-text-button" onClick={()=>navigate("Deadlines")}>View all <ArrowUpRight size={15}/></button>}>{taskRows(deadlines.slice(0,4))}</Panel>
      </div>
    </>;
  }
  function content(){
    if(page==="Home")return dashboard();
    if(page==="Projects")return <><h1 className="tlm-title">My Projects</h1>{projects.length?<div className="tlm-project-grid">{projects.map(p=><ProjectCard key={p.project_id} project={p} open={openProject}/>)}</div>:<Empty>No projects assigned yet.</Empty>}</>;
    if(page==="Project"&&project)return <>
      <button className="tlm-text-button" onClick={()=>navigate("Projects")}><ChevronLeft size={16}/> My Projects</button>
      <h1 className="tlm-title">{project.project_name}</h1>
      <div className="tlm-tabs" role="tablist">{SECTIONS.map(s=><button role="tab" aria-selected={section===s} key={s} onClick={()=>setSection(s)}>{s}</button>)}</div>
      <div key={section} className="tlm-section-enter">{projectSection(project,section)}</div>
    </>;
    if(page==="Submissions"||page==="Review and Approval") {
      const selected=projects.find(p=>p.project_id===projectId) || projects[0];
      if(!selected) return <><h1 className="tlm-title">{page}</h1><Empty>No assigned project data is available.</Empty></>;
      const reviewAction=async(kind,values,initial={})=>{
        if(kind!=="review") {setNotice(unavailableMessage);return;}
        await reviewTeamLeadSubmission(selected.project_id,initial.id,initial.nextStatus,values.feedback || "");
        retry();setNotice(initial.nextStatus==="Approved" ? "Submission approved and the checklist updated." : "Correction requested and the checklist reopened.");
      };
      return <><h1 className="tlm-title">{page}</h1><WorkspacePages page="submissions"
        data={dashboardRecords(selected,workspace?.me,workspace?.notifications)}
        initialWorkspace={{projectId:String(selected.project_id),tab:"submissions"}}
        onAction={reviewAction} capabilities={{checklistManualTicks:false,checklistWrites:true}} /></>;
    }
    if(page==="Tasks")return <><h1 className="tlm-title">Tasks</h1>
      <Panel title="Received technical tasks" icon={ClipboardList}>{taskRows(received)}</Panel>
      <Panel title="Delegated tasks" icon={ListChecks} action={projects.length===1?<button className="tlm-primary" onClick={()=>openEditor("task",projects[0])}><Plus size={16}/> Assign Task</button>:null}>
        {projects.length>1&&<div className="tlm-project-actions">{projects.map(p=><button className="tlm-secondary" key={p.project_id} onClick={()=>openEditor("task",p)}>Assign · {p.project_name}</button>)}</div>}
        {taskRows(delegated)}</Panel></>;
    if(page==="Team")return teamPanel(null);
    if(page==="Deadlines")return <Panel title="Upcoming and overdue" icon={CalendarDays}>{taskRows(deadlines)}</Panel>;
    if(page==="Notifications")return <Panel title="Deadline reminders" icon={Bell}>{taskRows(alerts)}</Panel>;
    if(page==="Profile")return <Panel title="My profile" icon={UserRound}><div className="tlm-person">
      <span className="tlm-person-avatar">{initials(workspace?.me?.name)}</span><strong>{workspace?.me?.name || "Profile unavailable"}</strong>
      <small>{workspace?.me?.usn}</small><small>{workspace?.me?.email}</small></div></Panel>;
    if(page==="Reports"||page==="Analytics")return <Panel title={page} icon={ChartNoAxesCombined}>
      {projects.length?projects.map(p=><button className="tlm-report-row" key={p.project_id} onClick={()=>openProject(p,"Analytics")}><div className="tlm-row"><strong>{p.project_name}</strong><span>{percent(p)}%</span></div><Bar value={percent(p)}/></button>):<Empty>No project data.</Empty>}
    </Panel>;
    return <Panel title={page} icon={page==="Meetings"?Video:page==="Project Links"?LinkIcon:MessageSquare}><Empty>This section is not available from the current Team Lead API.</Empty></Panel>;
  }
  if(page==="Home" || (page==="Project" && project && section==="Overview")) {
    const selected = page==="Project" ? project : projects.find(p=>p.project_id===projectId) || projects[0];
    const action = async (kind,values,initial={}) => {
      if(kind === "suggest-checklist") {
        const phase = list(selected?.phases).find(p => String(p.phaseId ?? p.phase_id) === String(values.phaseId));
        if(!selected || !phase) throw new Error("Select an assigned project phase first.");
        return generateTeamLeadSuggestions({ kind: "checklist", projectName: selected.project_name,
          phaseName: phase.phaseName ?? phase.phase_name, context: values.context || "" });
      }
      if(kind === "checklists") {
        if(!selected) throw new Error("Select an assigned project first.");
        const body = await saveTeamLeadChecklist(selected.project_id, values.phaseId, {
          items: values.items, memberId: values.memberId,
        });
        retry();
        return body;
      }
      if(kind === "meeting") {
        if(!selected) throw new Error("Select an assigned project first.");
        const result = await requestTeamLeadMeeting(selected.project_id, values);
        retry();setNotice("Meeting request saved.");
        return result;
      }
      if(kind === "profile") {
        const result = await updateTeamLeadProfile(values);
        retry();setNotice("Profile updated.");
        return result;
      }
      if(kind === "task") {
        if(!selected) throw new Error("Select an assigned project first.");
        return save({project_id:selected.project_id,kind:"task",title:values.title || initial.title,
          description:values.description ?? initial.description ?? "",deadline:values.deadline,
          priority:values.priority || "MEDIUM",phaseId:values.phaseId || initial.phaseId,
          memberIds:values.memberIds ?? values.to ?? (values.memberId ? [values.memberId] : []),
          parentTaskId:initial.parentTaskId ?? initial.taskId ?? values.parentTaskId ?? null});
      }
      if(kind === "review") {
        if(!selected) throw new Error("Select an assigned project first.");
        await reviewTeamLeadSubmission(selected.project_id,initial.id,initial.nextStatus,values.feedback || "");
        retry();setNotice(initial.nextStatus==="Approved" ? "Submission approved and the checklist updated." : "Correction requested and the checklist reopened.");
        return;
      }
      if(kind==="unavailable") {setNotice(unavailableMessage);return;}
      if(kind==="phases" || kind==="phase") {
        if(!selected) throw new Error("Select an assigned project first.");
        const items=kind==="phases" ? list(values?.items) :
          [{title:values?.name,deadline:values?.deadline,
            editingId:initial.status==="CHANGES_REQUESTED" ? initial.phase_id : null}];
        return save({project_id:selected.project_id,kind:"phase",items});
      }
      throw new Error(unavailableMessage);
    };
    return <>
      <WorkspaceDashboard data={dashboardRecords(selected,workspace?.me,workspace?.notifications)} projectId={selected ? String(selected.project_id) : undefined}
        onSection={true} onAction={action} loading={loading} onRetry={retry}
        capabilities={{phaseSuggestions:true,checklistSuggestions:true,checklistWrites:true,checklistManualTicks:false}}
        error={status===401 ? "Your session has expired. Please log in again." : error} message={notice}
        projectOptions={projects.map(p=>({id:String(p.project_id),name:p.project_name}))}
        onProjectSelect={id=>{const p=projects.find(p=>String(p.project_id)===id);if(p)setProjectId(p.project_id)}} />
      {editor && <div className="tlm-app" data-theme={theme} style={{display:"contents"}}>
        <Editor kind={editor.kind} project={editor.p} phaseId={editor.phaseId} parentTaskId={editor.parentTaskId}
          onClose={()=>setEditor(null)} onSave={save}/>
      </div>}
    </>;
  }
  return <div className="tlm-app" data-theme={theme}>
    <header className="tlm-header">
      <button className="tlm-brand" onClick={()=>navigate("Home")} aria-label="Nexus home"><span className="tlm-brand-mark"><NexusMark /></span><span>nexus<span className="tlm-dot">.</span></span></button>
      <div className="tlm-header-actions">
        <div className="tlm-search"><Search size={17}/><input ref={searchRef} placeholder="Search workspace" value={query} onChange={e=>{setQuery(e.target.value);setMenu("search")}} onFocus={()=>setMenu("search")}/>
          {menu==="search"&&query.trim()&&<div className="tlm-popover">{results.length?results.map((r,i)=><button key={i} onClick={()=>{if(r.type==="Task")setDetail({type:"task",t:r.t,p:r.p});else if(r.type==="Member")setDetail({type:"member",m:r.m,p:r.p});else openProject(r.p,r.type==="Phase"?"Project Phases":"Overview");setMenu("");setQuery("")}}>{r.label}<small className="tlm-search-type">{r.type}</small></button>):<span>No matches</span>}</div>}
        </div>
        <button className="tlm-icon" aria-label="Notifications" onClick={()=>navigate("Notifications")}><Bell size={19}/>{alerts.length>0&&<i className="tlm-notify-dot"/>}</button>
        <button className="tlm-theme" onClick={()=>setTheme(THEMES[(themeIndex+1)%THEMES.length][0])} aria-label={"Switch theme from "+THEMES[themeIndex][1]}><ThemeIcon size={17}/><span>{THEMES[themeIndex][1]}</span><ChevronDown size={14}/></button>
        <div className="tlm-menu-wrap"><button className="tlm-profile-button" onClick={()=>setMenu(menu==="profile"?"":"profile")} aria-label="Profile menu"><span>{initials(workspace?.me?.name)}</span><strong>{workspace?.me?.name || "Team Lead"}</strong><ChevronDown size={14}/></button>
          {menu==="profile"&&<div className="tlm-popover"><button onClick={()=>navigate("Profile")}>My profile</button></div>}</div>
      </div>
    </header>
    <main className="tlm-main" onClick={()=>{if(menu==="search")setMenu("")}}><div className="tlm-page" key={page}>{content()}</div></main>
    <nav className="tlm-bottom" aria-label="Team Lead navigation">
      {NAV.map(([label,Icon])=><button key={label} className={(page===label||(page==="Project"&&label==="Projects"))?"selected":""} onClick={()=>navigate(label)}><Icon size={20}/><span>{label}</span></button>)}
      <div className="tlm-menu-wrap"><button className={MORE.includes(page)?"selected":""} onClick={()=>setMenu(menu==="more"?"":"more")} aria-expanded={menu==="more"}><Ellipsis size={21}/><span>More</span></button>
        {menu==="more"&&<div className="tlm-popover tlm-more">{MORE.map(s=><button key={s} onClick={()=>navigate(s)}>{s}</button>)}</div>}</div>
    </nav>
    {editor&&<Editor kind={editor.kind} project={editor.p} phaseId={editor.phaseId} onClose={()=>setEditor(null)} onSave={save}/>}
    {detail&&<Modal title={detail.type==="task"?"Task details":"Member contribution"} onClose={()=>setDetail(null)}>
      {detail.type==="task"?<>
        <h3>{detail.t.title}</h3><p className="tlm-muted">{detail.p.project_name}</p>
        <p>{detail.t.description || "No instructions provided."}</p>
        <div className="tlm-simple-row"><span>Assigned to</span><strong>{detail.t.assignedTo?.name || "Not set"}</strong></div>
        <div className="tlm-simple-row"><span>Deadline</span><strong>{date(detail.t.deadline)}</strong></div>
        <div className="tlm-simple-row"><span>Priority</span><strong>{detail.t.priority || "Not set"}</strong></div>
        <div className="tlm-simple-row"><span>Status</span><Badge>{taskStatus(detail.t)}</Badge></div>
      </>:<>
        <h3>{detail.m.user.name}</h3><p className="tlm-muted">{detail.m.user.usn || "USN not set"}</p>
        {taskRows(allTasks.filter(t=>t.assignedToId===detail.m.user.user_id&&(!detail.p||t.project.project_id===detail.p.project_id)))}
      </>}
      <div className="tlm-dialog-actions"><button className="tlm-secondary" onClick={()=>setDetail(null)}>Close</button>
        {detail.p&&<button className="tlm-primary" onClick={()=>{openProject(detail.p,detail.type==="task"?"Tasks":"Team Members");setDetail(null)}}>Open project</button>}
      </div>
    </Modal>}
  </div>;
}



// --- TeamLeadDashboard.jsx ---

const MODES = {
  midnight: "Midnight", silver: "Silver",
};
const WORKSPACE_NAV = [
  ["home", "Home", LayoutDashboard],
  ["tasks", "Tasks", ListChecks],
  ["phases", "Phases", Layers],
  ["checklists", "Checklists", ClipboardList],
  ["team", "Team Members", Users],
  ["submissions", "Submissions", FileCheck],
];
const WORKSPACE_MORE = [
  ["Deadlines", "deadlines", Clock], ["Meetings", "meetings", CalendarDays],
  ["Announcements", "announcements", Megaphone], ["Notifications", "notifications", Bell], ["Profile", "profile", UserRound],
];

const readMode = () => {
  try {
    const saved = localStorage.getItem("nexus-mode");
    return Object.keys(MODES).includes(saved) ? saved : "midnight";
  } catch {
    return "midnight";
  }
};
const dayText = (n) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);

function WorkspaceDashboard({ data: allData, projectId, message = "", onReview, onNavigate, onDataChange, onSection, onAction, loading, error, onRetry, projectOptions, onProjectSelect, capabilities }) {
  const data = useMemo(() => selectProjectData(allData, projectId, { includeDrafts: Boolean(onSection) }), [allData, projectId, onSection]);
  const project = data.projects[0];
  const [mode, setMode] = useState(readMode);
  const [panel, setPanel] = useState("");
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("home");
  const [navOpen, setNavOpen] = useState(false);
  const [workspace, setWorkspace] = useState(null);
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState("");
  const view = useMemo(() => derive(data), [data]);
  const projectHistory = useProjectHistory(projectId, data.checklist, data.submissions, !onSection);
  const progressSeries = useMemo(() => onSection
    ? recordedProjectSeries(data.checklist, data.submissions, undefined, project?.startDate || project?.created_at) : projectHistory,
  [onSection, data.checklist, data.submissions, project?.startDate, project?.created_at, projectHistory]);
  const memberHistory = useMemberHistory(projectId, data, !onSection);

  useEffect(() => {
    setWorkspace(null);
  }, [projectId]);

  useEffect(() => {
    try {
      localStorage.setItem("nexus-mode", mode);
    } catch { /* storage is unavailable */ }
  }, [mode]);

  useEffect(() => {
    const close = (e) => {
      const outside = e.type === "pointerdown" && !e.target.closest?.("[data-popover]");
      if (e.key === "Escape" || outside) {
        setPanel("");
        setQuery("");
        if (e.key === "Escape") setNavOpen(false);
      }
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, []);

  const toggle = (name) => setPanel(panel === name ? "" : name);
  const nextMode = () => {
    const keys = Object.keys(MODES);
    setMode(keys[(keys.indexOf(mode) + 1) % keys.length]);
  };
  const go = (id) => {
    setWorkspace(null);
    setPanel("");
    setQuery("");
    setSection(id);
    setNavOpen(false);
    window.scrollTo({ top: 0 });
  };
  const openPhase = (phase) => {
    go("checklists");
    setWorkspace({ phaseId: phase.id });
  };
  const openPage = (label) => {
    if (onSection) {
      const targets = { Deadlines:"deadlines", Profile:"profile", Meetings:"meetings", Announcements:"announcements", Notifications:"notifications" };
      if (targets[label]) go(targets[label]);
      else { setPanel(""); setQuery(""); setNavOpen(false); }
      return;
    }
    if (onNavigate) { onNavigate(label); return; }
    setPanel("");
    setNavOpen(false);
    if (label === "Profile") { go("profile"); return; }
    onNavigate?.(label);
  };

  const text = query.trim().toLowerCase();
  const results = text ? [
    ...(projectOptions ?? view.projects).map((p) => [p.id, p.name, "Project", "home"]),
    ...view.phases.map((p) => [p.id, p.name, `Phase in ${p.project}`, "phases"]),
    ...view.members.map((m) => [m.id, m.name, "Team Member", "team"]),
    ...data.tasks.map((t) => [t.id, t.title, "Task", "tasks"]),
  ].filter((r) => r[1].toLowerCase().includes(text)).slice(0, 7) : [];

  const stats = [
    ["Received tasks", view.tasks.Received, "tasks", "var(--second)", "received", "received"],
    ["Assigned tasks", view.tasks.Delegated, "tasks", "var(--blue)", "assigned", "assigned"],
    ["Total tasks", data.tasks.length, "tasks", "var(--data)", "all", "tasks"],
    ["Team members", view.members.length, "team", "var(--good)", null, "team"],
  ];
  const next = view.deadlines[0];
  const announcement = data.announcements.at(-1);
  const sectionTitle = WORKSPACE_NAV.find(([id]) => id === section)?.[1] ?? WORKSPACE_MORE.find(([, id]) => id === section)?.[0]
    ?? ({ phases: "Project Phases", checklists: "Checklists" }[section] || section);

  if (!project && !onSection) return <p>Select an assigned project from the welcome page.</p>;

  return (
    <div className={`tl ${navOpen ? "nav-open" : ""}`} data-mode={mode}>
      <aside className="sidebar">
        <button type="button" className="sidebar-toggle" aria-label={navOpen ? "Collapse menu" : "Expand menu"}
          aria-expanded={navOpen} aria-controls="sidebar-navigation" onClick={() => setNavOpen(!navOpen)}>
          <Menu size={22} aria-hidden="true" /><span>Menu</span>
        </button>
        <nav id="sidebar-navigation" aria-label="Main navigation">
          {WORKSPACE_NAV.map(([id, label, Icon]) => (
            <button type="button" key={id} title={label} aria-label={label}
              aria-current={section === id ? "location" : undefined} onClick={() => { setNavOpen(false); go(id); }}>
              <Icon size={20} aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
          <div className="sidebar-divider" />
          {WORKSPACE_MORE.map(([label, target, Icon]) => (
            <button type="button" key={label} title={label} aria-label={label}
              onClick={() => { setNavOpen(false); if (target) go(target); else openPage(label); }}>
              <Icon size={20} aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
        </nav>
      </aside>
      <header className="tl-header">
        <strong className="brand"><span className="tl-brand-logo"><NexusMark /></span>nexus.</strong>
        <div className="search" data-popover>
          <Search size={16} aria-hidden="true" />
          <input
            type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, phases, people" aria-label="Search the dashboard"
          />
          {text && (
            <div className="popover">
              {results.map(([id, name, kind, target]) => (
                <button type="button" key={`${kind}-${id}`} onClick={() => {
                  if(kind==="Project" && onProjectSelect) { onProjectSelect(id); setSection("home"); setQuery(""); }
                  else go(target);
                }}>{name}<small>{kind}</small></button>
              ))}
              {!results.length && <p className="muted">No matches.</p>}
            </div>
          )}
        </div>
        <button type="button" className="key" onClick={nextMode} aria-label={`Change theme. Current: ${MODES[mode]}`}>
          <Palette size={17} /><span className="wide-only">{MODES[mode]}</span>
        </button>
        <div className="menu" data-popover>
          <button
            type="button" className="key" onClick={() => toggle("alerts")}
            aria-expanded={panel === "alerts"} aria-label={`${view.unread} unread notifications`}
          >
            <Bell size={17} />{view.unread > 0 && <b>{view.unread}</b>}
          </button>
          {panel === "alerts" && (
            <div className="popover">
              {data.notifications.map((n) => (
                <p key={n.id} className={n.read ? "muted" : ""}>{n.title}</p>
              ))}
              {!data.notifications.length && <p className="muted">No notifications.</p>}
            </div>
          )}
        </div>
        <div className="menu" data-popover>
          <button
            type="button" className="key avatar" onClick={() => toggle("profile")}
            aria-expanded={panel === "profile"} aria-label="Profile menu"
          >
            {data.user.profileImage ? <img className="header-avatar" src={data.user.profileImage} alt="" /> : data.user.name.charAt(0)}
          </button>
          {panel === "profile" && (
            <div className="popover">
              <p><b>{data.user.name}</b><small>{data.user.email}</small></p>
              <button type="button" onClick={() => openPage("Profile")}>My profile</button>
            </div>
          )}
        </div>
      </header>

      <main>
        {onSection && message && <p className="muted" role="status">{message}</p>}
        {onSection && loading && <p className="muted" role="status">Loading workspace data…</p>}
        {onSection && error && <aside className="announcement-bar" role="alert">
          <div><b>Workspace data could not be loaded.</b><span>{error}</span></div>
          {/session has expired|log in again|login required|unauthorized/i.test(error) ?
            <a className="key" href="/login">Log in again</a> :
            <button type="button" className="key" onClick={onRetry}>Retry</button>}
        </aside>}
        {announcement && dismissedAnnouncement !== announcement.id && <aside className="announcement-bar" aria-label="Project announcement">
          <Megaphone size={18} aria-hidden="true" />
          <div><b>{announcement.title}</b><span>{announcement.body}</span></div>
          <button type="button" onClick={() => setDismissedAnnouncement(announcement.id)} aria-label="Dismiss announcement">×</button>
        </aside>}
        {section !== "home" && section !== "tasks" && <SectionBanner title={sectionTitle} />}
        {section === "home" ? <>
        <Tilt as="section" id="tl-home" className="hero" strength={2}>
          <div className="hero-text">
            <h1>Welcome back, Team Lead</h1>
            <p className="project-context">{project ? `Project · ${project.name}` : "No project loaded"}</p>
            <p>
              {view.reviews.length} submissions to review, {view.tasks.Pending} tasks pending
              and {view.tasks.Overdue} overdue.
            </p>
            <button type="button" className="key primary" onClick={() => go("submissions")}>Review submissions</button>
          </div>
          <div className="stage">
            <div className="ring" aria-hidden="true" />
            <div className="ring two" aria-hidden="true" />
            <div className="plinth" aria-hidden="true" />
            <img src={girl} alt="" />
            <HeroDecor />
          </div>
        </Tilt>

        <section className="stats" aria-label="Overview">
          {stats.map(([label, value, target, color, taskType, art]) => (
            <button type="button" key={label} className="stat" style={{ "--c": color }} onClick={() => {
              go(target);
              if (taskType) setWorkspace({ taskType });
            }}>
              <span>{label}</span>
              <strong><CountUp value={value} /></strong>
              <TaskIllustration kind={art} />
            </button>
          ))}
        </section>

        <div className="grid">
          <section id="tl-project-process" className="card span2 project-process">
            <div className="project-process-heading">
              <div><h2>Overall project process</h2><p className="muted">{project?.name ?? "No project loaded"}</p></div>
              <strong>{view.checklist.value}%</strong>
            </div>
            <DailyProgressLine series={progressSeries} subject="Overall" unit="completed"
              caption="Daily cumulative checklist completion." recorded={Boolean(onSection)}
              emptyMessage={loading ? "Loading project data…" : error || (project ? "Add checklist work to see progress." : "Assign a project to this Team Lead to see progress.")} />
            {onSection && !project && !loading && <button type="button" className="key" onClick={onRetry}>Refresh projects</button>}
            <p className="muted">{view.checklist.done} of {view.checklist.total} checklist items submitted</p>
          </section>
          <section className="card">
            <h2>Checklist completion</h2>
            <CompletionChart {...view.checklist} />
          </section>

          <section id="tl-phases" className="card full">
            <div className="page-heading"><h2>Phase progress</h2>
              {onSection && <button type="button" className="key" onClick={() => go("phases")}>AI &amp; manual phases</button>}
            </div>
        <PhaseBoxes phases={onSection ? view.phases : approvedProjectPhases(view, projectId)} onOpen={openPhase}
          showEmpty={Boolean(onSection)} emptyMessage={project ? "Create a phase to see its cube here." : "Phase cubes appear when an assigned project is loaded."} />
          </section>

          <section id="tl-tasks" className="card span2">
            <h2>Tasks</h2>
            <TaskChart values={view.tasks} onOpen={() => go("tasks")} />
          </section>
          <Tilt id="tl-deadlines" className="card">
            <h2>Upcoming deadlines</h2>
            {next ? (
              <>
                <div className="countdown">
                  <strong><CountUp value={daysUntil(next.date)} /></strong>
                  <span>{daysUntil(next.date) === 1 ? "day" : "days"} left<small>{next.title}</small></span>
                </div>
                <ul className="list">
                  {view.deadlines.slice(1, 5).map((d) => (
                    <li key={d.id}>{d.title}<small>{showDate(d.date)}, {dayText(daysUntil(d.date)).toLowerCase()}</small></li>
                  ))}
                </ul>
              </>
            ) : <p className="muted">No upcoming deadlines.</p>}
          </Tilt>

          <section className="card full">
            <div className="page-heading"><h2>Team Members ({data.members.length})</h2>
              <button type="button" className="key" onClick={() => go("team")}>View team</button></div>
            <TeamPerformance data={data} memberHistory={memberHistory} />
          </section>
        </div>
        </> : <WorkspacePages key={`${projectId ?? "none"}-${section}`} page={section}
          data={["phases", "checklists"].includes(section) ? selectProjectData(allData, projectId, { includeDrafts: true }) : data} onDataChange={onDataChange}
          onReview={onReview} onGo={go} onNavigate={openPage} memberHistory={memberHistory} onAction={onAction} capabilities={capabilities}
          initialWorkspace={{ ...workspace, projectId, tab: section }} projectOptions={projectOptions}
          onProjectSelect={onProjectSelect} workspaceLoading={loading} workspaceError={error} onRetry={onRetry} />}
      </main>

      <div className={`toast ${message ? "show" : ""}`} role="status">{message}</div>
    </div>
  );
}

// --- Charts.jsx ---

const ticksFor = (max) => {
  const step = Math.max(1, Math.ceil(max / 4));
  return Array.from({ length: 5 }, (_, i) => i * step);
};

function PhaseBoxes({ phases, onOpen, showEmpty = false, emptyMessage = "No phases yet." }) {
  if (!phases.length) return showEmpty ? <div className="phase-empty-state">
    <div className="phase-cube-preview"><PhaseCube name="Phase" number={0} value={0} placeholder /></div>
    <p className="muted">{emptyMessage}</p>
  </div> : <p className="muted">{emptyMessage}</p>;
  return <>
    <div className="phase-boxes">
      {phases.map((p, index) => {
        const status = p.value === 100 ? "complete" : p.value > 0 ? "partial" : "pending";
        return <button type="button" key={p.id} className={`phase-cube-button ${status}`} onClick={() => onOpen?.(p)}
          aria-label={`Phase ${index + 1}, ${p.name}, ${p.value}% complete`}>
          <PhaseCube name={p.name} number={index + 1} value={p.value} />
          <span className="phase-cube-caption"><b>{p.name}</b><small>{p.value}% complete</small></span>
        </button>;
      })}
    </div>
    <div className="phase-key"><span className="complete">Completed</span><span className="partial">In progress</span><span className="pending">Not started</span></div>
  </>;
}

function PhaseCube({ name, number, value, placeholder = false }) {
  return <span className="phase-cube-scene" aria-hidden="true"><span className="phase-cube">
    <span className="cube-face cube-front"><small>{placeholder ? "PREVIEW" : `PHASE ${String(number).padStart(2, "0")}`}</small><b>{name}</b>{!placeholder && <span>{value}%</span>}</span>
    <span className="cube-face cube-back" /><span className="cube-face cube-right" />
    <span className="cube-face cube-left" /><span className="cube-face cube-top" /><span className="cube-face cube-bottom" />
  </span></span>;
}

function PhaseChart({ phases }) {
  if (!phases.length) return <p className="muted">No phases yet.</p>;
  const ticks = ticksFor(Math.max(...phases.map((p) => p.total)));
  const max = ticks[4];
  return (
    <div className="phase-chart" role="img" aria-label={phases.map((p) => `${p.name}, ${p.project}: ${p.done} of ${p.total} approved`).join("; ")}>
      <div className="phase-rows">
        {phases.map((p) => (
          <div className="phase-row" key={p.id}>
            <span>{p.name}<small>{p.project}</small></span>
            <div className="phase-track">
              <i className="phase-total" style={{ width: `${p.total / max * 100}%` }} />
              <i className="phase-done" style={{ width: `${p.done / max * 100}%` }} />
            </div>
          </div>
        ))}
        <div className="phase-axis">{ticks.map((n) => <span key={n}>{n}</span>)}</div>
      </div>
      <div className="chart-legend"><span>Approved</span><span>Total items</span></div>
    </div>
  );
}

function CompletionChart({ done, total, value }) {
  return (
    <div className="completion-chart" role="img" aria-label={`${done} of ${total} items submitted, ${value}%`}>
      <div className="donut" style={{ "--percentage": `${value}%` }}><strong>{value}%</strong></div>
      <p className="center muted">{done} of {total} items submitted</p>
    </div>
  );
}

function TaskChart({ values, onOpen }) {
  const [active, setActive] = useState("");
  const ticks = ticksFor(Math.max(...Object.values(values)));
  return (
    <div className="task-chart">
      <p className="chart-caption" aria-live="polite">{active ? `${active}: ${values[active]} tasks` : "Task counts by status"}</p>
      <div className="task-plot">
        <div className="task-axis">{[...ticks].reverse().map((n) => <span key={n}>{n}</span>)}</div>
        <div className="task-bars" style={{ "--steps": 4 }}>
          {Object.entries(values).map(([name, value]) => (
            <button type="button" key={name} className="task-bar-button" onClick={() => onOpen(name)}
              onPointerEnter={() => setActive(name)} onPointerLeave={() => setActive("")}
              onFocus={() => setActive(name)} onBlur={() => setActive("")} aria-label={`${name}: ${value} tasks`}>
              <span className="task-bar-space"><i style={{ height: `${value / ticks[4] * 100}%` }} /></span>
              <span className="task-bar-label">{name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// --- DailyProgressLine.jsx ---

const shortDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
  month: "short", day: "numeric", year: "2-digit",
});
const dayNumber = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;

function DailyProgressLine({ series, subject = "Project", caption = "Daily checklist submission snapshots.", unit = "submitted", recorded = false, emptyMessage = "No checklist data yet." }) {
  const [range, setRange] = useState("7");
  const [showValues, setShowValues] = useState(false);
  const scrollRef = useRef(null);
  const rows = recorded && range !== "all" ? series.slice(-Number(range)) : series;
  const lastDay = rows.at(-1)?.date;
  useEffect(() => {
    if (recorded && scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
  }, [recorded, range, lastDay, rows.length]);
  const width = Math.max(430, rows.length * 76 + 50);
  const left = 44, right = width - 25, top = 15, bottom = 135;
  const points = rows.map((row, index) => ({
    ...row,
    x: rows.length === 1 ? (left + right) / 2 : left + index * (right - left) / (rows.length - 1),
    y: bottom - row.percent / 100 * (bottom - top),
  }));
  const high = Math.max(...rows.map((p) => p.percent));
  const low = Math.min(...rows.map((p) => p.percent));
  const datesAt = (value) => {
    const matching = rows.filter(p => p.percent === value);
    return recorded && matching.length > 2
      ? `${showDate(matching[0].date)} · ${matching.length} days`
      : matching.map(p => showDate(p.date)).join(", ");
  };
  const description = rows.map((p) => `${showDate(p.date)}: ${p.percent}%`).join("; ");
  return <div className="project-process-line">
    <p className="muted">{caption}</p>
    {recorded && series.length > 0 && <label className="progress-range">View days
      <select value={range} onChange={e => setRange(e.target.value)}>
        <option value="7">Last 7 days</option><option value="30">Last 30 days</option>
        <option value="90">Last 90 days</option><option value="all">All days</option>
      </select>
    </label>}
    {points.length ? <>
      <div className="project-line-scroll" ref={scrollRef}>
        <svg viewBox={`0 0 ${width} 170`} style={{ minWidth: points.length > 5 ? width : 0 }}
          role="img" aria-label={`Daily ${subject} progress. ${description}`}>
          {[0, 50, 100].map((value) => {
            const y = bottom - value / 100 * (bottom - top);
            return <g key={value}><line className="performance-line-grid" x1={left} x2={right} y1={y} y2={y} />
              <text className="performance-line-label" x={left - 7} y={y + 4} textAnchor="end">{value}%</text></g>;
          })}
          {points.slice(1).map((p, i) => {
            const prev = points[i];
            const gap = dayNumber(p.date) - dayNumber(prev.date) > 1;
            return <line key={p.date} className="performance-line-stroke" x1={prev.x} y1={prev.y} x2={p.x} y2={p.y}
              strokeDasharray={gap ? "4 4" : undefined} />;
          })}
          {points.map((p) => <g key={p.date}>
            <circle className={`performance-line-point ${high === low ? "" : p.percent === high ? "high" : p.percent === low ? "low" : ""}`}
              cx={p.x} cy={p.y} r="4">
              <title>{`${showDate(p.date)} · ${p.approved}/${p.total} ${unit} (${p.percent}%)${recorded ? ` · ${p.recordedThatDay ?? 0} recorded that day` : ""}`}</title>
            </circle>
            <text className="performance-line-label" x={p.x} y={157} textAnchor="middle">{shortDate(p.date)}</text>
          </g>)}
        </svg>
      </div>
      {points.length > 1 && <div className="project-line-extremes">
        <span><b>Highest · {high}%</b> {datesAt(high)}</span>
        <span><b>Lowest · {low}%</b> {datesAt(low)}</span>
      </div>}
      {recorded && <details className="daily-values" onToggle={e => setShowValues(e.currentTarget.open)}>
        <summary>View daily values</summary>
        {showValues && <table><thead><tr><th>Date</th><th>Completed</th><th>Progress</th><th>Recorded that day</th></tr></thead>
          <tbody>{rows.map(p => <tr key={p.date}><td>{showDate(p.date)}</td><td>{p.approved}/{p.total}</td><td>{p.percent}%</td><td>{p.recordedThatDay ?? 0}</td></tr>)}</tbody>
        </table>}
      </details>}
      <p className="muted">{recorded ? "Days without new completions carry forward the previous total. Undated completions are counted today. The graph uses the current checklist scope." : points.length === 1 ? "One day recorded so far. The line grows as daily progress is saved." : "Dashed lines indicate days without a saved snapshot."}</p>
    </> : recorded ? <EmptyProgressGrid message={emptyMessage} /> : <p className="muted">Daily progress will appear when work is available.</p>}
  </div>;
}

function EmptyProgressGrid({ message }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - i));
    return localDay(day);
  });
  return <div className="empty-progress-grid">
    <svg viewBox="0 0 550 170" role="img" aria-label="Daily progress grid, no project data yet">
      {[0, 50, 100].map(value => {
        const y = 135 - value * 1.2;
        return <g key={value}><line className="performance-line-grid" x1="44" x2="525" y1={y} y2={y}/>
          <text className="performance-line-label" x="37" y={y + 4} textAnchor="end">{value}%</text></g>;
      })}
      {days.map((day, i) => <text key={day} className="performance-line-label" x={44 + i * 80} y="157" textAnchor="middle">{shortDate(day)}</text>)}
    </svg>
    <p className="muted" role="status">{message}</p>
  </div>;
}

// --- HeroDecor.jsx ---
function HeroDecor() {
  return (
    <>
      <svg className="hero-decor decor-code" viewBox="0 0 150 180" aria-hidden="true">
        <defs>
          <linearGradient id="code-panel" x2="1" y2="1">
            <stop stopColor="#574789" /><stop offset="1" stopColor="#28244f" />
          </linearGradient>
          <linearGradient id="book-cover" x2="0" y2="1">
            <stop stopColor="#ba75ef" /><stop offset="1" stopColor="#65379d" />
          </linearGradient>
        </defs>
        <g transform="rotate(-8 74 51)">
          <rect x="12" y="9" width="122" height="79" rx="10" fill="url(#code-panel)" stroke="#bb9bff" strokeWidth="2" />
          <path d="M13 28H133" stroke="#ad91ee" opacity=".6" />
          {[23, 32, 41].map((x, i) => <circle key={x} cx={x} cy="19" r="2.8" fill={["#ff9cce", "#e3c9ff", "#a997f4"][i]} />)}
          <path d="M53 43l-12 10 12 10m32-20 12 10-12 10m-9-26-12 33" fill="none" stroke="#ff8bc9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M25 77h65" stroke="#9077d4" strokeLinecap="round" />
        </g>
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${i === 1 ? 15 : 4} ${147 - i * 15})`}>
            <rect width="105" height="15" rx="4" fill={["#8653c6", "#e98b46", "#7944a8"][i]} />
            <path d="M5 3h76v9H5q4-4 0-9" fill="#ffe0b9" />
            <path d="M9 7h69" stroke="#d5ae8e" />
          </g>
        ))}
      </svg>
      <svg className="hero-decor decor-checklist" viewBox="0 0 150 180" aria-hidden="true">
        <defs>
          <linearGradient id="check-panel" x2="1" y2="1">
            <stop stopColor="#675398" /><stop offset="1" stopColor="#332a59" />
          </linearGradient>
          <linearGradient id="pot" x2="1" y2="1">
            <stop stopColor="#fff0db" /><stop offset="1" stopColor="#bca9b7" />
          </linearGradient>
        </defs>
        <g transform="rotate(9 68 49)">
          <rect x="9" y="10" width="108" height="78" rx="9" fill="url(#check-panel)" stroke="#b499ed" strokeWidth="2" />
          {[27, 48, 69].map((y) => (
            <g key={y}>
              <circle cx="24" cy={y} r="7" fill="#36cf9c" />
              <path d={`M20 ${y}l3 3 5-6`} fill="none" stroke="#e2fff3" strokeWidth="2" strokeLinecap="round" />
              <path d={`M39 ${y - 2}h48m-48 6h32`} stroke="#c2b3e7" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
        </g>
        <path d="M130 6l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffd27e" />
        <g transform="translate(49 90)">
          <path d="M29 57Q4 42 8 17q23 9 23 38M30 56Q20 25 38 5q12 23-5 52M31 56Q38 24 61 19q-2 25-28 39" fill="#65ac47" />
          <path d="M30 57Q19 40 20 25q17 9 13 32M33 56Q41 37 54 31q-3 18-21 27" fill="#388942" />
          <path d="M12 53h43l-6 28q-15 5-31 0z" fill="url(#pot)" />
          <ellipse cx="33.5" cy="53" rx="21.5" ry="5" fill="#e8d8ce" />
        </g>
      </svg>
    </>
  );
}

// --- MemberCompletionGraph.jsx ---
function MemberCompletionGraph({ work, name }) {
  const percent = work.assigned ? Math.round(work.completed / work.assigned * 100) : 0;
  return <div className="member-completion-graph">
    <div className="member-completion-heading"><h3>Work completion</h3>
      {work.assigned > 0 && <strong>{percent}%</strong>}</div>
    {work.assigned ? <>
      <div className="member-completion-track" role="img"
        aria-label={`${name}: ${work.completed} completed and ${work.pending} pending out of ${work.assigned} assigned`}>
        <i style={{ width: `${percent}%` }} />
      </div>
      <div className="member-completion-key"><span>Completed · {work.completed}</span><span>Pending · {work.pending}</span></div>
    </> : <p className="muted">No assigned work yet.</p>}
  </div>;
}

// --- MemberDirectory.jsx ---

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

function MemberDirectory({ data, memberHistory = {}, onEditMember, expanded = false }) {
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

// --- MemberPerformanceLine.jsx ---

function MemberPerformanceLine({ series = [], member }) {
  return <div className="member-performance-line">
    <h3>Individual work process</h3>
    <DailyProgressLine series={series} subject={member.name}
      caption="Daily submitted and completed work snapshots." unit="completed" />
  </div>;
}

// --- PhaseDraftAssistant.jsx ---

function ChecklistAssistant({ phases, members = [], onAction, phaseId, setPhaseId, capabilities }) {
  const selected=phases.find(phase=>String(phase.id)===phaseId);
  return <section className="phase-draft-assistant checklist-planning">
    <h2>Checklist Manager</h2>
    <label className="form-field"><span>Project phase</span>
      <select value={phaseId} onChange={e=>setPhaseId(e.target.value)}>
        <option value="">Select a phase</option>
        {phases.map(phase=><option key={phase.id} value={String(phase.id)}>{phase.name}</option>)}
      </select>
    </label>
    {!phases.length && <p className="muted">No project phases are loaded yet. Connect your ERP workspace and create a phase in Phases.</p>}
    <ChecklistPlanner phaseId={selected ? phaseId : ""} members={members} onAction={onAction} capabilities={capabilities}/>
  </section>;
}

function ChecklistPlanner({ phaseId, members, onAction, capabilities }) {
  const [manual,setManual]=useState([""]);
  const [suggestions,setSuggestions]=useState([]);
  const [context,setContext]=useState("");
  const [revision,setRevision]=useState(0);
  const [status,setStatus]=useState("idle");
  const [error,setError]=useState("");
  const [saveError,setSaveError]=useState("");
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(false);
  const [memberId,setMemberId]=useState("");
  const actionRef=useRef(onAction);
  actionRef.current=onAction;
  useEffect(()=>{
    let active=true;
    if(capabilities?.checklistSuggestions === false) {setStatus("idle");setSuggestions([]);setError("");return;}
    if(!phaseId) {setStatus("idle");setSuggestions([]);setError("");return;}
    setStatus("loading");setError("");
    const timer=setTimeout(async()=>{
      try {
        const items=await actionRef.current("suggest-checklist",{phaseId,context});
        if(active) {setSuggestions(items);setStatus("ready");}
      } catch(e) {if(active){setError(e.message || "AI suggestions are unavailable.");setStatus("error");}}
    },300);
    return ()=>{active=false;clearTimeout(timer);};
  },[phaseId,revision,capabilities?.checklistSuggestions]);
  const addSuggestion=index=>{
    const title=suggestions[index]?.trim();
    if(!title) return;
    setManual(old=>[...old.filter(item=>item.trim()),title]);
    setSuggestions(old=>old.filter((_,i)=>i!==index));setSaved(false);
  };
  const save=async()=>{
    if(!phaseId) {setSaveError("Select a project phase before saving.");return;}
    if(!memberId) {setSaveError("Select the team member responsible for this work.");return;}
    const items=manual.map(item=>item.trim()).filter(Boolean);
    if(!items.length) {setSaveError("Enter at least one checklist item.");return;}
    setSaving(true);setSaveError("");setSaved(false);
    try {await onAction("checklists",{phaseId,items,memberId});setManual([""]);setSaved(true);}
    catch(e){setSaveError(e.message || "Could not save checklist items.");}
    finally{setSaving(false);}
  };
  return <div className="phase-planner-columns">
    <section className="work-panel">
      <h3>Manual checklist entry</h3>
      <p className="muted">Enter a title or add an AI suggestion. Save it to enable its completion checkbox below.</p>
      <label className="form-field"><span>Assign work to</span><select value={memberId} onChange={e=>setMemberId(e.target.value)}>
        <option value="">Select a team member</option>{members.filter(m=>m.role==="TEAM_MEMBER").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
      </select></label>
      {manual.map((item,index)=><div className="form-field" key={index}>
        <label><span>Checklist title {index+1}</span><input value={item} placeholder="Enter an actionable item"
          onChange={e=>{setManual(old=>old.map((v,i)=>i===index?e.target.value:v));setSaved(false);}}/></label>
        <button type="button" className="key" onClick={()=>setManual(old=>old.filter((_,i)=>i!==index))}>Remove</button>
      </div>)}
      <div className="actions"><button type="button" className="key" onClick={()=>setManual(old=>[...old,""])}>Add item</button>
        <button type="button" className="key primary" disabled={saving||!phaseId||capabilities?.checklistWrites === false} onClick={save}>{saving?"Saving…":"Save checklist items"}</button></div>
      {capabilities?.checklistWrites === false && <p className="muted">Checklist saving is unavailable in the current VP API.</p>}
      {!phaseId && <p className="muted">You can draft items here. Select a phase to save them.</p>}
      {saveError && <p role="alert">{saveError}</p>}{saved && <p role="status">Checklist items saved.</p>}
    </section>
    <section className="work-panel">
      <h3>AI checklist suggestions</h3>
      {capabilities?.checklistSuggestions === false ? <p className="muted">AI checklist suggestions are unavailable in the current VP API.</p> : <>
      <p className="muted">Edit a suggested title and add it to the checklist before saving.</p>
      {!phaseId && <p className="muted">Select a project phase to generate suggestions automatically.</p>}
      {status==="loading" && <p role="status">AI is generating checklist items…</p>}
      {error && <p role="alert">{error}</p>}
      {status==="ready" && !suggestions.length && <p role="status">No suggestions remaining.</p>}
      {suggestions.length > 1 && <button type="button" className="key" onClick={()=>{
        setManual(old=>[...old.filter(item=>item.trim()), ...suggestions.filter(item=>item.trim())]);
        setSuggestions([]);setSaved(false);
      }}>Add all to checklist</button>}
      {suggestions.map((item,index)=><div className="form-field" key={index}>
        <label><span>Suggestion {index+1}</span><input value={item} onChange={e=>setSuggestions(old=>old.map((v,i)=>i===index?e.target.value:v))}/></label>
        <button type="button" className="key" onClick={()=>addSuggestion(index)}>Add to manual entry</button>
      </div>)}
      <label className="form-field"><span>Additional instructions</span><textarea value={context} onChange={e=>setContext(e.target.value)}
        placeholder="Describe specific requirements for this phase." rows={3} maxLength={2000}/></label>
      <button type="button" className="key" disabled={!phaseId||status==="loading"} onClick={()=>setRevision(n=>n+1)}>{status==="error"?"Retry AI":"Refine suggestions"}</button>
      </>}
    </section>
  </div>;
}

function PhaseDraftAssistant({ projectName, onDrafts, onAction, projectAvailable = true, workspaceError, workspaceLoading, onRetry }) {
  const [manual, setManual] = useState([{ title: "", deadline: "" }]);
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const changeManual = (index, patch) => setManual(rows => rows.map((row, i) => i === index ? { ...row, ...patch } : row));
  const save = async () => {
    if (!projectAvailable) {
      setSaveError("An assigned ERP project is required to save these phases.");
      return;
    }
    const items = manual.filter(row => row.title.trim());
    if (!items.length) {
      setSaveError("Enter at least one phase name.");
      return;
    }
    setSaving(true);
    setSaveError("");
    setSaved(false);
    try {
      if (onAction) await onAction("phases", { items });
      else onDrafts?.(items.map((item, index) => ({
        name: item.title.trim(), description: "", checklist: [], order: index + 1,
      })));
      setManual([{ title: "", deadline: "" }]);
      setSaved(true);
    } catch (error) {
      setSaveError(error.message || "Could not save phases.");
    } finally {
      setSaving(false);
    }
  };

  return <section className="phase-draft-assistant">
    <h2>Phase planning</h2>
    <p className="muted">{projectAvailable && projectName ? `Saving to ${projectName}` : "Create phases manually for your assigned project."}</p>
    {!projectAvailable && <div className="work-panel" role="status">
      <b>{workspaceLoading ? "Loading assigned projects…" : "No assigned project is loaded"}</b>
      <p className="muted">{workspaceError || "Ask the Project Lead to create and assign a project to this Team Lead account."}</p>
      {!workspaceLoading && <button type="button" className="key" onClick={onRetry}>Refresh projects</button>}
    </div>}
    <div className="phase-planner-columns" style={{ gridTemplateColumns: "minmax(0, 1fr)" }}>
      <section className="work-panel">
        <h3>Manual phase entry</h3>
        <p className="muted">Enter each project phase and deadline, then save it to the ERP.</p>
        {manual.map((row, index) => <div className="form-field" key={index}>
          <label><span>Phase {index + 1}</span><input value={row.title} onChange={event => changeManual(index, { title: event.target.value })} placeholder="Phase name" /></label>
          <label><span>Deadline</span><input type="date" value={row.deadline} onChange={event => changeManual(index, { deadline: event.target.value })} /></label>
          <button type="button" className="key" onClick={() => setManual(rows => rows.filter((_, itemIndex) => itemIndex !== index))}>Remove</button>
        </div>)}
        <div className="actions">
          <button type="button" className="key" onClick={() => { setManual(rows => [...rows, { title: "", deadline: "" }]); setSaved(false); }}>Add phase</button>
          <button type="button" className="key primary" disabled={saving || !projectAvailable} onClick={save}>{saving ? "Saving…" : "Save phases to ERP"}</button>
        </div>
        {saveError && <p role="alert">{saveError}</p>}
        {saved && <p role="status">Phases saved.</p>}
      </section>
    </div>
  </section>;
}
// --- SectionBanner.jsx ---

const sectionArt = {
  Tasks: "clock",
  "Project Phases": "phases",
  Phases: "phases",
  Checklists: "checklists",
  "Team Members": "team",
  Submissions: "submissions",
  "Daily Progress": "daily",
  Reports: "reports",
  Analytics: "chart",
  "Project Links": "links",
  Messages: "messages",
  Deadlines: "deadlines",
  Meetings: "meetings",
  Announcements: "announcements",
  Notifications: "notifications",
  Profile: "profile",
  Projects: "projects",
};

function BannerArt({ kind }) {
  return <span className={`task-banner-art ${kind} art-primary`} aria-hidden="true">
    <TaskIllustration kind={kind} /><i className="task-sparkle" />
  </span>;
}

function GlitterTitle({ title }) {
  const stars = [[3,0],[20,100],[36,0],[53,100],[72,0],[92,100]];
  return <h1 className="glitter-title">
    {title}
    <span className="title-stars" aria-hidden="true">{stars.map(([x,y],i)=><i key={i} style={{
      "--star-x":`${x}%`, "--star-y":`${y}%`, "--star-delay":`${-i*.53}s`,
      "--star-size":`${i%2===0?5:4}px`,
    }} />)}</span>
  </h1>;
}

const bannerStars = [[3,22],[6,72],[10,9],[15,88],[20,14],[25,75],[30,8],[34,93],
  [39,17],[44,81],[49,9],[53,65],[58,24],[62,91],[67,11],[72,74],[78,17],[84,88],[90,8],[96,64]];

function TaskStage() {
  return <div className="stage task-stage">
    <TaskCinematicHero />
  </div>;
}

function SectionBanner({ title, onAssignTask, children }) {
  const primary = sectionArt[title] ?? "target";
  const isTasks = title === "Tasks";
  const isChecklist = title === "Checklists";
  const isPhases = title === "Phases" || title === "Project Phases";
  const isTeam = title === "Team Members";
  const isSubmissions = title === "Submissions";
  const Banner = isTasks ? Tilt : "section";
  return <Banner {...(isTasks ? { as: "section", strength: 2 } : {})} data-section={title} className={`section-banner illustrated-banner${isTasks ? " task-banner" : ""}${isChecklist ? " checklist-banner" : ""}${isPhases ? " phase-banner" : ""}${isTeam ? " team-meeting-banner" : ""}`}>
    <div className={`section-banner-copy${isTasks ? " task-workspace" : ""}`}>
      {isTasks ? <div className="task-heading-copy">
        <h1>{title}{" "}<span className="task-heading-overview">Overview</span></h1>
        <p>Plan tasks. Assign work. Track progress.</p>
        {onAssignTask && <button type="button" className="key primary" onClick={onAssignTask}>Assign new task</button>}
      </div> : isChecklist ? <div className="checklist-heading-copy">
        <h1>Checklist Manager</h1>
        <p>Plan each step. Track every check.</p>
      </div> : <div className="illustrated-composition">
        <BannerArt kind={primary} />
        {isPhases ? <h1 className="glitter-title">{title}</h1> : <GlitterTitle title={title} />}
      </div>}
      {isTasks && children}
    </div>
    {!isChecklist && !isTasks && !isPhases && <div className="banner-sparkles" aria-hidden="true">
      {bannerStars.map(([x,y],i)=><i key={i} className="task-sparkle" style={{
        "--star-x":`${x}%`, "--star-y":`${y}%`, "--star-delay":`${-(i%8)*.39}s`,
        "--star-size":`${i%4===0?7:i%4===1?5:3}px`,
      }} />)}
    </div>}
    {isTasks ? <TaskStage /> : isChecklist ? <div className="stage checklist-stage"><ChecklistArt /></div> : isPhases ? <div className="stage phase-stage"><PhasesArt /></div> : isTeam ? <div className="stage team-meeting-stage"><TeamArt /></div> : isSubmissions ? <div className="stage submissions-stage"><SubmissionsArt /></div> : <div className="stage" aria-hidden="true">
      <>
        <div className="ring" /><div className="ring two" /><div className="plinth" />
        <img src={girl} alt="" />
      </>
    </div>}
  </Banner>;
}

// --- SubmissionTools.jsx ---

function SubmissionEditor({ type, project, phases, members, checklist, user, onClose, onSave }) {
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

function Evidence({ submission }) {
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

// --- TaskIllustration.jsx ---

const paper = "var(--art-paper)";
const ink = "var(--art-ink)";
const blue = "var(--art-blue)";
const violet = "var(--art-violet)";
const pink = "var(--art-pink)";
const green = "var(--art-green)";

function iconKindFor(label) {
  return ({
    Home:"home", Projects:"projects", Tasks:"tasks", Team:"team", "Team Members":"team",
    Phases:"phases", "Project Phases":"phases", Checklists:"checklists",
    Submissions:"submissions", "Daily Progress":"daily", Reports:"reports", Analytics:"chart",
    "Project Links":"links", Messages:"messages", Deadlines:"deadlines", Meetings:"meetings",
    Announcements:"announcements", Notifications:"notifications", Profile:"profile",
    "Review and Approval":"checklists",
  })[label] ?? "file";
}

function Document({ type = "file" }) {
  return <g>
    <path d="M23 10h34l16 16v59H23z" fill={paper} />
    <path d="M57 10v16h16z" fill={blue} />
    {type === "check" ? [38,52,66].map(y => <g key={y}>
      <path d={`M30 ${y}l4 4 7-9`} fill="none" stroke={green} />
      <path d={`M47 ${y}h17`} stroke={violet} />
    </g>) : type === "upload" ? <g fill={pink} stroke={pink}>
      <path d="M44 66V43H34l15-15 15 15H54v23z" />
    </g> : type === "report" ? <g stroke="none">
      <rect x="31" y="57" width="8" height="17" rx="2" fill={blue} />
      <rect x="43" y="46" width="8" height="28" rx="2" fill={violet} />
      <rect x="55" y="36" width="8" height="38" rx="2" fill={pink} />
    </g> : [39,51,63,75].map((y,i) => <path key={y} d={`M32 ${y}h${i===3?21:31}`} stroke={violet} />)}
  </g>;
}

function ClockIllustration() {
  return <g>
    <path d="M19 24l-7-7q6-12 20-10l5 7m23 0 5-7q14-2 20 10l-7 7" fill={pink} />
    <circle cx="48" cy="48" r="32" fill={violet} />
    <circle cx="48" cy="48" r="26" fill={paper} />
    <path d="M48 28v4m0 32v4M28 48h4m32 0h4" stroke={blue} />
    <path d="M48 34v14l12 7M27 75l-5 9m47-9 5 9" fill="none" stroke={ink} />
    <circle cx="48" cy="48" r="3" fill={pink} />
  </g>;
}

function Chart() {
  return <g>
    <path d="M13 79h71" fill="none" />
    <rect x="20" y="56" width="14" height="22" rx="3" fill={blue} />
    <rect x="41" y="39" width="14" height="39" rx="3" fill={violet} />
    <rect x="62" y="20" width="14" height="58" rx="3" fill={pink} />
    <path d="M17 43l20-13 13 2 27-19m-12 0h12v12" fill="none" stroke={green} />
  </g>;
}

function Calendar() {
  return <g>
    <rect x="15" y="20" width="66" height="62" rx="8" fill={paper} />
    <path d="M15 28q0-8 8-8h50q8 0 8 8v10H15z" fill={pink} />
    <path d="M30 13v15m36-15v15" stroke={violet} strokeWidth="5" />
    {[0,1].flatMap(r => [0,1,2].map(c => <rect key={`${r}-${c}`}
      x={25+c*17} y={47+r*16} width="11" height="10" rx="2" fill={r===0?blue:violet} stroke="none" />))}
  </g>;
}

function Person({ x = 48, y = 33, color = violet }) {
  return <g>
    <circle cx={x} cy={y} r="13" fill={paper} />
    <path d={`M${x-25} ${y+42}v-8q0-18 25-18t25 18v8z`} fill={color} />
  </g>;
}

function Artwork({ kind }) {
  switch (kind) {
    case "received": return <g>
      <rect x="30" y="12" width="36" height="46" rx="4" fill={paper} />
      <path d="M44 21h8v14h7L48 46 37 35h7z" fill={pink} stroke={pink} />
      <path d="M14 50l9-12h6v14h38V38h6l9 12v26q0 6-6 6H20q-6 0-6-6z" fill={blue} />
      <path d="M14 50h20l5 9h18l5-9h20" fill="none" stroke={ink} />
      <path d="M41 70h14" stroke={paper} strokeWidth="4" />
    </g>;
    case "assigned": return <g>
      <path d="M9 43l78-29-24 66-20-22-14 10 3-23z" fill={blue} />
      <path d="M9 43l78-29-53 31z" fill={paper} />
      <path d="M34 45l53-31-44 44z" fill={violet} />
      <path d="M34 45l9 13-14 10z" fill={pink} />
    </g>;
    case "file": return <Document />;
    case "checklists": return <Document type="check" />;
    case "submissions": case "upload": return <Document type="upload" />;
    case "reports": case "report": return <Document type="report" />;
    case "tasks": return <g>
      <rect x="20" y="17" width="56" height="66" rx="7" fill={violet} />
      <rect x="26" y="25" width="44" height="52" rx="3" fill={paper} />
      <rect x="36" y="12" width="24" height="14" rx="5" fill={blue} />
      {[39,51,63].map(y => <g key={y}>
        <path d={`M31 ${y}l3 3 6-7`} stroke={green} fill="none" />
        <path d={`M46 ${y}h17`} stroke={violet} />
      </g>)}
    </g>;
    case "clock": case "deadlines": return <ClockIllustration />;
    case "chart": case "analytics": return <Chart />;
    case "pulse": return <g>
      <rect x="11" y="21" width="74" height="55" rx="12" fill={paper} />
      <path d="M19 50h14l8-18 11 32 9-21 5 7h11" fill="none" stroke={pink} strokeWidth="5" />
      <path d="M23 68h50" stroke={blue} strokeWidth="2" />
    </g>;
    case "target": return <g>
      <circle cx="45" cy="51" r="32" fill={blue} />
      <circle cx="45" cy="51" r="22" fill={paper} />
      <circle cx="45" cy="51" r="11" fill={pink} />
      <path d="M45 51l30-30m-9 0h9v9" fill="none" stroke={violet} strokeWidth="5" />
    </g>;
    case "flag": return <g>
      <path d="M25 15v67m-9 0h34" fill="none" stroke={violet} strokeWidth="5" />
      <path d="M27 18q15-11 29 0t24 0v37q-12 10-25 0t-28 0z" fill={pink} />
    </g>;
    case "daily": case "meetings": return <Calendar />;
    case "home": return <g>
      <path d="M21 41l27-24 27 24v38H21z" fill={paper} />
      <path d="M12 42l36-32 36 32-7 8-29-26-29 26z" fill={pink} />
      <path d="M41 79V53h15v26" fill={blue} />
    </g>;
    case "projects": return <g>
      <path d="M13 27q0-5 5-5h23l8 8h29q5 0 5 5v37H13z" fill={violet} />
      <path d="M12 40h72l-6 35q-1 5-6 5H20q-5 0-6-5z" fill={pink} />
    </g>;
    case "phases": return <g>
      {[0,1,2].map((n) => <path key={n} d={`M14 ${58-n*17}l34-14 34 14-34 14z`}
        fill={[blue,violet,pink][n]} />)}
    </g>;
    case "team": return <g>
      <Person x={32} y={30} color={blue} /><Person x={65} y={37} color={pink} />
    </g>;
    case "profile": return <Person color={pink} />;
    case "messages": return <g>
      <path d="M14 22h60q8 0 8 8v30q0 8-8 8H41L24 81V68H14q-5 0-5-6V30q0-8 5-8z" fill={blue} />
      {[30,47,64].map(x => <circle key={x} cx={x} cy="45" r="4" fill={paper} stroke="none" />)}
    </g>;
    case "links": return <g fill="none" strokeWidth="7">
      <path d="M40 58l-7 7a12 12 0 0 1-17-17l14-14a12 12 0 0 1 17 0" stroke={blue} />
      <path d="M56 38l7-7a12 12 0 0 1 17 17L66 62a12 12 0 0 1-17 0M34 62l28-28" stroke={pink} />
    </g>;
    case "announcements": return <g>
      <path d="M19 36l51-18v50L19 51z" fill={blue} />
      <path d="M70 17h9v52h-9zM20 51l7 24h14l-8-20z" fill={pink} />
      <rect x="12" y="35" width="13" height="18" rx="4" fill={violet} />
    </g>;
    case "notifications": return <g>
      <path d="M20 65q8-8 8-23a20 20 0 0 1 40 0q0 15 8 23z" fill={blue} />
      <path d="M20 65h56v7H20z" fill={violet} />
      <circle cx="48" cy="78" r="6" fill={pink} />
      <circle cx="48" cy="19" r="5" fill={pink} />
    </g>;
    default: return <Document />;
  }
}

function TaskIllustration({ kind }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const paints = { paper:"var(--art-paper-base)", blue:"var(--blue)", violet:"var(--second)", pink:"var(--data)", green:"var(--good)" };
  const style = Object.fromEntries(Object.keys(paints).map(name=>[`--art-${name}`,`url(#${id}-${name})`]));
  return <svg className="task-illustration" viewBox="0 0 96 96" aria-hidden="true" focusable="false"
    style={style} fill="none" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <defs>{Object.entries(paints).map(([name,color])=><linearGradient key={name} id={`${id}-${name}`} x1="0" y1="0" x2="1" y2="1">
      <stop stopColor="var(--art-highlight)" />
      <stop offset=".34" stopColor={color} />
      <stop offset="1" stopColor={`color-mix(in srgb, ${color} 72%, var(--shade))`} />
    </linearGradient>)}</defs>
    <Artwork kind={kind} />
  </svg>;
}

// --- TeamPerformance.jsx ---

function TeamPerformance({ data, memberHistory }) {
  return <MemberDirectory data={data} memberHistory={memberHistory} />;
}

// --- three.jsx ---

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Card that leans towards the pointer in real CSS 3D.
function Tilt({ as: Tag = "article", className = "", strength = 5, children, ...rest }) {
  const ref = useRef(null);
  const move = (e) => {
    if (e.pointerType !== "mouse" || reduced()) return;
    const box = ref.current.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    const s = ref.current.style;
    s.setProperty("--ry", `${x * strength * 2}deg`);
    s.setProperty("--rx", `${-y * strength * 2}deg`);
    s.setProperty("--mx", x);
    s.setProperty("--my", y);
  };
  const leave = () =>
    ["--rx", "--ry", "--mx", "--my"].forEach((k) => ref.current.style.removeProperty(k));
  return (
    <Tag ref={ref} className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave} {...rest}>
      {children}
    </Tag>
  );
}

function CountUp({ value }) {
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (reduced()) {
      last.current = value;
      setShown(value);
      return undefined;
    }
    const from = last.current;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min(Math.max((now - start) / 750, 0), 1);
      last.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      setShown(last.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

// Two ribbons with depth: total checklist items and approved items per phase.
function RibbonChart({ phases }) {
  const [active, setActive] = useState(null);
  if (!phases.length) return <p className="muted">No phases yet.</p>;

  const max = Math.max(1, ...phases.map((p) => p.total));
  const x = (i) => (phases.length === 1 ? 320 : 40 + (i * 550) / (phases.length - 1));
  const y = (v) => 212 - (v / max) * 160;
  const DX = 16;
  const DY = -13;

  const curve = (pts) => pts.slice(1).map((p, i) => {
    const mid = (pts[i][0] + p[0]) / 2;
    return `C${mid},${pts[i][1]} ${mid},${p[1]} ${p[0]},${p[1]}`;
  }).join(" ");
  const shapes = (key) => {
    const front = phases.map((p, i) => [x(i), y(p[key])]);
    const back = front.map(([a, b]) => [a + DX, b + DY]).reverse();
    const line = `M${front[0].join(",")} ${curve(front)}`;
    return { line, ribbon: `${line} L${back[0].join(",")} ${curve(back)} Z` };
  };
  const total = shapes("total");
  const done = shapes("done");
  const now = phases[active];

  return (
    <>
      <p className="readout" aria-live="polite">
        {now
          ? `${now.project}, ${now.name}: ${now.done} of ${now.total} approved`
          : "Hover over or focus a phase for details"}
      </p>
      <div className="chart-scroll"><svg className="ribbon-chart" viewBox="0 0 640 262" role="group" aria-label="Checklist items by phase">
        {[0, 0.5, 1].map((n) => (
          <path key={n} className="rule" d={`M40,${y(max * n)} l${DX},${DY} H${590 + DX}`} />
        ))}
        {phases.map((p, i) => (
          <path key={p.id} className="rule" d={`M${x(i)},212 l${DX},${DY} V${52 + DY}`} />
        ))}
        <path className="ribbon total" d={total.ribbon} />
        <path className="edge total" pathLength="1" d={total.line} />
        <path className="ribbon done" d={done.ribbon} />
        <path className="edge done" pathLength="1" d={done.line} />
        {phases.map((p, i) => (
          <g
            key={p.id} tabIndex="0" role="img"
            aria-label={`${p.name}: ${p.done} of ${p.total} approved`}
            onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(i)} onBlur={() => setActive(null)}
          >
            <rect className="hit" x={x(i) - 36} y="30" width="72" height="215" />
            <circle className="ball total" cx={x(i)} cy={y(p.total)} r="5" />
            <circle className="ball done" cx={x(i)} cy={y(p.done)} r={active === i ? 9 : 6} />
            <text x={x(i)} y="240">{p.name}</text>
          </g>
        ))}
      </svg></div>
      <div className="legend"><span>Approved items</span><span>Total items</span></div>
    </>
  );
}

// 49-tick completion dial, extruded and laid back in 3D.
function Dial({ value }) {
  const ticks = Array.from({ length: 49 }, (_, i) => i);
  return (
    <div className="dial" role="img" aria-label={`${value}% of checklist items approved`}>
      {[0, 1, 2, 3].map((layer) => (
        <svg key={layer} className={layer === 3 ? "top" : ""} style={{ "--layer": layer }} viewBox="0 0 220 220">
          {ticks.map((i) => (
            <line
              key={i} x1="110" y1="14" x2="110" y2="36"
              className={((i + 1) / 49) * 100 <= value ? "on" : ""}
              transform={`rotate(${-135 + i * 5.625} 110 110)`}
            />
          ))}
        </svg>
      ))}
      <strong><CountUp value={value} />%</strong>
    </div>
  );
}

// Solid 3D columns. Each one is a button.
function Columns({ values, colors, onOpen }) {
  const max = Math.max(1, ...Object.values(values));
  return (
    <div className="columns">
      {Object.entries(values).map(([name, value], i) => (
        <button type="button" key={name} onClick={() => onOpen(name)} aria-label={`${name}: ${value}`}>
          <b><CountUp value={value} /></b>
          <span className="column-space">
            <i
              className="cuboid"
              style={{ "--c": colors[i], height: `${Math.max(3, (value / max) * 100)}%`, animationDelay: `${i * 90}ms` }}
            />
          </span>
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}

// Glossy cylinder progress bar.
function Rod({ name, value, note }) {
  return (
    <div className="rod">
      <div><span>{name}<small>{note}</small></span><b>{value}%</b></div>
      <i role="progressbar" aria-label={name} aria-valuenow={value} aria-valuemin="0" aria-valuemax="100">
        <em style={{ width: `${value}%` }} />
      </i>
    </div>
  );
}

// --- WorkflowCharts.jsx ---

function BarGraph({ title, rows, unit = "" }) {
  const max = unit === "%" ? 100 : Math.max(1, ...rows.map((r) => r.value));
  return <section className="workflow-graph">
    <h2>{title}</h2>
    {rows.length ? <div className="workflow-bars">{rows.map((row) => <div className="workflow-bar-row" key={row.label}>
      <span>{row.label}</span><div className="workflow-bar-track"><i style={{ width: `${row.value / max * 100}%` }} /></div>
      <b>{row.value}{unit}</b>
    </div>)}</div> : <p className="muted">No records yet.</p>}
  </section>;
}

function BulletGraph({ tasks, type }) {
  const completed = tasks.filter((t) => t.status === "Completed").length;
  const active = tasks.filter((t) => t.status === "In Progress").length;
  const remaining = tasks.length - completed - active;
  const percent = tasks.length ? Math.round(completed / tasks.length * 100) : 0;
  return <section className={`workflow-graph task-progress-graph ${type ?? ""}`}>
    <div className="task-progress-heading"><h2>Task progress</h2><strong>{percent}%</strong></div>
    <div className={`task-progress-track${percent ? " has-progress" : ""}`} style={{ "--progress": `${percent}%` }}
      role="progressbar" aria-label="Task completion"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
      aria-valuetext={`${completed} of ${tasks.length} tasks completed`}>
      <i style={{ width: `${percent}%` }} />
    </div>
    <div className="deadline-keys task-progress-keys">
      <span className="completed">Completed · {completed}</span><span className="active">In progress · {active}</span>
      <span className="remaining">Remaining · {remaining}</span>
    </div>
  </section>;
}

function DeadlineGraph({ deadlines, formatDate }) {
  const bars = deadlineBars(deadlines);
  return <section className="workflow-graph">
    <h2>Deadline priorities</h2>
    {bars.length ? <>
      <div className="deadline-bars">{["High", "Medium", "Low"].map((priority) => {
        const rows = bars.filter((d) => d.priority === priority);
        if (!rows.length) return null;
        return <div className={`deadline-bar-group ${priority.toLowerCase()}`} key={priority}>
          <h3>{priority} priority</h3>
          {rows.map((d) => <div className="deadline-bar-row" key={d.id}>
            <div className="deadline-bar-label"><b>{d.title}</b><span>{formatDate(d.date)}</span></div>
            <div className="deadline-bar-track" aria-hidden="true"><i style={{ width: `${d.level / 3 * 100}%` }} /></div>
            {d.estimated && <small>Based on due date</small>}
          </div>)}
        </div>;
      })}</div>
      <p className="deadline-note">When priority is unset, dates within 3 days are high, within 7 days medium, and later dates low.</p>
    </> : <p className="muted">No upcoming deadlines.</p>}
  </section>;
}

// --- WorkspacePages.jsx ---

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

function WorkspaceEditor({ title, fields, initial, onClose, onSave, children }) {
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

function TaskAssignmentForm({ project, phases, members, onSave, loading, workspaceError, openRequest }) {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!openRequest) return undefined;
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      panel.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      panel.querySelector('input[name="title"]')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [openRequest]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const teamMembers = members.filter(m => m.role === "TEAM_MEMBER");
  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true); setError(""); setSaved(false);
    try {
      await onSave(values);
      form.reset(); setSaved(true);
    } catch (e) { setError(e.message || "Could not assign the task."); }
    finally { setBusy(false); }
  }
  return <section ref={panelRef} className="work-panel task-assignment-panel">
    <h2>Assign a new task</h2>
    <p className="muted">Create a task directly for an individual Team Member. A Technical Lead task is optional.</p>
    <form onSubmit={submit}>
      <label className="form-field"><span>Task title</span><input name="title" required maxLength={160} placeholder="Enter task title" /></label>
      <label className="form-field"><span>Instructions</span><textarea name="description" maxLength={2000} rows={3} /></label>
      <label className="form-field"><span>Project phase</span><select name="phaseId" defaultValue="" required>
        <option value="">Select a phase</option>{phases.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>
      <label className="form-field"><span>Team Member</span><select name="memberId" defaultValue="" required>
        <option value="">Select a Team Member</option>{teamMembers.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select></label>
      <div className="actions">
        <label className="form-field"><span>Priority</span><select name="priority" defaultValue="Medium">
          {["Low", "Medium", "High", "Urgent"].map(p => <option key={p}>{p}</option>)}
        </select></label>
        <label className="form-field"><span>Deadline</span><input name="deadline" type="date" required /></label>
      </div>
      {!project && <p className="muted">{loading ? "Loading assigned project…" : workspaceError || "Ask the Project Lead to assign you a project."}</p>}
      {project && (!phases.length || !teamMembers.length) && <p className="muted">Create a phase and have the Project Lead assign a Team Member before saving.</p>}
      {error && <p role="alert">{error}</p>}{saved && <p role="status">Task assigned.</p>}
      <button className="key primary" type="submit" disabled={busy || !project || !phases.length || !teamMembers.length}>
        {busy ? "Assigning…" : "Assign task"}</button>
    </form>
  </section>;
}

function WorkspacePages({ page, data, memberHistory, onDataChange, onReview, onGo, initialWorkspace, onAction, capabilities, projectOptions: assignedProjectOptions = [], onProjectSelect, workspaceLoading, workspaceError, onRetry }) {
  const projectId = initialWorkspace?.projectId ?? "";
  const [tab, setTab] = useState(initialWorkspace?.tab ?? "overview");
  const [editor, setEditor] = useState(null);
  const [filter, setFilter] = useState("");
  const [taskType, setTaskType] = useState(initialWorkspace?.taskType ?? "received");
  const [assignmentRequest, setAssignmentRequest] = useState(0);
  const openAssignment = () => {
    setTaskType("assigned");
    setAssignmentRequest(n => n + 1);
  };
  const [submissionType, setSubmissionType] = useState("INDIVIDUAL");
  const [selectedPhaseId, setSelectedPhaseId] = useState(initialWorkspace?.phaseId ?? "");
  const [draftId, setDraftId] = useState("");
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [profileError, setProfileError] = useState("");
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
    if (onAction) {
      setProfileError("");
      const saveImage = async (profileImage) => {
        try { await onAction("profile", { profileImage }); }
        catch (error) { setProfileError(error.message || "Could not update the profile photo."); }
      };
      if (file === null) { void saveImage(null); return; }
      if (!file) return;
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 2000000) {
        setProfileError("Choose a PNG, JPEG or WebP image under 2 MB."); return;
      }
      const reader = new FileReader();
      reader.onload = () => { void saveImage(reader.result); };
      reader.onerror = () => setProfileError("Could not read the profile photo.");
      reader.readAsDataURL(file);
      return;
    }
    if (file === null) { update((old) => ({ ...old, user: { ...old.user, profileImage: "" } })); return; }
    if (!file?.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => update((old) => ({ ...old, user: { ...old.user, profileImage: reader.result } }));
    reader.readAsDataURL(file);
  };
  const openEditor = (kind, initial = {}, fields = []) => {
    if (onAction && !["phase", "checklist", "task", "review", "meeting", "profile"].includes(kind)) { onAction("unavailable"); return; }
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
  const taskFields = [field("memberId", "Team member", "select", { options: options(scoped.members.filter(m => m.role === "TEAM_MEMBER")), required: true }),
  field("priority", "Priority", "select", { options: ["Low", "Medium", "High", "Urgent"].map((v) => ({ value: v, label: v })), required: true }),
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
  const startTask = (task) => openEditor("task", { parentTaskId: task.taskId, phaseId: task.phaseId,
    title: task.title, description: task.description, deadline: String(task.deadline || "").slice(0, 10),
    priority: ({ LOW: "Low", MEDIUM: "Medium", HIGH: "High", URGENT: "Urgent" })[task.priority] || "Medium" }, taskFields);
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
      if (kind === "task") setTaskType("assigned");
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
          projectAvailable={false} workspaceError={workspaceError} workspaceLoading={workspaceLoading} onRetry={onRetry} /></> : requireProject();
        const drafts = onAction ? [] : sortedPhases.filter((p) => !p.reviewStatus || p.reviewStatus === "Draft");
        const draft = drafts.find((p) => p.id === draftId);
        return <>
          <Heading title="Phases" showTitle={current !== page} action="Create Phase" onAction={() => startPhase()} />
          <PhaseDraftAssistant projectName={project.name} onDrafts={addDrafts} onAction={onAction} />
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
        {["received", "assigned"].filter((type) => taskType === "all" || taskType === type).map((type) =>
          <section className="task-cards" key={type}>
            {type === "received" && <p className="muted">Tasks sent by the Technical Lead can be assigned to a Team Member here.</p>}
            <BulletGraph type={type} tasks={scoped.tasks.filter((t) => type === "assigned" ? t.delegated : !t.delegated)} />
            {onAction && type === "assigned" && <TaskAssignmentForm key={projectId || "none"}
              project={project} phases={sortedPhases} members={scoped.members} loading={workspaceLoading} workspaceError={workspaceError} openRequest={assignmentRequest}
              onSave={values => onAction("task", values, {})} />}
            {list(scoped.tasks.filter((t) => type === "assigned" ? t.delegated : !t.delegated), (t) => type === "assigned" ?
              <details><summary><b>{t.title}</b> · {t.status}</summary>
                <p>Assigned to · {t.memberId ? nameOf(data.members, t.memberId) : "Unassigned"}</p>
                <p>Phase · {nameOf(scoped.phases, t.phaseId)}</p><p>Deadline · {dateLabel(t.deadline)}</p>
                {t.priority && <p>Priority · {t.priority}</p>}{t.instructions && <p>{t.instructions}</p>}
              </details> : <>
              <div className="row-heading"><b>{t.title}</b><span className="status-badge">{t.status}</span></div>
              <p>Deadline · {dateLabel(t.deadline)}</p>
              {t.priority && <p>Priority · {t.priority}</p>}
              {t.delegated && t.memberId && <p>Assigned to · {nameOf(data.members, t.memberId)}</p>}
              {!t.delegated && t.assignedBy && <p>Received from · {t.assignedBy}</p>}
              {t.instructions && <p>{t.instructions}</p>}
              {t.delegated && <small>Phase · {nameOf(scoped.phases, t.phaseId)}</small>}
              {!t.delegated && <button type="button" className="key primary" disabled={!scoped.members.some(m => m.role === "TEAM_MEMBER")} onClick={() => startTask(t)}>Assign to member</button>}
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
          field("title", "Meeting title", "text", { required: true }),
          field("date", "Preferred date", "date", { required: true }),
          field("startTime", "Start time", "time", { required: true }),
          field("endTime", "End time", "time", { required: true }),
          field("venue", "Venue or meeting link", "text", { required: true }),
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
          {profileError && <p role="alert">{profileError}</p>}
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
  const taskChoices = <div className="section-cards" aria-label="Task categories">
    {[["received", "Received Tasks"], ["assigned", "Assigned Tasks"]].map(([id, label]) =>
      <button key={id} type="button" className={`section-choice task-choice ${id}`} aria-current={taskType === id ? "page" : undefined}
        onClick={() => id === "assigned" ? openAssignment() : setTaskType(id)}>
        <span className="task-choice-icon" aria-hidden="true"><TaskIllustration kind={id} /></span>
        <span className="task-choice-copy"><strong>{label}</strong>
          <span>{scoped.tasks.filter((t) => id === "assigned" ? t.delegated : !t.delegated).length} tasks</span>
        </span>
        <ChevronRight className="task-choice-arrow" size={19} aria-hidden="true" />
      </button>)}
  </div>;
  return (
    <div className={page === "tasks" ? "workspace-page task-workspace-page" : "workspace-page"}>
      {page === "tasks" && <SectionBanner title="Tasks" onAssignTask={onAction ? openAssignment : undefined}>{taskChoices}</SectionBanner>}
      {onAction && ["phases", "checklists", "tasks", "meetings"].includes(page) && assignedProjectOptions.length > 1 && <label className="form-field">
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
      {editor && !["individual-upload", "overall-upload"].includes(editor.kind) && <WorkspaceEditor key={editor.kind} title={editor.kind === "task" ? "Assign Task" : editor.kind === "announcement" ? "Publish announcement" : editor.kind === "review" ? `${editor.initial.nextStatus} review` : `${editor.initial.id ? "Edit" : "Create"} ${editor.kind}`}
        fields={editor.fields} initial={editor.initial} onClose={closeEditor} onSave={save} />}
    </div>
  );
}

// --- PageArt.jsx ---

const Art = ({ src, still, alt }) => (
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcSet={still} />
    <img src={src} alt={alt} draggable="false" />
  </picture>
);

function TeamArt() {
  const [playing, setPlaying] = useState(true);
  return <div className="nx-fit">
    <Art src={playing ? team : teamStill} still={teamStill} alt="Team meeting around a table" />
    <button type="button" className="team-meeting-toggle" onClick={() => setPlaying(!playing)}
      aria-label={playing ? "Pause team meeting animation" : "Play team meeting animation"}
      title={playing ? "Pause animation" : "Play animation"}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d={playing ? "M5 3h2v10H5zm4 0h2v10H9z" : "M5 3l8 5-8 5z"} />
      </svg>
    </button>
  </div>;
}

const ChecklistArt = () => (
  <div className="nx-fit"><Art src={pageChecklist} still={checklistStill} alt="Student working through a checklist" /></div>
);

const PhasesArt = () => (
  <div className="nx-fit"><div className="nx-phases">
    {[1, 2, 3, 4].map((number) => (
      <div className="nx-cube" key={number}>
        <div className="nx-spin">
          <span className="f">Phase {number}</span>
          <span className="r" /><span className="l" /><span className="t" />
        </div>
      </div>
    ))}
    <Art src={phaseArtImage} still={phasesStill} alt="Student presenting project phases" />
  </div></div>
);

const SubmissionsArt = () => (
  <div className="nx-fit"><Art src={submissions} still={submissionsStill} alt="Submission being reviewed" /></div>
);

// --- TaskCinematicHero.jsx ---

const taskArtwork = { scene, desk, plant, cup, progress, chart, checklist: taskChecklistAsset, bell, profile };
// Bring the separate objects a little closer to the character.
const towardGirl = { plant: 28, cup: 20, progress: 26, checklist: 20, chart: -22, bell: -20, profile: -24 };
const position = ({ x, y, width, height }, offset = 0) => ({
  left: `${(x + offset) / layers.width * 100}%`, top: `${y / layers.height * 100}%`,
  width: `${width / layers.width * 100}%`, height: `${height / layers.height * 100}%`,
});

function ArtworkLayer({ name }) {
  const layer = layers.layers[name];
  return <div className={`task-cinematic-layer cinematic-${name}`} style={position(layer, towardGirl[name])}>
    <div className="task-cinematic-motion">
      {name === "plant" ? <>
        <img className="plant-pot" src={taskArtwork[name]} alt="" draggable="false" />
        <img className="plant-leaves" src={taskArtwork[name]} alt="" draggable="false" />
      </> : <img src={taskArtwork[name]} alt="" draggable="false" />}
      {name === "chart" && <svg className="chart-glow" viewBox={`${layer.x} ${layer.y} ${layer.width} ${layer.height}`}>
        <path d="M 911 322 C 938 286 947 292 966 308 S 1001 263 1022 278 S 1053 323 1076 290 S 1100 258 1112 254" />
      </svg>}
    </div>
  </div>;
}

function TaskCinematicHero() {
  const root = useRef(null), face = useRef(null);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  useEffect(() => {
    let disposed = false, stop = () => {};
    const image = new Image();
    image.onload = () => {
      if (disposed) return;
      let render = () => {};
      try { render = createTaskFaceRenderer(face.current, image, layers.layers.scene); }
      catch { /* Keep the original face visible if canvas is unavailable. */ }
      stop = mountTaskCinematic(root.current, render);
    };
    image.onerror = () => { if (!disposed) stop = mountTaskCinematic(root.current, () => {}); };
    image.src = scene;
    return () => { disposed = true; stop(); image.onload = null; image.onerror = null; };
  }, []);

  return <div className="task-cinematic" ref={root} aria-hidden="true">
    <div className="task-cinematic-subject">
      <ArtworkLayer name="scene" />
      <canvas ref={face} className="task-face-patch" width="300" height="327" style={position(taskFacePatch)} />
    </div>
    <ArtworkLayer name="desk" />
    <svg className="task-laptop-reflection" viewBox={`0 0 ${layers.width} ${layers.height}`}>
      <defs>
        <clipPath id={`laptop-${id}`}><path d="M 757 770 L 1180 763 Q 1193 765 1188 782 L 1102 1058 Q 1099 1073 1080 1076 L 679 1094 Q 664 1094 667 1080 L 740 795 Q 747 773 757 770 Z" /></clipPath>
        <linearGradient id={`shine-${id}`}><stop offset="0" stopColor="white" stopOpacity="0" />
          <stop offset=".5" stopColor="white" stopOpacity=".15" /><stop offset="1" stopColor="white" stopOpacity="0" /></linearGradient>
      </defs>
      <g clipPath={`url(#laptop-${id})`}><rect className="reflection-sweep" x="550" y="690" width="200" height="480" fill={`url(#shine-${id})`} /></g>
    </svg>
    {["plant", "cup", "progress", "chart", "checklist", "bell", "profile"].map(name => <ArtworkLayer key={name} name={name} />)}
  </div>;
}
