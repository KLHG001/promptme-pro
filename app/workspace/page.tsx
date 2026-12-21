import { AppShell } from "@/components/AppShell";
import { ProWorkspaceView } from "@/components/ProWorkspaceView";

export default function WorkspacePage() {
  return (
    <AppShell activeView="workspace">
      <ProWorkspaceView />
    </AppShell>
  );
}
