import assert from 'node:assert/strict';
import test from 'node:test';
import { filterUniversities, getUniversitiesForCountry } from './universities.ts';

test('getUniversitiesForCountry returns rich Philippines list and handles case', () => {
  const ph = getUniversitiesForCountry('Philippines');
  assert.ok(ph.length >= 50, `Expected >= 50 PH schools, got ${ph.length}`);
  assert.equal(getUniversitiesForCountry('philippines').length, ph.length);
  assert.deepEqual(getUniversitiesForCountry('Unknownland'), []);
});

test('filterUniversities matches by full name, acronym, and city', () => {
  const pup = filterUniversities('Philippines', 'PUP');
  assert.ok(pup.some((u) => u.name.includes('Polytechnic University of the Philippines')));

  const cebu = filterUniversities('Philippines', 'Cebu');
  assert.ok(cebu.some((u) => u.name.includes('University of San Carlos')));

  const mit = filterUniversities('United States', 'MIT');
  assert.ok(mit.some((u) => u.name.includes('Massachusetts Institute of Technology')));
});
