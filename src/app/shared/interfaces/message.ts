export interface Message {
    id: number;
    created_at: string;
    sender_id: string;
    content: string;
    channel_id: number | null;
    conversation_id: number | null;
    parent_id: number | null;
}
