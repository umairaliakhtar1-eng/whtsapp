import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { ChannelDto, ContactDto, MessageLogDto } from "@wa/shared";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../lib/auth";

function logBadge(status: string): string {
  if (status === "sent") return "bg-brand-50 text-brand-700";
  if (status === "failed") return "bg-red-50 text-red-600";
  return "bg-slate-100 text-slate-500";
}

export default function Send() {
  const { activeOrgId } = useAuth();
  const [channels, setChannels] = useState<ChannelDto[]>([]);
  const [contacts, setContacts] = useState<ContactDto[]>([]);
  const [logs, setLogs] = useState<MessageLogDto[]>([]);

  const [channelId, setChannelId] = useState("");
  const [to, setTo] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const [chs, contactPage, logList] = await Promise.all([
        api.get<ChannelDto[]>("/channels"),
        api.get<{ items: ContactDto[] }>("/contacts?take=200"),
        api.get<MessageLogDto[]>("/messages?take=20"),
      ]);
      setChannels(chs);
      setContacts(contactPage.items);
      setLogs(logList);
      setChannelId((prev) => {
        if (prev && chs.some((c) => c.id === prev)) return prev;
        return chs.find((c) => c.type === "baileys" && c.status === "connected")?.id ?? "";
      });
    } catch (err) {
      setFeedback({ ok: false, message: errorMessage(err, "Could not load data") });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, activeOrgId]);

  const sendable = channels.filter((c) => c.type === "baileys" && c.status === "connected");

  async function onSend(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      const log = await api.post<MessageLogDto>("/messages/send", {
        channelId,
        to,
        text,
      });
      setFeedback({
        ok: true,
        message: `Message sent${log.waMessageId ? ` (id ${log.waMessageId})` : ""}.`,
      });
      setText("");
      await load();
    } catch (err) {
      setFeedback({ ok: false, message: errorMessage(err, "Could not send message") });
      await load();
    } finally {
      setSending(false);
    }
  }

  function onPickContact(id: string) {
    const contact = contacts.find((c) => c.id === id);
    if (contact) setTo(contact.phone);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Send message</h1>
        <p className="text-sm text-slate-500">
          Type a message and send it from a connected sender number.
        </p>
      </div>

      {sendable.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Koi connected sender number nahi hai. Pehle{" "}
          <Link className="font-medium underline" to="/channels">
            Channels
          </Link>{" "}
          page se Baileys channel add karein aur <strong>Connect → QR scan</strong> karein.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Compose
          </h2>
          <form className="mt-3 space-y-4" onSubmit={onSend}>
            <div>
              <label className="label">From (channel)</label>
              <select
                className="input"
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                required
              >
                <option value="" disabled>
                  Select a connected number…
                </option>
                {sendable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                    {c.phoneNumber ? ` · ${c.phoneNumber}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">Pick a contact (optional)</label>
              <select className="input" defaultValue="" onChange={(e) => onPickContact(e.target.value)}>
                <option value="">— manual number —</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name ? `${c.name} · ${c.phone}` : c.phone}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">To (phone)</label>
              <input
                className="input font-mono"
                placeholder="+923001234567"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="label">Message</label>
              <textarea
                className="input min-h-[120px] resize-y"
                placeholder="Type your message…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={4096}
                required
              />
              <div className="mt-1 text-right text-[11px] text-slate-400">{text.length}/4096</div>
            </div>

            {feedback && (
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  feedback.ok ? "bg-brand-50 text-brand-700" : "bg-red-50 text-red-600"
                }`}
              >
                {feedback.message}
              </div>
            )}

            <button
              className="btn-primary w-full"
              type="submit"
              disabled={sending || sendable.length === 0}
            >
              {sending ? "Sending…" : "Send message"}
            </button>
          </form>
        </section>

        <section className="card overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Recent messages
            </h2>
            <button className="text-xs text-slate-400 hover:text-slate-600" onClick={() => void load()}>
              Refresh
            </button>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-y border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">To</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 && (
                <tr>
                  <td className="px-4 py-6 text-slate-400" colSpan={3}>
                    No messages yet.
                  </td>
                </tr>
              )}
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-2 font-mono text-xs">{l.toPhone}</td>
                  <td className="px-4 py-2">
                    <span className={`badge ${logBadge(l.status)}`}>{l.status}</span>
                    {l.error && (
                      <div className="mt-1 max-w-[220px] truncate text-[11px] text-red-500" title={l.error}>
                        {l.error}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2 text-xs text-slate-400">
                    {new Date(l.createdAt).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
