import Link from 'next/link';

export default function DatasetBar({ demo, path, referenceTime }) {
  return <section className={`dataset-bar${demo ? ' is-demo' : ''}`} aria-label="Activity dataset">
    <div><strong>{demo ? 'Demo data · synthetic activity' : 'Live activity'}</strong>
      <p>{demo ? `48 fictional participants and simulated votes. Not actual usage; no login accounts. Scenario ends ${new Date(referenceTime).toLocaleDateString('en-US', { timeZone: 'UTC' })} UTC.` : 'Real accounts and saved votes. Demo activity is excluded.'}</p>
    </div>
    <div className="filter-row"><Link href={path} aria-current={!demo ? 'page' : undefined} className={`admin-nav-link${!demo ? ' is-active' : ''}`}>Live</Link>
      <Link href={`${path}?dataset=demo`} aria-current={demo ? 'page' : undefined} className={`admin-nav-link${demo ? ' is-active' : ''}`}>Demo</Link></div>
  </section>;
}
