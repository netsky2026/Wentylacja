import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, Info } from "lucide-react";
import { chName } from "@/api";
import { HmiChamberCard } from "@/components/HmiChamberCard";
import { CycleCard } from "@/components/CycleCard";

const VentRow = ({ label, k, ch, t, manual, canControl, send }) => {
  const cur = Math.round(ch[k] ?? 0);
  const [v, setV] = useState(Math.round(ch.manual?.[k] ?? cur));
  useEffect(() => { setV(Math.round(ch.manual?.[k] ?? ch[k] ?? 0)); }, [ch.id, ch.mode, ch.manual?.[k]]); // eslint-disable-line react-hooks/exhaustive-deps
  const can = manual && canControl;
  const go = (x) => {
    const n = Math.max(0, Math.min(100, Math.round(x / 5) * 5));
    if (!can) return toast.error(canControl ? t.hmiAutoHint : t.hmiNoControl);
    setV(n);
    send({ type: "set_vent", chamber: ch.id, value: { [k]: n } });
  };
  return (
    <div className="panel hmi-vent" data-testid={`hmi-vent-${k}`}>
      <div className="flex items-end justify-between" style={{ marginBottom: 8 }}>
        <span className="hmi-label">{label}</span>
        <span className="font-head" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1 }}>{cur}<span className="hmi-unit">%</span></span>
      </div>
      <div className="hmi-bar"><div style={{ width: `${cur}%` }} /></div>
      <div className={`hmi-vent-ctl ${can ? "" : "locked"}`}>
        <button onClick={() => go(0)} data-testid={`hmi-vent-${k}-0`}>0%</button>
        <button onClick={() => go(v - 5)} data-testid={`hmi-vent-${k}-minus`}>−5</button>
        <input type="range" min={0} max={100} step={5} value={v} disabled={!can} onChange={(e) => setV(Number(e.target.value))}
          onMouseUp={(e) => go(Number(e.target.value))} onTouchEnd={(e) => go(Number(e.target.value))} data-testid={`hmi-vent-${k}-slider`} />
        <button onClick={() => go(v + 5)} data-testid={`hmi-vent-${k}-plus`}>+5</button>
        <button onClick={() => go(100)} data-testid={`hmi-vent-${k}-100`}>100%</button>
      </div>
      {can && v !== cur && <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 6 }}>{t.hmiTarget}: {v}%</div>}
    </div>
  );
};

export const HmiDetail = ({ t, ch, chambers, dev, canControl, send, setSelected, onBack, wide }) => {
  const manual = ch.mode === "manual";
  const vents = [["curtain_right", t.curtainRightFull], ["curtain_left", t.curtainLeftFull], ["chimney", t.chimney]]
    .map(([k, l]) => <VentRow key={k} label={l} k={k} ch={ch} t={t} manual={manual} canControl={canControl} send={send} />);
  const cycle = dev && <div className="panel mt-3" style={{ padding: 0, border: "none" }}><CycleCard t={t} ch={ch} deviceId={dev.device_id} canEdit={canControl} /></div>;
  if (!wide) return (
    <div data-testid="hmi-detail" className="fade-in space-y-3">
      <button className="panel hmi-back font-head" onClick={onBack} data-testid="hmi-back"><ChevronLeft size={16} /> {t.hmiBack}</button>
      <HmiChamberCard ch={ch} t={t} dev={dev} canControl={canControl} send={send} />
      <div className="panel flex items-center gap-2" style={{ padding: "9px 14px", fontSize: 12, color: manual ? "var(--warn-text)" : "var(--muted)" }} data-testid="hmi-detail-hint">
        <Info size={14} /> {manual ? t.hmiManualHint : t.hmiAutoHint}</div>
      {vents}
      {cycle}
    </div>
  );
  return (
    <div data-testid="hmi-detail" className="fade-in">
      <div className="hmi-detail-head mb-3">
        <button className="panel hmi-back font-head" onClick={onBack} data-testid="hmi-back"><ChevronLeft size={16} /> {t.hmiBack}</button>
        <div className="panel hmi-tabs">
          {chambers.map((c) => (
            <button key={c.id} onClick={() => setSelected(c.id)} data-testid={`hmi-tab-${c.id}`}
              className={`font-head ${c.id === ch.id ? "on" : ""} ${c.alarm ? "alarm" : ""}`}>{chName(t, dev, c.id)}</button>
          ))}
        </div>
      </div>
      <div className="hmi-detail-grid">
        <div><HmiChamberCard ch={ch} t={t} dev={dev} canControl={canControl} send={send} /></div>
        <div className="hmi-detail-col">
          <div className="panel flex items-center gap-2" style={{ padding: "9px 14px", fontSize: 12, color: manual ? "var(--warn-text)" : "var(--muted)" }} data-testid="hmi-detail-hint">
            <Info size={14} /> {manual ? t.hmiManualHint : t.hmiAutoHint}</div>
          {vents}
        </div>
      </div>
      {cycle}
    </div>
  );
};
