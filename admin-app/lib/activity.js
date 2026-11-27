import { fetchAll } from './admin';

export async function loadActivity(supabase, demo = false) {
  if (demo) {
    const { data, error } = await supabase.from('admin_demo_datasets').select('reference_time,data').eq('id', 'moderation-v1').maybeSingle();
    if (error || !data) return { error: error || { message: 'Demo data has not been installed.' } };
    return { ...data.data, referenceTime: data.reference_time, demo: true, error: null };
  }
  const [profiles, images, captions, votes, events] = await Promise.all([
    fetchAll(() => supabase.from('profiles').select('id,email,first_name,last_name,avatar_url,is_admin,created_at').order('id')),
    fetchAll(() => supabase.from('images').select('id,url,created_by,is_archived,created_datetime_utc').order('id')),
    fetchAll(() => supabase.from('captions').select('id,content,image_id,model,created_by,created_datetime_utc,is_hidden,moderation_revision,moderation_reviewed_at').order('id')),
    fetchAll(() => supabase.from('caption_votes').select('id,caption_id,user_id,vote_value,created_datetime_utc,modified_datetime_utc').order('id')),
    fetchAll(() => supabase.from('caption_moderation_events').select('id,caption_id,caption_content,action,note,actor_id,created_at,revision').order('created_at', { ascending: false }).order('id')),
  ]);
  return { profiles: profiles.data, images: images.data, captions: captions.data, votes: votes.data, events: events.data,
    referenceTime: new Date().toISOString(), demo: false, error: profiles.error || images.error || captions.error || votes.error || events.error };
}
