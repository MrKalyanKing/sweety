export const slots = ['morning', 'after_breakfast', 'after_lunch', 'after_dinner'] as const;
export type Slot = (typeof slots)[number];
export interface Reading extends Record<string, unknown> {
  id: string;
  date: string;
  slot: Slot;
  value: number;
}
export interface ReadingInput {
  date: string;
  slot: Slot;
  value: number;
}
export interface ReadingListQuery {
  date?: string;
  page?: number;
  limit?: number;
}
export interface ReadingPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
export interface PaginatedReadings extends Record<string, unknown> {
  readings: Reading[];
  pagination: ReadingPagination;
}
