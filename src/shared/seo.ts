export const SITE_URL = 'https://lismun.vercel.app';
export const SITE_NAME = 'LISMUN — Leadership International School MUN';
export const DEFAULT_OG_IMAGE_URL = `${SITE_URL}/assets/aistudio/WhatsApp_Image_2026-11-23_at_10.59.43_PM_9a2c95e7.jpeg`;
export const SITEMAP_LASTMOD = '2026-11-29';

export const INDEXABLE_ROUTES = ['/', '/learn', '/apply', '/privacy', '/terms'] as const;
export type IndexableRoute = (typeof INDEXABLE_ROUTES)[number];

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export const MUN_GUIDE_FAQS: GuideFaqItem[] = [
  {
    question: 'What is Model United Nations (MUN) and how does it work?',
    answer:
      'Model United Nations (MUN) is an academic simulation in which students represent countries or delegates on a committee modeled on the United Nations. Delegates research their assigned country’s policy, deliver speeches, debate global issues under formal rules of procedure, form alliances in caucuses, draft written resolutions, and vote on solutions.',
  },
  {
    question: 'What is LISMUN in Riyadh, Saudi Arabia?',
    answer:
      'LISMUN (Leadership International School Model United Nations) is the student Model United Nations conference hosted by Leadership International School in Riyadh, Saudi Arabia. LISMUN Session I convenes delegates, chairs, and student organizing teams for parliamentary debate, diplomatic training, and conference preparation.',
  },
  {
    question: 'Do I need prior Model UN experience to participate in LISMUN?',
    answer:
      'No prior Model United Nations experience is required. First-time delegates can use the LISMUN Beginner’s Guide and Delegate Handbook on this page to learn core MUN terms, motions, position papers, and resolution formatting before entering committee.',
  },
  {
    question: 'How do I write a MUN position paper?',
    answer:
      'A standard MUN position paper is a concise one-to-two page brief submitted before committee begins. It typically covers four parts: a clear overview of the committee topic, your assigned country’s national policy and past actions, international treaties or UN precedent relevant to the issue, and practical solutions your country supports.',
  },
  {
    question: 'What are the main rules of procedure in a MUN committee?',
    answer:
      'Committee sessions follow a structured cycle: roll call, setting the agenda, formal debate on the General Speakers List, moderated caucuses for focused short speeches, unmoderated caucuses for informal negotiation and resolution drafting, introducing draft resolutions and amendments, and formal voting procedure.',
  },
  {
    question: 'How do you write a MUN resolution?',
    answer:
      'A MUN resolution starts with a heading listing the committee, topic, sponsors, and signatories, followed by italicized preambulatory clauses ending with commas that frame the background, and numbered operative clauses ending with semicolons (and a final full stop) that propose concrete committee actions.',
  },
  {
    question: 'How can students apply to the LISMUN organizing team or prepare as a delegate?',
    answer:
      'Students interested in supporting Media, Volunteers, Press, or Security operations in Riyadh can submit an organizing team application at https://lismun.vercel.app/apply. Future delegates can prepare ahead of committee release using the MUN Delegate Handbook at https://lismun.vercel.app/learn.',
  },
];

export interface RouteSeoMetadata {
  pathname: string;
  indexable: boolean;
  title: string;
  description: string;
  canonicalUrl: string;
  robots: string;
  ogType: 'website' | 'article';
  ogImage: string;
  ogImageAlt: string;
  jsonLd: Record<string, unknown>[];
}

export interface SiteVerificationTokens {
  google?: string;
  bing?: string;
}

export function normalizeSeoPathname(rawPathname: string): string {
  const withoutQuery = (rawPathname || '/').split('?')[0].split('#')[0];
  if (!withoutQuery || withoutQuery === '/') return '/';
  const trimmed = withoutQuery.replace(/\/+$/, '');
  return trimmed || '/';
}

function buildOrganizationSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Leadership International School Model United Nations (LISMUN)',
    alternateName: ['LISMUN', 'LIS MUN', 'Leadership International School MUN'],
    url: `${SITE_URL}/`,
    logo: {
      '@type': 'ImageObject',
      url: DEFAULT_OG_IMAGE_URL,
    },
    description:
      'Leadership International School Model United Nations (LISMUN) is a student Model United Nations conference and diplomatic education initiative in Riyadh, Saudi Arabia.',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Riyadh',
      addressCountry: 'SA',
    },
    areaServed: [
      {
        '@type': 'City',
        name: 'Riyadh',
      },
      {
        '@type': 'Country',
        name: 'Saudi Arabia',
      },
    ],
  };
}

function buildWebSiteSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    alternateName: 'LISMUN Riyadh',
    url: `${SITE_URL}/`,
    inLanguage: 'en',
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
  };
}

function buildBreadcrumbSchema(
  items: Array<{ name: string; itemUrl: string }>
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: entry.name,
      item: entry.itemUrl,
    })),
  };
}

export function resolveRouteSeo(rawPathname: string): RouteSeoMetadata {
  const pathname = normalizeSeoPathname(rawPathname);

  if (pathname === '/') {
    const title = 'LISMUN | Model United Nations';
    const description =
      'Leadership International School Model United Nations (LISMUN) in Riyadh, Saudi Arabia. Apply to the organizing team or study the MUN Delegate Handbook.';
    return {
      pathname,
      indexable: true,
      title,
      description,
      canonicalUrl: `${SITE_URL}/`,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE_URL,
      ogImageAlt: 'Leadership International School MUN (LISMUN) Riyadh Official Emblem',
      jsonLd: [
        buildOrganizationSchema(),
        buildWebSiteSchema(),
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          '@id': `${SITE_URL}/#webpage`,
          url: `${SITE_URL}/`,
          name: title,
          description,
          inLanguage: 'en',
          isPartOf: { '@id': `${SITE_URL}/#website` },
          about: { '@id': `${SITE_URL}/#organization` },
          primaryImageOfPage: DEFAULT_OG_IMAGE_URL,
        },
        buildBreadcrumbSchema([{ name: 'Home', itemUrl: `${SITE_URL}/` }]),
      ],
    };
  }

  if (pathname === '/learn') {
    const title = 'MUN Delegate Handbook & Beginner’s Guide — LISMUN';
    const description =
      'Learn how Model United Nations works with LISMUN’s free MUN Delegate Handbook: rules of procedure, position papers, speeches, resolution writing, and glossary.';
    const url = `${SITE_URL}/learn`;
    return {
      pathname,
      indexable: true,
      title,
      description,
      canonicalUrl: url,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'article',
      ogImage: DEFAULT_OG_IMAGE_URL,
      ogImageAlt: 'LISMUN Model United Nations Delegate Handbook and Beginner Guide',
      jsonLd: [
        buildOrganizationSchema(),
        buildWebSiteSchema(),
        {
          '@context': 'https://schema.org',
          '@type': ['Article', 'LearningResource'],
          '@id': `${url}#article`,
          url,
          mainEntityOfPage: url,
          headline: 'Model United Nations (MUN) Delegate Handbook & Beginner’s Guide',
          name: title,
          description,
          inLanguage: 'en',
          image: DEFAULT_OG_IMAGE_URL,
          educationalLevel: 'Beginner and Intermediate High School Delegates',
          learningResourceType: 'Delegate Handbook and Rules of Procedure Guide',
          teaches: [
            'How Model United Nations works',
            'MUN rules of procedure and motions',
            'Writing a MUN position paper',
            'Delivering MUN speeches and yields',
            'Drafting and passing a MUN resolution',
          ],
          author: { '@id': `${SITE_URL}/#organization` },
          publisher: { '@id': `${SITE_URL}/#organization` },
          isPartOf: { '@id': `${SITE_URL}/#website` },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          '@id': `${url}#faq`,
          mainEntity: MUN_GUIDE_FAQS.map((faq) => ({
            '@type': 'Question',
            name: faq.question,
            acceptedAnswer: {
              '@type': 'Answer',
              text: faq.answer,
            },
          })),
        },
        buildBreadcrumbSchema([
          { name: 'Home', itemUrl: `${SITE_URL}/` },
          { name: 'MUN Delegate Handbook & Beginner’s Guide', itemUrl: url },
        ]),
      ],
    };
  }

  if (pathname === '/apply') {
    const title = 'Apply to the LISMUN Organizing Team — Riyadh, Saudi Arabia';
    const description =
      'Apply to join the LISMUN organizing team in Riyadh, Saudi Arabia across Media, Volunteers, Press, or Security for Leadership International School MUN Session I.';
    const url = `${SITE_URL}/apply`;
    return {
      pathname,
      indexable: true,
      title,
      description,
      canonicalUrl: url,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE_URL,
      ogImageAlt: 'Leadership International School MUN Organizing Team Applications',
      jsonLd: [
        buildOrganizationSchema(),
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description,
          inLanguage: 'en',
          isPartOf: { '@id': `${SITE_URL}/#website` },
          about: { '@id': `${SITE_URL}/#organization` },
        },
        buildBreadcrumbSchema([
          { name: 'Home', itemUrl: `${SITE_URL}/` },
          { name: 'Organizing Team Applications', itemUrl: url },
        ]),
      ],
    };
  }

  const directTrackSeo: Record<string, { label: string; description: string }> = {
    '/apply/security': {
      label: 'Security',
      description:
        'Apply directly to the LISMUN Security team in Riyadh, Saudi Arabia for Leadership International School MUN Session I.',
    },
    '/apply/press': {
      label: 'Press',
      description:
        'Apply directly to the LISMUN Press team in Riyadh, Saudi Arabia for Leadership International School MUN Session I.',
    },
    '/apply/volunteers': {
      label: 'Volunteers',
      description:
        'Apply directly to the LISMUN Volunteers team in Riyadh, Saudi Arabia for Leadership International School MUN Session I.',
    },
  };
  const directSeo = directTrackSeo[pathname];
  if (directSeo) {
    const title = `${directSeo.label} Team Application — LISMUN`;
    const url = `${SITE_URL}${pathname}`;
    return {
      pathname,
      indexable: true,
      title,
      description: directSeo.description,
      canonicalUrl: url,
      robots: 'index, follow, max-image-preview:large, max-snippet:-1',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE_URL,
      ogImageAlt: `Leadership International School MUN ${directSeo.label} Team Application`,
      jsonLd: [
        buildOrganizationSchema(),
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          '@id': `${url}#webpage`,
          url,
          name: title,
          description: directSeo.description,
          inLanguage: 'en',
          isPartOf: { '@id': `${SITE_URL}/#website` },
          about: { '@id': `${SITE_URL}/#organization` },
        },
        buildBreadcrumbSchema([
          { name: 'Home', itemUrl: `${SITE_URL}/` },
          { name: 'Organizing Team Applications', itemUrl: `${SITE_URL}/apply` },
          { name: `${directSeo.label} Application`, itemUrl: url },
        ]),
      ],
    };
  }

  if (pathname === '/privacy') {
    const title = 'Privacy Policy & Data Protection — LISMUN';
    const description =
      'Privacy policy and medical disclosure protections for delegates, chairs, and organizing team applicants at Leadership International School MUN in Riyadh.';
    const url = `${SITE_URL}/privacy`;
    return {
      pathname,
      indexable: true,
      title,
      description,
      canonicalUrl: url,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE_URL,
      ogImageAlt: 'LISMUN Privacy Policy',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          url,
          name: title,
          description,
          inLanguage: 'en',
          isPartOf: { '@id': `${SITE_URL}/#website` },
        },
        buildBreadcrumbSchema([
          { name: 'Home', itemUrl: `${SITE_URL}/` },
          { name: 'Privacy Policy', itemUrl: url },
        ]),
      ],
    };
  }

  if (pathname === '/terms') {
    const title = 'Conference Terms & Code of Conduct — LISMUN';
    const description =
      'Official conference terms, diplomatic conduct standards, and digital credential guidelines for Leadership International School MUN (LISMUN) in Riyadh, Saudi Arabia.';
    const url = `${SITE_URL}/terms`;
    return {
      pathname,
      indexable: true,
      title,
      description,
      canonicalUrl: url,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE_URL,
      ogImageAlt: 'LISMUN Conference Terms & Code of Conduct',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          url,
          name: title,
          description,
          inLanguage: 'en',
          isPartOf: { '@id': `${SITE_URL}/#website` },
        },
        buildBreadcrumbSchema([
          { name: 'Home', itemUrl: `${SITE_URL}/` },
          { name: 'Terms & Code of Conduct', itemUrl: url },
        ]),
      ],
    };
  }

  // Portal, login, onboarding, preview, and unknown paths remain non-indexable
  const portalTitleMap: Array<[string, string]> = [
    ['/portal', 'Portal Directory — LISMUN'],
    ['/login', 'Staff & Secretariat Sign In — LISMUN'],
    ['/super-admin', 'Super Admin Control — LISMUN'],
    ['/admin', 'Admin Secretariat Portal — LISMUN'],
    ['/head', 'Department Head Portal — LISMUN'],
    ['/eb', 'Executive Board Portal — LISMUN'],
    ['/staff', 'Staff Operations Portal — LISMUN'],
    ['/security', 'Security Operations Portal — LISMUN'],
    ['/volunteer', 'Volunteers Operations Portal — LISMUN'],
    ['/media', 'Media Operations Portal — LISMUN'],
    ['/press', 'Press Operations Portal — LISMUN'],
    ['/team-signup', 'Staff Account Registration — LISMUN'],
    ['/pass', 'Conference QR Pass — LISMUN'],
    ['/scanner', 'Security Scanner Workspace — LISMUN'],
    ['/setup', 'Initial Secretariat Setup — LISMUN'],
    ['/preview', 'Living Atlas Preview — LISMUN'],
  ];
  const matchedPortal = portalTitleMap.find(([prefix]) =>
    pathname.startsWith(prefix)
  );
  const title = matchedPortal?.[1] ?? 'LISMUN Conference Portal';
  const description =
    'Authenticated operations portal for Leadership International School Model United Nations (LISMUN) in Riyadh, Saudi Arabia.';

  return {
    pathname,
    indexable: false,
    title,
    description,
    canonicalUrl: `${SITE_URL}${pathname === '/' ? '/' : pathname}`,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE_URL,
    ogImageAlt: 'Leadership International School MUN (LISMUN)',
    jsonLd: [],
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function serializeJsonLdForHtml(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}

/**
 * Crawlable semantic HTML rendered inside <div id="root"> on static/initial HTTP responses
 * for non-JS search and AI crawlers. React createRoot immediately replaces #root on client mount.
 */
export function buildStaticRouteFallbackHtml(rawPathname: string): string {
  const pathname = normalizeSeoPathname(rawPathname);

  if (pathname === '/learn') {
    const faqHtml = MUN_GUIDE_FAQS.map(
      (faq) =>
        `<article><h3>${escapeHtmlAttr(faq.question)}</h3><p>${escapeHtmlAttr(
          faq.answer
        )}</p></article>`
    ).join('');

    return [
      '<main style="max-width:960px;margin:0 auto;padding:40px 24px;font-family:system-ui,sans-serif;color:#E8E1D2;background:#030914;">',
      '<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Delegate Handbook &amp; Beginner’s Guide</span></nav>',
      '<p>LISMUN · Leadership International School Model United Nations · Riyadh, Saudi Arabia</p>',
      '<h1>Model United Nations (MUN) Delegate Handbook &amp; Beginner’s Guide</h1>',
      '<p>A clear, structured Model United Nations handbook created by Leadership International School MUN (LISMUN) in Riyadh, Saudi Arabia. Learn how MUN works, how to prepare your country policy, how to write a position paper, deliver opening speeches, follow rules of procedure, and draft UN-style resolutions.</p>',
      '<section><h2>How Model United Nations Works</h2><p>In MUN, students act as delegates representing assigned countries inside committees modeled on United Nations organs. Sessions move through Roll Call, Setting the Agenda, General Speakers List speeches, Moderated Caucuses, Unmoderated Caucuses for bloc diplomacy, Working Papers, Draft Resolutions, Amendments, and formal Voting Procedure.</p></section>',
      '<section><h2>Core Delegate Preparation Guides</h2><ul><li><strong>How to Prepare &amp; Research:</strong> Review the committee Background Guide, your country’s official foreign policy, past UN treaties, and regional allies.</li><li><strong>MUN Position Paper Guide:</strong> Cover topic background, country policy, past international action, and proposed solutions in 1–2 concise pages.</li><li><strong>MUN Speeches &amp; Yields:</strong> Open with a clear hook, state national policy, propose solutions, and yield remaining time to the Chair, Questions, or Another Delegate.</li><li><strong>MUN Resolution Writing Guide:</strong> Combine a committee heading, comma-separated preambulatory clauses, and numbered operative clauses ending with semicolons and a final period.</li></ul></section>',
      `<section><h2>Frequently Asked Questions</h2>${faqHtml}</section>`,
      '<nav aria-label="Related LISMUN pages"><a href="/">LISMUN Riyadh Homepage</a> · <a href="/apply">Organizing Team Applications</a></nav>',
      '</main>',
    ].join('');
  }

  if (pathname === '/apply') {
    return [
      '<main style="max-width:960px;margin:0 auto;padding:40px 24px;font-family:system-ui,sans-serif;color:#E8E1D2;background:#030914;">',
      '<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Organizing Team Applications</span></nav>',
      '<h1>LIS MUN Organizing Team Applications — Riyadh, Saudi Arabia</h1>',
      '<p>Apply to join one of the four conference departments—Media, Volunteers, Press, or Security—for Leadership International School Model United Nations (LISMUN) Session I in Riyadh, Saudi Arabia.</p>',
      '<nav aria-label="Navigation"><a href="/">Return to LISMUN Homepage</a> · <a href="/learn">Read the MUN Delegate Handbook</a></nav>',
      '</main>',
    ].join('');
  }

  if (pathname === '/privacy') {
    return [
      '<main style="max-width:960px;margin:0 auto;padding:40px 24px;font-family:system-ui,sans-serif;color:#E8E1D2;background:#030914;">',
      '<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Privacy Policy</span></nav>',
      '<h1>Privacy Policy &amp; Medical Data Protection — LISMUN</h1>',
      '<p>Leadership International School MUN (LISMUN) in Riyadh collects delegate, chair, and staff application records strictly for conference administration, security credentialing, and emergency safety.</p>',
      '<a href="/">Return to LISMUN</a>',
      '</main>',
    ].join('');
  }

  if (pathname === '/terms') {
    return [
      '<main style="max-width:960px;margin:0 auto;padding:40px 24px;font-family:system-ui,sans-serif;color:#E8E1D2;background:#030914;">',
      '<nav aria-label="Breadcrumb"><a href="/">Home</a> / <span>Terms &amp; Code of Conduct</span></nav>',
      '<h1>Conference Terms &amp; Code of Conduct — LISMUN</h1>',
      '<p>Official terms of participation, diplomatic decorum standards, and credential verification rules for Leadership International School Model United Nations (LISMUN) in Riyadh, Saudi Arabia.</p>',
      '<a href="/">Return to LISMUN</a>',
      '</main>',
    ].join('');
  }

  if (pathname === '/') {
    return [
      '<main style="max-width:960px;margin:0 auto;padding:40px 24px;font-family:system-ui,sans-serif;color:#E8E1D2;background:#030914;">',
      '<p>Leadership International School Model United Nations (LISMUN) · Riyadh, Saudi Arabia · Session I</p>',
      '<h1>LISMUN — Model United Nations Conference in Riyadh, Saudi Arabia</h1>',
      '<p>Leadership International School Model United Nations (LISMUN) convenes student delegates in Riyadh, Saudi Arabia for Session I—an academic Model United Nations conference centered on parliamentary debate, international policy research, resolution drafting, and diplomatic leadership.</p>',
      '<section><h2>About LISMUN Riyadh</h2><p>LISMUN is organized by the Leadership International School MUN Secretariat in Riyadh, Saudi Arabia, supporting individual delegates, school delegations, and first-time participants through structured committees and an open educational Delegate Handbook.</p></section>',
      '<section><h2>MUN Delegate Handbook &amp; Beginner’s Guide</h2><p>Prepare for committee sessions with the <a href="/learn">LISMUN MUN Delegate Handbook &amp; Beginner’s Guide</a> covering rules of procedure, motions, position papers, diplomatic speeches, and resolution writing.</p></section>',
      '<section><h2>Committees &amp; Secretariat</h2><p>Session I committees are currently To Be Announced (TBA) ahead of official release. The Executive Board brings together student leadership appointments across Secretariat, Logistics, Security, Marketing, PR, Design, HR, Volunteers, Ceremonies, Media, Press, DCC, and IT directorates.</p></section>',
      '<nav aria-label="Primary LISMUN Links"><a href="/learn">MUN Delegate Handbook &amp; Beginner’s Guide</a> · <a href="/apply">Organizing Team Applications</a> · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms &amp; Code of Conduct</a></nav>',
      '</main>',
    ].join('');
  }

  return '';
}

export function injectRouteSeoIntoHtml(
  htmlTemplate: string,
  rawPathname: string,
  verification?: SiteVerificationTokens
): string {
  const seo = resolveRouteSeo(rawPathname);

  const headTags: string[] = [
    `<title>${escapeHtmlAttr(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:type" content="${escapeHtmlAttr(seo.ogType)}" />`,
    `<meta property="og:site_name" content="${escapeHtmlAttr(SITE_NAME)}" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(seo.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
    `<meta property="og:image:alt" content="${escapeHtmlAttr(seo.ogImageAlt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(seo.ogImage)}" />`,
  ];

  if (verification?.google?.trim()) {
    headTags.push(
      `<meta name="google-site-verification" content="${escapeHtmlAttr(
        verification.google.trim()
      )}" />`
    );
  }
  if (verification?.bing?.trim()) {
    headTags.push(
      `<meta name="msvalidate.01" content="${escapeHtmlAttr(
        verification.bing.trim()
      )}" />`
    );
  }

  for (const item of seo.jsonLd) {
    headTags.push(
      `<script type="application/ld+json" data-seo-jsonld="true">${serializeJsonLdForHtml(
        item
      )}</script>`
    );
  }

  const headBlock = `    <!-- SEO_META_START -->\n    ${headTags.join(
    '\n    '
  )}\n    <!-- SEO_META_END -->`;

  let output = htmlTemplate.replace(
    /<!-- SEO_META_START -->[\s\S]*?<!-- SEO_META_END -->/,
    headBlock
  );

  const fallbackMarkup = buildStaticRouteFallbackHtml(seo.pathname);
  if (fallbackMarkup && output.includes('<div id="root"></div>')) {
    output = output.replace(
      '<div id="root"></div>',
      `<div id="root"></div>\n    <noscript>${fallbackMarkup}</noscript>`
    );
  }

  return output;
}
