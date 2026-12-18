import { Sidebar } from "@/components/sidebar";
import { ToastProvider } from "@/components/toast";
import { Topbar } from "@/components/topbar";
import { permittedViews, views, workspaceUser } from "@/lib/workspace";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await workspaceUser();
  const items = permittedViews(user.role).map((key) => ({
    key,
    label: views[key],
  }));
  return (
    <ToastProvider>
      <div className="shell">
        <a className="skip" href="#content">
          Skip to content
        </a>
        <Sidebar role={user.role} name={user.name} items={items} />
        <div className="main-column">
          <Topbar role={user.role} items={items} />
          <main id="content" className="content">
            {children}
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
