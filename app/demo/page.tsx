import type { Metadata } from "next";
import { LiveDemo } from "@/components/demo/live-demo";
import "./demo.css";

export const metadata: Metadata = {
  title: "Live demo",
  description: "Run and verify a synthetic campaign in the CampaignIQ planner.",
};

export default function DemoPage() {
  return <LiveDemo />;
}
