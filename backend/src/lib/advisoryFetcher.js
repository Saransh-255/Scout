/**
 * advisoryFetcher.js
 *
 * Fetches raw text content from travel advisory URLs defined in
 * advisorySources.js. Uses Node 18+ native fetch with timeout support.
 * Strips HTML to plain text so downstream consumers (Gemini prompts)
 * receive clean, token-efficient context.
 */

/** Maximum characters to keep from the extracted text (Gemini context budget). */
const MAX_CONTENT_LENGTH = 15000;

/** Fetch timeout in milliseconds. */
const FETCH_TIMEOUT_MS = 15_000;

/** User-Agent string identifying the bot to upstream servers. */
const USER_AGENT = 'ScoutTravelBot/1.0 (+https://github.com/scout-travel)';

// ---------------------------------------------------------------------------
// HTML → plain-text helpers
// ---------------------------------------------------------------------------

/**
 * Decode the most common HTML entities back to their literal characters.
 *
 * @param {string} text - Text that may contain HTML entities.
 * @returns {string} Text with entities replaced.
 */
function decodeHtmlEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

/**
 * Strip HTML tags, decode common entities, and collapse whitespace so the
 * result is clean, readable plain text suitable for an LLM context window.
 *
 * @param {string} html - Raw HTML string.
 * @returns {string} Plain text content.
 */
function stripHtml(html) {
  let text = html
    // Remove <script> and <style> blocks entirely (content + tags)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    // Replace <br>, <p>, <div>, <li>, heading closers with newlines for readability
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, '\n')
    // Strip all remaining HTML tags
    .replace(/<[^>]+>/g, ' ');

  // Decode entities after tags are gone
  text = decodeHtmlEntities(text);

  // Collapse runs of whitespace (spaces/tabs) within lines, then collapse
  // multiple blank lines into a single newline.
  text = text
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Fetch the advisory content for a single source and return a normalised
 * result object. This function never throws — network and parse errors are
 * captured and returned as `{ success: false, ... }`.
 *
 * @param {import('./advisorySources.js').AdvisorySource} source
 * @returns {Promise<Object>} Result with `success`, `source`, and either
 *   `content` (on success) or `error` (on failure), plus `fetchedAt`.
 */
export async function fetchAdvisoryContent(source) {
  const fetchedAt = new Date().toISOString();

  try {
    // Set up an abort controller for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    const response = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,text/plain,application/xhtml+xml',
      },
    });

    clearTimeout(timeoutId);

    // Reject non-2xx responses
    if (!response.ok) {
      return {
        success: false,
        source,
        error: `HTTP ${response.status} ${response.statusText}`,
        fetchedAt,
      };
    }

    const html = await response.text();
    let content = stripHtml(html);

    // Truncate to stay within the Gemini context budget
    if (content.length > MAX_CONTENT_LENGTH) {
      content = content.slice(0, MAX_CONTENT_LENGTH);
    }

    return { success: true, source, content, fetchedAt };
  } catch (err) {
    // Translate AbortError to a friendlier message
    const message =
      err.name === 'AbortError'
        ? `Request timed out after ${FETCH_TIMEOUT_MS / 1000}s`
        : err.message;

    return { success: false, source, error: message, fetchedAt };
  }
}

/**
 * Fetch advisory content from every source in parallel and return all
 * results (both successes and failures).
 *
 * @param {import('./advisorySources.js').AdvisorySource[]} sources
 * @returns {Promise<Object[]>} Array of result objects from fetchAdvisoryContent.
 */
export async function fetchAllAdvisories(sources) {
  const settled = await Promise.allSettled(
    sources.map((source) => fetchAdvisoryContent(source))
  );

  // Promise.allSettled never rejects — each entry is fulfilled with our
  // result object (which itself encodes success/failure).
  const results = settled.map((outcome) => outcome.value);

  const successCount = results.filter((r) => r.success).length;
  console.log(
    `[Advisory Fetcher] Fetched ${successCount}/${sources.length} sources successfully`
  );

  return results;
}
