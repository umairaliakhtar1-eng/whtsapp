import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { ChannelDto, ChannelRuntimeStatus, ChannelType } from "@wa/shared";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../lib/auth";

const statusStyles: Record<string, string> = {
  connected: "bg-brand-50 text-brand-700",
  disconnected: "bg-slate-100 text-slate-500",
  connecting: "bg-sky-50 text-sky-600",
  qr: "bg-amber-50 text-amber-700",
  banned: "bg-red-50 text-red-600",
};

export default function Channels() {
  const { activeOrgId } = useAuth();
  const [channels, setChannels] = useState<ChannelDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [type, setType] = useState<ChannelType>("baileys");
  const [label, setLabel] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [adding, setAdding] = useState(false);

  // QR / connect modal
  const [target, setTarget] = useState<ChannelDto | null>(null);
  const [runtime, setRuntime] = useState<ChannelRuntimeStatus>({ status: "connecting", qr: null });
  const [connectBusy, setConnectBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setChannels(await api.get<ChannelDto[]>("/channels"));
    } catch (err) {
      setError(errorMessage(err, "Could not load channels"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, activeOrgId]);

  // Poll runtime status while the connect modal is open.
  useEffect(() => {
    if (!target) return;
    let alive = true;
    const tick = async () => {
      try {
        const status = await api.get<ChannelRuntimeStatus>(`/channels/${target.id}/status`);
        if (!alive) return;
        setRuntime(status);
        if (status.status === "connected") {
          await load();
          setTimeout(() => {
            if (alive) setTarget(null);
          }, 1200);
        }
      } catch {
        /* keep polling */
      }
    };
    void tick();
    const timer = setInterval(tick, 2000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [target, load]);

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    try {
      await api.post<ChannelDto>("/channels", { type, label, phoneNumber });
      setLabel("");
      setPhoneNumber("");
      await load();
    } catch (err) {
      setError(errorMessage(err, "Could not add channel"));
    } finally {
      setAdding(false);
    }
  }

  async function startConnect(channel: ChannelDto) {
    setError(null);
    setRuntime({ status: "connecting", qr: null });
    setTarget(channel);
    setConnectBusy(true);
    try {
      const status = await api.post<ChannelRuntimeStatus>(`/channels/${channel.id}/connect`);
      setRuntime(status);
    } catch (err) {
      setError(errorMessage(err, "Could not start connection"));
      setTarget(null);
    } finally {
      setConnectBusy(false);
    }
  }

  async function onDisconnect(channel: ChannelDto) {
    if (!window.confirm("Disconnect this number? You will need to scan the QR again.")) return;
    try {
      await api.post(`/channels/${channel.id}/disconnect`);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Could not disconnect"));
    }
  }

  async function onDelete(channel: ChannelDto) {
    if (!window.confirm("Delete this channel?")) return;
    try {
      await api.del(`/channels/${channel.id}`);
      await load();
    } catch (err) {
      setError(errorMessage(err, "Could not delete channel"));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Channels</h1>
        <p className="text-sm text-slate-500">
          Connect official Cloud API or unofficial Baileys numbers. The connected number is your{" "}
          <span className="font-medium">sender</span>.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>
      )}

      <section className="card">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Add channel
        </h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-[180px_1fr_1fr_auto]" onSubmit={onAdd}>
          <div>
            <label className="label">Type</label>
            <select
              className="input"
              value={type}
              onChange={(e) => setType(e.target.value as ChannelType)}
            >
              <option value="baileys">Baileys (unofficial)</option>
              <option value="cloud">Cloud API (official)</option>
            </select>
          </div>
          <div>
            <label className="label">Label</label>
            <input
              className="input"
              placeholder="e.g. Sales line"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Phone (optional)</label>
            <input
              className="input"
              placeholder="+923001234567"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <button className="btn-primary" type="submit" disabled={adding}>
              {adding ? "Adding…" : "Add"}
            </button>
          </div>
        </form>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {loading && <p className="text-sm text-slate-400">Loading…</p>}
        {!loading && channels.length === 0 && (
          <p className="text-sm text-slate-400">No channels yet.</p>
        )}
        {channels.map((c) => (
          <div key={c.id} className="card flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-medium">{c.label}</div>
                <div className="text-xs text-slate-400">
                  {c.type === "cloud" ? "Cloud API (official)" : "Baileys (unofficial)"}
                </div>
              </div>
              <span className={`badge ${statusStyles[c.status] ?? "bg-slate-100 text-slate-500"}`}>
                {c.status}
              </span>
            </div>

            <div className="text-xs text-slate-500">
              {c.phoneNumber ? (
                <span className="font-mono">{c.phoneNumber}</span>
              ) : (
                <span className="text-slate-300">Number set after QR scan</span>
              )}
              <span className="mx-1">·</span>
              limit {c.dailyLimit}/day
            </div>

            <div className="mt-auto flex flex-wrap justify-end gap-2">
              {c.type === "baileys" &&
                (c.status === "connected" ? (
                  <button className="btn-ghost py-1" onClick={() => onDisconnect(c)}>
                    Disconnect
                  </button>
                ) : (
                  <button className="btn-primary py-1" onClick={() => startConnect(c)}>
                    {c.status === "qr" ? "Show QR" : "Connect"}
                  </button>
                ))}
              {c.type === "cloud" && (
                <span className="badge bg-slate-100 text-slate-400">
                  connect in M3
                </span>
              )}
              <button className="btn-danger py-1" onClick={() => onDelete(c)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {target && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-sm">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold">Connect sender</h3>
                <p className="text-xs text-slate-500">{target.label}</p>
              </div>
              <button
                className="text-slate-400 hover:text-slate-600"
                onClick={() => setTarget(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 grid place-items-center rounded-xl border border-slate-100 bg-slate-50 p-4">
              {runtime.status === "connected" ? (
                <div className="py-8 text-center">
                  <div className="text-3xl">✅</div>
                  <div className="mt-2 text-sm font-medium text-brand-700">Connected!</div>
                  <div className="text-xs text-slate-500">You can send messages now.</div>
                </div>
              ) : runtime.qr ? (
                <img
                  src={runtime.qr}
                  alt="WhatsApp QR code"
                  className="h-[300px] w-[300px] rounded-lg bg-white"
                />
              ) : (
                <div className="py-16 text-center text-sm text-slate-500">
                  {connectBusy || runtime.status === "connecting"
                    ? "Starting session & generating QR…"
                    : "Waiting for QR…"}
                </div>
              )}
            </div>

            <ol className="mt-4 space-y-1 text-xs text-slate-500">
              <li>1. Phone par WhatsApp kholein</li>
              <li>2. Settings → Linked devices → Link a device</li>
              <li>3. Yeh QR scan karein</li>
            </ol>

            <div className="mt-4 flex justify-end">
              <button className="btn-ghost" onClick={() => setTarget(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
