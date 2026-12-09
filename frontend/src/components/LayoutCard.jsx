import { LayoutPanelTop, Smartphone } from "lucide-react";

export const LayoutCard = ({ t, layout, setLayout }) => (
  <div className="panel panel-pad" data-testid="layout-card">
    <div className="font-head" style={{ fontSize: 15, fontWeight: 600, marginBottom: 4 }}>{t.layoutTitle}</div>
    <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 10 }}>{t.layoutHint}</div>
    <div className="flex gap-2">
      {[["hmi", t.layoutHmi, <LayoutPanelTop size={15} key="i" />], ["classic", t.layoutClassic, <Smartphone size={15} key="i" />]].map(([k, l, icon]) => (
        <button key={k} onClick={() => setLayout(k)} data-testid={`layout-${k}`} className="action-btn font-head"
          style={{ flex: 1, padding: 10, fontSize: 13, fontWeight: 700, justifyContent: "center",
            ...(layout === k ? { background: "rgba(var(--primary-rgb),0.16)", color: "var(--primary)", borderColor: "var(--primary)" } : {}) }}>
          {icon} {l}</button>
      ))}
    </div>
  </div>
);

export const LayoutSwitch = ({ t, layout, setLayout }) => (
  <div className="panel flex" style={{ overflow: "hidden" }} data-testid="layout-switch">
    {[["hmi", "HMI"], ["classic", t.layoutClassicShort]].map(([k, l]) => (
      <button key={k} onClick={() => setLayout(k)} data-testid={`layout-switch-${k}`} className="font-head" title={k === "hmi" ? t.layoutHmi : t.layoutClassic}
        style={{ background: layout === k ? "rgba(var(--primary-rgb),0.16)" : "transparent", color: layout === k ? "var(--primary)" : "var(--muted)",
          border: "none", padding: "7px 10px", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>{l}</button>
    ))}
  </div>
);
