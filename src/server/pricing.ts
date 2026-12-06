/**
 * Pure server-side & shared pricing logic for BRO TECH (INR).
 * Ensures checkout calculations cannot be tampered with by clients.
 */

export const FREE_SHIPPING_THRESHOLD_INR = 999;
export const STANDARD_SHIPPING_INR = 149;
export const EXPRESS_SHIPPING_INR = 299;

export interface CouponCandidate {
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number | null;
  usageLimit: number | null;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
}

export function computeCouponDiscount(
  subtotalInr: number,
  coupon: CouponCandidate | null,
  now = new Date(),
): { valid: boolean; discountInr: number; reason?: string } {
  if (!coupon) {
    return { valid: false, discountInr: 0, reason: 'Coupon not found.' };
  }
  if (!coupon.isActive) {
    return { valid: false, discountInr: 0, reason: 'This coupon is currently inactive.' };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < now.getTime()) {
    return { valid: false, discountInr: 0, reason: 'This coupon has expired.' };
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountInr: 0, reason: 'Coupon usage limit reached.' };
  }
  if (subtotalInr < coupon.minOrderInr) {
    return {
      valid: false,
      discountInr: 0,
      reason: `Minimum order of ₹${coupon.minOrderInr.toLocaleString('en-IN')} required for ${coupon.code}.`,
    };
  }

  let discount =
    coupon.discountType === 'percent'
      ? Math.round((subtotalInr * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountInr !== null && discount > coupon.maxDiscountInr) {
    discount = coupon.maxDiscountInr;
  }

  discount = Math.max(0, Math.min(discount, subtotalInr));
  return { valid: true, discountInr: discount };
}

export function computeOrderTotals(params: {
  subtotalInr: number;
  discountInr: number;
  shippingMethod?: 'standard' | 'express';
  state?: string;
}) {
  const { subtotalInr, discountInr, shippingMethod = 'standard', state } = params;
  const discountedSubtotal = Math.max(0, subtotalInr - discountInr);

  // Free standard shipping across Odisha & India on orders >= ₹999
  let shippingInr = 0;
  if (shippingMethod === 'express') {
    shippingInr = discountedSubtotal >= 15000 ? 0 : EXPRESS_SHIPPING_INR;
  } else {
    shippingInr =
      discountedSubtotal >= FREE_SHIPPING_THRESHOLD_INR || discountedSubtotal === 0
        ? 0
        : state?.trim().toLowerCase() === 'odisha'
          ? 79
          : STANDARD_SHIPPING_INR;
  }

  // Prices displayed are GST-inclusive (18% included); we expose tax breakdown transparently
  const taxInr = Math.round(discountedSubtotal - discountedSubtotal / 1.18);
  const totalInr = discountedSubtotal + shippingInr;

  return {
    subtotalInr,
    discountInr,
    shippingInr,
    taxInr,
    totalInr,
  };
}
