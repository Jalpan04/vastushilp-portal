"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { BackLink } from "@/components/ui/BackLink";
import { useAuth } from "@/components/providers/AuthProvider";
import { CopyButton } from "@/components/ui/InlineCopy";
import { FloodButton } from "@/components/ui/Button";

export default function SignaturePage() {
  const { user, openSignIn } = useAuth();
  const [name, setName] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [credentials, setCredentials] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState(
    "'SANGATH', Architect Balkrishna Doshi Marg, Thaltej Opp. TV Tower, Ahmedabad 380054, Gujarat, India"
  );
  const [website, setWebsite] = useState("https://www.vssangath.org");

  const prefilledRef = useRef(false);

  useEffect(() => {
    if (user && !prefilledRef.current) {
      prefilledRef.current = true;
      setName(user.name || "");
      setDesignation(user.designation || "");
      setPhone(user.phone || "");
      setCredentials(user.credentials || "");
      setEmail(user.email || "");
    }
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : { settings: {} }))
      .then((d: { settings: Record<string, string> }) => {
        if (d.settings?.signature_address) setAddress(d.settings.signature_address);
        if (d.settings?.signature_website && /^https?:\/\//i.test(d.settings.signature_website.trim())) {
          setWebsite(d.settings.signature_website.trim());
        }
      })
      .catch(() => {});
  }, [user]);

  const backLink = <BackLink fallbackHref="/library/misc" />;

  if (!user) {
    return (
      <div className="container page-section">
        {backLink}
        <div className="page-header">
          <h1 className="page-title">Email Signature</h1>
        </div>
        <div className="access-gate">
          <div className="row" style={{ marginBottom: 10 }}>
            <Lock size={18} strokeWidth={1.65} />
            <h2>Employee Access Required</h2>
          </div>
          <p className="secondary text-sm" style={{ marginBottom: 16 }}>
            Sign in with your studio account to generate your email signature.
          </p>
          <FloodButton size="sm" onClick={openSignIn}>Sign In</FloodButton>
        </div>
      </div>
    );
  }

  const safeWebsite = /^https?:\/\//i.test(website.trim()) ? website.trim() : "https://www.vssangath.org";
  const sigHtml = `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Poppins,Arial,sans-serif;font-size:13px;line-height:1.45;color:#000000;border-collapse:collapse;">
  <tr>
    <td style="padding-bottom:8px;border-bottom:1px solid #000000;">
      <strong style="font-size:15px;font-weight:600;letter-spacing:-0.01em;">${escapeHtml(name)}</strong><br/>
      <span style="color:#525252;">${escapeHtml(designation)}${credentials ? ` &middot; ${escapeHtml(credentials)}` : ""}</span>
    </td>
  </tr>
  <tr>
    <td style="padding-top:8px;font-size:12px;color:#333333;">
      <strong style="color:#000000;">Vastushilpa SANGATH LLP</strong><br/>
      ${escapeHtml(address)}<br/>
      ${phone ? `T: ${escapeHtml(phone)} &middot; ` : ""}<a href="mailto:${escapeHtml(email)}" style="color:#000000;text-decoration:none;">${escapeHtml(email)}</a> &middot; <a href="${escapeHtml(safeWebsite)}" style="color:#a8424d;text-decoration:none;">${escapeHtml(safeWebsite.replace(/^https?:\/\//, ""))}</a>
    </td>
  </tr>
</table>`;

  const sigPlain = [
    name,
    `${designation}${credentials ? ` | ${credentials}` : ""}`,
    "Vastushilpa SANGATH LLP",
    address,
    `${phone ? `T: ${phone} | ` : ""}${email} | ${website}`,
  ].join("\n");

  return (
    <div className="container page-section">
      {backLink}
      <div className="page-header">
        <h1 className="page-title">Email Signature</h1>
        <div className="row">
          <CopyButton text={sigPlain} html={sigHtml} label="Copy Signature" />
          <CopyButton text={sigHtml} label="Copy HTML" variant="ghost" />
        </div>
      </div>

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="card stack-md">
          <label className="field">
            <span className="field-label">Full Name</span>
            <input className="input-box" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Designation</span>
            <input className="input-box" value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Credentials</span>
            <input className="input-box" value={credentials} onChange={(e) => setCredentials(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Direct Phone</span>
            <input className="input-box" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Official Email</span>
            <input className="input-box" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
        </div>

        <div className="card stack-md" style={{ padding: 28 }}>
          <div className="section-label">Preview</div>
          <div dangerouslySetInnerHTML={{ __html: sigHtml }} />
        </div>
      </div>
    </div>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
