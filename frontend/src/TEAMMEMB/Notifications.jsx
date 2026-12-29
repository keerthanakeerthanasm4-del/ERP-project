import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Check, CheckCheck, ClipboardList, FileText, ListChecks, MessageSquare } from "lucide-react";
import { API_URL } from "../api.js";
import "./Notifications.css";

const filters = ["All", "Unread", "Tasks", "Submissions", "Feedback", "System"];

const notificationPresentation = {
  TASK: { type: "Task", title: "Task update", icon: ClipboardList },
  CHECKLIST: { type: "Checklist", title: "Checklist update", icon: ListChecks },
  SUBMISSION: { type: "Submissions", title: "Submission update", icon: FileText },
  FEEDBACK: { type: "Feedback", title: "Feedback received", icon: MessageSquare },
  PROJECT: { type: "System", title: "Project update", icon: Bell },
  PHASE: { type: "System", title: "Phase update", icon: Bell },
  APPROVAL: { type: "System", title: "Approval update", icon: Bell },
  MEETING: { type: "System", title: "Meeting update", icon: Bell },
};

function NotificationArtwork() {
  return (
    <svg className="notification-hero-art" viewBox="0 0 620 180" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="notification-wave" x1="0" y1="0" x2="620" y2="0" gradientUnits="userSpaceOnUse">
          <stop stopColor="var(--notification-wave-start, var(--tm-lavender))" stopOpacity=".06"/>
          <stop offset=".3" stopColor="var(--notification-wave-start, var(--tm-lavender))" stopOpacity=".46"/>
          <stop offset=".57" stopColor="var(--notification-wave-mid, var(--tm-lavender))" stopOpacity=".5"/>
          <stop offset=".8" stopColor="var(--notification-wave-end, var(--n-accent))" stopOpacity=".52"/>
          <stop offset="1" stopColor="var(--notification-wave-end, var(--n-accent))" stopOpacity=".1"/>
        </linearGradient>
        <linearGradient id="notification-glass" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--notification-surface, var(--tm-text))" stopOpacity=".94"/>
          <stop offset=".32" stopColor="var(--notification-surface-mid, var(--tm-lavender))" stopOpacity=".82"/>
          <stop offset="1" stopColor="var(--notification-surface-shadow, var(--tm-muted))" stopOpacity=".75"/>
        </linearGradient>
        <linearGradient id="notification-gloss" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--notification-surface, var(--tm-text))" stopOpacity=".76"/>
          <stop offset=".56" stopColor="var(--notification-surface, var(--tm-text))" stopOpacity=".12"/>
          <stop offset="1" stopColor="var(--notification-surface-shadow, var(--tm-muted))" stopOpacity=".1"/>
        </linearGradient>
        <linearGradient id="notification-bell-body" x1=".15" y1="0" x2=".86" y2="1">
          <stop stopColor="var(--notification-surface, var(--tm-text))"/>
          <stop offset=".34" stopColor="var(--notification-surface-mid, var(--tm-lavender))"/>
          <stop offset=".72" stopColor="var(--notification-surface-shadow, var(--tm-muted))"/>
          <stop offset="1" stopColor="var(--notification-surface, var(--tm-text))"/>
        </linearGradient>
        <linearGradient id="notification-peach" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--notification-badge, var(--n-accent))"/>
          <stop offset="1" stopColor="var(--notification-badge-shadow, var(--n-accent-text))"/>
        </linearGradient>
        <filter id="notification-object-shadow" x="-60%" y="-60%" width="220%" height="240%"><feGaussianBlur in="SourceAlpha" stdDeviation="5"/><feOffset dy="6" result="offsetblur"/><feComponentTransfer><feFuncA type="linear" slope=".42"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <path className="notification-art-wave-shadow" d="M-8 123 C122 89 173 151 292 119 S480 96 630 113" stroke="url(#notification-wave)" strokeWidth="18"/>
      <path className="notification-art-wave" d="M-8 120 C122 88 173 148 292 116 S480 94 630 110" stroke="url(#notification-wave)" strokeWidth="7"/>
      <path className="notification-art-wave-highlight" d="M0 118 C122 86 173 146 292 114 S480 92 620 108" stroke="url(#notification-wave)" strokeWidth="1.2"/>

      <g className="notification-art-message notification-art-message-one" transform="translate(82 34) rotate(-2 34 24)" filter="url(#notification-object-shadow)">
        <rect className="notification-art-outline" width="69" height="47" rx="12" fill="url(#notification-glass)" stroke="var(--tm-text)" strokeOpacity=".82"/>
        <path d="M2 13c18-11 44-10 65-2v12H2Z" fill="url(#notification-gloss)"/>
        <path d="M16 15h37M16 24h28M16 33h34" stroke="var(--tm-muted)" strokeOpacity=".8" strokeWidth="3" strokeLinecap="round"/>
        <circle className="notification-art-outline" cx="64" cy="5" r="9" fill="url(#notification-peach)" stroke="var(--tm-text)" strokeWidth="1.5"/><text x="64" y="8" textAnchor="middle" fill="var(--n-ink)" fontSize="9" fontWeight="700">1</text>
      </g>

      <g className="notification-art-small-message" transform="translate(112 104) rotate(-1 30 15)" filter="url(#notification-object-shadow)">
        <path className="notification-art-outline" d="M2 2h55a9 9 0 0 1 9 9v12a9 9 0 0 1-9 9H23l-11 8v-8H11a9 9 0 0 1-9-9Z" fill="url(#notification-glass)" stroke="var(--tm-text)" strokeOpacity=".82"/>
        <path d="M6 10c14-6 37-6 55-1v7H6Z" fill="url(#notification-gloss)"/>
        <path d="M17 14h28M17 22h21" stroke="var(--tm-muted)" strokeWidth="2.8" strokeLinecap="round"/>
      </g>

      <g className="notification-art-bell" transform="translate(257 38)" filter="url(#notification-object-shadow)">
        <path className="notification-art-outline" d="M38 2c-15 0-25 11-26 28l-2 17c-1 8-8 12-8 17 0 4 6 7 17 7h38c11 0 17-3 17-7 0-5-7-9-8-17l-2-17C63 13 53 2 38 2Z" fill="url(#notification-bell-body)" stroke="var(--tm-text)" strokeWidth="2"/>
        <path d="M17 31c2-15 9-23 21-24 12 1 19 9 21 24l1 12H16Z" fill="url(#notification-gloss)"/>
        <path d="M19 23c3-9 9-14 18-15" stroke="var(--tm-text)" strokeOpacity=".88" strokeWidth="3" strokeLinecap="round"/>
        <path d="M30 73h16" stroke="var(--tm-muted)" strokeOpacity=".75" strokeWidth="3" strokeLinecap="round"/>
        <ellipse className="notification-art-outline" cx="38" cy="75" rx="7" ry="8" fill="var(--notification-surface-mid, var(--tm-lavender))" stroke="var(--tm-text)" strokeWidth="1.5"/>
        <circle className="notification-art-outline" cx="74" cy="16" r="14" fill="url(#notification-peach)" stroke="var(--tm-text)" strokeWidth="1.5"/><text x="74" y="20" textAnchor="middle" fill="var(--n-ink)" fontSize="11" fontWeight="700">+3</text>
      </g>

      <g className="notification-art-message notification-art-message-two" transform="translate(398 36) rotate(1.5 47 23)" filter="url(#notification-object-shadow)">
        <rect className="notification-art-outline" width="94" height="47" rx="11" fill="url(#notification-glass)" stroke="var(--tm-text)" strokeOpacity=".8"/>
        <path d="M2 12c24-10 61-10 90-2v12H2Z" fill="url(#notification-gloss)"/>
        <circle className="notification-art-outline" cx="19" cy="23" r="9" fill="var(--tm-lavender)" stroke="var(--tm-text)" strokeWidth="1.4"/>
        <path d="M13 24c1-4 4-5 6-5s5 1 6 5M16 18a3 3 0 1 1 6 0" stroke="var(--tm-text)" strokeWidth="1.6" strokeLinecap="round"/>
        <path d="M36 17h44M36 27h34" stroke="var(--tm-muted)" strokeOpacity=".82" strokeWidth="3" strokeLinecap="round"/>
        <circle className="notification-art-outline" cx="90" cy="5" r="9" fill="url(#notification-peach)" stroke="var(--tm-text)" strokeWidth="1.5"/><text x="90" y="8" textAnchor="middle" fill="var(--n-ink)" fontSize="9" fontWeight="700">2</text>
      </g>

      <g className="notification-art-envelope" transform="translate(405 110) rotate(8 29 18)" filter="url(#notification-object-shadow)">
        <path className="notification-art-outline" d="M2 5a7 7 0 0 1 7-5h43a7 7 0 0 1 7 7v25H2Z" fill="url(#notification-glass)" stroke="var(--tm-text)" strokeWidth="1.5"/>
        <path d="M4 6c14-7 39-7 53-1v9H4Z" fill="url(#notification-gloss)"/>
        <path d="m3 7 28 20L57 7M3 31l18-15m36 15L39 16" fill="var(--tm-text)" fillOpacity=".56" stroke="var(--tm-text)" strokeOpacity=".86" strokeWidth="1.5" strokeLinejoin="round"/>
      </g>

      <path className="notification-art-trail" d="M508 111C531 97 538 78 560 64" stroke="var(--tm-muted)" strokeOpacity=".74" strokeWidth="1.5" strokeDasharray="3 6"/>
      <g className="notification-art-plane" transform="translate(535 42) rotate(-8 24 17)" filter="url(#notification-object-shadow)">
        <path className="notification-art-outline" d="m1 12 49-11-20 34-8-15Z" fill="var(--tm-lavender)" stroke="var(--tm-text)" strokeWidth="1.4" strokeLinejoin="round"/>
        <path d="m1 12 28 8L50 1M29 20l-7 14" stroke="var(--tm-muted)" strokeWidth="1.2" strokeLinejoin="round"/>
        <path d="m1 12 28 8-8 4Z" fill="var(--tm-text)" fillOpacity=".76"/>
      </g>
    </svg>
  );
}

