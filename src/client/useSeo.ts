import { useEffect } from 'react';
import {
  resolveRouteSeo,
  SITE_NAME,
  type SiteVerificationTokens,
} from '../shared/seo';

function upsertMetaByName(name: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertMetaByProperty(property: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[property="${property}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function syncJsonLdScripts(items: Record<string, unknown>[]): void {
  document.head
    .querySelectorAll('script[data-seo-jsonld="true"]')
    .forEach((node) => node.remove());

  for (const item of items) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-seo-jsonld', 'true');
    script.text = JSON.stringify(item);
    document.head.appendChild(script);
  }
}

function readClientVerificationTokens(): SiteVerificationTokens {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> })
    .env;
  return {
    google: env?.VITE_GOOGLE_SITE_VERIFICATION?.trim() || undefined,
    bing: env?.VITE_BING_SITE_VERIFICATION?.trim() || undefined,
  };
}

export function useSeo(pathname: string): void {
  useEffect(() => {
    const seo = resolveRouteSeo(pathname);
    const verification = readClientVerificationTokens();

    document.title = seo.title;
    upsertMetaByName('description', seo.description);
    upsertMetaByName('robots', seo.robots);
    upsertCanonicalLink(seo.canonicalUrl);

    upsertMetaByProperty('og:type', seo.ogType);
    upsertMetaByProperty('og:site_name', SITE_NAME);
    upsertMetaByProperty('og:title', seo.title);
    upsertMetaByProperty('og:description', seo.description);
    upsertMetaByProperty('og:url', seo.canonicalUrl);
    upsertMetaByProperty('og:image', seo.ogImage);
    upsertMetaByProperty('og:image:alt', seo.ogImageAlt);

    upsertMetaByName('twitter:card', 'summary_large_image');
    upsertMetaByName('twitter:title', seo.title);
    upsertMetaByName('twitter:description', seo.description);
    upsertMetaByName('twitter:image', seo.ogImage);

    if (verification.google) {
      upsertMetaByName('google-site-verification', verification.google);
    }
    if (verification.bing) {
      upsertMetaByName('msvalidate.01', verification.bing);
    }

    syncJsonLdScripts(seo.jsonLd);
  }, [pathname]);
}
