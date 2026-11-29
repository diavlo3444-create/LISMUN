import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GUIDE_BEGINNER_PATH,
  GUIDE_CATEGORIES,
  GUIDE_ENTRIES,
  GUIDE_MOTIONS,
  GUIDE_PHRASES,
  type GuideEntry,
} from './munGuideData';

function getGuideEntry(id: string): GuideEntry | undefined {
  return GUIDE_ENTRIES.find((entry) => entry.id === id);
}

function searchGuideEntries(query: string, category: string = 'all'): GuideEntry[] {
  const trimmed = query.trim().toLowerCase();
  return GUIDE_ENTRIES.filter((entry) => {
    if (category !== 'all' && entry.category !== category) return false;
    if (!trimmed) return true;
    const haystack = [
      entry.term,
      entry.summary,
      ...(entry.aka ?? []),
      ...entry.details,
      entry.example ?? '',
      entry.tip ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return trimmed.split(/\s+/).every((word) => haystack.includes(word));
  });
}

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

test('All related ids, beginner path ids, phrases, and motion rows resolve cleanly', () => {
  for (const entry of GUIDE_ENTRIES) {
    for (const relatedId of entry.related ?? []) {
      assert.ok(getGuideEntry(relatedId), `${entry.id} -> missing related ${relatedId}`);
      assert.notEqual(relatedId, entry.id, `${entry.id} relates to itself`);
    }
  }
  for (const id of GUIDE_BEGINNER_PATH) {
    assert.ok(getGuideEntry(id), `beginner path missing ${id}`);
  }
  for (const row of GUIDE_MOTIONS) {
    assert.ok(getGuideEntry(row.entryId), `motion row missing ${row.entryId}`);
  }
  assert.ok(GUIDE_PHRASES.length > 0);
});

test('Search finds the topics beginners ask about first', () => {
  const must = ['position paper', 'chair report', 'resolution', 'bloc', 'motion'];
  for (const term of must) {
    assert.ok(searchGuideEntries(term).length > 0, `no results for "${term}"`);
  }
  assert.ok(
    searchGuideEntries('chair report').some((entry: GuideEntry) => entry.id === 'chair-report')
  );
  assert.equal(searchGuideEntries('zzzzqqqq').length, 0);
});

test('Search respects the category filter and is case-insensitive', () => {
  const documents = searchGuideEntries('', 'documents');
  assert.ok(documents.length > 0);
  assert.ok(documents.every((entry: GuideEntry) => entry.category === 'documents'));
  assert.equal(
    searchGuideEntries('POSITION PAPER').length,
    searchGuideEntries('position paper').length
  );
});
