/** Interface LastRead = Aufbau einer Zeile aus der Tabelle last_reads (bis wann ein User einen Chat gelesen hat) */
export interface LastRead {
    /** id = ID der Zeile (int8 in Supabase, automatisch vergeben) */
    id: number;
    /** user_id = ID vom User, der gelesen hat */
    user_id: string;
    /** channel_id = ID vom Channel, sonst null (bei Direktnachricht) */
    channel_id: number | null;
    /** conversation_id = ID vom Direkt-Gespräch, sonst null (bei Channel) */
    conversation_id: number | null;
    /** last_read_at = Zeitpunkt der neuesten gelesenen Nachricht */
    last_read_at: string;
}
