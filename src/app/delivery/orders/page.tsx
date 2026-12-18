import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function DeliveryOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; tab?: string }>;
}) {
  const sp = await searchParams;
  const slug = sp.name || "house190hamburgueria";
  const initialTab = sp.tab as
    | "kanban"
    | "pdv"
    | "menu"
    | "coupons"
    | "zones"
    | "settings"
    | undefined;

  return <AdminDashboard slug={slug} initialTab={initialTab} />;
}
