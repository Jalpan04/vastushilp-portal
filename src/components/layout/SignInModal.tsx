"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { FloodButton } from "@/components/ui/Button";
import { useAuth } from "@/components/providers/AuthProvider";
import { hasConsoleAccess, type Role } from "@/lib/roles";
import { useToast } from "@/components/providers/ToastProvider";

export function SignInModal() {
  const router = useRouter();
  const { signInOpen, closeSignIn, googleEnabled, refreshAuth } = useAuth();
  const { toast } = useToast();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = (await res.json()) as { error?: string; user?: { name: string; role?: string } };
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      await refreshAuth();
      closeSignIn();
      setPassword("");
      setShowPassword(false);
      toast(`Signed in as ${data.user?.name || identifier}`);
      if (data.user?.role && hasConsoleAccess(data.user.role as Role)) {
        router.push("/admin");
      }
    } catch {
      setError("Could not reach the studio server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={signInOpen} onClose={closeSignIn} title="Studio Sign In">
      {googleEnabled && (
        <div style={{ marginBottom: 16 }}>
          <a href="/api/auth/google" className="btn btn-hairline" style={{ width: "100%" }}>
            Continue with Google Workspace
          </a>
          <div className="tabular muted text-xs" style={{ textAlign: "center", margin: "12px 0" }}>
            OR STUDIO NAME
          </div>
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="stack-md">
        <label className="field">
          <span className="field-label">Name</span>
          <input
            type="text"
            required
            autoFocus
            className="input-box"
            placeholder="Enter your name (e.g. Jacob)"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <input
              type={showPassword ? "text" : "password"}
              required
              className="input-box"
              style={{ paddingRight: 36 }}
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              style={{ position: "absolute", right: 2 }}
            >
              {showPassword ? <EyeOff size={15} strokeWidth={1.65} /> : <Eye size={15} strokeWidth={1.65} />}
            </button>
          </div>
        </label>
        {error && <div className="field-error">{error}</div>}
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 4 }}>
          <FloodButton type="submit" loading={submitting}>
            {submitting ? "Signing In..." : "Sign In"}
          </FloodButton>
        </div>
      </form>
    </Modal>
  );
}
