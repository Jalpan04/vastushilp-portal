"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useToast } from "./ToastProvider";
import type { Role, StaffRole } from "@/lib/roles";

export type { Role, StaffRole };

export interface AuthUser {
  id: number;
  email: string;
  name: string;
  designation: string;
  phone: string;
  credentials: string;
  role: StaffRole;
  last_seen_at: string | null;
}

export interface InitialAuthState {
  role: Role;
  user: AuthUser | null;
  googleEnabled: boolean;
}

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

export function AuthProvider({
  children,
  initialAuth,
}: {
  children: React.ReactNode;
  initialAuth?: InitialAuthState;
}) {
  const { toast } = useToast();
  const [role, setRole] = useState<Role>(initialAuth?.role ?? "guest");
  const [user, setUser] = useState<AuthUser | null>(initialAuth?.user ?? null);
  const [authReady, setAuthReady] = useState(Boolean(initialAuth));
  const [googleEnabled, setGoogleEnabled] = useState(Boolean(initialAuth?.googleEnabled));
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
    if (!initialAuth) {
      void refreshAuth();
    }
  }, [initialAuth, refreshAuth]);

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
