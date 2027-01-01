import { useEffect, useRef, useState } from "react";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Card that leans towards the pointer in real CSS 3D.
export function Tilt({ as: Tag = "article", className = "", strength = 5, children, ...rest }) {
  const ref = useRef(null);
  const move = (e) => {
    if (e.pointerType !== "mouse" || reduced()) return;
    const box = ref.current.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    const s = ref.current.style;
    s.setProperty("--ry", `${x * strength * 2}deg`);
    s.setProperty("--rx", `${-y * strength * 2}deg`);
    s.setProperty("--mx", x);
    s.setProperty("--my", y);
  };
  const leave = () =>
    ["--rx", "--ry", "--mx", "--my"].forEach((k) => ref.current.style.removeProperty(k));
  return (
    <Tag ref={ref} className={`tilt ${className}`} onPointerMove={move} onPointerLeave={leave} {...rest}>
      {children}
    </Tag>
  );
}

export function CountUp({ value }) {
  const [shown, setShown] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (reduced()) {
      last.current = value;
      setShown(value);
      return undefined;
    }
    const from = last.current;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min(Math.max((now - start) / 750, 0), 1);
      last.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      setShown(last.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

// Two ribbons with depth: total checklist items and approved items per phase.
export function RibbonChart({ phases }) {
  const [active, setActive] = useState(null);
  if (!phases.length) return <p className="muted">No phases yet.</p>;

  const max = Math.max(1, ...phases.map((p) => p.total));
  const x = (i) => (phases.length === 1 ? 320 : 40 + (i * 550) / (phases.length - 1));
  const y = (v) => 212 - (v / max) * 160;
  const DX = 16;
  const DY = -13;

  const curve = (pts) => pts.slice(1).map((p, i) => {
    const mid = (pts[i][0] + p[0]) / 2;
    return `C${mid},${pts[i][1]} ${mid},${p[1]} ${p[0]},${p[1]}`;
  }).join(" ");
  const shapes = (key) => {
    const front = phases.map((p, i) => [x(i), y(p[key])]);
    const back = front.map(([a, b]) => [a + DX, b + DY]).reverse();
    const line = `M${front[0].join(",")} ${curve(front)}`;
    return { line, ribbon: `${line} L${back[0].join(",")} ${curve(back)} Z` };
  };
  const total = shapes("total");
  const done = shapes("done");
  const now = phases[active];

  return (
    <>
      <p className="readout" aria-live="polite">
        {now
          ? `${now.project}, ${now.name}: ${now.done} of ${now.total} approved`
          : "Hover over or focus a phase for details"}
      </p>
      <div className="chart-scroll"><svg className="ribbon-chart" viewBox="0 0 640 262" role="group" aria-label="Checklist items by phase">
        {[0, 0.5, 1].map((n) => (
          <path key={n} className="rule" d={`M40,${y(max * n)} l${DX},${DY} H${590 + DX}`} />
        ))}
        {phases.map((p, i) => (
          <path key={p.id} className="rule" d={`M${x(i)},212 l${DX},${DY} V${52 + DY}`} />
        ))}
        <path className="ribbon total" d={total.ribbon} />
        <path className="edge total" pathLength="1" d={total.line} />
        <path className="ribbon done" d={done.ribbon} />
        <path className="edge done" pathLength="1" d={done.line} />
        {phases.map((p, i) => (
          <g
            key={p.id} tabIndex="0" role="img"
            aria-label={`${p.name}: ${p.done} of ${p.total} approved`}
            onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(i)} onBlur={() => setActive(null)}
          >
            <rect className="hit" x={x(i) - 36} y="30" width="72" height="215" />
            <circle className="ball total" cx={x(i)} cy={y(p.total)} r="5" />
            <circle className="ball done" cx={x(i)} cy={y(p.done)} r={active === i ? 9 : 6} />
            <text x={x(i)} y="240">{p.name}</text>
          </g>
        ))}
      </svg></div>
      <div className="legend"><span>Approved items</span><span>Total items</span></div>
    </>
  );
}

// 49-tick completion dial, extruded and laid back in 3D.
export function Dial({ value }) {
  const ticks = Array.from({ length: 49 }, (_, i) => i);
  return (
    <div className="dial" role="img" aria-label={`${value}% of checklist items approved`}>
      {[0, 1, 2, 3].map((layer) => (
        <svg key={layer} className={layer === 3 ? "top" : ""} style={{ "--layer": layer }} viewBox="0 0 220 220">
          {ticks.map((i) => (
            <line
              key={i} x1="110" y1="14" x2="110" y2="36"
              className={((i + 1) / 49) * 100 <= value ? "on" : ""}
              transform={`rotate(${-135 + i * 5.625} 110 110)`}
            />
          ))}
        </svg>
      ))}
      <strong><CountUp value={value} />%</strong>
    </div>
  );
}

// Solid 3D columns. Each one is a button.
export function Columns({ values, colors, onOpen }) {
  const max = Math.max(1, ...Object.values(values));
  return (
    <div className="columns">
      {Object.entries(values).map(([name, value], i) => (
        <button type="button" key={name} onClick={() => onOpen(name)} aria-label={`${name}: ${value}`}>
          <b><CountUp value={value} /></b>
          <span className="column-space">
            <i
              className="cuboid"
              style={{ "--c": colors[i], height: `${Math.max(3, (value / max) * 100)}%`, animationDelay: `${i * 90}ms` }}
            />
          </span>
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}

// Glossy cylinder progress bar.
export function Rod({ name, value, note }) {
  return (
    <div className="rod">
      <div><span>{name}<small>{note}</small></span><b>{value}%</b></div>
      <i role="progressbar" aria-label={name} aria-valuenow={value} aria-valuemin="0" aria-valuemax="100">
        <em style={{ width: `${value}%` }} />
      </i>
    </div>
  );
}
