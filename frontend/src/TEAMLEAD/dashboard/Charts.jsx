import { useState } from "react";

const ticksFor = (max) => {
  const step = Math.max(1, Math.ceil(max / 4));
  return Array.from({ length: 5 }, (_, i) => i * step);
};

export function PhaseBoxes({ phases, onOpen, showEmpty = false, emptyMessage = "No phases yet." }) {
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

export function PhaseCube({ name, number, value, placeholder = false }) {
  return <span className="phase-cube-scene" aria-hidden="true"><span className="phase-cube">
    <span className="cube-face cube-front"><small>{placeholder ? "PREVIEW" : `PHASE ${String(number).padStart(2, "0")}`}</small><b>{name}</b>{!placeholder && <span>{value}%</span>}</span>
    <span className="cube-face cube-back" /><span className="cube-face cube-right" />
    <span className="cube-face cube-left" /><span className="cube-face cube-top" /><span className="cube-face cube-bottom" />
  </span></span>;
}

export function PhaseChart({ phases }) {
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

export function CompletionChart({ done, total, value }) {
  return (
    <div className="completion-chart" role="img" aria-label={`${done} of ${total} items submitted, ${value}%`}>
      <div className="donut" style={{ "--percentage": `${value}%` }}><strong>{value}%</strong></div>
      <p className="center muted">{done} of {total} items submitted</p>
    </div>
  );
}

export function TaskChart({ values, onOpen }) {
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
