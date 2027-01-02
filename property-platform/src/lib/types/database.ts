// Hand-written to match supabase/migrations/0001_init.sql, shaped like the
// output of `npx supabase gen types typescript`. Once the project is linked
// to a real Supabase project, regenerate with:
//   npx supabase gen types typescript --project-id <id> > src/lib/types/database.ts

export type SubscriptionPlan = "basic" | "pro" | "unlimited";
export type ListingDealType = "rent" | "sale";
export type PropertyType =
  | "apartment" | "house" | "plot" | "office" | "shop"
  | "garage" | "parking_space" | "warehouse" | "industrial"
  | "room" | "auto_service" | "commercial_complex" | "salon";
export type ListingStatus = "active" | "inactive" | "expired" | "archived";
export type PredlozhenieStatus = "novo" | "prieto" | "otkazano" | "ottegleno";
export type ConstructionStage =
  | "planned"
  | "building"
  | "act14"
  | "act15"
  | "act16";

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      /** Виж 20270102130826_pokani_poemane.sql. Само service role. */
      pokani_poemane: Table<
        {
          token: string;
          listing_ids: string[];
          email: string | null;
          telefon: string | null;
          izpratena_ot: string;
          created_at: string;
          izticha_na: string;
          izpolzvana_na: string | null;
          izpolzvana_ot: string | null;
        },
        {
          token: string;
          listing_ids: string[];
          email?: string | null;
          telefon?: string | null;
          izpratena_ot: string;
          izticha_na?: string;
          izpolzvana_na?: string | null;
          izpolzvana_ot?: string | null;
        }
      >;
      /** Виж 20261231164555_predlozheniya_cena.sql. Пише се само през RPC. */
      predlozheniya_cena: Table<
        {
          id: string;
          listing_id: string;
          ot_user_id: string;
          sobstvenik_id: string;
          cena: number;
          zabelezhka: string | null;
          status: PredlozhenieStatus;
          created_at: string;
          otgovoreno_na: string | null;
        },
        never,
        // Само service role при поемане на внесена обява (actions/pokani.ts).
        { sobstvenik_id?: string }
      >;
      tarseniya: Table<
        {
          id: string;
          user_id: string;
          vid_sdelka: ListingDealType;
          vid_imot: PropertyType;
          city_id: string;
          kvartali: string[];
          budzhet_do: number | null;
          plosht_ot: number | null;
          stai_ot: number | null;
          iziskvaniya: string;
          status: "aktivno" | "zatvoreno" | "skrito" | "iztrito";
          izticha_na: string;
          created_at: string;
          updated_at: string;
        },
        // Записът е само през zapazi_tarsene()/tarsene_deystvie().
        never,
        never
      >;
      tarsene_saobshteniya: Table<
        {
          id: string;
          tarsene_id: string;
          from_user_id: string;
          to_user_id: string;
          content: string;
          created_at: string;
        },
        // Писането е само през pishi_po_tarsene().
        never,
        never
      >;
      obyava_saglasie: Table<
        {
          listing_id: string;
          ime: string;
          telefon: string;
          data: string;
          dobaveno_ot: string;
          created_at: string;
        },
        {
          listing_id: string;
          ime: string;
          telefon: string;
          data: string;
          dobaveno_ot: string;
        }
      >;
      contacts: Table<
        {
          id: string;
          phone: string;
          name: string | null;
          source: string | null;
          consent_at: string | null;
          consent_note: string | null;
          unsubscribed_at: string | null;
          created_at: string;
        },
        // Вписването минава само през import_contacts() — номерът трябва
        // да е нормализиран, а съгласието записано.
        never,
        { unsubscribed_at?: string | null }
      >;
      contact_groups: Table<
        { id: string; name: string; created_at: string },
        { name: string }
      >;
      contact_group_members: Table<
        { group_id: string; contact_id: string },
        { group_id: string; contact_id: string }
      >;
      campaigns: Table<
        {
          id: string;
          name: string;
          body: string;
          group_id: string | null;
          status: "draft" | "sending" | "sent" | "failed";
          recipient_count: number;
          estimated_cost_eur: number;
          created_at: string;
          sent_at: string | null;
        },
        { name: string; body: string; group_id?: string | null }
      >;
      campaign_messages: Table<
        {
          id: string;
          campaign_id: string;
          contact_id: string;
          status: "queued" | "sent" | "delivered" | "read" | "failed";
          provider_message_id: string | null;
          error: string | null;
          updated_at: string;
        },
        { campaign_id: string; contact_id: string }
      >;
      profiles: Table<
        {
          id: string;
          name: string | null;
          phone: string | null;
          email: string | null;
          subscription_plan: SubscriptionPlan;
          subscription_expires_at: string | null;
          is_admin: boolean;
          admin_notified_at: string | null;
          listing_limit: number;
          created_at: string;
          stripe_customer_id: string | null;
        },
        {
          id: string;
          name?: string | null;
          phone?: string | null;
          email?: string | null;
          subscription_plan?: SubscriptionPlan;
          subscription_expires_at?: string | null;
          is_admin?: boolean;
          listing_limit?: number;
          created_at?: string;
          stripe_customer_id?: string | null;
        }
      >;
      cities: Table<
        {
          id: string;
          name: string;
          region: string;
          municipality: string | null;
          is_village: boolean;
          ekatte: string | null;
          lat: number | null;
          lng: number | null;
        },
        {
          id?: string;
          name: string;
          region: string;
          municipality?: string | null;
          is_village?: boolean;
          ekatte?: string | null;
          lat?: number | null;
          lng?: number | null;
        }
      >;
      neighborhoods: Table<
        {
          id: string;
          city_id: string;
          name: string;
          lat: number | null;
          lng: number | null;
        },
        {
          id?: string;
          city_id: string;
          name: string;
          lat?: number | null;
          lng?: number | null;
        }
      >;
      developers: Table<
        {
          id: string;
          name: string;
          phone: string;
          email: string | null;
          website: string | null;
          logo_url: string | null;
          permission_at: string | null;
          permission_note: string | null;
          created_at: string;
        },
        {
          name: string;
          phone: string;
          email?: string | null;
          website?: string | null;
          permission_at?: string | null;
          permission_note?: string | null;
        }
      >;
      listings: Table<
        {
          id: string;
          user_id: string;
          type: ListingDealType;
          property_type: PropertyType;
          city_id: string | null;
          neighborhood_id: string | null;
          lat: number | null;
          lng: number | null;
          price: number | null;
          area_sqm: number;
          rooms: number | null;
          floor: number | null;
          year_built: number | null;
          heating: string | null;
          has_parking: boolean | null;
          has_elevator: boolean | null;
          has_terrace: boolean | null;
          is_furnished: boolean | null;
          socialni_mrezhi: boolean;
          socialni_mrezhi_na: string | null;
          title: string;
          description: string | null;
          address: string;
          phone: string;
          status: ListingStatus;
          reminder_count: number;
          last_confirmed_at: string;
          view_count: number;
          developer_id: string | null;
          project_name: string | null;
          construction_stage: ConstructionStage | null;
          completion_year: number | null;
          source_url: string | null;
          source_checked_at: string | null;
          source_gone_at: string | null;
          created_at: string;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          type: ListingDealType;
          property_type: PropertyType;
          city_id?: string | null;
          neighborhood_id?: string | null;
          lat?: number | null;
          lng?: number | null;
          price: number | null;
          area_sqm: number;
          rooms?: number | null;
          floor?: number | null;
          year_built?: number | null;
          heating?: string | null;
          has_parking?: boolean | null;
          has_elevator?: boolean | null;
          has_terrace?: boolean | null;
          is_furnished?: boolean | null;
          socialni_mrezhi?: boolean;
          title: string;
          description?: string | null;
          address: string;
          phone: string;
          status?: ListingStatus;
          reminder_count?: number;
          last_confirmed_at?: string;
          view_count?: number;
          developer_id?: string | null;
          project_name?: string | null;
          construction_stage?: ConstructionStage | null;
          completion_year?: number | null;
          source_url?: string | null;
          source_checked_at?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      listing_photos: Table<
        { id: string; listing_id: string; url: string; position: number },
        {
          id?: string;
          listing_id: string;
          url: string;
          position?: number;
        }
      >;
      listing_videos: Table<
        { id: string; listing_id: string; url: string },
        { id?: string; listing_id: string; url: string }
      >;
      listing_edit_log: Table<
        {
          id: string;
          listing_id: string;
          changed_by: string | null;
          changed_fields: Record<string, { old: unknown; new: unknown }>;
          changed_at: string;
        },
        {
          id?: string;
          listing_id: string;
          changed_by?: string | null;
          changed_fields: Record<string, { old: unknown; new: unknown }>;
          changed_at?: string;
        }
      >;
      messages: Table<
        {
          id: string;
          from_user_id: string;
          to_user_id: string;
          listing_id: string | null;
          content: string;
          created_at: string;
        },
        {
          id?: string;
          from_user_id: string;
          to_user_id: string;
          listing_id?: string | null;
          content: string;
          created_at?: string;
        }
      >;
      /** Виж 20261117100000_saobshteniya_ot_admina.sql. */
      admin_saobshteniya: Table<
        {
          id: string;
          user_id: string;
          content: string;
          ot: string | null;
          created_at: string;
          procheteno_na: string | null;
        },
        { user_id: string; content: string; ot: string }
      >;
      subscriptions: Table<
        {
          id: string;
          user_id: string;
          plan: SubscriptionPlan;
          status: string;
          current_period_end: string | null;
          created_at: string;
          stripe_subscription_id: string | null;
          stripe_customer_id: string | null;
          stripe_price_id: string | null;
          cancel_at_period_end: boolean;
          updated_at: string;
        },
        {
          id?: string;
          user_id: string;
          plan: SubscriptionPlan;
          status?: string;
          current_period_end?: string | null;
          created_at?: string;
          stripe_subscription_id?: string | null;
          stripe_customer_id?: string | null;
          stripe_price_id?: string | null;
          cancel_at_period_end?: boolean;
          updated_at?: string;
        }
      >;
      // Отворените контакти на обяви (пише obyava_kontakti). Тук само за
      // четене от сървъра.
      kontakt_pregledi: Table<
        { user_id: string; listing_id: string; koga: string },
        never
      >;
      // Пише само сървърът (service role): уебхукът на Stripe и формите.
      stripe_events: Table<
        { id: string; type: string; received_at: string },
        { id: string; type: string }
      >;
      abonament_saglasie: Table<
        {
          id: string;
          user_id: string;
          koga: string;
          tekst: string;
          versiya: string;
          checkout_session_id: string | null;
        },
        {
          user_id: string;
          tekst: string;
          versiya: string;
          checkout_session_id?: string | null;
        }
      >;
      // Пътят към абонамента (20261208050404_abonament_stapki.sql). Пише
      // само сървърът (service role).
      abonament_stapki: Table<
        {
          id: string;
          koga: string;
          stapka: string;
          posetitel: string | null;
          user_id: string | null;
          listing_id: string | null;
          iztochnik: string | null;
          checkout_session_id: string | null;
        },
        {
          stapka: string;
          posetitel?: string | null;
          user_id?: string | null;
          listing_id?: string | null;
          iztochnik?: string | null;
          checkout_session_id?: string | null;
        }
      >;
      mahni_kontakt_molbi: Table<
        {
          id: string;
          created_at: string;
          ime: string | null;
          telefon: string | null;
          email: string | null;
          obyava: string | null;
          belezhka: string | null;
          user_id: string | null;
          obraboteno_na: string | null;
        },
        {
          ime?: string | null;
          telefon?: string | null;
          email?: string | null;
          obyava?: string | null;
          belezhka?: string | null;
          user_id?: string | null;
        }
      >;
      listing_reports: Table<
        {
          id: string;
          listing_id: string;
          reported_by: string;
          created_at: string;
        },
        {
          id?: string;
          listing_id: string;
          reported_by: string;
          created_at?: string;
        }
      >;
      agency_bans: Table<
        {
          id: string;
          kind: "phone" | "email";
          value: string;
          banned_by: string | null;
          banned_at: string;
        },
        {
          id?: string;
          kind: "phone" | "email";
          value: string;
          banned_by?: string | null;
          banned_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      ostavi_otziv: {
        Args: {
          p_zvezdi: number;
          p_tekst: string | null;
          p_iztochnik: string;
          p_cel: string | null;
          p_polezna: string | null;
          p_listing: string | null;
        };
        Returns: string;
      };
      imam_otziv: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      admin_skriy_otziv: {
        Args: { p_id: string; p_skrit: boolean };
        Returns: undefined;
      };
      predlozhi_cena: {
        Args: { p_listing: string; p_cena: number; p_zabelezhka: string | null };
        Returns: {
          id: string;
          sobstvenik: string;
          na_admin: boolean;
          nova: boolean;
        };
      };
      otgovori_na_predlozhenie: {
        Args: { p_id: string; p_deystvie: "prieto" | "otkazano" | "ottegleno" };
        Returns: { ot: string; listing: string };
      };
      priema_predlozheniya: {
        Args: { p_user: string };
        Returns: boolean;
      };
      zadai_predlozheniya: {
        Args: { p_vklyucheni: boolean };
        Returns: boolean;
      };
      predlozheniya_za_men: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          listing_id: string;
          zaglavie: string;
          iskana_cena: number | null;
          cena: number;
          zabelezhka: string | null;
          status: PredlozhenieStatus;
          created_at: string;
          ot_user_id: string;
          ot_ime: string | null;
          ot_telefon: string | null;
          na_admin: boolean;
        }[];
      };
      zapazi_tarsene: {
        Args: {
          p_id: string | null;
          p_vid_sdelka: ListingDealType;
          p_vid_imot: PropertyType;
          p_city: string;
          p_kvartali: string[];
          p_budzhet: number | null;
          p_plosht: number | null;
          p_stai: number | null;
          p_iziskvaniya: string;
        };
        Returns: string;
      };
      tarsene_deystvie: {
        Args: { p_id: string; p_deystvie: "zatvori" | "podnovi" | "iztriy" | "skriy" };
        Returns: undefined;
      };
      tarseniya_spisak: {
        Args: {
          p_city?: string | null;
          p_kvartal?: string | null;
          p_vid_sdelka?: ListingDealType | null;
          p_vid_imot?: PropertyType | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          vid_sdelka: ListingDealType;
          vid_imot: PropertyType;
          city_id: string;
          grad: string;
          oblast: string;
          e_selo: boolean;
          kvartali: { id: string; name: string }[];
          budzhet_do: number | null;
          plosht_ot: number | null;
          stai_ot: number | null;
          iziskvaniya: string;
          created_at: string;
          moe: boolean;
        }[];
      };
      tarsene: {
        Args: { p_id: string };
        Returns: unknown;
      };
      tarseniya_po_kvartali: {
        Args: { p_city?: string | null };
        Returns: {
          city_id: string;
          grad: string;
          kvartal_id: string | null;
          kvartal: string | null;
          lat: number | null;
          lng: number | null;
          broy: number;
        }[];
      };
      pishi_po_tarsene: {
        Args: { p_tarsene: string; p_do: string | null; p_text: string };
        Returns: { do: string; parvo: boolean };
      };
      complete_bulk_listing: {
        Args: { p_id: string; p_urls: string[] };
        Returns: undefined;
      };
      process_listing_reminders: {
        Args: { p_secret: string };
        Returns: {
          listing_id: string;
          owner_email: string | null;
          owner_name: string | null;
          listing_title: string;
          stage: number;
        }[];
      };
      admin_get_profile_emails: {
        Args: { profile_ids: string[] };
        Returns: { id: string; email: string | null }[];
      };
      pregled_na_obyava_srv: {
        Args: { p_secret: string; p_listing_id: string };
        Returns: void;
      };
      admin_set_listing_limit: {
        Args: { target_user_id: string; new_limit: number };
        Returns: void;
      };
      /** Виж 20261101090000_telefon_edinstven.sql. */
      proveri_telefon_srv: {
        Args: { p_secret: string; p_phone: string };
        Returns: "ok" | "nevaliden" | "zaet" | "blokiran";
      };
      blokiran_kontakt_srv: {
        Args: { p_secret: string; p_phone: string | null; p_email: string | null };
        Returns: boolean;
      };
      admin_ban_agency: {
        Args: { p_listing_id: string };
        Returns: void;
      };
      /** Виж 20261115100000_blokiran_bez_vhod_i_ip.sql. */
      obyava_e_na_admin: {
        Args: { p_listing: string };
        Returns: boolean;
      };
      admin_saobshteniya_procheteni: {
        Args: Record<string, never>;
        Returns: void;
      };
      zapishi_ip_srv: {
        Args: { p_secret: string; p_user: string; p_ip: string };
        Returns: void;
      };
      blokiray_ip_srv: {
        Args: { p_secret: string; p_ip: string };
        Returns: void;
      };
      blokirani_ip_srv: {
        Args: { p_secret: string };
        Returns: string[];
      };
      import_contacts: {
        Args: {
          rows_in: { phone: string; name: string | null }[];
          group_name: string | null;
          source_in: string | null;
          consent_note_in: string;
        };
        /** Какво е станало: нови, вече съществуващи, негодни номера. */
        Returns: { imported: number; already_there: number; rejected: number }[];
      };
      campaign_recipients: {
        Args: { group_id_in: string };
        /** Без отписаните и без тези без записано съгласие. */
        Returns: { id: string; phone: string; name: string | null }[];
      };
      poseshtenie_nachalo: {
        Args: {
          p_posetitel: string;
          p_sesiya: string;
          p_pat: string;
          p_listing: string | null;
          p_iztochnik: string;
          p_ustroistvo: string;
        };
        /** id на записа — с него браузърът праща пулса; null, ако е отказан. */
        Returns: string | null;
      };
      poseshtenie_pulse: {
        Args: { p_id: string; p_sekundi: number };
        Returns: undefined;
      };
      /** Спрени копирачи за последните часове (20261028090000_bot_blokirani.sql). */
      bot_otchet: {
        Args: { p_secret: string | null; p_chasa?: number };
        Returns: import("@/lib/email").BotReport;
      };
      /** Всичко за /admin/statistika; виж миграцията за формата. */
      admin_funiya: {
        Args: { p_ot: string };
        Returns: import("@/lib/types/statistika").Funiya;
      };
      /** Същото с край на периода (миграция 20261212210000). */
      admin_funiya_period: {
        Args: { p_ot: string; p_do?: string | null };
        Returns: import("@/lib/types/statistika").Funiya;
      };
      admin_polezno: {
        Args: { p_ot: string; p_do?: string | null };
        Returns: import("@/lib/types/statistika").PoleznoStat;
      };
      zapishi_sabitie: {
        Args: { p_posetitel: string; p_funkciya: string; p_deystvie: string; p_detayl?: string | null };
        Returns: undefined;
      };
      admin_novosti: {
        Args: { p_ot: string; p_do?: string | null };
        Returns: import("@/lib/types/novosti").NovostiStat;
      };
      admin_izvestiya: {
        Args: { p_limit?: number };
        Returns: import("@/lib/types/novosti").Izvestie[];
      };
      polezno_video: {
        Args: { p_posetitel: string; p_slug: string; p_mesto: string; p_stapka: string };
        Returns: undefined;
      };
      admin_statistika: {
        Args: Record<string, never>;
        Returns: import("@/lib/types/statistika").Statistika;
      };
      /** Потвърдените на ръка, които още чакат писмо, че имат достъп. */
      admin_pisma_za_dostap_chakashti: {
        Args: { p_limit?: number };
        Returns: { user_id: string; email: string; name: string | null }[];
      };
      admin_pisma_za_dostap_otbelezhi: {
        Args: { p_ids: string[] };
        Returns: undefined;
      };
      admin_user_states: {
        Args: Record<string, never>;
        /** От auth.users — докъде е стигнал всеки при регистрацията. */
        Returns: {
          user_id: string;
          email_confirmed_at: string | null;
          last_sign_in_at: string | null;
        }[];
      };
      zapishi_grad_ip: {
        Args: { p_grad: string };
        Returns: undefined;
      };
      admin_gradove_potrebiteli: {
        Args: Record<string, never>;
        Returns: { id: string; grad_ip: string }[];
      };
      admin_signup_stats: {
        Args: Record<string, never>;
        Returns: { total: number; today: number; this_week: number }[];
      };
      claim_signup_notice: {
        Args: Record<string, never>;
        /** Празно, ако собственикът вече е бил известен за този профил. */
        Returns: {
          profile_id: string;
          profile_name: string | null;
          profile_email: string | null;
          profile_phone: string | null;
          registered_at: string;
        }[];
      };
      pomoshtnik_ai_mozhe_li: {
        Args: {
          p_user: string;
          p_ip: string;
          p_na_akaunt: number;
          p_na_ip: number;
          p_tavan_den_usd: number;
          p_tavan_mesec_usd: number;
        };
        /** 'ok' | 'akaunt' | 'ip' | 'tavan' */
        Returns: string;
      };
      pomoshtnik_ai_zapishi: {
        Args: {
          p_vapros: string;
          p_otgovor: string | null;
          p_rezultat: string;
          p_vhod: number;
          p_izhod: number;
          p_usd: number;
        };
        Returns: undefined;
      };
      pomoshtnik_ai_zapishi2: {
        Args: {
          p_vapros: string;
          p_otgovor: string | null;
          p_rezultat: string;
          p_vhod: number;
          p_izhod: number;
          p_usd: number;
          p_ms: number | null;
          p_chovek: string | null;
        };
        Returns: undefined;
      };
      pomoshtnik_zapishi_sesiya: {
        Args: {
          p_posetitel: string;
          p_vlyazal: boolean;
          p_admin: boolean;
          p_sekundi: number;
          p_gotovi: number;
          p_svobodni: number;
        };
        Returns: undefined;
      };
      admin_pomoshtnik: {
        Args: { p_ot: string; p_do?: string | null };
        Returns: import("@/lib/types/pomoshtnik").PomoshtnikStat;
      };
      assistant_consume_quota: {
        Args: { visitor: string; daily_limit: number };
        /** Оставащи въпроси за деня; -1 = лимитът е изчерпан. */
        Returns: number;
      };
      assistant_consume_account_quota: {
        Args: { account: string; max_drafts: number };
        /** Оставащи попълвания за профила; -1 = таванът е изчерпан. */
        Returns: number;
      };
      assistant_refund_account_quota: {
        Args: { account: string };
        Returns: void;
      };
      obyava_kontakti: {
        Args: { p_id: string };
        Returns: unknown;
      };
      obyava_telefon: {
        Args: { p_id: string; p_secret: string };
        Returns: string | null;
      };
      admin_eksport_obyavi: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          status: string;
          type: string;
          property_type: string;
          title: string;
          description: string | null;
          grad: string | null;
          kvartal: string | null;
          price: number | null;
          area_sqm: number;
          rooms: number | null;
          floor: number | null;
          phone: string | null;
          telefon: string | null;
          address: string | null;
          sobstvenik: string | null;
          created_at: string;
          updated_at: string;
          broy_snimki: number;
          korica: string | null;
          source_url: string | null;
        }[];
      };
      admin_telefoni_obyavi: {
        Args: { p_ids: string[] };
        Returns: { id: string; phone: string }[];
      };
      ima_aktiven_abonament: {
        Args: { p_user: string };
        Returns: boolean;
      };
      ime_na_profil: {
        Args: { p_id: string };
        Returns: string | null;
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      iztriy_profila_mi: {
        Args: Record<string, never>;
        Returns: undefined;
      };
    };
    Enums: {
      subscription_plan: SubscriptionPlan;
      listing_deal_type: ListingDealType;
      property_type: PropertyType;
      listing_status: ListingStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
