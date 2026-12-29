import { API_URL } from "../api.js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ClipboardList,
  CalendarDays,
  Search,
  Send,
  CheckCircle2,
  Upload,
  X,
  Paperclip,
  List,
  Grid2X2,
  Target,
  BookOpen,
  Code2,
  Sparkles,
  GraduationCap,
  Laptop,
  Database,
  CalendarCheck,
  FileCheck,
  Pencil,
  ClipboardCheck,
  AlarmClock,
  Bell,
  BriefcaseBusiness,
  FileText,
  FolderOpen,
  ListChecks,
  Lightbulb,
  MessageCircle,
  Rocket,
  Settings,
  ShieldCheck,
  Star,
  Trophy,
  Workflow,
  Zap,
  ChartNoAxesCombined,
  UsersRound
} from "lucide-react";
import "./Tasks.css";

const palettes = {
  dark: {
    base: "#100E18", surface: "#211B30", raised: "#30283E",
    paper: "#F3EDF9", soft: "#D3C9DB", edge: "#D2B7FF",
    ink: "#51475C", accent: "#FF947D", shade: "#B4AABF",
  },
  silver: {
    base: "#DDE3E8", surface: "#D4DAE0", raised: "#E8EBEF",
    paper: "#E8EBEF", soft: "#DED0DF", edge: "#62465F",
    ink: "#3A0F34", accent: "#EAAA00", shade: "#62465F",
  },
};

function tint(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function gradient(ctx, x1, y1, x2, y2, colors) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function rounded(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, points, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.stroke();
}

function floating(ctx, x, y, t, phase, angle, size, paint) {
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 1.15 + phase) * 6);
  ctx.rotate(angle + Math.sin(t * .75 + phase) * .045);
  ctx.scale(size, size);
  paint();
  ctx.restore();
}

function clipboard(ctx, p) {
  ctx.shadowColor = tint(p.ink, .35);
  ctx.shadowBlur = 9;
  rounded(ctx, -46, -67, 94, 139, 12, p.ink);
  ctx.shadowBlur = 0;
  rounded(ctx, -49, -72, 94, 138, 12, gradient(ctx, -49, -72, 45, 66, [p.edge, p.ink]));
  rounded(ctx, -43, -65, 82, 123, 8, gradient(ctx, -40, -65, 40, 59, [p.paper, p.soft]));
  rounded(ctx, -18, -76, 37, 14, 5, gradient(ctx, -18, -76, 19, -62, [p.edge, p.ink]));
  ellipse(ctx, 0, -77, 7, 7, p.edge);
  ellipse(ctx, 0, -78, 2.5, 2.5, p.ink);
  for (let i = 0; i < 3; i++) {
    const y = -44 + i * 32;
    rounded(ctx, -32, y, 17, 17, 4, p.accent);
    line(ctx, [[-29,y+8],[-25,y+12],[-18,y+4]], p.paper, 2.5);
    rounded(ctx, -7, y+3, 36, 4, 2, p.ink);
    rounded(ctx, -7, y+11, 25, 3, 2, p.edge);
  }
}

function clock(ctx, p, t) {
  ctx.shadowColor = tint(p.ink, .35);
  ctx.shadowBlur = 8;
  ellipse(ctx, 2, 4, 29, 29, p.ink);
  ctx.shadowBlur = 0;
  ellipse(ctx, 0, 0, 29, 29, gradient(ctx, -25, -25, 25, 25, [p.edge, p.ink]));
  ellipse(ctx, 0, 0, 24, 24, gradient(ctx, -20, -20, 20, 20, [p.paper, p.soft]));
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    line(ctx, [[Math.sin(a)*18,-Math.cos(a)*18],[Math.sin(a)*21,-Math.cos(a)*21]], p.edge, 1.5);
  }
  const a = t * .35;
  line(ctx, [[0,0],[Math.sin(a)*15,-Math.cos(a)*15]], p.accent, 2.8);
  line(ctx, [[0,0],[7,4]], p.ink, 2.5);
  ellipse(ctx, 0, 0, 2.5, 2.5, p.accent);
}

function calendar(ctx, p) {
  ctx.shadowColor = tint(p.ink, .3);
  ctx.shadowBlur = 8;
  ctx.fillStyle = p.ink;
  ctx.beginPath();
  ctx.moveTo(22,-32); ctx.lineTo(38,31); ctx.lineTo(10,31); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  rounded(ctx, -34, -35, 64, 70, 6, p.ink);
  rounded(ctx, -36, -39, 64, 70, 6, p.edge);
  rounded(ctx, -32, -29, 56, 56, 4, gradient(ctx, -32, -29, 24, 27, [p.paper, p.soft]));
  rounded(ctx, -36, -39, 64, 14, 5, p.ink);
  for (const x of [-22, 15]) rounded(ctx, x, -45, 4, 12, 2, p.accent);
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    rounded(ctx, -26 + col*13, -19 + row*14, 9, 9, 2, row === 1 && col === 2 ? p.accent : p.edge);
  }
}

