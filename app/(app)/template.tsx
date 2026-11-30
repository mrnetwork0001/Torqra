import type { ReactNode } from "react";

/** Re-mounts on every navigation inside the app, so each screen rises in. */
export default function AppTemplate({ children }: { children: ReactNode }) {
  return <div className="page-in">{children}</div>;
}
