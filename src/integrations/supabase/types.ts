export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      client_ratings: {
        Row: {
          client_id: string;
          colour: string;
          created_at: string;
          id: string;
          phone: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id: string;
          colour: string;
          created_at?: string;
          id?: string;
          phone: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          client_id?: string;
          colour?: string;
          created_at?: string;
          id?: string;
          phone?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_ratings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      assistant_actions: {
        Row: {
          change: NonNullable<Json>;
          client_id: string | null;
          created_at: string;
          done_at: string | null;
          expires_at: string | null;
          id: string;
          needs_pin: boolean;
          status: string;
          summary: string;
          undo: Json | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          client_id?: string | null;
          change: NonNullable<Json>;
          created_at?: string;
          done_at?: string | null;
          expires_at?: string | null;
          id?: string;
          needs_pin?: boolean;
          status?: string;
          summary?: string;
          undo?: Json | null;
          user_id: string;
        };
        Update: {
          client_id?: string | null;
          change?: NonNullable<Json>;
          created_at?: string;
          done_at?: string | null;
          expires_at?: string | null;
          id?: string;
          needs_pin?: boolean;
          status?: string;
          summary?: string;
          undo?: Json | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assistant_actions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      accounts: {
        Row: {
          onboard_sent: Json;
          out_of_credits_at: string | null;
          referral_code: string | null;
          referred_by: string | null;
          referral_credited_at: string | null;
          auto_topup_failed_at: string | null;
          bookaah_number: string | null;
          card_label: string;
          created_at: string;
          credits: number;
          number_error: string | null;
          number_order_key: string | null;
          number_ordered_at: string | null;
          number_renews_on: string | null;
          number_status: string;
          period_ends_at: string | null;
          signup_paid_at: string | null;
          nudged_at: string | null;
          nudges_sent: number;
          stripe_customer_id: string | null;
          stripe_payment_method: string | null;
          user_id: string;
          warned: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          onboard_sent?: Json;
          out_of_credits_at?: string | null;
          referral_code?: string | null;
          referred_by?: string | null;
          referral_credited_at?: string | null;
          auto_topup_failed_at?: string | null;
          bookaah_number?: string | null;
          card_label?: string;
          created_at?: string;
          credits?: number;
          number_error?: string | null;
          number_order_key?: string | null;
          number_ordered_at?: string | null;
          number_renews_on?: string | null;
          number_status?: string;
          period_ends_at?: string | null;
          signup_paid_at?: string | null;
          nudged_at?: string | null;
          nudges_sent?: number;
          stripe_customer_id?: string | null;
          stripe_payment_method?: string | null;
          user_id: string;
          warned?: NonNullable<Json>;
        };
        Update: {
          onboard_sent?: Json;
          out_of_credits_at?: string | null;
          referral_code?: string | null;
          referred_by?: string | null;
          referral_credited_at?: string | null;
          auto_topup_failed_at?: string | null;
          bookaah_number?: string | null;
          card_label?: string;
          created_at?: string;
          credits?: number;
          number_error?: string | null;
          number_order_key?: string | null;
          number_ordered_at?: string | null;
          number_renews_on?: string | null;
          number_status?: string;
          period_ends_at?: string | null;
          signup_paid_at?: string | null;
          nudged_at?: string | null;
          nudges_sent?: number;
          stripe_customer_id?: string | null;
          stripe_payment_method?: string | null;
          user_id?: string;
          warned?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "accounts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          made_by: string;
          address: string;
          alert_at: string | null;
          alert_reason: string | null;
          attendance: string;
          client_id: string;
          created_at: string;
          deposit_requested_at: string | null;
          ends_at: string;
          id: string;
          kind: string;
          minutes: number;
          price_cents: number;
          rated_at: string | null;
          rating: string | null;
          running_late: boolean;
          safe_at: string | null;
          service_name: string;
          starts_at: string;
          status: string;
          user_id: string;
          extras: NonNullable<Json>;
          fees: NonNullable<Json>;
          service_id: string | null;
          state: string | null;
          confirm_sent_at: string | null;
          reminder_sent_at: string | null;
          unconfirmed_alert_at: string | null;
          rate_prompt_at: string | null;
          deposit_cents: number | null;
          demo_until: string | null;
          deposit_paid_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          made_by?: string;
          address?: string;
          alert_at?: string | null;
          alert_reason?: string | null;
          attendance?: string;
          client_id: string;
          created_at?: string;
          deposit_requested_at?: string | null;
          ends_at: string;
          id?: string;
          kind?: string;
          minutes: number;
          price_cents?: number;
          rated_at?: string | null;
          rating?: string | null;
          running_late?: boolean;
          safe_at?: string | null;
          service_name: string;
          starts_at: string;
          status?: string;
          user_id?: string;
          extras?: NonNullable<Json>;
          fees?: NonNullable<Json>;
          service_id?: string | null;
          state?: string | null;
          confirm_sent_at?: string | null;
          reminder_sent_at?: string | null;
          unconfirmed_alert_at?: string | null;
          rate_prompt_at?: string | null;
          deposit_cents?: number | null;
          demo_until?: string | null;
          deposit_paid_at?: string | null;
        };
        Update: {
          made_by?: string;
          address?: string;
          alert_at?: string | null;
          alert_reason?: string | null;
          attendance?: string;
          client_id?: string;
          created_at?: string;
          deposit_requested_at?: string | null;
          ends_at?: string;
          id?: string;
          kind?: string;
          minutes?: number;
          price_cents?: number;
          rated_at?: string | null;
          rating?: string | null;
          running_late?: boolean;
          safe_at?: string | null;
          service_name?: string;
          starts_at?: string;
          status?: string;
          user_id?: string;
          extras?: NonNullable<Json>;
          fees?: NonNullable<Json>;
          service_id?: string | null;
          state?: string | null;
          confirm_sent_at?: string | null;
          reminder_sent_at?: string | null;
          unconfirmed_alert_at?: string | null;
          rate_prompt_at?: string | null;
          deposit_cents?: number | null;
          demo_until?: string | null;
          deposit_paid_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      client_groups: {
        Row: {
          created_at: string;
          filters: NonNullable<Json>;
          id: string;
          name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          filters?: NonNullable<Json>;
          id?: string;
          name: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          filters?: NonNullable<Json>;
          id?: string;
          name?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_groups_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          address: string;
          ai_on: boolean;
          blocked: boolean;
          created_at: string;
          id: string;
          is_spam: boolean;
          last_message_at: string | null;
          last_read_at: string | null;
          location: string;
          nickname: string;
          opted_out: boolean;
          phone: string;
          user_id: string;
          ai_due_at: string | null;
          ai_claimed_at: string | null;
          is_me: boolean;
          ai_booking_only: boolean;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          ai_on?: boolean;
          blocked?: boolean;
          created_at?: string;
          id?: string;
          is_spam?: boolean;
          last_message_at?: string | null;
          last_read_at?: string | null;
          location?: string;
          nickname?: string;
          opted_out?: boolean;
          phone: string;
          user_id?: string;
          ai_due_at?: string | null;
          ai_claimed_at?: string | null;
          is_me?: boolean;
          ai_booking_only?: boolean;
        };
        Update: {
          address?: string;
          ai_on?: boolean;
          blocked?: boolean;
          created_at?: string;
          id?: string;
          is_spam?: boolean;
          last_message_at?: string | null;
          last_read_at?: string | null;
          location?: string;
          nickname?: string;
          opted_out?: boolean;
          phone?: string;
          user_id?: string;
          ai_due_at?: string | null;
          ai_claimed_at?: string | null;
          is_me?: boolean;
          ai_booking_only?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: "clients_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      day_overrides: {
        Row: {
          created_at: string;
          day: string;
          end_time: string | null;
          id: string;
          is_off: boolean;
          start_time: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          day: string;
          end_time?: string | null;
          id?: string;
          is_off?: boolean;
          start_time?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          day?: string;
          end_time?: string | null;
          id?: string;
          is_off?: boolean;
          start_time?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "day_overrides_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      fees: {
        Row: {
          charge: string;
          created_at: string;
          id: string;
          name: string;
          price_cents: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          charge?: string;
          created_at?: string;
          id?: string;
          name: string;
          price_cents: number;
          user_id?: string;
        };
        Update: {
          charge?: string;
          created_at?: string;
          id?: string;
          name?: string;
          price_cents?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fees_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      messages: {
        Row: {
          body: string;
          booking_id: string | null;
          client_id: string;
          created_at: string;
          credits: number;
          delivery: string;
          from_grok: boolean;
          direction: string;
          id: string;
          send_error: string | null;
          sender: string;
          sent_at: string | null;
          supplier_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          booking_id?: string | null;
          client_id: string;
          created_at?: string;
          credits?: number;
          delivery?: string;
          from_grok?: boolean;
          direction: string;
          id?: string;
          send_error?: string | null;
          sender: string;
          sent_at?: string | null;
          supplier_id?: string | null;
          user_id?: string;
        };
        Update: {
          body?: string;
          booking_id?: string | null;
          client_id?: string;
          created_at?: string;
          credits?: number;
          delivery?: string;
          from_grok?: boolean;
          direction?: string;
          id?: string;
          send_error?: string | null;
          sender?: string;
          sent_at?: string | null;
          supplier_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "messages_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      own_items: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          no_protection: boolean;
          user_id: string;
          words: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          no_protection?: boolean;
          user_id?: string;
          words?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          no_protection?: boolean;
          user_id?: string;
          words?: string;
        };
        Relationships: [
          {
            foreignKeyName: "own_items_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          credits: number | null;
          amount_cents: number;
          applied_at: string | null;
          created_at: string;
          error: string;
          id: string;
          kind: string;
          paid_at: string | null;
          status: string;
          stripe_payment_intent: string | null;
          stripe_session_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          credits?: number | null;
          amount_cents: number;
          applied_at?: string | null;
          created_at?: string;
          error?: string;
          id?: string;
          kind: string;
          paid_at?: string | null;
          status?: string;
          stripe_payment_intent?: string | null;
          stripe_session_id?: string | null;
          user_id: string;
        };
        Update: {
          credits?: number | null;
          amount_cents?: number;
          applied_at?: string | null;
          created_at?: string;
          error?: string;
          id?: string;
          kind?: string;
          paid_at?: string | null;
          status?: string;
          stripe_payment_intent?: string | null;
          stripe_session_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          auto_topup_pack: string;
          last_seen_at: string | null;
          ai_stops_after_booking: boolean;
          assistant_name: string;
          auto_topup: boolean;
          buffer_minutes: number;
          call_forward_number: string;
          created_at: string;
          emergency_mobile: string;
          emergency_name: string;
          id: string;
          im_safe_on: boolean;
          notifications: NonNullable<Json>;
          notify_preview: string;
          personal_link: string;
          primary_mobile: string;
          setup_done_at: string | null;
          setup_step: number;
          signature_on: boolean;
          status: string;
          templates: NonNullable<Json>;
          tone_examples: NonNullable<Json>;
          tone_mode: string;
          tone_style: NonNullable<Json>;
          tour_done_at: string | null;
          weekly_hours: NonNullable<Json>;
          working_name: string;
          style_note: string;
          style_note_at: string | null;
          home_state: string | null;
          who_i_see: NonNullable<Json>;
          extras: NonNullable<Json>;
          ai_on: boolean;
          ai_switch_at: string | null;
          time_zone: string;
          home_city: string;
          assistant_pin_hash: string;
          welcome_sent_at: string | null;
          location_text: string;
          payid: string;
          payid_name: string;
          deposit_rules: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          auto_topup_pack?: string;
          last_seen_at?: string | null;
          ai_stops_after_booking?: boolean;
          assistant_name?: string;
          auto_topup?: boolean;
          buffer_minutes?: number;
          call_forward_number?: string;
          created_at?: string;
          emergency_mobile?: string;
          emergency_name?: string;
          id: string;
          im_safe_on?: boolean;
          notifications?: NonNullable<Json>;
          notify_preview?: string;
          personal_link?: string;
          primary_mobile?: string;
          setup_done_at?: string | null;
          setup_step?: number;
          signature_on?: boolean;
          status?: string;
          templates?: NonNullable<Json>;
          tone_examples?: NonNullable<Json>;
          tone_mode?: string;
          tone_style?: NonNullable<Json>;
          tour_done_at?: string | null;
          weekly_hours?: NonNullable<Json>;
          working_name?: string;
          style_note?: string;
          style_note_at?: string | null;
          home_state?: string | null;
          who_i_see?: NonNullable<Json>;
          extras?: NonNullable<Json>;
          ai_on?: boolean;
          ai_switch_at?: string | null;
          time_zone?: string;
          home_city?: string;
          assistant_pin_hash?: string;
          welcome_sent_at?: string | null;
          location_text?: string;
          payid?: string;
          payid_name?: string;
          deposit_rules?: NonNullable<Json>;
        };
        Update: {
          auto_topup_pack?: string;
          last_seen_at?: string | null;
          ai_stops_after_booking?: boolean;
          assistant_name?: string;
          auto_topup?: boolean;
          buffer_minutes?: number;
          call_forward_number?: string;
          created_at?: string;
          emergency_mobile?: string;
          emergency_name?: string;
          id?: string;
          im_safe_on?: boolean;
          notifications?: NonNullable<Json>;
          notify_preview?: string;
          personal_link?: string;
          primary_mobile?: string;
          setup_done_at?: string | null;
          setup_step?: number;
          signature_on?: boolean;
          status?: string;
          templates?: NonNullable<Json>;
          tone_examples?: NonNullable<Json>;
          tone_mode?: string;
          tone_style?: NonNullable<Json>;
          tour_done_at?: string | null;
          weekly_hours?: NonNullable<Json>;
          working_name?: string;
          style_note?: string;
          style_note_at?: string | null;
          home_state?: string | null;
          who_i_see?: NonNullable<Json>;
          extras?: NonNullable<Json>;
          ai_on?: boolean;
          ai_switch_at?: string | null;
          time_zone?: string;
          home_city?: string;
          assistant_pin_hash?: string;
          welcome_sent_at?: string | null;
          location_text?: string;
          payid?: string;
          payid_name?: string;
          deposit_rules?: NonNullable<Json>;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          last_sent_at: string | null;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          last_sent_at?: string | null;
          p256dh: string;
          user_id?: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          last_sent_at?: string | null;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      reply_feedback: {
        Row: {
          ai_text: string;
          client_text: string;
          created_at: string;
          her_text: string;
          id: string;
          message_id: string | null;
          user_id: string;
          verdict: string;
        };
        Insert: {
          ai_text?: string;
          client_text?: string;
          created_at?: string;
          her_text?: string;
          id?: string;
          message_id?: string | null;
          user_id?: string;
          verdict: string;
        };
        Update: {
          ai_text?: string;
          client_text?: string;
          created_at?: string;
          her_text?: string;
          id?: string;
          message_id?: string | null;
          user_id?: string;
          verdict?: string;
        };
        Relationships: [];
      };
      sales_leads: {
        Row: {
          ai_claimed_at: string | null;
          ai_due_at: string | null;
          ai_on: boolean;
          created_at: string;
          first_message: string;
          id: string;
          last_message_at: string | null;
          name: string;
          phone: string;
          queued_at: string | null;
          sent_at: string | null;
          source: string;
          status: string;
          unread: boolean;
          variant: string | null;
          video_clicked_at: string | null;
          video_sent_at: string | null;
          clicked_at: string | null;
          code: string | null;
          followed_up_at: string | null;
          paid_at: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_claimed_at?: string | null;
          ai_due_at?: string | null;
          ai_on?: boolean;
          created_at?: string;
          first_message?: string;
          id?: string;
          last_message_at?: string | null;
          name?: string;
          phone: string;
          queued_at?: string | null;
          sent_at?: string | null;
          source?: string;
          status?: string;
          unread?: boolean;
          variant?: string | null;
          video_clicked_at?: string | null;
          video_sent_at?: string | null;
          clicked_at?: string | null;
          code?: string | null;
          followed_up_at?: string | null;
          paid_at?: string | null;
          user_id?: string | null;
        };
        Update: {
          ai_claimed_at?: string | null;
          ai_due_at?: string | null;
          ai_on?: boolean;
          created_at?: string;
          first_message?: string;
          id?: string;
          last_message_at?: string | null;
          name?: string;
          phone?: string;
          queued_at?: string | null;
          sent_at?: string | null;
          source?: string;
          status?: string;
          unread?: boolean;
          variant?: string | null;
          video_clicked_at?: string | null;
          video_sent_at?: string | null;
          clicked_at?: string | null;
          code?: string | null;
          followed_up_at?: string | null;
          paid_at?: string | null;
          user_id?: string | null;
        };
        Relationships: [];
      };
      sales_messages: {
        Row: {
          author: string;
          body: string;
          created_at: string;
          delivery: string;
          direction: string;
          id: string;
          lead_id: string;
          ref: string | null;
        };
        ComputedFields: never;
        Insert: {
          author?: string;
          body: string;
          created_at?: string;
          delivery?: string;
          direction: string;
          id?: string;
          lead_id: string;
          ref?: string | null;
        };
        Update: {
          author?: string;
          body?: string;
          created_at?: string;
          delivery?: string;
          direction?: string;
          id?: string;
          lead_id?: string;
          ref?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "sales_messages_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "sales_leads";
            referencedColumns: ["id"];
          },
        ];
      };
      server_keys: {
        Row: {
          created_at: string;
          name: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          name: string;
          value: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          name?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      service_items: {
        Row: {
          created_at: string;
          extra_price_cents: number | null;
          id: string;
          item_key: string | null;
          kind: string;
          own_item_id: string | null;
          service_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          extra_price_cents?: number | null;
          id?: string;
          item_key?: string | null;
          kind: string;
          own_item_id?: string | null;
          service_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          extra_price_cents?: number | null;
          id?: string;
          item_key?: string | null;
          kind?: string;
          own_item_id?: string | null;
          service_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_items_own_item_id_fkey";
            columns: ["own_item_id"];
            isOneToOne: false;
            referencedRelation: "own_items";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_items_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_items_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      service_lengths: {
        Row: {
          created_at: string;
          id: string;
          incall_price_cents: number | null;
          minutes: number;
          outcall_price_cents: number | null;
          service_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          incall_price_cents?: number | null;
          minutes: number;
          outcall_price_cents?: number | null;
          service_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          incall_price_cents?: number | null;
          minutes?: number;
          outcall_price_cents?: number | null;
          service_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "service_lengths_service_id_fkey";
            columns: ["service_id"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "service_lengths_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      services: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          incall: boolean;
          name: string;
          outcall: boolean;
          user_id: string;
          copied_from: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          incall?: boolean;
          name: string;
          outcall?: boolean;
          user_id?: string;
          copied_from?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          incall?: boolean;
          name?: string;
          outcall?: boolean;
          user_id?: string;
          copied_from?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "services_copied_from_fkey";
            columns: ["copied_from"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "services_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      work_periods: {
        Row: {
          ai_description: string;
          created_at: string;
          end_date: string;
          id: string;
          location: string;
          start_date: string;
          user_id: string;
          state: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_description?: string;
          created_at?: string;
          end_date: string;
          id?: string;
          location: string;
          start_date: string;
          user_id?: string;
          state?: string | null;
        };
        Update: {
          ai_description?: string;
          created_at?: string;
          end_date?: string;
          id?: string;
          location?: string;
          start_date?: string;
          user_id?: string;
          state?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "work_periods_user_id_fkey";
            columns: ["user_id"];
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
      badge_count: { Args: { p_user?: string }; Returns: number };
      claim_onboard: {
        Args: { p_user: string; p_key: string; p_count_last: boolean };
        Returns: boolean;
      };
      referral_code_for: { Args: { p_user: string }; Returns: string };
      apply_payment: { Args: { p_intent: string; p_payment: string }; Returns: string };
      claim_number_order: { Args: { p_user: string }; Returns: string };
      claim_sales_reply: { Args: { p_lead: string }; Returns: boolean };
      claim_sales_send: { Args: never; Returns: string };
      new_lead_code: { Args: { p_phone: string }; Returns: string };
      refresh_sales_signups: { Args: never; Returns: undefined };
      claim_text_send: {
        Args: { p_credits: number; p_message: string; p_user: string };
        Returns: string;
      };
      mark_read: { Args: { p_client: string }; Returns: undefined };
      rating_counts: {
        Args: { p_user: string };
        Returns: {
          green: number;
          grey: number;
          orange: number;
          phone: string;
          red: number;
        }[];
      };
      network_stats: {
        Args: { p_user: string };
        Returns: {
          attended: number;
          bookings: number;
          no_shows: number;
          orange_ratings: number;
          phone: string;
          providers: number;
          ratings: number;
          red_providers: number;
        }[];
      };
      receive_text: {
        Args: {
          p_body: string;
          p_from: string;
          p_ref: string;
          p_stop: boolean;
          p_to: string;
        };
        Returns: string;
      };
      settle_text_send: {
        Args: {
          p_error: string;
          p_message: string;
          p_ok: boolean;
          p_supplier_id: string;
          p_user: string;
        };
        Returns: undefined;
      };
      unread_texts: {
        Args: never;
        Returns: { client_id: string; unread: number }[];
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