function plane(ctx, p) {
  ctx.fillStyle = gradient(ctx, -27, -12, 27, 19, [p.edge, p.shade, p.ink]);
  ctx.beginPath();
  ctx.moveTo(-27,-5); ctx.lineTo(27,-19); ctx.lineTo(6,19); ctx.lineTo(-2,2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = p.ink;
  ctx.beginPath();
  ctx.moveTo(-2,2); ctx.lineTo(27,-19); ctx.lineTo(6,19); ctx.closePath(); ctx.fill();
  line(ctx, [[-2,2],[27,-19]], p.edge, 1.4);
}

function flightPoint(u, width) {
  const a = 1-u;
  return [
    a*a*a*width*.14 + 3*a*a*u*width*.11 + 3*a*u*u*width*.35 + u*u*u*width*.42,
    a*a*a*78 + 3*a*a*u*140 + 3*a*u*u*172 + u*u*u*77,
  ];
}

function drawTaskCenterArtwork(ctx, width, time, theme) {
  const p = palettes[theme] || palettes.dark;
  const t = time;
  const size = Math.min(.82, Math.max(.62, width / 760));
  ctx.save();
  ctx.translate(0, -50);

  // Quiet ambient light adds depth behind the existing animated objects.
  [
    [width*.14, 78, 47, p.edge],
    [width*.55, 108, 86, p.accent],
    [width*.71, 103, 42, p.edge],
    [width*.85, 139, 48, p.accent],
  ].forEach(([x,y,r,color],i) => {
    const pulse = .045 + .025 * (1 + Math.sin(t*.9 + i*1.7));
    const halo = ctx.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,tint(color,pulse));
    halo.addColorStop(1,tint(color,0));
    ctx.fillStyle = halo;
    ctx.fillRect(x-r,y-r,r*2,r*2);
  });

  // A few low contrast ribbons connect the objects and gently drift behind them.
  const flow = Math.sin(t*.42)*5;
  ctx.save();
  ctx.lineCap = "round";
  [
    { color: p.edge, alpha: .12, width: 13, offset: 0 },
    { color: p.accent, alpha: .2, width: 2.2, offset: 4 },
    { color: p.edge, alpha: .28, width: 1.2, offset: -3 },
  ].forEach(({color,alpha,width:strokeWidth,offset}) => {
    ctx.beginPath();
    ctx.moveTo(-15,156+offset);
    ctx.bezierCurveTo(width*.18,191+flow+offset,width*.28,123-flow+offset,width*.48,153+offset);
    ctx.bezierCurveTo(width*.68,182-flow+offset,width*.81,124+flow+offset,width+16,151+offset);
    ctx.strokeStyle = tint(color,alpha);
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  });
  ctx.restore();

  // Small cross-shaped stars slowly brighten and fade in the open spaces.
  [[.22,39],[.36,47],[.48,33],[.63,58],[.78,42],[.94,88],[.08,174]].forEach(([x,y],i) => {
    const twinkle = .35 + .5 * (0.5 + .5 * Math.sin(t*1.25 + i*1.8));
    const px = width*x;
    const py = y + Math.sin(t*.45 + i)*2;
    ctx.save();
    ctx.globalAlpha = twinkle;
    ctx.strokeStyle = i % 3 === 0 ? p.accent : p.edge;
    ctx.lineWidth = 1.2;
    const radius = i % 2 === 0 ? 4 : 3;
    line(ctx, [[px-radius,py],[px+radius,py]], ctx.strokeStyle, 1.2);
    line(ctx, [[px,py-radius],[px,py+radius]], ctx.strokeStyle, 1.2);
    ctx.restore();
  });

  // Dashed flight path and a moving bead on the same curve.
  ctx.save();
  ctx.strokeStyle = p.accent; ctx.lineWidth = 1.7;
  ctx.setLineDash([5,5]); ctx.lineDashOffset = 0;
  ctx.beginPath(); ctx.moveTo(width*.14,78);
  ctx.bezierCurveTo(width*.11,140,width*.35,172,width*.42,77); ctx.stroke();
  ctx.restore();
  const flightCycle = t % 7;
  const flightProgress = Math.min(flightCycle / 5, 1);
  const bead = flightPoint(flightProgress, width);
  ellipse(ctx, bead[0], bead[1], 3.5, 3.5, p.accent);

  // A quiet orbital guide and its moving glint add motion around the main task card.
  const orbitX = width*.55;
  const orbitY = 108;
  const orbitRx = 54*size;
  const orbitRy = 70*size;
  ctx.save();
  ctx.translate(orbitX, orbitY);
  ctx.rotate(-.12);
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = tint(p.edge, .32);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, orbitRx, orbitRy, 0, 0, Math.PI*2);
  ctx.stroke();
  ctx.setLineDash([]);
  const orbitAngle = t*.72;
  const orbitDotX = Math.cos(orbitAngle)*orbitRx;
  const orbitDotY = Math.sin(orbitAngle)*orbitRy;
  ellipse(ctx, orbitDotX, orbitDotY, 3.2, 3.2, p.accent);
  ellipse(ctx, orbitDotX, orbitDotY, 7.5, 7.5, tint(p.accent, .14));
  ctx.restore();

  // Bevelled blocks drift and turn at different speeds.
  [[.07,112],[.18,82],[.40,158],[.67,165],[.86,56],[.92,151]].forEach(([x,y],i) => {
    const side = (i % 2 ? 20 : 25) * size;
    ctx.save();
    ctx.translate(width*x, y + Math.sin(t*.75+i*1.2)*11);
    ctx.rotate(Math.sin(t*.55+i)*.42);
    ctx.globalAlpha = .68 + .2*Math.sin(t*1.15+i);
    rounded(ctx, 3, 4, side, side, 4, p.ink);
    rounded(ctx, 0, 0, side, side, 4, gradient(ctx, 0, 0, side, side, [p.paper,p.edge,p.soft]));
    line(ctx, [[4,3],[side-4,3]], tint(p.paper,.85), 1.4);
    ellipse(ctx, side*.72, side*.72, 2.3, 2.3, p.accent);
    ctx.restore();
  });
  ctx.globalAlpha = 1;
  [[.11,57],[.36,64],[.64,38],[.92,91],[.48,181]].forEach(([x,y],i) => {
    ctx.globalAlpha = .3 + .35*(.5+.5*Math.sin(t*1.8+i));
    ellipse(ctx, width*x, y, 1.8, 1.8, p.accent);
  });
  ctx.globalAlpha = 1;

  // Stacked elliptical plinth beneath the clipboard.
  const cx = width*.55;
  ellipse(ctx, cx, 204, 91*size, 12*size, tint(p.ink,.2));
  ellipse(ctx, cx, 199, 88*size, 14*size, gradient(ctx, cx, 187, cx, 213, [p.soft,p.edge,p.ink]));
  ellipse(ctx, cx, 193, 88*size, 14*size, gradient(ctx, cx, 179, cx, 207, [p.paper,p.soft]));
  ellipse(ctx, cx, 190, 64*size, 9*size, tint(p.edge,.28));

  ctx.save();
  ctx.translate(width*.14, 78);
  ctx.scale(size, size);
  plane(ctx,p);
  ctx.restore();
  ctx.save();
  ctx.translate(cx, 127);
  ctx.scale(size*.88, size*.88);
  clipboard(ctx,p);
  ctx.restore();
  floating(ctx, width*.71, 103, t, 2, .08, size, () => clock(ctx,p,t));
  floating(ctx, width*.82, 139, t, 3, .09, size, () => calendar(ctx,p));
  ctx.restore();
}
function TaskCenterArtwork({ theme }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let sceneWidth = 520;
    let elapsed = 0;
    let startedAt = 0;
    let lastFrame = -100;
    let frame = 0;
    let visible = true;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function draw(time) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const fit = 0.9;
      const scale = Math.min(canvas.width * fit / sceneWidth, canvas.height * fit / 230);
      ctx.setTransform(scale, 0, 0, scale, (canvas.width - sceneWidth * scale) / 2, (canvas.height - 230 * scale) / 2);
      ctx.save();
      ctx.beginPath();
      ctx.rect(10, -2, sceneWidth - 20, 240);
      ctx.clip();
      drawTaskCenterArtwork(ctx, sceneWidth, time, theme);
      ctx.restore();
    }

    function resize() {
      const bounds = canvas.parentElement.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(bounds.width * dpr));
      const height = Math.max(1, Math.round(bounds.height * dpr));
      const nextSceneWidth = Math.max(520, Math.min(1400, Math.round(bounds.width / bounds.height * 230)));
      if (canvas.width === width && canvas.height === height && sceneWidth === nextSceneWidth) return;
      canvas.width = width;
      canvas.height = height;
      sceneWidth = nextSceneWidth;
      draw(elapsed);
    }

    function animate(now) {
      if (!visible || document.hidden || motion.matches) return;
      if (!startedAt) startedAt = now;
      if (now - lastFrame >= 32) {
        elapsed = (now - startedAt) / 1000;
        draw(elapsed);
        lastFrame = now;
      }
      frame = requestAnimationFrame(animate);
    }

    function resume() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !motion.matches) {
        startedAt = 0;
        lastFrame = -100;
        frame = requestAnimationFrame(animate);
      } else if (motion.matches) {
        draw(0);
      }
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    visibility.observe(canvas.parentElement);
    document.addEventListener("visibilitychange", resume);
    motion.addEventListener("change", resume);
    resize();
    resume();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", resume);
      motion.removeEventListener("change", resume);
    };
  }, [theme]);

  return <div className="tm-task-hero-art" aria-hidden="true"><canvas ref={canvasRef}/></div>;
}

