import { expect, test } from 'vitest';
import { dismissUndo, done } from './put-back';

test('a late Undo completion cannot dismiss a second deletion with the same message', () => {
  const first = { text: 'Harbour was deleted.', undo: async () => done };
  const second = { ...first, undo: async () => done };
  const finishFirst = dismissUndo(first);
  expect(finishFirst(second)).toBe(second);
  expect(finishFirst(first)).toBeNull();
  expect(finishFirst(null)).toBeNull();
});
