import { describe, expect, it } from 'vitest';
import { looksRateLimited } from '../src/NetworkRequests';

// Shaped like old Reddit's renderstyle=html responses to api/editusertext.
const hideErrors = [
    [0, 1, 'call', ['body']],
    [1, 2, 'attr', 'find'],
    [2, 3, 'call', ['.status']],
    [3, 4, 'attr', 'hide'],
    [1, 5, 'attr', 'find'],
    [5, 6, 'call', ['.error.RATELIMIT.field-ratelimit']],
    [6, 7, 'attr', 'hide'],
    [7, 8, 'call', []],
];

describe('looksRateLimited', () => {
    it('ignores a successful edit that hides the rate-limit error span', () => {
        expect(looksRateLimited({ jquery: hideErrors, success: true })).toBe(false);
        expect(looksRateLimited({ jquery: hideErrors })).toBe(false);
    });

    it('spots a rate-limit error that is shown', () => {
        const shown = [
            [1, 5, 'attr', 'find'],
            [5, 6, 'call', ['.error.RATELIMIT.field-ratelimit']],
            [6, 7, 'attr', 'show'],
            [7, 8, 'attr', 'text'],
            [8, 9, 'call', ['you are doing that too much. try again in 5 minutes.']],
        ];
        expect(looksRateLimited({ jquery: shown, success: false })).toBe(true);
    });

    it('spots a rate-limit error in api_type=json responses', () => {
        expect(looksRateLimited({ json: { errors: [['RATELIMIT', 'Take a break', 'ratelimit']] } })).toBe(true);
        expect(looksRateLimited({ json: { errors: [['TOO_OLD', 'archived', 'parent']] } })).toBe(false);
    });

    it('spots the rate-limit message text', () => {
        expect(looksRateLimited({ success: false, message: "Looks like you've been doing that a lot." })).toBe(true);
    });

    it('ignores empty and non-object bodies', () => {
        expect(looksRateLimited(undefined)).toBe(false);
        expect(looksRateLimited({})).toBe(false);
        expect(looksRateLimited('RATELIMIT')).toBe(false);
    });
});
