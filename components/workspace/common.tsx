import { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, FolderOpen, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
export function Heading({
  title,
  desc,
  action,
}: {
  title: string;
  desc: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {action}
    </div>
  );
}
export function Empty({
  title,
  desc,
  cta = true,
}: {
  title: string;
  desc: string;
  cta?: boolean;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <FolderOpen size={20} />
      </div>
      <h3>{title}</h3>
      <p>{desc}</p>
      {cta && (
        <Button asChild size="sm">
          <Link href="/workspace/studio">
            Create a campaign <ArrowRight size={14} />
          </Link>
        </Button>
      )}
    </div>
  );
}
export function Stat({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="stat">
      <small>{label}</small>
      <strong>{value}</strong>
    </div>
  );
}
export function ErrorBox({ message }: { message: string }) {
  return message ? (
    <div className="notice error-box" role="alert">
      <TriangleAlert size={17} aria-hidden="true" />
      <div>
        <strong>Action needed</strong>
        <p>{message}</p>
      </div>
    </div>
  ) : null;
}
export function DataTable({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="table-wrap" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
