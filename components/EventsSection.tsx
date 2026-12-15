import { EventsRail } from '@/components/Community';
import { getEvents } from '@/lib/events';

/** Server wrapper so the events rail streams in without holding up the menu. */
export async function EventsSection() {
  const { events, live } = await getEvents();
  return <EventsRail events={events} live={live} />;
}
