/**
 * Shared HTTP, CORS, and response utilities for Scout Backend API handlers.
 * Follows DRY and KISS principles.
 */

/**
 * Sets standard CORS headers and handles preflight OPTIONS requests.
 * Returns true if the request was an OPTIONS preflight and has been completed.
 */
export function handleCors(
  req,
  res,
  allowedMethods = 'GET,OPTIONS'
) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', allowedMethods);
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return true;
  }
  return false;
}

/**
 * Standard 405 Method Not Allowed response.
 */
export function methodNotAllowed(res, allowed = ['GET']) {
  return res.status(405).json({
    success: false,
    error: `Method Not Allowed. Allowed methods: ${allowed.join(', ')}`,
  });
}

