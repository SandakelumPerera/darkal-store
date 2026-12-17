import 'server-only';

// Decimal128 keeps half-up rounding exact at the largest supported integer price.
export function effectiveCatalogOptions(now: Date) {
  const regularPrice = { $toDecimal: { $toLong: '$$option.v' } };
  const percentageProduct = { $multiply: [regularPrice, '$$d.v.percentage'] };
  const discountAmount = { $floor: { $divide: [{ $add: [percentageProduct, 50] }, 100] } };
  const discounts = { $objectToArray: { $ifNull: ['$optionDiscounts', {}] } };
  const matchingDiscounts = {
    $filter: { input: discounts, as: 'discount', cond: { $eq: ['$$discount.k', '$$option.k'] } },
  };
  const started = {
    $or: [
      { $eq: [{ $ifNull: ['$$d.v.startsAt', null] }, null] },
      { $lte: ['$$d.v.startsAt', now] },
    ],
  };
  const unexpired = {
    $or: [
      { $eq: [{ $ifNull: ['$$d.v.expiresAt', null] }, null] },
      { $gt: ['$$d.v.expiresAt', now] },
    ],
  };
  const eligible = { $and: [{ $eq: ['$$d.v.isActive', true] }, started, unexpired] };
  const discountedPrice = { $toDouble: { $subtract: [regularPrice, discountAmount] } };

  return {
    $map: {
      input: { $objectToArray: '$available_options' },
      as: 'option',
      in: {
        k: '$$option.k',
        v: {
          $let: {
            vars: { d: { $arrayElemAt: [matchingDiscounts, 0] } },
            in: { $cond: [eligible, discountedPrice, '$$option.v'] },
          },
        },
      },
    },
  };
}
