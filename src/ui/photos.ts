const files = import.meta.glob<string>('../photos/*.webp', { eager: true, query: '?url', import: 'default' })
/** Photo for a product id. */
export const photo = (id: number) => files[`../photos/${id}.webp`]
