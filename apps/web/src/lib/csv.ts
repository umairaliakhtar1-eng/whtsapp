export interface ParsedContact {
  phone: string;
  name?: string;
  tags?: string[];
}

/** Parses CSV text into contacts. Columns: phone, name, tags (tags use ; or |). */
export function parseContactsCsv(text: string): ParsedContact[] {
  const rows = parseRows(text);
  if (rows.length === 0) return [];

  let start = 0;
  const firstCell = (rows[0]?.[0] ?? "").trim().toLowerCase();
  if (
    ["phone", "number", "mobile", "contact", "phone number", "whatsapp", "telephone"].includes(
      firstCell,
    )
  ) {
    start = 1;
  }

  const out: ParsedContact[] = [];
  for (let i = start; i < rows.length; i++) {
    const row = rows[i]!;
    const phone = (row[0] ?? "").trim();
    if (!phone) continue;

    const name = (row[1] ?? "").trim();
    const tagsRaw = (row[2] ?? "").trim();
    const tags = tagsRaw
      ? tagsRaw
          .split(/[;|]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    out.push({
      phone,
      ...(name ? { name } : {}),
      ...(tags.length ? { tags } : {}),
    });
  }
  return out;
}

/** Minimal RFC-4180-ish parser: supports quoted fields, commas, newlines. */
function parseRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}
