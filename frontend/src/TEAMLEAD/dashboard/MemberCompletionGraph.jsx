export default function MemberCompletionGraph({ work, name }) {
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
