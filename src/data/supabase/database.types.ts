export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      deletion_request_responses: {
        Row: {
          created_at: string;
          decision: Database['public']['Enums']['deletion_decision'];
          deletion_request_id: string;
          id: string;
          membership_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          decision: Database['public']['Enums']['deletion_decision'];
          deletion_request_id: string;
          id?: string;
          membership_id: string;
        };
        Update: {
          created_at?: string;
          decision?: Database['public']['Enums']['deletion_decision'];
          deletion_request_id?: string;
          id?: string;
          membership_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'deletion_request_responses_deletion_request_id_fkey';
            columns: ['deletion_request_id'];
            isOneToOne: false;
            referencedRelation: 'deletion_requests';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'deletion_request_responses_membership_id_fkey';
            columns: ['membership_id'];
            isOneToOne: false;
            referencedRelation: 'memberships';
            referencedColumns: ['id'];
          },
        ];
      };
      deletion_requests: {
        Row: {
          created_at: string;
          group_id: string;
          group_modality_id: string | null;
          id: string;
          requested_by: string;
          status: Database['public']['Enums']['deletion_status'];
          target: Database['public']['Enums']['deletion_target'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id: string;
          group_modality_id?: string | null;
          id?: string;
          requested_by: string;
          status?: Database['public']['Enums']['deletion_status'];
          target: Database['public']['Enums']['deletion_target'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          group_id?: string;
          group_modality_id?: string | null;
          id?: string;
          requested_by?: string;
          status?: Database['public']['Enums']['deletion_status'];
          target?: Database['public']['Enums']['deletion_target'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'deletion_requests_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'deletion_requests_group_modality_fkey';
            columns: ['group_modality_id', 'group_id'];
            isOneToOne: false;
            referencedRelation: 'group_modalities';
            referencedColumns: ['id', 'group_id'];
          },
          {
            foreignKeyName: 'deletion_requests_requested_by_fkey';
            columns: ['requested_by', 'group_id'];
            isOneToOne: false;
            referencedRelation: 'memberships';
            referencedColumns: ['id', 'group_id'];
          },
        ];
      };
      direct_invites: {
        Row: {
          created_at: string;
          group_id: string;
          id: string;
          invited_by: string;
          invitee_profile_id: string;
          role: Database['public']['Enums']['member_role'];
          status: Database['public']['Enums']['invite_status'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id: string;
          id?: string;
          invited_by: string;
          invitee_profile_id: string;
          role: Database['public']['Enums']['member_role'];
          status?: Database['public']['Enums']['invite_status'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          group_id?: string;
          id?: string;
          invited_by?: string;
          invitee_profile_id?: string;
          role?: Database['public']['Enums']['member_role'];
          status?: Database['public']['Enums']['invite_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'direct_invites_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'direct_invites_invited_by_fkey';
            columns: ['invited_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'direct_invites_invitee_profile_id_fkey';
            columns: ['invitee_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      group_modalities: {
        Row: {
          created_at: string;
          default_rating_pct: number;
          group_id: string;
          id: string;
          modality_id: string;
          scale_max: number;
          scale_min: number;
          settings: NonNullable<Json>;
          updated_at: string;
          usual_location: string | null;
          usual_schedule: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_rating_pct?: number;
          group_id: string;
          id?: string;
          modality_id: string;
          scale_max: number;
          scale_min: number;
          settings?: NonNullable<Json>;
          updated_at?: string;
          usual_location?: string | null;
          usual_schedule?: string | null;
        };
        Update: {
          created_at?: string;
          default_rating_pct?: number;
          group_id?: string;
          id?: string;
          modality_id?: string;
          scale_max?: number;
          scale_min?: number;
          settings?: NonNullable<Json>;
          updated_at?: string;
          usual_location?: string | null;
          usual_schedule?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'group_modalities_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_modalities_modality_id_fkey';
            columns: ['modality_id'];
            isOneToOne: false;
            referencedRelation: 'modalities';
            referencedColumns: ['id'];
          },
        ];
      };
      group_modality_attributes: {
        Row: {
          created_at: string;
          group_modality_id: string;
          id: string;
          key: string;
          label: string;
          position: string;
          sort_order: number;
          updated_at: string;
          weight: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_modality_id: string;
          id?: string;
          key: string;
          label: string;
          position: string;
          sort_order?: number;
          updated_at?: string;
          weight: number;
        };
        Update: {
          created_at?: string;
          group_modality_id?: string;
          id?: string;
          key?: string;
          label?: string;
          position?: string;
          sort_order?: number;
          updated_at?: string;
          weight?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'group_modality_attributes_group_modality_id_fkey';
            columns: ['group_modality_id'];
            isOneToOne: false;
            referencedRelation: 'group_modalities';
            referencedColumns: ['id'];
          },
        ];
      };
      groups: {
        Row: {
          created_at: string;
          created_by: string;
          description: string | null;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          description?: string | null;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          description?: string | null;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'groups_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      invite_links: {
        Row: {
          created_at: string;
          created_by: string;
          group_id: string;
          id: string;
          revoked_at: string | null;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by: string;
          group_id: string;
          id?: string;
          revoked_at?: string | null;
          token: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          group_id?: string;
          id?: string;
          revoked_at?: string | null;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invite_links_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invite_links_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
        ];
      };
      member_modality_profiles: {
        Row: {
          created_at: string;
          group_modality_id: string;
          id: string;
          is_unrated: boolean;
          membership_id: string;
          position: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_modality_id: string;
          id?: string;
          is_unrated?: boolean;
          membership_id: string;
          position: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          group_modality_id?: string;
          id?: string;
          is_unrated?: boolean;
          membership_id?: string;
          position?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'member_modality_profiles_group_modality_id_fkey';
            columns: ['group_modality_id'];
            isOneToOne: false;
            referencedRelation: 'group_modalities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'member_modality_profiles_membership_id_fkey';
            columns: ['membership_id'];
            isOneToOne: false;
            referencedRelation: 'memberships';
            referencedColumns: ['id'];
          },
        ];
      };
      memberships: {
        Row: {
          created_at: string;
          group_id: string;
          id: string;
          inactive_reason: Database['public']['Enums']['inactive_reason'] | null;
          joined_at: string;
          left_at: string | null;
          profile_id: string;
          role: Database['public']['Enums']['member_role'];
          status: Database['public']['Enums']['member_status'];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          group_id: string;
          id?: string;
          inactive_reason?: Database['public']['Enums']['inactive_reason'] | null;
          joined_at?: string;
          left_at?: string | null;
          profile_id: string;
          role?: Database['public']['Enums']['member_role'];
          status?: Database['public']['Enums']['member_status'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          group_id?: string;
          id?: string;
          inactive_reason?: Database['public']['Enums']['inactive_reason'] | null;
          joined_at?: string;
          left_at?: string | null;
          profile_id?: string;
          role?: Database['public']['Enums']['member_role'];
          status?: Database['public']['Enums']['member_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'memberships_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'memberships_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      modalities: {
        Row: {
          created_at: string;
          default_config: NonNullable<Json>;
          id: string;
          is_available: boolean;
          key: string;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_config: NonNullable<Json>;
          id?: string;
          is_available?: boolean;
          key: string;
          name: string;
        };
        Update: {
          created_at?: string;
          default_config?: NonNullable<Json>;
          id?: string;
          is_available?: boolean;
          key?: string;
          name?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          auth_user_id: string | null;
          avatar_path: string | null;
          created_at: string;
          deleted_at: string | null;
          email: string | null;
          id: string;
          name: string | null;
          updated_at: string;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          auth_user_id?: string | null;
          avatar_path?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          email?: string | null;
          id?: string;
          name?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Update: {
          auth_user_id?: string | null;
          avatar_path?: string | null;
          created_at?: string;
          deleted_at?: string | null;
          email?: string | null;
          id?: string;
          name?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Relationships: [];
      };
      rating_changes: {
        Row: {
          attribute_key: string;
          changed_at: string;
          changed_by: string | null;
          created_at: string;
          id: string;
          member_modality_profile_id: string;
          new_value: number | null;
          old_value: number | null;
          rating_id: string | null;
          reason: Database['public']['Enums']['rating_change_reason'];
        };
        ComputedFields: never;
        Insert: {
          attribute_key: string;
          changed_at?: string;
          changed_by?: string | null;
          created_at?: string;
          id?: string;
          member_modality_profile_id: string;
          new_value?: number | null;
          old_value?: number | null;
          rating_id?: string | null;
          reason: Database['public']['Enums']['rating_change_reason'];
        };
        Update: {
          attribute_key?: string;
          changed_at?: string;
          changed_by?: string | null;
          created_at?: string;
          id?: string;
          member_modality_profile_id?: string;
          new_value?: number | null;
          old_value?: number | null;
          rating_id?: string | null;
          reason?: Database['public']['Enums']['rating_change_reason'];
        };
        Relationships: [
          {
            foreignKeyName: 'rating_changes_changed_by_fkey';
            columns: ['changed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'rating_changes_member_modality_profile_id_fkey';
            columns: ['member_modality_profile_id'];
            isOneToOne: false;
            referencedRelation: 'member_modality_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      ratings: {
        Row: {
          attribute_id: string;
          created_at: string;
          id: string;
          member_modality_profile_id: string;
          updated_at: string;
          updated_by: string | null;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          attribute_id: string;
          created_at?: string;
          id?: string;
          member_modality_profile_id: string;
          updated_at?: string;
          updated_by?: string | null;
          value: number;
        };
        Update: {
          attribute_id?: string;
          created_at?: string;
          id?: string;
          member_modality_profile_id?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'ratings_attribute_id_fkey';
            columns: ['attribute_id'];
            isOneToOne: false;
            referencedRelation: 'group_modality_attributes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ratings_member_modality_profile_id_fkey';
            columns: ['member_modality_profile_id'];
            isOneToOne: false;
            referencedRelation: 'member_modality_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'ratings_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invite_link: { Args: { p_token: string }; Returns: Json };
      create_group: {
        Args: { p_description?: string; p_modality_id: string; p_name: string };
        Returns: string;
      };
      create_invite_link: {
        Args: { p_group_id: string };
        Returns: {
          created_at: string;
          created_by: string;
          group_id: string;
          id: string;
          revoked_at: string | null;
          token: string;
        };
        SetofOptions: {
          from: '*';
          to: 'invite_links';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      default_rating: {
        Args: { pct: number; scale_max: number; scale_min: number };
        Returns: number;
      };
      find_account_for_invite: {
        Args: { p_group_id: string; p_identifier: string };
        Returns: Json;
      };
      list_my_pending_direct_invites: {
        Args: Record<PropertyKey, never>;
        Returns: {
          created_at: string;
          group_id: string;
          group_name: string;
          id: string;
          role: Database['public']['Enums']['member_role'];
          status: Database['public']['Enums']['invite_status'];
        }[];
      };
      my_profile_id: { Args: Record<PropertyKey, never>; Returns: string };
      preview_invite: { Args: { p_token: string }; Returns: Json };
      remove_member: {
        Args: { p_group_id: string; p_membership_id: string };
        Returns: undefined;
      };
      respond_direct_invite: {
        Args: { p_accept: boolean; p_invite_id: string };
        Returns: undefined;
      };
      revoke_invite_link: { Args: { p_group_id: string; p_link_id: string }; Returns: undefined };
      send_direct_invite: {
        Args: {
          p_group_id: string;
          p_profile_id: string;
          p_role: Database['public']['Enums']['member_role'];
        };
        Returns: {
          created_at: string;
          group_id: string;
          id: string;
          invited_by: string;
          invitee_profile_id: string;
          role: Database['public']['Enums']['member_role'];
          status: Database['public']['Enums']['invite_status'];
          updated_at: string;
        };
        SetofOptions: {
          from: '*';
          to: 'direct_invites';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      set_member_role: {
        Args: {
          p_group_id: string;
          p_membership_id: string;
          p_role: Database['public']['Enums']['member_role'];
        };
        Returns: undefined;
      };
      update_participation: {
        Args: {
          p_group_id: string;
          p_group_modality_id: string;
          p_membership_id: string;
          p_position?: string;
          p_ratings?: Json;
        };
        Returns: undefined;
      };
      username_available: { Args: { p_username: string }; Returns: boolean };
    };
    Enums: {
      deletion_decision: 'confirm' | 'refuse';
      deletion_status: 'pending' | 'completed' | 'canceled';
      deletion_target: 'group' | 'group_modality';
      inactive_reason: 'left' | 'removed' | 'account_deleted';
      invite_status: 'pending' | 'accepted' | 'declined' | 'canceled';
      member_role: 'organizer' | 'player';
      member_status: 'active' | 'inactive';
      rating_change_reason: 'manual' | 'attribute_added' | 'scale_changed' | 'member_joined';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      deletion_decision: ['confirm', 'refuse'],
      deletion_status: ['pending', 'completed', 'canceled'],
      deletion_target: ['group', 'group_modality'],
      inactive_reason: ['left', 'removed', 'account_deleted'],
      invite_status: ['pending', 'accepted', 'declined', 'canceled'],
      member_role: ['organizer', 'player'],
      member_status: ['active', 'inactive'],
      rating_change_reason: ['manual', 'attribute_added', 'scale_changed', 'member_joined'],
    },
  },
} as const;
