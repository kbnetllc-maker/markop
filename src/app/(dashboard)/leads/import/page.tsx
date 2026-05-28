"use client";
import { useState, useRef } from "react";
import { Upload, ArrowLeft, CheckCircle, AlertTriangle, FileText } from "lucide-react";
import Link from "next/link";

interface ParsedLead {
  name: string;
  email: string;
  phone: string;
  company: string;
  title: string;
  source: string;
  notes: string;
  row: number;
}

interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };
  const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, "_"));
  const rows = lines.slice(1).map((l) => parseCSVLine(l));
  return { headers, rows };
}

const FIELD_ALIASES: Record<string, string[]> = {
  name: ["name", "full_name", "contact_name", "lead_name", "first_name"],
  email: ["email", "email_address", "e-mail"],
  phone: ["phone", "phone_number", "mobile", "cell", "telephone"],
  company: ["company", "organization", "company_name", "business", "employer"],
  title: ["title", "job_title", "position", "role"],
  source: ["source", "lead_source", "channel"],
  notes: ["notes", "note", "comments", "description"],
};

function mapHeaders(headers: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    for (const alias of aliases) {
      const idx = headers.indexOf(alias);
      if (idx !== -1) {
        map[field] = idx;
        break;
      }
    }
  }
  return map;
}

const inputStyle = {
  width: "100%",
  padding: "0.625rem 0.75rem",
  background: "var(--color-surface-2)",
  border: "1px solid var(--color-border)",
  borderRadius: "6px",
  color: "var(--color-text)",
  fontSize: "0.875rem",
  outline: "none",
  boxSizing: "border-box" as const,
};

