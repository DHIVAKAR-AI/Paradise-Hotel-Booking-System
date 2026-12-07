/**
 * Calculates stay duration in nights/days (minimum 1 night).
 */
export function calculateNights(checkIn, checkOut) {
  const cinTime = Date.parse(checkIn);
  const coutTime = Date.parse(checkOut);
  if (Number.isNaN(cinTime) || Number.isNaN(coutTime)) {
    return 1;
  }
  const diffDays = Math.round((coutTime - cinTime) / 86400000);
  return Math.max(1, diffDays);
}

/**
 * Computes total booking amount from nightly room rate and stay dates.
 */
export function calculateBookingTotal(nightlyPrice, checkIn, checkOut) {
  const nightRate = Number(nightlyPrice) || 0;
  const nights = calculateNights(checkIn, checkOut);
  const total = Number((nightRate * nights).toFixed(2));
  return { nights, nightRate, total };
}

/**
 * Classifies room AC status consistently with original business rules.
 */
export function getRoomTypeInfo(price) {
  const isAc = Number(price) >= 1500;
  return {
    is_ac: isAc,
    room_type: isAc ? 'AC' : 'Non-AC',
    category_label: isAc ? 'Deluxe AC' : 'Standard Non-AC',
    admin_label: isAc ? 'AC Deluxe' : 'Non-AC'
  };
}
