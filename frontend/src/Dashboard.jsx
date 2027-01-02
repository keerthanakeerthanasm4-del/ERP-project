import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, RoundedBox, useGLTF, useProgress } from "@react-three/drei";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { CanvasTexture, SRGBColorSpace } from "three";
import gsap from "gsap";
import { Navigate, useNavigate } from "react-router-dom";
import HODDashboard from "./HOD/HOD pages/HODDashboard.jsx";
import { API_URL } from "./api.js";
import "./Dashboard.css";

const ASSETS = {
  laptop: "https://tevy.dev/models/laptop/v1/lod0.glb",
  plant: "https://tevy.dev/models/potted-houseplant/v1/lod0.glb",
  lamp: "https://tevy.dev/models/table-lamp/v1/lod0.glb",
};
const BASIS_URL = "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/libs/basis/";
const PALETTES = {
  lumen: { name: "Midnight", canvas: "#100E18", text: "#F3EDF9", coral: "#FF947D", lilac: "#D2B7FF", muted: "#B4AABF" },
  marigold: { name: "Ice Silver", canvas: "#DDE3E8", text: "#3A0F34", coral: "#EAAA00", lilac: "#755000", muted: "#62465F" },
};
const PANEL_LAYOUT = [
  { title: "PROJECT", x: -0.78, y: 0.78, z: 0.18, rotate: -0.11, label: "Studio refresh", sub: "Sprint 06  /  82%" },
  { title: "TASK FLOW", x: 0.78, y: 0.8, z: 0.12, rotate: 0.12, label: "Design review", sub: "4 of 5 complete" },
  { title: "MILESTONE", x: -0.82, y: 0.22, z: 0.25, rotate: -0.16, label: "Release window", sub: "04 JUN  /  ON TRACK" },
  { title: "TEAM SYNC", x: 0.82, y: 0.22, z: 0.2, rotate: 0.16, label: "Eight collaborators", sub: "Updates are in sync" },
  { title: "APPROVAL", x: 0.02, y: 1.18, z: 0.08, rotate: 0.025, label: "Build ready", sub: "Review completed" },
];

