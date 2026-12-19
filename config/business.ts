/**
 * The cafe's public business details, shown on /contact, /terms and
 * /refunds (Razorpay checks these pages). Change them here only.
 * Leave a field empty to hide that line.
 */
export const business = {
  /** Registered name of the business that receives payments (as on GST / Razorpay). */
  legalName: 'BK SKYPARK',
  tradeName: 'Skypark Cafe',
  address: '5th Floor, Owners Pride Building, 8-2-68/1/B/B1, Road No. 12, GS Nagar, Nandi Nagar, Banjara Hills',
  city: 'Hyderabad',
  state: 'Telangana',
  pincode: '500034',
  phone: '+91 91119 91184',
  email: 'contact@skyparkcafe.in',
  /** Usual opening hours, as shown to guests. */
  hours: 'Every day, 12 noon to 5 am',
  gstin: '36AALFB5690C2ZE',
  /** City whose courts handle disputes. */
  jurisdiction: 'Hyderabad',
  /** Working days for a refund to reach the guest after we start it. */
  refundDays: '5–7',
};

/** Outside links the AI waiter's replies may point to (the chat links these words; the model never writes URLs). */
export const outsideLinks = {
  Zomato: 'https://www.zomato.com/hyderabad/skypark-cafe-1-banjara-hills/order',
  Swiggy: 'https://www.swiggy.com/city/hyderabad/skypark-cafe-road-no-12-banjara-hills-rest76601',
  '@skyparkcafe': 'https://www.instagram.com/skyparkcafe/',
} as const;

export const businessName = () => business.legalName ? `${business.legalName} (trading as ${business.tradeName})` : business.tradeName;
export const fullAddress = () => [business.address, business.city, business.state, business.pincode].filter(Boolean).join(', ');
