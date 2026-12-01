/** "1 item", "3 items"; pass the plural when it isn't just an added "s". */
export function plural(n: number, singular: string, pluralForm = `${singular}s`): string {
    return `${n} ${n === 1 ? singular : pluralForm}`;
}
