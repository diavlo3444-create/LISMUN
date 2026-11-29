import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BEGINNER_PATH,
  GUIDE_CATEGORIES,
  GUIDE_ENTRIES,
  MOTION_CHEAT_SHEET,
  getGuideEntry,
  searchGuideEntries,
} from './munGuideData';

test('Guide entry ids are unique and URL-safe', () => {
  const ids = GUIDE_ENTRIES.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate entry id found');
  for (const id of ids) {
    assert.match(id, /^[a-z0-9-]+$/, `unsafe id: ${id}`);
  }
});

test('Every entry has a valid category and non-empty content', () => {
  const categoryIds = new Set<string>(GUIDE_CATEGORIES.map((c) => c.id));
  for (const entry of GUIDE_ENTRIES) {
    assert.ok(categoryIds.has(entry.category), `bad category on ${entry.id}`);
    assert.ok(entry.term.trim().length > 0, `empty term on ${entry.id}`);
    assert.ok(entry.summary.trim().length > 0, `empty summary on ${entry.id}`);
    assert.ok(entry.details.length > 0, `no details on ${entry.id}`);
  }
});

test('Every category has at least one entry', () => {
  for (const category of GUIDE_CATEGORIES) {
    assert.ok(
      GUIDE_ENTRIES.some((entry) => entry.category === category.id),
      `empty category: ${category.id}`
    );
  }
});

test('All related ids, beginner path ids and cheat-sheet ids resolve to real entries', () => {
  for (const entry of GUIDE_ENTRIES) {
    for (const relatedId of entry.related ?? []) {
      assert.ok(getGuideEntry(relatedId), `${entry.id} -> missing related ${relatedId}`);
      assert.notEqual(relatedId, entry.id, `${entry.id} relates to itself`);
    }
  }
  for (const id of BEGINNER_PATH) {
    assert.ok(getGuideEntry(id), `beginner path missing ${id}`);
  }
  for (const row of MOTION_CHEAT_SHEET) {
    assert.ok(getGuideEntry(row.entryId), `cheat sheet missing ${row.entryId}`);
  }
});

test('Search finds the topics beginners ask about first', () => {
  const must = ['position paper', 'chair report', 'resolution', 'bloc', 'motion'];
  for (const term of must) {
    assert.ok(searchGuideEntries(term).length > 0, `no results for "${term}"`);
  }
  assert.ok(
    searchGuideEntries('chair report').some((entry) => entry.id === 'chair-report')
  );
  assert.equal(searchGuideEntries('zzzzqqqq').length, 0);
});

test('Search respects the category filter and is case-insensitive', () => {
  const documents = searchGuideEntries('', 'documents');
  assert.ok(documents.length > 0);
  assert.ok(documents.every((entry) => entry.category === 'documents'));
  assert.equal(
    searchGuideEntries('POSITION PAPER').length,
    searchGuideEntries('position paper').length
  );
});
