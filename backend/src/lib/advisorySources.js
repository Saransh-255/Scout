/**
 * advisorySources.js
 *
 * Defines the registry of travel advisory data sources for the Scout MVP.
 * Each source points to a government or official travel advisory page for a
 * specific country (and optionally city). The fetcher pipeline consumes these
 * source objects to pull latest safety information that Gemini can reference
 * when generating or healing itineraries.
 */

/**
 * @typedef {Object} AdvisorySource
 * @property {string}      id         - Unique identifier for this source.
 * @property {string}      url        - Full URL of the advisory page.
 * @property {string}      country    - Target country name.
 * @property {string|null} city       - Specific city, or null for country-wide.
 * @property {string}      sourceType - Classification of the source.
 * @property {string}      name       - Human-readable label.
 */

/** @type {AdvisorySource[]} */
export const ADVISORY_SOURCES = [
  {
    id: 'uk-fcdo-france',
    url: 'https://www.gov.uk/foreign-travel-advice/france/safety-and-security',
    country: 'France',
    city: null,
    sourceType: 'government_advisory',
    name: 'UK FCDO – France Safety & Security',
  },
  {
    id: 'uk-fcdo-italy',
    url: 'https://www.gov.uk/foreign-travel-advice/italy/safety-and-security',
    country: 'Italy',
    city: null,
    sourceType: 'government_advisory',
    name: 'UK FCDO – Italy Safety & Security',
  },
  {
    id: 'uk-fcdo-thailand',
    url: 'https://www.gov.uk/foreign-travel-advice/thailand/safety-and-security',
    country: 'Thailand',
    city: null,
    sourceType: 'government_advisory',
    name: 'UK FCDO – Thailand Safety & Security',
  },
];

/**
 * Return all advisory sources that match the given country name
 * (case-insensitive comparison).
 *
 * @param {string} country - Country name to filter by.
 * @returns {AdvisorySource[]} Matching source objects (empty array if none).
 */
export function getSourcesForCountry(country) {
  const normalized = country.toLowerCase();
  return ADVISORY_SOURCES.filter(
    (source) => source.country.toLowerCase() === normalized
  );
}
