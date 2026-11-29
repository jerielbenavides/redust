/**
 * Recognising comments Redust has already overwritten, so later runs don't
 * overwrite them again (and don't back up Redust's own text as an "original").
 */

/** The line Redust appends to every overwrite (see generateRandomPhrase in utils.js). */
export const REDUST_MARKER = 'This comment was anonymized with the r/redust browser extension.';

/**
 * True if the comment's current text is something Redust wrote:
 *  - it contains the public marker line, or
 *  - it exactly matches the text this browser wrote over it in an earlier run
 *    (from saved backups). This also works for overwrites without a marker.
 */
export function isAlreadyAnonymized(data: any, knownOverwrites?: Map<string, string>): boolean {
    const body = typeof data?.body === 'string' ? data.body : '';
    if (body.indexOf(REDUST_MARKER) !== -1) {
        return true;
    }
    const written = knownOverwrites?.get(data?.name);
    return written !== undefined && body.trim() === written.trim();
}
