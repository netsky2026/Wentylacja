// date + time pickers (Europe/Warsaw); value = { from: "YYYY-MM-DDTHH:MM", to: ... }
const local = (d) => d.toLocaleString("sv-SE", { timeZone: "Europe/Warsaw" }).slice(0, 16).replace(" ", "T");
export const lastHours = (h) => ({ from: local(new Date(Date.now() - h * 3600e3)), to: local(new Date()) });

const inp = { fontSize: 13, minWidth: 0, colorScheme: "dark light" };

const Pick = ({ value, onChange, testid }) => {
  const [d, tm] = value.split("T");
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: "1fr 120px" }}>
      <input type="date" className="num-input" value={d} onChange={(e) => e.target.value && onChange(`${e.target.value}T${tm}`)}
        data-testid={testid} style={inp} />
      <input type="time" className="num-input" value={tm} onChange={(e) => e.target.value && onChange(`${d}T${e.target.value}`)}
        data-testid={`${testid}-time`} style={inp} />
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
