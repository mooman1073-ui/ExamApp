type IconName = "brand" | "diplomas" | "exams" | "account" | "audit" | "brain" | "steps";

/** Renders the line icons used in the authentication and dashboard navigation. */
export function InterfaceIcon({ name, size = 24 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    brand: <><path d="M3 5h6l2 2h10a1 1 0 0 1 1 1v11H2V6a1 1 0 0 1 1-1Z"/><path d="m10 10-3 3 3 3m4-6 3 3-3 3"/></>,
    diplomas: <><path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v5c3.5 3 8.5 3 12 0v-5m4-2v7"/></>,
    exams: <path d="M12 20V7C10 4 7 4 2 4v14c5 0 8 0 10 2Zm0-13c2-3 5-3 10-3v4m-1 7v3c-4 0-7 0-9 2m4-8 2 2 4-4"/>,
    account: <><circle cx="12" cy="7" r="5"/><path d="M3 23v-2a9 9 0 0 1 18 0v2"/></>,
    audit: <path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01"/>,
    brain: <path d="M12 6c-2-5-7-3-7 1-3 1-3 5-1 6-2 4 2 7 5 6 2 2 3 0 3-2V6Zm0 0c2-5 7-3 7 1 3 1 3 5 1 6 2 4-2 7-5 6-2 2-3 0-3-2M5 7l2 2m12-2-2 2m-13 4h3m13 0h-3m-8 6v-3m6 3v-3"/>,
    steps: <><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M7 12h.01M12 12h.01M17 12h.01"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
