import Image from "next/image";
import type { ReactNode } from "react";
import type { User } from "@/lib/api";
import { InterfaceIcon } from "./interface-icon";

export type DashboardSection = "diplomas" | "exams" | "history" | "account" | "audit";

/** Provides the dashboard navigation and profile menu for the signed-in account. */
export function DashboardLayout({ user, selected, onSelect, onLogout, children }: {
  user: User;
  selected: DashboardSection;
  onSelect: (section: DashboardSection) => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
  const navigation: { key: DashboardSection; label: string; icon: "diplomas" | "exams" | "account" | "audit" }[] = [
    { key: "diplomas", label: "Diplomas", icon: "diplomas" },
    ...(isAdmin ? [{ key: "exams", label: "Exams", icon: "exams" } as const] : []),
    { key: "account", label: "Account Settings", icon: "account" },
    ...(isAdmin
      ? [{ key: "audit", label: "Audit Log", icon: "audit" } as const]
      : []),
  ];

  return <div className={"dashboard" + (isAdmin ? " dashboard-admin" : "")}>
    <aside className="dashboard-sidebar">
      <div className="product-logo">
        <Image src="/design/elevate-logo.png" alt="Elevate" width={194} height={45} priority />
        <span className="product-name"><InterfaceIcon name="brand" size={30} />Exam App</span>
      </div>
      <nav aria-label={isAdmin ? "Admin dashboard" : "Student dashboard"} className="dashboard-navigation">
        {navigation.map(({ key, label, icon }) => <button type="button" key={key} aria-current={selected === key ? "page" : undefined}
          onClick={() => onSelect(key)}><InterfaceIcon name={icon} />{label}</button>)}
      </nav>
      <details className="profile-menu">
        <summary>
          {user.profilePhoto
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={user.profilePhoto} alt="" className="profile-avatar" />
            : <span className="profile-avatar" aria-hidden="true">{(user.firstName || user.username).slice(0, 1).toUpperCase()}</span>}
          <span className="profile-identity"><strong>{user.firstName || user.username}</strong><small>{user.email}</small></span>
        </summary>
        <div className="profile-actions">
          <button onClick={() => onSelect("account")}>Account</button>
          <button onClick={() => onSelect("diplomas")}>Dashboard</button>
          {!isAdmin && <button onClick={() => onSelect("history")}>Results</button>}
          <button className="danger-link" onClick={onLogout}>Logout</button>
        </div>
      </details>
    </aside>
    <main className="dashboard-main">{children}</main>
  </div>;
}
