import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { MessageSquareWarning, Plus, Trash2, ArrowUp } from "lucide-react";
import { API } from "@/api";

export const EscalationCard = ({ t, clientId }) => {
  const q = clientId ? `?client_id=${clientId}` : "";
  const [c, setC] = useState(null);
  const [phone, setPhone] = useState("");
  const [token, setToken] = useState("");
  const load = useCallback(() => axios.get(`${API}/alarm-escalation${q}`).then(({ data }) => setC(data)).catch(() => {}), [q]);
  useEffect(() => { load(); }, [load]);
  if (!c) return null;
  const save = async (next, tok = null) => {
    try {
      const { data } = await axios.put(`${API}/alarm-escalation${q}`, { enabled: next.enabled, delay_min: next.delay_min, phones: next.phones,
        sms_sender: next.sms_sender, ...(tok !== null && { sms_token: tok }) });
      setC(data); toast.success(t.saved); return true;
    } catch (e) { toast.error(e.response?.data?.detail?.toString?.() || t.saveFailed); return false; }
  };
  const move = (i) => { const p = [...c.phones]; [p[i - 1], p[i]] = [p[i], p[i - 1]]; save({ ...c, phones: p }); };
  const configured = (c.sms_token_set && c.sms_sender) || c.global_sms;
  return (
    <div className="panel panel-pad" data-testid="escalation-card">
      <div className="flex items-center justify-between mb-2">
        <span className="flex items-center gap-2 font-head" style={{ fontSize: 15, fontWeight: 600 }}><MessageSquareWarning size={16} /> {t.escTitle}</span>
        <input type="checkbox" checked={c.enabled} onChange={(e) => save({ ...c, enabled: e.target.checked })} data-testid="esc-enabled"
          style={{ accentColor: "var(--primary)", width: 20, height: 20 }} />
      </div>
      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 10 }}>{t.escHint}</div>
      <label className="flex items-center justify-between mb-3" style={{ fontSize: 13 }}>{t.escDelay}
        <select className="num-input" value={c.delay_min} onChange={(e) => save({ ...c, delay_min: Number(e.target.value) })} data-testid="esc-delay" style={{ width: 110, fontSize: 13 }}>
          {[5, 10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} min</option>)}
        </select>
      </label>
      <div className="space-y-2 mb-2">
        {c.phones.map((p, i) => (
          <div key={p} className="reg-cell flex items-center gap-2" style={{ padding: "6px 10px", fontSize: 13 }} data-testid={`esc-phone-${i}`}>
            <b style={{ color: "var(--primary)" }}>{i + 1}.</b><span style={{ flex: 1 }}>{p}</span>
            <span style={{ fontSize: 10, color: "var(--muted)" }}>{t.escAfter.replace("{m}", c.delay_min * (i + 1))}</span>
            {i > 0 && <button className="sp-btn" onClick={() => move(i)} data-testid={`esc-up-${i}`} aria-label="up"><ArrowUp size={13} /></button>}
            <button className="sp-btn" onClick={() => save({ ...c, phones: c.phones.filter((x) => x !== p) })} data-testid={`esc-del-${i}`} aria-label="delete"><Trash2 size={13} /></button>
          </div>
        ))}
      </div>
      <div className="flex gap-2 mb-3">
        <input className="num-input" style={{ fontSize: 13 }} placeholder="+48 600 100 200" value={phone} onChange={(e) => setPhone(e.target.value)} data-testid="esc-new-phone" />
        <button className="action-btn" disabled={!phone.trim()} onClick={async () => { if (await save({ ...c, phones: [...c.phones, phone] })) setPhone(""); }}
          data-testid="esc-add" style={{ padding: "0 14px" }}><Plus size={15} /></button>
      </div>
      <div className="reg-cell" style={{ padding: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{t.escSmsTitle}</div>
        <div style={{ fontSize: 11, color: configured ? "var(--primary)" : "var(--warn-text)", marginBottom: 8 }} data-testid="esc-sms-status">
          {configured ? t.escSmsOn : t.escSmsMock}</div>
        <div className="grid gap-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <input className="num-input" style={{ fontSize: 12 }} placeholder={t.escSender} value={c.sms_sender} maxLength={11}
            onChange={(e) => setC({ ...c, sms_sender: e.target.value })} data-testid="esc-sender" />
          <input className="num-input" style={{ fontSize: 12 }} type="password" autoComplete="off" placeholder={c.sms_token_set ? "••••••••" : t.escToken}
            value={token} onChange={(e) => setToken(e.target.value)} data-testid="esc-token" />
        </div>
        <div className="flex gap-2" style={{ marginTop: 8 }}>
          <button className="action-btn" style={{ flex: 1, padding: 8, fontSize: 12 }} data-testid="esc-sms-save"
            onClick={async () => { if (await save(c, token || null)) setToken(""); }}>{t.save}</button>
          {c.sms_token_set && <button className="action-btn" style={{ padding: "8px 12px", fontSize: 12 }} data-testid="esc-token-remove"
            onClick={() => save(c, "")}>{t.escTokenRemove}</button>}
        </div>
      </div>
    </div>
  );
};
