import { useEffect, useState } from "react";
import axios from "axios";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";
import { API } from "@/api";

const fmt = (ts) => new Date(ts).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });
const fmtFull = (ts) => new Date(ts).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });

export const HmiTrend = ({ t, deviceId, chamber, big }) => {
  const [pts, setPts] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () => axios.get(`${API}/devices/${deviceId}/trend`, { params: { chamber, hours: 24 } })
      .then(({ data }) => live && setPts(data.points)).catch(() => live && setPts([]));
    load();
    const id = setInterval(load, 300000);
    return () => { live = false; clearInterval(id); };
  }, [deviceId, chamber]);
  const fs = big ? 13 : 10;
  return (
    <div className="panel panel-pad" data-testid="hmi-trend">
      <div className="hmi-label" style={{ marginBottom: 8, fontSize: big ? 14 : 10 }}>{t.hmiTrend}</div>
      {!pts ? <div style={{ color: "var(--muted)", fontSize: 12, padding: "20px 0" }}>…</div>
        : pts.length < 2 ? <div style={{ color: "var(--muted)", fontSize: 12, padding: "20px 0" }} data-testid="hmi-trend-empty">{t.noHistory}</div>
        : (
          <div style={{ width: "100%", height: big ? 300 : 200 }}>
            <ResponsiveContainer>
              <LineChart data={pts} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
                <CartesianGrid stroke="var(--grid)" vertical={false} />
                <XAxis dataKey="ts" tickFormatter={fmt} stroke="var(--axis)" fontSize={fs} minTickGap={50} />
                <YAxis yAxisId="t" stroke="var(--axis)" fontSize={fs} domain={["auto", "auto"]} unit="°" width={56} tickFormatter={(v) => v.toFixed(1)} />
                <YAxis yAxisId="c" orientation="right" stroke="var(--c-co2)" fontSize={fs} domain={["auto", "auto"]} width={52} />
                <Tooltip labelFormatter={fmtFull} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: fs }} />
                <Line yAxisId="t" type="monotone" dataKey="temp" name={`${t.temp} °C`} stroke="var(--primary)" dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />
                <Line yAxisId="c" type="monotone" dataKey="co2" name={`${t.co2} ppm`} stroke="var(--c-co2)" dot={false} strokeWidth={2} isAnimationActive={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
    </div>
  );
};
