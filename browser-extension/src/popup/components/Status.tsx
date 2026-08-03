export default function Status({ health }: { health: "unknown" | "ok" | "fail" }) {
  const map: Record<string, [string, string]> = {
    unknown: ["#999999", "checking"],
    ok: ["var(--ok)", "connected"],
    fail: ["var(--danger)", "offline"]
  };
  const [color, label] = map[health];
  return (
    <span className="qc-status">
      <span className="qc-dot" style={{ background: color }} />
      {label}
    </span>
  );
}
