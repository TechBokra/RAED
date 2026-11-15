export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18';
  };
  public: {
    Tables: {
      ad_stats_daily: {
        Row: {
          ad_id: string;
          clicks: number;
          day: string;
          impressions: number;
          placement: string;
        };
        Insert: {
          ad_id: string;
          clicks?: number;
          day: string;
          impressions?: number;
          placement: string;
        };
        Update: {
          ad_id?: string;
          clicks?: number;
          day?: string;
          impressions?: number;
          placement?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ad_stats_daily_ad_id_fkey';
            columns: ['ad_id'];
            isOneToOne: false;
            referencedRelation: 'ads';
            referencedColumns: ['id'];
          },
        ];
      };
      admin_roles: {
        Row: {
          created_at: string;
          id: string;
          is_default: boolean;
          name: string;
          permissions: string[];
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name: string;
          permissions?: string[];
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name?: string;
          permissions?: string[];
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      ads: {
        Row: {
          advertiser_name: string | null;
          click_count: number;
          created_at: string;
          created_by: string | null;
          ends_at: string | null;
          id: string;
          image_url: string;
          image_url_mobile: string | null;
          is_active: boolean;
          link_url: string | null;
          placements: string[];
          sort_order: number;
          starts_at: string | null;
          title: string;
          updated_at: string;
        };
        Insert: {
          advertiser_name?: string | null;
          click_count?: number;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          id?: string;
          image_url: string;
          image_url_mobile?: string | null;
          is_active?: boolean;
          link_url?: string | null;
          placements: string[];
          sort_order?: number;
          starts_at?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          advertiser_name?: string | null;
          click_count?: number;
          created_at?: string;
          created_by?: string | null;
          ends_at?: string | null;
          id?: string;
          image_url?: string;
          image_url_mobile?: string | null;
          is_active?: boolean;
          link_url?: string | null;
          placements?: string[];
          sort_order?: number;
          starts_at?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'ads_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: Json;
          entity: string;
          entity_id: string | null;
          id: string;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json;
          entity: string;
          entity_id?: string | null;
          id?: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: Json;
          entity?: string;
          entity_id?: string | null;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      badges: {
        Row: {
          code: string;
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          name: string;
          rule: Json;
        };
        Insert: {
          code: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name: string;
          rule: Json;
        };
        Update: {
          code?: string;
          created_at?: string;
          description?: string | null;
          id?: string;
          is_active?: boolean;
          name?: string;
          rule?: Json;
        };
        Relationships: [];
      };
      challenge_answer_keys: {
        Row: {
          correct: Json;
          explanation: string | null;
          item_id: string;
        };
        Insert: {
          correct: Json;
          explanation?: string | null;
          item_id: string;
        };
        Update: {
          correct?: Json;
          explanation?: string | null;
          item_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'challenge_answer_keys_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: true;
            referencedRelation: 'challenge_items';
            referencedColumns: ['id'];
          },
        ];
      };
      challenge_assignments: {
        Row: {
          answered_at: string | null;
          assigned_for: string;
          child_id: string;
          created_at: string;
          enrollment_id: string;
          id: string;
          is_correct: boolean | null;
          item_id: string;
          points_awarded: number;
          response: Json | null;
          status: Database['public']['Enums']['assignment_status'];
          time_ms: number | null;
        };
        Insert: {
          answered_at?: string | null;
          assigned_for: string;
          child_id: string;
          created_at?: string;
          enrollment_id: string;
          id?: string;
          is_correct?: boolean | null;
          item_id: string;
          points_awarded?: number;
          response?: Json | null;
          status?: Database['public']['Enums']['assignment_status'];
          time_ms?: number | null;
        };
        Update: {
          answered_at?: string | null;
          assigned_for?: string;
          child_id?: string;
          created_at?: string;
          enrollment_id?: string;
          id?: string;
          is_correct?: boolean | null;
          item_id?: string;
          points_awarded?: number;
          response?: Json | null;
          status?: Database['public']['Enums']['assignment_status'];
          time_ms?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'challenge_assignments_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'challenge_assignments_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'challenge_assignments_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'challenge_items';
            referencedColumns: ['id'];
          },
        ];
      };
      challenge_items: {
        Row: {
          age_band: Database['public']['Enums']['age_band'];
          created_at: string;
          created_by: string | null;
          difficulty: number;
          domain: Database['public']['Enums']['content_domain'];
          id: string;
          options: Json;
          program_session_id: string | null;
          prompt: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: Database['public']['Enums']['challenge_status'];
          type: Database['public']['Enums']['challenge_type'];
          updated_at: string;
        };
        Insert: {
          age_band: Database['public']['Enums']['age_band'];
          created_at?: string;
          created_by?: string | null;
          difficulty?: number;
          domain: Database['public']['Enums']['content_domain'];
          id?: string;
          options?: Json;
          program_session_id?: string | null;
          prompt: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database['public']['Enums']['challenge_status'];
          type: Database['public']['Enums']['challenge_type'];
          updated_at?: string;
        };
        Update: {
          age_band?: Database['public']['Enums']['age_band'];
          created_at?: string;
          created_by?: string | null;
          difficulty?: number;
          domain?: Database['public']['Enums']['content_domain'];
          id?: string;
          options?: Json;
          program_session_id?: string | null;
          prompt?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          status?: Database['public']['Enums']['challenge_status'];
          type?: Database['public']['Enums']['challenge_type'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'challenge_items_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'challenge_items_program_session_id_fkey';
            columns: ['program_session_id'];
            isOneToOne: false;
            referencedRelation: 'program_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'challenge_items_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      child_badges: {
        Row: {
          awarded_at: string;
          badge_id: string;
          child_id: string;
          id: string;
        };
        Insert: {
          awarded_at?: string;
          badge_id: string;
          child_id: string;
          id?: string;
        };
        Update: {
          awarded_at?: string;
          badge_id?: string;
          child_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'child_badges_badge_id_fkey';
            columns: ['badge_id'];
            isOneToOne: false;
            referencedRelation: 'badges';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'child_badges_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      child_profiles: {
        Row: {
          account_profile_id: string | null;
          archived_at: string | null;
          avatar_url: string | null;
          birth_date: string;
          created_at: string;
          full_name: string;
          gender: string | null;
          guardian_id: string;
          id: string;
          updated_at: string;
        };
        Insert: {
          account_profile_id?: string | null;
          archived_at?: string | null;
          avatar_url?: string | null;
          birth_date: string;
          created_at?: string;
          full_name: string;
          gender?: string | null;
          guardian_id: string;
          id?: string;
          updated_at?: string;
        };
        Update: {
          account_profile_id?: string | null;
          archived_at?: string | null;
          avatar_url?: string | null;
          birth_date?: string;
          created_at?: string;
          full_name?: string;
          gender?: string | null;
          guardian_id?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'child_profiles_account_profile_id_fkey';
            columns: ['account_profile_id'];
            isOneToOne: true;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'child_profiles_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      coach_messages: {
        Row: {
          body: string;
          child_id: string;
          created_at: string;
          enrollment_id: string;
          hidden_at: string | null;
          hidden_by: string | null;
          id: string;
          instructor_id: string | null;
          read_at: string | null;
          updated_at: string;
          week_start: string;
        };
        Insert: {
          body: string;
          child_id: string;
          created_at?: string;
          enrollment_id: string;
          hidden_at?: string | null;
          hidden_by?: string | null;
          id?: string;
          instructor_id?: string | null;
          read_at?: string | null;
          updated_at?: string;
          week_start: string;
        };
        Update: {
          body?: string;
          child_id?: string;
          created_at?: string;
          enrollment_id?: string;
          hidden_at?: string | null;
          hidden_by?: string | null;
          id?: string;
          instructor_id?: string | null;
          read_at?: string | null;
          updated_at?: string;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'coach_messages_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'coach_messages_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'coach_messages_hidden_by_fkey';
            columns: ['hidden_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'coach_messages_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
        ];
      };
      coach_observations: {
        Row: {
          child_id: string;
          created_at: string;
          id: string;
          instructor_id: string;
          intro_session_id: string;
          ratings: Json;
          suggested_domain: Database['public']['Enums']['content_domain'] | null;
          summary: string;
          updated_at: string;
          version: string;
        };
        Insert: {
          child_id: string;
          created_at?: string;
          id?: string;
          instructor_id: string;
          intro_session_id: string;
          ratings: Json;
          suggested_domain?: Database['public']['Enums']['content_domain'] | null;
          summary: string;
          updated_at?: string;
          version: string;
        };
        Update: {
          child_id?: string;
          created_at?: string;
          id?: string;
          instructor_id?: string;
          intro_session_id?: string;
          ratings?: Json;
          suggested_domain?: Database['public']['Enums']['content_domain'] | null;
          summary?: string;
          updated_at?: string;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'coach_observations_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'coach_observations_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'coach_observations_intro_session_id_fkey';
            columns: ['intro_session_id'];
            isOneToOne: true;
            referencedRelation: 'intro_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      data_requests: {
        Row: {
          child_id: string | null;
          created_at: string;
          handled_at: string | null;
          handled_by: string | null;
          id: string;
          kind: string;
          note: string | null;
          requester_id: string;
          review_note: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          child_id?: string | null;
          created_at?: string;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          kind: string;
          note?: string | null;
          requester_id: string;
          review_note?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          child_id?: string | null;
          created_at?: string;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          kind?: string;
          note?: string | null;
          requester_id?: string;
          review_note?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'data_requests_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'data_requests_handled_by_fkey';
            columns: ['handled_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'data_requests_requester_id_fkey';
            columns: ['requester_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      content_imports: {
        Row: {
          applied_at: string | null;
          created_at: string;
          created_by: string | null;
          file_name: string;
          id: string;
          payload: Json;
          result: Json | null;
          status: string;
          summary: Json;
        };
        Insert: {
          applied_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          file_name: string;
          id?: string;
          payload?: Json;
          result?: Json | null;
          status?: string;
          summary?: Json;
        };
        Update: {
          applied_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          file_name?: string;
          id?: string;
          payload?: Json;
          result?: Json | null;
          status?: string;
          summary?: Json;
        };
        Relationships: [
          {
            foreignKeyName: 'content_imports_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_activities: {
        Row: {
          assigned_for: string;
          body: string | null;
          challenge_assignment_id: string | null;
          child_id: string;
          completed_at: string | null;
          created_at: string;
          enrollment_id: string;
          id: string;
          program_session_id: string | null;
          slot: string;
          status: string;
          title: string;
        };
        Insert: {
          assigned_for: string;
          body?: string | null;
          challenge_assignment_id?: string | null;
          child_id: string;
          completed_at?: string | null;
          created_at?: string;
          enrollment_id: string;
          id?: string;
          program_session_id?: string | null;
          slot: string;
          status?: string;
          title: string;
        };
        Update: {
          assigned_for?: string;
          body?: string | null;
          challenge_assignment_id?: string | null;
          child_id?: string;
          completed_at?: string | null;
          created_at?: string;
          enrollment_id?: string;
          id?: string;
          program_session_id?: string | null;
          slot?: string;
          status?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_activities_challenge_assignment_id_fkey';
            columns: ['challenge_assignment_id'];
            isOneToOne: false;
            referencedRelation: 'challenge_assignments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_activities_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_activities_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_activities_program_session_id_fkey';
            columns: ['program_session_id'];
            isOneToOne: false;
            referencedRelation: 'program_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      discount_codes: {
        Row: {
          code: string;
          created_at: string;
          created_by: string | null;
          id: string;
          is_active: boolean;
          kind: string;
          max_per_guardian: number | null;
          max_uses: number | null;
          note: string | null;
          updated_at: string;
          uses_count: number;
          valid_from: string | null;
          valid_until: string | null;
          value: number;
        };
        Insert: {
          code: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          kind: string;
          max_per_guardian?: number | null;
          max_uses?: number | null;
          note?: string | null;
          updated_at?: string;
          uses_count?: number;
          valid_from?: string | null;
          valid_until?: string | null;
          value: number;
        };
        Update: {
          code?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          is_active?: boolean;
          kind?: string;
          max_per_guardian?: number | null;
          max_uses?: number | null;
          note?: string | null;
          updated_at?: string;
          uses_count?: number;
          valid_from?: string | null;
          valid_until?: string | null;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'discount_codes_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      engagement_items: {
        Row: {
          body: string;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          program_session_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind: string;
          program_session_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          program_session_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'engagement_items_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'engagement_items_program_session_id_fkey';
            columns: ['program_session_id'];
            isOneToOne: false;
            referencedRelation: 'program_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      enrollment_installments: {
        Row: {
          amount: number;
          caused_pause: boolean;
          confirmed_by: string | null;
          created_at: string;
          due_on: string;
          enrollment_id: string;
          id: string;
          overdue_notified_on: string | null;
          paid_at: string | null;
          payment_method: string | null;
          provider: string;
          provider_ref: string | null;
          receipt_path: string | null;
          reminder_sent_on: string | null;
          seq: number;
          status: string;
          updated_at: string;
        };
        Insert: {
          amount: number;
          caused_pause?: boolean;
          confirmed_by?: string | null;
          created_at?: string;
          due_on: string;
          enrollment_id: string;
          id?: string;
          overdue_notified_on?: string | null;
          paid_at?: string | null;
          payment_method?: string | null;
          provider?: string;
          provider_ref?: string | null;
          receipt_path?: string | null;
          reminder_sent_on?: string | null;
          seq: number;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          caused_pause?: boolean;
          confirmed_by?: string | null;
          created_at?: string;
          due_on?: string;
          enrollment_id?: string;
          id?: string;
          overdue_notified_on?: string | null;
          paid_at?: string | null;
          payment_method?: string | null;
          provider?: string;
          provider_ref?: string | null;
          receipt_path?: string | null;
          reminder_sent_on?: string | null;
          seq?: number;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'enrollment_installments_confirmed_by_fkey';
            columns: ['confirmed_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollment_installments_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
        ];
      };
      enrollments: {
        Row: {
          amount: number;
          child_id: string;
          created_at: string;
          discount_amount: number;
          discount_code: string | null;
          discount_code_id: string | null;
          guardian_id: string;
          id: string;
          installment_scheme_id: string | null;
          instructor_id: string | null;
          payment_method: string | null;
          payment_reference: string;
          plan_id: string;
          preferred_instructor_id: string | null;
          preferred_slot: Json | null;
          receipt_path: string | null;
          recording_consent_at: string | null;
          started_at: string | null;
          status: Database['public']['Enums']['enrollment_status'];
          updated_at: string;
        };
        Insert: {
          amount?: number;
          child_id: string;
          created_at?: string;
          discount_amount?: number;
          discount_code?: string | null;
          discount_code_id?: string | null;
          guardian_id: string;
          id?: string;
          installment_scheme_id?: string | null;
          instructor_id?: string | null;
          payment_method?: string | null;
          payment_reference?: string;
          plan_id: string;
          preferred_instructor_id?: string | null;
          preferred_slot?: Json | null;
          receipt_path?: string | null;
          recording_consent_at?: string | null;
          started_at?: string | null;
          status?: Database['public']['Enums']['enrollment_status'];
          updated_at?: string;
        };
        Update: {
          amount?: number;
          child_id?: string;
          created_at?: string;
          discount_amount?: number;
          discount_code?: string | null;
          discount_code_id?: string | null;
          guardian_id?: string;
          id?: string;
          installment_scheme_id?: string | null;
          instructor_id?: string | null;
          payment_method?: string | null;
          payment_reference?: string;
          plan_id?: string;
          preferred_instructor_id?: string | null;
          preferred_slot?: Json | null;
          receipt_path?: string | null;
          recording_consent_at?: string | null;
          started_at?: string | null;
          status?: Database['public']['Enums']['enrollment_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'enrollments_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_discount_code_id_fkey';
            columns: ['discount_code_id'];
            isOneToOne: false;
            referencedRelation: 'discount_codes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_installment_scheme_id_fkey';
            columns: ['installment_scheme_id'];
            isOneToOne: false;
            referencedRelation: 'installment_schemes';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_plan_id_fkey';
            columns: ['plan_id'];
            isOneToOne: false;
            referencedRelation: 'program_plans';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'enrollments_preferred_instructor_id_fkey';
            columns: ['preferred_instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
        ];
      };
      faq_items: {
        Row: {
          answer: string;
          category: string;
          created_at: string;
          id: string;
          is_published: boolean;
          points: string[];
          question: string;
          slug: string;
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          answer: string;
          category: string;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          points?: string[];
          question: string;
          slug: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          answer?: string;
          category?: string;
          created_at?: string;
          id?: string;
          is_published?: boolean;
          points?: string[];
          question?: string;
          slug?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      guardian_consents: {
        Row: {
          accepted_at: string;
          guardian_id: string;
          id: string;
          kind: string;
          version: string;
        };
        Insert: {
          accepted_at?: string;
          guardian_id: string;
          id?: string;
          kind: string;
          version: string;
        };
        Update: {
          accepted_at?: string;
          guardian_id?: string;
          id?: string;
          kind?: string;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'guardian_consents_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      guide_phrases: {
        Row: {
          age_band: Database['public']['Enums']['age_band'] | null;
          body: string;
          context: string;
          created_at: string;
          id: string;
          is_active: boolean;
        };
        Insert: {
          age_band?: Database['public']['Enums']['age_band'] | null;
          body: string;
          context: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
        };
        Update: {
          age_band?: Database['public']['Enums']['age_band'] | null;
          body?: string;
          context?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
        };
        Relationships: [];
      };
      installment_schemes: {
        Row: {
          created_at: string;
          created_by: string | null;
          id: string;
          interval_days: number;
          is_active: boolean;
          name: string;
          percents: number[];
          sort_order: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          interval_days?: number;
          is_active?: boolean;
          name: string;
          percents: number[];
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          id?: string;
          interval_days?: number;
          is_active?: boolean;
          name?: string;
          percents?: number[];
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'installment_schemes_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      instructor_absences: {
        Row: {
          created_at: string;
          id: string;
          instructor_id: string;
          justified: boolean;
          kind: string;
          original_scheduled_at: string;
          reason: string;
          recorded_by: string | null;
          session_id: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          instructor_id: string;
          justified: boolean;
          kind: string;
          original_scheduled_at: string;
          reason: string;
          recorded_by?: string | null;
          session_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          instructor_id?: string;
          justified?: boolean;
          kind?: string;
          original_scheduled_at?: string;
          reason?: string;
          recorded_by?: string | null;
          session_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'instructor_absences_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'instructor_absences_recorded_by_fkey';
            columns: ['recorded_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'instructor_absences_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      instructor_profile_requests: {
        Row: {
          admin_feedback: string | null;
          avatar_url: string | null;
          bio: string;
          created_at: string;
          id: string;
          instructor_id: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          specialties: string[];
          status: string;
          years_experience: number;
        };
        Insert: {
          admin_feedback?: string | null;
          avatar_url?: string | null;
          bio: string;
          created_at?: string;
          id?: string;
          instructor_id: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          specialties: string[];
          status?: string;
          years_experience: number;
        };
        Update: {
          admin_feedback?: string | null;
          avatar_url?: string | null;
          bio?: string;
          created_at?: string;
          id?: string;
          instructor_id?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          specialties?: string[];
          status?: string;
          years_experience?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'instructor_profile_requests_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'instructor_profile_requests_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      instructors: {
        Row: {
          avatar_url: string | null;
          bio: string | null;
          created_at: string;
          display_name: string;
          id: string;
          pipeline_exempt: boolean;
          profile_approved_at: string | null;
          specialties: string[];
          status: Database['public']['Enums']['instructor_status'];
          updated_at: string;
          user_id: string;
          weekly_schedule: Json;
          years_experience: number | null;
        };
        Insert: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name: string;
          id?: string;
          pipeline_exempt?: boolean;
          profile_approved_at?: string | null;
          specialties?: string[];
          status?: Database['public']['Enums']['instructor_status'];
          updated_at?: string;
          user_id: string;
          weekly_schedule?: Json;
          years_experience?: number | null;
        };
        Update: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          pipeline_exempt?: boolean;
          profile_approved_at?: string | null;
          specialties?: string[];
          status?: Database['public']['Enums']['instructor_status'];
          updated_at?: string;
          user_id?: string;
          weekly_schedule?: Json;
          years_experience?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'instructors_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      intake_assessments: {
        Row: {
          child_id: string;
          concerns: string | null;
          created_at: string;
          goals: string | null;
          guardian_id: string;
          id: string;
          ratings: Json;
          strengths: string | null;
          updated_at: string;
          version: string;
        };
        Insert: {
          child_id: string;
          concerns?: string | null;
          created_at?: string;
          goals?: string | null;
          guardian_id: string;
          id?: string;
          ratings: Json;
          strengths?: string | null;
          updated_at?: string;
          version: string;
        };
        Update: {
          child_id?: string;
          concerns?: string | null;
          created_at?: string;
          goals?: string | null;
          guardian_id?: string;
          id?: string;
          ratings?: Json;
          strengths?: string | null;
          updated_at?: string;
          version?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'intake_assessments_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'intake_assessments_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      intro_sessions: {
        Row: {
          child_id: string;
          created_at: string;
          guardian_id: string;
          handled_by: string | null;
          id: string;
          instructor_id: string | null;
          meeting_url: string | null;
          note: string | null;
          scheduled_at: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          child_id: string;
          created_at?: string;
          guardian_id: string;
          handled_by?: string | null;
          id?: string;
          instructor_id?: string | null;
          meeting_url?: string | null;
          note?: string | null;
          scheduled_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          child_id?: string;
          created_at?: string;
          guardian_id?: string;
          handled_by?: string | null;
          id?: string;
          instructor_id?: string | null;
          meeting_url?: string | null;
          note?: string | null;
          scheduled_at?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'intro_sessions_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'intro_sessions_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'intro_sessions_handled_by_fkey';
            columns: ['handled_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'intro_sessions_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
        ];
      };
      join_requests: {
        Row: {
          birth_date: string;
          city: string;
          created_at: string;
          degree: string;
          domains: Database['public']['Enums']['content_domain'][];
          email: string;
          experience_age_bands: Database['public']['Enums']['age_band'][];
          experience_description: string | null;
          experience_years: number | null;
          full_name: string;
          gender: string | null;
          graduation_year: number;
          has_experience: boolean;
          id: string;
          major: string;
          phone: string;
          preferred_age_bands: Database['public']['Enums']['age_band'][];
          review_note: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          signature_name: string;
          status: string;
          tech_skills: string[];
          university: string;
          updated_at: string;
          user_id: string | null;
        };
        Insert: {
          birth_date: string;
          city: string;
          created_at?: string;
          degree: string;
          domains: Database['public']['Enums']['content_domain'][];
          email: string;
          experience_age_bands?: Database['public']['Enums']['age_band'][];
          experience_description?: string | null;
          experience_years?: number | null;
          full_name: string;
          gender?: string | null;
          graduation_year: number;
          has_experience: boolean;
          id?: string;
          major: string;
          phone: string;
          preferred_age_bands: Database['public']['Enums']['age_band'][];
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          signature_name: string;
          status?: string;
          tech_skills?: string[];
          university: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Update: {
          birth_date?: string;
          city?: string;
          created_at?: string;
          degree?: string;
          domains?: Database['public']['Enums']['content_domain'][];
          email?: string;
          experience_age_bands?: Database['public']['Enums']['age_band'][];
          experience_description?: string | null;
          experience_years?: number | null;
          full_name?: string;
          gender?: string | null;
          graduation_year?: number;
          has_experience?: boolean;
          id?: string;
          major?: string;
          phone?: string;
          preferred_age_bands?: Database['public']['Enums']['age_band'][];
          review_note?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          signature_name?: string;
          status?: string;
          tech_skills?: string[];
          university?: string;
          updated_at?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'join_requests_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'join_requests_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      link_code_attempts: {
        Row: {
          attempted_at: string;
          guardian_id: string;
          id: string;
        };
        Insert: {
          attempted_at?: string;
          guardian_id: string;
          id?: string;
        };
        Update: {
          attempted_at?: string;
          guardian_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'link_code_attempts_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      measurement_items: {
        Row: {
          age_band: Database['public']['Enums']['age_band'];
          approved_at: string | null;
          approved_by: string | null;
          body: string;
          created_at: string;
          domain: Database['public']['Enums']['content_domain'];
          form: string;
          id: string;
          position: number;
          reverse: boolean;
          source: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          age_band: Database['public']['Enums']['age_band'];
          approved_at?: string | null;
          approved_by?: string | null;
          body: string;
          created_at?: string;
          domain: Database['public']['Enums']['content_domain'];
          form: string;
          id?: string;
          position: number;
          reverse?: boolean;
          source: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          age_band?: Database['public']['Enums']['age_band'];
          approved_at?: string | null;
          approved_by?: string | null;
          body?: string;
          created_at?: string;
          domain?: Database['public']['Enums']['content_domain'];
          form?: string;
          id?: string;
          position?: number;
          reverse?: boolean;
          source?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'measurement_items_approved_by_fkey';
            columns: ['approved_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      measurement_responses: {
        Row: {
          created_at: string;
          enrollment_id: string;
          id: string;
          item_id: string;
          point: string;
          respondent_id: string;
          updated_at: string;
          value: number;
        };
        Insert: {
          created_at?: string;
          enrollment_id: string;
          id?: string;
          item_id: string;
          point: string;
          respondent_id: string;
          updated_at?: string;
          value: number;
        };
        Update: {
          created_at?: string;
          enrollment_id?: string;
          id?: string;
          item_id?: string;
          point?: string;
          respondent_id?: string;
          updated_at?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'measurement_responses_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'measurement_responses_item_id_fkey';
            columns: ['item_id'];
            isOneToOne: false;
            referencedRelation: 'measurement_items';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'measurement_responses_respondent_id_fkey';
            columns: ['respondent_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      measurement_reviews: {
        Row: {
          enrollment_id: string;
          point: string;
          reviewed_at: string;
          reviewed_by: string | null;
        };
        Insert: {
          enrollment_id: string;
          point: string;
          reviewed_at?: string;
          reviewed_by?: string | null;
        };
        Update: {
          enrollment_id?: string;
          point?: string;
          reviewed_at?: string;
          reviewed_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'measurement_reviews_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'measurement_reviews_reviewed_by_fkey';
            columns: ['reviewed_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      measurement_thresholds: {
        Row: {
          age_band: Database['public']['Enums']['age_band'];
          domain: Database['public']['Enums']['content_domain'];
          high: number;
          low: number;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          age_band: Database['public']['Enums']['age_band'];
          domain: Database['public']['Enums']['content_domain'];
          high: number;
          low: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          age_band?: Database['public']['Enums']['age_band'];
          domain?: Database['public']['Enums']['content_domain'];
          high?: number;
          low?: number;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'measurement_thresholds_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      member_link_codes: {
        Row: {
          code: string;
          created_at: string;
          expires_at: string;
          id: string;
          member_id: string;
          used_at: string | null;
          used_by: string | null;
        };
        Insert: {
          code: string;
          created_at?: string;
          expires_at: string;
          id?: string;
          member_id: string;
          used_at?: string | null;
          used_by?: string | null;
        };
        Update: {
          code?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          member_id?: string;
          used_at?: string | null;
          used_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'member_link_codes_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'member_link_codes_used_by_fkey';
            columns: ['used_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          id: string;
          link: string | null;
          message: string;
          read_at: string | null;
          recipient_id: string;
          title: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          link?: string | null;
          message: string;
          read_at?: string | null;
          recipient_id: string;
          title: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          link?: string | null;
          message?: string;
          read_at?: string | null;
          recipient_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_recipient_id_fkey';
            columns: ['recipient_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      offering_interests: {
        Row: {
          child_id: string | null;
          created_at: string;
          guardian_id: string;
          handled_at: string | null;
          handled_by: string | null;
          id: string;
          note: string | null;
          offering_id: string;
          status: string;
          updated_at: string;
        };
        Insert: {
          child_id?: string | null;
          created_at?: string;
          guardian_id: string;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          note?: string | null;
          offering_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          child_id?: string | null;
          created_at?: string;
          guardian_id?: string;
          handled_at?: string | null;
          handled_by?: string | null;
          id?: string;
          note?: string | null;
          offering_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'offering_interests_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'offering_interests_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'offering_interests_handled_by_fkey';
            columns: ['handled_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'offering_interests_offering_id_fkey';
            columns: ['offering_id'];
            isOneToOne: false;
            referencedRelation: 'offerings';
            referencedColumns: ['id'];
          },
        ];
      };
      offerings: {
        Row: {
          activities: string[];
          age_max: number | null;
          age_min: number | null;
          audience: string | null;
          category: string | null;
          created_at: string;
          description: string | null;
          domain: Database['public']['Enums']['content_domain'] | null;
          duration_note: string | null;
          goal: string | null;
          id: string;
          kind: string;
          notes: string | null;
          price_note: string | null;
          published_at: string | null;
          slug: string;
          sort_order: number;
          source: string;
          status: string;
          title: string;
          topics: string[];
          updated_at: string;
        };
        Insert: {
          activities?: string[];
          age_max?: number | null;
          age_min?: number | null;
          audience?: string | null;
          category?: string | null;
          created_at?: string;
          description?: string | null;
          domain?: Database['public']['Enums']['content_domain'] | null;
          duration_note?: string | null;
          goal?: string | null;
          id?: string;
          kind: string;
          notes?: string | null;
          price_note?: string | null;
          published_at?: string | null;
          slug: string;
          sort_order?: number;
          source: string;
          status?: string;
          title: string;
          topics?: string[];
          updated_at?: string;
        };
        Update: {
          activities?: string[];
          age_max?: number | null;
          age_min?: number | null;
          audience?: string | null;
          category?: string | null;
          created_at?: string;
          description?: string | null;
          domain?: Database['public']['Enums']['content_domain'] | null;
          duration_note?: string | null;
          goal?: string | null;
          id?: string;
          kind?: string;
          notes?: string | null;
          price_note?: string | null;
          published_at?: string | null;
          slug?: string;
          sort_order?: number;
          source?: string;
          status?: string;
          title?: string;
          topics?: string[];
          updated_at?: string;
        };
        Relationships: [];
      };
      payment_events: {
        Row: {
          created_at: string;
          event_id: string;
          event_type: string;
          id: string;
          installment_id: string | null;
          outcome: string;
          payload: Json | null;
        };
        Insert: {
          created_at?: string;
          event_id: string;
          event_type: string;
          id?: string;
          installment_id?: string | null;
          outcome: string;
          payload?: Json | null;
        };
        Update: {
          created_at?: string;
          event_id?: string;
          event_type?: string;
          id?: string;
          installment_id?: string | null;
          outcome?: string;
          payload?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'payment_events_installment_id_fkey';
            columns: ['installment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollment_installments';
            referencedColumns: ['id'];
          },
        ];
      };
      points_ledger: {
        Row: {
          child_id: string;
          created_at: string;
          id: string;
          points: number;
          reason: string | null;
          source_id: string;
          source_type: string;
        };
        Insert: {
          child_id: string;
          created_at?: string;
          id?: string;
          points: number;
          reason?: string | null;
          source_id: string;
          source_type: string;
        };
        Update: {
          child_id?: string;
          created_at?: string;
          id?: string;
          points?: number;
          reason?: string | null;
          source_id?: string;
          source_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'points_ledger_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      points_rules: {
        Row: {
          description: string | null;
          is_active: boolean;
          key: string;
          points: number;
          updated_at: string;
        };
        Insert: {
          description?: string | null;
          is_active?: boolean;
          key: string;
          points: number;
          updated_at?: string;
        };
        Update: {
          description?: string | null;
          is_active?: boolean;
          key?: string;
          points?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      program_plans: {
        Row: {
          created_at: string;
          duration_months: number;
          id: string;
          is_active: boolean;
          name: string;
          price_total: number;
          program_id: string;
          sessions_count: number;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          duration_months: number;
          id?: string;
          is_active?: boolean;
          name: string;
          price_total: number;
          program_id: string;
          sessions_count: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          duration_months?: number;
          id?: string;
          is_active?: boolean;
          name?: string;
          price_total?: number;
          program_id?: string;
          sessions_count?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'program_plans_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'programs';
            referencedColumns: ['id'];
          },
        ];
      };
      program_sessions: {
        Row: {
          applied_challenge: string | null;
          approved_at: string | null;
          approved_by: string | null;
          core_activity: string | null;
          created_at: string;
          domain: Database['public']['Enums']['content_domain'];
          id: string;
          main_goal: string;
          position: number;
          program_id: string;
          status: string;
          sub_goals: Json;
          title: string;
          updated_at: string;
        };
        Insert: {
          applied_challenge?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          core_activity?: string | null;
          created_at?: string;
          domain: Database['public']['Enums']['content_domain'];
          id?: string;
          main_goal: string;
          position: number;
          program_id: string;
          status?: string;
          sub_goals?: Json;
          title: string;
          updated_at?: string;
        };
        Update: {
          applied_challenge?: string | null;
          approved_at?: string | null;
          approved_by?: string | null;
          core_activity?: string | null;
          created_at?: string;
          domain?: Database['public']['Enums']['content_domain'];
          id?: string;
          main_goal?: string;
          position?: number;
          program_id?: string;
          status?: string;
          sub_goals?: Json;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'program_sessions_approved_by_fkey';
            columns: ['approved_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'program_sessions_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'programs';
            referencedColumns: ['id'];
          },
        ];
      };
      programs: {
        Row: {
          age_band: Database['public']['Enums']['age_band'];
          created_at: string;
          description: string | null;
          domains: Database['public']['Enums']['content_domain'][];
          id: string;
          is_active: boolean;
          name: string;
          slug: string;
          updated_at: string;
        };
        Insert: {
          age_band: Database['public']['Enums']['age_band'];
          created_at?: string;
          description?: string | null;
          domains: Database['public']['Enums']['content_domain'][];
          id?: string;
          is_active?: boolean;
          name: string;
          slug: string;
          updated_at?: string;
        };
        Update: {
          age_band?: Database['public']['Enums']['age_band'];
          created_at?: string;
          description?: string | null;
          domains?: Database['public']['Enums']['content_domain'][];
          id?: string;
          is_active?: boolean;
          name?: string;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      seasons: {
        Row: {
          created_at: string;
          created_by: string | null;
          ends_on: string;
          id: string;
          is_active: boolean;
          message: string | null;
          name: string;
          starts_on: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          ends_on: string;
          id?: string;
          is_active?: boolean;
          message?: string | null;
          name: string;
          starts_on: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          ends_on?: string;
          id?: string;
          is_active?: boolean;
          message?: string | null;
          name?: string;
          starts_on?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'seasons_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      referral_codes: {
        Row: {
          code: string;
          created_at: string;
          guardian_id: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          guardian_id: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          guardian_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'referral_codes_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: true;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      session_change_requests: {
        Row: {
          admin_note: string | null;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          id: string;
          proposed_at: string;
          reason: string;
          requester_id: string;
          requester_role: string;
          session_id: string;
          status: Database['public']['Enums']['change_request_status'];
        };
        Insert: {
          admin_note?: string | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          proposed_at: string;
          reason: string;
          requester_id: string;
          requester_role: string;
          session_id: string;
          status?: Database['public']['Enums']['change_request_status'];
        };
        Update: {
          admin_note?: string | null;
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          id?: string;
          proposed_at?: string;
          reason?: string;
          requester_id?: string;
          requester_role?: string;
          session_id?: string;
          status?: Database['public']['Enums']['change_request_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'session_change_requests_decided_by_fkey';
            columns: ['decided_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_change_requests_requester_id_fkey';
            columns: ['requester_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_change_requests_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      session_feedback: {
        Row: {
          comfort: number;
          comment: string | null;
          created_at: string;
          from_role: string;
          id: string;
          reviewer_id: string;
          session_id: string;
          understanding: number;
          wants_to_continue: boolean;
        };
        Insert: {
          comfort: number;
          comment?: string | null;
          created_at?: string;
          from_role: string;
          id?: string;
          reviewer_id: string;
          session_id: string;
          understanding: number;
          wants_to_continue: boolean;
        };
        Update: {
          comfort?: number;
          comment?: string | null;
          created_at?: string;
          from_role?: string;
          id?: string;
          reviewer_id?: string;
          session_id?: string;
          understanding?: number;
          wants_to_continue?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'session_feedback_reviewer_id_fkey';
            columns: ['reviewer_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_feedback_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      session_incidents: {
        Row: {
          category: Database['public']['Enums']['incident_category'];
          child_id: string;
          created_at: string;
          description: string;
          enrollment_id: string;
          guardian_informed_at: string | null;
          handler_id: string | null;
          id: string;
          referral_level: Database['public']['Enums']['referral_level'] | null;
          referral_note: string | null;
          reporter_id: string;
          reporter_role: string;
          resolution_note: string | null;
          resolved_at: string | null;
          resolved_by: string | null;
          session_id: string;
          severity: Database['public']['Enums']['incident_severity'];
          status: Database['public']['Enums']['incident_status'];
          triaged_at: string | null;
          triaged_by: string | null;
          updated_at: string;
        };
        Insert: {
          category: Database['public']['Enums']['incident_category'];
          child_id: string;
          created_at?: string;
          description: string;
          enrollment_id: string;
          guardian_informed_at?: string | null;
          handler_id?: string | null;
          id?: string;
          referral_level?: Database['public']['Enums']['referral_level'] | null;
          referral_note?: string | null;
          reporter_id: string;
          reporter_role: string;
          resolution_note?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          session_id: string;
          severity?: Database['public']['Enums']['incident_severity'];
          status?: Database['public']['Enums']['incident_status'];
          triaged_at?: string | null;
          triaged_by?: string | null;
          updated_at?: string;
        };
        Update: {
          category?: Database['public']['Enums']['incident_category'];
          child_id?: string;
          created_at?: string;
          description?: string;
          enrollment_id?: string;
          guardian_informed_at?: string | null;
          handler_id?: string | null;
          id?: string;
          referral_level?: Database['public']['Enums']['referral_level'] | null;
          referral_note?: string | null;
          reporter_id?: string;
          reporter_role?: string;
          resolution_note?: string | null;
          resolved_at?: string | null;
          resolved_by?: string | null;
          session_id?: string;
          severity?: Database['public']['Enums']['incident_severity'];
          status?: Database['public']['Enums']['incident_status'];
          triaged_at?: string | null;
          triaged_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'session_incidents_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_incidents_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_incidents_handler_id_fkey';
            columns: ['handler_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_incidents_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_incidents_resolved_by_fkey';
            columns: ['resolved_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_incidents_triaged_by_fkey';
            columns: ['triaged_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_incidents_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      session_qa_reviews: {
        Row: {
          created_at: string;
          id: string;
          notes: string | null;
          reviewer_id: string;
          score: number;
          session_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          reviewer_id: string;
          score: number;
          session_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          notes?: string | null;
          reviewer_id?: string;
          score?: number;
          session_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'session_qa_reviews_reviewer_id_fkey';
            columns: ['reviewer_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_qa_reviews_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      session_reports: {
        Row: {
          adaptation_note: string | null;
          attendance: string;
          created_at: string;
          home_recommendation: string | null;
          id: string;
          instructor_id: string;
          objectives_met: string | null;
          participation: number | null;
          session_id: string;
          summary: string | null;
          updated_at: string;
        };
        Insert: {
          adaptation_note?: string | null;
          attendance: string;
          created_at?: string;
          home_recommendation?: string | null;
          id?: string;
          instructor_id: string;
          objectives_met?: string | null;
          participation?: number | null;
          session_id: string;
          summary?: string | null;
          updated_at?: string;
        };
        Update: {
          adaptation_note?: string | null;
          attendance?: string;
          created_at?: string;
          home_recommendation?: string | null;
          id?: string;
          instructor_id?: string;
          objectives_met?: string | null;
          participation?: number | null;
          session_id?: string;
          summary?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'session_reports_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_reports_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: true;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      session_swap_requests: {
        Row: {
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          decision_note: string | null;
          enrollment_id: string;
          from_program_session_id: string | null;
          id: string;
          instructor_id: string;
          kind: string;
          partner_session_id: string | null;
          reason: string;
          session_id: string;
          status: string;
          to_program_session_id: string | null;
        };
        Insert: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_note?: string | null;
          enrollment_id: string;
          from_program_session_id?: string | null;
          id?: string;
          instructor_id: string;
          kind: string;
          partner_session_id?: string | null;
          reason: string;
          session_id: string;
          status?: string;
          to_program_session_id?: string | null;
        };
        Update: {
          created_at?: string;
          decided_at?: string | null;
          decided_by?: string | null;
          decision_note?: string | null;
          enrollment_id?: string;
          from_program_session_id?: string | null;
          id?: string;
          instructor_id?: string;
          kind?: string;
          partner_session_id?: string | null;
          reason?: string;
          session_id?: string;
          status?: string;
          to_program_session_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'session_swap_requests_decided_by_fkey';
            columns: ['decided_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_swap_requests_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_swap_requests_from_program_session_id_fkey';
            columns: ['from_program_session_id'];
            isOneToOne: false;
            referencedRelation: 'program_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_swap_requests_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_swap_requests_partner_session_id_fkey';
            columns: ['partner_session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_swap_requests_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'session_swap_requests_to_program_session_id_fkey';
            columns: ['to_program_session_id'];
            isOneToOne: false;
            referencedRelation: 'program_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      sessions: {
        Row: {
          created_at: string;
          enrollment_id: string;
          id: string;
          instructor_id: string | null;
          meeting_url: string | null;
          position: number;
          program_session_id: string | null;
          reminder_sent_at: string | null;
          room_name: string | null;
          room_url: string | null;
          scheduled_at: string | null;
          status: Database['public']['Enums']['session_status'];
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          enrollment_id: string;
          id?: string;
          instructor_id?: string | null;
          meeting_url?: string | null;
          position: number;
          program_session_id?: string | null;
          reminder_sent_at?: string | null;
          room_name?: string | null;
          room_url?: string | null;
          scheduled_at?: string | null;
          status?: Database['public']['Enums']['session_status'];
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          enrollment_id?: string;
          id?: string;
          instructor_id?: string | null;
          meeting_url?: string | null;
          position?: number;
          program_session_id?: string | null;
          reminder_sent_at?: string | null;
          room_name?: string | null;
          room_url?: string | null;
          scheduled_at?: string | null;
          status?: Database['public']['Enums']['session_status'];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sessions_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sessions_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sessions_program_session_id_fkey';
            columns: ['program_session_id'];
            isOneToOne: false;
            referencedRelation: 'program_sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      signup_attributions: {
        Row: {
          campaign: string | null;
          created_at: string;
          medium: string | null;
          referral_code: string | null;
          source: string | null;
          user_id: string;
        };
        Insert: {
          campaign?: string | null;
          created_at?: string;
          medium?: string | null;
          referral_code?: string | null;
          source?: string | null;
          user_id: string;
        };
        Update: {
          campaign?: string | null;
          created_at?: string;
          medium?: string | null;
          referral_code?: string | null;
          source?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'signup_attributions_referral_code_fkey';
            columns: ['referral_code'];
            isOneToOne: false;
            referencedRelation: 'referral_codes';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'signup_attributions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      site_text_versions: {
        Row: {
          changed_at: string;
          changed_by: string | null;
          id: number;
          is_active: boolean;
          key: string;
          value: string;
        };
        Insert: {
          changed_at?: string;
          changed_by?: string | null;
          id?: number;
          is_active: boolean;
          key: string;
          value: string;
        };
        Update: {
          changed_at?: string;
          changed_by?: string | null;
          id?: number;
          is_active?: boolean;
          key?: string;
          value?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'site_text_versions_changed_by_fkey';
            columns: ['changed_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      site_texts: {
        Row: {
          is_active: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: string;
        };
        Insert: {
          is_active?: boolean;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: string;
        };
        Update: {
          is_active?: boolean;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'site_texts_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      site_settings: {
        Row: {
          is_public: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: Json;
        };
        Insert: {
          is_public?: boolean;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: Json;
        };
        Update: {
          is_public?: boolean;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: Json;
        };
        Relationships: [
          {
            foreignKeyName: 'site_settings_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      trainer_accreditations: {
        Row: {
          age_band: Database['public']['Enums']['age_band'];
          certified_at: string | null;
          certified_by: string | null;
          created_at: string;
          domain: Database['public']['Enums']['content_domain'];
          id: string;
          instructor_id: string;
          status: string;
        };
        Insert: {
          age_band: Database['public']['Enums']['age_band'];
          certified_at?: string | null;
          certified_by?: string | null;
          created_at?: string;
          domain: Database['public']['Enums']['content_domain'];
          id?: string;
          instructor_id: string;
          status?: string;
        };
        Update: {
          age_band?: Database['public']['Enums']['age_band'];
          certified_at?: string | null;
          certified_by?: string | null;
          created_at?: string;
          domain?: Database['public']['Enums']['content_domain'];
          id?: string;
          instructor_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trainer_accreditations_certified_by_fkey';
            columns: ['certified_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trainer_accreditations_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
        ];
      };
      trainer_messages: {
        Row: {
          body: string;
          created_at: string;
          enrollment_id: string;
          guardian_id: string;
          hidden_at: string | null;
          hidden_by: string | null;
          id: string;
          instructor_id: string | null;
          kind: string;
          read_at: string | null;
          sender: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          enrollment_id: string;
          guardian_id: string;
          hidden_at?: string | null;
          hidden_by?: string | null;
          id?: string;
          instructor_id?: string | null;
          kind?: string;
          read_at?: string | null;
          sender: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          enrollment_id?: string;
          guardian_id?: string;
          hidden_at?: string | null;
          hidden_by?: string | null;
          id?: string;
          instructor_id?: string | null;
          kind?: string;
          read_at?: string | null;
          sender?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trainer_messages_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trainer_messages_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trainer_messages_hidden_by_fkey';
            columns: ['hidden_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trainer_messages_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
        ];
      };
      trainer_pipeline_steps: {
        Row: {
          id: string;
          instructor_id: string;
          note: string | null;
          recorded_at: string;
          recorded_by: string | null;
          score: number | null;
          status: string;
          step: string;
        };
        Insert: {
          id?: string;
          instructor_id: string;
          note?: string | null;
          recorded_at?: string;
          recorded_by?: string | null;
          score?: number | null;
          status?: string;
          step: string;
        };
        Update: {
          id?: string;
          instructor_id?: string;
          note?: string | null;
          recorded_at?: string;
          recorded_by?: string | null;
          score?: number | null;
          status?: string;
          step?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trainer_pipeline_steps_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trainer_pipeline_steps_recorded_by_fkey';
            columns: ['recorded_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      trainer_safeguarding: {
        Row: {
          charter_accepted_at: string | null;
          charter_version: string | null;
          instructor_id: string;
          module_completed_at: string | null;
          module_recorded_by: string | null;
          updated_at: string;
        };
        Insert: {
          charter_accepted_at?: string | null;
          charter_version?: string | null;
          instructor_id: string;
          module_completed_at?: string | null;
          module_recorded_by?: string | null;
          updated_at?: string;
        };
        Update: {
          charter_accepted_at?: string | null;
          charter_version?: string | null;
          instructor_id?: string;
          module_completed_at?: string | null;
          module_recorded_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'trainer_safeguarding_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: true;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'trainer_safeguarding_module_recorded_by_fkey';
            columns: ['module_recorded_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_profiles: {
        Row: {
          admin_role_id: string | null;
          archived_at: string | null;
          avatar_url: string | null;
          birth_date: string | null;
          created_at: string;
          full_name: string;
          id: string;
          phone: string | null;
          role: Database['public']['Enums']['user_role'];
          suspended_at: string | null;
          suspension_reason: string | null;
          updated_at: string;
        };
        Insert: {
          admin_role_id?: string | null;
          archived_at?: string | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          created_at?: string;
          full_name: string;
          id: string;
          phone?: string | null;
          role?: Database['public']['Enums']['user_role'];
          suspended_at?: string | null;
          suspension_reason?: string | null;
          updated_at?: string;
        };
        Update: {
          admin_role_id?: string | null;
          archived_at?: string | null;
          avatar_url?: string | null;
          birth_date?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          phone?: string | null;
          role?: Database['public']['Enums']['user_role'];
          suspended_at?: string | null;
          suspension_reason?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_profiles_admin_role_id_fkey';
            columns: ['admin_role_id'];
            isOneToOne: false;
            referencedRelation: 'admin_roles';
            referencedColumns: ['id'];
          },
        ];
      };
      weekly_reports: {
        Row: {
          child_id: string;
          coach_note: string | null;
          created_at: string;
          enrollment_id: string;
          guardian_id: string;
          id: string;
          instructor_id: string | null;
          metrics: Json;
          published_at: string | null;
          published_by: string | null;
          status: string;
          updated_at: string;
          week_start: string;
        };
        Insert: {
          child_id: string;
          coach_note?: string | null;
          created_at?: string;
          enrollment_id: string;
          guardian_id: string;
          id?: string;
          instructor_id?: string | null;
          metrics: Json;
          published_at?: string | null;
          published_by?: string | null;
          status?: string;
          updated_at?: string;
          week_start: string;
        };
        Update: {
          child_id?: string;
          coach_note?: string | null;
          created_at?: string;
          enrollment_id?: string;
          guardian_id?: string;
          id?: string;
          instructor_id?: string | null;
          metrics?: Json;
          published_at?: string | null;
          published_by?: string | null;
          status?: string;
          updated_at?: string;
          week_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'weekly_reports_child_id_fkey';
            columns: ['child_id'];
            isOneToOne: false;
            referencedRelation: 'child_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weekly_reports_enrollment_id_fkey';
            columns: ['enrollment_id'];
            isOneToOne: false;
            referencedRelation: 'enrollments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weekly_reports_guardian_id_fkey';
            columns: ['guardian_id'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weekly_reports_instructor_id_fkey';
            columns: ['instructor_id'];
            isOneToOne: false;
            referencedRelation: 'instructors';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'weekly_reports_published_by_fkey';
            columns: ['published_by'];
            isOneToOne: false;
            referencedRelation: 'user_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_add_workshop_session: {
        Args: {
          p_capacity: number;
          p_duration: number;
          p_guest: string;
          p_guest_bio: string;
          p_host_id: string;
          p_offering: string;
          p_price: number;
          p_starts_at: string;
        };
        Returns: string;
      };
      admin_cancel_workshop_booking: {
        Args: { p_booking: string; p_reason: string };
        Returns: undefined;
      };
      admin_cancel_workshop_session: {
        Args: { p_id: string; p_reason: string };
        Returns: number;
      };
      admin_decide_workshop_booking: {
        Args: { p_approve: boolean; p_booking: string; p_note?: string };
        Returns: undefined;
      };
      admin_update_workshop_session: {
        Args: {
          p_capacity: number;
          p_duration: number;
          p_guest: string;
          p_guest_bio: string;
          p_host_id: string;
          p_id: string;
          p_price: number;
          p_starts_at: string;
        };
        Returns: undefined;
      };
      admin_workshop_bookings: {
        Args: never;
        Returns: {
          amount: number;
          booking_id: string;
          cancelled_reason: string | null;
          child_name: string | null;
          created_at: string;
          guardian_name: string;
          guardian_phone: string | null;
          hold_expires_at: string;
          offering_title: string;
          payment_method: string | null;
          receipt_path: string | null;
          session_id: string;
          starts_at: string;
          status: string;
        }[];
      };
      admin_workshop_hosts: {
        Args: never;
        Returns: { full_name: string; id: string; role: string }[];
      };
      admin_workshop_sessions: {
        Args: never;
        Returns: {
          awaiting_review: number;
          cancelled_reason: string | null;
          capacity: number;
          duration_minutes: number;
          guest_bio: string | null;
          guest_name: string | null;
          host_id: string | null;
          host_name: string;
          id: string;
          offering_id: string;
          price_egp: number;
          seats_taken: number;
          starts_at: string;
          status: string;
        }[];
      };
      book_workshop: { Args: { p_child?: string; p_session: string }; Returns: string };
      pick_challenge_item: {
        Args: {
          p_band: Database['public']['Enums']['age_band'];
          p_child: string;
          p_cur_pos: number;
          p_cur_ps: string;
          p_domains: Database['public']['Enums']['content_domain'][];
          p_review: boolean;
        };
        Returns: string;
      };
      request_purchase: {
        Args: { p_kind: string; p_note?: string; p_plan?: string; p_session?: string };
        Returns: string;
      };
      cancel_purchase_request: { Args: { p_id: string }; Returns: undefined };
      decide_purchase_request: {
        Args: { p_approve: boolean; p_id: string; p_note?: string };
        Returns: undefined;
      };
      pending_purchase_requests_count: { Args: never; Returns: number };
      my_purchase_requests: {
        Args: never;
        Returns: {
          created_at: string;
          decided_at: string | null;
          decision_note: string | null;
          kind: string;
          note: string | null;
          request_id: string;
          sessions_count: number | null;
          starts_at: string | null;
          status: string;
          target_name: string | null;
        }[];
      };
      guardian_purchase_requests: {
        Args: never;
        Returns: {
          available: boolean;
          child_id: string;
          child_name: string;
          created_at: string;
          decided_at: string | null;
          decision_note: string | null;
          fulfilled: boolean;
          kind: string;
          note: string | null;
          plan_id: string | null;
          price: number | null;
          request_id: string;
          session_id: string | null;
          sessions_count: number | null;
          starts_at: string | null;
          status: string;
          target_name: string | null;
        }[];
      };
      cancel_workshop_booking: { Args: { p_booking: string }; Returns: undefined };
      my_workshop_bookings: {
        Args: never;
        Returns: {
          amount: number;
          booking_id: string;
          child_name: string | null;
          created_at: string;
          duration_minutes: number;
          guest_name: string | null;
          hold_expires_at: string;
          host_name: string;
          offering_title: string;
          payment_method: string | null;
          session_status: string;
          starts_at: string;
          status: string;
        }[];
      };
      public_workshop_sessions: {
        Args: never;
        Returns: {
          capacity: number;
          duration_minutes: number;
          guest_bio: string | null;
          guest_name: string | null;
          host_name: string;
          id: string;
          offering_id: string;
          price_egp: number;
          seats_left: number;
          starts_at: string;
        }[];
      };
      submit_workshop_receipt: {
        Args: { p_booking: string; p_method: string; p_path: string };
        Returns: undefined;
      };
      accept_trainer_charter: { Args: { p_version: string }; Returns: undefined };
      acts_as_guardian_role: {
        Args: { bd: string; r: Database['public']['Enums']['user_role'] };
        Returns: boolean;
      };
      admin_accept_join_request: {
        Args: { p_request: string; p_user: string };
        Returns: string;
      };
      admin_data_map_scan: { Args: never; Returns: Json };
      admin_decide_installment: {
        Args: { p_approve: boolean; p_installment: string; p_note?: string };
        Returns: undefined;
      };
      admin_challenge_pool_health: { Args: never; Returns: Json };
      admin_decide_payment: {
        Args: { p_approve: boolean; p_enrollment: string; p_note?: string };
        Returns: undefined;
      };
      admin_kpis: { Args: never; Returns: Json };
      admin_record_instructor_no_show: {
        Args: { p_note: string; p_session: string };
        Returns: undefined;
      };
      admin_resolve_data_request: {
        Args: { p_note?: string; p_request: string; p_status: string };
        Returns: undefined;
      };
      admin_review_join_request: {
        Args: { p_note?: string; p_request: string; p_status: string };
        Returns: undefined;
      };
      admin_set_absence_justified: {
        Args: { p_absence: string; p_justified: boolean; p_note?: string };
        Returns: undefined;
      };
      admin_set_content_setting: {
        Args: { p_key: string; p_value: Json };
        Returns: undefined;
      };
      admin_set_finance_setting: {
        Args: { p_key: string; p_value: Json };
        Returns: undefined;
      };
      admin_set_interest_status: {
        Args: { p_interest: string; p_status: string };
        Returns: undefined;
      };
      admin_set_message_hidden: {
        Args: { p_hidden: boolean; p_id: string; p_kind: string };
        Returns: undefined;
      };
      admin_set_curriculum_setting: {
        Args: { p_key: string; p_value: Json };
        Returns: undefined;
      };
      admin_set_engagement_config: {
        Args: { p_value: Json };
        Returns: undefined;
      };
      admin_set_points_rule: {
        Args: { p_active: boolean; p_key: string; p_points: number };
        Returns: undefined;
      };
      admin_set_policy_setting: {
        Args: { p_key: string; p_value: Json };
        Returns: undefined;
      };
      admin_set_quality_setting: {
        Args: { p_key: string; p_value: Json };
        Returns: undefined;
      };
      admin_set_safeguarding_setting: {
        Args: { p_value: Json };
        Returns: undefined;
      };
      admin_signup_sources: { Args: { p_days?: number }; Returns: Json };
      admin_unlink_member: {
        Args: { p_member: string; p_reason: string };
        Returns: undefined;
      };
      admin_update_intro_session: {
        Args: {
          p_at?: string;
          p_instructor?: string;
          p_request: string;
          p_status: string;
          p_url?: string;
        };
        Returns: undefined;
      };
      age_band_for: {
        Args: { birth: string; on_date?: string };
        Returns: Database['public']['Enums']['age_band'];
      };
      apply_instructor_absence: {
        Args: { p_kind: string; p_reason: string; p_session: string };
        Returns: undefined;
      };
      after_activity_done: { Args: { p_child: string; p_date: string }; Returns: boolean };
      assign_daily_activity: { Args: { p_date: string; p_enrollment: string }; Returns: string };
      assign_daily_challenge: {
        Args: { p_date: string; p_enrollment: string };
        Returns: string;
      };
      assign_daily_challenges: { Args: { p_date?: string }; Returns: number };
      assign_instructor: {
        Args: { p_enrollment: string; p_instructor: string };
        Returns: undefined;
      };
      attr_clean: { Args: { p: string }; Returns: string };
      audit_recording_event: {
        Args: { p_action: string; p_recording: string; p_session: string };
        Returns: undefined;
      };
      available_installment_schemes: {
        Args: never;
        Returns: {
          id: string;
          interval_days: number;
          name: string;
          percents: number[];
        }[];
      };
      balance_program_session_order: {
        Args: { p_program: string };
        Returns: undefined;
      };
      cairo_today: { Args: never; Returns: string };
      cairo_week_start: { Args: { p_date: string }; Returns: string };
      can_answer_for_child: { Args: { p_child: string }; Returns: boolean };
      cancel_session_change: { Args: { p_request: string }; Returns: undefined };
      cancel_session_swap: { Args: { p_request: string }; Returns: undefined };
      child_passport: { Args: { p_child: string }; Returns: Json };
      child_points: { Args: { p_child: string }; Returns: number };
      child_progress: { Args: { p_child: string }; Returns: Json };
      complete_daily_activity: { Args: { p_activity: string }; Returns: Json };
      engagement_config: { Args: never; Returns: Json };
      engagement_open: { Args: never; Returns: boolean };
      contains_contact_info: { Args: { p_text: string }; Returns: boolean };
      create_member_link_code: { Args: never; Returns: Json };
      current_charter_version: { Args: never; Returns: string };
      curriculum_adaptation_max_percent: { Args: never; Returns: number };
      decide_session_change: {
        Args: { p_approve: boolean; p_note?: string; p_request: string };
        Returns: undefined;
      };
      decide_session_swap: {
        Args: { p_approve: boolean; p_note?: string; p_request: string };
        Returns: undefined;
      };
      evaluate_badges: { Args: { p_child: string }; Returns: number };
      express_offering_interest: {
        Args: { p_child?: string; p_note?: string; p_offering: string };
        Returns: string;
      };
      feature_on: { Args: { p_key: string }; Returns: boolean };
      generate_enrollment_sessions: {
        Args: { p_enrollment: string };
        Returns: number;
      };
      generate_weekly_reports: { Args: { p_week: string }; Returns: number };
      grant_points: {
        Args: {
          p_child: string;
          p_reason?: string;
          p_rule: string;
          p_source_id: string;
          p_source_type: string;
        };
        Returns: number;
      };
      has_permission: { Args: { perm: string }; Returns: boolean };
      installment_percents_ok: { Args: { p: number[] }; Returns: boolean };
      installments_config: { Args: never; Returns: Json };
      instructor_accredited_for_plan: {
        Args: { p_instructor: string; p_plan: string };
        Returns: boolean;
      };
      instructor_assigned_to: {
        Args: { p_enrollment: string };
        Returns: boolean;
      };
      guardian_session_view: {
        Args: { p_sessions: string[] };
        Returns: {
          adaptation_reason: string;
          adapted: boolean;
          session_id: string;
          title: string;
        }[];
      };
      instructor_can_see_child: { Args: { p_child: string }; Returns: boolean };
      instructor_can_see_enrollment: {
        Args: { p_enrollment: string };
        Returns: boolean;
      };
      instructor_can_see_intake: { Args: { p_child: string }; Returns: boolean };
      instructor_cancel_session: {
        Args: { p_reason: string; p_session: string };
        Returns: string;
      };
      is_admin: { Args: never; Returns: boolean };
      is_super_admin: { Args: never; Returns: boolean };
      is_valid_weekly_schedule: { Args: { p: Json }; Returns: boolean };
      mark_coach_message_read: {
        Args: { p_message: string };
        Returns: undefined;
      };
      mark_trainer_thread_read: {
        Args: { p_enrollment: string };
        Returns: undefined;
      };
      admin_add_measurement_items: {
        Args: {
          p_age: Database['public']['Enums']['age_band'];
          p_domain: Database['public']['Enums']['content_domain'];
          p_form: string;
          p_items: Json;
          p_source: string;
        };
        Returns: number;
      };
      admin_assigned_challenge_ids: {
        Args: { p_ids: string[] };
        Returns: string[];
      };
      admin_approve_measurement_items: {
        Args: {
          p_age: Database['public']['Enums']['age_band'];
          p_domain: Database['public']['Enums']['content_domain'];
          p_form: string;
          p_source: string;
        };
        Returns: number;
      };
      admin_delete_measurement_item: { Args: { p_id: string }; Returns: undefined };
      admin_measurement_review_queue: { Args: never; Returns: Json };
      admin_review_measurement: {
        Args: { p_enrollment: string; p_point: string };
        Returns: undefined;
      };
      admin_set_measurement_enabled: { Args: { p_enabled: boolean }; Returns: undefined };
      admin_set_measurement_threshold: {
        Args: {
          p_age: Database['public']['Enums']['age_band'];
          p_domain: Database['public']['Enums']['content_domain'];
          p_high: number;
          p_low: number;
        };
        Returns: undefined;
      };
      admin_update_measurement_item: {
        Args: { p_body: string; p_id: string; p_reverse: boolean };
        Returns: undefined;
      };
      guardian_measurement_report: { Args: { p_enrollment: string }; Returns: Json };
      measurement_enabled: { Args: never; Returns: boolean };
      measurement_form_items: {
        Args: { p_enrollment: string; p_point: string; p_source: string };
        Returns: {
          answered: number;
          body: string;
          domain: Database['public']['Enums']['content_domain'];
          item_id: string;
          item_position: number;
        }[];
      };
      measurement_my_source: { Args: { p_enrollment: string }; Returns: string };
      measurement_status: { Args: { p_enrollment: string }; Returns: Json };
      submit_measurement: {
        Args: { p_answers: Json; p_enrollment: string; p_point: string; p_source: string };
        Returns: number;
      };
      my_child_ids: { Args: never; Returns: string[] };
      my_enrollment_ids: { Args: never; Returns: string[] };
      my_referral_summary: { Args: never; Returns: Json };
      my_instructor_id: { Args: never; Returns: string };
      notify_staff: {
        Args: {
          p_link?: string;
          p_message: string;
          p_permission: string;
          p_title: string;
        };
        Returns: number;
      };
      notify_user: {
        Args: {
          p_link?: string;
          p_message: string;
          p_title: string;
          p_user: string;
        };
        Returns: undefined;
      };
      preview_member_link: { Args: { p_code: string }; Returns: Json };
      process_installment_reminders: { Args: never; Returns: Json };
      program_outline: {
        Args: { p_program: string };
        Returns: {
          domain: Database['public']['Enums']['content_domain'];
          main_goal: string;
          session_position: number;
          title: string;
        }[];
      };
      promote_to_instructor: {
        Args: { p_display_name: string; p_user: string };
        Returns: string;
      };
      public_trainers: {
        Args: never;
        Returns: {
          avatar_url: string;
          bio: string;
          display_name: string;
          domains: string[];
          specialties: string[];
          years_experience: number;
        }[];
      };
      publish_weekly_report: {
        Args: { p_note?: string; p_report: string };
        Returns: undefined;
      };
      quality_supervision_overview: { Args: never; Returns: Json };
      record_child_protection_module: {
        Args: { p_done: boolean; p_instructor: string };
        Returns: undefined;
      };
      record_gateway_installment_payment: {
        Args: {
          p_amount_minor: number;
          p_event_id: string;
          p_event_type: string;
          p_installment: string;
          p_payload: Json;
          p_session_id: string;
        };
        Returns: Json;
      };
      record_guardian_consents: {
        Args: { p_version: string };
        Returns: undefined;
      };
      record_trainer_step: {
        Args: {
          p_instructor: string;
          p_note?: string;
          p_score?: number;
          p_status: string;
          p_step: string;
        };
        Returns: undefined;
      };
      redeem_member_link: { Args: { p_code: string }; Returns: Json };
      register_ad_click: {
        Args: { p_ad: string; p_placement?: string };
        Returns: string;
      };
      register_ad_view: {
        Args: { p_ad: string; p_placement: string };
        Returns: undefined;
      };
      report_incident: {
        Args: {
          p_category: Database['public']['Enums']['incident_category'];
          p_description: string;
          p_session: string;
          p_severity: Database['public']['Enums']['incident_severity'];
        };
        Returns: string;
      };
      request_data_action: {
        Args: { p_child: string; p_kind: string; p_note?: string };
        Returns: string;
      };
      request_intro_session: {
        Args: { p_child: string; p_note?: string };
        Returns: string;
      };
      request_session_change: {
        Args: { p_proposed_at: string; p_reason: string; p_session: string };
        Returns: string;
      };
      request_session_swap: {
        Args: { p_reason: string; p_session: string; p_target: string };
        Returns: string;
      };
      resolve_member_link_code: { Args: { p_code: string }; Returns: Json };
      review_profile_request: {
        Args: { p_approve: boolean; p_feedback?: string; p_request: string };
        Returns: undefined;
      };
      session_adaptation_usage: {
        Args: { p_session: string };
        Returns: { cap: number; used: number }[];
      };
      send_coach_message: {
        Args: { p_body: string; p_enrollment: string };
        Returns: string;
      };
      send_session_reminders: { Args: { p_window?: string }; Returns: number };
      send_trainer_message: {
        Args: { p_body: string; p_enrollment: string; p_kind?: string };
        Returns: string;
      };
      session_party_role: { Args: { p_session: string }; Returns: string };
      split_installments: {
        Args: {
          p_first: string;
          p_interval: number;
          p_percents: number[];
          p_total: number;
        };
        Returns: {
          amount: number;
          due_on: string;
          seq: number;
        }[];
      };
      set_recording_consent: {
        Args: { p_enrollment: string; p_grant: boolean };
        Returns: undefined;
      };
      start_independent_member: { Args: never; Returns: string };
      submit_challenge_answer: {
        Args: { p_assignment: string; p_response: Json; p_time_ms?: number };
        Returns: Json;
      };
      submit_coach_observation: {
        Args: {
          p_domain?: Database['public']['Enums']['content_domain'];
          p_intro: string;
          p_ratings: Json;
          p_summary: string;
        };
        Returns: string;
      };
      submit_installment_receipt: {
        Args: { p_installment: string; p_method: string; p_path: string };
        Returns: undefined;
      };
      submit_intake_assessment: {
        Args: {
          p_child: string;
          p_concerns?: string;
          p_goals?: string;
          p_ratings: Json;
          p_strengths?: string;
          p_version: string;
        };
        Returns: string;
      };
      submit_join_request: {
        Args: {
          p_birth_date: string;
          p_city: string;
          p_confirmed: boolean;
          p_degree: string;
          p_domains: Database['public']['Enums']['content_domain'][];
          p_email: string;
          p_experience_age_bands: Database['public']['Enums']['age_band'][];
          p_experience_description: string;
          p_experience_years: number;
          p_full_name: string;
          p_gender: string;
          p_graduation_year: number;
          p_has_experience: boolean;
          p_major: string;
          p_phone: string;
          p_preferred_age_bands: Database['public']['Enums']['age_band'][];
          p_signature_name: string;
          p_tech_skills: string[];
          p_university: string;
        };
        Returns: undefined;
      };
      submit_payment_receipt: {
        Args: { p_enrollment: string; p_method: string; p_path: string };
        Returns: undefined;
      };
      submit_profile_request: {
        Args: {
          p_avatar_url?: string;
          p_bio: string;
          p_specialties: string[];
          p_years: number;
        };
        Returns: string;
      };
      submit_session_feedback: {
        Args: {
          p_comfort: number;
          p_comment?: string;
          p_session: string;
          p_understanding: number;
          p_wants_to_continue: boolean;
        };
        Returns: string;
      };
      submit_session_report: {
        Args: {
          p_adaptation_note?: string;
          p_attendance: string;
          p_home_recommendation?: string;
          p_objectives_met?: string;
          p_participation?: number;
          p_session: string;
          p_summary?: string;
        };
        Returns: string;
      };
      swap_projected_changes: {
        Args: { p_a: string; p_a_new: string; p_b: string; p_b_new: string; p_enrollment: string };
        Returns: number;
      };
      suggest_instructors: {
        Args: { p_enrollment: string };
        Returns: {
          display_name: string;
          has_conflict: boolean;
          instructor_id: string;
          load_ok: boolean;
          month_load: number;
          slot_status: string;
        }[];
      };
      triage_incident: {
        Args: {
          p_incident: string;
          p_inform_guardian?: boolean;
          p_level: Database['public']['Enums']['referral_level'];
          p_note: string;
        };
        Returns: undefined;
      };
      trainer_pipeline_complete: {
        Args: { p_instructor: string };
        Returns: boolean;
      };
      weekly_report_metrics: {
        Args: { p_child: string; p_enrollment: string; p_week: string };
        Returns: Json;
      };
    };
    Enums: {
      age_band: '6-9' | '10-12' | '13-15' | '16-18';
      assignment_status: 'pending' | 'answered' | 'expired';
      challenge_status: 'draft' | 'reviewed' | 'published';
      challenge_type:
        'mcq' | 'true_false' | 'situation' | 'sequence' | 'fill_blank' | 'emotion_image';
      change_request_status: 'pending' | 'approved' | 'rejected' | 'cancelled';
      content_domain: 'psychological' | 'social' | 'religious' | 'health' | 'personal';
      enrollment_status:
        | 'pending_payment'
        | 'awaiting_verification'
        | 'active'
        | 'paused'
        | 'completed'
        | 'cancelled';
      incident_category:
        | 'child_safety'
        | 'wellbeing_concern'
        | 'conduct'
        | 'session_control'
        | 'technical'
        | 'other';
      incident_severity: 'normal' | 'urgent';
      incident_status: 'open' | 'in_progress' | 'resolved';
      instructor_status: 'pending_training' | 'pending_approval' | 'active' | 'suspended';
      referral_level: 'pedagogical' | 'psychological' | 'imminent';
      session_status:
        | 'unscheduled'
        | 'pending'
        | 'scheduled'
        | 'confirmed'
        | 'completed'
        | 'missed_student'
        | 'missed_instructor'
        | 'cancelled';
      user_role:
        'guardian' | 'student' | 'instructor' | 'general_supervisor' | 'super_admin' | 'member';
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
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
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      age_band: ['6-9', '10-12', '13-15', '16-18'],
      assignment_status: ['pending', 'answered', 'expired'],
      challenge_status: ['draft', 'reviewed', 'published'],
      challenge_type: ['mcq', 'true_false', 'situation', 'sequence', 'fill_blank', 'emotion_image'],
      change_request_status: ['pending', 'approved', 'rejected', 'cancelled'],
      content_domain: ['psychological', 'social', 'religious', 'health', 'personal'],
      enrollment_status: [
        'pending_payment',
        'awaiting_verification',
        'active',
        'paused',
        'completed',
        'cancelled',
      ],
      incident_category: [
        'child_safety',
        'wellbeing_concern',
        'conduct',
        'session_control',
        'technical',
        'other',
      ],
      incident_severity: ['normal', 'urgent'],
      incident_status: ['open', 'in_progress', 'resolved'],
      instructor_status: ['pending_training', 'pending_approval', 'active', 'suspended'],
      referral_level: ['pedagogical', 'psychological', 'imminent'],
      session_status: [
        'unscheduled',
        'pending',
        'scheduled',
        'confirmed',
        'completed',
        'missed_student',
        'missed_instructor',
        'cancelled',
      ],
      user_role: [
        'guardian',
        'student',
        'instructor',
        'general_supervisor',
        'super_admin',
        'member',
      ],
    },
  },
} as const;
