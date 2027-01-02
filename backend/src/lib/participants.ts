import type { D1Database } from '@cloudflare/workers-types';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export function normalizeTxnId(txn: string): string {
  return txn.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export interface ParticipantInput {
  name: string;
  email: string;
  phone: string;
  college?: string;
  department?: string;
  year_of_study?: string;
  heard_from?: string[];
  referral_code?: string;
}

interface ParticipantRow {
  id: number;
  cryptera_id: string | null;
}

function crypteraIdFor(id: number): string {
  return `CRY27-${String(id).padStart(6, '0')}`;
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

async function updateParticipant(
  db: D1Database,
  existing: ParticipantRow,
  input: ParticipantInput,
): Promise<{ id: number; cryptera_id: string; is_new: false }> {
  const fields: Record<string, string> = {
    name: input.name.trim(),
    email: normalizeEmail(input.email),
    phone: normalizePhone(input.phone),
  };
  const college = nonEmpty(input.college);
  const department = nonEmpty(input.department);
  const yearOfStudy = nonEmpty(input.year_of_study);
  const referralCode = nonEmpty(input.referral_code);
  const heardFrom = input.heard_from
    ?.map((item) => item.trim())
    .filter(Boolean);

  if (college) fields.college = college;
  if (department) fields.department = department;
  if (yearOfStudy) fields.year_of_study = yearOfStudy;
  if (heardFrom?.length) fields.heard_from = JSON.stringify(heardFrom);
  if (referralCode) fields.referral_code = referralCode;

  const assignments = Object.keys(fields).map((field) => `${field} = ?`);
  const values: string[] = Object.values(fields);
  const crypteraId = existing.cryptera_id || crypteraIdFor(existing.id);
  if (!existing.cryptera_id) {
    assignments.push('cryptera_id = ?');
    values.push(crypteraId);
  }
  assignments.push("updated_at = datetime('now')");

  await db
    .prepare(`UPDATE participants SET ${assignments.join(', ')} WHERE id = ?`)
    .bind(...values, existing.id)
    .run();

  return { id: existing.id, cryptera_id: crypteraId, is_new: false };
}

export async function upsertParticipant(
  db: D1Database,
  input: ParticipantInput,
): Promise<{ id: number; cryptera_id: string; is_new: boolean }> {
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  if (!name || !email || !phone) {
    throw new Error('Participant name, email, and phone are required.');
  }

  const existing = await db
    .prepare(
      `SELECT id, cryptera_id FROM participants WHERE email = ? LIMIT 1`,
    )
    .bind(email)
    .first<ParticipantRow>();
  if (existing) return updateParticipant(db, existing, input);

  const heardFrom = input.heard_from
    ?.map((item) => item.trim())
    .filter(Boolean);
  let created: { id: number } | null;
  try {
    created = await db
      .prepare(
        `INSERT INTO participants
         (name, email, phone, college, department, year_of_study,
          heard_from, referral_code)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING id`,
      )
      .bind(
        name,
        email,
        phone,
        nonEmpty(input.college) ?? '',
        nonEmpty(input.department) ?? '',
        nonEmpty(input.year_of_study) ?? '',
        JSON.stringify(heardFrom ?? []),
        nonEmpty(input.referral_code) ?? '',
      )
      .first<{ id: number }>();
  } catch (error) {
    if (!(error instanceof Error) || !/UNIQUE constraint failed/i.test(error.message)) {
      throw error;
    }
    const raced = await db
      .prepare(
        `SELECT id, cryptera_id FROM participants WHERE email = ? LIMIT 1`,
      )
      .bind(email)
      .first<ParticipantRow>();
    if (!raced) throw error;
    return updateParticipant(db, raced, input);
  }

  if (!created) throw new Error('Participant insert returned no row.');
  const crypteraId = crypteraIdFor(created.id);
  await db
    .prepare(`UPDATE participants SET cryptera_id = ? WHERE id = ?`)
    .bind(crypteraId, created.id)
    .run();
  return { id: created.id, cryptera_id: crypteraId, is_new: true };
}
