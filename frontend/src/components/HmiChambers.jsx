import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import { HmiChamberCard } from "@/components/HmiChamberCard";
import { ChamberScreen } from "@/components/ChamberScreen";

const useWide = () => {
  const q = "(min-width: 1024px)";
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setWide(m.matches);
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return wide;
};

// phone: one chamber chosen in the chamber bar; desktop: all chambers side by side
export const HmiChambers = ({ t, chambers, ch, dev, canControl, send, setSelected, detail, setDetail, canRename, onRenamed }) => {
  const wide = useWide();
  if (detail != null) {
    const c = chambers.find((x) => x.id === detail) || ch;
    return (
      <div data-testid="hmi-detail">
        <button className="action-btn mb-3" onClick={() => setDetail(null)} data-testid="hmi-back" style={{ padding: "8px 14px", fontSize: 13 }}>
          <ChevronLeft size={15} /> {t.hmiBack}</button>
        <ChamberScreen key={`${dev?.device_id}-${c.id}`} ch={c} t={t} send={send} canControl={canControl} dev={dev} canRename={canRename} onRenamed={onRenamed} />
      </div>
    );
  }
  const open = (id) => { setSelected(id); setDetail(id); };
  const list = wide ? chambers : ch ? [ch] : [];
  return (
    <div className="hmi-grid" data-testid="hmi-grid">
      {list.map((c) => <HmiChamberCard key={c.id} ch={c} t={t} dev={dev} canControl={canControl} send={send} onDetails={() => open(c.id)} />)}
    </div>
  );
};

export { useWide };
