import { toast } from "sonner";
import { Thermometer, Wind, Droplets, ChevronRight, Target } from "lucide-react";
import { chName } from "@/api";
import { HmiVentRow } from "@/components/HmiVentRow";

const Bar = ({ label, value, testid }) => {
  const v = Math.max(0, Math.min(100, Math.round(value ?? 0)));
  return (
    <div data-testid={testid}>
      <div className="flex items-end justify-between" style={{ marginBottom: 6 }}>
        <span className="hmi-label">{label}</span>
        <span className="font-head" style={{ fontSize: "calc(var(--k, 1) * 22px)", fontWeight: 700, lineHeight: 1 }}>{v}<span className="hmi-unit">%</span></span>
      </div>
      <div className="hmi-bar"><div style={{ width: `${v}%` }} /></div>
    </div>
  );
};

const Tile = ({ icon, label, value, unit, warn, testid }) => (
  <div className="hmi-tile" data-testid={testid}>
    <span className="hmi-label flex items-center gap-1">{icon}{label}</span>
    <span className="font-head" style={{ fontSize: "calc(var(--k, 1) * 26px)", fontWeight: 700, lineHeight: 1.1, color: warn ? "var(--accent)" : "var(--text)" }}>
      {value}<span className="hmi-unit">{unit}</span></span>
  </div>
);

export const ModeToggle = ({ ch, t, dev, canControl, send }) => {
  const pick = (m) => {
    if (ch.mode === m) return;
    if (!canControl) return toast.error(t.hmiNoControl);
    if (!ch.on) return toast.error(t.chamberOffHint);
    const label = m === "manual" ? t.modeManual : t.modeAuto;
    if (!window.confirm(t.modeConfirm.replace("{m}", label).replace("{c}", chName(t, dev, ch.id)))) return;
    send({ type: "set_mode", chamber: ch.id, value: m });
  };
  return (
    <div className="hmi-seg" data-testid={`hmi-${ch.id}-mode`} onClick={(e) => e.stopPropagation()}>
      {[["auto", t.modeAuto], ["manual", t.modeManual]].map(([k, l]) => (
        <button key={k} onClick={() => pick(k)} data-testid={`hmi-${ch.id}-mode-${k}`}
          className={`font-head ${ch.mode === k ? (k === "auto" ? "on" : "on manual") : ""}`}>{l}</button>
      ))}
    </div>
  );
};

export const HmiChamberCard = ({ ch, t, dev, canControl, send, onDetails, big }) => (
  <div className={`panel hmi-card fade-in ${big ? "hmi-card-big" : ""} ${ch.alarm ? "hmi-alarm" : ""} ${ch.on ? "" : "hmi-off"} ${onDetails ? "hmi-clickable" : ""}`} data-testid={`hmi-card-${ch.id}`}
    onClick={onDetails}>
    <div className="flex items-center justify-between">
      <span className="font-head" style={{ fontSize: "calc(var(--k, 1) * 22px)", fontWeight: 700, letterSpacing: "0.02em", textTransform: "uppercase" }}>{chName(t, dev, ch.id)}</span>
      <span className={`hmi-badge ${ch.alarm ? "bad" : ch.on ? "ok" : ""}`} data-testid={`hmi-${ch.id}-badge`}>
        <i />{ch.alarm ? t.alarm : ch.on ? "OK" : t.off}</span>
    </div>
    <ModeToggle ch={ch} t={t} dev={dev} canControl={canControl} send={send} />
    <div className="hmi-tile" style={{ padding: "14px 16px" }}>
      <span className="hmi-label flex items-center gap-1"><Thermometer size={12} /> {t.tempLabel}</span>
      <div className="flex items-end justify-between">
        <span className="font-head" data-testid={`hmi-${ch.id}-temp`} style={{ fontSize: "calc(var(--k, 1) * 56px)", fontWeight: 700, lineHeight: 1, color: ch.temp_alarm ? "var(--accent)" : "var(--text)" }}>
          {ch.temp?.toFixed(1)}<span className="hmi-unit" style={{ fontSize: "calc(var(--k, 1) * 20px)" }}>°C</span></span>
        <span className="flex items-center gap-1" style={{ fontSize: "calc(var(--k, 1) * 12px)", color: "var(--muted)", marginBottom: 6 }} data-testid={`hmi-${ch.id}-setpoint`}>
          <Target size={12} /> {ch.setpoint?.toFixed(1)}°C</span>
      </div>
    </div>
    <div className="grid gap-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
      <Tile icon={<Wind size={12} />} label={t.co2} value={Math.round(ch.co2)} unit="ppm" warn={ch.co2_alarm} testid={`hmi-${ch.id}-co2`} />
      <Tile icon={<Droplets size={12} />} label={t.humidity} value={Math.round(ch.humidity)} unit="%" warn={ch.humidity_alarm} testid={`hmi-${ch.id}-humidity`} />
    </div>
    {ch.mode === "manual" ? (
      <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "4px 2px" }} data-testid={`hmi-${ch.id}-manual`} onClick={(e) => e.stopPropagation()}>
        <span className="hmi-label" style={{ color: "var(--warn-text)" }}>{t.hmiManualHint}</span>
        {[["curtain_right", t.curtainRightFull], ["curtain_left", t.curtainLeftFull], ["chimney", t.chimney]].map(([k, l]) => (
          <HmiVentRow key={k} k={k} label={l} ch={ch} t={t} canControl={canControl} send={send} />))}
      </div>
    ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, padding: "4px 2px" }}>
      <Bar label={t.curtainRightFull} value={ch.curtain_right} testid={`hmi-${ch.id}-curtain-right`} />
      <Bar label={t.curtainLeftFull} value={ch.curtain_left} testid={`hmi-${ch.id}-curtain-left`} />
      <Bar label={t.chimney} value={ch.chimney} testid={`hmi-${ch.id}-chimney`} />
    </div>
    )}
    {onDetails && <button className="hmi-details font-head" onClick={(e) => { e.stopPropagation(); onDetails(); }} data-testid={`hmi-${ch.id}-details`}>{t.hmiDetails} <ChevronRight size={16} /></button>}
  </div>
);
