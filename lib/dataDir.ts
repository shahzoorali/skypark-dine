import path from 'node:path';

/**
 * Where the JSON stores live. Locally that is ./data. On a serverless host
 * (Amplify / Lambda) only /tmp is writable, and it is wiped when the instance
 * is recycled — fine for demos, not for real orders (move to DynamoDB).
 */
export function dataFile(name: string): string {
  const dir =
    process.env.DATA_DIR ||
    (process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.AWS_EXECUTION_ENV ? '/tmp/skypark-data' : path.join(process.cwd(), 'data'));
  return path.join(dir, name);
}
