import { createClient, type User } from 'npm:@supabase/supabase-js@2';
import { env, HttpError } from './http.ts';

// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected automatically into deployed Edge Functions.
export const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});

export async function requireUser(req: Request): Promise<User> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'Please log in to continue.');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Your session has ended. Please log in again.');
  return data.user;
}

export async function isStaff(userId: string): Promise<boolean> {
  const { data } = await admin.from('staff').select('user_id').eq('user_id', userId).maybeSingle();
  return !!data;
}

export async function audit(action: string, entity: string, entityId: string, detail: Record<string, unknown> = {}, actor?: string) {
  const { error } = await admin.from('audit_log').insert({ action, entity, entity_id: entityId, detail, actor: actor ?? null });
  if (error) console.error('audit_log insert failed', action, error.message);
}
