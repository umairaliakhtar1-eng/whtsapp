import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { ContactDto, ImportResult } from "@wa/shared";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../lib/auth";
import { parseContactsCsv } from "../lib/csv";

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

  const [csv, setCsv] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);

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
      setError(errorMessage(err, "Could not load contacts"));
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
      setError(errorMessage(err, "Could not add contact"));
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
      setError(errorMessage(err, "Could not delete contact"));
    }
  }

  async function onImportCsv(e: FormEvent) {
    e.preventDefault();
    const contacts = parseContactsCsv(csv);
    if (contacts.length === 0) {
      setError("CSV mein koi valid row nahi mili. Format: phone, name, tags");
      return;
    }
    setImporting(true);
    setError(null);
    setImportResult(null);
    try {
      const res = await api.post<ImportResult>("/contacts/import", { contacts });
      setImportResult(
        `${res.created} added · ${res.skipped} skipped · ${res.invalid} invalid (total ${res.received})`,
      );
      if (res.errors.length) setError(res.errors.join("; "));
      setCsv("");
      await load(search.trim());
    } catch (err) {
      setError(errorMessage(err, "Could not import contacts"));
    } finally {
      setImporting(false);
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsv(await file.text());
    e.target.value = "";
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

      <section className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Bulk import (CSV)
          </h2>
          <label className="btn-ghost cursor-pointer py-1 text-xs">
            Upload .csv
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              className="hidden"
              onChange={onFile}
            />
          </label>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Format:{" "}
          <code className="rounded bg-slate-100 px-1">phone, name, tags</code> — tags{" "}
          <code className="rounded bg-slate-100 px-1">;</code> ya{" "}
          <code className="rounded bg-slate-100 px-1">|</code> se separate. Header row optional. Ek
          line = ek contact.
        </p>
        <form className="mt-3 space-y-2" onSubmit={onImportCsv}>
          <textarea
            className="input min-h-[90px] resize-y font-mono text-xs"
            placeholder={"+923001234567, Ayesha Khan, lead;vip\n+923009876543, Bilal Ahmed, customer\n+923331112223"}
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-400">
              {csv.trim()
                ? `${parseContactsCsv(csv).length} row(s) detected`
                : "Paste CSV or upload a file"}
            </span>
            <button className="btn-primary py-1.5" type="submit" disabled={importing || !csv.trim()}>
              {importing ? "Importing…" : "Import contacts"}
            </button>
          </div>
          {importResult && (
            <div className="rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700">
              {importResult}
            </div>
          )}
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
