import DailyProgressLine from "./DailyProgressLine.jsx";

export default function MemberPerformanceLine({ series = [], member }) {
  return <div className="member-performance-line">
    <h3>Individual work process</h3>
    <DailyProgressLine series={series} subject={member.name}
      caption="Daily submitted and completed work snapshots." unit="completed" />
  </div>;
}
