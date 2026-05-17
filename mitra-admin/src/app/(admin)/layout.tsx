// ============================================================================
// MITRA Admin — Authenticated Layout (todas as páginas admin)
// ============================================================================
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { getStaffUser } from "@/lib/supabase-server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Guard server-side: bloqueia render de qualquer página admin para
  // não-staff (defesa em profundidade — não confia só no middleware/backend).
  const staff = await getStaffUser();
  if (!staff) redirect("/login");

  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="pl-64">
        <div className="p-6 max-w-7xl mx-auto">
          <ErrorBoundary>{children}</ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
