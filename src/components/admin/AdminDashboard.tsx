"use client";

import { useState } from "react";
import type { EmailStatus } from "@/modules/directory";
import { AdminDirectoryManager } from "./AdminDirectoryManager";
import { AdminLoginForm } from "./AdminLoginForm";

interface AdminDashboardProps {
  initialAuthenticated: boolean;
  emailStatuses: EmailStatus[];
}

export function AdminDashboard({
  initialAuthenticated,
  emailStatuses,
}: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);

  if (!authenticated) {
    return <AdminLoginForm onSuccess={() => setAuthenticated(true)} />;
  }

  return (
    <AdminDirectoryManager
      emailStatuses={emailStatuses}
      onSignedOut={() => setAuthenticated(false)}
    />
  );
}
