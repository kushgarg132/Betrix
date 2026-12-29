import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { play, setSound, soundOn, soundsBetween } from '../sounds';

const game = (over) => ({ status: 'FLOP_BETTING', pot: 300, communityCards: [1, 2, 3], lastActions: { asha: 'NONE', ravi: 'NONE' }, ...over });
const table = (over, rest) => ({ game: game(over), showdown: null, ...rest });
const heard = (before, after) => soundsBetween(before, after, 'asha').map(([name]) => name);

describe('soundsBetween', () => {
  it('is silent when you arrive, and when nothing happened', () => {
    expect(heard(null, table())).toEqual([]);
    expect(heard(table(), table())).toEqual([]);
  });

  it('hears a check, a bet, all in and a fold', () => {
    expect(heard(table(), table({ lastActions: { asha: 'NONE', ravi: 'CHECK' } }))).toEqual(['check']);
    expect(heard(table(), table({ pot: 500, lastActions: { ravi: 'RAISE' } }))).toEqual(['chips']);
    expect(heard(table({ lastActions: { ravi: 'RAISE' } }), table({ pot: 500, lastActions: { ravi: 'RAISE' } }))).toEqual(['chips']);
    expect(heard(table(), table({ pot: 9000, lastActions: { ravi: 'ALL_IN' } }))).toEqual(['allIn']);
    expect(heard(table(), table({ lastActions: { ravi: 'FOLD' } }))).toEqual(['fold']);
  });

  it('hears one card for each card on the board', () => {
    expect(soundsBetween(table({ communityCards: [] }), table(), 'asha')).toEqual([['cards', 3]]);
    expect(soundsBetween(table(), table({ communityCards: [1, 2, 3, 4] }), 'asha')).toEqual([['cards', 1]]);
  });

  it('hears only the deal when a hand starts, not the blinds or the old board leaving', () => {
    const next = table({ status: 'PRE_FLOP_BETTING', pot: 150, communityCards: [], players: [{ isActive: true }, { isActive: true }, { isSittingOut: true }] });
    expect(soundsBetween(table({ status: 'WAITING', pot: 0 }), next, 'asha')).toEqual([['cards', 4]]);
    expect(heard(table({ status: 'ENDED' }), next)).toEqual(['cards']);
  });

  it('tells your own win from someone else’s', () => {
    const end = (username) => table({ status: 'ENDED' }, { showdown: { winners: [{ username }] } });
    expect(heard(table(), end('asha'))).toEqual(['win']);
    expect(heard(table(), end('ravi'))).toEqual(['pot']);
  });
});

describe('play', () => {
  const started = vi.fn();
  const param = () => ({ setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const node = () => ({ connect: (to) => to, start: started, stop: vi.fn(), frequency: param(), gain: param(), Q: param(), threshold: param() });
  let state;
  beforeEach(() => {
    state = 'running';
    vi.stubGlobal('AudioContext', class {
      currentTime = 0; sampleRate = 8000; destination = {};
      get state() { return state; }
      resume = vi.fn();
      createGain = node; createOscillator = node; createBiquadFilter = node; createBufferSource = node; createDynamicsCompressor = node;
      createBuffer = (_, length) => ({ getChannelData: () => new Float32Array(length) });
    });
    started.mockClear();
  });
  afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

  it('sounds by default, and stays off once turned off', () => {
    expect(soundOn()).toBe(true);
    play('chips');
    expect(started).toHaveBeenCalled();
    started.mockClear();

    setSound(false);
    play('chips');
    expect(started).not.toHaveBeenCalled();
    expect(soundOn()).toBe(false);
  });

  it('drops a sound the browser does not allow yet, instead of saving it up', () => {
    state = 'suspended';
    play('chips');
    expect(started).not.toHaveBeenCalled();
  });

  it('only calls you back to a hidden tab for your turn', () => {
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    play('chips');
    expect(started).not.toHaveBeenCalled();
    play('turn');
    expect(started).toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
