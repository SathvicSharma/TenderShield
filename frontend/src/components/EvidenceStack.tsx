/**
 * The evidence bundle drawn as a 3D stack: one plate per hashed component, with the snapshot
 * (the hash of all of them) sealing the top. Hovering the stack spreads the plates apart; a
 * changed component slides out of line in red. CSS 3D transforms only, no WebGL.
 */
import { useState } from "react";

export type Layer = { key: string; label: string; state?: "intact" | "changed" };

export function EvidenceStack({
  layers,
  status,
  size = 150,
}: {
  layers: Layer[];
  status: "idle" | "ok" | "bad" | "empty";
  size?: number;
}) {
  const [focus, setFocus] = useState<string | null>(null);
  return (
    <div className={`estack estack--${status}`} style={{ ["--plate" as string]: `${size}px` }}>
      <div className="estack__stage" aria-hidden>
        <div className="estack__scene">
          {layers.map((l, i) => (
            <div
              key={l.key}
              className={`estack__plate${l.state === "changed" ? " is-changed" : ""}${focus === l.key ? " is-focus" : ""}`}
              style={{ ["--i" as string]: i }}
            >
              <span className="estack__edge" />
            </div>
          ))}
          <div className="estack__plate estack__plate--seal" style={{ ["--i" as string]: layers.length }}>
            <span className="estack__edge" />
            <svg viewBox="0 0 24 24" className="estack__glyph">
              {status === "bad" ? (
                <path d="M7 7l10 10M17 7 7 17" />
              ) : (
                <path d="M6.5 12.5l3.5 3.5 7.5-8" />
              )}
            </svg>
          </div>
        </div>
      </div>
      <ul className="estack__legend">
        <li className="estack__legend-seal">
          <i />
          Snapshot
        </li>
        {[...layers].reverse().map((l) => (
          <li
            key={l.key}
            className={l.state === "changed" ? "is-changed" : undefined}
            onPointerEnter={() => setFocus(l.key)}
            onPointerLeave={() => setFocus(null)}
          >
            <i />
            {l.label}
            {l.state && <em>{l.state}</em>}
          </li>
        ))}
      </ul>
    </div>
  );
}
