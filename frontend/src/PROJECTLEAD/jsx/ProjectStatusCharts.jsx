import '../css/ProjectStatusCharts.css';

// Uses the same live project counts as the dashboard; no fabricated history.
export default function ProjectStatusCharts({ total, active, completed }) {
  const other = Math.max(0, total - active - completed);
  const pct = n => total ? 100 * n / total : 0;
  const a = pct(active), c = pct(completed);
  return <section className="pl-charts" aria-label="Project status analytics">
    <article className="pl-chart-card"><h3>Project status</h3>
      <div className="pl-chart-donut" style={{background:`conic-gradient(var(--chart-active) 0% ${a}%, var(--chart-complete) ${a}% ${a+c}%, var(--chart-other) ${a+c}% 100%)`}} role="img" aria-label={`${total} total, ${active} active, ${completed} completed, ${other} other`}><div><strong>{total}</strong><small>Total</small></div></div>
      <div className="pl-chart-legend"><span>● Active <b>{active}</b></span><span>● Completed <b>{completed}</b></span><span>● Other <b>{other}</b></span></div>
    </article>
    <article className="pl-chart-card"><h3>Project distribution</h3><div className="pl-chart-bars">
      {[['Active',active,'active'],['Completed',completed,'complete'],['Other',other,'other']].map(([label,n,kind])=><div key={label}><div className="pl-chart-bar-label"><span>{label}</span><b>{n} · {Math.round(pct(n))}%</b></div><div className="pl-chart-track"><i className={`pl-chart-fill ${kind}`} style={{width:`${pct(n)}%`}}/></div></div>)}
    </div></article>
  </section>;
}
