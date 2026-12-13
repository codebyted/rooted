// Generated from the Supabase schema. Regenerate with: npm run db:types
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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          criteria: string
          description: string
          icon: string
          key: string
          name: string
          position: number
          threshold: number
        }
        ComputedFields: never
        Insert: {
          criteria: string
          description: string
          icon?: string
          key: string
          name: string
          position?: number
          threshold: number
        }
        Update: {
          criteria?: string
          description?: string
          icon?: string
          key?: string
          name?: string
          position?: number
          threshold?: number
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          description: string
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity_id: string | null
          entity_type: string
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type: string
          id?: never
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity_id?: string | null
          entity_type?: string
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bible_books: {
        Row: {
          abbreviation: string
          chapter_count: number
          id: number
          name: string
          slug: string
          testament: string
        }
        ComputedFields: never
        Insert: {
          abbreviation: string
          chapter_count: number
          id: number
          name: string
          slug: string
          testament: string
        }
        Update: {
          abbreviation?: string
          chapter_count?: number
          id?: number
          name?: string
          slug?: string
          testament?: string
        }
        Relationships: []
      }
      bible_studies: {
        Row: {
          book_id: number
          chapter_end: number | null
          chapter_start: number
          created_at: string
          created_by: string | null
          id: string
          introduction: string
          key_verse: string
          position: number
          published_at: string | null
          status: Database["public"]["Enums"]["content_status"]
          study_date: string | null
          theme: string
          title: string
          topic: string
          updated_at: string
          verse_end: number | null
          verse_start: number | null
        }
        ComputedFields: never
        Insert: {
          book_id: number
          chapter_end?: number | null
          chapter_start: number
          created_at?: string
          created_by?: string | null
          id?: string
          introduction?: string
          key_verse?: string
          position?: number
          published_at?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          study_date?: string | null
          theme?: string
          title: string
          topic?: string
          updated_at?: string
          verse_end?: number | null
          verse_start?: number | null
        }
        Update: {
          book_id?: number
          chapter_end?: number | null
          chapter_start?: number
          created_at?: string
          created_by?: string | null
          id?: string
          introduction?: string
          key_verse?: string
          position?: number
          published_at?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          study_date?: string | null
          theme?: string
          title?: string
          topic?: string
          updated_at?: string
          verse_end?: number | null
          verse_start?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "bible_studies_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "bible_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bible_studies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bible_study_completions: {
        Row: {
          completed_at: string
          study_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          study_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          study_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bible_study_completions_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "bible_studies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bible_study_completions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bible_study_questions: {
        Row: {
          created_at: string
          id: string
          position: number
          question: string
          study_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          position?: number
          question: string
          study_id: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          question?: string
          study_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bible_study_questions_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "bible_studies"
            referencedColumns: ["id"]
          },
        ]
      }
      bible_translations: {
        Row: {
          attribution: string | null
          created_at: string
          id: string
          is_default: boolean
          language: string
          license: string
          name: string
          source_url: string | null
        }
        ComputedFields: never
        Insert: {
          attribution?: string | null
          created_at?: string
          id: string
          is_default?: boolean
          language?: string
          license: string
          name: string
          source_url?: string | null
        }
        Update: {
          attribution?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          language?: string
          license?: string
          name?: string
          source_url?: string | null
        }
        Relationships: []
      }
      bible_verses: {
        Row: {
          book_id: number
          chapter: number
          search: unknown
          text: string
          translation_id: string
          verse: number
        }
        ComputedFields: never
        Insert: {
          book_id: number
          chapter: number
          search?: never
          text: string
          translation_id: string
          verse: number
        }
        Update: {
          book_id?: number
          chapter?: number
          search?: never
          text?: string
          translation_id?: string
          verse?: number
        }
        Relationships: [
          {
            foreignKeyName: "bible_verses_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "bible_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bible_verses_translation_id_fkey"
            columns: ["translation_id"]
            isOneToOne: false
            referencedRelation: "bible_translations"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_verses: {
        Row: {
          book_id: number
          chapter: number
          id: number
          theme: string
          verse_end: number
          verse_start: number
        }
        ComputedFields: never
        Insert: {
          book_id: number
          chapter: number
          id?: never
          theme?: string
          verse_end: number
          verse_start: number
        }
        Update: {
          book_id?: number
          chapter?: number
          id?: never
          theme?: string
          verse_end?: number
          verse_start?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_verses_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "bible_books"
            referencedColumns: ["id"]
          },
        ]
      }
      group_announcements: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          group_id: string
          id: string
          is_pinned: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          group_id: string
          id?: string
          is_pinned?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          group_id?: string
          id?: string
          is_pinned?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_announcements_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_announcements_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      group_attendance: {
        Row: {
          group_id: string
          recorded_at: string
          recorded_by: string | null
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          recorded_at?: string
          recorded_by?: string | null
          session_id: string
          status: Database["public"]["Enums"]["attendance_status"]
          user_id: string
        }
        Update: {
          group_id?: string
          recorded_at?: string
          recorded_by?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["attendance_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_attendance_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_attendance_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "study_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_attendance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          group_id: string
          hidden_by: string | null
          hidden_reason: string | null
          id: string
          is_hidden: boolean
          post_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          group_id: string
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          post_id: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          group_id?: string
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_comments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_comments_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "group_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      group_memberships: {
        Row: {
          assigned_by: string | null
          group_id: string
          id: string
          joined_at: string
          left_at: string | null
          method: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          group_id: string
          id?: string
          joined_at?: string
          left_at?: string | null
          method?: string
          user_id: string
        }
        Update: {
          assigned_by?: string | null
          group_id?: string
          id?: string
          joined_at?: string
          left_at?: string | null
          method?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_memberships_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_memberships_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      group_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          edited_at: string | null
          group_id: string
          hidden_by: string | null
          hidden_reason: string | null
          id: string
          is_hidden: boolean
          session_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string
          body: string
          created_at?: string
          edited_at?: string | null
          group_id: string
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          session_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          edited_at?: string | null
          group_id?: string
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          session_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_posts_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_posts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "study_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      group_reactions: {
        Row: {
          created_at: string
          post_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          reaction: string
          user_id?: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "group_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          archived_at: string | null
          capacity: number | null
          created_at: string
          created_by: string | null
          description: string
          id: string
          leader_id: string | null
          meeting_day: number | null
          meeting_location: string
          meeting_time: string | null
          name: string
          status: Database["public"]["Enums"]["group_status"]
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          leader_id?: string | null
          meeting_day?: number | null
          meeting_location?: string
          meeting_time?: string | null
          name: string
          status?: Database["public"]["Enums"]["group_status"]
          timezone?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          capacity?: number | null
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          leader_id?: string | null
          meeting_day?: number | null
          meeting_location?: string
          meeting_time?: string | null
          name?: string
          status?: Database["public"]["Enums"]["group_status"]
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "groups_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "groups_leader_id_fkey"
            columns: ["leader_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_completions: {
        Row: {
          completed_on: string
          count: number
          created_at: string
          id: string
          updated_at: string
          user_habit_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_on: string
          count?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_habit_id: string
          user_id: string
        }
        Update: {
          completed_on?: string
          count?: number
          created_at?: string
          id?: string
          updated_at?: string
          user_habit_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_completions_user_habit_id_fkey"
            columns: ["user_habit_id"]
            isOneToOne: false
            referencedRelation: "user_habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habit_completions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_definitions: {
        Row: {
          default_position: number
          description: string
          icon: string
          key: string
          name: string
          point_rule_key: string | null
        }
        ComputedFields: never
        Insert: {
          default_position?: number
          description: string
          icon: string
          key: string
          name: string
          point_rule_key?: string | null
        }
        Update: {
          default_position?: number
          description?: string
          icon?: string
          key?: string
          name?: string
          point_rule_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "habit_definitions_point_rule_key_fkey"
            columns: ["point_rule_key"]
            isOneToOne: false
            referencedRelation: "point_rules"
            referencedColumns: ["key"]
          },
        ]
      }
      journal_entries: {
        Row: {
          answered_at: string | null
          category: Database["public"]["Enums"]["journal_category"]
          content: string
          created_at: string
          id: string
          scripture_reference: string | null
          search: unknown
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          category?: Database["public"]["Enums"]["journal_category"]
          content?: string
          created_at?: string
          id?: string
          scripture_reference?: string | null
          search?: never
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          answered_at?: string | null
          category?: Database["public"]["Enums"]["journal_category"]
          content?: string
          created_at?: string
          id?: string
          scripture_reference?: string | null
          search?: never
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leadership_assignments: {
        Row: {
          assigned_by: string | null
          completed_at: string | null
          created_at: string
          group_id: string
          id: string
          method: string
          override_reason: string | null
          responded_at: string | null
          response_reason: string | null
          status: Database["public"]["Enums"]["leadership_status"]
          updated_at: string
          user_id: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          completed_at?: string | null
          created_at?: string
          group_id: string
          id?: string
          method?: string
          override_reason?: string | null
          responded_at?: string | null
          response_reason?: string | null
          status?: Database["public"]["Enums"]["leadership_status"]
          updated_at?: string
          user_id: string
          week_start: string
        }
        Update: {
          assigned_by?: string | null
          completed_at?: string | null
          created_at?: string
          group_id?: string
          id?: string
          method?: string
          override_reason?: string | null
          responded_at?: string | null
          response_reason?: string | null
          status?: Database["public"]["Enums"]["leadership_status"]
          updated_at?: string
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "leadership_assignments_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leadership_assignments_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leadership_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      leadership_eligibility: {
        Row: {
          admin_excluded: boolean
          note: string | null
          opted_out: boolean
          unavailable_until: string | null
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_excluded?: boolean
          note?: string | null
          opted_out?: boolean
          unavailable_until?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          admin_excluded?: boolean
          note?: string | null
          opted_out?: boolean
          unavailable_until?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "leadership_eligibility_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leadership_eligibility_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      moderation_reports: {
        Row: {
          created_at: string
          group_id: string | null
          id: string
          reason: string
          reporter_id: string | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id?: string | null
          id?: string
          reason: string
          reporter_id?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Update: {
          created_at?: string
          group_id?: string | null
          id?: string
          reason?: string
          reporter_id?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["report_target"]
        }
        Relationships: [
          {
            foreignKeyName: "moderation_reports_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "moderation_reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          category: Database["public"]["Enums"]["notification_category"]
          email_enabled: boolean
          enabled: boolean
          push_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["notification_category"]
          email_enabled?: boolean
          enabled?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["notification_category"]
          email_enabled?: boolean
          enabled?: boolean
          push_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at: string
          dedupe_key: string | null
          id: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          category: Database["public"]["Enums"]["notification_category"]
          created_at?: string
          dedupe_key?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          category?: Database["public"]["Enums"]["notification_category"]
          created_at?: string
          dedupe_key?: string | null
          id?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      point_rules: {
        Row: {
          description: string
          is_active: boolean
          key: string
          label: string
          points: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string
          is_active?: boolean
          key: string
          label: string
          points: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string
          is_active?: boolean
          key?: string
          label?: string
          points?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "point_rules_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      points_ledger: {
        Row: {
          activity_date: string
          created_at: string
          id: number
          points: number
          reversal_reason: string | null
          reversed_at: string | null
          rule_key: string
          source_id: string | null
          source_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          created_at?: string
          id?: never
          points: number
          reversal_reason?: string | null
          reversed_at?: string | null
          rule_key: string
          source_id?: string | null
          source_type: string
          user_id: string
        }
        Update: {
          activity_date?: string
          created_at?: string
          id?: never
          points?: number
          reversal_reason?: string | null
          reversed_at?: string | null
          rule_key?: string
          source_id?: string | null
          source_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "points_ledger_rule_key_fkey"
            columns: ["rule_key"]
            isOneToOne: false
            referencedRelation: "point_rules"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "points_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_interactions: {
        Row: {
          created_at: string
          id: string
          kind: string
          message: string | null
          request_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          message?: string | null
          request_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          message?: string | null
          request_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prayer_interactions_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "prayer_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prayer_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      prayer_requests: {
        Row: {
          answer_reflection: string
          answered_at: string | null
          category: string
          created_at: string
          details: string
          group_id: string | null
          hidden_by: string | null
          hidden_reason: string | null
          id: string
          is_hidden: boolean
          remind: boolean
          status: Database["public"]["Enums"]["prayer_status"]
          title: string
          updated_at: string
          user_id: string
          visibility: Database["public"]["Enums"]["prayer_visibility"]
        }
        ComputedFields: never
        Insert: {
          answer_reflection?: string
          answered_at?: string | null
          category?: string
          created_at?: string
          details?: string
          group_id?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          remind?: boolean
          status?: Database["public"]["Enums"]["prayer_status"]
          title: string
          updated_at?: string
          user_id?: string
          visibility?: Database["public"]["Enums"]["prayer_visibility"]
        }
        Update: {
          answer_reflection?: string
          answered_at?: string | null
          category?: string
          created_at?: string
          details?: string
          group_id?: string | null
          hidden_by?: string | null
          hidden_reason?: string | null
          id?: string
          is_hidden?: boolean
          remind?: boolean
          status?: Database["public"]["Enums"]["prayer_status"]
          title?: string
          updated_at?: string
          user_id?: string
          visibility?: Database["public"]["Enums"]["prayer_visibility"]
        }
        Relationships: [
          {
            foreignKeyName: "prayer_requests_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prayer_requests_hidden_by_fkey"
            columns: ["hidden_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prayer_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          full_name: string
          id: string
          last_active_at: string | null
          onboarding_completed_at: string | null
          status: Database["public"]["Enums"]["account_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          full_name: string
          id: string
          last_active_at?: string | null
          onboarding_completed_at?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string
          id?: string
          last_active_at?: string | null
          onboarding_completed_at?: string | null
          status?: Database["public"]["Enums"]["account_status"]
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_success_at: string | null
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_success_at?: string | null
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_success_at?: string | null
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_plan_days: {
        Row: {
          book_id: number
          chapter_end: number | null
          chapter_start: number
          created_at: string
          day_number: number
          id: string
          plan_id: string
          reflection_prompt: string
          title: string
          updated_at: string
          verse_end: number | null
          verse_start: number | null
        }
        ComputedFields: never
        Insert: {
          book_id: number
          chapter_end?: number | null
          chapter_start: number
          created_at?: string
          day_number: number
          id?: string
          plan_id: string
          reflection_prompt?: string
          title: string
          updated_at?: string
          verse_end?: number | null
          verse_start?: number | null
        }
        Update: {
          book_id?: number
          chapter_end?: number | null
          chapter_start?: number
          created_at?: string
          day_number?: number
          id?: string
          plan_id?: string
          reflection_prompt?: string
          title?: string
          updated_at?: string
          verse_end?: number | null
          verse_start?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "reading_plan_days_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "bible_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_plan_days_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "reading_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_plan_progress: {
        Row: {
          completed_at: string
          plan_day_id: string
          plan_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          plan_day_id: string
          plan_id: string
          user_id: string
        }
        Update: {
          completed_at?: string
          plan_day_id?: string
          plan_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_plan_progress_plan_day_id_fkey"
            columns: ["plan_day_id"]
            isOneToOne: false
            referencedRelation: "reading_plan_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_plan_progress_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "reading_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reading_plan_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reading_plans: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string
          id: string
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reading_plans_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_verses: {
        Row: {
          book_id: number
          chapter: number
          created_at: string
          id: string
          note: string
          text_snapshot: string
          translation_id: string
          updated_at: string
          user_id: string
          verse_end: number
          verse_start: number
        }
        ComputedFields: never
        Insert: {
          book_id: number
          chapter: number
          created_at?: string
          id?: string
          note?: string
          text_snapshot: string
          translation_id: string
          updated_at?: string
          user_id?: string
          verse_end: number
          verse_start: number
        }
        Update: {
          book_id?: number
          chapter?: number
          created_at?: string
          id?: string
          note?: string
          text_snapshot?: string
          translation_id?: string
          updated_at?: string
          user_id?: string
          verse_end?: number
          verse_start?: number
        }
        Relationships: [
          {
            foreignKeyName: "saved_verses_book_id_fkey"
            columns: ["book_id"]
            isOneToOne: false
            referencedRelation: "bible_books"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_verses_translation_id_fkey"
            columns: ["translation_id"]
            isOneToOne: false
            referencedRelation: "bible_translations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "saved_verses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_notes: {
        Row: {
          answers: NonNullable<Json>
          application: string
          created_at: string
          id: string
          key_verse: string
          reflection: string
          study_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          application?: string
          created_at?: string
          id?: string
          key_verse?: string
          reflection?: string
          study_id: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          answers?: NonNullable<Json>
          application?: string
          created_at?: string
          id?: string
          key_verse?: string
          reflection?: string
          study_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_notes_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "bible_studies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_notes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_sessions: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          discussion_notes: string
          group_id: string
          id: string
          questions: string[]
          scheduled_at: string | null
          scripture_reference: string
          session_type: Database["public"]["Enums"]["session_type"]
          status: Database["public"]["Enums"]["session_status"]
          study_id: string | null
          summary: string
          topic: string
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          discussion_notes?: string
          group_id: string
          id?: string
          questions?: string[]
          scheduled_at?: string | null
          scripture_reference?: string
          session_type?: Database["public"]["Enums"]["session_type"]
          status?: Database["public"]["Enums"]["session_status"]
          study_id?: string | null
          summary?: string
          topic?: string
          updated_at?: string
          week_start: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          discussion_notes?: string
          group_id?: string
          id?: string
          questions?: string[]
          scheduled_at?: string | null
          scripture_reference?: string
          session_type?: Database["public"]["Enums"]["session_type"]
          status?: Database["public"]["Enums"]["session_status"]
          study_id?: string | null
          summary?: string
          topic?: string
          updated_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_sessions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_sessions_study_id_fkey"
            columns: ["study_id"]
            isOneToOne: false
            referencedRelation: "bible_studies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_achievements: {
        Row: {
          achievement_key: string
          awarded_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_key: string
          awarded_at?: string
          user_id: string
        }
        Update: {
          achievement_key?: string
          awarded_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_key_fkey"
            columns: ["achievement_key"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "user_achievements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_habits: {
        Row: {
          created_at: string
          daily_target: number
          definition_key: string | null
          description: string
          icon: string
          id: string
          is_active: boolean
          name: string
          position: number
          reminder_time: string | null
          updated_at: string
          user_id: string
          weekly_goal: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_target?: number
          definition_key?: string | null
          description?: string
          icon?: string
          id?: string
          is_active?: boolean
          name: string
          position?: number
          reminder_time?: string | null
          updated_at?: string
          user_id?: string
          weekly_goal?: number
        }
        Update: {
          created_at?: string
          daily_target?: number
          definition_key?: string | null
          description?: string
          icon?: string
          id?: string
          is_active?: boolean
          name?: string
          position?: number
          reminder_time?: string | null
          updated_at?: string
          user_id?: string
          weekly_goal?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_habits_definition_key_fkey"
            columns: ["definition_key"]
            isOneToOne: false
            referencedRelation: "habit_definitions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "user_habits_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          leaderboard_opt_in: boolean
          prayer_time: string | null
          preferred_translation: string
          reading_time: string | null
          spiritual_goals: string[]
          study_interests: string[]
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          leaderboard_opt_in?: boolean
          prayer_time?: string | null
          preferred_translation?: string
          reading_time?: string | null
          spiritual_goals?: string[]
          study_interests?: string[]
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          leaderboard_opt_in?: boolean
          prayer_time?: string | null
          preferred_translation?: string
          reading_time?: string | null
          spiritual_goals?: string[]
          study_interests?: string[]
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_translation_fk"
            columns: ["preferred_translation"]
            isOneToOne: false
            referencedRelation: "bible_translations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_reading_plans: {
        Row: {
          completed_at: string | null
          id: string
          paused_at: string | null
          plan_id: string
          started_at: string
          status: Database["public"]["Enums"]["plan_enrollment_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          paused_at?: string | null
          plan_id: string
          started_at?: string
          status?: Database["public"]["Enums"]["plan_enrollment_status"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          paused_at?: string | null
          plan_id?: string
          started_at?: string
          status?: Database["public"]["Enums"]["plan_enrollment_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_reading_plans_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "reading_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reading_plans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_allocate_unassigned: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_archive_group: {
        Args: { p_group: string; p_reallocate?: boolean }
        Returns: number
      }
      admin_get_analytics: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_get_user_overview: { Args: { p_user: string }; Returns: Json }
      admin_import_bible_verses: {
        Args: { p_rows: Json; p_translation: string }
        Returns: number
      }
      admin_list_users: {
        Args: {
          p_group?: string
          p_limit?: number
          p_offset?: number
          p_role?: Database["public"]["Enums"]["app_role"]
          p_search?: string
          p_status?: Database["public"]["Enums"]["account_status"]
          p_unassigned?: boolean
        }
        Returns: {
          avatar_url: string
          created_at: string
          email: string
          full_name: string
          group_id: string
          group_name: string
          id: string
          last_active_at: string
          onboarding_completed: boolean
          points_total: number
          roles: Database["public"]["Enums"]["app_role"][]
          status: Database["public"]["Enums"]["account_status"]
          total_count: number
        }[]
      }
      admin_move_member: {
        Args: { p_group: string; p_reason?: string; p_user: string }
        Returns: undefined
      }
      admin_override_leader: {
        Args: {
          p_group: string
          p_reason: string
          p_user: string
          p_week: string
        }
        Returns: string
      }
      admin_rebalance_groups: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_remove_member: {
        Args: { p_reason?: string; p_user: string }
        Returns: undefined
      }
      admin_run_leadership_rotation: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      admin_save_study_questions: {
        Args: { p_questions: string[]; p_study: string }
        Returns: number
      }
      admin_set_group_leader: {
        Args: { p_group: string; p_user: string }
        Returns: undefined
      }
      admin_set_leadership_exclusion: {
        Args: { p_excluded: boolean; p_note?: string; p_user: string }
        Returns: undefined
      }
      admin_set_user_role: {
        Args: {
          p_granted: boolean
          p_role: Database["public"]["Enums"]["app_role"]
          p_user: string
        }
        Returns: undefined
      }
      admin_set_user_status: {
        Args: {
          p_reason?: string
          p_status: Database["public"]["Enums"]["account_status"]
          p_user: string
        }
        Returns: undefined
      }
      claim_notification_deliveries: {
        Args: { p_limit?: number; p_worker_secret: string }
        Returns: Json
      }
      complete_bible_study: { Args: { p_study: string }; Returns: Json }
      complete_notification_deliveries: {
        Args: { p_results: Json; p_worker_secret: string }
        Returns: number
      }
      complete_onboarding: {
        Args: {
          p_bio?: string
          p_disabled_categories?: Database["public"]["Enums"]["notification_category"][]
          p_full_name: string
          p_goals?: string[]
          p_interests?: string[]
          p_prayer_time?: string
          p_reading_time?: string
          p_timezone?: string
        }
        Returns: Json
      }
      complete_study_session: {
        Args: { p_session: string; p_summary: string }
        Returns: undefined
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_group_analytics: { Args: { p_group: string }; Returns: Json }
      get_group_leaderboard: {
        Args: { p_period?: string }
        Returns: {
          avatar_url: string
          full_name: string
          is_me: boolean
          points: number
          user_id: string
        }[]
      }
      get_my_progress: { Args: Record<PropertyKey, never>; Returns: Json }
      manage_reading_plan: {
        Args: { p_action: string; p_plan: string }
        Returns: string
      }
      moderate_content: {
        Args: {
          p_hide: boolean
          p_reason?: string
          p_target: Database["public"]["Enums"]["report_target"]
          p_target_id: string
        }
        Returns: undefined
      }
      record_attendance: {
        Args: { p_entries: Json; p_session: string }
        Returns: number
      }
      register_push_subscription: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_user_agent?: string
        }
        Returns: string
      }
      report_content: {
        Args: {
          p_reason: string
          p_target: Database["public"]["Enums"]["report_target"]
          p_target_id: string
        }
        Returns: string
      }
      request_group_allocation: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      resolve_report: {
        Args: {
          p_note?: string
          p_report: string
          p_status: Database["public"]["Enums"]["report_status"]
        }
        Returns: undefined
      }
      respond_leadership_assignment: {
        Args: { p_assignment: string; p_reason?: string; p_response: string }
        Returns: Json
      }
      save_study_session: {
        Args: {
          p_group: string
          p_notes?: string
          p_questions?: string[]
          p_scheduled_at?: string
          p_scripture?: string
          p_session_type?: Database["public"]["Enums"]["session_type"]
          p_study?: string
          p_topic?: string
          p_week: string
        }
        Returns: string
      }
      set_habit_progress: {
        Args: { p_count: number; p_date: string; p_habit: string }
        Returns: Json
      }
      set_plan_day_complete: {
        Args: { p_complete: boolean; p_day: string }
        Returns: Json
      }
      toggle_prayer_support: { Args: { p_request: string }; Returns: boolean }
      touch_last_active: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      unsubscribe_email_category: {
        Args: {
          p_category: Database["public"]["Enums"]["notification_category"]
          p_user: string
          p_worker_secret: string
        }
        Returns: undefined
      }
      update_group_details: {
        Args: {
          p_description: string
          p_group: string
          p_location: string
          p_meeting_day: number
          p_meeting_time: string
        }
        Returns: undefined
      }
    }
    Enums: {
      account_status: "active" | "suspended"
      app_role: "member" | "group_leader" | "admin"
      attendance_status: "present" | "absent" | "excused"
      content_status: "draft" | "published" | "archived"
      group_status: "active" | "archived"
      journal_category:
        | "daily_reflection"
        | "prayer"
        | "bible_study_notes"
        | "gratitude"
        | "testimony"
        | "lessons_learned"
        | "personal"
      leadership_status:
        | "scheduled"
        | "accepted"
        | "declined"
        | "replacement_requested"
        | "completed"
        | "missed"
        | "overridden"
        | "cancelled"
      notification_category:
        | "daily_reading"
        | "prayer_reminder"
        | "habit_reminder"
        | "new_content"
        | "group_meeting"
        | "leadership"
        | "announcement"
        | "prayer_update"
        | "achievement"
        | "system"
      plan_enrollment_status: "active" | "paused" | "completed"
      prayer_status: "active" | "answered" | "archived"
      prayer_visibility: "private" | "group"
      report_status: "open" | "actioned" | "dismissed"
      report_target: "post" | "comment" | "prayer_request"
      session_status: "planned" | "completed" | "cancelled"
      session_type: "bible_study" | "prayer_meeting"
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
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
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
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
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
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
      account_status: ["active", "suspended"],
      app_role: ["member", "group_leader", "admin"],
      attendance_status: ["present", "absent", "excused"],
      content_status: ["draft", "published", "archived"],
      group_status: ["active", "archived"],
      journal_category: [
        "daily_reflection",
        "prayer",
        "bible_study_notes",
        "gratitude",
        "testimony",
        "lessons_learned",
        "personal",
      ],
      leadership_status: [
        "scheduled",
        "accepted",
        "declined",
        "replacement_requested",
        "completed",
        "missed",
        "overridden",
        "cancelled",
      ],
      notification_category: [
        "daily_reading",
        "prayer_reminder",
        "habit_reminder",
        "new_content",
        "group_meeting",
        "leadership",
        "announcement",
        "prayer_update",
        "achievement",
        "system",
      ],
      plan_enrollment_status: ["active", "paused", "completed"],
      prayer_status: ["active", "answered", "archived"],
      prayer_visibility: ["private", "group"],
      report_status: ["open", "actioned", "dismissed"],
      report_target: ["post", "comment", "prayer_request"],
      session_status: ["planned", "completed", "cancelled"],
      session_type: ["bible_study", "prayer_meeting"],
    },
  },
} as const
