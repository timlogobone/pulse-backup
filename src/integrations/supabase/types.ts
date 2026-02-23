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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      account_integrations: {
        Row: {
          account_id: string
          auto_sync_frequency: number | null
          created_at: string | null
          credentials: Json | null
          id: string
          incremental_sync_days: number | null
          initial_sync_complete: boolean | null
          last_backfill_date: string | null
          last_error: string | null
          last_sync_at: string | null
          provider: string
          settings: Json | null
          status: string | null
          sync_from_date: string | null
          sync_progress: Json | null
          updated_at: string | null
        }
        Insert: {
          account_id: string
          auto_sync_frequency?: number | null
          created_at?: string | null
          credentials?: Json | null
          id?: string
          incremental_sync_days?: number | null
          initial_sync_complete?: boolean | null
          last_backfill_date?: string | null
          last_error?: string | null
          last_sync_at?: string | null
          provider: string
          settings?: Json | null
          status?: string | null
          sync_from_date?: string | null
          sync_progress?: Json | null
          updated_at?: string | null
        }
        Update: {
          account_id?: string
          auto_sync_frequency?: number | null
          created_at?: string | null
          credentials?: Json | null
          id?: string
          incremental_sync_days?: number | null
          initial_sync_complete?: boolean | null
          last_backfill_date?: string | null
          last_error?: string | null
          last_sync_at?: string | null
          provider?: string
          settings?: Json | null
          status?: string | null
          sync_from_date?: string | null
          sync_progress?: Json | null
          updated_at?: string | null
        }
        Relationships: []
      }
      account_members: {
        Row: {
          account_id: string
          created_at: string | null
          id: string
          is_active: boolean | null
          permissions: Json | null
          role: Database["public"]["Enums"]["account_role"]
          user_id: string
        }
        Insert: {
          account_id: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          permissions?: Json | null
          role?: Database["public"]["Enums"]["account_role"]
          user_id: string
        }
        Update: {
          account_id?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          permissions?: Json | null
          role?: Database["public"]["Enums"]["account_role"]
          user_id?: string
        }
        Relationships: []
      }
      ads_spend_by_region: {
        Row: {
          account_id: string
          clicks: number | null
          conversion_value: number | null
          conversions: number | null
          created_at: string | null
          date: string
          id: string
          impressions: number | null
          provider: string
          reach: number | null
          region: string
          spend: number | null
        }
        Insert: {
          account_id: string
          clicks?: number | null
          conversion_value?: number | null
          conversions?: number | null
          created_at?: string | null
          date: string
          id?: string
          impressions?: number | null
          provider: string
          reach?: number | null
          region: string
          spend?: number | null
        }
        Update: {
          account_id?: string
          clicks?: number | null
          conversion_value?: number | null
          conversions?: number | null
          created_at?: string | null
          date?: string
          id?: string
          impressions?: number | null
          provider?: string
          reach?: number | null
          region?: string
          spend?: number | null
        }
        Relationships: []
      }
      ai_insights: {
        Row: {
          account_id: string
          created_at: string | null
          data: Json | null
          date: string
          id: string
          is_read: boolean | null
          message: string
          scope: string
          severity: number | null
          title: string
          type: string
        }
        Insert: {
          account_id: string
          created_at?: string | null
          data?: Json | null
          date: string
          id?: string
          is_read?: boolean | null
          message: string
          scope: string
          severity?: number | null
          title: string
          type: string
        }
        Update: {
          account_id?: string
          created_at?: string | null
          data?: Json | null
          date?: string
          id?: string
          is_read?: boolean | null
          message?: string
          scope?: string
          severity?: number | null
          title?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_insights_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      app_users: {
        Row: {
          auth_user_id: string
          avatar_url: string | null
          created_at: string | null
          email: string | null
          id: string
          name: string | null
        }
        Insert: {
          auth_user_id: string
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string | null
        }
        Update: {
          auth_user_id?: string
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          name?: string | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          actor_auth_user_id: string
          actor_email: string | null
          created_at: string | null
          id: string
          metadata: Json | null
          target_id: string | null
          target_type: string | null
        }
        Insert: {
          action: string
          actor_auth_user_id: string
          actor_email?: string | null
          created_at?: string | null
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          actor_auth_user_id?: string
          actor_email?: string | null
          created_at?: string | null
          id?: string
          metadata?: Json | null
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: []
      }
      campaign_budgets: {
        Row: {
          account_id: string
          budget: number | null
          created_at: string | null
          group_name: string
          id: string
          month: number
          platform: string
          sort_order: number | null
          updated_at: string | null
          year: number
        }
        Insert: {
          account_id: string
          budget?: number | null
          created_at?: string | null
          group_name?: string
          id?: string
          month: number
          platform: string
          sort_order?: number | null
          updated_at?: string | null
          year: number
        }
        Update: {
          account_id?: string
          budget?: number | null
          created_at?: string | null
          group_name?: string
          id?: string
          month?: number
          platform?: string
          sort_order?: number | null
          updated_at?: string | null
          year?: number
        }
        Relationships: []
      }
      channel_investment_allocation: {
        Row: {
          account_id: string
          created_at: string | null
          google_pct: number | null
          id: string
          meta_pct: number | null
          month: number
          tiktok_pct: number | null
          updated_at: string | null
          year: number
        }
        Insert: {
          account_id: string
          created_at?: string | null
          google_pct?: number | null
          id?: string
          meta_pct?: number | null
          month: number
          tiktok_pct?: number | null
          updated_at?: string | null
          year: number
        }
        Update: {
          account_id?: string
          created_at?: string | null
          google_pct?: number | null
          id?: string
          meta_pct?: number | null
          month?: number
          tiktok_pct?: number | null
          updated_at?: string | null
          year?: number
        }
        Relationships: []
      }
      customer_cohort_summary: {
        Row: {
          account_id: string
          acquired_customers: number
          cohort_aov: number
          cohort_month: string
          cohort_revenue: number
          created_at: string
          id: string
          repurchase_30d_count: number
          repurchase_30d_rate: number | null
          repurchase_60d_count: number
          repurchase_60d_rate: number | null
          repurchase_90d_count: number
          repurchase_90d_rate: number | null
          updated_at: string
        }
        Insert: {
          account_id: string
          acquired_customers?: number
          cohort_aov?: number
          cohort_month: string
          cohort_revenue?: number
          created_at?: string
          id?: string
          repurchase_30d_count?: number
          repurchase_30d_rate?: number | null
          repurchase_60d_count?: number
          repurchase_60d_rate?: number | null
          repurchase_90d_count?: number
          repurchase_90d_rate?: number | null
          updated_at?: string
        }
        Update: {
          account_id?: string
          acquired_customers?: number
          cohort_aov?: number
          cohort_month?: string
          cohort_revenue?: number
          created_at?: string
          id?: string
          repurchase_30d_count?: number
          repurchase_30d_rate?: number | null
          repurchase_60d_count?: number
          repurchase_60d_rate?: number | null
          repurchase_90d_count?: number
          repurchase_90d_rate?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_cohort_summary_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_rfv_summary: {
        Row: {
          account_id: string
          avg_ticket: number
          city: string | null
          cluster: string
          created_at: string
          customer_email: string
          customer_name: string | null
          days_since_last_order: number
          f_score: number
          first_order_date: string
          id: string
          last_order_date: string
          r_score: number
          rfv_score: string | null
          state: string | null
          time_to_2nd_order: number | null
          time_to_3rd_order: number | null
          time_to_4th_order: number | null
          total_orders: number
          total_revenue: number
          updated_at: string
          v_score: number
        }
        Insert: {
          account_id: string
          avg_ticket?: number
          city?: string | null
          cluster?: string
          created_at?: string
          customer_email: string
          customer_name?: string | null
          days_since_last_order?: number
          f_score?: number
          first_order_date: string
          id?: string
          last_order_date: string
          r_score?: number
          rfv_score?: string | null
          state?: string | null
          time_to_2nd_order?: number | null
          time_to_3rd_order?: number | null
          time_to_4th_order?: number | null
          total_orders?: number
          total_revenue?: number
          updated_at?: string
          v_score?: number
        }
        Update: {
          account_id?: string
          avg_ticket?: number
          city?: string | null
          cluster?: string
          created_at?: string
          customer_email?: string
          customer_name?: string | null
          days_since_last_order?: number
          f_score?: number
          first_order_date?: string
          id?: string
          last_order_date?: string
          r_score?: number
          rfv_score?: string | null
          state?: string | null
          time_to_2nd_order?: number | null
          time_to_3rd_order?: number | null
          time_to_4th_order?: number | null
          total_orders?: number
          total_revenue?: number
          updated_at?: string
          v_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "customer_rfv_summary_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      ecommerce_accounts: {
        Row: {
          created_at: string | null
          currency: string | null
          id: string
          is_active: boolean | null
          logo_url: string | null
          name: string
          org_id: string
          platform: string | null
          segment: string | null
          timezone: string | null
        }
        Insert: {
          created_at?: string | null
          currency?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name: string
          org_id: string
          platform?: string | null
          segment?: string | null
          timezone?: string | null
        }
        Update: {
          created_at?: string | null
          currency?: string | null
          id?: string
          is_active?: boolean | null
          logo_url?: string | null
          name?: string
          org_id?: string
          platform?: string | null
          segment?: string | null
          timezone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ecommerce_accounts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ecommerce_orders: {
        Row: {
          account_id: string
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          discount: number | null
          external_id: string
          id: string
          is_paid: boolean | null
          order_date: string
          order_number: string | null
          provider: string | null
          raw_data: Json | null
          shipping: number | null
          status: string
          status_raw: string | null
          subtotal: number | null
          total: number | null
          updated_at: string | null
        }
        Insert: {
          account_id: string
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          discount?: number | null
          external_id: string
          id?: string
          is_paid?: boolean | null
          order_date: string
          order_number?: string | null
          provider?: string | null
          raw_data?: Json | null
          shipping?: number | null
          status?: string
          status_raw?: string | null
          subtotal?: number | null
          total?: number | null
          updated_at?: string | null
        }
        Update: {
          account_id?: string
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          discount?: number | null
          external_id?: string
          id?: string
          is_paid?: boolean | null
          order_date?: string
          order_number?: string | null
          provider?: string | null
          raw_data?: Json | null
          shipping?: number | null
          status?: string
          status_raw?: string | null
          subtotal?: number | null
          total?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          applies_to: string
          category: string
          created_at: string | null
          description: string | null
          id: string
          is_enabled: boolean
          key: string
          label: string
          updated_at: string | null
        }
        Insert: {
          applies_to?: string
          category?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          key: string
          label: string
          updated_at?: string | null
        }
        Update: {
          applies_to?: string
          category?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean
          key?: string
          label?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      invitations: {
        Row: {
          account_roles: Json | null
          created_at: string | null
          email: string | null
          expires_at: string | null
          id: string
          invite_scope: Database["public"]["Enums"]["invite_scope"]
          invite_status: Database["public"]["Enums"]["invitation_status"] | null
          invited_by: string | null
          max_uses: number | null
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          target_account_id: string | null
          token: string | null
          uses_count: number | null
        }
        Insert: {
          account_roles?: Json | null
          created_at?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          invite_scope?: Database["public"]["Enums"]["invite_scope"]
          invite_status?:
            | Database["public"]["Enums"]["invitation_status"]
            | null
          invited_by?: string | null
          max_uses?: number | null
          org_id: string
          role?: Database["public"]["Enums"]["org_role"]
          target_account_id?: string | null
          token?: string | null
          uses_count?: number | null
        }
        Update: {
          account_roles?: Json | null
          created_at?: string | null
          email?: string | null
          expires_at?: string | null
          id?: string
          invite_scope?: Database["public"]["Enums"]["invite_scope"]
          invite_status?:
            | Database["public"]["Enums"]["invitation_status"]
            | null
          invited_by?: string | null
          max_uses?: number | null
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          target_account_id?: string | null
          token?: string | null
          uses_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invitations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_target_account_id_fkey"
            columns: ["target_account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_daily: {
        Row: {
          account_id: string
          add_to_cart: number | null
          alcance: number | null
          approval_rate: number | null
          avg_session_duration: number | null
          bounce_rate: number | null
          clicks_google: number | null
          conv_rate: number | null
          conversoes_google: number | null
          conversoes_meta: number | null
          cps: number | null
          created_at: string | null
          ctr: number | null
          date: string
          discount_amount: number | null
          id: string
          impressions_google: number | null
          initiate_checkout: number | null
          new_users: number | null
          orders_approved: number | null
          orders_captured: number | null
          orders_invoiced: number | null
          orders_paid: number | null
          orders_with_coupon: number | null
          products_count: number | null
          purchase: number | null
          revenue: number | null
          revenue_captured: number | null
          revenue_products: number | null
          revenue_products_captured: number | null
          roas: number | null
          sessions: number | null
          sessions_direct: number | null
          sessions_email: number | null
          sessions_facebook: number | null
          sessions_google: number | null
          sessions_organic: number | null
          sessions_social: number | null
          sessions_tiktok: number | null
          sessions_whatsapp: number | null
          shipping_cost: number | null
          spend: number | null
          spend_facebook: number | null
          spend_google: number | null
          spend_tiktok: number | null
          ticket: number | null
          users: number | null
          users_add_to_cart: number | null
          users_begin_checkout: number | null
          users_view_item: number | null
          view_page: number | null
        }
        Insert: {
          account_id: string
          add_to_cart?: number | null
          alcance?: number | null
          approval_rate?: number | null
          avg_session_duration?: number | null
          bounce_rate?: number | null
          clicks_google?: number | null
          conv_rate?: number | null
          conversoes_google?: number | null
          conversoes_meta?: number | null
          cps?: number | null
          created_at?: string | null
          ctr?: number | null
          date: string
          discount_amount?: number | null
          id?: string
          impressions_google?: number | null
          initiate_checkout?: number | null
          new_users?: number | null
          orders_approved?: number | null
          orders_captured?: number | null
          orders_invoiced?: number | null
          orders_paid?: number | null
          orders_with_coupon?: number | null
          products_count?: number | null
          purchase?: number | null
          revenue?: number | null
          revenue_captured?: number | null
          revenue_products?: number | null
          revenue_products_captured?: number | null
          roas?: number | null
          sessions?: number | null
          sessions_direct?: number | null
          sessions_email?: number | null
          sessions_facebook?: number | null
          sessions_google?: number | null
          sessions_organic?: number | null
          sessions_social?: number | null
          sessions_tiktok?: number | null
          sessions_whatsapp?: number | null
          shipping_cost?: number | null
          spend?: number | null
          spend_facebook?: number | null
          spend_google?: number | null
          spend_tiktok?: number | null
          ticket?: number | null
          users?: number | null
          users_add_to_cart?: number | null
          users_begin_checkout?: number | null
          users_view_item?: number | null
          view_page?: number | null
        }
        Update: {
          account_id?: string
          add_to_cart?: number | null
          alcance?: number | null
          approval_rate?: number | null
          avg_session_duration?: number | null
          bounce_rate?: number | null
          clicks_google?: number | null
          conv_rate?: number | null
          conversoes_google?: number | null
          conversoes_meta?: number | null
          cps?: number | null
          created_at?: string | null
          ctr?: number | null
          date?: string
          discount_amount?: number | null
          id?: string
          impressions_google?: number | null
          initiate_checkout?: number | null
          new_users?: number | null
          orders_approved?: number | null
          orders_captured?: number | null
          orders_invoiced?: number | null
          orders_paid?: number | null
          orders_with_coupon?: number | null
          products_count?: number | null
          purchase?: number | null
          revenue?: number | null
          revenue_captured?: number | null
          revenue_products?: number | null
          revenue_products_captured?: number | null
          roas?: number | null
          sessions?: number | null
          sessions_direct?: number | null
          sessions_email?: number | null
          sessions_facebook?: number | null
          sessions_google?: number | null
          sessions_organic?: number | null
          sessions_social?: number | null
          sessions_tiktok?: number | null
          sessions_whatsapp?: number | null
          shipping_cost?: number | null
          spend?: number | null
          spend_facebook?: number | null
          spend_google?: number | null
          spend_tiktok?: number | null
          ticket?: number | null
          users?: number | null
          users_add_to_cart?: number | null
          users_begin_checkout?: number | null
          users_view_item?: number | null
          view_page?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kpi_daily_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_daily_by_product: {
        Row: {
          account_id: string
          add_to_cart: number | null
          begin_checkout: number | null
          created_at: string | null
          date: string
          id: string
          item_category: string | null
          item_id: string
          item_name: string | null
          purchase: number | null
          revenue: number | null
          view_item: number | null
        }
        Insert: {
          account_id: string
          add_to_cart?: number | null
          begin_checkout?: number | null
          created_at?: string | null
          date: string
          id?: string
          item_category?: string | null
          item_id: string
          item_name?: string | null
          purchase?: number | null
          revenue?: number | null
          view_item?: number | null
        }
        Update: {
          account_id?: string
          add_to_cart?: number | null
          begin_checkout?: number | null
          created_at?: string | null
          date?: string
          id?: string
          item_category?: string | null
          item_id?: string
          item_name?: string | null
          purchase?: number | null
          revenue?: number | null
          view_item?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kpi_daily_by_product_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_daily_by_region: {
        Row: {
          account_id: string
          add_to_cart: number | null
          country: string | null
          created_at: string | null
          date: string
          id: string
          initiate_checkout: number | null
          new_users: number | null
          page_views: number | null
          region: string
          sessions: number | null
          users: number | null
        }
        Insert: {
          account_id: string
          add_to_cart?: number | null
          country?: string | null
          created_at?: string | null
          date: string
          id?: string
          initiate_checkout?: number | null
          new_users?: number | null
          page_views?: number | null
          region: string
          sessions?: number | null
          users?: number | null
        }
        Update: {
          account_id?: string
          add_to_cart?: number | null
          country?: string | null
          created_at?: string | null
          date?: string
          id?: string
          initiate_checkout?: number | null
          new_users?: number | null
          page_views?: number | null
          region?: string
          sessions?: number | null
          users?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kpi_daily_by_region_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      kpi_monthly_manual: {
        Row: {
          account_id: string
          created_at: string | null
          id: string
          month: number
          notes: string | null
          orders_pending: number | null
          retention_rate: number | null
          revenue_pending: number | null
          updated_at: string | null
          year: number
        }
        Insert: {
          account_id: string
          created_at?: string | null
          id?: string
          month: number
          notes?: string | null
          orders_pending?: number | null
          retention_rate?: number | null
          revenue_pending?: number | null
          updated_at?: string | null
          year: number
        }
        Update: {
          account_id?: string
          created_at?: string | null
          id?: string
          month?: number
          notes?: string | null
          orders_pending?: number | null
          retention_rate?: number | null
          revenue_pending?: number | null
          updated_at?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "kpi_monthly_manual_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_ad_insights: {
        Row: {
          account_id: string
          ad_id: string
          ad_name: string | null
          adset_id: string | null
          adset_name: string | null
          campaign_id: string | null
          campaign_name: string | null
          clicks: number | null
          created_at: string
          date: string
          effective_status: string | null
          format: string | null
          id: string
          image_url: string | null
          impressions: number | null
          landing_page_views: number | null
          link_clicks: number | null
          purchases: number | null
          reach: number | null
          revenue: number | null
          spend: number | null
          template_tag: string | null
          thruplays: number | null
          thumbnail_url: string | null
          video_plays: number | null
          video_plays_3s: number | null
          video_source_url: string | null
        }
        Insert: {
          account_id: string
          ad_id: string
          ad_name?: string | null
          adset_id?: string | null
          adset_name?: string | null
          campaign_id?: string | null
          campaign_name?: string | null
          clicks?: number | null
          created_at?: string
          date: string
          effective_status?: string | null
          format?: string | null
          id?: string
          image_url?: string | null
          impressions?: number | null
          landing_page_views?: number | null
          link_clicks?: number | null
          purchases?: number | null
          reach?: number | null
          revenue?: number | null
          spend?: number | null
          template_tag?: string | null
          thruplays?: number | null
          thumbnail_url?: string | null
          video_plays?: number | null
          video_plays_3s?: number | null
          video_source_url?: string | null
        }
        Update: {
          account_id?: string
          ad_id?: string
          ad_name?: string | null
          adset_id?: string | null
          adset_name?: string | null
          campaign_id?: string | null
          campaign_name?: string | null
          clicks?: number | null
          created_at?: string
          date?: string
          effective_status?: string | null
          format?: string | null
          id?: string
          image_url?: string | null
          impressions?: number | null
          landing_page_views?: number | null
          link_clicks?: number | null
          purchases?: number | null
          reach?: number | null
          revenue?: number | null
          spend?: number | null
          template_tag?: string | null
          thruplays?: number | null
          thumbnail_url?: string | null
          video_plays?: number | null
          video_plays_3s?: number | null
          video_source_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meta_ad_insights_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      org_members: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          org_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          org_id: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          org_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "org_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      org_requests: {
        Row: {
          created_at: string | null
          id: string
          message: string | null
          org_name: string | null
          requester_auth_user_id: string
          segment: string | null
          status: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          message?: string | null
          org_name?: string | null
          requester_auth_user_id: string
          segment?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string | null
          org_name?: string | null
          requester_auth_user_id?: string
          segment?: string | null
          status?: string | null
        }
        Relationships: []
      }
      org_usage: {
        Row: {
          account_members_count: number
          active_accounts: number
          created_at: string | null
          id: string
          month: number
          org_id: string
          org_members_count: number
          total_seats: number
          updated_at: string | null
          year: number
        }
        Insert: {
          account_members_count?: number
          active_accounts?: number
          created_at?: string | null
          id?: string
          month: number
          org_id: string
          org_members_count?: number
          total_seats?: number
          updated_at?: string | null
          year: number
        }
        Update: {
          account_members_count?: number
          active_accounts?: number
          created_at?: string | null
          id?: string
          month?: number
          org_id?: string
          org_members_count?: number
          total_seats?: number
          updated_at?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "org_usage_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string | null
          id: string
          is_active: boolean | null
          name: string
          org_type: Database["public"]["Enums"]["org_type"]
          owner_auth_user_id: string | null
          plan_id: string | null
          slug: string | null
          status: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          org_type?: Database["public"]["Enums"]["org_type"]
          owner_auth_user_id?: string | null
          plan_id?: string | null
          slug?: string | null
          status?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          org_type?: Database["public"]["Enums"]["org_type"]
          owner_auth_user_id?: string | null
          plan_id?: string | null
          slug?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizations_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_fee_rules: {
        Row: {
          absorption_mode:
            | Database["public"]["Enums"]["fee_absorption_mode"]
            | null
          account_id: string
          base_percent: number | null
          created_at: string | null
          customer_surcharge_percent: number | null
          fixed_fee_cents: number | null
          gateway: string | null
          hybrid_rule_json: Json | null
          id: string
          installments_percent_json: Json | null
          is_active: boolean | null
          payment_method: string
          updated_at: string | null
        }
        Insert: {
          absorption_mode?:
            | Database["public"]["Enums"]["fee_absorption_mode"]
            | null
          account_id: string
          base_percent?: number | null
          created_at?: string | null
          customer_surcharge_percent?: number | null
          fixed_fee_cents?: number | null
          gateway?: string | null
          hybrid_rule_json?: Json | null
          id?: string
          installments_percent_json?: Json | null
          is_active?: boolean | null
          payment_method: string
          updated_at?: string | null
        }
        Update: {
          absorption_mode?:
            | Database["public"]["Enums"]["fee_absorption_mode"]
            | null
          account_id?: string
          base_percent?: number | null
          created_at?: string | null
          customer_surcharge_percent?: number | null
          fixed_fee_cents?: number | null
          gateway?: string | null
          hybrid_rule_json?: Json | null
          id?: string
          installments_percent_json?: Json | null
          is_active?: boolean | null
          payment_method?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      plan_drivers: {
        Row: {
          account_id: string
          approval_rate: number | null
          avg_ticket: number | null
          conversion_rate: number | null
          cps_media: number | null
          created_at: string | null
          id: string
          retention_rate: number | null
          year: number
        }
        Insert: {
          account_id: string
          approval_rate?: number | null
          avg_ticket?: number | null
          conversion_rate?: number | null
          cps_media?: number | null
          created_at?: string | null
          id?: string
          retention_rate?: number | null
          year: number
        }
        Update: {
          account_id?: string
          approval_rate?: number | null
          avg_ticket?: number | null
          conversion_rate?: number | null
          cps_media?: number | null
          created_at?: string | null
          id?: string
          retention_rate?: number | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_drivers_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_month_drivers: {
        Row: {
          account_id: string
          approval_rate: number | null
          conv_rate: number | null
          cps_media: number | null
          created_at: string | null
          id: string
          month: number
          retention_rate: number | null
          sessions_organic: number | null
          spend_grupos: number | null
          spend_impulso: number | null
          spend_media: number | null
          ticket: number | null
          year: number
        }
        Insert: {
          account_id: string
          approval_rate?: number | null
          conv_rate?: number | null
          cps_media?: number | null
          created_at?: string | null
          id?: string
          month: number
          retention_rate?: number | null
          sessions_organic?: number | null
          spend_grupos?: number | null
          spend_impulso?: number | null
          spend_media?: number | null
          ticket?: number | null
          year: number
        }
        Update: {
          account_id?: string
          approval_rate?: number | null
          conv_rate?: number | null
          cps_media?: number | null
          created_at?: string | null
          id?: string
          month?: number
          retention_rate?: number | null
          sessions_organic?: number | null
          spend_grupos?: number | null
          spend_impulso?: number | null
          spend_media?: number | null
          ticket?: number | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_month_drivers_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_month_targets: {
        Row: {
          account_id: string
          created_at: string | null
          id: string
          month: number
          target_orders: number | null
          target_revenue: number
          target_sessions: number | null
          target_spend: number
          year: number
        }
        Insert: {
          account_id: string
          created_at?: string | null
          id?: string
          month: number
          target_orders?: number | null
          target_revenue?: number
          target_sessions?: number | null
          target_spend?: number
          year: number
        }
        Update: {
          account_id?: string
          created_at?: string | null
          id?: string
          month?: number
          target_orders?: number | null
          target_revenue?: number
          target_sessions?: number | null
          target_spend?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "plan_month_targets_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      plans: {
        Row: {
          created_at: string | null
          features: Json | null
          id: string
          is_active: boolean | null
          limits: Json | null
          name: string
          price_monthly: number | null
        }
        Insert: {
          created_at?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          name: string
          price_monthly?: number | null
        }
        Update: {
          created_at?: string | null
          features?: Json | null
          id?: string
          is_active?: boolean | null
          limits?: Json | null
          name?: string
          price_monthly?: number | null
        }
        Relationships: []
      }
      projection_scenarios: {
        Row: {
          account_id: string
          created_at: string | null
          created_by: string | null
          id: string
          inputs: Json
          name: string
          outputs: Json
        }
        Insert: {
          account_id: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          inputs?: Json
          name: string
          outputs?: Json
        }
        Update: {
          account_id?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          inputs?: Json
          name?: string
          outputs?: Json
        }
        Relationships: [
          {
            foreignKeyName: "projection_scenarios_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projection_scenarios_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      social_instagram_daily: {
        Row: {
          account_id: string
          avg_comments: number | null
          avg_likes: number | null
          created_at: string | null
          date: string
          id: string
          impressions: number | null
          lost_followers: number | null
          new_followers: number | null
          reach: number | null
          total_followers: number | null
          total_interactions: number | null
        }
        Insert: {
          account_id: string
          avg_comments?: number | null
          avg_likes?: number | null
          created_at?: string | null
          date: string
          id?: string
          impressions?: number | null
          lost_followers?: number | null
          new_followers?: number | null
          reach?: number | null
          total_followers?: number | null
          total_interactions?: number | null
        }
        Update: {
          account_id?: string
          avg_comments?: number | null
          avg_likes?: number | null
          created_at?: string | null
          date?: string
          id?: string
          impressions?: number | null
          lost_followers?: number | null
          new_followers?: number | null
          reach?: number | null
          total_followers?: number | null
          total_interactions?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "social_instagram_daily_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_instagram_monthly: {
        Row: {
          account_id: string
          avg_comments: number | null
          avg_comments_daily: number | null
          avg_likes: number | null
          avg_likes_daily: number | null
          boost_spend: number | null
          created_at: string
          id: string
          impressions: number | null
          interactions_followers: number | null
          interactions_non_followers: number | null
          link_clicks: number | null
          lost_followers: number | null
          month: number
          new_followers: number | null
          notes: string | null
          profile_visits: number | null
          reach: number | null
          reach_followers: number | null
          reach_non_followers: number | null
          total_followers: number | null
          total_interactions: number | null
          updated_at: string
          year: number
        }
        Insert: {
          account_id: string
          avg_comments?: number | null
          avg_comments_daily?: number | null
          avg_likes?: number | null
          avg_likes_daily?: number | null
          boost_spend?: number | null
          created_at?: string
          id?: string
          impressions?: number | null
          interactions_followers?: number | null
          interactions_non_followers?: number | null
          link_clicks?: number | null
          lost_followers?: number | null
          month: number
          new_followers?: number | null
          notes?: string | null
          profile_visits?: number | null
          reach?: number | null
          reach_followers?: number | null
          reach_non_followers?: number | null
          total_followers?: number | null
          total_interactions?: number | null
          updated_at?: string
          year: number
        }
        Update: {
          account_id?: string
          avg_comments?: number | null
          avg_comments_daily?: number | null
          avg_likes?: number | null
          avg_likes_daily?: number | null
          boost_spend?: number | null
          created_at?: string
          id?: string
          impressions?: number | null
          interactions_followers?: number | null
          interactions_non_followers?: number | null
          link_clicks?: number | null
          lost_followers?: number | null
          month?: number
          new_followers?: number | null
          notes?: string | null
          profile_visits?: number | null
          reach?: number | null
          reach_followers?: number | null
          reach_non_followers?: number | null
          total_followers?: number | null
          total_interactions?: number | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "social_instagram_monthly_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          canceled_at: string | null
          id: string
          org_id: string
          plan_id: string | null
          renew_at: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["subscription_status"] | null
        }
        Insert: {
          canceled_at?: string | null
          id?: string
          org_id: string
          plan_id?: string | null
          renew_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
        }
        Update: {
          canceled_at?: string | null
          id?: string
          org_id?: string
          plan_id?: string | null
          renew_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["subscription_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plans"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_logs: {
        Row: {
          account_id: string
          created_at: string | null
          date_range: Json | null
          duration_ms: number | null
          error_message: string | null
          id: string
          provider: string
          records_synced: number | null
          status: string
          triggered_by: string | null
        }
        Insert: {
          account_id: string
          created_at?: string | null
          date_range?: Json | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          provider: string
          records_synced?: number | null
          status: string
          triggered_by?: string | null
        }
        Update: {
          account_id?: string
          created_at?: string | null
          date_range?: Json | null
          duration_ms?: number | null
          error_message?: string | null
          id?: string
          provider?: string
          records_synced?: number | null
          status?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      sync_queue: {
        Row: {
          account_id: string
          attempts: number | null
          completed_at: string | null
          created_at: string | null
          date_from: string
          date_to: string
          error_message: string | null
          id: string
          priority: number | null
          provider: string
          started_at: string | null
          status: string
        }
        Insert: {
          account_id: string
          attempts?: number | null
          completed_at?: string | null
          created_at?: string | null
          date_from: string
          date_to: string
          error_message?: string | null
          id?: string
          priority?: number | null
          provider?: string
          started_at?: string | null
          status?: string
        }
        Update: {
          account_id?: string
          attempts?: number | null
          completed_at?: string | null
          created_at?: string | null
          date_from?: string
          date_to?: string
          error_message?: string | null
          id?: string
          priority?: number | null
          provider?: string
          started_at?: string | null
          status?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          account_id: string
          created_at: string | null
          created_by: string | null
          description: string | null
          due_date: string | null
          ice_score: number | null
          id: string
          status: string | null
          title: string
        }
        Insert: {
          account_id: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          ice_score?: number | null
          id?: string
          status?: string | null
          title: string
        }
        Update: {
          account_id?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          ice_score?: number | null
          id?: string
          status?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_access: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          auth_user_id: string
          created_at: string | null
          id: string
          impersonated_at: string | null
          impersonated_by: string | null
          notes: string | null
          signup_source: string | null
          status: Database["public"]["Enums"]["access_status"]
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          auth_user_id: string
          created_at?: string | null
          id?: string
          impersonated_at?: string | null
          impersonated_by?: string | null
          notes?: string | null
          signup_source?: string | null
          status?: Database["public"]["Enums"]["access_status"]
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          auth_user_id?: string
          created_at?: string | null
          id?: string
          impersonated_at?: string | null
          impersonated_by?: string | null
          notes?: string | null
          signup_source?: string | null
          status?: Database["public"]["Enums"]["access_status"]
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_saved_filters: {
        Row: {
          account_id: string
          created_at: string
          filter_key: string
          id: string
          name: string
          rules: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          account_id: string
          created_at?: string
          filter_key: string
          id?: string
          name: string
          rules?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          filter_key?: string
          id?: string
          name?: string
          rules?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_saved_filters_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_saved_filters_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "app_users"
            referencedColumns: ["id"]
          },
        ]
      }
      utm_channel_mappings: {
        Row: {
          account_id: string
          category: string | null
          channel: string
          created_at: string | null
          id: string
          is_active: boolean | null
          match_type: string | null
          priority: number | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          account_id: string
          category?: string | null
          channel: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          match_type?: string | null
          priority?: number | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          account_id?: string
          category?: string | null
          channel?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          match_type?: string | null
          priority?: number | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      utm_discovered: {
        Row: {
          account_id: string
          assigned_channel: string | null
          created_at: string | null
          first_seen_at: string | null
          id: string
          last_seen_at: string | null
          sessions_count: number | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          account_id: string
          assigned_channel?: string | null
          created_at?: string | null
          first_seen_at?: string | null
          id?: string
          last_seen_at?: string | null
          sessions_count?: number | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          account_id?: string
          assigned_channel?: string | null
          created_at?: string | null
          first_seen_at?: string | null
          id?: string
          last_seen_at?: string | null
          sessions_count?: number | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "utm_discovered_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_share_model: {
        Row: {
          account_id: string
          created_at: string | null
          id: string
          method: string | null
          months_included: number | null
          w1_share: number | null
          w2_share: number | null
          w3_share: number | null
          w4_share: number | null
          window_months: number
          year: number
        }
        Insert: {
          account_id: string
          created_at?: string | null
          id?: string
          method?: string | null
          months_included?: number | null
          w1_share?: number | null
          w2_share?: number | null
          w3_share?: number | null
          w4_share?: number | null
          window_months?: number
          year: number
        }
        Update: {
          account_id?: string
          created_at?: string | null
          id?: string
          method?: string | null
          months_included?: number | null
          w1_share?: number | null
          w2_share?: number | null
          w3_share?: number | null
          w4_share?: number | null
          window_months?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_share_model_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      monthly_kpi_summary: {
        Row: {
          account_id: string | null
          approval_rate: number | null
          avg_ticket: number | null
          conv_rate: number | null
          cps: number | null
          cps_media: number | null
          days_with_data: number | null
          last_day_with_data: number | null
          month: number | null
          orders_approved: number | null
          orders_captured: number | null
          orders_paid: number | null
          revenue: number | null
          revenue_captured: number | null
          roas: number | null
          sessions: number | null
          sessions_media: number | null
          sessions_organic: number | null
          spend: number | null
          year: number | null
        }
        Relationships: [
          {
            foreignKeyName: "kpi_daily_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "ecommerce_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_invitation: { Args: { invite_token: string }; Returns: Json }
      approve_organization: { Args: { org_id: string }; Returns: Json }
      approve_user: { Args: { target_auth_user_id: string }; Returns: Json }
      block_user: { Args: { target_auth_user_id: string }; Returns: Json }
      can_access_account: { Args: { _account_id: string }; Returns: boolean }
      can_view_account: { Args: { _account_id: string }; Returns: boolean }
      check_slug_availability: { Args: { desired_slug: string }; Returns: Json }
      clean_old_creative_insights: { Args: never; Returns: undefined }
      complete_sync_job: {
        Args: { _error?: string; _job_id: string; _success: boolean }
        Returns: undefined
      }
      create_account_invite: {
        Args: {
          _account_id: string
          _email?: string
          _max_uses?: number
          _permissions?: Json
          _role?: Database["public"]["Enums"]["account_role"]
        }
        Returns: Json
      }
      create_ecommerce_account: {
        Args: {
          _currency?: string
          _name: string
          _org_id: string
          _platform?: string
          _segment?: string
          _timezone?: string
        }
        Returns: Json
      }
      create_org_invite: {
        Args: {
          _account_roles?: Json
          _email?: string
          _max_uses?: number
          _org_id: string
          _role?: Database["public"]["Enums"]["org_role"]
        }
        Returns: Json
      }
      create_organization:
        | { Args: { custom_slug?: string; org_name: string }; Returns: Json }
        | {
            Args: {
              custom_slug?: string
              org_name: string
              p_org_type?: Database["public"]["Enums"]["org_type"]
            }
            Returns: Json
          }
      delete_account: { Args: { _account_id: string }; Returns: Json }
      delete_organization: { Args: { _org_id: string }; Returns: Json }
      generate_unique_slug: { Args: { org_name: string }; Returns: string }
      get_account_permissions: { Args: { _account_id: string }; Returns: Json }
      get_account_role: {
        Args: { _account_id: string }
        Returns: Database["public"]["Enums"]["account_role"]
      }
      get_app_user_id: { Args: never; Returns: string }
      get_invitation_info: { Args: { invite_token: string }; Returns: Json }
      get_next_sync_job: {
        Args: never
        Returns: {
          account_id: string
          date_from: string
          date_to: string
          id: string
          provider: string
        }[]
      }
      get_org_role: {
        Args: { _org_id: string }
        Returns: Database["public"]["Enums"]["org_role"]
      }
      get_org_type: {
        Args: { _org_id: string }
        Returns: Database["public"]["Enums"]["org_type"]
      }
      get_pending_invites_for_email: {
        Args: { user_email: string }
        Returns: {
          invite_scope: Database["public"]["Enums"]["invite_scope"]
          org_name: string
          token: string
        }[]
      }
      get_product_views_aggregated: {
        Args: { p_account_id: string; p_date_from: string; p_date_to: string }
        Returns: {
          item_name: string
          total_views: number
        }[]
      }
      get_shipping_analysis: {
        Args: { _account_id: string; _end_date: string; _start_date: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_account_member: { Args: { _account_id: string }; Returns: boolean }
      is_approved: { Args: never; Returns: boolean }
      is_org_admin: { Args: { _org_id: string }; Returns: boolean }
      is_org_member: { Args: { _org_id: string }; Returns: boolean }
      is_superadmin: { Args: never; Returns: boolean }
      normalize_slug: { Args: { input_text: string }; Returns: string }
      refresh_customer_cohort_summary: {
        Args: { _account_id: string }
        Returns: Json
      }
      refresh_customer_rfv_summary: {
        Args: { _account_id: string }
        Returns: Json
      }
      shares_org_with_viewer: {
        Args: { _app_user_id: string }
        Returns: boolean
      }
      superadmin_create_invite: {
        Args: {
          _account_roles?: Json
          _email: string
          _invite_scope?: Database["public"]["Enums"]["invite_scope"]
          _org_id: string
          _role?: Database["public"]["Enums"]["org_role"]
          _target_account_id?: string
        }
        Returns: Json
      }
      superadmin_create_organization: {
        Args: {
          _name: string
          _org_type?: Database["public"]["Enums"]["org_type"]
          _owner_email?: string
        }
        Returns: Json
      }
      superadmin_delete_account: {
        Args: { _account_id: string }
        Returns: Json
      }
      superadmin_delete_user: { Args: { _auth_user_id: string }; Returns: Json }
      suspend_organization: { Args: { org_id: string }; Returns: Json }
      update_org_usage: { Args: { _org_id: string }; Returns: undefined }
    }
    Enums: {
      access_status: "pending" | "approved" | "blocked"
      account_role: "account_admin" | "account_member" | "account_viewer"
      app_role: "superadmin" | "admin" | "moderator" | "user"
      fee_absorption_mode: "customer_pays" | "merchant_absorbs" | "hybrid"
      invitation_status: "pending" | "accepted" | "revoked" | "expired"
      invite_scope: "org" | "account"
      org_role: "org_owner" | "org_admin" | "org_member" | "org_viewer"
      org_type: "agency" | "brand"
      subscription_status: "trial" | "active" | "past_due" | "canceled"
      user_role: "owner" | "admin" | "member" | "viewer"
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
      access_status: ["pending", "approved", "blocked"],
      account_role: ["account_admin", "account_member", "account_viewer"],
      app_role: ["superadmin", "admin", "moderator", "user"],
      fee_absorption_mode: ["customer_pays", "merchant_absorbs", "hybrid"],
      invitation_status: ["pending", "accepted", "revoked", "expired"],
      invite_scope: ["org", "account"],
      org_role: ["org_owner", "org_admin", "org_member", "org_viewer"],
      org_type: ["agency", "brand"],
      subscription_status: ["trial", "active", "past_due", "canceled"],
      user_role: ["owner", "admin", "member", "viewer"],
    },
  },
} as const
