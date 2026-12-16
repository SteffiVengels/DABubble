import { Channel } from './channel';
import { User } from './user';

export interface MessagePart {
    text: string;
    user: User | null;
    channel: Channel | null;
}
