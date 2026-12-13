import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { ContactDto } from "@wa/shared";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";

export default function Contacts() {
  const { activeOrgId } = useAuth();
  const [items, setItems] = useState<ContactDto[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [tags, setTags] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async (term: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ items: ContactDto[]; total: number }>(
        `/contacts?take=200&search=${encodeURIComponent(term)}`,
      );
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load contacts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load("");
  }, [load, activeOrgId]);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    await load(search.trim());
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    try {
      await api.post<ContactDto>("/contacts", {
        phone,
        name,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      setPhone("");
      setName("");
      setTags("");
      await load(search.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add contact");
    } finally {
      setAdding(false);
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm("Delete this contact?")) return;
    try {
      await api.del(`/contacts/${id}`);
      await load(search.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete contact");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Contacts</h1>
          <p className="text-sm text-slate-500">{total} contact(s) in this organization.</p>
        </div>
        <form className="flex gap-2" onSubmit={onSearch}>
          <input
            className="input w-56"
            placeholder="Search phone or name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn-ghost" type="submit">
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>
      )}

      <section className="card">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Add contact
        </h2>
        <form className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]" onSubmit={onAdd}>
          <div>
            <label className="label">Phone (E.164)</label>
            <input
              className="input"
              placeholder="+923001234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Name</label>
            <input
              className="input"
              placeholder="Optional"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Tags (comma)</label>
            <input
              className="input"
              placeholder="lead, vip"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <button className="btn-primary" type="submit" disabled={adding}>
              {adding ? "Adding…" : "Add"}
            </button>
          </div>
        </form>
      </section>

      <section className="card overflow-hidden p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Tags</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td className="px-4 py-6 text-slate-400" colSpan={5}>
                  Loading…
                </td>
              </tr>
            )}
            {!loading && items.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-slate-400" colSpan={5}>
                  No contacts found.
                </td>
              </tr>
            )}
            {!loading &&
              items.map((c) => (
                <tr key={c.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium">{c.name || "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs">{c.phone}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.tags.length === 0 && <span className="text-slate-300">—</span>}
                      {c.tags.map((t) => (
                        <span key={t} className="badge bg-slate-100 text-slate-600">
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {c.optedOut ? (
                      <span className="badge bg-red-50 text-red-600">opted out</span>
                    ) : c.optIn ? (
                      <span className="badge bg-brand-50 text-brand-700">opt-in</span>
                    ) : (
                      <span className="badge bg-slate-100 text-slate-500">no consent</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button className="btn-danger py-1" onClick={() => onDelete(c.id)}>
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
