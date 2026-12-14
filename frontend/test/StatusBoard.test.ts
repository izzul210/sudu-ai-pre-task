import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import StatusBoard from '../src/components/StatusBoard.vue';

it('shows the orders per status, marks the active filter and reports a new choice', async () => {
  const board = mount(StatusBoard, {
    props: { counts: { Pending: 1300, 'In Progress': 7, Completed: 4 }, selected: 'In Progress' },
  });
  const tiles = board.findAll('button');

  expect(tiles.map((tile) => tile.text().replace(/\s+/g, ' '))).toEqual([
    'All orders 1,311',
    'Pending 1,300',
    'In Progress 7',
    'Completed 4',
  ]);
  expect(tiles.map((tile) => tile.attributes('aria-pressed'))).toEqual([
    'false',
    'false',
    'true',
    'false',
  ]);

  await tiles[0]!.trigger('click');
  await tiles[3]!.trigger('click');
  expect(board.emitted('select')).toEqual([[null], ['Completed']]);
});
