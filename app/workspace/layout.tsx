import { Provider } from "@/components/workspace/state";
import { Shell } from "@/components/workspace/shell";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Provider>
      <Shell>{children}</Shell>
    </Provider>
  );
}
