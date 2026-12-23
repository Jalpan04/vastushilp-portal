"use client";

import React from "react";
import { ToastProvider } from "./ToastProvider";
import { AuthProvider } from "./AuthProvider";
import { SearchProvider } from "./SearchProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <SearchProvider>{children}</SearchProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
