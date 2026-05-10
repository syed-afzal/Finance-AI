export const fmtMoney = (n: number | null | undefined, currency?: string | null) => {
  if (n === null || n === undefined) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: currency ? "currency" : "decimal",
      currency: currency || undefined,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(n));
  } catch {
    return Number(n).toFixed(2);
  }
};

export const docTypeLabel = (t: string) => {
  switch (t) {
    case "invoice": return "Invoice";
    case "purchase_order": return "Purchase Order";
    case "delivery_note": return "Delivery Note";
    default: return "Unknown";
  }
};

export const statusMeta = (s: string): { label: string; cls: string } => {
  switch (s) {
    case "processing": return { label: "Processing", cls: "bg-muted text-muted-foreground" };
    case "needs_review": return { label: "Needs review", cls: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-300" };
    case "approved": return { label: "Approved", cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-300" };
    case "rejected": return { label: "Rejected", cls: "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-300" };
    case "failed": return { label: "Failed", cls: "bg-red-100 text-red-900 dark:bg-red-500/15 dark:text-red-300" };
    default: return { label: s, cls: "bg-muted text-muted-foreground" };
  }
};
