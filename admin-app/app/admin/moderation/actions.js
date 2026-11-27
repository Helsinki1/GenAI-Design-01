'use server';
import { revalidatePath } from 'next/cache';
import { getAdminClient } from '../../../lib/admin';

export async function moderateCaption(input) {
  const { supabase, error } = await getAdminClient();
  if (error) return { error };
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!input || !uuid.test(input.id) || !uuid.test(input.requestId) || !['keep','hide','restore'].includes(input.action)
    || !Number.isSafeInteger(input.revision) || input.revision < 0 || typeof input.note !== 'string'
    || input.note.trim().length < 3 || input.note.trim().length > 500) return { error: 'Choose an action and enter a reason of 3 to 500 characters.' };
  const { error: writeError } = await supabase.rpc('moderate_caption', {
    p_caption_id: input.id, p_action: input.action, p_note: input.note.trim(),
    p_expected_revision: input.revision, p_request_id: input.requestId,
  });
  if (writeError) return { error: writeError.message };
  revalidatePath('/admin', 'layout');
  return { error: null };
}
