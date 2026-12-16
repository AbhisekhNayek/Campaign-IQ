import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import "./interface.css";
export const metadata: Metadata = {
  title: {
    default: "CampaignIQ — Marketing decision intelligence",
    template: "%s · CampaignIQ",
  },
  description:
    "Evidence-driven budget allocation and independent campaign verification.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={GeistSans.variable + " " + GeistMono.variable}
    >
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=JSON.parse(localStorage.getItem('ciq.preferences.v1')||'{}');document.documentElement.classList.toggle('dark',p.theme==='dark'||(p.theme==='system'&&matchMedia('(prefers-color-scheme:dark)').matches))}catch{}",
          }}
        />
        <a href="#main" className="skip">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
