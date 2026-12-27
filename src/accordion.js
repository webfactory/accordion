import {defaultOptions} from './defaults';
import {htmlid, setUrlHash, removeUrlHash, getUrlHash, enhanceWithButton} from "./helper";

/**
 * Create a counter (used a for creation of unique IDs)
 *
 * @type {number}
 */
window.wfaccordion = window.wfaccordion || {};
window.wfaccordion.groups = window.wfaccordion.groups || [];
window.wfaccordion.slugs = window.wfaccordion.slugs || [];

class wfaccordion {
    constructor(elem, options) {
        this.settings = {
            ...defaultOptions,
            ...options
        }
        this.root = elem;
        this.panel = this.root.querySelector(this.settings.accordionPanel);
        this.placeholder = this.root.querySelector(this.settings.accordionTrigger);
        this.slug = this.root.getAttribute('id') || htmlid(this.placeholder.textContent);
        this.slugOccurence = window.wfaccordion.slugs.filter((slug, index) => {
            return slug.indexOf(this.slug) >= 0
        }).length;

        if (!window.wfaccordion.slugs.includes(this.slug)) {
            window.wfaccordion.slugs.push(this.slug);
            this.triggerId = this.slug;
            this.panelId = this.slug + '-panel';
        } else {
            window.wfaccordion.slugs.push(this.slug + '-' + this.slugOccurence);
            this.triggerId = this.slug + '-' + this.slugOccurence;
            this.panelId = this.slug + '-panel' + '-' + this.slugOccurence;
        }

        enhanceWithButton(this.root, this.settings);

        // get a fresh reference after enhancements
        this.trigger = this.root.querySelector(this.settings.accordionTrigger);

        // Get initial state
        this.isDisabled = this.root.hasAttribute('data-wf-accordion-disabled');
        this.isTargetOfUrlHash = this.triggerId === getUrlHash();
        this.isExpandedOnStartup = this.root.hasAttribute('data-wf-accordion-expanded');

        this.events();

        // Prevent duplicated IDs on root and trigger element
        this.root.removeAttribute('id');

        // Create ARIA relationships between headers and panels and set initial state
        this.trigger.setAttribute('id', this.triggerId);
        this.trigger.setAttribute('aria-controls', this.panelId);
        this.trigger.setAttribute('aria-disabled', this.isDisabled);
        this.trigger.setAttribute('aria-expanded', this.isExpandedOnStartup);

        if (this.panel) {
            this.panel.setAttribute('id', this.panelId);
            this.panel.setAttribute('aria-labelledby', this.triggerId);
            this.panel.setAttribute('aria-hidden', !this.isExpandedOnStartup);
        }

        if (this.isTargetOfUrlHash && !this.isDisabled) {
            this.trigger.focus();

            this.root.dispatchEvent(new CustomEvent('wf.accordion.expand', {
                bubbles: true,
                cancelable: true,
            }));
        }
    }

    expand() {
        this.trigger.setAttribute('aria-expanded', true);
        this.panel.setAttribute('aria-hidden', false);
    }

    collapse() {
        this.trigger.setAttribute('aria-expanded', false);
        this.panel.setAttribute('aria-hidden', true);
    }

    toggle() {
        const isExpanded = this.trigger.getAttribute('aria-expanded') === 'true';

        if (isExpanded) {
            this.collapse()
        } else {
            this.expand()
        }
    }

    updateHash() {
        // Update URL with hash when an accordion expands
        if (this.trigger.getAttribute('aria-expanded') === 'true' && this.triggerId !== getUrlHash()) {
            setUrlHash(this.triggerId);
        } else if (this.trigger.getAttribute('aria-expanded') === 'false' && this.triggerId === getUrlHash()) {
            removeUrlHash();
        }
    }

    events() {
        if (!this.isDisabled) {
            this.root.addEventListener('wf.accordion.expand', event => {
                this.expand();
            });

            // Update ARIA states on click/tap
            this.trigger.addEventListener('click', () => {
                this.toggle();

                if (!this.settings.disableHashUpdate) {
                    this.updateHash();
                }
            });

            // Expand if being targeted by an in-page anchor link
            this.trigger.addEventListener('focus', () => {
                if (this.triggerId === getUrlHash()) {
                    this.expand();
                }
            })
        }
    }
}

class wfaccordionGroup {
    constructor(elem, options) {
        this.group = elem;
        this.settings = {
            ...defaultOptions,
            ...options
        };
        this.accordions = Array.from(this.group.querySelectorAll(this.settings.accordionRoot))
            .filter(root => this.group === root.closest(this.settings.accordionGroup))
            .map((root) => {
                return new wfaccordion(root, options);
            });
        this.accordionTrigger = this.accordions.map((accordion) => {
            return accordion.trigger
        });
        this.events();
    }

    events() {

        // Only handle this group's triggers. Panels can contain inputs and nested groups.
        this.group.addEventListener('keydown', (event) => {
            if (event.defaultPrevented || event.isComposing || event.altKey || event.metaKey || event.shiftKey) {
                return;
            }

            const triggers = this.accordionTrigger;
            const index = triggers.indexOf(event.target);
            if (index === -1) return;

            const key = event.ctrlKey ? `Control+${event.key}` : event.key;
            let nextIndex;
            switch (key) {
                case 'ArrowUp':
                case 'Control+PageUp':
                    nextIndex = (index + triggers.length - 1) % triggers.length;
                    break;
                case 'ArrowDown':
                case 'Control+PageDown':
                    nextIndex = (index + 1) % triggers.length;
                    break;
                case 'Home':
                    nextIndex = 0;
                    break;
                case 'End':
                    nextIndex = triggers.length - 1;
                    break;
                default:
                    return;
            }

            event.preventDefault();
            triggers[nextIndex].focus();
        });
    }
}

export const wfaccordionsInit = (options, initCallback) => {
    const settings = {
        ...defaultOptions,
        ...options
    }
    const wfaccordionGroups = Array.from(document.querySelectorAll(settings.accordionGroup));

    window.addEventListener('wf.accordions.mounted', (event) => {
        if (initCallback) {
            initCallback(event);
        }
    });

    wfaccordionGroups.forEach((group, index) => {
        window.wfaccordion.groups.push(new wfaccordionGroup(group, settings));

        // Throw event when the last accordion group was processed (and DOM manipulations are done)
        if (index === wfaccordionGroups.length - 1) {
            window.dispatchEvent(new CustomEvent('wf.accordions.mounted', {
                bubbles: true,
                cancelable: true,
                detail: window.wfaccordion
            }));
        }
    });
}
