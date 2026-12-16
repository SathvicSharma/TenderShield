import {
  ArrowUpRight,
  Boxes,
  FileText,
  Fingerprint,
  Gauge,
  LogOut,
  Grid3x3,
  Network,
  ScanSearch,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { type ReactNode } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../lib/auth";
import { useFindings, useTender, useTenders, useTid } from "../lib/hooks";
import { useCurrentTender } from "../lib/tender";
import { NotLoaded } from "./NotLoaded";
import { Badge, Button } from "./ui";

type NavItem = { to: string; label: string; icon: ReactNode; step?: string };

// Primary objective: restructure the procurement so SMEs can compete.
const PRIMARY: NavItem[] = [
  { to: "/", label: "Tenders", icon: <Upload size={16} />, step: "01" },
  { to: "/restructuring", label: "Restructuring plan", icon: <Boxes size={16} />, step: "02" },
];

// Secondary objective: assurance on the bids received.
const ASSURANCE: NavItem[] = [
  { to: "/assurance", label: "Assurance overview", icon: <Gauge size={16} /> },
  { to: "/compliance", label: "Rules & compliance", icon: <Grid3x3 size={16} /> },
  { to: "/graph", label: "Relationship graph", icon: <Network size={16} /> },
  { to: "/intelligence", label: "Bid intelligence", icon: <ScanSearch size={16} /> },
  { to: "/findings", label: "Findings", icon: <ShieldAlert size={16} /> },
  { to: "/integrity", label: "Evidence integrity", icon: <Fingerprint size={16} /> },
];

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="brand__mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#1b3a5c" />
      <path d="M16 6 8.5 9v5.8c0 4.8 3.2 8.7 7.5 10.2 4.3-1.5 7.5-5.4 7.5-10.2V9L16 6Z" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="m12.6 15.6 2.5 2.5 4.6-4.9" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TenderPicker() {
  const tenders = useTenders();
  const { tid, setTid } = useCurrentTender();
  const navigate = useNavigate();
  return (
    <div className="tender-switch">
    <FileText size={15} />
    <select
      className="select"
      aria-label="Current tender"
      style={{ maxWidth: 380 }}
      value={tid ?? ""}
      onChange={(e) => {
        setTid(e.target.value || null);
        if (!e.target.value) navigate("/");
      }}
    >
      <option value="">{tenders.data?.length ? "Select a tender…" : "No tenders uploaded"}</option>
      {tenders.data?.map((t) => (
        <option key={t.tender_id} value={t.tender_id}>
          {t.tender_id} · {t.title}
        </option>
      ))}
    </select>
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="user-menu">
      <span title={user.email}>{user.name || user.email}</span>
      <Badge tone={user.role === "viewer" ? "outline" : "brand"}>{user.role}</Badge>
      <Button className="icon-btn" onClick={logout} aria-label="Sign out" title="Sign out" icon={<LogOut size={15} />} />
    </div>
  );
}

export function Layout() {
  const tid = useTid();
  const tender = useTender();
  const findings = useFindings();
  const location = useLocation();

  const openSignals = findings.data?.filter((f) => f.category === "INVESTIGATION_SIGNAL" && ["HIGH", "MEDIUM"].includes(f.level)).length;
  // Every page except the tender list works on a selected tender.
  const needsTender = location.pathname !== "/" && !tid;

  const link = (item: NavItem) => (
    <NavLink key={item.to} to={item.to} end={item.to === "/"} className="nav__link">
      {item.icon}
      <span>{item.label}</span>
      {item.to === "/findings" && openSignals ? (
        <span className="nav__count nav__count--alert">{openSignals}</span>
      ) : item.to === "/findings" && findings.data ? (
        <span className="nav__count">{findings.data.length}</span>
      ) : item.step ? (
        <span className="nav__step">{item.step}</span>
      ) : (
        <span />
      )}
    </NavLink>
  );

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="TenderShield home">
          <BrandMark />
          <div>
            <div className="brand__name">TenderShield</div>
            <div className="brand__tag">Procurement assurance</div>
          </div>
        </NavLink>
        <nav className="nav" aria-label="Workspace">
          <div className="nav__label">Restructure</div>
          {PRIMARY.map(link)}
          <div className="nav__label" style={{ marginTop: 10 }}>Assure the bids</div>
          {ASSURANCE.map(link)}
        </nav>
        <div className="sidebar__foot">
          <div className="sidebar__card">
            <strong><span className="chain-pulse" />Evidence anchored</strong>
            Snapshots are fingerprinted and committed to MST Testnet, so any later edit shows.
          </div>
          <a className="nav__link" href="/product" target="_blank" rel="noreferrer">
            <ArrowUpRight size={16} />
            <span>Product overview</span>
            <span />
          </a>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar__tender">
            <TenderPicker />
            {tender.data ? (
              <Badge tone="brand" dot>{tender.data.status.replace(/_/g, " ").toLowerCase()}</Badge>
            ) : null}
          </div>
          <div className="topbar__spacer" />
          <UserMenu />
        </header>
        <main className="content">{needsTender ? <NotLoaded what="tender" /> : <Outlet />}</main>
      </div>
    </div>
  );
}
