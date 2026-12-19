import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';

/**
 * Kimi on AWS Bedrock, Mumbai. `in.` inference profiles keep requests inside
 * India. Credentials come from the Amplify compute role (locally: your AWS
 * profile), so there is no API key to manage.
 */
export const BOT_MODEL = process.env.BOT_MODEL || 'in.moonshotai.kimi-k3';
/** Cheaper model for the silent "what did we learn" pass. */
export const MEMORY_MODEL = process.env.MEMORY_MODEL || 'moonshotai.kimi-k2.5';

let client: BedrockRuntimeClient | undefined;
export const bedrock = () =>
  (client ??= new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION || 'ap-south-1' }));
