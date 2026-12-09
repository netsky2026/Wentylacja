import { useEffect, useState } from "react";
import { Thermometer, CloudRain, Wind, Zap, Bell } from "lucide-react";
import { SeasonChip } from "@/components/SeasonChip";

const Chip = ({ icon, label, value, unit, testid }) => (
  <div className="hmi-chip" data-testid={testid}>
    {icon}
    <div><div className="hmi-label">{label}</div>
      <div className="font-head" style={{ fontSize: 18, fontWeight: 700, lineHeight: 1 }}>{value}<span className="hmi-unit">{unit}</span></div></div>
  </div>
);

const Clock = () => {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const i = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(i); }, []);
  return (
    <div className="hmi-chip" style={{ flexDirection: "column", alignItems: "flex-end", gap: 0 }} data-testid="hmi-clock">
      <span className="font-head" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1 }}>{now.toLocaleTimeString("pl-PL")}</span>
      <span style={{ fontSize: 10, color: "var(--muted)" }}>{now.toLocaleDateString("pl-PL")}</span>
    </div>
  );
};

const n1 = (v) => v.toFixed(1).replace(".", ",");

export const HmiTopBar = ({ t, dev, state, online, brokerConnected, canControl, onChanged, onAlarms }) => {
  const p = state?.plant || {};
  const alarms = (state?.chambers || []).filter((c) => c.alarm).length + (dev && !online ? 1 : 0);
  return (
    <div className="panel hmi-top mb-3" data-testid="hmi-top-bar">
      <div className="hmi-top-id">
        <div style={{ minWidth: 0 }}>
          <div className="font-head" style={{ fontSize: 15, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em" }}>{t.hmiVent}</div>
          <div style={{ fontSize: 10, color: "var(--primary)", fontWeight: 700, textTransform: "uppercase" }} data-testid="hmi-device-name">
            {dev?.name} · {dev?.chambers} {t.chambersShort}</div>
          <div className="flex items-center gap-2" style={{ fontSize: 10, color: "var(--muted)", marginTop: 3 }} data-testid="hmi-online">
            <span className={`led ${brokerConnected && online ? "ok" : "warn pulse"}`} />
            {!brokerConnected ? t.brokerDisconnected : online ? t.deviceOnline : t.deviceOffline}
          </div>
        </div>
        <div className={`hmi-chip ${alarms ? "hmi-alarm-chip" : "hmi-ok-chip"}`} data-testid="hmi-alarms" onClick={onAlarms} style={{ cursor: "pointer" }}>
          <Bell size={18} /><span className="font-head" style={{ fontSize: 22, fontWeight: 700 }}>{alarms || "OK"}</span>
        </div>
      </div>
      <div className="hmi-top-chips">
        {p.out_temp != null && <Chip icon={<Thermometer size={16} />} label={t.outTemp} value={n1(p.out_temp)} unit="°C" testid="hmi-out-temp" />}
        {p.rain_mm != null && <Chip icon={<CloudRain size={16} />} label={t.rain} value={n1(p.rain_mm)} unit="mm" testid="hmi-rain" />}
        {p.wind_ms != null && <Chip icon={<Wind size={16} />} label={t.wind} value={n1(p.wind_ms)} unit="m/s" testid="hmi-wind" />}
        <SeasonChip t={t} dev={dev} plant={p} canEdit={canControl} onChanged={onChanged} />
        {p.power_kw != null && <Chip icon={<Zap size={16} />} label={t.ppTitle} value={n1(p.power_kw)} unit="kW" testid="hmi-power" />}
        <Clock />
      </div>
    </div>
  );
};
