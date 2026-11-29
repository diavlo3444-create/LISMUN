import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, ChevronDown, Lightbulb, Search, X } from 'lucide-react';
import { navigate } from '../client/router';
import {
  BEGINNER_PATH,
  GUIDE_CATEGORIES,
  GUIDE_DISCLAIMER,
  GUIDE_ENTRIES,
  MOTION_CHEAT_SHEET,
  SAY_IT_LIKE_A_DELEGATE,
  getGuideEntry,
  searchGuideEntries,
} from '../data/munGuideData';
import type { GuideCategoryId } from '../data/munGuideData';

type CategoryFilter = GuideCategoryId | 'all';

const PAGE_TITLE = 'MUN Beginner\u2019s Guide \u2014 LISMUN';

export const MunGuidePage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set());
  const pendingScrollId = useRef<string | null>(null);

  // Page title (restored on leave so the main site keeps its own title).
  useEffect(() => {
    const previous = document.title;
    document.title = PAGE_TITLE;
    window.scrollTo({ top: 0, behavior: 'auto' });
    return () => {
      document.title = previous;
    };
  }, []);

  const openEntry = useCallback((id: string) => {
    setQuery('');
    setCategory('all');
    setOpenIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    pendingScrollId.current = id;
    window.history.replaceState({}, '', `/learn#${id}`);
  }, []);

  // Deep link support: /learn#position-paper opens and scrolls to that entry.
  useEffect(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash && getGuideEntry(hash)) {
      openEntry(hash);
    }
  }, [openEntry]);

  // Scroll after the entry has rendered.
  useEffect(() => {
    const id = pendingScrollId.current;
    if (!id) return;
    const handle = window.setTimeout(() => {
      document
        .getElementById(`entry-${id}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      pendingScrollId.current = null;
    }, 60);
    return () => window.clearTimeout(handle);
  });

  const toggleEntry = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const results = useMemo(
    () => searchGuideEntries(query, category),
    [query, category]
  );

  const grouped = useMemo(() => {
    return GUIDE_CATEGORIES.map((cat) => ({
      category: cat,
      entries: results.filter((entry) => entry.category === cat.id),
    })).filter((group) => group.entries.length > 0);
  }, [results]);

  const isFiltering = query.trim() !== '' || category !== 'all';

  return (
    <div className="relative min-h-screen bg-[#030914] text-[#E8E1D2]">
      <div
        aria-hidden="true"
        className="atlas-engraving-grid pointer-events-none absolute inset-0 opacity-60"
      />

      {/* Top bar */}
      <header className="sticky top-0 z-40 border-b border-[#263D59]/55 bg-[#030914]/96 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-4 px-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 font-sans text-xs font-medium tracking-[0.14em] text-[#E8E1D2]/80 uppercase transition-colors hover:text-[#D5BD8B] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>LISMUN</span>
          </button>
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
            Beginner&rsquo;s Guide
          </p>
        </div>
      </header>

      <main className="relative z-[2] mx-auto max-w-[1100px] px-6 pb-24">
        {/* Hero */}
        <section className="pt-16 pb-10 md:pt-24">
          <p className="font-mono text-[11px] tracking-[0.22em] text-[#B89A62] uppercase">
            New to MUN? Start here
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] text-[#F3EDE0] md:text-6xl">
            Everything about Model UN, explained plainly.
          </h1>
          <p className="mt-5 max-w-2xl font-sans text-base leading-relaxed text-[#E8E1D2]/72">
            From &ldquo;what is a delegate?&rdquo; to position papers, chair
            reports, motions, blocs and resolutions. Every term has a simple
            definition, an example and a tip. Search for a word, browse a
            category, or follow the beginner path below.
          </p>
        </section>

        {/* Beginner path */}
        <section aria-labelledby="path-heading" className="pb-12">
          <h2
            id="path-heading"
            className="font-display text-2xl text-[#F3EDE0] md:text-3xl"
          >
            Your first eight terms
          </h2>
          <p className="mt-2 max-w-xl font-sans text-sm text-[#E8E1D2]/62">
            Read these in order and you will understand what happens in a
            committee room.
          </p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {BEGINNER_PATH.map((id, index) => {
              const entry = getGuideEntry(id);
              if (!entry) return null;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => openEntry(id)}
                    className="group flex h-full w-full flex-col items-start gap-2 border border-[#263D59]/70 bg-[#071426]/80 p-4 text-left transition-colors hover:border-[#B89A62]/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                  >
                    <span className="font-mono text-[11px] tracking-[0.18em] text-[#B89A62]">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="font-display text-lg leading-snug text-[#F3EDE0] group-hover:text-[#D5BD8B]">
                      {entry.term}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Search + filters */}
        <section
          aria-label="Search the guide"
          className="sticky top-16 z-30 -mx-6 border-y border-[#263D59]/45 bg-[#030914]/95 px-6 py-4 backdrop-blur"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#B89A62]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any term: position paper, bloc, yield, motion..."
              aria-label="Search the MUN guide"
              className="w-full border border-[#263D59] bg-[#071426] py-3 pr-10 pl-10 font-sans text-sm text-[#E8E1D2] placeholder:text-[#E8E1D2]/40 focus:border-[#D5BD8B] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-3 -translate-y-1/2 text-[#E8E1D2]/60 hover:text-[#D5BD8B]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            <FilterChip
              active={category === 'all'}
              onClick={() => setCategory('all')}
              label={`All (${GUIDE_ENTRIES.length})`}
            />
            {GUIDE_CATEGORIES.map((cat) => (
              <FilterChip
                key={cat.id}
                active={category === cat.id}
                onClick={() => setCategory(cat.id)}
                label={cat.label}
              />
            ))}
          </div>
        </section>

        {/* Glossary */}
        <section aria-label="Glossary" className="pt-10">
          {isFiltering && (
            <p
              className="mb-6 font-mono text-[11px] tracking-[0.16em] text-[#E8E1D2]/55 uppercase"
              role="status"
            >
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </p>
          )}

          {grouped.length === 0 && (
            <div className="border border-[#263D59]/70 bg-[#071426]/70 p-8 text-center">
              <p className="font-display text-2xl text-[#F3EDE0]">
                Nothing matches that search.
              </p>
              <p className="mt-2 font-sans text-sm text-[#E8E1D2]/65">
                Try a shorter word, like &ldquo;motion&rdquo; or
                &ldquo;paper&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="atlas-btn-gold mt-5 bg-[#071426] px-4 py-2 font-sans text-xs font-medium tracking-[0.14em] text-[#E8E1D2] uppercase"
              >
                Show everything
              </button>
            </div>
          )}

          {grouped.map(({ category: cat, entries }) => (
            <div key={cat.id} className="mb-14">
              <div className="mb-5 border-b border-[#B89A62]/25 pb-3">
                <p className="font-mono text-[11px] tracking-[0.2em] text-[#B89A62] uppercase">
                  Part {cat.roman}
                </p>
                <h2 className="mt-1 font-display text-3xl text-[#F3EDE0]">
                  {cat.label}
                </h2>
                <p className="mt-1 font-sans text-sm text-[#E8E1D2]/62">
                  {cat.blurb}
                </p>
              </div>

              <ul className="space-y-3">
                {entries.map((entry) => {
                  const isOpen = openIds.has(entry.id);
                  const panelId = `panel-${entry.id}`;
                  return (
                    <li
                      key={entry.id}
                      id={`entry-${entry.id}`}
                      className={`scroll-mt-48 border bg-[#071426]/80 transition-colors ${
                        isOpen ? 'border-[#B89A62]/60' : 'border-[#263D59]/70'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleEntry(entry.id)}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        className="flex w-full items-start justify-between gap-4 p-5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
                      >
                        <span>
                          <span className="block font-display text-xl text-[#F3EDE0]">
                            {entry.term}
                          </span>
                          <span className="mt-1.5 block font-sans text-sm leading-relaxed text-[#E8E1D2]/72">
                            {entry.summary}
                          </span>
                        </span>
                        <ChevronDown
                          aria-hidden="true"
                          className={`mt-1 h-5 w-5 shrink-0 text-[#B89A62] transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div
                          id={panelId}
                          className="border-t border-[#263D59]/55 px-5 pt-4 pb-5"
                        >
                          <div className="space-y-3">
                            {entry.details.map((paragraph) => (
                              <p
                                key={paragraph}
                                className="font-sans text-sm leading-relaxed text-[#E8E1D2]/82"
                              >
                                {paragraph}
                              </p>
                            ))}
                          </div>

                          {entry.example && (
                            <div className="mt-4 border-l-2 border-[#83B5ED]/60 bg-[#030914]/60 p-3.5">
                              <p className="font-mono text-[10px] tracking-[0.18em] text-[#83B5ED] uppercase">
                                Example
                              </p>
                              <p className="mt-1 font-sans text-sm leading-relaxed text-[#E8E1D2]/80">
                                {entry.example}
                              </p>
                            </div>
                          )}

                          {entry.tip && (
                            <div className="mt-3 flex gap-2.5 border-l-2 border-[#D5BD8B]/70 bg-[#030914]/60 p-3.5">
                              <Lightbulb
                                aria-hidden="true"
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#D5BD8B]"
                              />
                              <div>
                                <p className="font-mono text-[10px] tracking-[0.18em] text-[#D5BD8B] uppercase">
                                  Beginner tip
                                </p>
                                <p className="mt-1 font-sans text-sm leading-relaxed text-[#E8E1D2]/80">
                                  {entry.tip}
                                </p>
                              </div>
                            </div>
                          )}

                          {entry.aka && entry.aka.length > 0 && (
                            <p className="mt-4 font-sans text-xs text-[#E8E1D2]/50">
                              Also called: {entry.aka.join(', ')}
                            </p>
                          )}

                          {entry.related && entry.related.length > 0 && (
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                                Related
                              </span>
                              {entry.related.map((relatedId) => {
                                const related = getGuideEntry(relatedId);
                                if (!related) return null;
                                return (
                                  <button
                                    key={relatedId}
                                    type="button"
                                    onClick={() => openEntry(relatedId)}
                                    className="border border-[#263D59] px-2.5 py-1 font-sans text-xs text-[#E8E1D2]/80 transition-colors hover:border-[#B89A62] hover:text-[#D5BD8B]"
                                  >
                                    {related.term}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        {/* Quick references (hidden while searching so results stay focused) */}
        {!isFiltering && (
          <>
            <section aria-labelledby="motions-heading" className="pt-4 pb-14">
              <h2
                id="motions-heading"
                className="font-display text-3xl text-[#F3EDE0]"
              >
                Motions cheat sheet
              </h2>
              <p className="mt-2 max-w-xl font-sans text-sm text-[#E8E1D2]/62">
                The motions you will use most. Vote requirements vary, so check
                your conference&rsquo;s rules.
              </p>
              <div className="mt-6 overflow-x-auto border border-[#263D59]/70">
                <table className="w-full min-w-[620px] border-collapse text-left">
                  <thead>
                    <tr className="bg-[#071426] font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                      <th scope="col" className="p-3.5 font-normal">
                        Motion
                      </th>
                      <th scope="col" className="p-3.5 font-normal">
                        What it does
                      </th>
                      <th scope="col" className="p-3.5 font-normal">
                        Usual vote
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {MOTION_CHEAT_SHEET.map((row) => (
                      <tr
                        key={row.motion}
                        className="border-t border-[#263D59]/50 font-sans text-sm"
                      >
                        <td className="p-3.5">
                          <button
                            type="button"
                            onClick={() => openEntry(row.entryId)}
                            className="text-left font-medium text-[#F3EDE0] underline decoration-[#B89A62]/50 underline-offset-4 hover:text-[#D5BD8B]"
                          >
                            {row.motion}
                          </button>
                        </td>
                        <td className="p-3.5 text-[#E8E1D2]/75">{row.purpose}</td>
                        <td className="p-3.5 text-[#E8E1D2]/75">
                          {row.typicalVote}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-labelledby="phrases-heading" className="pb-14">
              <h2
                id="phrases-heading"
                className="font-display text-3xl text-[#F3EDE0]"
              >
                Say it like a delegate
              </h2>
              <p className="mt-2 max-w-xl font-sans text-sm text-[#E8E1D2]/62">
                Phrases you can copy for your first session.
              </p>
              <dl className="mt-6 grid gap-3 md:grid-cols-2">
                {SAY_IT_LIKE_A_DELEGATE.map((row) => (
                  <div
                    key={row.situation}
                    className="border border-[#263D59]/70 bg-[#071426]/80 p-4"
                  >
                    <dt className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                      {row.situation}
                    </dt>
                    <dd className="mt-1.5 font-sans text-sm leading-relaxed text-[#E8E1D2]/85">
                      {row.phrase}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          </>
        )}

        {/* Disclaimer + CTA */}
        <section className="border-t border-[#B89A62]/25 pt-10">
          <div className="flex gap-3">
            <BookOpen
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-[#B89A62]"
            />
            <p className="max-w-2xl font-sans text-sm leading-relaxed text-[#E8E1D2]/65">
              {GUIDE_DISCLAIMER}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="atlas-btn-gold mt-8 bg-[#071426] px-5 py-3 font-sans text-xs font-medium tracking-[0.14em] text-[#E8E1D2] uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B]"
          >
            Back to LISMUN
          </button>
        </section>
      </main>
    </div>
  );
};

const FilterChip: React.FC<{
  active: boolean;
  onClick: () => void;
  label: string;
}> = ({ active, onClick, label }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`border px-3 py-1.5 font-sans text-xs tracking-[0.06em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B] ${
      active
        ? 'border-[#D5BD8B] bg-[#D5BD8B]/12 text-[#D5BD8B]'
        : 'border-[#263D59] text-[#E8E1D2]/75 hover:border-[#B89A62]/70 hover:text-[#E8E1D2]'
    }`}
  >
    {label}
  </button>
);
