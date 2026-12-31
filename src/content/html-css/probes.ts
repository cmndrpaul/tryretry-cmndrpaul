const quote = (s: string) => JSON.stringify(s)
/** There is exactly one such element, and it says these words. */
export const only = (sel: string, words: string) => `return $$(${quote(sel)}).length === 1 && text(${quote(sel)}) === ${quote(words)}`
/** The computed style of an element. */
export const styled = (sel: string, prop: string, value: string) => `return style(${quote(sel)}, ${quote(prop)}) === ${quote(value)}`
