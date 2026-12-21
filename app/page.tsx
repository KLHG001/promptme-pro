import { AppShell } from "@/components/AppShell";
import { SeekerDirectoryView } from "@/components/SeekerDirectoryView";

export default function HomePage() {
  return (
    <AppShell activeView="seeker">
      <SeekerDirectoryView />
    </AppShell>
  );
}
