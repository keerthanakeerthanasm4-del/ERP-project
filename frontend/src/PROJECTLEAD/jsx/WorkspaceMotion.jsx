import '../css/WorkspaceMotion.css';

// Decorative only: one layer behind every Project Lead route.
export default function WorkspaceMotion() {
  return <div className="workspace-motion" aria-hidden="true">
    <div className="wm-mist"/><div className="wm-aurora"/><div className="wm-stars"/>
    <svg className="wm-flow" viewBox="0 0 1000 800" preserveAspectRatio="none">
      <path d="M-100 620 C120 370 330 720 550 470 S850 200 1100 310"/>
      <path d="M-100 260 C170 40 360 420 600 210 S900 50 1100 100"/>
      <path d="M-100 760 C200 500 350 850 600 610 S900 420 1100 490"/>
    </svg>
    <div className="wm-orb"/>
    {Array.from({length: 28}, (_,i)=><i key={i} className="wm-spark" style={{left:`${(i*37+7)%100}%`,top:`${(i*53+11)%100}%`,animationDelay:`-${i%7}s`,animationDuration:`${4+i%5}s`}}/>)}
  </div>;
}
