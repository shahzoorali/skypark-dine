import { CloudWatchLogsClient, FilterLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';

/**
 * Reads the app's server log from CloudWatch (Amplify writes it to
 * /aws/amplify/<app id>). Needs logs:FilterLogEvents on that group: inline
 * policy `read-app-logs` on the role skypark-dine-compute.
 */
const GROUP = process.env.APP_LOG_GROUP || '/aws/amplify/dwzhgpn5a6cs0';
let client: CloudWatchLogsClient | undefined;
const cw = () => (client ??= new CloudWatchLogsClient({ region: process.env.APP_LOG_REGION || 'ap-south-1' }));

export const FILTERS = {
  all: '',
  errors: '?Error ?error ?ERROR ?Exception ?AccessDenied ?failed ?" 500 "',
  debug: '"[debug:"',
  petpooja: '?petpooja ?PetPooja ?"debug:petpooja"',
  payments: '?razorpay ?Razorpay ?payment',
  waiter: '?waiter ?bedrock ?Bedrock',
} as const;
export type LogFilter = keyof typeof FILTERS;

/** Lambda's own per-request lines: START, END, REPORT and Amplify's compute banner. */
const NOISE = /^(START RequestId|END RequestId|REPORT RequestId|Starting request using compute|INIT_START)/;

export interface LogLine { at: number; text: string; id: string }

export async function readLogs(opts: { minutes: number; filter: LogFilter; search?: string; after?: number }): Promise<LogLine[]> {
  const start = Math.max(opts.after ? opts.after + 1 : 0, Date.now() - opts.minutes * 60_000);
  let pattern: string = FILTERS[opts.filter] ?? '';
  const search = (opts.search ?? '').replace(/["\\]/g, '').trim().slice(0, 80);
  // CloudWatch can't AND a term with ?-alternatives, so a search looks through everything.
  if (search) pattern = `"${search}"`;
  const lines: LogLine[] = [];
  let nextToken: string | undefined;
  // CloudWatch returns oldest first: read up to 10 pages and keep the newest 500.
  for (let page = 0; page < 10; page++) {
    const out = await cw().send(new FilterLogEventsCommand({
      logGroupName: GROUP, startTime: start, filterPattern: pattern || undefined, nextToken, limit: 500,
    }));
    for (const e of out.events ?? []) if (!NOISE.test(e.message ?? '')) lines.push({ at: e.timestamp ?? 0, text: (e.message ?? '').trimEnd(), id: e.eventId ?? `${e.timestamp}-${lines.length}` });
    nextToken = out.nextToken;
    if (!nextToken) break;
  }
  return lines.sort((a, b) => a.at - b.at).slice(-500);
}
