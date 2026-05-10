import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "@/hooks/use-toast";
import { UploadCloud, FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Item = { name: string; status: "uploading" | "processing" | "done" | "error"; message?: string; docId?: string };

export default function UploadPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<Item[]>([]);

  const onDrop = useCallback(async (files: File[]) => {
    if (!user) return;
    for (const file of files) {
      const idx = items.length;
      setItems((p) => [...p, { name: file.name, status: "uploading" }]);
      try {
        const path = `${user.id}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("ap-documents").upload(path, file, { contentType: file.type });
        if (upErr) throw upErr;

        const { data: doc, error: insErr } = await supabase
          .from("documents")
          .insert({
            user_id: user.id,
            file_path: path,
            file_name: file.name,
            mime_type: file.type,
            status: "processing",
          })
          .select("id")
          .single();
        if (insErr || !doc) throw insErr || new Error("Insert failed");

        setItems((p) => p.map((it, i) => i === idx + 0 ? { ...it, status: "processing", docId: doc.id } : it));

        const { error: fnErr } = await supabase.functions.invoke("extract-document", {
          body: { document_id: doc.id },
        });
        if (fnErr) throw fnErr;

        setItems((p) => p.map((it) => it.docId === doc.id ? { ...it, status: "done" } : it));
      } catch (e: any) {
        toast({ title: `Failed: ${file.name}`, description: e.message, variant: "destructive" });
        setItems((p) => p.map((it, i) => i === idx ? { ...it, status: "error", message: e.message } : it));
      }
    }
  }, [user, items.length]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "application/pdf": [".pdf"], "image/png": [".png"], "image/jpeg": [".jpg", ".jpeg"] },
    multiple: true,
  });

  return (
    <div className="p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Upload documents</h1>
        <p className="text-sm text-muted-foreground">Drop supplier invoices, POs, or delivery notes. AI will classify and extract.</p>
      </header>

      <div
        {...getRootProps()}
        className={`flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-12 text-center transition-colors ${
          isDragActive ? "border-primary bg-primary/5" : "border-border bg-background hover:bg-muted/30"
        }`}
      >
        <input {...getInputProps()} />
        <UploadCloud className="mb-3 h-10 w-10 text-muted-foreground" />
        <p className="text-base font-medium">{isDragActive ? "Drop the files here" : "Drag & drop files here, or click to browse"}</p>
        <p className="mt-1 text-sm text-muted-foreground">PDF, PNG, or JPG</p>
      </div>

      {items.length > 0 && (
        <div className="mt-6 space-y-2">
          {items.map((it, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border bg-background p-3">
              <div className="flex items-center gap-3">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">{it.name}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                {it.status === "uploading" && (<><Loader2 className="h-4 w-4 animate-spin" /> Uploading…</>)}
                {it.status === "processing" && (<><Loader2 className="h-4 w-4 animate-spin text-primary" /> Extracting…</>)}
                {it.status === "done" && (<>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <Button size="sm" variant="outline" onClick={() => navigate(`/documents/${it.docId}`)}>Review</Button>
                </>)}
                {it.status === "error" && (<><AlertCircle className="h-4 w-4 text-destructive" /> <span className="text-destructive">{it.message}</span></>)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
