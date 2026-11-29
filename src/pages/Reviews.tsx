import { useState, type FormEvent } from 'react';
import { AlertCircle, Info, Star, X } from 'lucide-react';
import type { Review } from '@/types';
import { CONCEPT_NOTE, REVIEWS } from '@/data/site';
import { formatDate, toISODate } from '@/lib/format';
import { useEscape, useLocalStorage, useScrollLock, useSeo } from '@/hooks';
import { useToast } from '@/context/ToastContext';
import { PageHead, Reveal } from '@/components/ui';

const PAGE = 4;

function Stars({ value }: { value: number }) {
  return (
    <span className="stars" role="img" aria-label={`${value} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star key={i} size={14} strokeWidth={1.5} fill={i < value ? 'currentColor' : 'none'} aria-hidden />
      ))}
    </span>
  );
}

export default function Reviews() {
  useSeo('Reviews', 'What guests say about PizzaHub.');
  const { notify } = useToast();
  const [mine, setMine] = useLocalStorage<Review[]>('pizza-palace:reviews', []);
  const all = [...mine, ...REVIEWS];
  const [visible, setVisible] = useState(PAGE);
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState({ name: '', text: '', rating: 0 });
  const [error, setError] = useState('');

  useScrollLock(writing);
  useEscape(() => setWriting(false), writing);

  // Averages are computed from the reviews actually on the page — never a hard-coded number.
  const avg = all.reduce((s, r) => s + r.rating, 0) / all.length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.rating) return setError('Please choose a rating.');
    if (draft.name.trim().length < 2) return setError('Please add your name.');
    if (draft.text.trim().length < 10) return setError('Tell us a little more (10+ characters).');
    setMine((m) => [
      { id: `u-${Date.now()}`, name: draft.name.trim(), rating: draft.rating, text: draft.text.trim(), date: toISODate(new Date()), verified: false },
      ...m,
    ]);
    setDraft({ name: '', text: '', rating: 0 });
    setError('');
    setWriting(false);
    setVisible((v) => v + 1);
    notify('Thanks — your review is saved on this device.');
  };

  return (
    <>
      <PageHead eyebrow="Reviews" title={<>Said at <em>the table.</em></>}>
        <span style={{ display: 'grid', gap: 16, justifyItems: 'start' }}>
          <span>
            <strong className="num" style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--fs-2xl)', color: 'var(--ink)' }}>
              {avg.toFixed(1)}
            </strong>{' '}
            average from the {all.length} reviews below.
          </span>
          <button type="button" className="btn btn--dark" onClick={() => setWriting(true)}>
            Write a review
          </button>
        </span>
      </PageHead>

      <div className="container section" style={{ paddingTop: 40 }}>
        <div className="notice" style={{ marginBottom: 40 }}>
          <Info size={18} aria-hidden />
          <span>{CONCEPT_NOTE}</span>
        </div>

        <ul className="review-grid">
          {all.slice(0, visible).map((r, i) => (
            <Reveal as="li" key={r.id} className="review" delay={(i % 2) * 80}>
              <Stars value={r.rating} />
              <blockquote>“{r.text}”</blockquote>
              <footer>
                {r.avatar ? <img src={r.avatar} alt="" loading="lazy" /> : <span className="avatar">{r.name[0]}</span>}
                <span>
                  <strong>{r.name}</strong>
                  <time dateTime={r.date}>{formatDate(r.date, { month: 'long', year: 'numeric' })}</time>
                </span>
                {r.image && <img className="review__dish" src={r.image} alt="" loading="lazy" />}
              </footer>
            </Reveal>
          ))}
        </ul>

        {visible < all.length && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 48 }}>
            <button type="button" className="btn btn--ghost btn--lg" onClick={() => setVisible((v) => v + PAGE)}>
              Show more reviews
            </button>
          </div>
        )}

        <div className="fans" aria-label="Guests at PizzaHub">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <img key={n} src={`/images/fan-${n}.webp`} alt="" loading="lazy" />
          ))}
        </div>
      </div>

      {writing && (
        <>
          <div className="scrim" onClick={() => setWriting(false)} aria-hidden />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="write-title">
            <form className="modal__panel" onSubmit={submit} noValidate>
              <div className="modal__head">
                <h2 id="write-title" style={{ fontSize: 'var(--fs-2xl)' }}>
                  Write a review
                </h2>
                <button type="button" className="icon-btn" onClick={() => setWriting(false)} aria-label="Close">
                  <X size={18} />
                </button>
              </div>
              <div style={{ display: 'grid', gap: 18 }}>
                <div className="star-input" role="radiogroup" aria-label="Your rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={draft.rating === n}
                      aria-label={`${n} star${n > 1 ? 's' : ''}`}
                      onClick={() => setDraft((d) => ({ ...d, rating: n }))}
                    >
                      <Star size={28} strokeWidth={1.4} fill={n <= draft.rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
                <div className="field">
                  <label className="label" htmlFor="rv-name">
                    Your name
                  </label>
                  <input id="rv-name" className="input" autoComplete="name" value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} />
                </div>
                <div className="field">
                  <label className="label" htmlFor="rv-text">
                    Your review
                  </label>
                  <textarea id="rv-text" className="textarea" maxLength={500} value={draft.text} onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))} />
                  <span className="hint">Saved on this device only — there is no review backend in this demo.</span>
                </div>
                {error && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={14} /> {error}
                  </span>
                )}
                <button type="submit" className="btn btn--primary btn--lg btn--block">
                  Post review
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </>
  );
}
