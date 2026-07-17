// Current stock of a product = sum of all its movement quantities.
// Production adds (+), sales subtract (−), adjustments can be either.
export function stockFor(productId, movements) {
  return movements
    .filter((m) => m.product_id === productId)
    .reduce((sum, m) => sum + Number(m.quantity || 0), 0);
}

// Total units ever produced for a product (for reference/history).
export function producedFor(productId, movements) {
  return movements
    .filter((m) => m.product_id === productId && m.movement_type === "production")
    .reduce((sum, m) => sum + Number(m.quantity || 0), 0);
}