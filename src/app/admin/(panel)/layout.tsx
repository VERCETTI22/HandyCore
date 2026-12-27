import { AdminShell } from "@/components/admin/shell";
import { requireAdmin } from "@/lib/server/auth";
import { countOrders } from "@/lib/server/orders";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const counts = await countOrders();
  return (
    <AdminShell
      admin={{ name: admin.name, isOwner: admin.role === "owner" }}
      newOrders={counts.new}
    >
      {children}
    </AdminShell>
  );
}
