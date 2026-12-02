import { ToastProvider } from "@/components/ui/toast";
import { AppNav } from "@/components/app-nav";
import { ComplianceFooter } from "@/components/compliance-footer";
import { ShellStartup } from "@/components/shell/startup";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <ToastProvider>
    <AppNav />
    <main className="kt-main" id="main-content" tabIndex={-1}><ShellStartup>{children}</ShellStartup></main>
    <ComplianceFooter />
  </ToastProvider>;
}
