import { randomUUID } from 'node:crypto';
import type { Database } from '../../../database/db.js';
import { AppError } from '../../../shared/errors/app-error.js';
import type { ReadingInput, ReadingListQuery } from '../entities/reading.js';
import * as model from '../models/reading-model.js';
export function readingService(db: Database) {
  return {
    async list(userId: string, query: ReadingListQuery) {
      if (query.date !== undefined && query.page === undefined && query.limit === undefined)
        return { readings: await model.list(db, userId, query.date) };
      return model.listPage(db, userId, query.page ?? 1, query.limit ?? 20, query.date);
    },
    create: (userId: string, input: ReadingInput) => model.create(db, randomUUID(), userId, input),
    async update(userId: string, id: string, input: Partial<ReadingInput>) {
      const r = await model.update(db, id, userId, input);
      if (!r) throw new AppError(404, 'Reading not found.');
      return r;
    },
    async remove(userId: string, id: string) {
      if (!(await model.remove(db, id, userId))) throw new AppError(404, 'Reading not found.');
    },
  };
}
