import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BrokerForm } from "@/components/BrokerForm";
import { InstallCard } from "@/components/InstallCard";
import { AccountCard, UsersCard } from "@/components/AccountCards";
import { AlarmRecipientsCard } from "@/components/AlarmRecipientsCard";
import { EscalationCard } from "@/components/EscalationCard";
import { AutoReturnCard } from "@/components/AutoReturnCard";
import { MonthlyReportCard } from "@/components/MonthlyReportCard";
import { RatesCard } from "@/components/RatesCard";
import { ClientContactCard } from "@/components/ClientContactCard";
import { FleetCard } from "@/components/FleetCard";
import { ChamberNameEdit } from "@/components/ChamberNameEdit";
import { chName } from "@/api";
import { SiteCard } from "@/components/SiteCard";
import { PlcScaleCard } from "@/components/PlcScaleCard";
import { AccessCard } from "@/components/AccessCard";
import { Minus, Plus, Bell, BellOff, Check, Copy } from "lucide-react";

const ChamberSettings = ({ ch, th, t, send, saveThreshold, copyThreshold, dev, canRename, onRenamed, chambers }) => {
  const [f, setF] = useState({ temp_min: "", temp_max: "", co2_max: "", hum_max: "" });
  const [off, setOff] = useState([]);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!th) return;
    setF(Object.fromEntries(Object.keys(f).map((k) => [k, th[k] == null ? "" : String(th[k])])));
    setOff([...(th.off || []), ...["temp_min", "hum_max"].filter((k) => th[k] == null)]);
  }, [th]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (k) => setOff((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));
  const save = async () => {
    const num = (v) => (v.trim() === "" ? null : parseFloat(v.replace(",", ".")));
    const body = { ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, num(v)])), off: [...new Set(off)] };
    if ([body.temp_max, body.co2_max].some((v) => !Number.isFinite(v)) || [body.temp_min, body.hum_max].some((v) => v != null && !Number.isFinite(v))
      || ["temp_min", "hum_max"].some((k) => !off.includes(k) && body[k] == null)) {
      toast.error(t.invalidValue); return false;
    }
    try { await saveThreshold(ch.id, body); } catch (e) { toast.error(e.response?.data?.detail?.toString?.() || t.saveFailed); return false; }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    return true;
  };
  const pending = useRef(null);
  useEffect(() => { pending.current = null; }, [ch.setpoint]);
  const sp = (d) => {
    const base = pending.current ?? ch.setpoint;
    const value = Math.max(5, Math.min(35, Math.round((base + d) * 10) / 10));
    pending.current = value;
    send({ type: "set_setpoint", chamber: ch.id, value });
  };
  return (
    <div className="panel panel-pad" data-testid={`settings-chamber-${ch.id}`}>
      <div style={{ marginBottom: 10 }}><ChamberNameEdit t={t} dev={dev} id={ch.id} editable={canRename} onSaved={onRenamed} /></div>
      <div className="flex items-center justify-between reg-cell mb-3" style={{ padding: "8px 12px" }}>
        <span style={{ color: "var(--muted)", fontSize: 12 }}>{t.setpoint}</span>
        <div className="flex items-center gap-3">
          <button data-testid={`chamber-${ch.id}-sp-down`} className="sp-btn" onClick={() => sp(-0.5)}><Minus size={16} /></button>
          <span className="font-head" data-testid={`settings-chamber-${ch.id}-setpoint`} style={{ fontSize: 20, fontWeight: 700, minWidth: 64, textAlign: "center" }}>
            {ch.setpoint?.toFixed(1)}°C
          </span>
          <button data-testid={`chamber-${ch.id}-sp-up`} className="sp-btn" onClick={() => sp(0.5)}><Plus size={16} /></button>
        </div>
      </div>
      <div className="grid gap-2 mb-3" style={{ gridTemplateColumns: "1fr 1fr" }}>
        {[["temp_min", t.tempMin, "0.5", "temp-min"], ["temp_max", t.tempMax, "0.5", "temp"], ["co2_max", t.co2Max, "100", "co2"], ["hum_max", t.humMax, "1", "hum"]].map(([k, l, step, id]) => (
          <div key={k} className="flex flex-col" style={{ gap: 4, fontSize: 11, color: "var(--muted)" }}>
            <div className="flex items-center justify-between gap-2">
              <span>{l}</span>
              <button type="button" className={`th-toggle ${off.includes(k) ? "" : "on"}`} onClick={() => toggle(k)}
                data-testid={`threshold-${ch.id}-${id}-active`} aria-pressed={!off.includes(k)}>
                <i />{off.includes(k) ? t.thInactive : t.thActive}</button>
            </div>
            <input type="number" step={step} className="num-input" data-testid={`threshold-${ch.id}-${id}`} value={f[k]} disabled={off.includes(k)}
              style={{ opacity: off.includes(k) ? 0.4 : 1 }} placeholder={off.includes(k) ? t.thOff : ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      <button className="action-btn" data-testid={`threshold-${ch.id}-save`} onClick={save} style={{ width: "100%", padding: 10 }}>
        {saved ? <><Check size={15} /> {t.saved}</> : t.save}
      </button>
      {chambers > 1 && <button className="action-btn" data-testid={`threshold-${ch.id}-copy`} style={{ width: "100%", padding: 8, marginTop: 6, fontSize: 12 }}
        onClick={async () => {
          if (!window.confirm(t.thCopyConfirm.replace("{c}", chName(t, dev, ch.id)))) return;
          if (!(await save())) return;
          try { await copyThreshold(ch.id); toast.success(t.thCopied); } catch (e) { toast.error(t.saveFailed); }
        }}><Copy size={13} /> {t.thCopy}</button>}
    </div>
  );
};


export const SettingsView = ({ t, chambers, thresholds, send, saveThreshold, copyThreshold, notifPerm, requestNotif, config, onConfigSaved,
  user, onLogout, canControl, dev, reloadDevices, onUserChange, clientTheme, site, reloadSite }) => {
  const isAdmin = user.role === "admin" || user.role === "superadmin";
  const clientId = dev?.client_id;
  return (
    <div className="fade-in" style={{ display: "flex", flexDirection: "column", gap: 12 }} data-testid="settings-view">
      <AccountCard t={t} user={user} onLogout={onLogout} onUserChange={onUserChange} clientTheme={clientTheme} />
      {user.role === "superadmin" && <AccessCard t={t} me={user} />}
      {user.role === "superadmin" && <FleetCard t={t} reloadDevices={reloadDevices} site={site} />}
      {canControl && dev && chambers.length > 0 && <>
        <div className="font-head" style={{ fontSize: 13, color: "var(--muted)" }}>{t.thresholds} / {t.setpoint} · {dev.client_name} · {dev.name}</div>
        {chambers.map((ch) => (
          <ChamberSettings key={`${dev.device_id}-${ch.id}`} ch={ch} t={t} send={send} saveThreshold={saveThreshold} copyThreshold={copyThreshold} chambers={chambers.length} dev={dev} canRename={isAdmin} onRenamed={reloadDevices}
            th={thresholds.find((x) => x.chamber === ch.id)} />
        ))}
      </>}

      <div className="panel flex items-center justify-between" style={{ padding: "12px 16px" }}>
        <span className="flex items-center gap-2" style={{ fontSize: 13 }}>
          {notifPerm === "granted" ? <Bell size={15} /> : <BellOff size={15} />} {t.notifications}
        </span>
        {notifPerm === "granted" ? <span data-testid="notif-status" style={{ fontSize: 12, color: "var(--green)" }}>{t.notifOn}</span>
          : notifPerm === "denied" ? <span data-testid="notif-status" style={{ fontSize: 12, color: "var(--accent)" }}>{t.notifBlocked}</span>
          : notifPerm === "unsupported" ? <span data-testid="notif-status" style={{ fontSize: 12, color: "var(--muted)" }}>{t.notifUnsupported}</span>
          : <button data-testid="notif-enable" className="action-btn" onClick={requestNotif} style={{ padding: "6px 12px", fontSize: 12 }}>{t.enableNotif}</button>}
      </div>

      {isAdmin && (user.role !== "superadmin" || clientId) && <>
        <AutoReturnCard key={`r-${clientId}`} t={t} clientId={clientId} clientName={dev?.client_name} onSaved={reloadDevices} />
        <ClientContactCard key={`c-${clientId}`} t={t} clientId={clientId} clientName={dev?.client_name} />
        <RatesCard key={`p-${clientId}`} t={t} clientId={clientId} clientName={dev?.client_name} />
        <MonthlyReportCard key={`m-${clientId}`} t={t} clientId={clientId} clientName={dev?.client_name} />
        <AlarmRecipientsCard key={`a-${clientId}`} t={t} clientId={clientId} clientName={dev?.client_name} />
        <EscalationCard key={`e-${clientId}`} t={t} clientId={clientId} />
        <UsersCard key={`u-${clientId}`} t={t} me={user} clientId={clientId} clientName={dev?.client_name} />
      </>}
      {user.role === "superadmin" && <>
        <BrokerForm t={t} config={config} onSaved={onConfigSaved} />
        <PlcScaleCard t={t} />
        <SiteCard t={t} site={site} reloadSite={reloadSite} />
      </>}
      <InstallCard t={t} />
    </div>
  );
};
