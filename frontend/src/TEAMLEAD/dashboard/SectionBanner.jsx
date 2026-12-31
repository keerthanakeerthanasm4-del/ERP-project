import girl from "../assets/girl.webp";
import TaskIllustration from "./TaskIllustration.jsx";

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

export default function SectionBanner({ title }) {
  const primary = sectionArt[title] ?? "target";
  return <section className={`section-banner illustrated-banner${title === "Tasks" ? " task-banner" : ""}`}>
    <div className="section-banner-copy">
      <div className="illustrated-composition">
        <BannerArt kind={primary} />
        <GlitterTitle title={title} />
      </div>
    </div>
    <div className="banner-sparkles" aria-hidden="true">
      {bannerStars.map(([x,y],i)=><i key={i} className="task-sparkle" style={{
        "--star-x":`${x}%`, "--star-y":`${y}%`, "--star-delay":`${-(i%8)*.39}s`,
        "--star-size":`${i%4===0?7:i%4===1?5:3}px`,
      }} />)}
    </div>
    <div className="stage" aria-hidden="true">
      <div className="ring" /><div className="ring two" /><div className="plinth" />
      <img src={girl} alt="" />
    </div>
  </section>;
}
