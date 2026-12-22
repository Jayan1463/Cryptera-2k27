import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignHouse,
  matchWorkshopFromIngredients,
  parseSecretSpell,
} from './recommender';

test('assignHouse assigns Obsidian Vault for security-focused deep solver', () => {
  const result = assignHouse({ interest: 'security', pace: 'deep', goal: 'prize' });
  assert.equal(result.house, 'slytherin');
  assert.equal(result.recommendations.length, 3);
  assert.ok(result.recommendations.some((e) => e.id === 'obsidian-ctf'));
});

test('assignHouse assigns Aether Archive for algorithms research scholars', () => {
  const result = assignHouse({ interest: 'algorithms', pace: 'deep', goal: 'publish' });
  assert.equal(result.house, 'ravenclaw');
  assert.ok(result.recommendations.some((e) => e.id === 'arcane-papers'));
});

test('matchWorkshopFromIngredients selects matching lab', () => {
  assert.equal(matchWorkshopFromIngredients(['amber-resin', 'starlight-glass']).id, 'shader-alchemy');
  assert.equal(matchWorkshopFromIngredients(['emerald-moss']).id, 'rust-wards');
  assert.equal(matchWorkshopFromIngredients(['silver-mercury']).id, 'neural-potions');
});

test('parseSecretSpell recognizes incantations case-insensitively', () => {
  assert.equal(parseSecretSpell('  LUMOS! ')?.id, 'lumos');
  assert.equal(parseSecretSpell('Wingardium Leviosa')?.id, 'wingardium');
  assert.equal(parseSecretSpell('Alohomora')?.id, 'alohomora');
  assert.equal(parseSecretSpell('banana'), null);
});
