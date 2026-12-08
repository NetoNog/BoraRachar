// Mirrors supabase/migrations. Regenerate with:
//   npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type PlayerPosition = "point_guard" | "wing" | "center" | "any";
export type SkillLevel = "casual" | "intermediate" | "competitive";
export type GameFormat = "3x3" | "4x4" | "5x5" | "21" | "other";
export type CheckinStatus = "going" | "arrived" | "waitlisted";
export type MediaTarget = "event_banner" | "avatar";
export type ReportReason = "offensive" | "nudity" | "violence" | "hate" | "other";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string | null;
          avatar_url: string | null;
          city: string | null;
          state: string | null;
          position: PlayerPosition;
          skill_level: SkillLevel;
          onboarding_completed: boolean;
          tour_completed: boolean;
          notify_new_events: boolean;
          is_admin: boolean;
          xp: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username?: string | null;
          avatar_url?: string | null;
          city?: string | null;
          state?: string | null;
          position?: PlayerPosition;
          skill_level?: SkillLevel;
          onboarding_completed?: boolean;
          tour_completed?: boolean;
        };
        Update: {
          username?: string | null;
          avatar_url?: string | null;
          city?: string | null;
          state?: string | null;
          position?: PlayerPosition;
          skill_level?: SkillLevel;
          onboarding_completed?: boolean;
          tour_completed?: boolean;
          notify_new_events?: boolean;
        };
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          creator_id: string;
          title: string;
          rules: string | null;
          game_format: GameFormat;
          city: string;
          state: string;
          location_name: string;
          address: string;
          latitude: number | null;
          longitude: number | null;
          starts_at: string;
          duration_minutes: number;
          ends_at: string;
          max_players: number | null;
          banner_url: string | null;
          skill_level: SkillLevel | null;
          cancelled_at: string | null;
          series_id: string | null;
          hype_count: number;
          checkin_count: number;
          created_at: string;
        };
        Insert: {
          creator_id: string;
          title: string;
          rules?: string | null;
          game_format?: GameFormat;
          city: string;
          state: string;
          location_name: string;
          address: string;
          latitude?: number | null;
          longitude?: number | null;
          starts_at: string;
          duration_minutes?: number;
          max_players?: number | null;
          banner_url?: string | null;
          skill_level?: SkillLevel | null;
          series_id?: string | null;
        };
        Update: {
          title?: string;
          rules?: string | null;
          game_format?: GameFormat;
          location_name?: string;
          address?: string;
          latitude?: number | null;
          longitude?: number | null;
          starts_at?: string;
          duration_minutes?: number;
          max_players?: number | null;
          banner_url?: string | null;
          skill_level?: SkillLevel | null;
          cancelled_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "events_creator_id_fkey";
            columns: ["creator_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      event_hypes: {
        Row: { event_id: string; user_id: string; created_at: string };
        Insert: { event_id: string; user_id: string };
        Update: { [_ in never]: never };
        Relationships: [
          {
            foreignKeyName: "event_hypes_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_hypes_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      event_checkins: {
        Row: { event_id: string; user_id: string; status: CheckinStatus; created_at: string };
        Insert: { event_id: string; user_id: string; status?: CheckinStatus };
        Update: { status?: CheckinStatus };
        Relationships: [
          {
            foreignKeyName: "event_checkins_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_checkins_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: { id: string; user_id: string; endpoint: string; p256dh: string; auth: string; created_at: string };
        Insert: { user_id: string; endpoint: string; p256dh: string; auth: string };
        Update: { p256dh?: string; auth?: string; user_id?: string };
        Relationships: [];
      };
      media_reports: {
        Row: {
          id: string;
          reporter_id: string;
          target_type: MediaTarget;
          target_id: string;
          media_url: string;
          reason: ReportReason;
          details: string | null;
          created_at: string;
        };
        Insert: {
          reporter_id: string;
          target_type: MediaTarget;
          target_id: string;
          media_url: string;
          reason: ReportReason;
          details?: string | null;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      notification_outbox: {
        Row: { id: number; user_id: string; payload: Json; created_at: string; sent_at: string | null };
        Insert: { user_id: string; payload: Json };
        Update: { sent_at?: string | null };
        Relationships: [];
      };
      favorite_courts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          city: string;
          state: string;
          latitude: number | null;
          longitude: number | null;
          created_at: string;
        };
        Insert: {
          user_id?: string;
          name: string;
          city: string;
          state: string;
          latitude?: number | null;
          longitude?: number | null;
        };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      xp_events: {
        Row: { id: number; user_id: string; kind: string; ref: string; points: number; created_at: string };
        Insert: { [_ in never]: never };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      event_comments: {
        Row: {
          id: string;
          event_id: string;
          user_id: string;
          body: string;
          created_at: string;
          hidden_at: string | null;
        };
        Insert: { event_id: string; body: string; user_id?: string };
        Update: { [_ in never]: never };
        Relationships: [
          {
            foreignKeyName: "event_comments_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "event_comments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      comment_reports: {
        Row: { comment_id: string; reporter_id: string; reason: ReportReason; created_at: string };
        Insert: { comment_id: string; reason: ReportReason; reporter_id?: string };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      follows: {
        Row: { follower_id: string; followee_id: string; created_at: string };
        Insert: { followee_id: string; follower_id?: string };
        Update: { [_ in never]: never };
        Relationships: [];
      };
      event_reminders: {
        Row: {
          event_id: string;
          user_id: string;
          lead_minutes: number;
          remind_at: string;
          sent_at: string | null;
          created_at: string;
        };
        Insert: { event_id: string; user_id: string; lead_minutes?: number };
        Update: { lead_minutes?: number; sent_at?: string | null };
        Relationships: [
          {
            foreignKeyName: "event_reminders_event_id_fkey";
            columns: ["event_id"];
            isOneToOne: false;
            referencedRelation: "events";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      claim_push_subscription: {
        Args: { p_endpoint: string; p_p256dh: string; p_auth: string };
        Returns: undefined;
      };
      get_public_event: {
        Args: { p_id: string };
        Returns: PublicEvent[];
      };
      admin_list_reported_media: {
        Args: Record<string, never>;
        Returns: ReportedMedia[];
      };
      city_leaderboard: {
        Args: { p_city: string; p_state: string; p_since: string; p_limit?: number };
        Returns: {
          user_id: string;
          username: string | null;
          avatar_url: string | null;
          total_xp: number;
          level: number;
          rank: number;
        }[];
      };
      admin_resolve_media: {
        Args: { p_url: string; p_action: "remove" | "restore" };
        Returns: undefined;
      };
    };
    Enums: {
      player_position: PlayerPosition;
      skill_level: SkillLevel;
      game_format: GameFormat;
      checkin_status: CheckinStatus;
      media_target: MediaTarget;
      report_reason: ReportReason;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type EventRow = Database["public"]["Tables"]["events"]["Row"];
export type FavoriteCourt = Database["public"]["Tables"]["favorite_courts"]["Row"];

export type PublicEvent = {
  id: string;
  title: string;
  game_format: GameFormat;
  city: string;
  state: string;
  location_name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  starts_at: string;
  ends_at: string;
  max_players: number | null;
  banner_url: string | null;
  hype_count: number;
  checkin_count: number;
  cancelled_at: string | null;
  creator_username: string | null;
};

export type ReportedMedia = {
  media_url: string;
  target_type: MediaTarget;
  target_id: string;
  owner_username: string | null;
  report_count: number;
  reasons: ReportReason[];
  details: string[];
  last_reported_at: string;
  is_live: boolean;
  is_blocked: boolean;
};
