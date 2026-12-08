import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Zap, FileSpreadsheet } from "lucide-react";
import { API } from "@/api";
import { TimeRange, lastHours } from "@/components/TimeRange";
import { DownloadLink } from "@/components/DownloadLink";

const Row = ({ label, value, testid, bold }) => (
  <div className="flex justify-between" style={{ fontSize: 13, padding: "5px 0", borderBottom: "1px solid var(--border)", fontWeight: bold ? 700 : 400 }}>
    <span style={{ color: bold ? "var(--text)" : "var(--muted)" }}>{label}</span><span data-testid={testid}>{value}</span>
  </div>
);
const dec = (v) => v.toFixed(2).replace(".", ",");
const zl = (v) => `${dec(v)} zł`;

export const PlantPowerCard = ({ t, dev }) => {
  const [range, setRange] = useState(lastHours(24));
  const [res, setRes] = useState(null);
  const q = `start=${range.from}&end=${range.to}`;
  const show = useCallback(async (qs) => {
    try { setRes((await axios.get(`${API}/devices/${dev.device_id}/power?${qs}`)).data); }
    catch (e) { toast.error(e.response?.status === 422 ? t.rangeInvalid : t.saveFailed); }
  }, [dev.device_id, t]);
  useEffect(() => { show(`start=${range.from}&end=${range.to}`); }, [dev.device_id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="panel panel-pad" data-testid="plant-power-card">
      <div className="flex items-center gap-2 font-head" style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}><Zap size={16} /> {t.ppTitle}</div>
      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>{t.ppHint}</div>
      <TimeRange value={range} onChange={(v) => { setRange(v); setRes(null); }} testid="pp-range" />
      <button className="action-btn" onClick={() => show(q)} data-testid="pp-show"
        style={{ width: "100%", padding: 10, marginTop: 8, fontSize: 13, background: "var(--primary)", borderColor: "var(--primary)", color: "var(--on-primary)", fontWeight: 700 }}>{t.rangeShow}</button>
      {res && <div style={{ marginTop: 10 }} data-testid="pp-result">
        <Row label={t.ppKwh} value={`${res.kwh.toFixed(2).replace(".", ",")} kWh`} testid="pp-kwh" bold />
        <Row label={t.costPower} value={res.cost != null ? zl(res.cost) : t.ppNoRate} testid="pp-cost" bold />
        <Row label={t.ppAvg} value={res.kw_avg != null ? `${dec(res.kw_avg)} kW` : "–"} testid="pp-avg" />
        <Row label={t.ppMax} value={res.kw_max != null ? `${dec(res.kw_max)} kW` : "–"} testid="pp-max" />
        {!res.samples && <div style={{ fontSize: 11, color: "var(--accent)", marginTop: 6 }} data-testid="pp-empty">{t.noHistory}</div>}
        <DownloadLink className="action-btn" href={`${API}/devices/${dev.device_id}/power/xlsx?${q}`} data-testid="pp-xlsx"
          style={{ width: "100%", padding: 10, marginTop: 10, fontSize: 13, textDecoration: "none", justifyContent: "center" }}><FileSpreadsheet size={15} /> {t.rangeExcel}</DownloadLink>
      </div>}
    </div>
  );
};
