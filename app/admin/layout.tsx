import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { APP_NAME } from "@/lib/env";
import { AdminShell } from "@/components/admin/admin-shell";
import { AppProviders } from "@/components/app/providers";

export const metadata: Metadata = { title: { template: `%s · Admin · ${APP_NAME}`, default: `Administration · ${APP_NAME}` } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const viewer = await requireAdmin();
  return (
    <AppProviders>
      <AdminShell user={{ fullName: viewer.fullName, avatarUrl: viewer.avatarUrl }}>{children}</AdminShell>
    </AppProviders>
  );
}
