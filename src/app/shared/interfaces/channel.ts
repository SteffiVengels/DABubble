export interface Channel {
    id: number;
    created_at: string;
    name: string;
    description: string | null;
    created_by: string;
    memberIds: string[];
}

export interface ChannelRow {
    id: number;
    created_at: string;
    name: string;
    description: string | null;
    created_by: string;
    channel_members: { user_id: string }[];
}
