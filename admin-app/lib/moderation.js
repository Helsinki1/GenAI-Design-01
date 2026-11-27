export const DAY_MS = 86400000;
export function moderationOptions(params = {}) {
  return {
    days: ['7', '14', 'all'].includes(params.days) ? params.days : '14',
    min: ['1', '3', '5', '10'].includes(params.min) ? Number(params.min) : 3,
    view: ['needs-review', 'reviewed', 'hidden', 'all'].includes(params.view) ? params.view : 'needs-review',
    sort: ['downvotes', 'rate', 'recent'].includes(params.sort) ? params.sort : 'downvotes',
    q: typeof params.q === 'string' ? params.q.trim().slice(0, 200) : '',
    page: Math.max(1, Number.parseInt(params.page, 10) || 1),
    caption: typeof params.caption === 'string' ? params.caption : '',
  };
}
const stamp = vote => Date.parse(vote.modified_datetime_utc || vote.created_datetime_utc);
export function buildModeration(activity, options) {
  const now = Date.parse(activity.referenceTime);
  const cutoff = options.days === 'all' ? -Infinity : now - Number(options.days) * DAY_MS;
  const images = new Map(activity.images.map(i => [i.id, i]));
  const grouped = new Map();
  for (const vote of activity.votes) {
    if (![1, -1].includes(vote.vote_value) || !Number.isFinite(stamp(vote)) || stamp(vote) > now) continue;
    if (!grouped.has(vote.caption_id)) grouped.set(vote.caption_id, []);
    grouped.get(vote.caption_id).push(vote);
  }
  const rows = activity.captions.map(caption => {
    const allVotes = grouped.get(caption.id) || [];
    const votes = allVotes.filter(v => stamp(v) >= cutoff);
    const down = votes.filter(v => v.vote_value === -1).length;
    const up = votes.length - down;
    const latestDown = Math.max(0, ...allVotes.filter(v => v.vote_value === -1).map(stamp));
    const lastReview = Date.parse(caption.moderation_reviewed_at || '') || 0;
    const reviewed = lastReview > 0 && latestDown <= lastReview;
    const eligible = down > 0 && votes.length >= options.min && down / votes.length >= .5;
    const state = caption.is_hidden ? 'hidden' : reviewed ? 'reviewed' : 'needs-review';
    const prior = allVotes.filter(v => stamp(v) >= now - 14 * DAY_MS && stamp(v) < now - 7 * DAY_MS);
    const recent = allVotes.filter(v => stamp(v) >= now - 7 * DAY_MS);
    const rate = rows => rows.length ? rows.filter(v => v.vote_value === -1).length / rows.length : null;
    const priorRate = rate(prior), recentRate = rate(recent);
    return { ...caption, image: images.get(caption.image_id), votes: [...votes].sort((a,b) => stamp(b)-stamp(a)),
      up, down, total: votes.length, rate: votes.length ? down/votes.length : 0,
      voters: new Set(votes.map(v=>v.user_id)).size, latestDown, reviewed, eligible, state,
      newFeedback: lastReview > 0 && latestDown > lastReview,
      trend: prior.length >= options.min && recent.length >= options.min ? Math.round(100*(recentRate-priorRate)) : null,
      priorCount: prior.length, recentCount: recent.length,
      history: activity.events.filter(e=>e.caption_id === caption.id).sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)) };
  });
  const inWindow = activity.votes.filter(v=>[1,-1].includes(v.vote_value) && stamp(v)>=cutoff && stamp(v)<=now);
  const filtered = rows.filter(r =>
    (options.view === 'all' || (options.view === 'needs-review' ? r.state === 'needs-review' && r.eligible : r.state === options.view)) &&
    (!options.q || r.content.toLowerCase().includes(options.q.toLowerCase())));
  filtered.sort((a,b) => (options.sort === 'rate' ? b.rate-a.rate || b.down-a.down : options.sort === 'recent' ? b.latestDown-a.latestDown || b.down-a.down : b.down-a.down || b.rate-a.rate) || a.id.localeCompare(b.id));
  const modelMap = new Map();
  for (const row of rows) {
    const key = row.model || 'Hand-written';
    const value = modelMap.get(key) || { model: key, total: 0, down: 0 };
    value.total += row.total; value.down += row.down; modelMap.set(key,value);
  }
  return { rows, filtered, selected: rows.find(r=>r.id===options.caption),
    models: [...modelMap.values()].filter(m=>m.total>0).sort((a,b)=>b.down-a.down),
    summary: { needsReview: rows.filter(r=>r.state==='needs-review' && r.eligible).length,
      hidden: rows.filter(r=>r.is_hidden).length, reviewed: rows.filter(r=>r.state==='reviewed').length,
      votes: inWindow.length, down: inWindow.filter(v=>v.vote_value===-1).length } };
}
