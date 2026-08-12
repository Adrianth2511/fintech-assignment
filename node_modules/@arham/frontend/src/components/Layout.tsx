import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useSse } from "../context/SseContext";

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { connected } = useSse();
  const location = useLocation();

  if (!user) return <>{children}</>;

  const navItems = [
    { label: "Clients", path: "/", icon: "users" },
    { label: "Trades", path: "/trades", icon: "activity" },
    { label: "Incentives", path: "/incentives", icon: "dollar-sign" },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-logo">
          Arham<span>Fintech</span>
        </div>
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-item ${location.pathname === item.path ? "active" : ""}`}
            >
              <span className="icon">
                {/* Simple text-based icons for demo without external deps */}
                {item.icon === "users" && "👥"}
                {item.icon === "activity" && "📈"}
                {item.icon === "dollar-sign" && "💰"}
              </span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-name">{user.name}</div>
          <div className="user-role">{user.role}</div>
          <button className="logout-btn" onClick={logout}>Sign Out</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-title">Trading Dashboard</div>
          <div className="sync-indicator" title={connected ? "SSE Connected" : "SSE Disconnected"}>
            <div className={`sync-dot ${connected ? "running" : "none"}`} />
            {connected ? "Live Updates Active" : "Offline"}
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
