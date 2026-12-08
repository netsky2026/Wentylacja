// datetime-local helpers in Europe/Warsaw
const local = (d) => d.toLocaleString("sv-SE", { timeZone: "Europe/Warsaw" }).slice(0, 16).replace(" ", "T");
export const lastHours = (h) => ({ from: local(new Date(Date.now() - h * 3600e3)), to: local(new Date()) });

export const TimeRange = ({ value, onChange, testid }) => (
  <div className="grid gap-2" style={{ gridTemplateColumns: "1fr" }}>
    <input type="datetime-local" className="num-input" value={value.from} max={value.to} onChange={(e) => onChange({ ...value, from: e.target.value })}
      data-testid={`${testid}-from`} style={{ fontSize: 12, minWidth: 0 }} />
    <input type="datetime-local" className="num-input" value={value.to} min={value.from} onChange={(e) => onChange({ ...value, to: e.target.value })}
      data-testid={`${testid}-to`} style={{ fontSize: 12, minWidth: 0 }} />
  </div>
);
