export function stockFor(productId, movements) {
  return movements
    .filter((m) => m.product_id === productId)
    .reduce((sum, m) => sum + Number(m.quantity || 0), 0);
}

export function producedFor(productId, movements) {
  return movements
    .filter((m) => m.product_id === productId && m.movement_type === "production")
    .reduce((sum, m) => sum + Number(m.quantity || 0), 0);
}