export interface LastRead {
    id: number;
    user_id: string;
    channel_id: number | null;
    conversation_id: number | null;
    last_read_at: string;
}
