// Made from the database. After changing schema.sql, make it again with:
//   npx supabase gen types typescript --project-id <project id> --schema public > src/utils/supabase/database.types.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      boq_items: {
        Row: {
          approved_variations: number;
          created_at: string;
          csi_division: string | null;
          description: string;
          division_code: string | null;
          id: string;
          original_amount: number | null;
          project_id: string;
          quantity: number;
          quantity_source: Database["public"]["Enums"]["quantity_source"];
          revised_amount: number | null;
          revit_element_id: string | null;
          revit_synced_at: string | null;
          unit: string;
          unit_rate: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          approved_variations?: number;
          created_at?: string;
          csi_division?: never;
          description: string;
          division_code?: string | null;
          id?: string;
          original_amount?: never;
          project_id: string;
          quantity?: number;
          quantity_source?: Database["public"]["Enums"]["quantity_source"];
          revised_amount?: never;
          revit_element_id?: string | null;
          revit_synced_at?: string | null;
          unit: string;
          unit_rate?: number;
          updated_at?: string;
        };
        Update: {
          approved_variations?: number;
          created_at?: string;
          csi_division?: never;
          description?: string;
          division_code?: string | null;
          id?: string;
          original_amount?: never;
          project_id?: string;
          quantity?: number;
          quantity_source?: Database["public"]["Enums"]["quantity_source"];
          revised_amount?: never;
          revit_element_id?: string | null;
          revit_synced_at?: string | null;
          unit?: string;
          unit_rate?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "boq_items_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      feasibility_models: {
        Row: {
          construction_cost: number;
          contingency_percent: number;
          created_at: string;
          expected_sales: number;
          finance_cost: number;
          id: string;
          land_cost: number;
          marketing_cost: number;
          name: string;
          notes: string | null;
          other_cost: number;
          professional_fees: number;
          profit: number | null;
          project_id: string;
          total_cost: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          construction_cost?: number;
          contingency_percent?: number;
          created_at?: string;
          expected_sales?: number;
          finance_cost?: number;
          id?: string;
          land_cost?: number;
          marketing_cost?: number;
          name: string;
          notes?: string | null;
          other_cost?: number;
          professional_fees?: number;
          profit?: never;
          project_id: string;
          total_cost?: never;
          updated_at?: string;
        };
        Update: {
          construction_cost?: number;
          contingency_percent?: number;
          created_at?: string;
          expected_sales?: number;
          finance_cost?: number;
          id?: string;
          land_cost?: number;
          marketing_cost?: number;
          name?: string;
          notes?: string | null;
          other_cost?: number;
          professional_fees?: number;
          profit?: never;
          project_id?: string;
          total_cost?: never;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "feasibility_models_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      monthly_progress: {
        Row: {
          actual_cost: number | null;
          actual_progress_percent: number | null;
          created_at: string;
          id: string;
          month: string;
          notes: string | null;
          planned_cost: number;
          planned_progress_percent: number;
          project_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          actual_cost?: number | null;
          actual_progress_percent?: number | null;
          created_at?: string;
          id?: string;
          month: string;
          notes?: string | null;
          planned_cost?: number;
          planned_progress_percent: number;
          project_id: string;
          updated_at?: string;
        };
        Update: {
          actual_cost?: number | null;
          actual_progress_percent?: number | null;
          created_at?: string;
          id?: string;
          month?: string;
          notes?: string | null;
          planned_cost?: number;
          planned_progress_percent?: number;
          project_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "monthly_progress_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_certificates: {
        Row: {
          approved_at: string | null;
          approved_by: string | null;
          certificate_no: string;
          contractor: string;
          created_at: string;
          deductions: number;
          id: string;
          net_due: number | null;
          period_end: string;
          prepared_by: string | null;
          previously_certified: number;
          project_id: string;
          retention_percent: number;
          status: Database["public"]["Enums"]["certificate_status"];
          updated_at: string;
          work_done_to_date: number;
        };
        ComputedFields: never;
        Insert: {
          approved_at?: string | null;
          approved_by?: string | null;
          certificate_no: string;
          contractor: string;
          created_at?: string;
          deductions?: number;
          id?: string;
          net_due?: never;
          period_end: string;
          prepared_by?: string | null;
          previously_certified?: number;
          project_id: string;
          retention_percent?: number;
          status?: Database["public"]["Enums"]["certificate_status"];
          updated_at?: string;
          work_done_to_date?: number;
        };
        Update: {
          approved_at?: string | null;
          approved_by?: string | null;
          certificate_no?: string;
          contractor?: string;
          created_at?: string;
          deductions?: number;
          id?: string;
          net_due?: never;
          period_end?: string;
          prepared_by?: string | null;
          previously_certified?: number;
          project_id?: string;
          retention_percent?: number;
          status?: Database["public"]["Enums"]["certificate_status"];
          updated_at?: string;
          work_done_to_date?: number;
        };
        Relationships: [
          {
            foreignKeyName: "payment_certificates_approved_by_fkey";
            columns: ["approved_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_certificates_prepared_by_fkey";
            columns: ["prepared_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_certificates_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name: string;
          id: string;
          role?: Database["public"]["Enums"]["app_role"];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          code: string;
          created_at: string;
          currency: string;
          end_date: string;
          gross_floor_area_m2: number;
          id: string;
          location: string | null;
          name: string;
          start_date: string;
          units: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          currency?: string;
          end_date: string;
          gross_floor_area_m2: number;
          id?: string;
          location?: string | null;
          name: string;
          start_date: string;
          units: number;
          updated_at?: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          currency?: string;
          end_date?: string;
          gross_floor_area_m2?: number;
          id?: string;
          location?: string | null;
          name?: string;
          start_date?: string;
          units?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      variations: {
        Row: {
          amount: number;
          boq_item_id: string;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          id: string;
          project_id: string;
          reason: string | null;
          requested_by: string | null;
          status: Database["public"]["Enums"]["variation_status"];
          title: string;
          updated_at: string;
          variation_no: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          boq_item_id: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          project_id: string;
          reason?: string | null;
          requested_by?: string | null;
          status?: Database["public"]["Enums"]["variation_status"];
          title: string;
          updated_at?: string;
          variation_no: string;
        };
        Update: {
          amount?: number;
          boq_item_id?: string;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          project_id?: string;
          reason?: string | null;
          requested_by?: string | null;
          status?: Database["public"]["Enums"]["variation_status"];
          title?: string;
          updated_at?: string;
          variation_no?: string;
        };
        Relationships: [
          {
            foreignKeyName: "variations_boq_item_id_project_id_fkey";
            columns: ["boq_item_id", "project_id"];
            isOneToOne: false;
            referencedRelation: "boq_items";
            referencedColumns: ["id", "project_id"];
          },
          {
            foreignKeyName: "variations_decided_by_fkey";
            columns: ["decided_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "variations_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "variations_requested_by_fkey";
            columns: ["requested_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      import_boq_items: {
        Args: {
          items: Json;
          source: Database["public"]["Enums"]["quantity_source"];
          target_project: string;
        };
        Returns: {
          added: number;
          unchanged: number;
          updated: number;
        }[];
      };
    };
    Enums: {
      app_role: "PM" | "QS" | "Engineer";
      certificate_status: "Draft" | "Submitted" | "Approved" | "Paid";
      quantity_source: "Manual" | "Revit" | "Excel";
      variation_status: "Pending" | "Approved" | "Rejected";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["PM", "QS", "Engineer"],
      certificate_status: ["Draft", "Submitted", "Approved", "Paid"],
      quantity_source: ["Manual", "Revit", "Excel"],
      variation_status: ["Pending", "Approved", "Rejected"],
    },
  },
} as const;
