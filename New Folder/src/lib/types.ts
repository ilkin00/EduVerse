export interface User {
  id: number;
  email: string;
  username: string;
  full_name?: string | null;
  avatar?: string | null;
  bio?: string | null;
  is_active: boolean;
  role: string;
  subscription_tier: string;
  subscription_expires_at?: string | null;
  last_seen?: string | null;
  created_at: string;
}

export interface PublicProfile {
  id: number;
  username: string;
  full_name?: string | null;
  avatar?: string | null;
  bio?: string | null;
  created_at?: string | null;
  is_online?: boolean | null;
  last_seen?: string | null;
  friendship_status: 'self' | 'friends' | 'pending_sent' | 'pending_received' | 'none';
}

export type NoteType = 'text' | 'drawing' | 'audio' | 'handwriting' | 'image';
export interface Note {
  id: number;
  user_id: number;
  title: string;
  content?: string | null;
  note_type: NoteType;
  is_public: boolean;
  created_at: string;
  updated_at?: string | null;
}

export interface Room {
  id: number;
  name: string;
  description?: string | null;
  room_type: string;
  owner_id: number;
  max_participants: number;
  participant_count: number;
  is_active: boolean;
  created_at: string;
  livekit_token?: string | null;
  livekit_url?: string | null;
}

export interface Participant {
  id: number;
  room_id: number;
  user_id: number;
  username?: string | null;
  role: string;
  is_muted: boolean;
  is_banned: boolean;
  joined_at: string;
}

export interface FriendUser {
  id: number;
  username: string;
  full_name?: string | null;
  is_active: boolean;
  is_online?: boolean | null;
  last_seen?: string | null;
}
export interface FriendItem {
  user: FriendUser;
  friendship_id: number;
  status: string;
  created_at: string;
  is_requester: boolean;
}
export interface FriendRequest {
  id: number;
  user: FriendUser;
  created_at: string;
}
export interface SearchResult {
  user: FriendUser;
  friendship_status: string | null;
  is_blocked: boolean;
}

export interface ChatListItem {
  user: FriendUser;
  last_message?: string | null;
  last_message_time?: string | null;
  unread_count: number;
}
export interface Message {
  id: number;
  sender_id: number;
  receiver_id: number;
  content: string;
  message_type: string;
  file_url?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface FileItem {
  id: number;
  filename: string;
  original_filename: string;
  file_size: number;
  mime_type: string;
  file_type: string;
  note_id?: number | null;
  user_id: number;
  created_at: string;
  file_path: string;
}

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  data?: Record<string, any> | null;
  is_read: boolean;
  created_at: string;
}

export interface Settings {
  theme: string;
  language: string;
  font_size: string;
  notifications_enabled: boolean;
  notify_new_message: boolean;
  notify_friend_request: boolean;
  notify_room_invite: boolean;
  notify_ai_complete: boolean;
  sound_enabled: boolean;
  vibration_enabled: boolean;
  do_not_disturb_start?: string | null;
  do_not_disturb_end?: string | null;
  profile_visibility: string;
  show_last_seen: boolean;
  show_online_status: boolean;
}

export interface SessionItem {
  id: number;
  device_name?: string | null;
  device_type?: string | null;
  ip_address?: string | null;
  is_active: boolean;
  last_active: string;
  created_at: string;
}

export interface Stats {
  user_id: number;
  total_xp: number;
  level: number;
  total_notes: number;
  total_messages: number;
  total_friends: number;
  total_rooms_created: number;
  total_login_days: number;
  next_level_xp: number;
  xp_to_next_level: number;
}
export interface Achievement {
  id: number;
  name: string;
  description: string;
  badge_icon?: string | null;
  xp_reward: number;
}
export interface UserAchievement {
  id: number;
  achievement_id: number;
  achievement_name: string;
  achievement_description: string;
  badge_icon?: string | null;
  xp_reward: number;
  earned_at: string;
}
export interface LeaderboardRow {
  rank: number;
  user_id: number;
  username: string;
  avatar?: string | null;
  total_xp: number;
  level: number;
}

export interface PlanLimits {
  ai: boolean;
  storage_bytes: number | null;
  max_file_bytes: number | null;
  notes: number | null;
  room_participants: number;
  concurrent_rooms: number;
  call_minutes: number | null;
  voice_note_seconds: number | null;
  export_quality: 'low' | 'full';
  rate_limit: number;
}
export interface PlanInfo {
  id: 'free' | 'premium' | 'pro' | 'edu';
  name: string;
  price_monthly: number;
  price_yearly: number;
  currency: string;
  limits: PlanLimits;
}
export type Period = 'monthly' | 'yearly';
export interface PaymentInfo {
  payment_id: string;
  status: 'pending' | 'paid' | 'canceled';
  plan: string;
  period: Period;
  currency: string;
  original_amount: number;
  amount: number;
  discount_percent: number;
  payment_required: boolean;
  payment_url?: string | null;
  provider?: string | null;
  dev_mode?: boolean;
}
export interface PromoQuote {
  valid: boolean;
  code: string;
  discount_percent: number;
  original_amount: number;
  amount: number;
  currency: string;
  free: boolean;
}
export interface BillingMe {
  plan: string;
  plan_name: string;
  subscription_tier: string;
  expires_at?: string | null;
  limits: PlanLimits;
  usage: { storage_bytes: number };
}
export interface PromoCodeRow {
  id: number;
  code: string;
  percent: number;
  max_uses?: number | null;
  used_count: number;
  expires_at?: string | null;
  plans?: string[] | null;
  active: boolean;
  note?: string | null;
  created_at?: string | null;
}
export interface AdminStats {
  total_users: number;
  users_by_plan: Record<string, number>;
  paid_payments: number;
  pending_payments: number;
  revenue: number;
  currency: string;
  promo_total: number;
  promo_redemptions: number;
}
export interface AdminPayment {
  id: string;
  username: string;
  plan: string;
  period: Period;
  status: string;
  amount: number;
  original_amount: number;
  discount_percent: number;
  currency: string;
  provider?: string | null;
  created_at?: string | null;
  paid_at?: string | null;
}
