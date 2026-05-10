// Edge function: classifies a document and extracts AP fields using Lovable AI Gateway
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

const extractionTool = {
  type: "function",
  function: {
    name: "extract_ap_document",
    description:
      "Classify and extract all fields from an Accounts Payable document (invoice, purchase order, or delivery note).",
    parameters: {
      type: "object",
      properties: {
        doc_type: {
          type: "string",
          enum: ["invoice", "purchase_order", "delivery_note", "unknown"],
        },
        vendor_name: { type: "string" },
        vendor_tax_id: { type: "string" },
        doc_number: { type: "string" },
        issue_date: { type: "string", description: "ISO YYYY-MM-DD" },
        due_date: { type: "string", description: "ISO YYYY-MM-DD" },
        po_reference: { type: "string" },
        currency: { type: "string", description: "ISO 4217 (USD, EUR, INR...)" },
        subtotal: { type: "number" },
        tax_total: { type: "number" },
        withholding: { type: "number" },
        grand_total: { type: "number" },
        notes: { type: "string" },
        confidence: { type: "number", description: "0.0 to 1.0" },
        line_items: {
          type: "array",
          items: {
            type: "object",
            properties: {
              description: { type: "string" },
              quantity: { type: "number" },
              unit_price: { type: "number" },
              tax_rate: { type: "number", description: "VAT/GST percent" },
              line_total: { type: "number" },
            },
          },
        },
        tax_breakdown: {
          type: "array",
          items: {
            type: "object",
            properties: {
              rate: { type: "number" },
              base: { type: "number" },
              amount: { type: "number" },
              label: { type: "string" },
            },
          },
        },
      },
      required: ["doc_type", "confidence"],
      additionalProperties: false,
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { document_id } = await req.json();
    if (!document_id) throw new Error("document_id required");

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: doc, error: docErr } = await admin
      .from("documents")
      .select("*")
      .eq("id", document_id)
      .single();
    if (docErr || !doc) throw new Error(docErr?.message || "Document not found");

    // Signed URL so AI can fetch the file
    const { data: signed, error: signedErr } = await admin.storage
      .from("ap-documents")
      .createSignedUrl(doc.file_path, 60 * 10);
    if (signedErr || !signed) throw new Error(signedErr?.message || "Cannot sign url");

    // Download file & convert to base64 data URL for the model
    const fileResp = await fetch(signed.signedUrl);
    const buf = new Uint8Array(await fileResp.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    const b64 = btoa(bin);
    const mime = doc.mime_type || "application/pdf";
    const dataUrl = `data:${mime};base64,${b64}`;

    const systemPrompt =
      "You are an expert Accounts Payable document parser. You receive supplier invoices, purchase orders or delivery notes (PDF or image). Classify the document and extract every field accurately. For dates, return ISO YYYY-MM-DD. For amounts, return numbers without currency symbols or thousands separators. If a field is missing, omit it. Always call the extract_ap_document tool.";

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              { type: "text", text: "Classify and extract all fields from this document." },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        tools: [extractionTool],
        tool_choice: { type: "function", function: { name: "extract_ap_document" } },
      }),
    });

    if (!aiResp.ok) {
      const txt = await aiResp.text();
      console.error("AI gateway error", aiResp.status, txt);
      await admin
        .from("documents")
        .update({
          status: "failed",
          error_message:
            aiResp.status === 429
              ? "Rate limit exceeded, please try again later."
              : aiResp.status === 402
              ? "AI credits exhausted. Add funds in Settings → Workspace → Usage."
              : `AI error ${aiResp.status}`,
        })
        .eq("id", document_id);
      return new Response(JSON.stringify({ error: "AI gateway error", status: aiResp.status }), {
        status: aiResp.status === 429 || aiResp.status === 402 ? aiResp.status : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiJson = await aiResp.json();
    const toolCall = aiJson.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall) throw new Error("No tool_call in AI response");
    const args = JSON.parse(toolCall.function.arguments);

    // Update document
    await admin
      .from("documents")
      .update({
        doc_type: args.doc_type || "unknown",
        status: "needs_review",
        vendor_name: args.vendor_name ?? null,
        vendor_tax_id: args.vendor_tax_id ?? null,
        doc_number: args.doc_number ?? null,
        issue_date: args.issue_date ?? null,
        due_date: args.due_date ?? null,
        po_reference: args.po_reference ?? null,
        currency: args.currency ?? null,
        subtotal: args.subtotal ?? null,
        tax_total: args.tax_total ?? null,
        withholding: args.withholding ?? null,
        grand_total: args.grand_total ?? null,
        notes: args.notes ?? null,
        ai_confidence: args.confidence ?? null,
        ai_raw: args,
        error_message: null,
      })
      .eq("id", document_id);

    // Replace line items
    await admin.from("line_items").delete().eq("document_id", document_id);
    if (Array.isArray(args.line_items) && args.line_items.length) {
      const rows = args.line_items.map((li: any, i: number) => ({
        document_id,
        user_id: doc.user_id,
        position: i,
        description: li.description ?? null,
        quantity: li.quantity ?? null,
        unit_price: li.unit_price ?? null,
        tax_rate: li.tax_rate ?? null,
        line_total: li.line_total ?? null,
      }));
      await admin.from("line_items").insert(rows);
    }

    // Replace tax lines
    await admin.from("tax_lines").delete().eq("document_id", document_id);
    if (Array.isArray(args.tax_breakdown) && args.tax_breakdown.length) {
      const rows = args.tax_breakdown.map((t: any) => ({
        document_id,
        user_id: doc.user_id,
        rate: t.rate ?? null,
        base: t.base ?? null,
        amount: t.amount ?? null,
        label: t.label ?? null,
      }));
      await admin.from("tax_lines").insert(rows);
    }

    return new Response(JSON.stringify({ ok: true, extracted: args }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extract-document error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
