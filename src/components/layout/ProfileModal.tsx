"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { FloodButton } from "@/components/ui/Button";
import { useAuth } from "@/components/providers/AuthProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { ROLE_LABELS } from "@/lib/roles";

export function ProfileModal() {
  const { user, profileOpen, closeProfile, refreshAuth } = useAuth();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [credentials, setCredentials] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profileOpen && user) {
      setName(user.name || "");
      setDesignation(user.designation || "");
      setPhone(user.phone || "");
      setCredentials(user.credentials || "");
      setCurrentPassword("");
      setNewPassword("");
      setError("");
    }
  }, [profileOpen, user]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          designation,
          phone,
          credentials,
          ...(newPassword ? { current_password: currentPassword, new_password: newPassword } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not update profile.");
        return;
      }
      await refreshAuth();
      closeProfile();
      toast("Profile updated");
    } catch {
      setError("Could not reach server.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={profileOpen} onClose={closeProfile} title="Profile & Password">
      <form onSubmit={(e) => void handleSave(e)} className="stack-md">
        <div className="row-between">
          <span className="badge">{ROLE_LABELS[user.role]}</span>
          {user.email && <span className="tabular muted text-xs">{user.email}</span>}
        </div>

        <label className="field">
          <span className="field-label">Full Name</span>
          <input required className="input-box" value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        <div className="grid-2">
          <label className="field">
            <span className="field-label">Designation</span>
            <input className="input-box" value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Phone</span>
            <input className="input-box" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
        </div>

        <label className="field">
          <span className="field-label">Credentials (Signature)</span>
          <input className="input-box" value={credentials} onChange={(e) => setCredentials(e.target.value)} placeholder="B.Arch, CEPT" />
        </label>

        <div style={{ borderTop: "1px solid var(--hairline)", paddingTop: 14 }} className="stack-sm">
          <div className="section-label">Change Password (optional)</div>
          <div className="grid-2">
            <label className="field">
              <span className="field-label">Current Password</span>
              <input
                type={showPw ? "text" : "password"}
                className="input-box"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required to change"
              />
            </label>
            <label className="field">
              <span className="field-label">New Password</span>
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  type={showPw ? "text" : "password"}
                  className="input-box"
                  style={{ paddingRight: 34 }}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 4 chars"
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                  style={{ position: "absolute", right: 2 }}
                >
                  {showPw ? <EyeOff size={14} strokeWidth={1.65} /> : <Eye size={14} strokeWidth={1.65} />}
                </button>
              </div>
            </label>
          </div>
        </div>

        {error && <div className="field-error">{error}</div>}

        <div className="row" style={{ justifyContent: "flex-end", paddingTop: 4 }}>
          <FloodButton type="submit" loading={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </FloodButton>
        </div>
      </form>
    </Modal>
  );
}
