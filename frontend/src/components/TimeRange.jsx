import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";

// Polish date (DD.MM.RRRR) + 24h time (GG:MM) pickers (Europe/Warsaw); value = { from: "YYYY-MM-DDTHH:MM", to: ... }
const local = (d) => d.toLocaleString("sv-SE", { timeZone: "Europe/Warsaw" }).slice(0, 16).replace(" ", "T");
export const lastHours = (h) => ({ from: local(new Date(Date.now() - h * 3600e3)), to: local(new Date()) });

const inp = { fontSize: 13, minWidth: 0 };
const toPl = (iso) => { const [y, m, d] = iso.split("-"); return `${d}.${m}.${y}`; };
const parseDate = (s) => {
  const m = s.trim().match(/^(\d{1,2})[.\-/ ](\d{1,2})[.\-/ ](\d{4})$/);
  if (!m) return null;
  const [d, mo, y] = [+m[1], +m[2], +m[3]];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCDate() === d && dt.getUTCMonth() === mo - 1 ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
};
const parseTime = (s) => {
  const m = s.trim().match(/^(\d{1,2})(?:[:.]?(\d{2}))?$/);
  return m && +m[1] < 24 && +(m[2] || 0) < 60 ? `${m[1].padStart(2, "0")}:${m[2] || "00"}` : null;
};

const Field = ({ shown, parse, onOk, testid, placeholder, width }) => {
  const [txt, setTxt] = useState(shown);
  const [bad, setBad] = useState(false);
  useEffect(() => { setTxt(shown); setBad(false); }, [shown]);
  const commit = () => { const v = parse(txt); if (v) { setBad(false); onOk(v); } else setBad(true); };
  return (
    <input className="num-input" inputMode="numeric" value={txt} placeholder={placeholder} data-testid={testid}
      onChange={(e) => setTxt(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()}
      style={{ ...inp, width, borderColor: bad ? "var(--accent)" : undefined }} />
  );
};

export const PlDate = ({ value, onChange, testid }) => {
  const cal = useRef(null);
  const openCal = () => { try { cal.current.showPicker(); } catch (e) { cal.current.click(); } };
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: "1fr 40px", position: "relative" }}>
      <Field shown={value ? toPl(value) : ""} parse={parseDate} onOk={onChange} testid={testid} placeholder="DD.MM.RRRR" />
      <button type="button" className="num-input flex items-center justify-center" onClick={openCal} data-testid={`${testid}-cal`}
        style={{ padding: 0, cursor: "pointer" }} aria-label="kalendarz"><CalendarDays size={16} /></button>
      <input ref={cal} type="date" value={value} tabIndex={-1} aria-hidden="true" onChange={(e) => e.target.value && onChange(e.target.value)}
        style={{ position: "absolute", left: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
    </div>
  );
};

const Pick = ({ value, onChange, testid }) => {
  const [d, tm] = value.split("T");
  const cal = useRef(null);
  const openCal = () => { try { cal.current.showPicker(); } catch (e) { cal.current.click(); } };
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: "1fr 40px 84px", position: "relative" }}>
      <Field shown={toPl(d)} parse={parseDate} onOk={(nd) => onChange(`${nd}T${tm}`)} testid={testid} placeholder="DD.MM.RRRR" />
      <button type="button" className="num-input flex items-center justify-center" onClick={openCal} data-testid={`${testid}-cal`}
        style={{ padding: 0, cursor: "pointer" }} aria-label="kalendarz"><CalendarDays size={16} /></button>
      <input ref={cal} type="date" value={d} tabIndex={-1} aria-hidden="true" onChange={(e) => e.target.value && onChange(`${e.target.value}T${tm}`)}
        style={{ position: "absolute", left: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
      <Field shown={tm} parse={parseTime} onOk={(nt) => onChange(`${d}T${nt}`)} testid={`${testid}-time`} placeholder="GG:MM" />
    </div>
  );
};

export const TimeRange = ({ value, onChange, testid, labels = ["od", "do"] }) => (
  <div className="grid gap-2" style={{ gridTemplateColumns: "28px 1fr", alignItems: "center", fontSize: 12, color: "var(--muted)" }}>
    <span>{labels[0]}</span>
    <Pick value={value.from} onChange={(from) => onChange({ ...value, from })} testid={`${testid}-from`} />
    <span>{labels[1]}</span>
    <Pick value={value.to} onChange={(to) => onChange({ ...value, to })} testid={`${testid}-to`} />
  </div>
);
