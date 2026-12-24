// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReadingEditor } from './ReadingEditor';
import { readingService } from '../services/readingService';
import type { Reading } from '../schemas/readingSchema';

// Keep real React components, schemas, event handlers and error rendering.
// Isolate only the HTTP service so tests are deterministic and require no API/database.
vi.mock('../services/readingService', () => ({
  readingService: { create: vi.fn(), update: vi.fn() },
}));

const date = '2024-12-12';
const original: Reading = { id: 'reading-1', date, slot: 'morning', value: 108 };
const saved: Reading = { id: 'reading-2', date, slot: 'after_lunch', value: 142 };
const create = vi.mocked(readingService.create);
const update = vi.mocked(readingService.update);

type Options = Partial<React.ComponentProps<typeof ReadingEditor>>;

function setup(overrides: Options = {}) {
  const onCancel = vi.fn();
  const onSaved = vi.fn();
  const user = userEvent.setup();
  render(
    <ReadingEditor
      date={date}
      slot="morning"
      existing={[]}
      onCancel={onCancel}
      onSaved={onSaved}
      {...overrides}
    />
  );
  return {
    user,
    onCancel,
    onSaved,
    glucose: screen.getByRole('spinbutton', { name: 'Glucose value (mg/dL)' }) as HTMLInputElement,
    slot: screen.getByRole('combobox', { name: 'Time slot' }) as HTMLSelectElement,
  };
}

beforeEach(() => {
  create.mockReset();
  update.mockReset();
});

afterEach(cleanup);

describe('ReadingEditor — rendered form behavior', () => {
  it('shows a required-value error on blank submission without calling the API', async () => {
    const { user, onSaved } = setup();
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(screen.getByRole('alert').textContent).toContain('Please enter a glucose value.');
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it.each([
    ['39', 'Value must be between 40 and 600 mg/dL.'],
    ['601', 'Value must be between 40 and 600 mg/dL.'],
    ['100.5', 'Value must be a whole number.'],
  ])('rejects invalid entered glucose value %s', async (value, expectedError) => {
    const { user, glucose, onSaved } = setup();
    await user.type(glucose, value);
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(screen.getByRole('alert').textContent).toContain(expectedError);
    expect(create).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('prevents an additional reading for an occupied date and slot', async () => {
    const { user, slot, glucose } = setup({
      existing: [{ ...original, slot: 'after_lunch' }],
    });
    await user.selectOptions(slot, 'after_lunch');
    await user.type(glucose, '142');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect(screen.getByRole('alert').textContent).toContain(
      'You already have an After lunch reading for this date.'
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('submits the selected date, time slot and numeric reading, then signals completion', async () => {
    create.mockResolvedValue(saved);
    const { user, slot, glucose, onSaved } = setup();
    expect(
      screen.getByRole('button', { name: /Date: .*12 December 2024.*Open calendar/i })
    ).toBeTruthy();
    await user.selectOptions(slot, 'after_lunch');
    await user.type(glucose, '142');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledExactlyOnceWith({ date, slot: 'after_lunch', value: 142 });
    expect(update).not.toHaveBeenCalled();
  });

  it('prefills an existing reading and sends the edited value to its existing identifier', async () => {
    update.mockResolvedValue({ ...original, value: 117 });
    const { user, glucose, slot, onSaved } = setup({ reading: original, existing: [original] });
    expect(glucose.value).toBe('108');
    expect(slot.value).toBe('morning');
    expect(screen.getByRole('heading', { name: 'Edit reading' })).toBeTruthy();
    await user.clear(glucose);
    await user.type(glucose, '117');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenCalledExactlyOnceWith(original.id, {
      date,
      slot: 'morning',
      value: 117,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('surfaces an API failure, preserves input, and allows retry', async () => {
    create
      .mockRejectedValueOnce(new Error('Network unavailable. Try again.'))
      .mockResolvedValueOnce(saved);
    const { user, glucose, slot, onSaved } = setup();
    await user.selectOptions(slot, 'after_lunch');
    await user.type(glucose, '142');
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Network unavailable. Try again.'
    );
    expect(glucose.value).toBe('142');
    expect(slot.value).toBe('after_lunch');
    expect(onSaved).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Add reading' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('allows cancellation without sending a request', async () => {
    const { user, glucose, onCancel, onSaved } = setup();
    await user.type(glucose, '142');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('disables the submit and cancel controls while a request is pending and prevents duplicate clicks', async () => {
    let resolve!: (reading: Reading) => void;
    create.mockImplementation(
      () =>
        new Promise<Reading>((done) => {
          resolve = done;
        })
    );
    const { user, glucose, onSaved } = setup();
    await user.type(glucose, '108');
    const submit = screen.getByRole('button', { name: 'Add reading' }) as HTMLButtonElement;
    const cancel = screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement;
    await user.click(submit);
    expect(submit.disabled).toBe(true);
    expect(submit.getAttribute('aria-busy')).toBe('true');
    expect(cancel.disabled).toBe(true);
    await user.click(submit);
    await user.click(cancel);
    expect(create).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    resolve(original);
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(submit.disabled).toBe(false);
    expect(cancel.disabled).toBe(false);
  });
});
