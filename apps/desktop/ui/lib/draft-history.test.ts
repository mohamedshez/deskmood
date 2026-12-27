import { expect, test } from 'vitest';
import { edit, parseHex, redo, seal, startHistory, undo } from './draft-history';

const start = startHistory({ name: 'A', width: 1 });

test('undo and redo step through the edits', () => {
  const two = edit(edit(start, { name: 'B' }), { width: 2 });
  expect(undo(two).now).toEqual({ name: 'B', width: 1 });
  expect(undo(undo(two)).now).toBe(start.now);
  expect(redo(undo(two)).now).toEqual(two.now);
  expect(undo(start)).toBe(start);
  expect(redo(two)).toBe(two);
});

test('a drag is one step, and the next drag is another', () => {
  const drag = edit(edit(start, { width: 2 }, 'width'), { width: 3 }, 'width');
  expect(undo(drag).now).toBe(start.now);
  const again = edit(seal(drag), { width: 4 }, 'width');
  expect(undo(again).now.width).toBe(3);
  expect(undo(edit(drag, { name: 'B' }, 'name')).now).toEqual(drag.now);
});

test('an edit after an undo starts a new step and drops what could be redone', () => {
  const drag = edit(edit(start, { name: 'B' }), { width: 2 }, 'width');
  const after = edit(undo(drag), { width: 3 }, 'width');
  expect(after.future).toEqual([]);
  expect(undo(after).now).toEqual({ name: 'B', width: 1 });
});

test('an edit that changes nothing is not a step', () => {
  expect(edit(start, { width: 1 })).toBe(start);
});

test('hex colours are read in the short and the long form', () => {
  expect(parseHex('#f04e23')).toBe('#F04E23');
  expect(parseHex(' F04E23 ')).toBe('#F04E23');
  expect(parseHex('#1aF')).toBe('#11AAFF');
  for (const wrong of ['', '#', '#12', '#1234', '#12345', '#1234567', '##123', '#12G', 'red']) expect(parseHex(wrong)).toBeNull();
});
