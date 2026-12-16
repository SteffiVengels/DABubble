export interface User {
    id: string;
    created_at: string;
    name: string;
    email: string;
    privacy_policy: boolean;
    avatar: string;
}

export interface NewUser {
    id: string;
    name: string;
    email: string;
    privacy_policy: boolean;
    avatar: string;
}
