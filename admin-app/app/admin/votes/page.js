import { loadActivity } from "../../../lib/activity";
import DatasetBar from "../dataset-bar";
import Link from "next/link";
import { displayName, requireAdmin } from "../../../lib/admin";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "up", label: "▲ Upvotes" },
  { value: "down", label: "▼ Downvotes" },
];

function formatDateTime(value) {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

export default async function AdminVotesPage({ searchParams }) {
  const { supabase } = await requireAdmin();
  const params = (await searchParams) ?? {};
  const filter = FILTERS.some((f) => f.value === params.filter) ? params.filter : "all";

  const activity = await loadActivity(supabase, params.dataset === 'demo');
  if(activity.error) return <p className="notice auth-error" role="alert">Could not load votes: {activity.error.message}</p>;
  const captionsById = new Map(activity.captions.map(c=>[c.id,c]));
  const votes = { data: activity.votes.map(v=>({...v,captions:captionsById.get(v.caption_id)})).sort((a,b)=>Date.parse(b.modified_datetime_utc)-Date.parse(a.modified_datetime_utc)) };
  const profiles = { data: activity.profiles };
  const profilesById = new Map(profiles.data.map((p) => [p.id, p]));
  const up = votes.data.filter((v) => v.vote_value === 1).length;
  const down = votes.data.length - up;
  const shown = votes.data.filter((v) =>
    filter === "up" ? v.vote_value === 1 : filter === "down" ? v.vote_value === -1 : true,
  );

  const pageCount = Math.max(1, Math.ceil(shown.length / 50));
  const page = Math.min(pageCount, Math.max(1, Number.parseInt(params.page, 10) || 1));
  const pageHref = next => `/admin/votes?filter=${filter}&page=${next}${activity.demo ? '&dataset=demo' : ''}`;
  return (
    <div className="admin-body">
      <DatasetBar demo={activity.demo} referenceTime={activity.referenceTime} path="/admin/votes" />
      <Link href={`/admin/moderation${activity.demo ? "?dataset=demo" : ""}`}>Review captions by negative feedback →</Link>
      <div className="stat-row">
        <div className="stat-tile">
          <p className="stat-label">Total votes</p>
          <p className="stat-value">{votes.data.length.toLocaleString("en-US")}</p>
        </div>
        <div className="stat-tile">
          <p className="stat-label">Upvotes</p>
          <p className="stat-value">{up.toLocaleString("en-US")}</p>
        </div>
        <div className="stat-tile">
          <p className="stat-label">Downvotes</p>
          <p className="stat-value">{down.toLocaleString("en-US")}</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2 className="panel-title">Votes ({shown.length}) · Page {page} of {pageCount}</h2>
          <div className="filter-row">
            {FILTERS.map((f) => (
              <Link
                className={`admin-nav-link${filter === f.value ? " is-active" : ""}`}
                href={`/admin/votes?filter=${f.value}${activity.demo ? "&dataset=demo" : ""}`}
                key={f.value}
              >
                {f.label}
              </Link>
            ))}
          </div>
        </div>
        {shown.length ? (
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Vote</th>
                  <th>Caption</th>
                  <th>Voter</th>
                  <th>Last changed</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice((page - 1) * 50, page * 50).map((vote) => (
                  <tr key={vote.id}>
                    <td>
                      <span className={`vote-pill ${vote.vote_value === 1 ? "vote-pill-up" : "vote-pill-down"}`}>
                        {vote.vote_value === 1 ? "▲ Up" : "▼ Down"}
                      </span>
                    </td>
                    <td className="caption-cell">
                      {vote.captions ? (
                        <Link href={`/admin/moderation?view=all&caption=${vote.captions.id}${activity.demo ? "&dataset=demo" : ""}`}>
                          {vote.captions.content}
                        </Link>
                      ) : (
                        "Deleted caption"
                      )}
                    </td>
                    <td>{displayName(profilesById.get(vote.user_id))}</td>
                    <td className="nowrap">{formatDateTime(vote.modified_datetime_utc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No votes to show.</p>
        )}
        <nav className="resource-pages" aria-label="Vote pages">{page > 1 && <Link href={pageHref(page-1)}>← Previous</Link>}{page < pageCount && <Link href={pageHref(page+1)}>Next →</Link>}</nav>
      </div>
    </div>
  );
}
