import { useEffect, useState } from "react";
import axios from "axios";
import { BellRing, CheckCircle2, AlertTriangle } from "lucide-react";
import { API } from "@/api";

const fmt = (iso) => (iso ? new Date(iso).toLocaleString("pl-PL") : "");

export const SmsAckScreen = ({ token }) => {
  const [a, setA] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    axios.get(`${API}/public/ack/${encodeURIComponent(token)}`).then(({ data }) => setA(data))
      .catch(() => setErr("Link jest nieważny lub alarm został usunięty."));
  }, [token]);
  const ack = async () => {
    setBusy(true);
    try { setA((await axios.post(`${API}/public/ack/${encodeURIComponent(token)}`)).data); }
    catch (e) { setErr("Nie udało się potwierdzić. Spróbuj ponownie."); }
    setBusy(false);
  };
  const goApp = () => { window.location.href = "/"; };
  return (
    <div className="app-shell flex items-center justify-center p-5" data-testid="sms-ack-screen">
      <div className="panel w-full max-w-sm space-y-4" style={{ padding: 22 }}>
        <div className="flex items-center gap-2 font-head" style={{ fontSize: 18 }}>
          <BellRing size={20} style={{ color: "var(--danger, #ef4444)" }} /> Potwierdzenie alarmu
        </div>
        {err && <div className="flex gap-2 text-sm" data-testid="sms-ack-error"><AlertTriangle size={16} /> {err}</div>}
        {!a && !err && <div className="text-sm" style={{ color: "var(--muted)" }}>Wczytywanie…</div>}
        {a && (
          <>
            <div className="space-y-1 text-sm" data-testid="sms-ack-details">
              <div className="font-head" style={{ fontSize: 16 }}>{a.device}{a.chamber ? ` – ${a.chamber}` : ""}</div>
              <div>{a.reason}</div>
              <div style={{ color: "var(--muted)" }}>Od: {fmt(a.start)}{a.end ? ` · zakończony ${fmt(a.end)}` : " · trwa"}</div>
            </div>
            {a.ack_at ? (
              <div className="flex items-center gap-2 text-sm" style={{ color: "var(--ok, #22c55e)" }} data-testid="sms-ack-done">
                <CheckCircle2 size={18} /> Potwierdzony: {a.ack_by} · {fmt(a.ack_at)}
              </div>
            ) : (
              <button className="action-btn w-full justify-center" style={{ padding: "14px", fontSize: 16 }} onClick={ack} disabled={busy}
                data-testid="sms-ack-button">{busy ? "Potwierdzanie…" : "Potwierdzam alarm"}</button>
            )}
          </>
        )}
        <button className="text-sm underline" style={{ color: "var(--muted)" }} onClick={goApp} data-testid="sms-ack-open-app">Otwórz aplikację</button>
      </div>
    </div>
  );
};
