import { ArrowUpRight, Mail } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentProps } from 'react';
import type { Profile } from '@/lib/content';

export const previewPath = '/studio/preview';

export function ScreenLink({
  href,
  ...rest
}: Omit<ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const preview = usePathname().startsWith(previewPath);
  const path = preview ? previewPath + (href === '/' ? '' : href) : href;
  return (
    <Link
      href={path}
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault();
        if (window.location.pathname !== path)
          window.history.pushState(null, '', path);
      }}
      {...rest}
    />
  );
}

function GitHub() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 .8a11.45 11.45 0 0 0-3.62 22.3c.57.1.78-.25.78-.55v-2.12c-3.19.69-3.86-1.36-3.86-1.36-.52-1.32-1.27-1.67-1.27-1.67-1.04-.72.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.02 1.75 2.69 1.24 3.34.95.1-.74.4-1.24.73-1.53-2.54-.29-5.21-1.27-5.21-5.65 0-1.25.44-2.27 1.18-3.07-.12-.3-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.17 1.83-.5 3.83-.5 5.7 0 2.17-1.48 3.14-1.17 3.14-1.17.63 1.58.23 2.74.11 3.04.74.8 1.18 1.82 1.18 3.07 0 4.39-2.67 5.36-5.22 5.64.41.36.78 1.05.78 2.12v3.14c0 .31.2.66.79.55A11.45 11.45 0 0 0 12 .8Z" />
    </svg>
  );
}

function LinkedIn() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M3.4 1.5h17.2a1.9 1.9 0 0 1 1.9 1.9v17.2a1.9 1.9 0 0 1-1.9 1.9H3.4a1.9 1.9 0 0 1-1.9-1.9V3.4a1.9 1.9 0 0 1 1.9-1.9ZM5 9h3.1v10H5zm1.55-5A1.8 1.8 0 1 1 6.54 7.6 1.8 1.8 0 0 1 6.55 4ZM10 9v10h3.1v-5c0-1.33.24-2.59 1.92-2.59 1.63 0 1.65 1.51 1.65 2.68V19H19.8v-5.58c0-2.75-.59-4.68-3.63-4.68a3.35 3.35 0 0 0-3.08 1.68V9z"
      />
    </svg>
  );
}

function Instagram() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="2" y="2" width="20" height="20" rx="6" />
      <circle cx="12" cy="12" r="4.6" />
      <circle cx="17.8" cy="6.3" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

function XLogo() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M1 2h6.8l5.4 7.2L19.5 2H22l-7.7 8.7L23 22h-6.8l-5.9-7.8L3.5 22H1l8.2-9.3L1 2Zm3.6 1.8L17 20.2h2.4L6.9 3.8Z"
      />
    </svg>
  );
}

function YouTube() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
      <path
        fillRule="evenodd"
        d="M12 4C2 4 1 4 1 12s1 8 11 8 11 0 11-8-1-8-11-8ZM10 8.5v7l6-3.5Z"
      />
    </svg>
  );
}

function Facebook() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
      <path d="M23 12A11 11 0 1 0 10 22.82V15H7v-3.5h3V9c0-3.2 1.9-5 4.9-5 1.1 0 2.2.1 2.8.25v3.1H16c-1.6 0-2.1.75-2.1 2.1v2.05h3.55L16.9 15h-3v7.83A11 11 0 0 0 23 12Z" />
    </svg>
  );
}

function TikTok() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor">
      <path d="M13 2h3.6A5.4 5.4 0 0 0 22 7.4V11a9 9 0 0 1-5.4-1.8v6.2a6.8 6.8 0 1 1-6-6.75v3.7A3.2 3.2 0 1 0 13 15.4Z" />
    </svg>
  );
}

export function Contacts({
  profile,
  full = false,
}: {
  profile: Profile;
  full?: boolean;
}) {
  const contacts = [
    {
      label: 'Email',
      url: profile.email && 'mailto:' + profile.email,
      Icon: Mail,
    },
    {
      label: 'LinkedIn',
      url: profile.linkedin.replace(
        /^https:\/\/(?:www\.)?linkedin\.com\/in\/stefanowiryana\/?$/i,
        'https://linkedin.com/in/stefanowiryana',
      ),
      Icon: LinkedIn,
    },
    { label: 'GitHub', url: profile.github, Icon: GitHub },
    { label: 'Instagram', url: profile.instagram, Icon: Instagram },
    { label: 'X', url: profile.x, Icon: XLogo },
    { label: 'YouTube', url: profile.youtube, Icon: YouTube },
    { label: 'Facebook', url: profile.facebook, Icon: Facebook },
    { label: 'TikTok', url: profile.tiktok, Icon: TikTok },
  ].filter((link) => link.url);
  if (!contacts.length) return null;
  return (
    <nav aria-label="Contact" className={full ? 'contacts full' : 'contacts'}>
      {contacts.map(({ label, url, Icon }) => (
        <a
          key={label}
          href={url}
          aria-label={
            full && label === 'Email' ? 'Email ' + profile.email : label
          }
          title={label === 'Email' ? profile.email : label}
          target={
            label === 'Email' || label === 'LinkedIn' ? undefined : '_blank'
          }
          rel="noreferrer"
        >
          <Icon aria-hidden />
          {full && (
            <>
              {label === 'Email' ? profile.email : label}{' '}
              <ArrowUpRight aria-hidden />
            </>
          )}
        </a>
      ))}
    </nav>
  );
}
