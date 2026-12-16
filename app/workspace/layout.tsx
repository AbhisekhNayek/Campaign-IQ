import { Provider } from "@/components/workspace/state";
import { Shell } from "@/components/workspace/shell";
import { ToastProvider } from "@/components/workspace/toasts";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Provider>
      <ToastProvider>
        <Shell>{children}</Shell>
      </ToastProvider>
    </Provider>
  );
}
