import { chName } from "@/api";
import { useEffect, useState } from "react";
import axios from "axios";
import { Download } from "lucide-react";
import { TimeRange, lastHours } from "@/components/TimeRange";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { DownloadLink } from "@/components/DownloadLink";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const day = (d) => d.slice(8, 10) + "." + d.slice(5, 7);

const Bars = ({ data, dataKey, color, unit, testid }) => (
  <div style={{ width: "100%", height: 140 }} data-testid={testid}>
    <ResponsiveContainer>
      <BarChart data={data} margin={{ top: 4, right: 6, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="var(--grid)" vertical={false} />
        <XAxis dataKey="date" tickFormatter={day} stroke="var(--axis)" fontSize={10} />
        <YAxis stroke="var(--axis)" fontSize={10} />
        <Tooltip labelFormatter={day} formatter={(v) => [`${v} ${unit}`]} cursor={{ fill: "var(--surface2)" }}
          contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }} />
        <Bar dataKey={dataKey} fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const DailyUsage = ({ t, deviceId }) => {
  const [days, setDays] = useState([]);
  useEffect(() => {
    const load = () => axios.get(`${API}/devices/${deviceId}/usage/daily?days=7`).then(({ data }) => setDays(data.days || [])).catch(() => {});
    load();
    const i = setInterval(load, 60000);
    return () => clearInterval(i);
  }, [deviceId]);
  return (
    <div className="panel panel-pad" data-testid="daily-usage">
      <div className="font-head" style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{t.dailyUsage}</div>
      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 4 }}>{t.power} (kWh)</div>
      <Bars data={days} dataKey="kwh" color="var(--c-power)" unit="kWh" testid="daily-power-chart" />
      <div style={{ fontSize: 11, color: "var(--muted)", margin: "10px 0 4px" }}>{t.water} (m³)</div>
      <Bars data={days} dataKey="water_m3" color="var(--c-water)" unit="m³" testid="daily-water-chart" />
    </div>
  );
};

const pill = (on) => ({ flex: 1, background: on ? "rgba(var(--primary-rgb),0.16)" : "transparent", color: on ? "var(--primary)" : "var(--muted)",
  border: "1px solid var(--border)", borderRadius: 8, padding: "7px 4px", fontSize: 12, fontWeight: 700, cursor: "pointer" });

export const CsvExport = ({ t, ch, deviceId, dev }) => {
  const [mode, setMode] = useState(24);
  const [range, setRange] = useState(lastHours(24));
  const [cycles, setCycles] = useState([]);
  const [cycleId, setCycleId] = useState("");
  const [fmt, setFmt] = useState("xlsx");
  useEffect(() => {
    axios.get(`${API}/devices/${deviceId}/cycles?chamber=${ch.id}`).then(({ data }) => { setCycles(data.cycles); setCycleId(data.cycles[0]?.id || ""); }).catch(() => {});
  }, [deviceId, ch.id]);
  const opts = [[24, "24 h"], [168, `7 ${t.daysShort}`], [720, `30 ${t.daysShort}`], ["cycle", t.exCycle]];
  const pick = (m) => { setMode(m); if (m !== "cycle") setRange(lastHours(m)); };
  const q = mode === "cycle" ? `cycle_id=${cycleId}` : `start=${range.from}&end=${range.to}`;
  const disabled = mode === "cycle" && !cycleId;
  return (
    <div className="panel panel-pad" data-testid="csv-export">
      <div className="font-head" style={{ fontSize: 15, fontWeight: 600, marginBottom: 10 }}>{t.exportCsv} · {chName(t, dev, ch.id)}</div>
      <div className="flex gap-2 mb-3">
        {opts.map(([m, label]) => <button key={m} data-testid={`csv-range-${m}`} onClick={() => pick(m)} className="font-head" style={pill(mode === m)}>{label}</button>)}
      </div>
      <div className="mb-3">
        {mode === "cycle" ? (cycles.length ? (
          <select className="num-input" value={cycleId} onChange={(e) => setCycleId(e.target.value)} data-testid="csv-cycle" style={{ fontSize: 13, width: "100%" }}>
            {cycles.map((c) => <option key={c.id} value={c.id}>{c.start} – {c.end || t.exOngoing}{c.animals ? ` · ${c.animals} ${t.cyclePcs}` : ""}</option>)}
          </select>) : <div style={{ fontSize: 12, color: "var(--muted)" }} data-testid="csv-no-cycles">{t.exNoCycles}</div>)
          : <TimeRange value={range} onChange={(v) => { setRange(v); setMode("custom"); }} testid="csv-range" />}
      </div>
      <div className="flex gap-2 mb-3">
        {[["xlsx", "Excel"], ["csv", "CSV"]].map(([k, label]) => (
          <button key={k} data-testid={`export-format-${k}`} onClick={() => setFmt(k)} className="font-head" style={pill(fmt === k)}>{label}</button>
        ))}
      </div>
      {fmt === "xlsx" && <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>{t.exPowerSheet}</div>}
      <DownloadLink data-testid="csv-download" className="action-btn" href={disabled ? undefined : `${API}/devices/${deviceId}/history/${fmt}?chamber=${ch.id}&${q}`}
        style={{ width: "100%", padding: 10, textDecoration: "none", color: "var(--text)", opacity: disabled ? 0.5 : 1 }}>
        <Download size={15} /> {fmt === "xlsx" ? t.rangeExcel : t.downloadCsv}
      </DownloadLink>
    </div>
  );
};
