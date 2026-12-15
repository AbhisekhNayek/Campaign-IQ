import Link from "next/link";
export function Mark() {
  return (
    <svg
      aria-hidden="true"
      width="31"
      height="31"
      viewBox="0 0 32 32"
      fill="currentColor"
    >
      <path d="M3 22 14 3h6L9 22zm8 5L23 6l3 5-9 16zm9 0 8-14 3 5-5 9z" />
    </svg>
  );
}
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="CampaignIQ home">
      <Mark />
      <span>
        Campaign<span className="brand-iq">IQ</span>
      </span>
    </Link>
  );
}
