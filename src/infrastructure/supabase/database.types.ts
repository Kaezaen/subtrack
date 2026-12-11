export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      categories: {
        Row: {
          category_id: string
          color: string
          icon: Database["public"]["Enums"]["category_icon"]
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          color: string
          icon: Database["public"]["Enums"]["category_icon"]
          name: string
          user_id: string
        }
        Update: {
          category_id?: string
          color?: string
          icon?: Database["public"]["Enums"]["category_icon"]
          name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["user_id"]
          },
        ]
      }
      exchange_rates: {
        Row: {
          base_currency: Database["public"]["Enums"]["currency_code"]
          rate: string
          source_currency: Database["public"]["Enums"]["currency_code"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_currency: Database["public"]["Enums"]["currency_code"]
          rate: string
          source_currency: Database["public"]["Enums"]["currency_code"]
          user_id: string
        }
        Update: {
          base_currency?: Database["public"]["Enums"]["currency_code"]
          rate?: string
          source_currency?: Database["public"]["Enums"]["currency_code"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exchange_rates_user_id_base_currency_fkey"
            columns: ["user_id", "base_currency"]
            isOneToOne: false
            referencedRelation: "settings"
            referencedColumns: ["user_id", "base_currency"]
          },
        ]
      }
      settings: {
        Row: {
          base_currency: Database["public"]["Enums"]["currency_code"]
          user_id: string
          week_start: Database["public"]["Enums"]["week_start"] | null
        }
        ComputedFields: never
        Insert: {
          base_currency?: Database["public"]["Enums"]["currency_code"]
          user_id: string
          week_start?: Database["public"]["Enums"]["week_start"] | null
        }
        Update: {
          base_currency?: Database["public"]["Enums"]["currency_code"]
          user_id?: string
          week_start?: Database["public"]["Enums"]["week_start"] | null
        }
        Relationships: [
          {
            foreignKeyName: "settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["user_id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          amount_minor: number
          billing_frequency: Database["public"]["Enums"]["billing_frequency"]
          category_id: string
          color: string | null
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          first_billing_date: string
          id: string
          name: string
          notes: string | null
          payment_method: string | null
          revision: number
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at: string
          user_id: string
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          billing_frequency: Database["public"]["Enums"]["billing_frequency"]
          category_id: string
          color?: string | null
          created_at?: string
          currency: Database["public"]["Enums"]["currency_code"]
          first_billing_date: string
          id: string
          name: string
          notes?: string | null
          payment_method?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id: string
          website_url?: string | null
        }
        Update: {
          amount_minor?: number
          billing_frequency?: Database["public"]["Enums"]["billing_frequency"]
          category_id?: string
          color?: string | null
          created_at?: string
          currency?: Database["public"]["Enums"]["currency_code"]
          first_billing_date?: string
          id?: string
          name?: string
          notes?: string | null
          payment_method?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
          user_id?: string
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_category_id_fkey"
            columns: ["user_id", "category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["user_id", "category_id"]
          },
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["user_id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          revision: number
          status: Database["public"]["Enums"]["workspace_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          revision?: number
          status?: Database["public"]["Enums"]["workspace_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          revision?: number
          status?: Database["public"]["Enums"]["workspace_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      change_subscription_status: {
        Args: {
          p_expected_row_revision: number
          p_id: string
          p_status: string
        }
        Returns: Json
      }
      create_subscription: {
        Args: {
          p_expected_workspace_revision: number
          p_id: string
          p_input: Json
        }
        Returns: Json
      }
      delete_subscription: {
        Args: { p_expected_row_revision: number; p_id: string }
        Returns: Json
      }
      initialize_workspace: { Args: Record<PropertyKey, never>; Returns: Json }
      read_workspace_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      remove_exchange_rate: {
        Args: {
          p_expected_workspace_revision: number
          p_source_currency: string
        }
        Returns: Json
      }
      set_exchange_rate: {
        Args: {
          p_expected_workspace_revision: number
          p_rate: string
          p_source_currency: string
        }
        Returns: Json
      }
      update_settings: {
        Args: { p_expected_workspace_revision: number; p_input: Json }
        Returns: Json
      }
      update_subscription: {
        Args: { p_expected_row_revision: number; p_id: string; p_input: Json }
        Returns: Json
      }
    }
    Enums: {
      billing_frequency: "weekly" | "monthly" | "quarterly" | "yearly"
      category_icon:
        | "film"
        | "music"
        | "briefcase"
        | "sparkles"
        | "code"
        | "server"
        | "graduation-cap"
        | "gamepad-2"
        | "heart"
        | "shapes"
      currency_code:
        "IDR" | "USD" | "EUR" | "GBP" | "SGD" | "JPY" | "AUD" | "MYR"
      subscription_status: "active" | "paused" | "cancelled"
      week_start: "sunday" | "monday"
      workspace_status: "active" | "deleting"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      billing_frequency: ["weekly", "monthly", "quarterly", "yearly"],
      category_icon: [
        "film",
        "music",
        "briefcase",
        "sparkles",
        "code",
        "server",
        "graduation-cap",
        "gamepad-2",
        "heart",
        "shapes",
      ],
      currency_code: ["IDR", "USD", "EUR", "GBP", "SGD", "JPY", "AUD", "MYR"],
      subscription_status: ["active", "paused", "cancelled"],
      week_start: ["sunday", "monday"],
      workspace_status: ["active", "deleting"],
    },
  },
} as const
