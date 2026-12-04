export const DELIVERY_FEE = 12000

export const PAYMENT_METHODS = ['Transfer BCA', 'QRIS', 'GoPay', 'OVO']

export const PO_BATCH = {
  number: 12,
  closeAt: '2026-12-18T20:00:00+07:00',
  pickupRange: '19–20 Desember 2026',
  pickupDates: ['2026-12-19', '2026-12-20'],
  slots: ['10.00 – 12.00', '13.00 – 15.00', '16.00 – 18.00'],
  /** Kapasitas maksimal (box) untuk setiap slot tanggal. */
  slotCapacity: 10,
}

/** Katalog awal yang di-seed ke tabel products saat server pertama kali jalan. */
export const SEED_PRODUCTS = [
  {
    slug: 'basque-burnt',
    name: 'Basque Burnt Cheesecake',
    price: 99000,
    promo_price: 89000,
    image: '/images/basque.jpg',
    rating: 4.9,
    reviews: 128,
    distance: '1.8 km',
    stock: 5,
    bestseller: 1,
    short: 'Permukaan karamel gelap, bagian dalam lumer dan creamy.',
    description:
      'Cheesecake Basque klasik dengan permukaan burnt karamel yang legit dan tekstur dalam yang lembut hampir meleleh. Dipanggang perlahan dengan cream cheese premium, tanpa topping berlebihan supaya rasa kejunya benar-benar terasa.',
    ingredients: ['Cream cheese premium', 'Telur ayam segar', 'Gula pasir', 'Krim segar', 'Tepung terigu protein rendah'],
    variants: [
      { name: 'Original', extra: 0 },
      { name: 'Extra Cheese', extra: 10000 },
      { name: 'Less Sugar', extra: 0 },
    ],
  },
  {
    slug: 'strawberry-cloud',
    name: 'Strawberry Cloud Cheesecake',
    price: 119000,
    promo_price: 109000,
    image: '/images/strawberry.jpg',
    rating: 4.8,
    reviews: 96,
    distance: '2.3 km',
    stock: 4,
    bestseller: 1,
    short: 'Stroberi segar berbalut krim lembut di atas cheesecake dingin.',
    description:
      'Cheesecake dingin dengan lapisan krim vanila yang ringan dan selai stroberi masak sendiri. Rasa asam-manis stroberi segar menyeimbangkan gurihnya keju, cocok untuk pencinta dessert yang tidak terlalu manis.',
    ingredients: ['Cream cheese', 'Stroberi segar', 'Krim kocok', 'Biskuit graham', 'Gula pasir', 'Lemon'],
    variants: [
      { name: 'Original', extra: 0 },
      { name: 'Extra Strawberry', extra: 12000 },
      { name: 'Less Sugar', extra: 0 },
    ],
  },
  {
    slug: 'dark-choco-melt',
    name: 'Dark Choco Melt Cheesecake',
    price: 105000,
    promo_price: 105000,
    image: '/images/chocolate.jpg',
    rating: 4.9,
    reviews: 143,
    distance: '1.2 km',
    stock: 3,
    bestseller: 0,
    short: 'Cokelat hitam 70% dengan ganache mengilap di setiap potongan.',
    description:
      'Perpaduan cheesecake creamy dengan dark chocolate 70% yang pekat. Dilapisi ganache cokelat mengilap dan taburan bubuk kakao, menghasilkan rasa pahit-manis yang dewasa dan tidak enek.',
    ingredients: ['Dark chocolate 70%', 'Cream cheese', 'Krim segar', 'Telur', 'Bubuk kakao', 'Mentega'],
    variants: [
      { name: 'Original', extra: 0 },
      { name: 'Extra Ganache', extra: 10000 },
      { name: 'Less Sugar', extra: 0 },
    ],
  },
  {
    slug: 'matcha-kyoto',
    name: 'Matcha Kyoto Cheesecake',
    price: 115000,
    promo_price: 115000,
    image: '/images/matcha.jpg',
    rating: 4.7,
    reviews: 74,
    distance: '3.1 km',
    stock: 6,
    bestseller: 0,
    short: 'Matcha premium Uji dengan rasa earthy dan krim lembut.',
    description:
      'Menggunakan matcha grade ceremonial dari Uji, Kyoto. Rasa earthy matcha berpadu dengan cheesecake yang lembut dan sedikit manis, ditutup krim vanila dan taburan bubuk matcha.',
    ingredients: ['Matcha Uji premium', 'Cream cheese', 'Krim segar', 'Telur', 'Gula pasir', 'Biskuit graham'],
    variants: [
      { name: 'Original', extra: 0 },
      { name: 'Double Matcha', extra: 12000 },
      { name: 'Less Sugar', extra: 0 },
    ],
  },
  {
    slug: 'lotus-biscoff',
    name: 'Lotus Biscoff Cheesecake',
    price: 119000,
    promo_price: 119000,
    image: '/images/biscoff.jpg',
    rating: 4.8,
    reviews: 88,
    distance: '2.0 km',
    stock: 2,
    bestseller: 0,
    short: 'Biskuit karamel renyah dan drizzle Biscoff yang manis gurih.',
    description:
      'Cheesecake dingin dengan base biskuit Lotus, lapisan krim keju lembut, dan saus Biscoff karamel. Topping remahan biskuit menambah tekstur renyah di setiap suapan.',
    ingredients: ['Biskuit Lotus Biscoff', 'Cream cheese', 'Krim segar', 'Saus karamel', 'Mentega', 'Gula palem'],
    variants: [
      { name: 'Original', extra: 0 },
      { name: 'Extra Biscoff', extra: 10000 },
      { name: 'Less Sugar', extra: 0 },
    ],
  },
  {
    slug: 'blueberry-newyork',
    name: 'Blueberry New York Cheesecake',
    price: 99000,
    promo_price: 99000,
    image: '/images/blueberry.jpg',
    rating: 4.6,
    reviews: 61,
    distance: '2.7 km',
    stock: 7,
    bestseller: 0,
    short: 'Cheesecake New York padat dengan kompot blueberry asam-manis.',
    description:
      'Cheesecake gaya New York yang padat dan creamy, dipanggang dengan base biskuit mentega, lalu disiram kompot blueberry buatan sendiri. Rasa asam segar blueberry memotong rasa gurih keju dengan sempurna.',
    ingredients: ['Cream cheese', 'Blueberry segar', 'Biskuit graham', 'Telur', 'Krim segar', 'Lemon zest'],
    variants: [
      { name: 'Original', extra: 0 },
      { name: 'Extra Blueberry', extra: 10000 },
      { name: 'Less Sugar', extra: 0 },
    ],
  },
]
