import { ChevronLeft } from "lucide-react";
import { chName } from "@/api";
import { HmiChamberCard } from "@/components/HmiChamberCard";
import { CycleCard } from "@/components/CycleCard";

export const HmiDetail = ({ t, ch, chambers, dev, canControl, send, setSelected, onBack, wide }) => (
  <div data-testid="hmi-detail" className="fade-in space-y-3">
    <div className="hmi-detail-head">
      <button className="panel hmi-back font-head" onClick={onBack} data-testid="hmi-back"><ChevronLeft size={16} /> {t.hmiBack}</button>
      {wide && (
        <div className="panel hmi-tabs">
          {chambers.map((c) => (
            <button key={c.id} onClick={() => setSelected(c.id)} data-testid={`hmi-tab-${c.id}`}
              className={`font-head ${c.id === ch.id ? "on" : ""} ${c.alarm ? "alarm" : ""}`}>{chName(t, dev, c.id)}</button>
          ))}
        </div>
      )}
    </div>
    <div className="hmi-detail-grid">
      <HmiChamberCard ch={ch} t={t} dev={dev} canControl={canControl} send={send} big={wide} />
      {dev && <CycleCard t={t} ch={ch} deviceId={dev.device_id} canEdit={canControl} />}
    </div>
  </div>
);