function makeScreenTexture(palette) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = palette.canvas;
  ctx.fillRect(0, 0, 1024, 640);
  ctx.fillStyle = palette.name === "Midnight" ? "#191522" : "#3A0F34";
  ctx.fillRect(0, 0, 175, 640);
  ctx.fillStyle = palette.text;
  ctx.font = "700 26px Inter, Arial";
  ctx.fillText("nexus.", 40, 57);
  ctx.fillStyle = palette.muted;
  ctx.font = "500 15px Inter, Arial";
  ["Overview", "Projects", "My tasks", "Calendar"].forEach((label, i) => {
    ctx.fillStyle = i === 1 ? palette.coral : (palette.name === "Midnight" ? palette.muted : "#DDE3E8");
    ctx.fillText(label, 42, 128 + i * 48);
  });
  ctx.fillStyle = palette.text;
  ctx.font = "700 30px Inter, Arial";
  ctx.fillText("Project workspace", 220, 80);
  ctx.fillStyle = palette.muted;
  ctx.font = "500 16px Inter, Arial";
  ctx.fillText("A clear view of what your team is building.", 220, 112);
  const cards = [
    { x: 220, title: "Active projects", value: "08", accent: palette.lilac },
    { x: 475, title: "Tasks in motion", value: "24", accent: palette.coral },
    { x: 730, title: "Due this week", value: "05", accent: palette.lilac },
  ];
  for (const card of cards) {
    ctx.fillStyle = palette.name === "Midnight" ? "#211B30" : "#C8D0D6";
    ctx.beginPath();
    ctx.roundRect(card.x, 150, 225, 112, 16);
    ctx.fill();
    ctx.fillStyle = palette.muted;
    ctx.font = "500 15px Inter, Arial";
    ctx.fillText(card.title, card.x + 18, 181);
    ctx.fillStyle = card.accent;
    ctx.font = "700 32px Inter, Arial";
    ctx.fillText(card.value, card.x + 18, 229);
  }
  ctx.fillStyle = palette.name === "Midnight" ? "#211B30" : "#C8D0D6";
  ctx.beginPath();
  ctx.roundRect(220, 286, 735, 292, 16);
  ctx.fill();
  ctx.fillStyle = palette.text;
  ctx.font = "700 19px Inter, Arial";
  ctx.fillText("Project progress", 244, 324);
  const heights = [76, 112, 93, 148, 126, 176, 154, 207];
  heights.forEach((height, i) => {
    ctx.fillStyle = i === 6 ? palette.coral : (palette.name === "Midnight" ? "#8D78B4" : "#755000");
    ctx.beginPath();
    ctx.roundRect(274 + i * 76, 534 - height, 36, height, 8);
    ctx.fill();
  });
  ctx.fillStyle = palette.muted;
  ctx.font = "500 13px Inter, Arial";
  ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"].forEach((label, i) => ctx.fillText(label, 279 + i * 76, 557));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makePanelTexture(theme, item) {
  const p = PALETTES[theme];
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 440;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = theme === "lumen" ? "rgba(24,20,34,.96)" : "rgba(248,250,252,.97)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = p.coral;
  ctx.fillRect(0, 0, 7, canvas.height);
  ctx.fillStyle = p.muted;
  ctx.font = "700 22px Inter, Arial";
  ctx.fillText(item.title, 38, 52);
  ctx.fillStyle = p.text;
  ctx.font = "700 36px Inter, Arial";
  ctx.fillText(item.label, 38, 126);
  ctx.fillStyle = p.muted;
  ctx.font = "500 21px Inter, Arial";
  ctx.fillText(item.sub, 38, 168);
  ctx.strokeStyle = theme === "lumen" ? "rgba(243,237,249,.14)" : "rgba(58,15,52,.15)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(38, 198);
  ctx.lineTo(680, 198);
  ctx.stroke();
  if (item.title === "PROJECT") {
    ctx.fillStyle = theme === "lumen" ? "#3A304A" : "#D9D0DD";
    ctx.beginPath();
    ctx.roundRect(38, 236, 644, 22, 11);
    ctx.fill();
    ctx.fillStyle = p.coral;
    ctx.beginPath();
    ctx.roundRect(38, 236, 528, 22, 11);
    ctx.fill();
    ctx.fillStyle = p.muted;
    ctx.font = "500 18px Inter, Arial";
    ctx.fillText("PROJECT COMPLETION", 38, 309);
  } else if (item.title === "TASK FLOW") {
    for (let i = 0; i < 3; i++) {
      const y = 246 + i * 55;
      ctx.strokeStyle = i < 2 ? p.coral : p.muted;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(40, y - 20, 25, 25, 5);
      ctx.stroke();
      if (i < 2) {
        ctx.beginPath(); ctx.moveTo(46, y - 8); ctx.lineTo(52, y - 2); ctx.lineTo(62, y - 15); ctx.stroke();
      }
      ctx.fillStyle = p.text;
      ctx.font = "500 20px Inter, Arial";
      ctx.fillText(["Research handoff", "Interface review", "Release notes"][i], 86, y);
    }
  } else if (item.title === "MILESTONE") {
    ctx.strokeStyle = p.coral;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(42, 270); ctx.lineTo(675, 270); ctx.stroke();
    [42, 244, 446, 675].forEach((x, i) => {
      ctx.fillStyle = i < 3 ? p.coral : p.muted;
      ctx.beginPath(); ctx.arc(x, 270, 12, 0, Math.PI * 2); ctx.fill();
    });
  } else if (item.title === "TEAM SYNC") {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = [p.coral, p.lilac, p.muted, p.text][i];
      ctx.beginPath(); ctx.arc(72 + i * 104, 278, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = theme === "lumen" ? "#100E18" : "#F3EDF9";
      ctx.font = "700 21px Inter, Arial";
      ctx.fillText(["AM", "JR", "SK", "DL"][i], 55 + i * 104, 286);
    }
  } else {
    ctx.fillStyle = p.coral;
    ctx.beginPath(); ctx.arc(106, 288, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = theme === "lumen" ? "#100E18" : "#F3EDF9";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(84, 288); ctx.lineTo(100, 305); ctx.lineTo(132, 268); ctx.stroke();
    ctx.fillStyle = p.muted;
    ctx.font = "500 20px Inter, Arial";
    ctx.fillText("Project lead approved this milestone", 177, 296);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function useTevyGLTF(url, ktx2) {
  return useGLTF(url, false, true, (loader) => loader.setKTX2Loader(ktx2));
}

function LaptopModel({ ktx2, theme, onReady, onAssetError }) {
  const { scene } = useTevyGLTF(ASSETS.laptop, ktx2);
  const model = useMemo(() => scene.clone(true), [scene]);
  const screenTexture = useMemo(() => makeScreenTexture(PALETTES[theme]), [theme]);
  const screenMaterialRef = useRef(null);

  useLayoutEffect(() => {
    const lid = model.getObjectByName("lid");
    const screen = model.getObjectByName("screen");
    if (!lid || !screen || !screen.material) {
      onAssetError("The selected CC0 laptop model is missing its named hinge or display mesh.");
      return;
    }
    const existingMaterial = screenMaterialRef.current;
    if (existingMaterial) {
      existingMaterial.map = screenTexture;
      existingMaterial.emissiveMap = screenTexture;
      existingMaterial.needsUpdate = true;
      return;
    }
    const material = screen.material.clone();
    material.map = screenTexture;
    material.emissiveMap = screenTexture;
    material.emissive.set("#ffffff");
    material.emissiveIntensity = 0;
    material.color.set("#ffffff");
    material.roughness = 0.22;
    material.metalness = 0.08;
    material.needsUpdate = true;
    screen.material = material;
    screenMaterialRef.current = material;
    const openX = lid.rotation.x;
    lid.rotation.x = 0;
    onReady({ lid, openX, screenMaterial: material });
  }, [model, screenTexture, onReady, onAssetError]);

  useEffect(() => () => screenTexture.dispose(), [screenTexture]);
  useEffect(() => () => screenMaterialRef.current?.dispose(), []);

  return <primitive object={model} scale={4.35} position={[0, 0.005, 0]} />;
}

function PropModel({ url, ktx2, position, scale, rotation = [0, 0, 0] }) {
  const { scene } = useTevyGLTF(url, ktx2);
  const model = useMemo(() => scene.clone(true), [scene]);
  return <primitive object={model} position={position} scale={scale} rotation={rotation} />;
}

function FloatingPanel({ theme, item, index, register }) {
  const group = useRef(null);
  const texture = useMemo(() => makePanelTexture(theme, item), [theme, item]);
  useEffect(() => {
    register(index, group.current);
    return () => register(index, null);
  }, [index, register]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <group ref={group} position={[0, 0.5, 0.2]} scale={[0.001, 0.001, 0.001]}>
      <RoundedBox args={[0.62, 0.38, 0.035]} radius={0.035} smoothness={5}>
        <meshPhysicalMaterial
          color={theme === "lumen" ? "#D2B7FF" : "#3A0F34"}
          metalness={0.28}
          roughness={0.2}
          clearcoat={0.9}
          clearcoatRoughness={0.16}
          transparent
          opacity={0.93}
        />
      </RoundedBox>
      <mesh position={[0, 0, 0.021]}>
        <planeGeometry args={[0.59, 0.35]} />
        <meshStandardMaterial map={texture} emissiveMap={texture} emissive="#ffffff" emissiveIntensity={0.28} roughness={0.24} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0, -0.021]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.59, 0.35]} />
        <meshStandardMaterial map={texture} roughness={0.28} metalness={0.12} />
      </mesh>
    </group>
  );
}

