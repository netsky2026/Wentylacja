import { useEffect, useState } from "react";
import { HmiChamberCard } from "@/components/HmiChamberCard";
import { HmiDetail } from "@/components/HmiDetail";

const useWide = () => {
  const q = "(min-width: 760px)";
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
    const c = chambers.find((x) => x.id === ch?.id) || chambers[0];
    return <HmiDetail t={t} ch={c} chambers={chambers} dev={dev} canControl={canControl} send={send} setSelected={setSelected} onBack={() => setDetail(null)} wide={wide} />;
  }
  const open = (id) => { setSelected(id); setDetail(id); window.scrollTo(0, 0); };
  const list = wide ? chambers : ch ? [ch] : [];
  return (
    <div className="hmi-grid" data-testid="hmi-grid" style={{ "--cols": list.length <= 4 ? list.length : list.length % 4 === 0 ? 4 : 3 }}>
      {list.map((c) => <HmiChamberCard key={c.id} ch={c} t={t} dev={dev} canControl={canControl} send={send} onDetails={() => open(c.id)} />)}
    </div>
  );
};

export { useWide };
