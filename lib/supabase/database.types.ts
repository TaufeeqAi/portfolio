export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string;
          role: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          role?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      contact_messages: {
        Row: {
          archived_at: string | null;
          created_at: string;
          email: string;
          id: string;
          message: string;
          name: string;
          read_at: string | null;
          reason: string | null;
          status: string;
        };
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          email: string;
          id?: string;
          message: string;
          name: string;
          read_at?: string | null;
          reason?: string | null;
          status?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          email?: string;
          id?: string;
          message?: string;
          name?: string;
          read_at?: string | null;
          reason?: string | null;
          status?: string;
        };
        Relationships: [];
      };
      education: {
        Row: {
          created_at: string;
          details: string;
          end_date: string | null;
          field: string | null;
          id: string;
          institution: string;
          is_visible: boolean;
          location: string | null;
          qualification: string;
          sort_order: number;
          start_date: string | null;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          details?: string;
          end_date?: string | null;
          field?: string | null;
          id?: string;
          institution: string;
          is_visible?: boolean;
          location?: string | null;
          qualification: string;
          sort_order?: number;
          start_date?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          details?: string;
          end_date?: string | null;
          field?: string | null;
          id?: string;
          institution?: string;
          is_visible?: boolean;
          location?: string | null;
          qualification?: string;
          sort_order?: number;
          start_date?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      experience: {
        Row: {
          achievements: string[];
          created_at: string;
          description: string;
          employment_type: string;
          end_date: string | null;
          id: string;
          is_current: boolean;
          location: string | null;
          organization: string;
          role_title: string;
          sort_order: number;
          start_date: string;
          status: string;
          technologies: string[];
          updated_at: string;
        };
        Insert: {
          achievements?: string[];
          created_at?: string;
          description?: string;
          employment_type: string;
          end_date?: string | null;
          id?: string;
          is_current?: boolean;
          location?: string | null;
          organization: string;
          role_title: string;
          sort_order?: number;
          start_date: string;
          status?: string;
          technologies?: string[];
          updated_at?: string;
        };
        Update: {
          achievements?: string[];
          created_at?: string;
          description?: string;
          employment_type?: string;
          end_date?: string | null;
          id?: string;
          is_current?: boolean;
          location?: string | null;
          organization?: string;
          role_title?: string;
          sort_order?: number;
          start_date?: string;
          status?: string;
          technologies?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      profile: {
        Row: {
          avatar_alt: string | null;
          avatar_path: string | null;
          bio: string;
          contact_email: string | null;
          headline: string;
          id: number;
          interests: string[];
          location: string | null;
          name: string;
          resume_path: string | null;
          summary: string;
          updated_at: string;
        };
        Insert: {
          avatar_alt?: string | null;
          avatar_path?: string | null;
          bio?: string;
          contact_email?: string | null;
          headline: string;
          id?: number;
          interests?: string[];
          location?: string | null;
          name: string;
          resume_path?: string | null;
          summary?: string;
          updated_at?: string;
        };
        Update: {
          avatar_alt?: string | null;
          avatar_path?: string | null;
          bio?: string;
          contact_email?: string | null;
          headline?: string;
          id?: number;
          interests?: string[];
          location?: string | null;
          name?: string;
          resume_path?: string | null;
          summary?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_media: {
        Row: {
          alt_text: string;
          caption: string;
          created_at: string;
          height: number | null;
          id: string;
          media_type: string;
          project_id: string;
          sort_order: number;
          storage_path: string;
          width: number | null;
        };
        Insert: {
          alt_text: string;
          caption?: string;
          created_at?: string;
          height?: number | null;
          id?: string;
          media_type?: string;
          project_id: string;
          sort_order?: number;
          storage_path: string;
          width?: number | null;
        };
        Update: {
          alt_text?: string;
          caption?: string;
          created_at?: string;
          height?: number | null;
          id?: string;
          media_type?: string;
          project_id?: string;
          sort_order?: number;
          storage_path?: string;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "project_media_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_skills: {
        Row: {
          project_id: string;
          skill_id: string;
        };
        Insert: {
          project_id: string;
          skill_id: string;
        };
        Update: {
          project_id?: string;
          skill_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_skills_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_skills_skill_id_fkey";
            columns: ["skill_id"];
            isOneToOne: false;
            referencedRelation: "skills";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          architecture: string;
          capability_groups: string[];
          category: string;
          cover_alt: string | null;
          cover_path: string | null;
          created_at: string;
          decisions: string;
          demo_url: string | null;
          evaluation: string;
          evidence_point: string | null;
          featured: boolean;
          goals: string;
          id: string;
          lessons: string;
          limitations: string;
          next_steps: string;
          ownership: string;
          problem: string;
          published_at: string | null;
          repo_url: string | null;
          scene_config: Json | null;
          slug: string;
          sort_order: number;
          status: string;
          summary: string;
          tagline: string;
          tags: string[];
          tech_stack: string[];
          title: string;
          updated_at: string;
          video_url: string | null;
          workflow: string;
        };
        Insert: {
          architecture?: string;
          capability_groups?: string[];
          category?: string;
          cover_alt?: string | null;
          cover_path?: string | null;
          created_at?: string;
          decisions?: string;
          demo_url?: string | null;
          evaluation?: string;
          evidence_point?: string | null;
          featured?: boolean;
          goals?: string;
          id?: string;
          lessons?: string;
          limitations?: string;
          next_steps?: string;
          ownership?: string;
          problem?: string;
          published_at?: string | null;
          repo_url?: string | null;
          scene_config?: Json | null;
          slug: string;
          sort_order?: number;
          status?: string;
          summary?: string;
          tagline?: string;
          tags?: string[];
          tech_stack?: string[];
          title: string;
          updated_at?: string;
          video_url?: string | null;
          workflow?: string;
        };
        Update: {
          architecture?: string;
          capability_groups?: string[];
          category?: string;
          cover_alt?: string | null;
          cover_path?: string | null;
          created_at?: string;
          decisions?: string;
          demo_url?: string | null;
          evaluation?: string;
          evidence_point?: string | null;
          featured?: boolean;
          goals?: string;
          id?: string;
          lessons?: string;
          limitations?: string;
          next_steps?: string;
          ownership?: string;
          problem?: string;
          published_at?: string | null;
          repo_url?: string | null;
          scene_config?: Json | null;
          slug?: string;
          sort_order?: number;
          status?: string;
          summary?: string;
          tagline?: string;
          tags?: string[];
          tech_stack?: string[];
          title?: string;
          updated_at?: string;
          video_url?: string | null;
          workflow?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          key: string;
          updated_at: string;
          value_json: Json;
        };
        Insert: {
          key: string;
          updated_at?: string;
          value_json?: Json;
        };
        Update: {
          key?: string;
          updated_at?: string;
          value_json?: Json;
        };
        Relationships: [];
      };
      skill_categories: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          is_visible: boolean;
          name: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          is_visible?: boolean;
          name: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          is_visible?: boolean;
          name?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      skills: {
        Row: {
          category_id: string;
          context: string;
          created_at: string;
          id: string;
          is_visible: boolean;
          name: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          category_id: string;
          context?: string;
          created_at?: string;
          id?: string;
          is_visible?: boolean;
          name: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          category_id?: string;
          context?: string;
          created_at?: string;
          id?: string;
          is_visible?: boolean;
          name?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "skills_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "skill_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      social_links: {
        Row: {
          created_at: string;
          icon_key: string;
          id: string;
          is_visible: boolean;
          label: string;
          sort_order: number;
          updated_at: string;
          url: string;
        };
        Insert: {
          created_at?: string;
          icon_key?: string;
          id?: string;
          is_visible?: boolean;
          label: string;
          sort_order?: number;
          updated_at?: string;
          url: string;
        };
        Update: {
          created_at?: string;
          icon_key?: string;
          id?: string;
          is_visible?: boolean;
          label?: string;
          sort_order?: number;
          updated_at?: string;
          url?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_access: { Args: never; Returns: string };
      reorder_rows: {
        Args: { ordered_ids: string[]; target_table: string };
        Returns: number;
      };
      submit_contact_message: {
        Args: {
          p_email: string;
          p_message: string;
          p_name: string;
          p_reason?: string;
          p_sender: string;
        };
        Returns: {
          outcome: string;
          retry_after: number;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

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
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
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
    Enums: {},
  },
} as const;
