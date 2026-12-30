import { useState } from 'react';
import { Linkedin, Phone, Sparkles, UserRound } from 'lucide-react';
import { pending, type Profile } from '../data/programme';

export function MemberPortrait({
  p,
  initials,
}: {
  p: Profile;
  initials?: string;
}) {
  const [failed, setFailed] = useState('');
  return (
    <div className="member-portrait" aria-hidden="true">
      {initials && <span className="monogram">{initials}</span>}
      {p.image && failed !== p.image ? (
        <img
          src={p.image}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={initials ? e => { e.currentTarget.dataset.ready = 'true'; } : undefined}
          onError={() => setFailed(p.image)}
        />
      ) : (
        !initials && (
          <>
            <UserRound />
            <Sparkles />
          </>
        )
      )}
    </div>
  );
}

export function MemberDetails({ p }: { p: Profile }) {
  const digits = p.phone.replace(/[\s()-]/g, '');
  const tel = /^\d{10}$/.test(digits) ? '+91' + digits : digits;
  return (
    <div className="channels">
      {/^[+]?[1-9]\d{6,14}$/.test(tel) ? (
        <a href={'tel:' + tel}>
          <Phone aria-hidden="true" />
          {p.phone}
        </a>
      ) : (
        <span>Phone · {pending}</span>
      )}
      {p.linkedin && (
        <a
          href={p.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${p.name}'s LinkedIn profile`}
        >
          <Linkedin aria-hidden="true" />
          LinkedIn
        </a>
      )}
    </div>
  );
}
