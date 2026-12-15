import { Channel } from './channel';
import { User } from './user';

/**
 * Recipient = Empfänger einer neuen Nachricht: entweder ein Channel oder ein User.
 * Recipient = recipient of a new message: either a channel or a user.
 */
export type Recipient =
  /** Channel als Empfänger: type ist 'channel', dazu der Channel */
  | { type: 'channel'; channel: Channel }
  /** Person als Empfänger: type ist 'user', dazu der User */
  | { type: 'user'; user: User };