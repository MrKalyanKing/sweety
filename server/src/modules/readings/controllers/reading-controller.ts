import type { RequestHandler } from 'express';
import type { readingService } from '../services/reading-service.js';
export function readingController(service: ReturnType<typeof readingService>) {
  const list: RequestHandler = async (req, res) => {
    res.json(await service.list(res.locals.userId, res.locals.query));
  };
  const create: RequestHandler = async (req, res) => {
    res.status(201).json(await service.create(res.locals.userId, res.locals.body));
  };
  const update: RequestHandler = async (req, res) => {
    res.json(await service.update(res.locals.userId, res.locals.params.id, res.locals.body));
  };
  const remove: RequestHandler = async (req, res) => {
    await service.remove(res.locals.userId, res.locals.params.id);
    res.sendStatus(204);
  };
  return { list, create, update, remove };
}
