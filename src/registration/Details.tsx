import { Plus, Trash2 } from 'lucide-react';
import {
  blankProfile,
  type EventOption,
  type Profile,
  type Track,
} from './api';

const fields = {
  name: 'Full name',
  email: 'Email address',
  phone: 'Phone number',
  college: 'College',
  department: 'Department',
  year_of_study: 'Year of study',
};
export function PersonFields({
  value,
  change,
  member = false,
  lookup = false,
}: {
  value: Profile;
  change: (value: Profile) => void;
  member?: boolean;
  lookup?: boolean;
}) {
  function field(key: keyof Profile, optional = false) {
    const type = key === 'email' ? 'email' : key === 'phone' ? 'tel' : 'text';
    const autocomplete = {
      name: 'name',
      email: 'email',
      phone: 'tel',
      college: 'organization',
      department: 'off',
      year_of_study: 'off',
    };
    return (
      <label>
        {fields[key]}
        <input
          type={type}
          required={!optional}
          autoComplete={member ? 'off' : autocomplete[key]}
          pattern={
            key === 'phone' ? '.*[0-9].*' : optional ? undefined : '.*\\S.*'
          }
          placeholder={key === 'year_of_study' ? 'e.g. 2nd Year' : undefined}
          value={value[key]}
          onChange={(e) => change({ ...value, [key]: e.target.value })}
        />
      </label>
    );
  }
  const academic = (
    <>
      {field('college', member)}
      {field('department', member)}
      {field('year_of_study', member)}
    </>
  );
  return (
    <>
      <div className="reg-fields">
        {!lookup && field('name')}
        {field('email')}
        {field('phone')}
        {!lookup && !member && academic}
      </div>
      {member && (
        <details className="reg-academic">
          <summary>College, department &amp; year (optional)</summary>
          <div className="reg-fields">{academic}</div>
        </details>
      )}
    </>
  );
}

export const blankExtras = {
  team_name: '',
  referral_code: '',
  heard_from: '',
  expectations: '',
  extra_notes: '',
};
export type Extras = typeof blankExtras;

export function Details({
  track,
  event,
  profile,
  onProfile,
  members,
  onMembers,
  extras,
  onExtras,
}: {
  track: Track;
  event: EventOption;
  profile: Profile;
  onProfile: (profile: Profile) => void;
  members: Profile[];
  onMembers: (members: Profile[]) => void;
  extras: Extras;
  onExtras: (extras: Extras) => void;
}) {
  const team = track === 'flagship' && event.max_team_size > 1;
  function optional(key: keyof Extras, label: string) {
    return (
      <label>
        {label} (optional)
        <input
          value={extras[key]}
          onChange={(e) => onExtras({ ...extras, [key]: e.target.value })}
        />
      </label>
    );
  }
  return (
    <>
      {team && (
        <div className="reg-team">
          <p>
            {members.length + 1} of {event.max_team_size} members · Minimum{' '}
            {event.min_team_size} including you
          </p>
          {optional('team_name', 'Team name')}
          <b>Team leader</b>
        </div>
      )}
      <PersonFields value={profile} change={onProfile} />
      {team && (
        <>
          {members.map((person, index) => (
            <fieldset className="reg-team" key={index}>
              <legend>Teammate {index + 1}</legend>
              <PersonFields
                member
                value={person}
                change={(value) =>
                  onMembers(members.map((p, i) => (index === i ? value : p)))
                }
              />
              {members.length + 1 > event.min_team_size && (
                <button
                  type="button"
                  onClick={() =>
                    onMembers(members.filter((_, i) => i !== index))
                  }
                >
                  <Trash2 size={16} />
                  Remove teammate {index + 1}
                </button>
              )}
            </fieldset>
          ))}
          {members.length + 1 < event.max_team_size && (
            <button
              className="reg-add"
              type="button"
              onClick={() => onMembers([...members, blankProfile])}
            >
              <Plus size={16} />
              Add teammate
            </button>
          )}
        </>
      )}
      <details className="reg-optional">
        <summary>Referral &amp; additional information (optional)</summary>
        <div className="reg-fields">
          {optional('referral_code', 'Referral code')}
          {track === 'workshop'
            ? optional('expectations', 'Workshop expectations')
            : optional('heard_from', 'How did you hear about us?')}
          {track === 'flagship' && optional('extra_notes', 'Extra notes')}
        </div>
      </details>
      <p className="reg-fine">
        Your profile and Cryptera ID will be saved on this device. You can clear
        them after registration.
      </p>
    </>
  );
}
