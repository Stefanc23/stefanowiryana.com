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
          target={label === 'GitHub' ? '_blank' : undefined}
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
