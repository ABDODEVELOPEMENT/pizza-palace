import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, ChevronDown, Info, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FAQ } from '@/data/site';
import { useSeo } from '@/hooks';
import { PageHead } from '@/components/ui';
import { socialLinks } from '@/components/SocialIcons';
import { useSettings } from '@/context/SettingsContext';
import { telHref } from '@/lib/settings';

type Field = 'name' | 'email' | 'subject' | 'message';
const EMPTY: Record<Field, string> = { name: '', email: '', subject: '', message: '' };

function validate(f: Record<Field, string>) {
  const e: Partial<Record<Field, string>> = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email.';
  if (f.message.trim().length < 10) e.message = 'Please write at least 10 characters.';
  return e;
}

export default function Contact() {
  useSeo('Contact', 'Call, email or write to PizzaHub. Answers to common questions about delivery and ordering.');
  const { contact, branches, status: open } = useSettings();
  const socials = socialLinks(contact);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');

  const bind = (key: Field) => ({
    id: `ct-${key}`,
    value: form[key],
    'aria-invalid': !!errors[key],
    'aria-describedby': errors[key] ? `ct-${key}-error` : undefined,
    onChange: (e: { target: { value: string } }) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setErrors((er) => ({ ...er, [key]: undefined }));
    },
  });

  const err = (key: Field) =>
    errors[key] && (
      <span id={`ct-${key}-error`} className="field-error">
        <AlertCircle size={14} /> {errors[key]}
      </span>
    );

  // No message backend exists, so instead of faking "sent" we hand the message to the visitor's mail app.
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setStatus('sending');
    const subject = encodeURIComponent(form.subject.trim() || `Message from ${form.name.trim()}`);
    const body = encodeURIComponent(`${form.message.trim()}\n\n— ${form.name.trim()} (${form.email.trim()})`);
    window.location.href = `mailto:${contact.email}?subject=${subject}&body=${body}`;
    window.setTimeout(() => setStatus('sent'), 600);
  };

  return (
    <>
      <PageHead eyebrow="Contact" title={<>Say <em>hello.</em></>}>
        The fastest way to reach us about an order is to call the kitchen. For everything else, write to us.
      </PageHead>

      <div className="container section contact" style={{ paddingTop: 48 }}>
        <aside className="contact__info">
          <div>
            <h2>Call</h2>
            <a href={telHref(contact.phone)} className="contact__big num">
              {contact.phone}
            </a>
            <p className="muted">{open.label}</p>
          </div>
          <div>
            <h2>Email</h2>
            <a href={`mailto:${contact.email}`} className="contact__big">
              {contact.email}
            </a>
          </div>
          <div>
            <h2>Kitchens</h2>
            <ul className="muted" style={{ display: 'grid', gap: 4 }}>
              {branches.map((l) => (
                <li key={l.id}>
                  {l.name.replace('PizzaHub - ', '')} — {l.street}
                </li>
              ))}
            </ul>
            <Link to="/locations" className="link" style={{ marginTop: 12 }}>
              Map & directions <ArrowRight size={14} />
            </Link>
          </div>
          {socials.length > 0 && (
            <div>
              <h2>Follow</h2>
              <div className="socials on-cream" style={{ background: 'transparent' }}>
                {socials.map(({ label, href, Icon }) => (
                  <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={`${label} (opens in a new tab)`}>
                    <Icon size={17} />
                  </a>
                ))}
              </div>
            </div>
          )}
        </aside>

        <form className="contact__form" onSubmit={submit} noValidate>
          <h2 className="display" style={{ fontSize: 'var(--fs-2xl)' }}>
            Write to <em>us</em>
          </h2>
          {status === 'sent' && (
            <div className="notice" role="status">
              <Info size={18} aria-hidden />
              <span>Your email app should have opened with the message ready to send. If it didn&apos;t, email {contact.email}.</span>
            </div>
          )}
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="ct-name">
                Name
              </label>
              <input className="input" autoComplete="name" {...bind('name')} />
              {err('name')}
            </div>
            <div className="field">
              <label className="label" htmlFor="ct-email">
                Email
              </label>
              <input className="input" type="email" autoComplete="email" {...bind('email')} />
              {err('email')}
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label className="label" htmlFor="ct-subject">
                Subject <small>optional</small>
              </label>
              <input className="input" {...bind('subject')} />
            </div>
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <label className="label" htmlFor="ct-message">
                Message
              </label>
              <textarea className="textarea" rows={6} {...bind('message')} />
              {err('message')}
            </div>
          </div>
          <button type="submit" className="btn btn--dark btn--lg" disabled={status === 'sending'} style={{ justifySelf: 'start' }}>
            {status === 'sending' ? <Loader2 size={18} className="spin" /> : null} Open in my email app
            <ArrowRight size={18} className="arrow" />
          </button>
        </form>
      </div>

      <section className="on-cream section" aria-labelledby="faq-title">
        <div className="container faq">
          <h2 id="faq-title" className="display">
            Good <em>questions.</em>
          </h2>
          <div>
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>
                  {f.q} <ChevronDown size={18} aria-hidden />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
