import type { ErrorRequestHandler } from 'express';
import { AppError } from '../shared/errors/app-error.js';
export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof AppError) {
    res
      .status(err.status)
      .json({ message: err.message, ...(err.fieldErrors ? { fieldErrors: err.fieldErrors } : {}) });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ message: 'Invalid JSON body.' });
    return;
  }
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ message: 'Request body too large.' });
    return;
  }
  if (err?.code === '23505') {
    res
      .status(409)
      .json({
        message:
          err.constraint === 'one_reading_per_slot'
            ? 'You already have a reading for this time slot and date.'
            : 'Email is already registered.',
      });
    return;
  }
  // Never log SQL, body, sensitive readings or tokens.
  console.error('Unhandled API error', String(err?.code ?? err?.name ?? 'unknown'));
  res.status(500).json({ message: 'Unexpected server error.' });
};