export default function Notifications() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      setError("Sign in to view notifications.");
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadNotifications() {
      try {
        const response = await fetch(`${API_URL}/api/team-member/notifications`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load notifications.");
        }

        setItems((data.notifications || []).map(notification => {
          const presentation = notificationPresentation[notification.type] || {
            type: "System",
            title: "Notification",
            icon: Bell,
          };

          return {
            id: notification.notificationId,
            type: presentation.type,
            title: presentation.title,
            icon: presentation.icon,
            message: notification.message,
            time: notification.createdAt
              ? new Date(notification.createdAt).toLocaleString()
              : "",
            unread: !notification.readAt,
            action: notification.readAt ? "" : "Mark read",
            route: null,
          };
        }));
        setError("");
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError.message || "Unable to load notifications.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadNotifications();
    return () => controller.abort();
  }, []);

  const unreadCount = items.filter(item => item.unread).length;
  const visibleItems = useMemo(() => items.filter(item => {
    if (filter === "Unread") return item.unread;
    if (filter === "Tasks") return ["Task", "Tasks", "Checklist"].includes(item.type);
    if (filter === "All") return true;
    return item.type === filter;
  }), [filter, items]);

  async function markAllRead() {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      setError("Sign in to update notifications.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/api/team-member/notifications/read-all`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update notifications.");
      }
      setItems(current => current.map(item => ({ ...item, unread: false, action: "" })));
      setError("");
    } catch (updateError) {
      setError(updateError.message || "Unable to update notifications.");
    }
  }

  async function openItem(item) {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    if (!token) {
      setError("Sign in to update notifications.");
      return;
    }

    if (item.unread) {
      try {
        const response = await fetch(
          `${API_URL}/api/team-member/notifications/${item.id}/read`,
          {
            method: "PATCH",
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to update notification.");
        }
        setItems(current => current.map(candidate =>
          candidate.id === item.id
            ? { ...candidate, unread: false, action: "" }
            : candidate
        ));
        setError("");
      } catch (updateError) {
        setError(updateError.message || "Unable to update notification.");
        return;
      }
    }

    if (item.route) navigate(item.route);
  }

  return (
    <section className="notification-page">
      <section className="notification-hero">
        <div className="notification-hero-copy">
          <span className="notification-eyebrow"><Bell size={15}/> Team updates</span>
          <h1>Notifications</h1>
          <p>Stay updated on your assigned work, deadlines, feedback, and submissions.</p>
          <span className="notification-role"><span/> Role: Team Member</span>
        </div>
        <NotificationArtwork/>
      </section>

      <div className="notification-toolbar">
        <div className="notification-filters" role="tablist" aria-label="Filter notifications">
          {filters.map(name => {
            const count = name === "All" ? items.length : name === "Unread" ? unreadCount : null;
            return <button key={name} type="button" role="tab" aria-selected={filter === name} className={filter === name ? "is-active" : ""} onClick={() => setFilter(name)}>
              {name}{count !== null && <span>{count}</span>}
            </button>;
          })}
        </div>
        <div className="notification-actions">
          <button type="button" className="notification-mark-read" onClick={markAllRead} disabled={!unreadCount}><CheckCheck size={16}/> Mark all as read</button>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}
      <div className="notification-list" aria-live="polite">
        {visibleItems.map((item,index) => {
          const Icon = item.icon;
          return <article className={`notification-item${item.unread ? " is-unread" : ""}`} key={item.id} style={{ "--notification-order": index }}>
            <span className={`notification-item-icon notification-icon-${item.type.toLowerCase()}`}><Icon size={18}/></span>
            <div className="notification-item-copy"><div className="notification-item-title">{item.unread && <i/>}<strong>{item.title}</strong></div><p>{item.message}</p></div>
            <div className="notification-item-meta">
              {item.priority && <span className={item.priority.includes("High") ? "notification-priority-high" : "notification-priority-due"}>{item.priority}</span>}
              <time>{item.time}</time>
              {item.action && <button type="button" onClick={() => openItem(item)}>{item.action}</button>}
            </div>
          </article>;
        })}
        {!visibleItems.length && <div className="notification-empty"><Check size={18}/>{loading ? "Loading notifications…" : items.length ? "No notifications in this filter." : "No notifications yet."}</div>}
      </div>
    </section>
  );
}
