import { useEffect, useRef, useState } from "react";
import { PhaseCube } from "./Charts.jsx";

export function ChecklistAssistant({ phases, members = [], onAction, phaseId, setPhaseId, capabilities }) {
  const selected=phases.find(phase=>String(phase.id)===phaseId);
  return <section className="phase-draft-assistant">
    <h2>Checklist planning</h2>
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

function ConnectedPhaseAssistant({ projectName, onAction, suggestionsAvailable = true, projectAvailable = true, workspaceError, workspaceLoading, onRetry }) {
  const [name,setName]=useState(projectName || "");
  const [category,setCategory]=useState("");
  const [context,setContext]=useState("");
  const [manual,setManual]=useState([{title:"",deadline:""}]);
  const [suggestions,setSuggestions]=useState([]);
  const [status,setStatus]=useState("idle");
  const [aiError,setAiError]=useState("");
  const [saveError,setSaveError]=useState("");
  const [saving,setSaving]=useState(false);
  const [saved,setSaved]=useState(false);
  const [revision,setRevision]=useState(0);
  const [messages,setMessages]=useState([]);
  const conversation=useRef([]);
  const followup=useRef(null);
  const actionRef=useRef(onAction);
  const requestId=useRef(0);
  actionRef.current=onAction;

  useEffect(()=>{
    if(!suggestionsAvailable) return;
    const id=++requestId.current;
    const prompt=followup.current;
    followup.current=null;
    const history=prompt ? conversation.current : [];
    if(!prompt) {conversation.current=[];setMessages([]);setSuggestions([]);}
    setAiError("");
    if(name.trim().length<3) {setStatus("idle");return;}
    const userText=prompt?.text || `Suggest phases for ${name.trim()}.`;
    conversation.current=[...history,{role:"You",text:userText}];
    setMessages(conversation.current);
    setStatus("waiting");
    const timer=setTimeout(async()=>{
      setStatus("thinking");
      try {
        const rows=await actionRef.current("suggest-phases",{
          projectName:name.trim(),category,
          context:prompt ? [...history.slice(-6).map(m=>m.text),
            prompt.phases.length && `Current phases: ${prompt.phases.join(", ")}`,prompt.text].filter(Boolean).join("\n") : ""
        });
        if(id!==requestId.current) return;
        setSuggestions(rows.map(row=>({title:row.name,description:row.description,deadline:""})));
        conversation.current=[...conversation.current,{role:"AI",text:"Here are the suggested phases. You can edit them or ask me to revise the plan."}];
        setMessages(conversation.current);
        setStatus("ready");
      } catch(error) {
        if(id!==requestId.current) return;
        setAiError(error.message || "AI suggestions are unavailable.");
        setStatus("error");
      }
    },800);
    return ()=>{clearTimeout(timer);requestId.current++;};
  },[name,category,projectName,revision,suggestionsAvailable]);

  const sendMessage=event=>{
    event.preventDefault();
    const text=context.trim();
    if(!text || name.trim().length<3 || ["waiting","thinking"].includes(status)) return;
    followup.current={text,phases:suggestions.map(row=>row.title)};
    setContext("");
    setRevision(n=>n+1);
  };

  const changeManual=(index,patch)=>setManual(rows=>rows.map((row,i)=>i===index?{...row,...patch}:row));
  const changeSuggestion=(index,title)=>setSuggestions(rows=>rows.map((row,i)=>i===index?{...row,title}:row));
  const addSuggestion=(row,index)=>{
    if(!row.title.trim()) return;
    setManual(old=>[...old.filter(item=>item.title.trim()),{...row}]);
    setSuggestions(old=>old.filter((_,i)=>i!==index));
    setSaved(false);
  };
  const save=async()=>{
    if(!projectAvailable) {setSaveError("An assigned ERP project is required to save these phases.");return;}
    const items=manual.filter(row=>row.title.trim());
    if(!items.length) {setSaveError("Enter at least one phase name.");return;}
    setSaving(true);setSaveError("");setSaved(false);
    try {
      await onAction("phases",{items});
      setManual([{title:"",deadline:""}]);setSaved(true);
    } catch(error) {setSaveError(error.message || "Could not save phases.");}
    finally {setSaving(false);}
  };

  return <section className="phase-draft-assistant">
    <h2>Phase planning</h2>
    <p className="muted">{projectAvailable && projectName ? "Saving to " + projectName : "Prepare phase drafts here. ERP saving requires an assigned project."}</p>
    {!projectAvailable && <div className="work-panel" role="status">
      <b>{workspaceLoading ? "Loading assigned projects…" : "No assigned project is loaded"}</b>
      <p className="muted">{workspaceError || "Ask the Project Lead to create and assign a project to this Team Lead account."}</p>
      {!workspaceLoading && <button type="button" className="key" onClick={onRetry}>Refresh projects</button>}
    </div>}
    <div className="phase-planner-columns">
      <section className="work-panel">
        <h3>Manual phase entry</h3>
        <p className="muted">Enter phases or add suggestions from the AI panel.</p>
        {manual.map((row,index)=><div className="form-field" key={index}>
          <label><span>Phase {index+1}</span><input value={row.title} onChange={e=>changeManual(index,{title:e.target.value})} placeholder="Phase name"/></label>
          <label><span>Deadline</span><input type="date" value={row.deadline} onChange={e=>changeManual(index,{deadline:e.target.value})}/></label>
          <button type="button" className="key" onClick={()=>setManual(old=>old.filter((_,i)=>i!==index))}>Remove</button>
        </div>)}
        <div className="actions">
          <button type="button" className="key" onClick={()=>{setManual(old=>[...old,{title:"",deadline:""}]);setSaved(false);}}>Add phase</button>
          <button type="button" className="key primary" disabled={saving || !projectAvailable} onClick={save}>{saving?"Saving…":"Save phases to ERP"}</button>
        </div>
        {saveError && <p role="alert">{saveError}</p>}
        {saved && <p role="status">Phases saved.</p>}
      </section>
      <section className="work-panel">
        <h3>AI phase suggestions</h3>
        {!suggestionsAvailable ? <p className="muted">AI phase suggestions are unavailable in the current VP API. You can enter phases manually.</p> : <>
        <label className="form-field"><span>Project name</span><input value={name} onChange={e=>setName(e.target.value)} placeholder="Enter project name"/></label>
        <label className="form-field"><span>Category</span><select value={category} onChange={e=>setCategory(e.target.value)}>
          <option value="">Choose a category (optional)</option>
          {["Software development","Research","Design","Business","Education","Other"].map(value=><option key={value}>{value}</option>)}
        </select></label>
        {!projectAvailable && <p className="muted">Enter a project name to generate draft suggestions. Saving requires an assigned ERP project.</p>}
        <div className="phase-chat-history" aria-live="polite" aria-label="Phase planning conversation">
          {messages.map((message,index)=><div key={index} className={message.role==="You"?"phase-chat-user":"phase-chat-assistant"}>
            <b>{message.role}</b><p>{message.text}</p>
          </div>)}
        </div>
        {status==="waiting" && <p role="status">Preparing your request…</p>}
        {status==="thinking" && <p role="status">AI is generating phase suggestions…</p>}
        {aiError && <p role="alert">{aiError}</p>}
        {status==="ready" && !suggestions.length && <p role="status">All suggestions have been added or removed.</p>}
        {suggestions.length > 1 && <button type="button" className="key" onClick={()=>{
          setManual(old=>[...old.filter(row=>row.title.trim()), ...suggestions.filter(row=>row.title.trim())]);
          setSuggestions([]);setSaved(false);
        }}>Add all phases to manual entry</button>}
        {suggestions.map((row,index)=><div className="form-field" key={index}>
          <div className="phase-cube-preview"><PhaseCube name={row.title} number={index+1} value={0}/></div>
          <label><span>Suggested phase {index+1}</span><input value={row.title} onChange={e=>changeSuggestion(index,e.target.value)}/></label>
          {row.description && <p className="muted">{row.description}</p>}
          <button type="button" className="key" onClick={()=>addSuggestion(row,index)}>Add to manual entry</button>
        </div>)}
        <form className="phase-chat-composer" onSubmit={sendMessage}>
          <label className="form-field"><span>Message the AI</span><textarea value={context} onChange={e=>setContext(e.target.value)} rows={3}
            placeholder="Ask for changes, for example: split development into two phases."
            maxLength={2000} onKeyDown={e=>{if(e.key==="Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();e.currentTarget.form?.requestSubmit();
            }}}/></label>
          <button type="submit" className="key primary" disabled={name.trim().length<3 || !context.trim() || ["waiting","thinking"].includes(status)}>Send message</button>
          <small className="muted">Enter to send · Shift + Enter for a new line</small>
        </form>
        {status==="error" && <button type="button" className="key" onClick={()=>{followup.current={text:"Retry the previous phase request.",phases:suggestions.map(row=>row.title)};setRevision(n=>n+1);}}>Retry AI</button>}
        </>}
      </section>
    </div>
  </section>;
}

export default function PhaseDraftAssistant({ projectName, onDrafts, onAction, suggestionsAvailable, projectAvailable, workspaceError, workspaceLoading, onRetry }) {
  if(onAction) return <ConnectedPhaseAssistant projectName={projectName} onAction={onAction} suggestionsAvailable={suggestionsAvailable}
    projectAvailable={projectAvailable} workspaceError={workspaceError} workspaceLoading={workspaceLoading} onRetry={onRetry}/>;
  return <PreviewPhaseAssistant projectName={projectName} onDrafts={onDrafts}/>;
}

function PreviewPhaseAssistant({ projectName, onDrafts }) {
  const [brief, setBrief] = useState("");
  const [count, setCount] = useState("6");
  const [message, setMessage] = useState("");

  const generate = (event) => {
    event.preventDefault();
    setMessage("AI suggestions are unavailable while Team Lead is disconnected from the backend.");
  };

  return <details className="phase-draft-assistant">
    <summary>Draft phases with AI</summary>
    <form onSubmit={generate}>
      <p>Project · {projectName}</p>
      <label className="form-field"><span>Project requirements</span>
        <textarea value={brief} onChange={(e) => setBrief(e.target.value)} required rows={4} maxLength={12000}
          placeholder="Describe the project, its features and expected work." />
      </label>
      <label className="form-field"><span>Number of phases</span>
        <select value={count} onChange={(e) => setCount(e.target.value)}>
          {[4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <button type="submit" className="key primary">Generate drafts</button>
      {message && <p role="status">{message}</p>}
    </form>
  </details>;
}
