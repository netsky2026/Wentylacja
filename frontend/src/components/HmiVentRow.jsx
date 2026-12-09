import { useEffect, useState } from "react";
import { toast } from "sonner";

export const HmiVentRow = ({ label, k, ch, t, canControl, send }) => {
  const cur = Math.round(ch[k] ?? 0);
  const [v, setV] = useState(Math.round(ch.manual?.[k] ?? cur));
  useEffect(() => { setV(Math.round(ch.manual?.[k] ?? ch[k] ?? 0)); }, [ch.id, ch.mode, ch.manual?.[k]]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (x) => {
    const n = Math.max(0, Math.min(100, Math.round(x / 5) * 5));
    if (!canControl) return toast.error(t.hmiNoControl);
    setV(n);
    send({ type: "set_vent", chamber: ch.id, value: { [k]: n } });
  };
  return (
    <div data-testid={`hmi-${ch.id}-vent-${k}`}>
      <div className="flex items-end justify-between" style={{ marginBottom: 6 }}>
        <span className="hmi-label">{label}</span>
        <span className="font-head" style={{ fontSize: "calc(var(--k, 1) * 22px)", fontWeight: 700, lineHeight: 1 }}>{cur}<span className="hmi-unit">%</span></span>
      </div>
      <div className="hmi-bar"><div style={{ width: `${cur}%` }} /></div>
      <div className={`hmi-vent-ctl hmi-vent-ctl-sm ${canControl ? "" : "locked"}`}>
        <button onClick={() => go(0)} data-testid={`hmi-${ch.id}-vent-${k}-0`}>0%</button>
        <button onClick={() => go(v - 5)} data-testid={`hmi-${ch.id}-vent-${k}-minus`}>−5</button>
        <input type="range" min={0} max={100} step={5} value={v} disabled={!canControl} onChange={(e) => setV(Number(e.target.value))}
          onMouseUp={(e) => go(Number(e.target.value))} onTouchEnd={(e) => go(Number(e.target.value))} onKeyUp={(e) => go(Number(e.target.value))} data-testid={`hmi-${ch.id}-vent-${k}-slider`} />
        <button onClick={() => go(v + 5)} data-testid={`hmi-${ch.id}-vent-${k}-plus`}>+5</button>
        <button onClick={() => go(100)} data-testid={`hmi-${ch.id}-vent-${k}-100`}>100%</button>
      </div>
      {v !== cur && <div style={{ fontSize: "calc(var(--k, 1) * 11px)", color: "var(--muted)", marginTop: 4 }} data-testid={`hmi-${ch.id}-vent-${k}-target`}>{t.hmiTarget}: {v}%</div>}
    </div>
  );
};
