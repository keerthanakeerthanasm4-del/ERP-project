import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Home, FolderKanban, ListChecks, Users, FileCheck2, Ellipsis, Search, Bell,
  ChevronDown, Moon, Sun, Palette, ArrowUpRight, CalendarDays, Layers, Clock3,
  CheckCircle2, ClipboardList, Activity, Plus, Sparkles, X, ArrowUp, ArrowDown,
  Trash2, Send, ChevronLeft, CircleAlert, ChartNoAxesCombined,
  Link as LinkIcon, MessageSquare, UserRound, FileText, Video, Flag
} from "lucide-react";
import NexusMark from "./NexusMark.jsx";
import artwork from "./assets/dashboard-art.png";
import "./TeamLeadDashboard.css";
import WorkspaceDashboard from "./dashboard/TeamLeadDashboard.jsx";
import WorkspacePages from "./dashboard/WorkspacePages.jsx";
import { teamLeadWorkspaceRecords } from "./data/workspaceRecords.js";
import { useTeamLeadProjects, saveTeamLeadPhase, generateTeamLeadSuggestions, assignTeamLeadTasks, reviewTeamLeadSubmission, getToken } from "./data/teamLeadApi.js";
import { API_URL } from "../api.js";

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
      if(kind === "suggest-phases") {
        return generateTeamLeadSuggestions({ kind: "phases", projectName: values.projectName,
          category: values.category || "", context: values.context || "" });
      }
      if(kind === "suggest-checklist") {
        const phase = list(selected?.phases).find(p => String(p.phase_id) === String(values.phaseId));
        if(!selected || !phase) throw new Error("Select an assigned project phase first.");
        return generateTeamLeadSuggestions({ kind: "checklist", projectName: selected.project_name,
          phaseName: phase.phase_name, context: values.context || "" });
      }
      if(kind === "checklists") {
        if(!selected) throw new Error("Select an assigned project first.");
        const result = await fetch(`${API_URL}/api/team-lead/projects/${encodeURIComponent(selected.project_id)}/phases/${values.phaseId}/checklist-items`, {
          method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
          body: JSON.stringify({ items: values.items, memberId: values.memberId }),
        });
        const body = await result.json();
        if(!result.ok) throw new Error(body.message || "Unable to save checklist work.");
        retry();
        return body;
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
        onProjectSelect={id=>{const p=projects.find(p=>String(p.project_id)===id);if(p){setProjectId(p.project_id);navigate("Home")}}} />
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