function StudioScene({ theme, reducedMotion, setAssetError }) {
  const gl = useThree((state) => state.gl);
  const ktx2 = useMemo(() => new KTX2Loader().setTranscoderPath(BASIS_URL).detectSupport(gl), [gl]);
  const panelRefs = useRef([]);
  const [rig, setRig] = useState(null);
  const register = useCallback((index, object) => {
    panelRefs.current[index] = object;
  }, []);
  const ready = useCallback((next) => setRig(next), []);
  const onError = useCallback((message) => setAssetError(message), [setAssetError]);

  useEffect(() => () => ktx2.dispose(), [ktx2]);

  useEffect(() => {
    if (!rig) return undefined;
    const panels = panelRefs.current.filter(Boolean);
    const screen = rig.screenMaterial;
    if (reducedMotion) {
      rig.lid.rotation.x = rig.openX;
      screen.emissiveIntensity = 0.78;
      panels.forEach((panel, index) => {
        panel.position.set(PANEL_LAYOUT[index].x, PANEL_LAYOUT[index].y, PANEL_LAYOUT[index].z);
        panel.rotation.z = PANEL_LAYOUT[index].rotate;
        panel.scale.setScalar(1);
      });
      return undefined;
    }

    rig.lid.rotation.x = 0;
    screen.emissiveIntensity = 0;
    panels.forEach((panel) => panel.scale.setScalar(0.001));
    const timeline = gsap.timeline({ repeat: -1, repeatDelay: 1.25 });
    timeline.to(rig.lid.rotation, { x: rig.openX, duration: 1.85, ease: "power3.inOut" }, 0.45);
    timeline.to(screen, { emissiveIntensity: 0.78, duration: 0.6, ease: "power2.out" }, 2.0);
    panels.forEach((panel, index) => {
      const item = PANEL_LAYOUT[index];
      const at = 2.42 + index * 0.29;
      timeline.to(panel.position, { x: item.x, y: item.y, z: item.z, duration: 1.05, ease: "power3.out" }, at);
      timeline.to(panel.rotation, { z: item.rotate, duration: 0.95, ease: "power2.out" }, at);
      timeline.to(panel.scale, { x: 1, y: 1, z: 1, duration: 0.72, ease: "back.out(1.25)" }, at + 0.05);
      timeline.to(panel.position, { y: item.y + 0.055, duration: 1.2, repeat: 1, yoyo: true, ease: "sine.inOut" }, 4.55 + index * 0.05);
      timeline.to(panel.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.48, ease: "power2.in" }, 7.7 + index * 0.05);
    });
    timeline.to(screen, { emissiveIntensity: 0.34, duration: 0.45 }, 8.2);
    timeline.to(rig.lid.rotation, { x: 0, duration: 1.35, ease: "power2.inOut" }, 8.45);
    return () => timeline.kill();
  }, [rig, reducedMotion]);

  return (
    <>
      <color attach="background" args={[theme === "lumen" ? "#100E18" : "#DDE3E8"]} />
      <ambientLight intensity={theme === "lumen" ? 0.34 : 0.62} />
      <hemisphereLight intensity={theme === "lumen" ? 0.55 : 0.72} color={theme === "lumen" ? "#D2B7FF" : "#FFFFFF"} groundColor={theme === "lumen" ? "#20172B" : "#755000"} />
      <directionalLight position={[-3.5, 5.5, 4]} intensity={theme === "lumen" ? 1.65 : 1.35} color={theme === "lumen" ? "#F3EDF9" : "#FFFFFF"} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
      <pointLight position={[2.4, 2.3, 2.2]} intensity={theme === "lumen" ? 5 : 4} distance={7} color={theme === "lumen" ? "#FF947D" : "#EAAA00"} />
      <pointLight position={[-2.4, 1.7, 0]} intensity={theme === "lumen" ? 3.5 : 3} distance={6} color={theme === "lumen" ? "#D2B7FF" : "#F3EDF9"} />
      <Environment preset="studio" environmentIntensity={theme === "lumen" ? 0.6 : 0.72} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.16, 0]} receiveShadow>
        <planeGeometry args={[3.25, 2.25]} />
        <meshStandardMaterial color={theme === "lumen" ? "#211B30" : "#BFC8CE"} roughness={theme === "lumen" ? 0.38 : 0.28} metalness={0.18} />
      </mesh>
      <mesh position={[0, -0.28, -0.05]} receiveShadow>
        <boxGeometry args={[3.25, 0.2, 2.25]} />
        <meshStandardMaterial color={theme === "lumen" ? "#181421" : "#AAB4BC"} roughness={0.42} metalness={0.12} />
      </mesh>
      <LaptopModel ktx2={ktx2} theme={theme} onReady={ready} onAssetError={onError} />
      <PropModel url={ASSETS.plant} ktx2={ktx2} position={[-1.12, -0.045, 0.02]} scale={0.46} rotation={[0, 0.15, 0]} />
      <PropModel url={ASSETS.lamp} ktx2={ktx2} position={[1.12, -0.045, -0.03]} scale={0.92} rotation={[0, -0.35, 0]} />
      {PANEL_LAYOUT.map((item, index) => (
        <FloatingPanel key={item.title} theme={theme} item={item} index={index} register={register} />
      ))}
      <ContactShadows position={[0, -0.145, 0]} opacity={theme === "lumen" ? 0.45 : 0.27} scale={3.0} blur={1.7} far={2.1} resolution={512} color={theme === "lumen" ? "#05040A" : "#3A0F34"} />
    </>
  );
}

class SceneErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function AssetLoading() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="welcome-scene-loading" role="status">
      <span className="welcome-loader-ring" />
      <span>Preparing the workspace <b>{Math.round(progress)}%</b></span>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [theme, setTheme] = useState(() => localStorage.getItem("nexus-welcome-theme") === "marigold" ? "marigold" : "lumen");
  const [assetError, setAssetError] = useState("");
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const projectsRef = useRef(null);
  const palette = PALETTES[theme];

  const fetchAssignedProjects = useCallback(async () => {
    setError("");
    const storedUser = localStorage.getItem("user") || sessionStorage.getItem("user");
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        localStorage.removeItem("user");
      }
    }
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      setLoading(false);
      navigate("/login", { replace: true });
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(API_URL + "/api/student/my-projects", {
        method: "GET",
        headers: { Authorization: "Bearer " + token },
      });
      const body = await response.text();
      let data = {};
      try { data = body ? JSON.parse(body) : {}; } catch { data = {}; }
      if (!response.ok) {
        if (response.status === 401) {
          localStorage.removeItem("token");
          sessionStorage.removeItem("token");
          localStorage.removeItem("user");
          sessionStorage.removeItem("user");
          setProjects([]);
          navigate("/login", { replace: true });
          return;
        }
        setError(data.message || (response.status === 502
          ? "The project service is unavailable (HTTP 502). Your welcome page is still available."
          : `Unable to load assigned projects (HTTP ${response.status}).`));
        return;
      }
      setProjects(data.projects || []);
    } catch (requestError) {
      console.error("Dashboard project request failed:", requestError);
      setError("Could not connect to the project service. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchAssignedProjects();
  }, [fetchAssignedProjects]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(media.matches);
    media.addEventListener?.("change", updateMotion);
    return () => media.removeEventListener?.("change", updateMotion);
  }, []);

  function chooseTheme(nextTheme) {
    setTheme(nextTheme);
    localStorage.setItem("nexus-welcome-theme", nextTheme);
  }

  function handleLogout() {
    localStorage.removeItem("token");
    sessionStorage.removeItem("token");
    localStorage.removeItem("user");
    sessionStorage.removeItem("user");
    navigate("/login", { replace: true });
  }

  function openProject(project) {
    const projectId = project.project_id;
    const role = String(project.role || "").toUpperCase();
    const destinations = {
      TEAM_MEMBER: "/team-member/dashboard",
      TECH_LEAD: "/tech-lead/projects",
      TEAM_LEAD: "/team-lead",
    };
    const destination = destinations[role];
    if (!destination || !projectId) {
      setError("This project has no supported active role. Ask your Project Lead to check the assignment.");
      return;
    }
    navigate(destination, { state: { selectedProjectId: projectId } });
  }

  return (
    <main className="welcome-page" data-theme={theme}>
      <header className="welcome-nav">
        <a className="welcome-brand" href="/welcome" aria-label="Nexus ERP welcome">
          <span className="welcome-brand-mark" aria-hidden="true">N</span>
          <span>nexus<span className="welcome-brand-dot">.</span><small>ERP</small></span>
        </a>
        <div className="welcome-nav-note"><span className="welcome-live-dot" /> YOUR CAMPUS WORKSPACE</div>
        <div className="welcome-account">
          <div className="welcome-theme-switch" role="group" aria-label="Welcome page colour theme">
            <button type="button" className={theme === "lumen" ? "is-active" : ""} aria-label="Switch to Midnight theme" aria-pressed={theme === "lumen"} title="Midnight theme" onClick={() => chooseTheme("lumen")}><span aria-hidden="true">☾</span></button>
            <button type="button" className={theme === "marigold" ? "is-active" : ""} aria-label="Switch to Ice Silver theme" aria-pressed={theme === "marigold"} title="Ice Silver theme" onClick={() => chooseTheme("marigold")}><span aria-hidden="true">☼</span></button>
          </div>
          <div className="welcome-avatar" aria-hidden="true">{(user?.name || "Student").slice(0, 1).toUpperCase()}</div>
          <span className="welcome-account-name">{user?.name || "Student"}</span>
          <button type="button" className="welcome-logout" onClick={handleLogout}>Log out</button>
        </div>
      </header>

      <section className="welcome-hero" aria-label="Nexus ERP project workspace">
        <div className="welcome-hero-copy">
          <p className="welcome-eyebrow"><span /> YOUR IDEAS, IN MOTION</p>
          <h1>Welcome back<span className="welcome-period">.</span></h1>
          <p className="welcome-intro">Your projects, people and next steps, gathered in one place.</p>
          <button type="button" className="welcome-explore" onClick={() => projectsRef.current?.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" })}>
            Explore my projects <span aria-hidden="true">↓</span>
          </button>
        </div>
        <div className="welcome-scene" aria-label="A 3D laptop opening as project panels emerge from its screen">
          {assetError ? (
            <div className="welcome-scene-error" role="alert">
              <strong>3D workspace could not load</strong>
              <span>{assetError}</span>
              <button type="button" onClick={() => { setAssetError(""); window.location.reload(); }}>Try again</button>
            </div>
          ) : (
            <SceneErrorBoundary fallback={<div className="welcome-scene-error" role="alert"><strong>3D workspace could not load</strong><span>One of the externally hosted 3D assets could not be decoded. Check the connection and reload.</span><button type="button" onClick={() => window.location.reload()}>Try again</button></div>}>
              <Canvas shadows dpr={[1, 1.5]} camera={{ position: [1.45, 2.05, 5.25], fov: 34 }} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}>
                <Suspense fallback={null}>
                  <StudioScene theme={theme} reducedMotion={reducedMotion} setAssetError={setAssetError} />
                </Suspense>
              </Canvas>
            </SceneErrorBoundary>
          )}
          <div className="welcome-scene-caption"><span>01</span> PROJECTS, IN PERSPECTIVE</div>
          <AssetLoading />
        </div>
        <div className="welcome-hero-index"><span>01</span> / 03</div>
      </section>

      <section className="welcome-projects" id="my-projects" ref={projectsRef}>
        <div className="welcome-projects-heading">
          <div>
            <p className="welcome-eyebrow"><span /> YOUR WORKSPACE</p>
            <h2>My assigned projects<span className="welcome-period">.</span></h2>
            <p className="welcome-projects-intro">Projects shared with you by your Project Lead or HOD.</p>
          </div>
          <div className="welcome-project-count"><strong>{projects.length.toString().padStart(2, "0")}</strong><span>PROJECTS</span></div>
        </div>

        {loading && <div className="welcome-state"><span className="welcome-loader-ring" /><p>Loading your projects…</p></div>}
        {!loading && error && <div className="welcome-state welcome-state-error" role="alert"><p>{error}</p><button type="button" onClick={fetchAssignedProjects}>Try again</button></div>}
        {!loading && !error && projects.length === 0 && <div className="welcome-empty"><span className="welcome-empty-symbol" aria-hidden="true">N</span><div><p className="welcome-eyebrow"><span /> PROJECT SPACE</p><h3>Your next project will appear here.</h3><p>When a Project Lead or HOD assigns you a project, you’ll find its details here.</p></div><span className="welcome-empty-status"><i /> Waiting for an assignment</span></div>}
        {!loading && !error && projects.length > 0 && (
          <div className="welcome-project-grid">
            {projects.map((project, index) => (
              <article
                className="welcome-project-card"
                key={project.project_id || index}
                role="button"
                tabIndex={0}
                aria-label={`Open ${project.project_name || "project"} as ${String(project.role || "unassigned").replaceAll("_", " ")}`}
                onClick={() => openProject(project)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openProject(project);
                  }
                }}
              >
                <div className="welcome-project-card-top"><span>PROJECT / {String(index + 1).padStart(2, "0")}</span><span className="welcome-project-number">{String(index + 1).padStart(2, "0")}</span></div>
                <h3>{project.project_name || "Untitled project"}</h3>
                <p className="welcome-project-description">{project.description || "A shared project workspace for your team."}</p>
                <div className="welcome-project-card-bottom">
                  <span className="welcome-project-status"><i /> {(project.status || "ACTIVE").replaceAll("_", " ")}</span>
                  <span className="welcome-project-role">{String(project.role || "UNASSIGNED").replaceAll("_", " ")}</span>
                  {project.deadline && <time dateTime={project.deadline}>DUE {new Date(project.deadline).toLocaleDateString(undefined, { day: "2-digit", month: "short" }).toUpperCase()}</time>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="welcome-footer">
        <span>nexus<span className="welcome-brand-dot">.</span> ERP</span>
        <span>Connecting everything. Empowering everyone.</span>
        <span>{palette.name.toUpperCase()} / NEXUS ERP</span>
      </footer>
    </main>
  );
}
export function RoleDashboard() {
  let storedUser;

  try {
    storedUser = JSON.parse(
      localStorage.getItem("user") ||
      sessionStorage.getItem("user") ||
      "null"
    );
  } catch {
    return <Navigate to="/login" replace />;
  }

  if (storedUser?.role === "HOD") return <HODDashboard />;
  if (storedUser?.role === "TEAM_LEAD") return <Navigate to="/team-lead" replace />;
  if (storedUser?.role === "TECH_LEAD") {
  return <Navigate to="/tech-lead" replace />;
}
if (storedUser?.role === "TEAM_MEMBER") return <Navigate to="/team-member/dashboard" replace />;
  if (storedUser?.role === "PROJECT_LEAD") return <Navigate to="/project-lead/dashboard" replace />;
  if (!storedUser) return <Navigate to="/login" replace />;
  return <Dashboard />;
}
