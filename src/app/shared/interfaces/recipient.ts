import { Channel } from './channel';
import { User } from './user';

/**
 * Recipient = recipient of a new message: either a channel or a user.
 */
export type Recipient =
  | { type: 'channel'; channel: Channel }
  | { type: 'user'; user: User };