import { useEffect, useState, type ReactNode } from "react";
import { CalendarCheck, CircleAlert, Inbox, LoaderCircle } from "lucide-react";
import "./loading.css";

export function Spinner() {
  return <LoaderCircle size={17} aria-hidden="true" className="inline-block motion-safe:animate-spin" />;
}

export function ButtonLoading({ children }: { children: ReactNode }) {
  return <span role="status" className="inline-flex items-center gap-2"><Spinner />{children}</span>;
}

export function RequestError({ message, retry = () => window.location.reload() }: { message: string; retry?: () => void }) {
  return <div className="bkl-message" role="alert"><CircleAlert size={19} aria-hidden="true" />{message}
    <button type="button" onClick={retry}>Try again</button></div>;
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="bkl-message"><Inbox size={20} aria-hidden="true" />{children}{action}</div>;
}

function Status({ label }: { label: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);
  return <span role="status" className={slow ? "bkl-slow" : "sr-only"}>
    {slow ? "This is taking longer than usual. Still connecting..." : label}
  </span>;
}

export function WorkspaceLoading({ label = "Preparing your workspace..." }: { label?: string }) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setExpired(true), 45000);
    return () => window.clearTimeout(timer);
  }, []);
  return <div className="bkl-screen">
    <strong><CalendarCheck size={34} aria-hidden="true" />BookifyKE.</strong>
    {expired ? <RequestError message="We couldn't finish loading." /> :
      <><span aria-hidden="true">{label}</span><div className="bkl-track" /><Status label={label} /></>}
  </div>;
}

const repeat = (n: number, render: (i: number) => ReactNode) => Array.from({length:n}, (_,i) => render(i));
function Line({width = "100%"}: {width?: string}) {
  return <span className="bkl-fill" style={{ width }} />;
}

export function SkeletonRows({columns, profile = false}: {columns: number; profile?: boolean}) {
  return <>{repeat(5, row => <tr key={row}>{repeat(columns, col =>
    <td key={col}>
      {row === 0 && col === 0 && <Status label="Loading records..." />}
      <div className="bkl-row" aria-hidden="true">{profile && !col && <span className="bkl-fill bkl-avatar" />}
        <Line width={["67%","82%","54%"][(row+col)%3]} /></div>
    </td>)}</tr>)}</>;
}

type Shape = "cards" | "profiles" | "calendar" | "chart" | "rows" | "services" | "form";
export function Skeleton({ kind = "rows", count = 4, label = "Loading records..." }:
  {kind?: Shape; count?: number; label?: string}) {
  return <div className={"bkl-wrap bkl-" + kind}>
    <Status label={label} />
    <div className="bkl-body" aria-hidden="true">
      {kind === "calendar" ? repeat(40,i => <div key={i}>{(i < 5 || i%7 === 2 || i%9 === 0) && <Line />}</div>) :
       kind === "chart" ? [28,47,32,65,57,72,54,83,62,94,71,80].map((height,i) =>
         <span key={i} className="bkl-fill" style={{height:height+"%"}} />) :
       repeat(count, i => <div key={i} className="bkl-unit">
         {kind === "profiles" && <span className="bkl-fill bkl-avatar" />}
         <Line width={i%2 ? "48%" : "62%"} /><Line width={kind === "rows" ? "32%" : "88%"} />
         {kind !== "form" && <Line width="36%" />}
       </div>)}
    </div>
  </div>;
}
