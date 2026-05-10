import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { ArrowLeft, Check, Plus, Save, Trash2, X, Loader2 } from "lucide-react";
import { docTypeLabel, statusMeta } from "@/lib/format";

type Doc = any;
type LI = { id?: string; position: number; description: string | null; quantity: number | null; unit_price: number | null; tax_rate: number | null; line_total: number | null };
type TX = { id?: string; rate: number | null; base: number | null; amount: number | null; label: string | null };

export default function DocumentReview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [items, setItems] = useState<LI[]>([]);
  const [taxes, setTaxes] = useState<TX[]>([]);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [{ data: d }, { data: li }, { data: tx }] = await Promise.all([
        supabase.from("documents").select("*").eq("id", id).maybeSingle(),
        supabase.from("line_items").select("*").eq("document_id", id).order("position"),
        supabase.from("tax_lines").select("*").eq("document_id", id),
      ]);
      if (cancelled) return;
      if (!d) { toast({ title: "Not found", variant: "destructive" }); navigate("/"); return; }
      setDoc(d);
      setItems((li ?? []).map((l: any) => ({ id: l.id, position: l.position, description: l.description, quantity: l.quantity, unit_price: l.unit_price, tax_rate: l.tax_rate, line_total: l.line_total })));
      setTaxes((tx ?? []).map((t: any) => ({ id: t.id, rate: t.rate, base: t.base, amount: t.amount, label: t.label })));
      const { data: signed } = await supabase.storage.from("ap-documents").createSignedUrl(d.file_path, 60 * 30);
      setFileUrl(signed?.signedUrl ?? null);
      setLoading(false);
    })();

    const channel = supabase
      .channel(`doc-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "documents", filter: `id=eq.${id}` }, (payload) => {
        setDoc(payload.new);
        if ((payload.new as any).status === "needs_review") {
          // refetch related
          supabase.from("line_items").select("*").eq("document_id", id).order("position").then(({ data }) => {
            setItems((data ?? []).map((l: any) => ({ id: l.id, position: l.position, description: l.description, quantity: l.quantity, unit_price: l.unit_price, tax_rate: l.tax_rate, line_total: l.line_total })));
          });
          supabase.from("tax_lines").select("*").eq("document_id", id).then(({ data }) => {
            setTaxes((data ?? []).map((t: any) => ({ id: t.id, rate: t.rate, base: t.base, amount: t.amount, label: t.label })));
          });
        }
      })
      .subscribe();
    return () => { cancelled = true; supabase.removeChannel(channel); };
  }, [id, navigate]);

  const setField = (k: string, v: any) => setDoc((d: Doc) => ({ ...d, [k]: v }));

  const computedTotal = useMemo(() => {
    return items.reduce((sum, l) => sum + (Number(l.line_total) || 0), 0);
  }, [items]);

  const save = async (newStatus?: string) => {
    if (!doc) return;
    setSaving(true);
    try {
      const updates: any = {
        doc_type: doc.doc_type,
        vendor_name: doc.vendor_name,
        vendor_tax_id: doc.vendor_tax_id,
        doc_number: doc.doc_number,
        issue_date: doc.issue_date || null,
        due_date: doc.due_date || null,
        po_reference: doc.po_reference,
        currency: doc.currency,
        subtotal: doc.subtotal === "" ? null : doc.subtotal,
        tax_total: doc.tax_total === "" ? null : doc.tax_total,
        withholding: doc.withholding === "" ? null : doc.withholding,
        grand_total: doc.grand_total === "" ? null : doc.grand_total,
        notes: doc.notes,
      };
      if (newStatus) updates.status = newStatus;
      const { error } = await supabase.from("documents").update(updates).eq("id", doc.id);
      if (error) throw error;

      // Replace line items
      await supabase.from("line_items").delete().eq("document_id", doc.id);
      if (items.length) {
        await supabase.from("line_items").insert(items.map((l, i) => ({
          document_id: doc.id,
          user_id: doc.user_id,
          position: i,
          description: l.description,
          quantity: numOrNull(l.quantity),
          unit_price: numOrNull(l.unit_price),
          tax_rate: numOrNull(l.tax_rate),
          line_total: numOrNull(l.line_total),
        })));
      }
      // Replace tax lines
      await supabase.from("tax_lines").delete().eq("document_id", doc.id);
      if (taxes.length) {
        await supabase.from("tax_lines").insert(taxes.map((t) => ({
          document_id: doc.id,
          user_id: doc.user_id,
          rate: numOrNull(t.rate),
          base: numOrNull(t.base),
          amount: numOrNull(t.amount),
          label: t.label,
        })));
      }
      toast({ title: newStatus === "approved" ? "Approved" : newStatus === "rejected" ? "Rejected" : "Saved" });
      if (newStatus) navigate("/");
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !doc) {
    return <div className="flex h-screen items-center justify-center text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…</div>;
  }

  const sm = statusMeta(doc.status);
  const locked = doc.status === "approved";
  const isProcessing = doc.status === "processing";

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b bg-background px-6 py-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft className="h-4 w-4" /> Inbox</Link></Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-semibold">{doc.file_name}</h1>
              <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${sm.cls}`}>{sm.label}</span>
              {doc.ai_confidence != null && (
                <span className="text-xs text-muted-foreground">AI confidence {Math.round(doc.ai_confidence * 100)}%</span>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {!locked && (
            <>
              <Button variant="outline" size="sm" disabled={saving} onClick={() => save()}><Save className="h-4 w-4" /> Save</Button>
              <Button variant="outline" size="sm" disabled={saving} onClick={() => save("rejected")}><X className="h-4 w-4" /> Reject</Button>
              <Button size="sm" disabled={saving || isProcessing} onClick={() => save("approved")}><Check className="h-4 w-4" /> Approve</Button>
            </>
          )}
        </div>
      </header>

      <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-2">
        <div className="overflow-auto bg-muted/30 p-4">
          {fileUrl ? (
            doc.mime_type?.startsWith("image/") ? (
              <img src={fileUrl} alt={doc.file_name} className="mx-auto max-w-full rounded border bg-background shadow-sm" />
            ) : (
              <iframe src={fileUrl} title="document" className="h-full min-h-[80vh] w-full rounded border bg-background" />
            )
          ) : (
            <div className="text-muted-foreground">Loading file…</div>
          )}
        </div>

        <div className="overflow-auto border-l bg-background p-6">
          {isProcessing && (
            <div className="mb-4 flex items-center gap-2 rounded-md border bg-muted/30 p-3 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> AI is extracting fields…
            </div>
          )}
          {doc.error_message && (
            <div className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
              {doc.error_message}
            </div>
          )}

          <Section title="Document">
            <Field label="Type">
              <Select value={doc.doc_type} onValueChange={(v) => setField("doc_type", v)} disabled={locked}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="invoice">Invoice</SelectItem>
                  <SelectItem value="purchase_order">Purchase Order</SelectItem>
                  <SelectItem value="delivery_note">Delivery Note</SelectItem>
                  <SelectItem value="unknown">Unknown</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Document number"><Input value={doc.doc_number ?? ""} onChange={(e) => setField("doc_number", e.target.value)} disabled={locked} className="font-mono" /></Field>
            <Field label="Issue date"><Input type="date" value={doc.issue_date ?? ""} onChange={(e) => setField("issue_date", e.target.value)} disabled={locked} /></Field>
            <Field label="Due date"><Input type="date" value={doc.due_date ?? ""} onChange={(e) => setField("due_date", e.target.value)} disabled={locked} /></Field>
            <Field label="PO reference"><Input value={doc.po_reference ?? ""} onChange={(e) => setField("po_reference", e.target.value)} disabled={locked} className="font-mono" /></Field>
            <Field label="Currency"><Input value={doc.currency ?? ""} onChange={(e) => setField("currency", e.target.value.toUpperCase())} disabled={locked} maxLength={3} /></Field>
          </Section>

          <Section title="Vendor">
            <Field label="Name"><Input value={doc.vendor_name ?? ""} onChange={(e) => setField("vendor_name", e.target.value)} disabled={locked} /></Field>
            <Field label="Tax ID"><Input value={doc.vendor_tax_id ?? ""} onChange={(e) => setField("vendor_tax_id", e.target.value)} disabled={locked} className="font-mono" /></Field>
          </Section>

          <Section title="Line items" action={!locked && (
            <Button size="sm" variant="outline" onClick={() => setItems((p) => [...p, { position: p.length, description: "", quantity: null, unit_price: null, tax_rate: null, line_total: null }])}>
              <Plus className="h-3.5 w-3.5" /> Add row
            </Button>
          )}>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead className="w-20 text-right">Qty</TableHead>
                    <TableHead className="w-28 text-right">Unit price</TableHead>
                    <TableHead className="w-20 text-right">Tax %</TableHead>
                    <TableHead className="w-28 text-right">Total</TableHead>
                    {!locked && <TableHead className="w-10"></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow><TableCell colSpan={locked ? 5 : 6} className="text-center text-sm text-muted-foreground">No line items</TableCell></TableRow>
                  ) : items.map((l, i) => (
                    <TableRow key={i}>
                      <TableCell><Input value={l.description ?? ""} onChange={(e) => updateItem(setItems, i, { description: e.target.value })} disabled={locked} /></TableCell>
                      <TableCell><Input type="number" step="any" value={l.quantity ?? ""} onChange={(e) => updateItem(setItems, i, { quantity: e.target.value as any })} disabled={locked} className="text-right font-mono" /></TableCell>
                      <TableCell><Input type="number" step="any" value={l.unit_price ?? ""} onChange={(e) => updateItem(setItems, i, { unit_price: e.target.value as any })} disabled={locked} className="text-right font-mono" /></TableCell>
                      <TableCell><Input type="number" step="any" value={l.tax_rate ?? ""} onChange={(e) => updateItem(setItems, i, { tax_rate: e.target.value as any })} disabled={locked} className="text-right font-mono" /></TableCell>
                      <TableCell><Input type="number" step="any" value={l.line_total ?? ""} onChange={(e) => updateItem(setItems, i, { line_total: e.target.value as any })} disabled={locked} className="text-right font-mono" /></TableCell>
                      {!locked && <TableCell><Button size="icon" variant="ghost" onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))}><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {items.length > 0 && (
              <div className="mt-2 text-right text-xs text-muted-foreground">Sum of lines: <span className="font-mono">{computedTotal.toFixed(2)}</span></div>
            )}
          </Section>

          <Section title="Tax breakdown" action={!locked && (
            <Button size="sm" variant="outline" onClick={() => setTaxes((p) => [...p, { rate: null, base: null, amount: null, label: null }])}>
              <Plus className="h-3.5 w-3.5" /> Add row
            </Button>
          )}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Label</TableHead>
                  <TableHead className="w-24 text-right">Rate %</TableHead>
                  <TableHead className="w-32 text-right">Base</TableHead>
                  <TableHead className="w-32 text-right">Amount</TableHead>
                  {!locked && <TableHead className="w-10"></TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {taxes.length === 0 ? (
                  <TableRow><TableCell colSpan={locked ? 4 : 5} className="text-center text-sm text-muted-foreground">No tax lines</TableCell></TableRow>
                ) : taxes.map((t, i) => (
                  <TableRow key={i}>
                    <TableCell><Input value={t.label ?? ""} onChange={(e) => updateItem(setTaxes, i, { label: e.target.value })} disabled={locked} /></TableCell>
                    <TableCell><Input type="number" step="any" value={t.rate ?? ""} onChange={(e) => updateItem(setTaxes, i, { rate: e.target.value as any })} disabled={locked} className="text-right font-mono" /></TableCell>
                    <TableCell><Input type="number" step="any" value={t.base ?? ""} onChange={(e) => updateItem(setTaxes, i, { base: e.target.value as any })} disabled={locked} className="text-right font-mono" /></TableCell>
                    <TableCell><Input type="number" step="any" value={t.amount ?? ""} onChange={(e) => updateItem(setTaxes, i, { amount: e.target.value as any })} disabled={locked} className="text-right font-mono" /></TableCell>
                    {!locked && <TableCell><Button size="icon" variant="ghost" onClick={() => setTaxes((p) => p.filter((_, idx) => idx !== i))}><Trash2 className="h-3.5 w-3.5" /></Button></TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Section>

          <Section title="Totals">
            <Field label="Subtotal"><Input type="number" step="any" value={doc.subtotal ?? ""} onChange={(e) => setField("subtotal", e.target.value)} disabled={locked} className="text-right font-mono" /></Field>
            <Field label="Tax total"><Input type="number" step="any" value={doc.tax_total ?? ""} onChange={(e) => setField("tax_total", e.target.value)} disabled={locked} className="text-right font-mono" /></Field>
            <Field label="Withholding"><Input type="number" step="any" value={doc.withholding ?? ""} onChange={(e) => setField("withholding", e.target.value)} disabled={locked} className="text-right font-mono" /></Field>
            <Field label="Grand total"><Input type="number" step="any" value={doc.grand_total ?? ""} onChange={(e) => setField("grand_total", e.target.value)} disabled={locked} className="text-right font-mono font-semibold" /></Field>
          </Section>
        </div>
      </div>
    </div>
  );
}

const Section = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="mb-6">
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      {action}
    </div>
    <div className="grid gap-3 sm:grid-cols-2">{children}</div>
  </section>
);
const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <Label className="text-xs text-muted-foreground">{label}</Label>
    {children}
  </div>
);
function updateItem<T>(setter: React.Dispatch<React.SetStateAction<T[]>>, idx: number, patch: Partial<T>) {
  setter((p) => p.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
}
function numOrNull(v: any) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}
