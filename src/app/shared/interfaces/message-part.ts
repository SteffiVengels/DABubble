import { Channel } from './channel';
import { User } from './user';

/** Interface MessagePart = ein Stück vom Nachrichtentext: normaler Text oder eine Erwähnung (@Person / #channel) */
export interface MessagePart {
    /** text = angezeigter Text vom Stück, z. B. 'Hallo ' oder '@Steffi Vngls' */
    text: string;
    /** user = erwähnter User bei @Name, sonst null */
    user: User | null;
    /** channel = erwähnter Channel bei #name, sonst null */
    channel: Channel | null;
}
