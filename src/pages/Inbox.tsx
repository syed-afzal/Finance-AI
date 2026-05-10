import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtMoney, docTypeLabel, statusMeta } from "@/lib/format";
import { format } from "date-fns";
import { Download, Upload as UploadIcon, RefreshCw } from "lucide-react";
import { toast } from "@/hooks/use-toast";

type Doc = {
  id: string;
  doc_type: string;
  status: string;
  vendor_name: string | null;
  doc_number: string | null;
  issue_date: string | null;
  currency: string | null;
  grand_total: number | null;
  created_at: string;
  file_name: string;
};

export default function Inbox() {
  const { user } = useAuth();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeF, setTypeF] = useState("all");
  const [statusF, setStatusF] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("documents")
      .select("id,doc_type,status,vendor_name,doc_number,issue_date,currency,grand_total,created_at,file_name")
      .order("created_at", { ascending: false });
    if (error) toast({ title: "Failed to load", description: error.message, variant: "destructive" });
    setDocs((data as Doc[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel("documents-inbox")
      .on("postgres_changes", { event: "*", schema: "public", table: "documents" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (typeF !== "all" && d.doc_type !== typeF) return false;
      if (statusF !== "all" && d.status !== statusF) return false;
      if (!q) return true;
      return (
        (d.vendor_name ?? "").toLowerCase().includes(q) ||
        (d.doc_number ?? "").toLowerCase().includes(q) ||
        d.file_name.toLowerCase().includes(q)
      );
    });
  }, [docs, search, typeF, statusF]);

  const toggle = (id: string) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };

  const exportCsv = async () => {
    const ids = selected.size ? Array.from(selected) : filtered.map((d) => d.id);
    if (!ids.length) return;
    const { data: docsRows } = await supabase.from("documents").select("*").in("id", ids);
    const { data: liRows } = await supabase.from("line_items").select("*").in("document_id", ids);
    const headers = [
      "doc_id","doc_type","status","vendor_name","vendor_tax_id","doc_number","issue_date","due_date","po_reference",
      "currency","subtotal","tax_total","withholding","grand_total","line_position","line_description","line_quantity","line_unit_price","line_tax_rate","line_total",
    ];
    const rows: string[] = [headers.join(",")];
    for (const d of docsRows ?? []) {
      const lis = (liRows ?? []).filter((l: any) => l.document_id === d.id);
      if (!lis.length) {
        rows.push(headers.map((h) => csv((d as any)[h.replace(/^doc_/, h.startsWith("doc_id") ? "id" : h)])).join(","));
      } else {
        for (const li of lis) {
          rows.push([
            d.id, d.doc_type, d.status, d.vendor_name, d.vendor_tax_id, d.doc_number, d.issue_date, d.due_date, d.po_reference,
            d.currency, d.subtotal, d.tax_total, d.withholding, d.grand_total,
            li.position, li.description, li.quantity, li.unit_price, li.tax_rate, li.line_total,
          ].map(csv).join(","));
        }
      }
    }
    download(rows.join("\n"), "documents.csv", "text/csv");
  };

  const exportJson = async () => {
    const ids = selected.size ? Array.from(selected) : filtered.map((d) => d.id);
    if (!ids.length) return;
    const { data: docsRows } = await supabase.from("documents").select("*").in("id", ids);
    const { data: liRows } = await supabase.from("line_items").select("*").in("document_id", ids);
    const { data: txRows } = await supabase.from("tax_lines").select("*").in("document_id", ids);
    const out = (docsRows ?? []).map((d: any) => ({
      ...d,
      line_items: (liRows ?? []).filter((l: any) => l.document_id === d.id),
      tax_breakdown: (txRows ?? []).filter((t: any) => t.document_id === d.id),
    }));
    download(JSON.stringify(out, null, 2), "documents.json", "application/json");
  };

  return (
    <div className="p-6">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Document inbox</h1>
          <p className="text-sm text-muted-foreground">All your supplier documents in one place.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-4 w-4" /> CSV</Button>
          <Button variant="outline" size="sm" onClick={exportJson}><Download className="h-4 w-4" /> JSON</Button>
          <Button asChild size="sm"><Link to="/upload"><UploadIcon className="h-4 w-4" /> Upload</Link></Button>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Search vendor, doc number, file…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-sm" />
        <Select value={typeF} onValueChange={setTypeF}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="invoice">Invoice</SelectItem>
            <SelectItem value="purchase_order">Purchase Order</SelectItem>
            <SelectItem value="delivery_note">Delivery Note</SelectItem>
            <SelectItem value="unknown">Unknown</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusF} onValueChange={setStatusF}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="processing">Processing</SelectItem>
            <SelectItem value="needs_review">Needs review</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-lg border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"></TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Doc #</TableHead>
              <TableHead>Issue date</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={7} className="py-12 text-center text-muted-foreground">Loading…</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                No documents yet. <Link to="/upload" className="font-medium text-primary hover:underline">Upload one →</Link>
              </TableCell></TableRow>
            ) : (
              filtered.map((d) => {
                const sm = statusMeta(d.status);
                return (
                  <TableRow key={d.id} className="cursor-pointer">
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggle(d.id)} />
                    </TableCell>
                    <TableCell><Link to={`/documents/${d.id}`} className="block">
                      <span className="rounded-md border bg-muted/50 px-2 py-0.5 text-xs font-medium">{docTypeLabel(d.doc_type)}</span>
                    </Link></TableCell>
                    <TableCell><Link to={`/documents/${d.id}`} className="block font-medium">{d.vendor_name || <span className="text-muted-foreground">—</span>}</Link></TableCell>
                    <TableCell><Link to={`/documents/${d.id}`} className="block font-mono text-xs">{d.doc_number || "—"}</Link></TableCell>
                    <TableCell><Link to={`/documents/${d.id}`} className="block text-sm">{d.issue_date ? format(new Date(d.issue_date), "MMM d, yyyy") : "—"}</Link></TableCell>
                    <TableCell className="text-right"><Link to={`/documents/${d.id}`} className="block font-mono">{fmtMoney(d.grand_total, d.currency)}</Link></TableCell>
                    <TableCell><Link to={`/documents/${d.id}`} className="block"><span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${sm.cls}`}>{sm.label}</span></Link></TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

const csv = (v: any) => {
  if (v === null || v === undefined) return "";
  const s = String(v).replace(/"/g, '""');
  return /[",\n]/.test(s) ? `"${s}"` : s;
};
const download = (content: string, name: string, type: string) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
};
