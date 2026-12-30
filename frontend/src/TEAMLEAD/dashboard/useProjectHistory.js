import { useEffect, useRef, useState } from "react";
import { dailySeries, localDay, recordDailyProgress } from "./projectProgress.js";

const KEY = "nexus-project-daily-submissions-v2";

function readHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return null; }
}

export function useProjectHistory(projectId, checklist, submissions, enabled = true) {
  const [history, setHistory] = useState(() => readHistory() ?? {});
  const current = useRef(history);
  const [day, setDay] = useState(localDay);

  useEffect(() => {
    const updateDay = () => setDay(localDay());
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(updateDay, midnight - now + 50);
    document.addEventListener("visibilitychange", updateDay);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", updateDay); };
  }, [day]);

  useEffect(() => {
    const receive = (event) => {
      if (event.key !== KEY) return;
      const saved = readHistory();
      if (saved) { current.current = saved; setHistory(saved); }
    };
    window.addEventListener("storage", receive);
    return () => window.removeEventListener("storage", receive);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const stored = readHistory() ?? current.current;
    const next = recordDailyProgress(stored, projectId, day, checklist, submissions);
    if (next !== stored) {
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Keep the current session's history. */ }
    }
    current.current = next;
    setHistory(next);
  }, [projectId, checklist, submissions, day, enabled]);

  return enabled ? dailySeries(history, projectId) : [];
}
