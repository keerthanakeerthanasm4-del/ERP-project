import { useEffect, useRef, useState } from "react";
import { dailySeries, localDay, recordDailyCounts } from "./projectProgress.js";
import { memberWork } from "./memberWork.js";

const KEY = "nexus-member-daily-progress-v1";
const memberKey = (projectId, memberId) => JSON.stringify([projectId, memberId]);

function readHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch { return null; }
}

export function useMemberHistory(projectId, data, enabled = true) {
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
    if (!enabled || !projectId) return;
    const stored = readHistory() ?? current.current;
    let next = stored;
    for (const member of data.members) {
      const work = memberWork(data, member.id);
      next = recordDailyCounts(next, memberKey(projectId, member.id), day, work.assigned, work.completed);
    }
    if (next !== stored) {
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Keep the current session's history. */ }
    }
    current.current = next;
    setHistory(next);
  }, [projectId, data, day, enabled]);
  return Object.fromEntries(data.members.map((m) => [m.id, enabled ? dailySeries(history, memberKey(projectId, m.id)) : []]));
}
