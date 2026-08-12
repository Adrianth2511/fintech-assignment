import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";

interface LoginResponse {
  token: string;
  user: { employeeId: string; name: string; email: string; role: "MANAGEMENT" | "RM" | "EMPLOYEE" };
}

export default function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState("manager@demo.com");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const resp = await api.post<LoginResponse>("/api/auth/login", { email, password });
      login(resp.token, resp.user);
    } catch (err: unknown) {
      const e = err as { message?: string; error?: string };
      setError(e.error === "INVALID_CREDENTIALS" ? "Invalid email or password" : (e.message || "Login failed"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Arham Fintech</h1>
        <p className="subtitle">Internal Trading Dashboard</p>

        {error && <div className="alert alert-error">{error}</div>}

        <form className="login-form" onSubmit={handleSubmit} id="login-form">
          <div className="form-group">
            <label className="form-label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button
            type="submit"
            id="login-submit"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>

        <div style={{ marginTop: 20, padding: "12px", background: "var(--bg)", borderRadius: "var(--radius)", fontSize: 12 }}>
          <strong>Demo credentials</strong>
          <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 4 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => { setEmail("manager@demo.com"); setPassword("demo1234"); }}>
              Management — manager@demo.com
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => { setEmail("employee1@demo.com"); setPassword("demo1234"); }}>
              RM — employee1@demo.com
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
