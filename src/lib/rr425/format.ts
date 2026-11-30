/** RR-425 · the whole-test payload marker, without the content file (so scoring and the routes do not load 1.5 MB of JSON). */
export const TEST_FORMAT = "almispanish-test-v1" as const;
/** topicTag of every RR-425 test row: keeps it out of the random practice pools and the CCSE mock (src/lib/spanish/session.ts) */
export const TEST_TOPIC = "rr425-test";

export function isEsTest(payload: unknown): payload is import("./content").TestPayload {
  return !!payload && typeof payload === "object" && (payload as { format?: unknown }).format === TEST_FORMAT;
}
