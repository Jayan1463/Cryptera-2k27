import test from 'node:test';
import assert from 'node:assert/strict';
import {
  deserializePasses,
  generatePassId,
  serializePasses,
  validateRegistration,
} from './registration';

test('validateRegistration catches missing and invalid fields', () => {
  const result = validateRegistration({
    fullName: 'A',
    email: 'not-an-email',
    college: 'X',
    phone: '123',
    yearOfStudy: '',
    selectedEventIds: [],
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.fullName);
  assert.ok(result.errors.email);
  assert.ok(result.errors.college);
  assert.ok(result.errors.phone);
  assert.ok(result.errors.yearOfStudy);
  assert.ok(result.errors.selectedEventIds);
});

test('validateRegistration passes for valid symposium entry', () => {
  const result = validateRegistration({
    fullName: 'Aarav Krishnan',
    email: 'aarav@college.edu',
    college: 'PSG Institute of Technology',
    phone: '+91 9876543210',
    yearOfStudy: '3rd Year',
    selectedEventIds: ['spell-hackathon'],
  });
  assert.equal(result.valid, true);
  assert.equal(Object.keys(result.errors).length, 0);
});

test('pass ID and serialization round-trip cleanly', () => {
  const passId = generatePassId('Aarav', 123456);
  assert.match(passId, /^CRY27-AARA-23456$/);

  const records = [
    {
      passId,
      createdAt: '2027-01-01T00:00:00.000Z',
      fullName: 'Aarav Krishnan',
      email: 'aarav@college.edu',
      college: 'PSG Institute of Technology',
      phone: '9876543210',
      yearOfStudy: '3rd Year',
      selectedEventIds: ['spell-hackathon'],
    },
  ];
  const roundTripped = deserializePasses(serializePasses(records));
  assert.equal(roundTripped.length, 1);
  assert.equal(roundTripped[0].passId, passId);
  assert.deepEqual(deserializePasses('{invalid'), []);
});
