/** RR-481 · the markers of the 2026-12 rows (no content, safe to import anywhere) */
export const MOCK_TOPIC = "rr481-mock";
export const CCSE_TOPIC_PREFIX = "ccse-rr481-";
export const MOCK_TASK_FORMAT = "almispanish-mock-task-v1" as const;
export const isMockTask = (p: unknown): boolean => !!p && typeof p === "object" && (p as { format?: unknown }).format === MOCK_TASK_FORMAT;
