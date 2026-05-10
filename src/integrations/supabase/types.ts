export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      documents: {
        Row: {
          ai_confidence: number | null
          ai_raw: Json | null
          created_at: string
          currency: string | null
          doc_number: string | null
          doc_type: Database["public"]["Enums"]["doc_type"]
          due_date: string | null
          error_message: string | null
          file_name: string
          file_path: string
          grand_total: number | null
          id: string
          issue_date: string | null
          mime_type: string | null
          notes: string | null
          po_reference: string | null
          status: Database["public"]["Enums"]["doc_status"]
          subtotal: number | null
          tax_total: number | null
          updated_at: string
          user_id: string
          vendor_name: string | null
          vendor_tax_id: string | null
          withholding: number | null
        }
        Insert: {
          ai_confidence?: number | null
          ai_raw?: Json | null
          created_at?: string
          currency?: string | null
          doc_number?: string | null
          doc_type?: Database["public"]["Enums"]["doc_type"]
          due_date?: string | null
          error_message?: string | null
          file_name: string
          file_path: string
          grand_total?: number | null
          id?: string
          issue_date?: string | null
          mime_type?: string | null
          notes?: string | null
          po_reference?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          subtotal?: number | null
          tax_total?: number | null
          updated_at?: string
          user_id: string
          vendor_name?: string | null
          vendor_tax_id?: string | null
          withholding?: number | null
        }
        Update: {
          ai_confidence?: number | null
          ai_raw?: Json | null
          created_at?: string
          currency?: string | null
          doc_number?: string | null
          doc_type?: Database["public"]["Enums"]["doc_type"]
          due_date?: string | null
          error_message?: string | null
          file_name?: string
          file_path?: string
          grand_total?: number | null
          id?: string
          issue_date?: string | null
          mime_type?: string | null
          notes?: string | null
          po_reference?: string | null
          status?: Database["public"]["Enums"]["doc_status"]
          subtotal?: number | null
          tax_total?: number | null
          updated_at?: string
          user_id?: string
          vendor_name?: string | null
          vendor_tax_id?: string | null
          withholding?: number | null
        }
        Relationships: []
      }
      line_items: {
        Row: {
          created_at: string
          description: string | null
          document_id: string
          id: string
          line_total: number | null
          position: number
          quantity: number | null
          tax_rate: number | null
          unit_price: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          document_id: string
          id?: string
          line_total?: number | null
          position?: number
          quantity?: number | null
          tax_rate?: number | null
          unit_price?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          document_id?: string
          id?: string
          line_total?: number | null
          position?: number
          quantity?: number | null
          tax_rate?: number | null
          unit_price?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "line_items_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tax_lines: {
        Row: {
          amount: number | null
          base: number | null
          created_at: string
          document_id: string
          id: string
          label: string | null
          rate: number | null
          user_id: string
        }
        Insert: {
          amount?: number | null
          base?: number | null
          created_at?: string
          document_id: string
          id?: string
          label?: string | null
          rate?: number | null
          user_id: string
        }
        Update: {
          amount?: number | null
          base?: number | null
          created_at?: string
          document_id?: string
          id?: string
          label?: string | null
          rate?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tax_lines_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      doc_status:
        | "processing"
        | "needs_review"
        | "approved"
        | "rejected"
        | "failed"
      doc_type: "invoice" | "purchase_order" | "delivery_note" | "unknown"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      doc_status: [
        "processing",
        "needs_review",
        "approved",
        "rejected",
        "failed",
      ],
      doc_type: ["invoice", "purchase_order", "delivery_note", "unknown"],
    },
  },
} as const
