/**
 * Photography registry.
 *
 * Every entry maps to optimized copies in /public/images/new/{key}-{800|1600}.webp, generated from the
 * originals in "images new/" (see public/images/new/SOURCES.json). Originals are never modified.
 *
 * `focus` is the CSS object-position that keeps the subject in frame when a 16:9 photo is cropped
 * to a portrait card or a square — so each crop is art-directed rather than centred by chance.
 */
export const MEDIA = {
  'pizza-hero': {
    alt: 'Wood-fired pizza with pepperoni, mushrooms, peppers and olives in front of a blazing oven',
    width: 1600,
    height: 901,
    focus: '50% 62%',
  },
  'pizza-pepperoni': {
    alt: 'Pepperoni pizza with a slice being lifted, mozzarella stretching',
    width: 1600,
    height: 901,
    focus: '40% 62%',
  },
  'pizza-cheese-pull': {
    alt: 'Pepperoni and basil pizza, a slice lifted with long strands of melted cheese',
    width: 1600,
    height: 901,
    focus: '55% 62%',
  },
  'pizza-slicing': {
    alt: 'A pizza cutter slicing through a pizza topped with pepperoni, olives and peppers',
    width: 1600,
    height: 901,
    focus: '45% 60%',
  },
  'pizza-chicken-vegetables': {
    alt: 'Chicken and grilled vegetable pizza with a cheesy slice being served',
    width: 1600,
    height: 901,
    focus: '45% 62%',
  },
  'pizza-feast': {
    alt: 'A table of freshly baked pizzas on wooden boards',
    width: 1600,
    height: 901,
    focus: '58% 62%',
  },
  'pizza-chef-basil': {
    alt: 'A pizzaiolo finishing a tomato and mozzarella pizza with fresh basil',
    width: 1600,
    height: 901,
    focus: '34% 72%',
  },
  'pizza-chef-cheese': {
    alt: 'A chef scattering cheese over a pizza on a floured counter',
    width: 1600,
    height: 901,
    focus: '36% 40%',
  },
  'pizza-chef-oven': {
    alt: 'A pizzaiolo sliding a pizza out of the wood-fired oven on a peel',
    width: 1600,
    height: 901,
    focus: '38% 40%',
  },
  'pizza-chef-portrait': {
    alt: 'Our head pizzaiolo, arms crossed, in front of the oven',
    width: 1600,
    height: 901,
    focus: '15% 30%',
  },
  'fresh-ingredients': {
    alt: 'Dough, flour, tomatoes, olive oil, basil and cheese laid out before the oven',
    width: 1600,
    height: 901,
    focus: '50% 70%',
  },
  'pizza-delivery-door': {
    alt: 'A courier handing a boxed pizza to a customer at the door',
    width: 1600,
    height: 901,
    focus: '48% 40%',
  },
  'pizza-delivery-express': {
    alt: 'A delivery rider on a scooter with an insulated pizza bag',
    width: 1600,
    height: 901,
    focus: '18% 50%',
  },
  'pizza-takeaway': {
    alt: 'A staff member handing a takeaway bag across the counter',
    width: 1600,
    height: 901,
    focus: '18% 45%',
  },
  'pizza-online-order': {
    alt: 'Ordering pizza online on a laptop and a phone',
    width: 1600,
    height: 901,
    focus: '80% 55%',
  },
  'restaurant-interior': {
    alt: 'A server bringing a pizza to the table in the warmly lit dining room',
    width: 1536,
    height: 1024,
    focus: '50% 28%',
  },
  'restaurant-feast': {
    alt: 'A shared table with pizza, salad and drinks in the restaurant',
    width: 1600,
    height: 901,
    focus: '55% 60%',
  },

  // --- Second batch (from "template images/"), portrait 4:5 product shots and service photos ---
  'veggie-delight': {
    alt: 'Vegetarian pizza with peppers, red onion, olives, tomatoes and basil on a wooden board',
    width: 1122,
    height: 1402,
    focus: '50% 62%',
  },
  hawaiian: {
    alt: 'Hawaiian pizza with ham and pineapple, a fresh pineapple and the wood-fired oven behind',
    width: 1122,
    height: 1402,
    focus: '50% 62%',
  },
  'meat-lovers': {
    alt: 'Meat lovers pizza loaded with pepperoni, sausage, bacon and ham on a wooden board',
    width: 1122,
    height: 1402,
    focus: '50% 62%',
  },
  'four-cheese': {
    alt: 'Four cheese pizza with melted mozzarella, gorgonzola and parmesan, a basil leaf on top',
    width: 1122,
    height: 1402,
    focus: '50% 62%',
  },
  'garlic-bread': {
    alt: 'Golden garlic bread with herbs, with a bowl of marinara sauce',
    width: 1122,
    height: 1402,
    focus: '50% 55%',
  },
  'garlic-knots': {
    alt: 'A basket of golden garlic knots topped with parsley, with marinara on the side',
    width: 1122,
    height: 1402,
    focus: '50% 50%',
  },
  'dipping-sauces': {
    alt: 'Three dipping sauces — ranch, marinara and garlic — with a crust being dipped',
    width: 1122,
    height: 1402,
    focus: '50% 62%',
  },
  'lunch-slice-deal': {
    alt: 'Two pepperoni slices with garlic bread and a cold drink',
    width: 1122,
    height: 1402,
    focus: '50% 58%',
  },
  'service-delivery': {
    alt: 'A smiling delivery rider on a red scooter outside the pizzeria',
    width: 1122,
    height: 1402,
    focus: '50% 35%',
  },
  'service-takeaway': {
    alt: 'A staff member handing a takeaway bag across the counter',
    width: 1199,
    height: 1312,
    focus: '30% 45%',
  },
  'store-manhattan': {
    alt: 'PizzaHub Manhattan at night in the rain, warm windows and the wood-fired oven inside',
    width: 1536,
    height: 1024,
    focus: '45% 50%',
  },
  'store-brooklyn': {
    alt: 'PizzaHub Brooklyn, a red-brick corner pizzeria at dusk with a bench out front',
    width: 1536,
    height: 1024,
    focus: '50% 55%',
  },
  'store-queens': {
    alt: 'PizzaHub Queens under evening string lights, guests dining by the windows',
    width: 1536,
    height: 1024,
    focus: '45% 55%',
  },
  'store-corner-dusk': {
    alt: 'A red-brick corner pizzeria at sunset, a pizzaiolo at the wood-fired oven behind the windows',
    width: 1536,
    height: 1024,
    focus: '40% 55%',
  },
  'service-online': {
    alt: 'Ordering pizza online on a laptop and a phone at a restaurant table',
    width: 1536,
    height: 1024,
    focus: '45% 50%',
  },
} as const;

export type MediaKey = keyof typeof MEDIA;

/** `w=1600` is the large variant; for sources narrower than 1600px it is stored at native width. */
export const mediaSrc = (key: MediaKey, w: 800 | 1600 = 1600) => `/images/new/${key}-${w}.webp`;

/** Width descriptors match the real file widths so the browser picks correctly. */
export const mediaSrcSet = (key: MediaKey) =>
  `${mediaSrc(key, 800)} 800w, ${mediaSrc(key, 1600)} ${Math.min(1600, MEDIA[key].width)}w`;
