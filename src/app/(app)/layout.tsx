import { TopBar } from "@/components/layout/top-bar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col print:block print:min-h-0">
      <TopBar />
      <main className="flex-1">{children}</main>
    </div>
  );
}
