import type { ReactNode } from "react";
import { AppStateProvider } from "@/lib/app-state";
import { AppShell } from "@/components/shell/AppShell";

/** Every working screen shares one provider and the sidebar shell. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppStateProvider>
      <AppShell>{children}</AppShell>
    </AppStateProvider>
  );
}
