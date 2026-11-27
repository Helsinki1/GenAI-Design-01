'use client';
import { useRef, useState, useTransition } from 'react';
import { moderateCaption } from './actions';

export default function ReviewForm({ caption, demo }) {
  const [note, setNote] = useState('');
  const [message, setMessage] = useState(null);
  const [pending, startTransition] = useTransition();
  const attempt = useRef(null);
  function submit(action) {
    const identity = `${caption.id}:${caption.moderation_revision}:${action}:${note.trim()}`;
    if (attempt.current?.identity !== identity) attempt.current = { identity, id: crypto.randomUUID() };
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await moderateCaption({ id: caption.id, revision: caption.moderation_revision, action, note, requestId: attempt.current.id });
        if (result.error) setMessage({ error: true, text: result.error });
        else { setNote(''); setMessage({ text: action === 'hide' ? 'Caption hidden. Its votes and image are preserved.' : action === 'restore' ? 'Caption restored to consumer views.' : 'Review saved. New negative feedback can bring it back to the queue.' }); }
      } catch { setMessage({ error: true, text: 'Could not confirm the save. Retry with the same reason; duplicate requests are safe.' }); }
    });
  }
  if (demo) return <p className="notice">Demo preview is read-only. Switch to Live to make a real moderation decision.</p>;
  return <section className="review-form" aria-label="Moderation decision">
    <label htmlFor="moderation-note">Reason for this decision</label>
    <textarea id="moderation-note" value={note} onChange={e=>setNote(e.target.value)} minLength={3} maxLength={500} rows={3} disabled={pending} placeholder="Explain what you reviewed and why." />
    <p className="stat-note">Hiding removes the caption from consumer views and voting. The image and existing votes are kept; you can restore it.</p>
    <div className="button-row">
      {caption.is_hidden ? <button className="auth-button small-button" disabled={pending || note.trim().length<3} onClick={()=>submit('restore')}>Restore caption</button> : <>
        <button className="secondary-button small-button" disabled={pending || note.trim().length<3} onClick={()=>submit('keep')}>Reviewed — keep visible</button>
        <button className="auth-button small-button danger-button" disabled={pending || note.trim().length<3} onClick={()=>submit('hide')}>Hide caption</button>
      </>}
      {pending && <span role="status">Saving decision…</span>}
    </div>
    {message && <p role={message.error ? 'alert' : 'status'} className={`notice${message.error ? ' auth-error' : ''}`}>{message.text}</p>}
  </section>;
}
