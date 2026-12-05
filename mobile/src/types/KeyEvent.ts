export type KeyEventType = 'INSERT' | 'REMOVE';

export interface KeyEvent {
  sequence_id: number;
  type: KeyEventType;
  resulting_count: number;
  occurred_at: string;
}
