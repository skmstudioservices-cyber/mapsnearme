import { defineMiddleware } from 'astro:middleware';

/**
 * Geo guard (3 Nov 2026, user rule): India-only traffic.
 * Refused outside India EXCEPT:
 *   - search-index crawlers (Google + Bing) - required for indexing
 *   - chat-retrieval agents (Claude-User, ChatGPT-User, OAI-SearchBot,
 *     Claude-SearchBot, Perplexity-User) - one fetch per human action
 * Training-only bots (GPTBot, ClaudeBot, CCBot...) are NOT allowed.
 * Cached for a year so repeat offenders cost zero CPU.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const cf: any = (context.request as any).cf || {};
  const country = String(cf.country || '');
  const ua = context.request.headers.get('user-agent') || '';
  // 11 Dec 2026 — audit crawlers added (ahrefsbot, semrushbot, dataforseobot).
  // Reason: the geo guard answered every non-India request with 403, and the
  // Ahrefs audit crawler is not an Indian client, so all 2,187 sitemap URLs
  // came back 403 and were reported as "2,188 4XX URLs". Pages has no D1 read
  // cost, so letting the two audit tools in costs requests only. Rollback:
  // remove the three names from this regex and restore the robots.txt blocks.
  const isAllowedCrawler =
    /googlebot|google-inspectiontool|adsbot-google|mediapartners-google|apis-google|googleother|storebot-google|bingbot|msnbot|adidxbot|claude-user|claude-searchbot|chatgpt-user|oai-searchbot|perplexity-user|ahrefsbot|semrushbot|dataforseobot/i.test(ua);

  if (country && country !== 'IN' && !isAllowedCrawler) {
    return new Response('Not available in your region', {
      status: 403,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        // 11 Dec 2026 — was `public, max-age=31536000, immutable`. A one-year
        // edge cache on a 403 pinned a blocked crawler to 403 even after the
        // block was lifted. A refusal must be re-evaluated, never cached.
        'cache-control': 'private, no-store',
        'x-robots-tag': 'noindex',
      },
    });
  }
  return next();
});
