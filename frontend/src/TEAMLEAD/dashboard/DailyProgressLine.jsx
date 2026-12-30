import { useEffect, useRef, useState } from "react";
import { showDate } from "./derive.js";
import { localDay } from "./projectProgress.js";

const shortDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, {
  month: "short", day: "numeric", year: "2-digit",
});
const dayNumber = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;

export default function DailyProgressLine({ series, subject = "Project", caption = "Daily checklist submission snapshots.", unit = "submitted", recorded = false, emptyMessage = "No checklist data yet." }) {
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
