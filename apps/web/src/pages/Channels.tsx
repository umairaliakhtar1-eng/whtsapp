import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { ChannelDto, ChannelType } from "@wa/shared";
import { api } from "../lib/api";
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

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setChannels(await api.get<ChannelDto[]>("/channels"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load channels");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, activeOrgId]);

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
      setError(err instanceof Error ? err.message : "Could not add channel");
    } finally {
      setAdding(false);
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm("Delete this channel?")) return;
    try {
      await api.del(`/channels/${id}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete channel");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Channels</h1>
        <p className="text-sm text-slate-500">
          Connect official Cloud API or unofficial Baileys numbers.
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
        <p className="mt-3 text-xs text-slate-400">
          Connect flow (QR for Baileys, credentials for Cloud API) arrives in M2/M3. Channels are
          created as <span className="font-medium">disconnected</span> for now.
        </p>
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
                <span className="text-slate-300">No number set</span>
              )}
              <span className="mx-1">·</span>
              limit {c.dailyLimit}/day
            </div>

            <div className="mt-auto flex justify-end">
              <button className="btn-danger py-1" onClick={() => onDelete(c.id)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
