import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUp, ArrowUpRight, Check, CircleNotch, Copy } from '@phosphor-icons/react';
import { toast } from 'sonner';
import { PROFILE } from '../data/portfolio';

interface FormState {
  name: string;
  email: string;
  message: string;
}

interface FormErrors {
  name?: string;
  email?: string;
  message?: string;
}

type SubmitStatus =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent'; message: string }
  | { kind: 'error'; message: string; mailtoHref: string };

interface ContactProps {
  onBackToTop: () => void;
}

const REQUEST_TIMEOUT_MS = 12000;

function buildMailtoHref(form: FormState): string {
  const subject = encodeURIComponent(`Message from ${form.name.trim() || 'Portfolio Visitor'}`);
  const body = encodeURIComponent(
    `Name: ${form.name.trim()}\nEmail: ${form.email.trim()}\n\n${form.message.trim()}`
  );
  return `mailto:${PROFILE.email}?subject=${subject}&body=${body}`;
}

export function Contact({ onBackToTop }: ContactProps) {
  const [form, setForm] = useState<FormState>({ name: '', email: '', message: '' });
  const [honeypot, setHoneypot] = useState('');
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<SubmitStatus>({ kind: 'idle' });
  const [copiedEmail, setCopiedEmail] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const validateField = (field: keyof FormState, value: string): string | undefined => {
    const trimmed = value.trim();
    if (field === 'name' && trimmed.length < 2) return 'Enter your name.';
    if (field === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return 'Enter a valid email.';
    }
    if (field === 'message' && trimmed.length < 10) return 'Write a short message.';
    return undefined;
  };

  const handleBlur = (field: keyof FormState) => {
    if (!form[field].trim() && !touched[field]) return;
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateField(field, form[field]) }));
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email);
      setCopiedEmail(true);
      toast.success('Email copied');
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      toast.error('Could not copy email');
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (status.kind === 'sending') return;

    const nextErrors: FormErrors = {
      name: validateField('name', form.name),
      email: validateField('email', form.email),
      message: validateField('message', form.message),
    };
    setErrors(nextErrors);
    setTouched({ name: true, email: true, message: true });

    if (nextErrors.name) {
      nameRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.message) {
      messageRef.current?.focus();
      return;
    }

    // Silently ignore automated spam submissions
    if (honeypot.trim()) {
      setForm({ name: '', email: '', message: '' });
      setTouched({});
      setStatus({ kind: 'sent', message: 'Message sent. Thanks for reaching out.' });
      return;
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      message: form.message.trim(),
    };
    const mailtoHref = buildMailtoHref(payload);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    setStatus({ kind: 'sending' });

    try {
      const web3FormsKey = import.meta.env.VITE_WEB3FORMS_KEY as string | undefined;
      const endpoint = web3FormsKey
        ? 'https://api.web3forms.com/submit'
        : `https://formsubmit.co/ajax/${PROFILE.email}`;

      const body = web3FormsKey
        ? {
            access_key: web3FormsKey,
            name: payload.name,
            email: payload.email,
            message: payload.message,
            subject: `Portfolio message from ${payload.name}`,
            botcheck: '',
          }
        : {
            name: payload.name,
            email: payload.email,
            message: payload.message,
            _subject: `Portfolio message from ${payload.name}`,
            _template: 'table',
            _captcha: 'false',
            _honey: '',
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      const data = (await res.json().catch(() => null)) as {
        success?: boolean | string;
        message?: string;
      } | null;

      const isSuccess = res.ok && (data?.success === true || data?.success === 'true');
      if (isSuccess) {
        setForm({ name: '', email: '', message: '' });
        setTouched({});
        setErrors({});
        setStatus({
          kind: 'sent',
          message: 'Message sent. I will get back to you soon.',
        });
        toast.success('Message sent');
        return;
      }

      const serverMsg = data?.message ?? '';
      if (/activat/i.test(serverMsg)) {
        setStatus({
          kind: 'error',
          message:
            'This contact form is waiting for one-time email confirmation by the site owner. You can also email me directly.',
          mailtoHref,
        });
        toast.error('Form needs one-time activation');
        return;
      }

      setStatus({
        kind: 'error',
        message: 'Could not send right now. Please try again or send via email directly.',
        mailtoHref,
      });
      toast.error('Could not send message');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError' && abortRef.current !== controller) {
        return;
      }
      setStatus({
        kind: 'error',
        message:
          'Network error while sending your message. Please try again or use your email app below.',
        mailtoHref,
      });
      toast.error('Failed to send message');
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const isSending = status.kind === 'sending';

  return (
    <footer className="w-full min-h-[100svh] flex flex-col justify-between pt-20 pb-10 md:pt-28 md:pb-12">
      <div className="max-w-[1280px] w-full mx-auto px-6 md:px-12">
        <div className="flex items-baseline justify-between gap-4 pb-6 border-b border-white/14 mb-12 md:mb-16">
          <h2 className="font-display font-bold text-[clamp(2.5rem,1.4rem+3.8vw,4.75rem)] leading-[0.95] tracking-[-0.042em] text-[#ffffff]">
            Let’s talk.
          </h2>
          <span className="font-mono text-[0.78125rem] text-[var(--color-dark-muted)] tabular-nums">
            05
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-start">
          <div className="lg:col-span-5">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`mailto:${PROFILE.email}`}
                className="font-mono text-[1rem] text-[#f4f4f2] border-b border-white/30 hover:border-[var(--color-signal)] pb-1 transition-colors"
              >
                {PROFILE.email}
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                aria-label="Copy email address"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[0.75rem] font-mono text-[#c8c8c2] border border-white/20 rounded-sm hover:border-white/50 hover:text-white transition-colors cursor-pointer"
              >
                {copiedEmail ? <Check size={12} weight="bold" /> : <Copy size={12} />}
                {copiedEmail ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="mt-8 flex items-center gap-7 text-[0.9375rem]">
              <a
                href={PROFILE.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#d8d8d2] hover:text-white transition-colors"
              >
                GitHub
                <ArrowUpRight size={14} />
              </a>
              <a
                href={PROFILE.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#d8d8d2] hover:text-white transition-colors"
              >
                LinkedIn
                <ArrowUpRight size={14} />
              </a>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="lg:col-span-7 space-y-7">
            <div aria-hidden="true" className="visually-hidden">
              <label htmlFor="c-website">Leave this field blank</label>
              <input
                id="c-website"
                name="_honey"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-7">
              <div>
                <label htmlFor="c-name" className="block font-mono text-[0.75rem] text-[#a0a09a] mb-2">
                  Name
                </label>
                <input
                  ref={nameRef}
                  id="c-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={form.name}
                  onBlur={() => handleBlur('name')}
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm((p) => ({ ...p, name: v }));
                    if (errors.name && !validateField('name', v)) {
                      setErrors((p) => ({ ...p, name: undefined }));
                    }
                  }}
                  className="w-full min-h-[46px] px-0 py-2.5 text-base text-white bg-transparent border-b border-white/25 focus:outline-none focus:border-[var(--color-signal)] transition-colors"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'c-name-err' : undefined}
                />
                {errors.name && (
                  <p id="c-name-err" role="alert" className="mt-1.5 text-[0.8125rem] text-[#f29d93]">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="c-email" className="block font-mono text-[0.75rem] text-[#a0a09a] mb-2">
                  Email
                </label>
                <input
                  ref={emailRef}
                  id="c-email"
                  type="email"
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={form.email}
                  onBlur={() => handleBlur('email')}
                  onChange={(e) => {
                    const v = e.target.value;
                    setForm((p) => ({ ...p, email: v }));
                    if (errors.email && !validateField('email', v)) {
                      setErrors((p) => ({ ...p, email: undefined }));
                    }
                  }}
                  className="w-full min-h-[46px] px-0 py-2.5 text-base text-white bg-transparent border-b border-white/25 focus:outline-none focus:border-[var(--color-signal)] transition-colors"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'c-email-err' : undefined}
                />
                {errors.email && (
                  <p id="c-email-err" role="alert" className="mt-1.5 text-[0.8125rem] text-[#f29d93]">
                    {errors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="c-msg" className="block font-mono text-[0.75rem] text-[#a0a09a] mb-2">
                Message
              </label>
              <textarea
                ref={messageRef}
                id="c-msg"
                rows={4}
                required
                value={form.message}
                onBlur={() => handleBlur('message')}
                onChange={(e) => {
                  const v = e.target.value;
                  setForm((p) => ({ ...p, message: v }));
                  if (errors.message && !validateField('message', v)) {
                    setErrors((p) => ({ ...p, message: undefined }));
                  }
                }}
                className="w-full px-0 py-2.5 text-base text-white bg-transparent border-b border-white/25 focus:outline-none focus:border-[var(--color-signal)] transition-colors resize-y"
                aria-invalid={Boolean(errors.message)}
                aria-describedby={errors.message ? 'c-msg-err' : undefined}
              />
              {errors.message && (
                <p id="c-msg-err" role="alert" className="mt-1.5 text-[0.8125rem] text-[#f29d93]">
                  {errors.message}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={isSending}
                aria-busy={isSending}
                className="inline-flex items-center justify-center gap-2 min-h-[46px] px-7 py-2.5 text-[0.875rem] font-semibold text-[#0e0e0e] bg-[#ffffff] rounded-sm hover:bg-[var(--color-signal)] hover:text-white disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-[#ffffff] disabled:hover:text-[#0e0e0e] transition-colors duration-150 cursor-pointer"
              >
                {isSending && <CircleNotch size={16} className="animate-spin" />}
                <span>{isSending ? 'Sending...' : 'Send message'}</span>
              </button>
            </div>

            {status.kind === 'sent' && (
              <p
                role="status"
                aria-live="polite"
                className="text-[0.875rem] text-[#b7e4c7] font-medium"
              >
                {status.message}
              </p>
            )}

            {status.kind === 'error' && (
              <p
                role="alert"
                className="text-[0.875rem] text-[#f29d93] leading-relaxed"
              >
                {status.message}{' '}
                <a
                  href={status.mailtoHref}
                  className="underline underline-offset-4 text-white hover:text-[var(--color-signal)] transition-colors"
                >
                  Open email app
                </a>
                .
              </p>
            )}
          </form>
        </div>
      </div>

      <div className="max-w-[1280px] w-full mx-auto px-6 md:px-12 pt-8 mt-14 border-t border-white/12 flex flex-wrap items-center justify-between gap-4 text-[0.8125rem] font-mono text-[#969690]">
        <p>
          © {new Date().getFullYear()} {PROFILE.name}
        </p>
        <button
          type="button"
          onClick={onBackToTop}
          className="inline-flex items-center gap-1.5 text-[#d4d4ce] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowUp size={13} />
          Top
        </button>
      </div>
    </footer>
  );
}
