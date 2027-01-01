import { Github, Linkedin, Phone } from 'lucide-react';
import { developers } from '../data/programme';
import { portraits } from '../data/developerPortraits';

export function DeveloperCaption({
  index,
  onOpen,
}: {
  index: number;
  onOpen?: () => void;
}) {
  const { name, phone, linkedin } = developers[index];
  const { github, fullName } = portraits[index];
  return (
    <>
      <h3 className={name.length > 14 ? 'long-name' : undefined}>{name}</h3>
      <div className="card-role">Developer</div>
      <div className="developer-socials">
        <span className="channels">
          <a
            href={github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={name + ' on GitHub'}
            title={name + ' on GitHub'}
          >
            <Github aria-hidden="true" />
          </a>
          <a
            href={linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={name + ' on LinkedIn'}
            title={name + ' on LinkedIn'}
          >
            <Linkedin aria-hidden="true" />
          </a>
        </span>
      </div>
      {!onOpen ? (
        <a
          className="profile-action"
          href={'tel:+91' + phone}
          aria-label={'Call ' + (fullName || name)}
        >
          <Phone aria-hidden="true" />
          {phone}
        </a>
      ) : (
        <button
          type="button"
          className="open-architect"
          onClick={onOpen}
          aria-label={name + ' — View Profile'}
        >
          <span className="profile-action">View Profile</span>
        </button>
      )}
    </>
  );
}
