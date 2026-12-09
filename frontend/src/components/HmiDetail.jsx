import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, Thermometer, Wind, Droplets, Target, Info } from "lucide-react";
import { chName } from "@/api";
import { ModeToggle, HmiChamberCard } from "@/components/HmiChamberCard";
import { CycleCard } from "@/components/CycleCard";

const Big = ({ icon, label, value, unit, warn, sub, testid }) => (
  <div className="panel hmi-big" data-testid={testid}>
    <span className="hmi-label flex items-center gap-1">{icon}{label}</span>
    <span className="font-head" style={{ fontSize: 52, fontWeight: 700, lineHeight: 1, color: warn ? "var(--accent)" : "var(--text)" }}>
      {value}<span className="hmi-unit" style={{ fontSize: 18 }}>{unit}</span></span>
    {sub && <span className="flex items-center gap-1" style={{ fontSize: 12, color: "var(--muted)" }}>{sub}</span>}
  </div>
);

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
        <div className="panel" style={{ minWidth: 230, padding: 0, border: "none" }}><ModeToggle ch={ch} t={t} dev={dev} canControl={canControl} send={send} /></div>
      </div>
      <div className="hmi-detail-grid">
        <div className="hmi-detail-col">
          <Big icon={<Thermometer size={12} />} label={t.tempLabel} value={ch.temp?.toFixed(1)} unit="°C" warn={ch.temp_alarm} testid="hmi-detail-temp"
            sub={<><Target size={12} /> {t.setpoint}: {ch.setpoint?.toFixed(1)}°C</>} />
          <Big icon={<Wind size={12} />} label={t.co2} value={Math.round(ch.co2)} unit="ppm" warn={ch.co2_alarm} testid="hmi-detail-co2" />
          <Big icon={<Droplets size={12} />} label={t.humidity} value={ch.humidity?.toFixed(1)} unit="%" warn={ch.humidity_alarm} testid="hmi-detail-humidity" />
        </div>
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
