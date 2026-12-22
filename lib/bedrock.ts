import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime';

/**
 * AI models on AWS Bedrock, Mumbai. `in.` inference profiles keep requests
 * inside India, as the privacy page promises: never add a `global.` one.
 * Credentials come from the Amplify compute role (locally: your AWS profile), so
 * there is no API key to manage.
 */
export const BOT_MODEL = process.env.BOT_MODEL || 'in.moonshotai.kimi-k3';
/** Cheaper model for the silent "what did we learn" pass. */
export const MEMORY_MODEL = process.env.MEMORY_MODEL || 'moonshotai.kimi-k2.5';

const REGION = process.env.BEDROCK_REGION || 'ap-south-1';

/**
 * Bedrock application inference profiles tagged `project = skypark`, so AWS
 * bills these calls under that tag. Same models and routing. They exist in
 * Mumbai only, and the app's IAM role lists each one.
 */
const PROFILES = 'arn:aws:bedrock:ap-south-1:651706741660:application-inference-profile/';
const BILLED_AS: Record<string, string> = {
  'in.moonshotai.kimi-k3': `${PROFILES}dzda7of3zm52`,
  'in.moonshotai.kimi-k3.1': `${PROFILES}xsm9rd3tr8ge`,
  'moonshotai.kimi-k2.5': `${PROFILES}umd3ifqkggva`,
  'in.anthropic.claude-haiku-5-5': `${PROFILES}yztb5w4tqrcw`,
  'in.anthropic.claude-sonnet-5': `${PROFILES}vr4q50fa7g8a`,
  'in.anthropic.claude-sonnet-5-6': `${PROFILES}dnedzt1rkylf`,
  'in.anthropic.claude-opus-5': `${PROFILES}u8yrlexyj651`,
  'in.openai.gpt-5.6-luna': `${PROFILES}s0qv913nabce`,
  'in.openai.gpt-5.6-terra': `${PROFILES}e57eltkjjfse`,
  'openai.gpt-oss-120b-1:0': `${PROFILES}kjgeseo2kao2`,
  'deepseek.v3.2': `${PROFILES}ozzd81trq9dn`,
  'zai.glm-4.7': `${PROFILES}v9wdkam6kzsu`,
  'minimax.minimax-m2.5': `${PROFILES}b6euv79jn90l`,
};
/** The `modelId` to send to Bedrock. Use it on every call; keep the plain id everywhere else. */
export const billedModel = (id: string) => (REGION === 'ap-south-1' ? BILLED_AS[id] : undefined) ?? id;

let client: BedrockRuntimeClient | undefined;
export const bedrock = () =>
  (client ??= new BedrockRuntimeClient({ region: REGION }));
