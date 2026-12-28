import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, FolderOpen } from "lucide-react";
import { API_URL } from "../../api.js";

export function useHodNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadByType, setUnreadByType] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const headers = () => {
    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };
  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/hod/notifications`, { headers: headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to load notifications.");
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setUnreadByType(data.unreadByType || {});
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  const markRead = async (id) => {
    try {
      const response = await fetch(`${API_URL}/api/hod/notifications/${id == null ? "read-all" : `${id}/read`}`, { method: "PATCH", headers: headers() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to update notifications.");
      await refresh();
    } catch (err) {
      setError(err.message || "Unable to update notifications.");
    }
  };
  return { notifications, unreadCount, unreadByType, error, loading, markRead };
}

export default function HODNotifications({ notifications, unreadCount, unreadByType, error, loading, markRead, onOpen }) {
  const [selected, setSelected] = useState("MEETING");
  const items = notifications.filter(item => item.type === selected);
  const Icon = selected === "MEETING" ? Bell : FolderOpen;
  return (
    <section className="hod-notifications-page">
      <header className="hod-notifications-heading">
        <div><h1>Notifications</h1><p>Meeting requests and updates for your account.</p></div>
        <button type="button" onClick={() => markRead()} disabled={!unreadCount}><CheckCheck size={18} /> Mark all as read</button>
      </header>
      {error && <p role="alert">{error}</p>}
      <div className="hod-notification-tabs" aria-label="Notification categories">
        {[["Meetings", "MEETING", Bell], ["Projects", "PROJECT", FolderOpen]].map(([title, type, TabIcon]) => (
          <button type="button" key={type} aria-pressed={selected === type} onClick={() => setSelected(type)}>
            <TabIcon size={18} /> {title}
            <span className="hod-tab-count" aria-label={`${unreadByType?.[type] || 0} unread`}>{unreadByType?.[type] || 0}</span>
          </button>
        ))}
      </div>
      {loading ? <p>Loading notifications…</p> : !items.length ? <p>No {selected === "MEETING" ? "meeting" : "project"} notifications yet.</p> : (
        <div className="hod-notifications-list">
          {items.map(item => (
            <article key={item.notificationId} className={`hod-notification-item ${item.readAt ? "" : "is-unread"}`}>
              <Icon size={20} />
              <div><strong>{selected === "MEETING" ? "Meeting" : "Project"}</strong><p>{item.message}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div>
              {!item.readAt && <button type="button" onClick={() => markRead(item.notificationId)}>Mark as read</button>}
              <button type="button" onClick={() => onOpen(item)}>{selected === "MEETING" ? "View meetings" : "View project"}</button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
