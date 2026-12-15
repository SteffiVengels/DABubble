/** UserStatus = Online-Status eines Users: aktiv, abwesend (Tab im Hintergrund / länger inaktiv) oder offline */
export type UserStatus = 'online' | 'away' | 'offline';

/** statusLabels = deutscher Anzeigetext pro Status (für Profil und Tooltip) */
export const statusLabels: Record<UserStatus, string> = {
    /** online = 'Aktiv' */
    online: 'Aktiv',
    /** away = 'Abwesend' */
    away: 'Abwesend',
    /** offline = 'Offline' */
    offline: 'Offline',
};
