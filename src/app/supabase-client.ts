import { createClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment';

/**
 * The one connection to the Supabase project, shared by all services.
 */
export const supabaseClient = createClient(environment.supabaseUrl, environment.supabaseKey);
