"use client";

import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { hasConsoleAccess, type Role } from "@/lib/roles";

export function WelcomeGate() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [enteringIntern, setEnteringIntern] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        user?: { name?: string; role?: string };
      };
      if (!res.ok) {
        setError(data.error || "Invalid name or password.");
        return;
      }
      const nextRoute =
        data.user?.role && hasConsoleAccess(data.user.role as Role) ? "/admin" : "/";
      window.location.assign(nextRoute);
    } catch {
      setError("Could not reach the studio server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleIntern = async () => {
    setError("");
    setEnteringIntern(true);
    try {
      const res = await fetch("/api/auth/intern", { method: "POST" });
      if (!res.ok) {
        setError("Could not start intern session. Try again.");
        setEnteringIntern(false);
        return;
      }
      window.location.assign("/");
    } catch {
      setError("Could not reach the studio server.");
      setEnteringIntern(false);
    }
  };

  return (
    <div className="welcome-screen">
      <div className="welcome-sheet">
        <div className="welcome-brand">
          <img
            src="/brand/sangath-sun-red.png"
            alt="Vastushilpa SANGATH LLP"
            className="welcome-emblem"
          />
          <div className="welcome-firm">Vastushilpa SANGATH LLP</div>
          <h1 className="welcome-title">Studio Portal</h1>
        </div>

        <div className="welcome-divider" />

        <form onSubmit={(e) => void handleSignIn(e)} className="welcome-form">
          <label className="welcome-field">
            <span className="welcome-label">Name</span>
            <input
              type="text"
              required
              autoFocus
              autoComplete="username"
              className="welcome-input"
              placeholder="Enter your name"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </label>

          <label className="welcome-field">
            <span className="welcome-label">Password</span>
            <div className="welcome-pw-wrap">
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                className="welcome-input welcome-input-pw"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-ghost btn-icon welcome-pw-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff size={15} strokeWidth={1.65} />
                ) : (
                  <Eye size={15} strokeWidth={1.65} />
                )}
              </button>
            </div>
          </label>

          {error && <div className="field-error" role="alert">{error}</div>}

          <button
            type="submit"
            className="welcome-btn-primary"
            disabled={submitting || enteringIntern}
          >
            {submitting ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div className="welcome-or">
          <span>or</span>
        </div>

        <button
          type="button"
          className="welcome-btn-secondary"
          disabled={submitting || enteringIntern}
          onClick={() => void handleIntern()}
        >
          {enteringIntern ? "Opening..." : "Continue as Intern"}
        </button>

        <p className="welcome-foot">
          Studio network only. Interns can view onboarding and standards without signing in.
        </p>
      </div>
    </div>
  );
}
