/**
 * One Ask conversation can take several turns. This ceiling protects the
 * shared interpreter without making normal exploration stop after one thread.
 */
export const PUBLIC_SEARCH_AI_DAILY_LIMIT = 100;
