import { EventsRail } from '@/components/Community';
import { getEvents } from '@/lib/events';

/** Server wrapper so the events rail streams in without holding up the menu. */
export async function EventsSection() {
  const { events } = await getEvents();
  if (!events.length) return null; // the source is down: show nothing
  return <EventsRail events={events} />;
}
