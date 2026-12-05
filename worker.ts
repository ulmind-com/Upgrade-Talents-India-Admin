/* eslint-disable @typescript-eslint/ban-ts-comment */
import * as Sentry from "@sentry/nextjs/cloudflare";
// @ts-ignore — `.open-next/worker.js` is generated during `opennextjs-cloudflare build`.
import handler, { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge };

export default Sentry.withSentry(
  (env: Record<string, unknown>) => ({
    dsn:
      (typeof env?.NEXT_PUBLIC_SENTRY_DSN === "string" && env.NEXT_PUBLIC_SENTRY_DSN) ||
      "https://6848445cf9678df94e072f065b48633b@o4512550471401472.ingest.us.sentry.io/4512550516752384",
    environment: "production",
    tracesSampleRate: 0.1,
  }),
  handler
);
