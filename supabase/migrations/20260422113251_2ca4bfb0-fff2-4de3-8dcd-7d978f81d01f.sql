
-- =========== profiles ===========
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE USING (auth.uid() = user_id);

-- =========== documents ===========
CREATE TYPE public.doc_type AS ENUM ('invoice','purchase_order','delivery_note','unknown');
CREATE TYPE public.doc_status AS ENUM ('processing','needs_review','approved','rejected','failed');

CREATE TABLE public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT,
  doc_type public.doc_type NOT NULL DEFAULT 'unknown',
  status public.doc_status NOT NULL DEFAULT 'processing',
  vendor_name TEXT,
  vendor_tax_id TEXT,
  doc_number TEXT,
  issue_date DATE,
  due_date DATE,
  po_reference TEXT,
  currency TEXT,
  subtotal NUMERIC(14,2),
  tax_total NUMERIC(14,2),
  withholding NUMERIC(14,2),
  grand_total NUMERIC(14,2),
  notes TEXT,
  ai_confidence NUMERIC(4,3),
  ai_raw JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own docs select" ON public.documents FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own docs insert" ON public.documents FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own docs update" ON public.documents FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own docs delete" ON public.documents FOR DELETE USING (auth.uid() = user_id);
CREATE INDEX idx_documents_user ON public.documents(user_id, created_at DESC);

-- =========== line_items ===========
CREATE TABLE public.line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  position INT NOT NULL DEFAULT 0,
  description TEXT,
  quantity NUMERIC(14,3),
  unit_price NUMERIC(14,4),
  tax_rate NUMERIC(6,3),
  line_total NUMERIC(14,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.line_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own li select" ON public.line_items FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own li insert" ON public.line_items FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own li update" ON public.line_items FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own li delete" ON public.line_items FOR DELETE USING (auth.uid() = user_id);
CREATE INDEX idx_line_items_doc ON public.line_items(document_id, position);

-- =========== tax_lines ===========
CREATE TABLE public.tax_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rate NUMERIC(6,3),
  base NUMERIC(14,2),
  amount NUMERIC(14,2),
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.tax_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tx select" ON public.tax_lines FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own tx insert" ON public.tax_lines FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own tx update" ON public.tax_lines FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own tx delete" ON public.tax_lines FOR DELETE USING (auth.uid() = user_id);
CREATE INDEX idx_tax_lines_doc ON public.tax_lines(document_id);

-- =========== updated_at trigger ===========
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_documents_updated BEFORE UPDATE ON public.documents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========== handle new user ===========
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, display_name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email,'@',1)));
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =========== storage bucket ===========
INSERT INTO storage.buckets (id, name, public) VALUES ('ap-documents', 'ap-documents', false);

CREATE POLICY "own files select" ON storage.objects FOR SELECT
USING (bucket_id = 'ap-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "own files insert" ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'ap-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "own files update" ON storage.objects FOR UPDATE
USING (bucket_id = 'ap-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "own files delete" ON storage.objects FOR DELETE
USING (bucket_id = 'ap-documents' AND auth.uid()::text = (storage.foldername(name))[1]);
