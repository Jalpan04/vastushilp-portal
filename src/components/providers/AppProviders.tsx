"use client";

import React from "react";
import { ToastProvider } from "./ToastProvider";
import { AuthProvider, type InitialAuthState } from "./AuthProvider";
import { SearchProvider } from "./SearchProvider";

export function AppProviders({
  children,
  initialAuth,
}: {
  children: React.ReactNode;
  initialAuth?: InitialAuthState;
}) {
  return (
    <ToastProvider>
      <AuthProvider initialAuth={initialAuth}>
        <SearchProvider>{children}</SearchProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
