import { wfaccordionsInit } from '../src/accordion';
import { createAccordionGroup, createNestedAccordionGroup } from './mocks/accordion.html';

function press(target, key, options = {}) {
    target.focus();
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
    target.dispatchEvent(event);
    return event.defaultPrevented;
}

describe('Accordion keyboard navigation', () => {
    test.each([
        ['ArrowDown', 0, 1],
        ['ArrowDown', 2, 0],
        ['ArrowUp', 0, 2],
        ['Home', 1, 0],
        ['End', 1, 2],
        ['PageUp', 1, 0, true],
        ['PageDown', 1, 2, true],
    ])('%s moves focus from trigger %i to %i', (key, from, to, ctrlKey = false) => {
        createAccordionGroup();
        const root = document.querySelector('.js-accordion');
        root.after(root.cloneNode(true), root.cloneNode(true));
        wfaccordionsInit();
        const triggers = document.querySelectorAll('.js-accordion__trigger');

        expect(press(triggers[from], key, { ctrlKey })).toBe(true);
        expect(document.activeElement).toBe(triggers[to]);
        expect(triggers[to].getAttribute('aria-expanded')).toBe('false');
    });

    test('does not intercept editing keys inside a panel', () => {
        createAccordionGroup({dataAttr: 'data-wf-accordion-expanded'});
        const input = document.createElement('input');
        document.querySelector('.js-accordion__panel').append(input);
        wfaccordionsInit();

        for (const key of ['Home', 'End', 'ArrowUp', 'ArrowDown']) {
            expect(press(input, key)).toBe(false);
            expect(document.activeElement).toBe(input);
        }
    });

    test('keeps focus in the nested group', () => {
        createNestedAccordionGroup({outerDataAttr: 'data-wf-accordion-expanded'});
        const inner = document.querySelector('.nested-inner');
        inner.after(inner.cloneNode(true));
        wfaccordionsInit();
        const triggers = document.querySelectorAll('.nested-inner .js-accordion__trigger');

        expect(press(triggers[0], 'ArrowDown')).toBe(true);
        expect(document.activeElement).toBe(triggers[1]);
    });

    test('leaves unrelated keys and modified shortcuts alone', () => {
        createAccordionGroup();
        wfaccordionsInit();
        const trigger = document.querySelector('.js-accordion__trigger');

        for (const key of ['PageUp', 'PageDown', 'Tab', 'Enter', ' ']) {
            expect(press(trigger, key)).toBe(false);
        }
        expect(press(trigger, 'Home', { ctrlKey: true })).toBe(false);
        expect(press(trigger, 'ArrowUp', { altKey: true })).toBe(false);
        expect(press(trigger, 'ArrowDown', { isComposing: true })).toBe(false);
    });
});
