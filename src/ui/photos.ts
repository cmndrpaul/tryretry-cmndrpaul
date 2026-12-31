const files = import.meta.glob<string>('../photos/*.webp', { eager: true, query: '?url', import: 'default' })
/** Photo for a product id. */
export const photo = (id: number) => files[`../photos/${id}.webp`]
/** What each photo shows, for people who cannot see it. */
export const photoAlt: Record<number, string> = {
  1: 'White cup of black coffee, seen from above', 2: 'Glass of iced latte, with milk and coffee swirling together', 3: 'Tall glass of iced coffee with cream sinking into it', 4: 'Cup of coffee with a leaf drawn in the milk foam',
  5: 'Plastic cup of iced coffee with caramel along the rim and a straw', 6: 'Glass of iced tea with slices of green citrus', 7: 'Glass of milk tea with black tapioca pearls', 8: 'Clear glass of pale latte with a flower drawn in the foam',
  9: 'Two golden croissants under falling powdered sugar', 10: 'Cupcake with pink frosting, sprinkles and a cherry on top', 11: 'Sliced loaf of banana bread topped with nuts and chocolate chips', 12: 'Sandwich with ham, cheese, tomato and lettuce on brown bread',
}
