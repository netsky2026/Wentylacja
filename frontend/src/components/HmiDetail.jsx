import { ChevronLeft, ChevronRight } from "lucide-react";
import { chName } from "@/api";
import { HmiChamberCard } from "@/components/HmiChamberCard";
import { CycleCard } from "@/components/CycleCard";
import { HmiTrend } from "@/components/HmiTrend";

export const HmiDetail = ({ t, ch, chambers, dev, canControl, send, setSelected, onBack, wide }) => {
  const idx = chambers.findIndex((c) => c.id === ch.id);
  return (
  <div data-testid="hmi-detail" className="fade-in space-y-3">
    <div className="hmi-detail-head">
      <button className="panel hmi-back font-head" onClick={onBack} data-testid="hmi-back"><ChevronLeft size={16} /> {t.hmiBack}</button>
      {wide && (
        <div className="panel hmi-tabs hmi-tabs-big">
          {chambers.map((c) => (
            <button key={c.id} onClick={() => setSelected(c.id)} data-testid={`hmi-tab-${c.id}`}
              className={`font-head ${c.id === ch.id ? "on" : ""} ${c.alarm ? "alarm" : ""}`}>{chName(t, dev, c.id)}</button>
          ))}
        </div>
      )}
      <div className="hmi-step">
        <button className="panel font-head" disabled={idx <= 0} onClick={() => setSelected(chambers[idx - 1].id)} data-testid="hmi-prev-chamber">
          <ChevronLeft size={18} /> <span className="hmi-step-txt">{t.hmiPrev}</span></button>
        <button className="panel font-head" disabled={idx >= chambers.length - 1} onClick={() => setSelected(chambers[idx + 1].id)} data-testid="hmi-next-chamber">
          <span className="hmi-step-txt">{t.hmiNext}</span> <ChevronRight size={18} /></button>
      </div>
    </div>
    <div className="hmi-detail-grid">
      <HmiChamberCard ch={ch} t={t} dev={dev} canControl={canControl} send={send} big={wide} />
      {dev && <HmiTrend t={t} deviceId={dev.device_id} chamber={ch.id} big={wide} />}
      {dev && <CycleCard t={t} ch={ch} deviceId={dev.device_id} canEdit={canControl} />}
    </div>
  </div>
);
};
