import axios from "axios";
import { toast } from "sonner";
import { Snowflake, Leaf, Sun, CalendarRange } from "lucide-react";
import { API } from "@/api";

const ICONS = [Snowflake, Leaf, Sun];

// PLC value wins; otherwise the manual choice stored on the device
export const SeasonChip = ({ t, dev, plant, canEdit, onChanged }) => {
  const fromPlc = plant?.season != null;
  const s = fromPlc ? plant.season : dev?.season;
  const Icon = s != null ? ICONS[s] : CalendarRange;
  const set = async (v) => {
    try { await axios.put(`${API}/devices/${dev.device_id}/season`, { season: v === "" ? null : Number(v) }); toast.success(t.saved); onChanged?.(); }
    catch (e) { toast.error(t.saveFailed); }
  };
  return (
    <div className="hmi-chip" data-testid="hmi-season" title={fromPlc ? t.seasonFromPlc : t.seasonManual}>
      <Icon size={16} />
      <div>
        <div className="hmi-label">{t.season}{fromPlc ? " · PLC" : ""}</div>
        {canEdit && !fromPlc ? (
          <select value={s ?? ""} onChange={(e) => set(e.target.value)} data-testid="hmi-season-select" className="font-head"
            style={{ background: "transparent", border: "none", color: "var(--text)", fontSize: 16, fontWeight: 700, padding: 0, cursor: "pointer" }}>
            <option value="">{t.seasonUnset}</option>
            {t.seasons.map((n, i) => <option key={i} value={i}>{n}</option>)}
          </select>
        ) : <div className="font-head" style={{ fontSize: 16, fontWeight: 700, lineHeight: 1 }} data-testid="hmi-season-value">{s != null ? t.seasons[s] : t.seasonUnset}</div>}
      </div>
    </div>
  );
};
