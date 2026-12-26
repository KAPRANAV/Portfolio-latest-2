import { useRef, useState, type FormEvent } from 'react';
import { ArrowUp, ArrowUpRight, Check, Copy } from '@phosphor-icons/react';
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

interface ContactProps {
  onBackToTop: () => void;
}

export function Contact({ onBackToTop }: ContactProps) {
  const [form, setForm] = useState<FormState>({ name: '', email: '', message: '' });
  const [touched, setTouched] = useState<Partial<Record<keyof FormState, boolean>>>({});
  const [errors, setErrors] = useState<FormErrors>({});
  const [copiedEmail, setCopiedEmail] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLTextAreaElement>(null);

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

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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

    const subject = encodeURIComponent(`Message from ${form.name.trim()}`);
    const body = encodeURIComponent(
      `Name: ${form.name.trim()}\nEmail: ${form.email.trim()}\n\n${form.message.trim()}`
    );
    const link = document.createElement('a');
    link.href = `mailto:${PROFILE.email}?subject=${subject}&body=${body}`;
    link.rel = 'noopener noreferrer';
    link.click();
    toast.success('Opening mail draft');
  };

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

            <button
              type="submit"
              className="inline-flex items-center justify-center min-h-[46px] px-7 py-2.5 text-[0.875rem] font-semibold text-[#0e0e0e] bg-[#ffffff] rounded-sm hover:bg-[var(--color-signal)] hover:text-white transition-colors duration-150 cursor-pointer"
            >
              Send message
            </button>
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
