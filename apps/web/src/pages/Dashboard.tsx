import { useEffect, useState, type FormEvent } from "react";
import type { ChannelDto } from "@wa/shared";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

export default function Dashboard() {
  const { activeOrg, createOrg } = useAuth();
  const [channels, setChannels] = useState<ChannelDto[]>([]);
  const [contacts, setContacts] = useState<number | null>(null);
  const [orgName, setOrgName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setChannels([]);
    setContacts(null);
    (async () => {
      try {
        const [chs, contactPage] = await Promise.all([
          api.get<ChannelDto[]>("/channels"),
          api.get<{ total: number }>("/contacts?take=1"),
        ]);
        if (!alive) return;
        setChannels(chs);
        setContacts(contactPage.total);
      } catch {
        /* silent — layout still usable */
      }
    })();
    return () => {
      alive = false;
    };
  }, [activeOrg?.id]);

  async function onCreateOrg(e: FormEvent) {
    e.preventDefault();
    if (!orgName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await createOrg(orgName.trim());
      setOrgName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create organization");
    } finally {
      setBusy(false);
    }
  }

  const connected = channels.filter((c) => c.status === "connected").length;
  const cloud = channels.filter((c) => c.type === "cloud").length;
  const baileys = channels.filter((c) => c.type === "baileys").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{activeOrg?.name ?? "Dashboard"}</h1>
        <p className="text-sm text-slate-500">
          Multi-tenant workspace · role: <span className="font-medium">{activeOrg?.role}</span>
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Channels" value={String(channels.length)} hint={`${connected} connected`} />
        <Stat label="Contacts" value={contacts === null ? "—" : String(contacts)} />
        <Stat label="Cloud API" value={String(cloud)} hint="official" />
        <Stat label="Baileys" value={String(baileys)} hint="unofficial" />
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        <strong>Heads-up:</strong> Baileys is unofficial automation. It violates WhatsApp's Terms
        of Service and numbers can be banned. Prefer Cloud API for compliance; Baileys ships with
        safety caps + throttling.
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Channels
          </h2>
          <div className="mt-3 space-y-2">
            {channels.length === 0 && (
              <p className="text-sm text-slate-400">No channels yet. Add one on the Channels page.</p>
            )}
            {channels.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2"
              >
                <div>
                  <div className="text-sm font-medium">{c.label}</div>
                  <div className="text-xs text-slate-400">
                    {c.type === "cloud" ? "Cloud API" : "Baileys"} · limit {c.dailyLimit}/day
                  </div>
                </div>
                <span
                  className={`badge ${
                    c.status === "connected"
                      ? "bg-brand-50 text-brand-700"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Create organization
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Each organization is an isolated tenant with its own contacts and channels.
          </p>
          <form className="mt-3 flex gap-2" onSubmit={onCreateOrg}>
            <input
              className="input"
              placeholder="Organization name"
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />
            <button className="btn-primary shrink-0" type="submit" disabled={busy}>
              Create
            </button>
          </form>
          {error && <div className="mt-2 text-xs text-red-600">{error}</div>}
        </section>
      </div>
    </div>
  );
}
