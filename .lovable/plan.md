
# AP Automation MVP — Document Extraction & Review

A focused Accounts Payable MVP: upload a supplier invoice, purchase order, or delivery note → AI auto-classifies the doc type → extracts and labels every field → user reviews/edits in a side-by-side viewer → approves and exports.

## Core flows

**1. Auth (single-user)**
- Email + password sign-up / sign-in
- Each user has a private workspace (their own documents only)

**2. Upload**
- Drag-and-drop or file picker (PDF, PNG, JPG)
- Multi-file upload with per-file progress
- Files stored privately in Lovable Cloud storage

**3. Auto-classify + extract (AI-powered)**
- Lovable AI (Gemini) reads the document, decides if it's an **Invoice / Purchase Order / Delivery Note**, and returns labeled fields via structured tool-calling
- Fields extracted:
  - **Header**: vendor name, vendor tax ID, doc number, issue date, due date, PO reference, currency
  - **Line items**: description, quantity, unit price, line total, tax rate per line
  - **Totals**: subtotal, tax breakdown (rate → base → tax amount, supports multi-rate VAT), withholding, grand total
- Status flows: `Processing → Needs Review → Approved`

**4. Document inbox**
- List view with filters by type, status, vendor, date
- Columns: type badge, vendor, doc #, date, total, status
- Search by vendor or doc number

**5. Review & edit (the heart of the MVP)**
- **Split-pane layout**: original document preview on the left, extracted fields form on the right
- Every field is editable; confidence indicator shows where AI was unsure
- Editable line-item table with add/remove rows
- Tax breakdown table (rate, base, tax amount)
- Manually override the auto-classified document type if wrong
- **Approve** locks the record; **Reject** sends back for re-upload

**6. Export**
- Export selected/approved documents as **CSV** (header + line items) or **JSON**
- Single-document and bulk export

## Pages

- `/auth` — sign in / sign up
- `/` — Document inbox (default landing after login)
- `/upload` — upload zone
- `/documents/:id` — split-pane review & edit
- `/settings` — basic profile / sign out

## Design direction

Clean, data-dense SaaS aesthetic suitable for finance teams: neutral light theme, blue accent for primary actions, monospaced numbers in tables, clear status badges (amber = needs review, green = approved, gray = processing). Inter for UI, JetBrains Mono for amounts and IDs.

## Tech & infra

- **Lovable Cloud** for auth, Postgres (documents, line_items, tax_lines tables with RLS by user_id), and private file storage
- **Lovable AI Gateway** (Gemini Flash with vision) called from an edge function for classification + structured field extraction
- React + Tailwind + shadcn/ui on the frontend; react-pdf for the document viewer

## Explicitly out of scope for MVP (can come next)
- 3-way matching (Invoice ↔ PO ↔ DN)
- AR (customer invoices)
- Aging dashboards, approval workflows, multi-user orgs
- ERP integrations (QuickBooks, SAP, etc.)
