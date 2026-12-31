import { deadlineBars } from "./deadlinePriority.js";

export function BarGraph({ title, rows, unit = "" }) {
  const max = unit === "%" ? 100 : Math.max(1, ...rows.map((r) => r.value));
  return <section className="workflow-graph">
    <h2>{title}</h2>
    {rows.length ? <div className="workflow-bars">{rows.map((row) => <div className="workflow-bar-row" key={row.label}>
      <span>{row.label}</span><div className="workflow-bar-track"><i style={{ width: `${row.value / max * 100}%` }} /></div>
      <b>{row.value}{unit}</b>
    </div>)}</div> : <p className="muted">No records yet.</p>}
  </section>;
}

export function BulletGraph({ tasks, type }) {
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

export function DeadlineGraph({ deadlines, formatDate }) {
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
