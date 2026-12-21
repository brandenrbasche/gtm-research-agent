// What to tell the rep when one of our API routes refuses a request.
//
// The Vercel Firewall rate limit (5 starts or builds a minute per IP) answers
// with 429 before our code runs, so that response isn't our JSON. Without this,
// reading it would throw and leave the button spinning.
// Doc: https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting

export async function errorMessage(response: Response, fallback: string): Promise<string> {
  if (response.status === 429) return "Too many requests in the last minute. Wait a moment, then try again.";

  const body = await response.json().catch(() => ({}));
  return body.error ?? fallback;
}
