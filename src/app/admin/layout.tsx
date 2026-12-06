import SideNav from "@/components/admin/SideNav";
import AuthProvider from "../AuthProvider";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let session = null;
  try {
    session = await getServerSession(authOptions);
  } catch {
    // Missing or invalid auth configuration must never expose the admin tree.
  }
  if (!session) redirect("/login");

  return (
    <AuthProvider>
    <div className="min-h-screen flex font-sans bg-slateUI text-white">
      <SideNav />
      <main className="flex-grow p-8 overflow-auto">
        {children}
      </main>
    </div>
    </AuthProvider>
  );
}
