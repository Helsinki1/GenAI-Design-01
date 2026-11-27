import Link from 'next/link';
import { requireAdmin, displayName } from '../../../lib/admin';
import { loadActivity } from '../../../lib/activity';
import { buildModeration, moderationOptions, DAY_MS } from '../../../lib/moderation';
import DatasetBar from '../dataset-bar';
import ReviewForm from './review-form';

const date = value => value ? new Date(value).toLocaleString('en-US', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit', timeZone:'UTC', timeZoneName:'short' }) : '—';
const stateLabels = { 'needs-review': 'Not reviewed', reviewed: 'Reviewed', hidden: 'Hidden' };
function ActivityChart({ votes, now }) {
  const end = Math.floor(Date.parse(now)/DAY_MS)*DAY_MS;
  const days = Array.from({length:14},(_,i)=>({day:end-(13-i)*DAY_MS,up:0,down:0}));
  for(const vote of votes) {
    const day = days.find(d=>Date.parse(vote.modified_datetime_utc || vote.created_datetime_utc)>=d.day && Date.parse(vote.modified_datetime_utc || vote.created_datetime_utc)<d.day+DAY_MS);
    if(day) day[vote.vote_value===1?'up':'down']++;
  }
  const max = Math.max(1,...days.map(d=>d.up+d.down));
  return <div><h3>Last 14 days</h3><p className="stat-note">Current votes by last-change date (UTC), not a complete click history. Blue = up; orange = down.</p>
    <svg className="review-chart" viewBox="0 0 560 140" role="img" aria-label="Caption upvotes and downvotes for the last fourteen days">
      {days.map((d,i)=><g key={d.day}><title>{`${new Date(d.day).toISOString().slice(0,10)}: ${d.up} up, ${d.down} down`}</title>
        <rect x={i*40+6} y={110-(d.up+d.down)/max*100} width="28" height={d.up/max*100} fill="#277bb3" rx="2" />
        <rect x={i*40+6} y={110-d.down/max*100} width="28" height={d.down/max*100} fill="#b85d31" rx="2" />
        {i%2===0 && <text x={i*40+20} y="132" textAnchor="middle" fontSize="10" fill="currentColor">{new Date(d.day).toISOString().slice(5,10)}</text>}</g>)}
    </svg></div>;
}
export default async function ModerationPage({ searchParams }) {
  const { supabase } = await requireAdmin();
  const params = (await searchParams) || {};
  const activity = await loadActivity(supabase, params.dataset==='demo');
  if(activity.error) return <p className="notice auth-error" role="alert">Could not load moderation: {activity.error.message}</p>;
  const options = moderationOptions(params), result = buildModeration(activity, options);
  const { selected, summary } = result;
  const profiles = new Map(activity.profiles.map(p=>[p.id,p]));
  const pageCount=Math.max(1,Math.ceil(result.filtered.length/25)), page=Math.min(options.page,pageCount);
  const href = changes => '/admin/moderation?'+new URLSearchParams({ ...options, min:String(options.min), page:String(page), ...(activity.demo?{dataset:'demo'}:{}), ...changes });
  return <div className="admin-body">
    <DatasetBar demo={activity.demo} referenceTime={activity.referenceTime} path="/admin/moderation" />
    <header className="review-heading"><div><p className="eyebrow">Review → decide → audit</p><h1>Caption moderation</h1>
      <p className="copy">Find captions drawing negative feedback, inspect the evidence, and record a decision.</p></div></header>
    <div className="stat-row">
      {[['Needs review',summary.needsReview],['Hidden',summary.hidden],['Reviewed',summary.reviewed],['Downvotes in window',summary.down]].map(([label,value])=><div className="stat-tile" key={label}><p className="stat-label">{label}</p><p className="stat-value">{value}</p></div>)}
    </div>
    <section className="panel">
      <form key={`${activity.demo}:${options.days}:${options.min}:${options.view}:${options.sort}:${options.q}`} className="moderation-filters" aria-label="Moderation filters">
        {activity.demo && <input type="hidden" name="dataset" value="demo" />}
        <label>Time window<select name="days" defaultValue={options.days}><option value="7">Last 7 days</option><option value="14">Last 14 days</option><option value="all">All time</option></select></label>
        <label>Minimum votes<select name="min" defaultValue={String(options.min)}>{[1,3,5,10].map(n=><option key={n} value={n}>{n} {n===1?"vote":"votes"}</option>)}</select></label>
        <label>Review status<select name="view" defaultValue={options.view}><option value="needs-review">Needs review</option><option value="reviewed">Reviewed</option><option value="hidden">Hidden</option><option value="all">All captions</option></select></label>
        <label>Sort by<select name="sort" defaultValue={options.sort}><option value="downvotes">Most downvotes</option><option value="rate">Highest downvote rate</option><option value="recent">Latest downvote</option></select></label>
        <label>Search captions<input name="q" defaultValue={options.q} maxLength={200} placeholder="Words in a caption" /></label>
        <button className="auth-button small-button">Apply filters</button>
      </form>
      <p className="panel-foot">Needs review means at least {options.min} votes, at least 50% downvotes, and no review newer than its latest downvote. A vote is feedback, not proof of harmful content. Hidden and reviewed totals include all captions.</p>
    </section>
    {selected && <section className="panel review-detail" aria-labelledby="selected-caption-title">
      <div className="panel-head"><h2 id="selected-caption-title" className="panel-title">Review caption</h2><Link href={href({caption:''})}>Close review</Link></div>
      <p className="review-caption">{selected.content}</p>
      <div className="review-evidence">
        <div>{selected.image?.url && <img className="review-image" src={selected.image.url} alt="Source image for the selected caption" />}<p className="stat-note">{selected.model || 'Hand-written'}{selected.image?.is_archived ? ' · Archived source image' : ''}</p></div>
        <div><p className="review-counts">▲ {selected.up} up · ▼ {selected.down} down · {Math.round(selected.rate*100)}% negative</p>
          <p>{selected.voters} unique voters in this window · {stateLabels[selected.state]}</p>
          <p className="stat-note">{selected.trend===null ? 'Not enough votes in both weeks to compare rates.' : `${selected.trend>0?'+':''}${selected.trend} percentage points in downvote rate: last 7 days vs. previous 7 (${selected.recentCount} vs. ${selected.priorCount} votes).`}</p>
          <ActivityChart votes={activity.votes.filter(v=>v.caption_id===selected.id)} now={activity.referenceTime} />
          {!activity.demo && <Link className="secondary-button small-button" href={selected.model ? `/admin/media?q=${encodeURIComponent(selected.content)}` : '/admin/captions'}>Open caption editor</Link>}
        </div>
      </div>
      <ReviewForm key={selected.id} caption={selected} demo={activity.demo} />
      <details><summary>Decision history ({selected.history.length})</summary>{selected.history.length ? <ol className="audit-list">{selected.history.map(e=><li key={e.id}><strong>{e.action}</strong> · {displayName(profiles.get(e.actor_id))} · {date(e.created_at)}<p>{e.note}</p></li>)}</ol> : <p>No moderation decisions yet.</p>}</details>
    </section>}
    {options.caption && !selected && <p className="notice" role="status">That caption is no longer available in this dataset.</p>}
    <section className="panel">
      <div className="panel-head"><h2 className="panel-title">Review queue ({result.filtered.length})</h2><span className="stat-note">Page {page} of {pageCount}</span></div>
      {result.filtered.length ? <div className="table-scroll"><table className="admin-table moderation-table"><thead><tr><th>Caption</th><th>Votes</th><th>Downvote rate</th><th>Status</th><th>Last downvote</th><th>Action</th></tr></thead><tbody>
        {result.filtered.slice((page-1)*25,page*25).map(row=><tr key={row.id} className={selected?.id===row.id?'selected-review':''}>
          <td><p className="queue-caption">{row.content}</p><span className="stat-note">{row.model || 'Hand-written'}{row.newFeedback?' · New negative feedback':''}</span></td>
          <td className="nowrap">▲ {row.up} · ▼ {row.down}<br/><span className="stat-note">{row.voters} voters</span></td>
          <td><strong>{Math.round(row.rate*100)}%</strong><div className="negative-meter"><span style={{width:`${row.rate*100}%`}} /></div>{row.total<options.min && <span className="stat-note">Small sample</span>}</td>
          <td><span className={`review-status ${row.state}`}>{stateLabels[row.state]}</span></td><td>{date(row.latestDown)}</td>
          <td><Link className="secondary-button small-button" href={href({caption:row.id})} aria-label={`Review: ${row.content}`}>Review</Link></td>
        </tr>)}
      </tbody></table></div> : <p className="empty">No captions match these filters. Try a wider window, a lower minimum, or All captions.</p>}
      <nav className="resource-pages" aria-label="Queue pages">{page>1 && <Link href={href({page:String(page-1)})}>← Previous</Link>}{page<pageCount && <Link href={href({page:String(page+1)})}>Next →</Link>}</nav>
    </section>
    <div className="panel-grid">
      <section className="panel"><h2 className="panel-title">Model feedback</h2><p className="panel-sub">Current vote mix within the selected time window. Compare sample sizes before judging a model.</p>
        {result.models.length ? <table className="admin-table"><thead><tr><th>Source</th><th>Votes</th><th>Downvote rate</th></tr></thead><tbody>{result.models.map(m=><tr key={m.model}><td>{m.model}</td><td>{m.total}</td><td>{Math.round(100*m.down/m.total)}%{m.total<options.min?' · Small sample':''}</td></tr>)}</tbody></table> : <p className="empty">No votes in this window.</p>}
      </section>
      <section className="panel"><h2 className="panel-title">Latest moderation decisions</h2><p className="panel-sub">Latest 10 decisions across the dataset. Identity and time are recorded by the database.</p>
        {activity.events.length ? <ol className="audit-list">{activity.events.slice(0,10).map(e=><li key={e.id}><strong>{e.action}</strong> · {date(e.created_at)}<p>{e.caption_id ? <Link href={href({caption:e.caption_id,view:'all'})}>{e.caption_content}</Link> : e.caption_content}</p><p>{e.note}</p><span className="stat-note">{displayName(profiles.get(e.actor_id))}</span></li>)}</ol> : <p className="empty">No moderation decisions recorded.</p>}
      </section>
    </div>
  </div>;
}
