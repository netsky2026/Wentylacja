import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { BellRing, CheckCircle2, Check } from "lucide-react";
import { API, chName } from "@/api";
import { TimeRange } from "@/components/TimeRange";
import { DownloadLink } from "@/components/DownloadLink";
import { FileSpreadsheet } from "lucide-react";

const dt = (ts) => new Date(ts).toLocaleString("pl-PL", { timeZone: "Europe/Warsaw", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const dur = (a, b) => {
  const m = Math.max(0, Math.round((new Date(b || Date.now()) - new Date(a)) / 60000));
  return m >= 1440 ? `${Math.floor(m / 1440)} d ${Math.floor((m % 1440) / 60)} h` : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
};

const AlarmRow = ({ a, t, dev, canAck, onAck, active }) => (
  <div className={`hmi-tile ${active ? "alarm-row-active" : ""}`} data-testid={`alarm-${a.id}`} style={{ gap: 6 }}>
    <div className="flex items-center justify-between gap-2">
      <span className="font-head" style={{ fontSize: 15, fontWeight: 700, color: active ? "var(--accent)" : "var(--text)" }}>
        {a.chamber == null ? t.alarmWholeDevice : chName(t, dev, a.chamber)} · {t[`alarmKind_${a.kind}`]}</span>
      <span style={{ fontSize: 11, color: "var(--muted)", whiteSpace: "nowrap" }}>{dur(a.start, a.end)}</span>
    </div>
    <div style={{ fontSize: 12, color: "var(--muted)" }}>{a.reason}</div>
    <div className="flex items-center justify-between gap-2" style={{ fontSize: 11, color: "var(--muted)" }}>
      <span>{dt(a.start)}{a.end ? ` → ${dt(a.end)}` : ` · ${t.alarmOngoing}`}</span>
      {a.ack_at ? <span className="flex items-center gap-1" style={{ color: "var(--primary)" }} data-testid={`alarm-${a.id}-acked`}>
        <CheckCircle2 size={12} /> {a.ack_by} {dt(a.ack_at)}</span>
        : canAck && <button className="action-btn" onClick={() => onAck(a)} data-testid={`alarm-${a.id}-ack`}
          style={{ padding: "5px 10px", fontSize: 12, color: "var(--primary)", borderColor: "var(--primary)" }}><Check size={12} /> {t.alarmAck}</button>}
    </div>
  </div>
);

export default function AlarmsView({ t, dev, canAck, tick }) {
  const [data, setData] = useState({ active: [], history: [] });
  const [chamber, setChamber] = useState("");
  const [kind, setKind] = useState("");
  const [range, setRange] = useState(() => {
    const d = (x) => x.toLocaleString("sv-SE", { timeZone: "Europe/Warsaw" }).slice(0, 10);
    return { from: `${d(new Date(Date.now() - 30 * 864e5))}T00:00`, to: `${d(new Date())}T23:59` };
  });
  const load = useCallback(async () => {
    if (!dev) return;
    const q = new URLSearchParams({ device_id: dev.device_id, days: 30, ...(chamber !== "" && { chamber }), ...(kind && { kind }) });
    try { setData((await axios.get(`${API}/alarms?${q}`)).data); } catch (e) { /* offline */ }
  }, [dev, chamber, kind]);
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, [load, tick]);
  const ack = async (a) => {
    try { await axios.post(`${API}/alarms/${a.id}/ack`); toast.success(t.alarmAcked); load(); } catch (e) { toast.error(t.saveFailed); }
  };
  if (!dev) return null;
  const sel = { fontSize: 13, flex: "1 1 200px", minWidth: 0 };
  return (
    <div className="space-y-3" data-testid="alarms-view">
      <div className="panel flex flex-wrap gap-2" style={{ padding: 10 }}>
        <select className="num-input" style={sel} value={chamber} onChange={(e) => setChamber(e.target.value)} data-testid="alarms-filter-chamber">
          <option value="">{t.alarmAllChambers}</option>
          {Array.from({ length: dev.chambers }, (_, i) => <option key={i} value={i}>{chName(t, dev, i)}</option>)}
        </select>
        <select className="num-input" style={sel} value={kind} onChange={(e) => setKind(e.target.value)} data-testid="alarms-filter-kind">
          <option value="">{t.alarmAllKinds}</option>
          {["temp", "co2", "humidity", "offline"].map((k) => <option key={k} value={k}>{t[`alarmKind_${k}`]}</option>)}
        </select>
      </div>
      <div className="panel panel-pad" data-testid="alarms-active">
        <div className="flex items-center gap-2 font-head mb-3" style={{ fontSize: 15, fontWeight: 600 }}>
          <BellRing size={16} style={{ color: data.active.length ? "var(--accent)" : "var(--primary)" }} /> {t.alarmActive} ({data.active.length})</div>
        {data.active.length ? <div className="space-y-2">{data.active.map((a) => <AlarmRow key={a.id} a={a} t={t} dev={dev} canAck={canAck} onAck={ack} active />)}</div>
          : <div style={{ fontSize: 13, color: "var(--primary)" }} data-testid="alarms-none">{t.alarmNone}</div>}
      </div>
      <div className="panel panel-pad" data-testid="alarms-export">
        <div className="font-head mb-2" style={{ fontSize: 15, fontWeight: 600 }}>{t.alarmExport}</div>
        <TimeRange value={range} onChange={setRange} testid="alarms-range" />
        <DownloadLink className="action-btn" data-testid="alarms-xlsx" style={{ width: "100%", padding: 10, marginTop: 8, fontSize: 13, textDecoration: "none", justifyContent: "center" }}
          href={`${API}/alarms/xlsx?device_id=${dev.device_id}&start=${range.from}&end=${range.to}${chamber !== "" ? `&chamber=${chamber}` : ""}${kind ? `&kind=${kind}` : ""}`}>
          <FileSpreadsheet size={15} /> {t.rangeExcel}</DownloadLink>
      </div>
      <div className="panel panel-pad" data-testid="alarms-history">
        <div className="font-head mb-3" style={{ fontSize: 15, fontWeight: 600 }}>{t.alarmHistory} ({data.history.length})</div>
        {data.history.length ? <div className="space-y-2">{data.history.map((a) => <AlarmRow key={a.id} a={a} t={t} dev={dev} canAck={canAck} onAck={ack} />)}</div>
          : <div style={{ fontSize: 12, color: "var(--muted)" }} data-testid="alarms-history-empty">{t.alarmHistoryEmpty}</div>}
      </div>
    </div>
  );
}
