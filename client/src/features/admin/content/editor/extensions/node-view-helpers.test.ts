import { shouldStopNodeViewEvent } from './node-view-helpers';

describe('shouldStopNodeViewEvent', () => {
  it('returns true for events targeting interactive form controls inside a NodeView', () => {
    const wrapper = document.createElement('div');
    const input = document.createElement('input');
    const textarea = document.createElement('textarea');
    const select = document.createElement('select');
    const button = document.createElement('button');
    const buttonIcon = document.createElement('span');
    button.appendChild(buttonIcon);

    wrapper.append(input, textarea, select, button);

    expect(shouldStopNodeViewEvent({ target: input } as unknown as Event)).toBe(true);
    expect(shouldStopNodeViewEvent({ target: textarea } as unknown as Event)).toBe(true);
    expect(shouldStopNodeViewEvent({ target: select } as unknown as Event)).toBe(true);
    expect(shouldStopNodeViewEvent({ target: buttonIcon } as unknown as Event)).toBe(true);
  });

  it('returns true for events inside data-node-interactive="true" containers', () => {
    const container = document.createElement('div');
    container.setAttribute('data-node-interactive', 'true');
    const child = document.createElement('div');
    container.appendChild(child);

    expect(shouldStopNodeViewEvent({ target: child } as unknown as Event)).toBe(true);
  });

  it('returns false for non-interactive elements outside interactive containers', () => {
    const div = document.createElement('div');
    expect(shouldStopNodeViewEvent({ target: div } as unknown as Event)).toBe(false);
    expect(shouldStopNodeViewEvent({ target: null } as unknown as Event)).toBe(false);
  });
});
