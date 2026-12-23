"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useToast } from "./ToastProvider";

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  designation: string;
  phone: string;
  credentials: string;
  role: "employee" | "admin";
  last_seen_at: string | null;
}

export type Role = "guest" | "employee" | "admin";

interface AuthContextValue {
  role: Role;
  user: AuthUser | null;
  authReady: boolean;
  googleEnabled: boolean;
  signInOpen: boolean;
  profileOpen: boolean;
  openSignIn: () => void;
  closeSignIn: () => void;
  openProfile: () => void;
  closeProfile: () => void;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [role, setRole] = useState<Role>("guest");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          role: Role;
          user: AuthUser | null;
          googleEnabled?: boolean;
        };
        setRole(data.role || "guest");
        setUser(data.user || null);
        setGoogleEnabled(Boolean(data.googleEnabled));
      }
    } catch {
      // keep existing state when briefly offline
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setRole("guest");
      setUser(null);
      toast("Signed out — viewing as Guest");
    } catch {
      toast("Could not sign out");
    }
  }, [toast]);

  return (
    <AuthContext.Provider
      value={{
        role,
        user,
        authReady,
        googleEnabled,
        signInOpen,
        profileOpen,
        openSignIn: () => setSignInOpen(true),
        closeSignIn: () => setSignInOpen(false),
        openProfile: () => setProfileOpen(true),
        closeProfile: () => setProfileOpen(false),
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