function TaskCenterBanner({ theme }) {
  return (
    <section className="tm-task-hero">
      <div className="tm-task-hero-copy">
        <h1>Task Center</h1>
        <p>Your Assigned Work • Deadlines • Submissions</p>
        <span className="tm-task-hero-role"><UsersRound size={18}/> Role: Team Member</span>
      </div>
      <TaskCenterArtwork theme={theme}/>
    </section>
  );
}

const initialTasks = [];

const tabs = ["All Tasks", "To Do", "In Progress", "Review", "Completed"];
export default function Tasks({
  theme = "dark",
  onOpenChecklist = () => {},
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [activeTab, setActiveTab] = useState("All Tasks");
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState("All");

  const [view, setView] = useState("list");
  const [selectedTask, setSelectedTask] = useState(null);
const [selectedFile, setSelectedFile] = useState(null);
const [remarks, setRemarks] = useState("");
const [submitError, setSubmitError] = useState("");
const [saving, setSaving] = useState(false);

    useEffect(() => {
    const token =
      localStorage.getItem("token") ||
      sessionStorage.getItem("token");

    if (!token) return;

    const controller = new AbortController();

    async function loadTasks() {
      try {
        const response = await fetch(
          `${API_URL}/api/team-member/tasks`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load tasks.");
        }

        const statusLabels = {
          TODO: "To Do",
          IN_PROGRESS: "In Progress",
          SUBMITTED: "Review",
          COMPLETED: "Completed",
        };

        setTasks((data.tasks || []).map(task => ({
          id: task.individualTaskId,
          title: task.title || "",
          category:
            task.phase?.phaseName ||
            task.project?.projectName ||
            "",
          comments: task.comments ?? 0,
          priority: task.priority
            ? task.priority[0] + task.priority.slice(1).toLowerCase()
            : "Medium",
          status: statusLabels[task.status] || task.status,
          deadline: task.deadline
            ? new Date(task.deadline).toLocaleDateString()
            : "—",
        })));
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Unable to load assigned tasks:", error);
        }
      }
    }

    loadTasks();

    return () => controller.abort();
  }, []);

  async function submitTask(event) {
    event.preventDefault();

    if (!selectedTask || !selectedFile || saving) return;

    if (selectedFile.size > 3 * 1024 * 1024) {
      setSubmitError("File must be 3 MB or smaller.");
      return;
    }

    const token =
      localStorage.getItem("token") ||
      sessionStorage.getItem("token");

    if (!token) {
      setSubmitError("Please sign in again.");
      return;
    }

    setSaving(true);
    setSubmitError("");

    try {
      const fileData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(selectedFile);
      });

      const response = await fetch(
        `${API_URL}/api/team-member/tasks/${selectedTask.id}/submissions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fileName: selectedFile.name,
            fileType: selectedFile.type,
            fileData,
            description: remarks,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Submission failed.");
      }

      setTasks(current =>
        current.map(task =>
          task.id === selectedTask.id
            ? { ...task, status: "Review" }
            : task
        )
      );

      setSelectedTask(null);
      setSelectedFile(null);
      setRemarks("");
    } catch (error) {
      setSubmitError(error.message || "Submission failed.");
    } finally {
      setSaving(false);
    }
  }

  const counts = useMemo(() => ({
    "All Tasks": tasks.length,
    "To Do": tasks.filter(t => t.status === "To Do").length,
    "In Progress": tasks.filter(t => t.status === "In Progress").length,
    "Review": tasks.filter(t => t.status === "Review").length,
    "Completed": tasks.filter(t => t.status === "Completed").length
  }), [tasks]);
  const completedCount = tasks.filter(
  task => task.status === "Completed"
).length;

const completionRate = tasks.length
  ? Math.round((completedCount / tasks.length) * 100)
  : 0;

  const filteredTasks = tasks.filter(task => {
    const matchesTab =
      activeTab === "All Tasks" || task.status === activeTab;

    const matchesPriority =
      priority === "All" || task.priority === priority;

    const matchesSearch =
      `${task.title} ${task.category}`
        .includes(search.toLowerCase());

    return matchesTab && matchesPriority && matchesSearch;
  });

  
  return (
   <div className="tm-tasks-page" data-theme={theme === "star" ? "dark" : theme}> 
     <TaskCenterBanner theme={theme}/>
      <div className="tm-tasks-toolbar">
        <div className="tm-tasks-title">
          <ClipboardList size={23} />
          <h1>All Tasks</h1>
          <span className="tm-total-badge">{tasks.length} tasks</span>
       
       </div>

        <div className="tm-tasks-controls">
          <label className="tm-task-search">
            <Search size={17} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tasks..."
            />
          </label>

          <select
            className="tm-priority-select"
            value={priority}
            onChange={e => setPriority(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="All">All priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <button
            className={`tm-view-button ${view === "list" ? "active" : ""}`}
            onClick={() => setView("list")}
            aria-label="List view"
          >
            <List size={19} />
          </button>

          <button
            className={`tm-view-button ${view === "grid" ? "active" : ""}`}
            onClick={() => setView("grid")}
            aria-label="Grid view"
          >
            <Grid2X2 size={19} />
          </button>
        </div>
      </div>

      <div className="tm-task-tabs">
        {tabs.map(tab => (
          <button
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
            <span>{counts[tab]}</span>
            
          </button>
        ))}
      </div>

      <div className={`tm-task-table-wrap ${view === "grid" ? "grid-view" : ""}`}>
        <div className="tm-task-table-header">
  <span>TASK NAME</span>
  <span>PRIORITY</span>
  <span>DUE DATE</span>
  <span>STATUS</span>
  <span>ACTIONS</span>
</div>{filteredTasks.length === 0 ? (
  <div className="tm-empty-tasks">
    <div className="tm-empty-icon">
      <ClipboardList size={38} />
    </div>

    <h3>No Tasks Assigned</h3>
    <p>Your assigned tasks will appear here.</p>
  </div>
) : (
  filteredTasks.map(task => (
    <div className="tm-task-row" key={task.id}>

      <div className="tm-task-name-cell">
        <span className="tm-task-number">{task.id}</span>
        <div>
          <strong>{task.title}</strong>
          <small>
            {task.category} · {task.comments} comments
          </small>
        </div>
      </div>

      <div>
        <span className={`tm-priority-badge ${task.priority.toLowerCase()}`}>
          <i />
          {task.priority}
        </span>
      </div>

      <div className="tm-task-date">
        <CalendarDays size={14} />
        {task.deadline}
      </div>

      <div>
        <span className={`tm-status-badge ${task.status.toLowerCase().replace(" ", "-")}`}>
          {task.status}
        </span>
      </div>

      <div className="tm-task-row-actions">
        <button
          className="tm-submit-task"
          disabled={task.status === "Completed"}
          onClick={() => {
            setSelectedTask(task);
            setSelectedFile(null);
            setRemarks("");
          }}
        >
          <Send size={14} />
          Submit
        </button>

        <button
          className="tm-checklist-button"
          onClick={() => onOpenChecklist(task.id)}
        >
          <CheckCircle2 size={15} />
          Checklist
        </button>
      </div>

    </div>
  ))
)}
        {filteredTasks.length === 0 && (
          <div className="tm-task-empty">
            No tasks found. Try changing your search or filters.
          </div>
        )}
        {selectedTask && (
  <div role="dialog" aria-label="Submit task" aria-modal="true">
    <form onSubmit={submitTask}>
      <h2>Submit {selectedTask.title}</h2>

      <label>
        File
        <input
          type="file"
          required
          onChange={e => setSelectedFile(e.target.files?.[0] || null)}
        />
      </label>

      <label>
        Remarks
        <textarea
          value={remarks}
          onChange={e => setRemarks(e.target.value)}
          maxLength={2000}
        />
      </label>

      {submitError && <p role="alert">{submitError}</p>}

      <button type="submit" disabled={saving}>
        {saving ? "Submitting..." : "Submit"}
      </button>

      <button
        type="button"
        disabled={saving}
        onClick={() => {
          setSelectedTask(null);
          setSubmitError("");
        }}
      >
        Cancel
      </button>
    </form>
  </div>
)}
      </div>

      
    </div>
  );
}