export default function LeadImportPage() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<ParsedLead[]>([]);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [headerMap, setHeaderMap] = useState<Record<string, number>>({});
  const [fileName, setFileName] = useState("");
  const [defaultSource, setDefaultSource] = useState("csv_import");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState("");

  function handleFile(file: File) {
    setFileName(file.name);
    setResult(null);
    setError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const { headers, rows } = parseCSV(text);
      if (!headers.length) { setError("Could not parse CSV. Make sure the first row is headers."); return; }
      setRawHeaders(headers);
      const map = mapHeaders(headers);
      setHeaderMap(map);
      const leads: ParsedLead[] = rows.slice(0, 5).map((row, i) => ({
        name: row[map.name ?? -1] ?? "",
        email: row[map.email ?? -1] ?? "",
        phone: row[map.phone ?? -1] ?? "",
        company: row[map.company ?? -1] ?? "",
        title: row[map.title ?? -1] ?? "",
        source: row[map.source ?? -1] || defaultSource,
        notes: row[map.notes ?? -1] ?? "",
        row: i + 2,
      }));
      setPreview(leads);
    };
    reader.readAsText(file);
  }

  async function runImport() {
    if (!fileRef.current?.files?.[0]) return;
    setImporting(true);
    setError("");
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target?.result as string;
        const { headers, rows } = parseCSV(text);
        const map = mapHeaders(headers);
        const leads = rows.map((row) => ({
          name: row[map.name ?? -1]?.trim() || "Unknown",
          email: row[map.email ?? -1]?.trim() || null,
          phone: row[map.phone ?? -1]?.trim() || null,
          company: row[map.company ?? -1]?.trim() || null,
          title: row[map.title ?? -1]?.trim() || null,
          source: row[map.source ?? -1]?.trim() || defaultSource,
          notes: row[map.notes ?? -1]?.trim() || null,
        })).filter((l) => l.name && l.name !== "Unknown");

        const res = await fetch("/api/leads/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leads }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Import failed");
        setResult(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Import failed");
      } finally {
        setImporting(false);
      }
    };
    reader.readAsText(fileRef.current.files[0]);
  }

  return (
    <div style={{ padding: "2rem", maxWidth: "760px" }}>
      <div style={{ marginBottom: "2rem" }}>
        <Link href="/leads" style={{ display: "inline-flex", alignItems: "center", gap: "0.375rem", color: "var(--color-text-muted)", textDecoration: "none", fontSize: "0.875rem", marginBottom: "1rem" }}>
          <ArrowLeft size={14} /> Back to Leads
        </Link>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.25rem" }}>Import Leads from CSV</h1>
        <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
          Upload a CSV file. MarkOp will auto-detect columns and import your leads.
        </p>
      </div>

      {result ? (
        <div className="surface" style={{ padding: "2rem", textAlign: "center" }}>
          <CheckCircle size={32} style={{ color: "var(--color-accent-2)", margin: "0 auto 1rem" }} />
          <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem" }}>Import Complete</h2>
          <p style={{ color: "var(--color-text-2)", marginBottom: "0.375rem" }}>
            {result.imported} leads imported successfully
          </p>
          {result.skipped > 0 && (
            <p style={{ color: "var(--color-warning)", fontSize: "0.875rem" }}>
              {result.skipped} rows skipped (missing name or duplicate)
            </p>
          )}
          {result.errors.length > 0 && (
            <p style={{ color: "var(--color-danger)", fontSize: "0.875rem" }}>{result.errors[0]}</p>
          )}
          <Link
            href="/leads"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.5rem", marginTop: "1.5rem", padding: "0.625rem 1.25rem", background: "var(--color-accent)", color: "white", borderRadius: "6px", textDecoration: "none", fontWeight: 600, fontSize: "0.875rem" }}
          >
            View Leads
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {/* Upload Area */}
          <div
            className="surface"
            style={{
              padding: "3rem",
              textAlign: "center",
              cursor: "pointer",
              borderStyle: "dashed",
            }}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (file?.name.endsWith(".csv")) {
                handleFile(file);
              }
            }}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              style={{ display: "none" }}
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
            {fileName ? (
              <>
                <FileText size={28} style={{ color: "var(--color-accent)", margin: "0 auto 0.75rem" }} />
                <p style={{ fontWeight: 600 }}>{fileName}</p>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", marginTop: "0.25rem" }}>Click to change file</p>
              </>
            ) : (
              <>
                <Upload size={28} style={{ color: "var(--color-text-muted)", margin: "0 auto 0.75rem" }} />
                <p style={{ fontWeight: 600, marginBottom: "0.25rem" }}>Drop your CSV here or click to browse</p>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
                  Supported columns: name, email, phone, company, title, source, notes
                </p>
              </>
            )}
          </div>

          {/* Source Tag */}
          <div className="surface" style={{ padding: "1.25rem" }}>
            <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 500, color: "var(--color-text-2)", marginBottom: "0.375rem" }}>
              Default Source Tag
            </label>
            <input value={defaultSource} onChange={(e) => setDefaultSource(e.target.value)} style={inputStyle} placeholder="e.g. csv_import, cold_list, referral" />
          </div>

          {/* Column Mapping Preview */}
          {rawHeaders.length > 0 && (
            <div className="surface" style={{ padding: "1.25rem" }}>
              <p style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.875rem" }}>Detected Columns</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem", marginBottom: "1rem" }}>
                {rawHeaders.map((h) => {
                  const fieldEntry = Object.entries(headerMap).find(([, idx]) => rawHeaders[idx] === h);
                  return (
                    <span
                      key={h}
                      className={fieldEntry ? "badge badge-approved" : "badge badge-info"}
                    >
                      {h}{fieldEntry ? ` → ${fieldEntry[0]}` : ""}
                    </span>
                  );
                })}
              </div>
              {!("name" in headerMap) && (
                <div style={{ display: "flex", gap: "0.5rem", padding: "0.625rem 0.75rem", background: "rgba(245,158,11,0.08)", borderRadius: "5px", alignItems: "flex-start" }}>
                  <AlertTriangle size={14} style={{ color: "var(--color-warning)", marginTop: "0.1rem", flexShrink: 0 }} />
                  <p style={{ fontSize: "0.8125rem", color: "var(--color-warning)" }}>
                    Could not detect a &apos;name&apos; column. Rename your column to &apos;name&apos;, &apos;full_name&apos;, or &apos;contact_name&apos; and re-upload.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Preview */}
          {preview.length > 0 && (
            <div className="surface" style={{ padding: "1.25rem", overflowX: "auto" }}>
              <p style={{ fontSize: "0.875rem", fontWeight: 600, marginBottom: "0.875rem" }}>Preview (first {preview.length} rows)</p>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8125rem" }}>
                <thead>
                  <tr>
                    {["Name", "Email", "Company", "Title", "Source"].map((h) => (
                      <th key={h} style={{ textAlign: "left", padding: "0.5rem 0.75rem", color: "var(--color-text-muted)", fontWeight: 500, borderBottom: "1px solid var(--color-border)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.map((lead) => (
                    <tr key={lead.row}>
                      <td style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid var(--color-border)" }}>{lead.name || "—"}</td>
                      <td style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid var(--color-border)", color: "var(--color-text-2)" }}>{lead.email || "—"}</td>
                      <td style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid var(--color-border)", color: "var(--color-text-2)" }}>{lead.company || "—"}</td>
                      <td style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid var(--color-border)", color: "var(--color-text-2)" }}>{lead.title || "—"}</td>
                      <td style={{ padding: "0.5rem 0.75rem", borderBottom: "1px solid var(--color-border)", color: "var(--color-text-3)" }}>{lead.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {error && (
            <div style={{ padding: "0.75rem 1rem", background: "rgba(244,63,94,0.08)", border: "1px solid rgba(244,63,94,0.25)", borderRadius: "6px", color: "var(--color-danger)", fontSize: "0.875rem" }}>
              {error}
            </div>
          )}

          {preview.length > 0 && (
            <button
              onClick={runImport}
              disabled={importing || !("name" in headerMap)}
              style={{
                padding: "0.875rem 1.5rem",
                background: importing || !("name" in headerMap) ? "var(--color-surface-2)" : "var(--color-accent)",
                color: importing || !("name" in headerMap) ? "var(--color-text-muted)" : "white",
                border: "none",
                borderRadius: "8px",
                fontWeight: 700,
                fontSize: "0.9375rem",
                cursor: importing || !("name" in headerMap) ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "0.5rem",
              }}
            >
              <Upload size={16} />
              {importing ? "Importing…" : `Import Leads from ${fileName}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}