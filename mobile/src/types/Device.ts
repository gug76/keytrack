export interface Device {
  id: number;
  name: string;
  hardware_id: string;
  battery_level: number;
  current_key_count: number;
  is_connected: boolean;
  last_seen_at: string | null;
}
