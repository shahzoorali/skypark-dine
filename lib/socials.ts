/** Social profiles on the back of the loyalty card. Used by the form and the server. */

export type SocialKey = 'instagram' | 'x' | 'linkedin';

interface Social {
  label: string;
  hosts: string[];
  handle: RegExp;
  /** First parts of links that are not a person's profile (posts, reels, settings…). */
  notProfile: string[];
  url: (handle: string) => string;
}

export const socials: Record<SocialKey, Social> = {
  instagram: {
    label: 'Instagram',
    hosts: ['instagram.com', 'instagr.am'],
    handle: /^[A-Za-z0-9._]{1,30}$/,
    notProfile: ['p', 'reel', 'reels', 'tv', 'stories', 'explore', 'accounts', 'direct', 'share', 's'],
    url: h => `https://www.instagram.com/${h}`,
  },
  x: {
    label: 'X',
    hosts: ['x.com', 'twitter.com'],
    handle: /^[A-Za-z0-9_]{1,15}$/,
    notProfile: ['i', 'home', 'explore', 'search', 'settings', 'intent', 'share', 'messages', 'notifications', 'hashtag'],
    url: h => `https://x.com/${h}`,
  },
  linkedin: {
    label: 'LinkedIn',
    hosts: ['linkedin.com'],
    // Profile names can hold accents and other scripts (sent as %C3%A9 in links).
    handle: /^[\p{L}\p{M}\p{N}-]{3,100}$/u,
    notProfile: [],
    url: h => `https://www.linkedin.com/in/${encodeURIComponent(h)}`,
  },
};

export type SocialResult = { handle: string; error?: undefined } | { handle?: undefined; error: string };

/**
 * Takes whatever a guest types or pastes (@name, a profile link with or without
 * https and share codes, or shared text with a link in it) and returns the bare
 * profile name. Empty input gives an empty name.
 */
export function cleanSocial(key: SocialKey, input: unknown): SocialResult {
  const { label, hosts, handle: valid, notProfile } = socials[key];
  const text = typeof input === 'string' ? input.trim().slice(0, 1000) : '';
  if (!text) return { handle: '' };
  const wrong = { error: `That doesn’t look like ${key === 'linkedin' ? 'a' : 'an'} ${label} profile. Paste your profile link${key === 'linkedin' ? '' : ' or type your @name'}.` };

  const link = text.match(/(?:https?:\/\/|www\.)\S+/i)?.[0]
    ?? text.match(/^(?:[a-z0-9-]+\.)*(?:instagram\.com|instagr\.am|x\.com|twitter\.com|linkedin\.com)(?:\/\S*)?$/i)?.[0];
  let name = text;
  if (link) {
    let parts: string[];
    try {
      const url = new URL(/^https?:/i.test(link) ? link : `https://${link}`);
      const host = url.hostname.toLowerCase();
      if (!hosts.some(h => host === h || host.endsWith(`.${h}`))) return { error: `That link isn’t from ${label}.` };
      parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    } catch {
      return wrong;
    }
    if (key === 'linkedin') {
      if (parts[0]?.toLowerCase() !== 'in' || !parts[1] || parts[1] === 'me') return { error: 'Please use the link to your own LinkedIn profile (linkedin.com/in/…).' };
      name = parts[1];
    } else {
      if (!parts[0] || notProfile.includes(parts[0].toLowerCase())) return { error: `Please use the link to your ${label} profile, not a post or page.` };
      name = parts[0];
    }
  } else if (key === 'linkedin') {
    name = name.replace(/^\/?in\//i, '');
  }
  name = name.replace(/^@/, '').replace(/\/+$/, '').normalize('NFC');
  return valid.test(name) ? { handle: name } : wrong;
}
