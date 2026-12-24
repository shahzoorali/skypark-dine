const PATHS = {
  today: <><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>,
  live: <><path d="M4 10h16M6 10v9M18 10v9M12 10v5" /><path d="M8 6.5c0-1.5 8-1.5 8 0" /></>,
  orders: <><path d="M5 3h14v18l-2.3-1.6L14.3 21 12 19.4 9.7 21l-2.4-1.6L5 21z" /><path d="M9 8h6M9 12h6" /></>,
  members: <path d="M12 20.500S3.500 15.600 3.500 9.500A4.500 4.500 0 0112 7.300a4.500 4.500 0 018.500 2.200c0 6.100-8.500 11-8.500 11z" />,
  guests: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.200-5.500 6.500-5.500s5.900 1.900 6.500 5.500M16 4.800a3.500 3.500 0 010 6.400M18 14.900c2 .8 3.200 2.500 3.500 5.100" /></>,
  reviews: <path d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900 6.800 19.700l1-5.900L3.500 9.700l5.900-.8z" />,
  shoutouts: <><path d="M4 10v4h3l8 4.500v-13L7 10z" /><path d="M18.500 9.500a4 4 0 010 5" /></>,
  chats: <path d="M20 14.500a2.500 2.500 0 01-2.500 2.500H9l-5 4V6.500A2.500 2.500 0 016.500 4h11A2.500 2.500 0 0120 6.500z" />,
  menu: <><path d="M12 6c-2-1.600-5-2-9-2v14c4 0 7 .4 9 2 2-1.600 5-2 9-2V4c-4 0-7 .4-9 2zM12 6v14" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M21 14v.01M21 18v3h-4M14 21v-1" /></>,
  ordering: <><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.500" /><circle cx="8" cy="17" r="2.500" /></>,
  ai: <path d="M12 3l1.900 5.600L19.500 10.500l-5.600 1.900L12 18l-1.900-5.600L4.500 10.500l5.600-1.900zM19 16v5M16.500 18.500h5" />,
  team: <><circle cx="12" cy="8" r="4" /><path d="M4.500 21c.7-4 3.700-6 7.500-6s6.800 2 7.500 6" /></>,
  health: <path d="M3 12h4l2.500-7 5 14 2.500-7h4" />,
  log: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.500 2" /></>,
  server: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M7 9l3 3-3 3M13 15h4" /></>,
  printer: <><path d="M7 8V3h10v5M7 17H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2" /><path d="M7 14h10v7H7z" /></>,
  search: <><circle cx="11" cy="11" r="6.500" /><path d="M16 16l4.500 4.500" /></>,
  more: <path d="M4 7h16M4 12h16M4 17h16" />,
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;
}
