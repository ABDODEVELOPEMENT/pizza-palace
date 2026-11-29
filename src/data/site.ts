import { mediaSrc } from './media';
import type { Location, Review } from '@/types';

export const BRAND = {
  name: 'PizzaHub',
  phone: '06 25 21 84 43',
  phoneHref: 'tel:+212625218443',
  email: 'support@streamb4.com',
  address: { street: '123 Pizza Street', city: 'New York, NY 10001' },
  hoursSummary: 'Mon - Sun: 11:00 AM - 11:00 PM',
  hours: [
    { days: 'Mon - Thu', time: '11:00 AM - 11:00 PM' },
    { days: 'Fri - Sat', time: '11:00 AM - 12:00 AM' },
    { days: 'Sunday', time: '11:00 AM - 10:00 PM' },
  ],
  instagram: '@pizzahub.nyc',
};

export const NAV = [
  { to: '/menu', label: 'Menu' },
  { to: '/about', label: 'Our Story' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/locations', label: 'Locations' },
  { to: '/reviews', label: 'Reviews' },
  { to: '/contact', label: 'Contact' },
] as const;

/**
 * Honesty note: this is a portfolio concept for a fictional pizzeria.
 * Reviews, ratings and addresses below are sample content, and the UI says so.
 */
export const CONCEPT_NOTE =
  'Concept project — PizzaHub is a fictional restaurant. Reviews, ratings and locations are sample content.';


export const LOCATIONS: Location[] = [
  {
    id: 'manhattan',
    name: 'PizzaHub - Manhattan',
    street: '123 Pizza Street',
    city: 'New York, NY 10001',
    phone: '06 25 21 84 43',
    image: mediaSrc('store-manhattan', 800),
    lat: 40.7506,
    lng: -73.9935,
    main: true,
    zips: ['10001', '10011', '10018', '10019', '10036', '10014', '10003'],
  },
  {
    id: 'brooklyn',
    name: 'PizzaHub - Brooklyn',
    street: '456 Brooklyn Bridge Blvd',
    city: 'Brooklyn, NY 11201',
    phone: '06 25 21 84 43',
    image: mediaSrc('store-brooklyn', 800),
    lat: 40.6955,
    lng: -73.9897,
    zips: ['11201', '11205', '11217', '11231', '11238'],
  },
  {
    id: 'queens',
    name: 'PizzaHub - Queens',
    street: '789 Queens Blvd',
    city: 'Queens, NY 11375',
    phone: '06 25 21 84 43',
    image: mediaSrc('store-queens', 800),
    lat: 40.7214,
    lng: -73.8448,
    zips: ['11375', '11374', '11373', '11415', '11372'],
  },
];

/** Builds an OpenStreetMap embed URL centered on a location (no API key needed). */
export const mapEmbed = (lat: number, lng: number, zoom = 0.02) =>
  `https://www.openstreetmap.org/export/embed.html?bbox=${lng - zoom}%2C${lat - zoom / 1.6}%2C${lng + zoom}%2C${
    lat + zoom / 1.6
  }&layer=mapnik&marker=${lat}%2C${lng}`;

export const directionsUrl = (l: Location) =>
  `https://www.openstreetmap.org/directions?route=%3B${l.lat}%2C${l.lng}#map=15/${l.lat}/${l.lng}`;

export const REVIEWS: Review[] = [
  {
    id: 'r1',
    name: 'James R.',
    avatar: '/images/new/avatar-james.webp',
    rating: 5,
    date: '2026-05-18',
    text: 'Absolutely amazing pizza! The pepperoni pizza is my favorite. Fast delivery and hot. Will order again!',
    image: mediaSrc('pizza-pepperoni', 800),
    verified: true,
  },
  {
    id: 'r2',
    name: 'Sarah M.',
    avatar: '/images/new/avatar-sarah.webp',
    rating: 5,
    date: '2026-05-16',
    text: 'Great service and delicious food. The garlic bread is a must try! Highly recommended.',
    image: mediaSrc('garlic-bread', 800),
    verified: true,
  },
  {
    id: 'r3',
    name: 'David L.',
    avatar: '/images/new/avatar-david.webp',
    rating: 5,
    date: '2026-05-14',
    text: 'Best pizza place in town! I love their Supreme Pizza. Always fresh and full of flavor.',
    image: mediaSrc('pizza-slicing', 800),
    verified: true,
  },
  {
    id: 'r4',
    name: 'Olivia P.',
    avatar: '/images/new/avatar-olivia.webp',
    rating: 4,
    date: '2026-05-10',
    text: 'The Four Cheese is rich and perfectly balanced. Delivery took a bit longer on a Friday, but worth it.',
    image: mediaSrc('four-cheese', 800),
    verified: true,
  },
  {
    id: 'r5',
    name: 'Marcus T.',
    rating: 5,
    date: '2026-05-06',
    text: 'Family Feast deal is unbeatable. Kids loved the Hawaiian, I loved the Meat Lovers. Everyone happy.',
    image: mediaSrc('meat-lovers', 800),
    verified: true,
  },
  {
    id: 'r6',
    name: 'Priya K.',
    rating: 5,
    date: '2026-05-02',
    text: 'Finally a Margherita that tastes like Naples. Crispy, airy crust and real basil.',
    image: mediaSrc('pizza-chef-basil', 800),
    verified: false,
  },
];

export const FAQ = [
  {
    q: 'What areas do you deliver to?',
    a: 'We deliver across Manhattan, Brooklyn and Queens within roughly 3 miles of each location. Use the delivery checker on our Locations page.',
  },
  {
    q: 'Do you offer gluten-free options?',
    a: 'Not yet — all of our crusts contain wheat. Please call the kitchen about any allergy before ordering.',
  },
  {
    q: 'Can I modify or cancel my order?',
    a: 'Call the store within 5 minutes of ordering and we will gladly change or cancel it before it goes in the oven.',
  },
  {
    q: 'What payment methods do you accept?',
    a: 'Cash or card when your order arrives, or at the counter for pickup. We do not take card payments online.',
  },
];

/** House ingredients — described from the menu data, no third-party claims or certifications. */
export const INGREDIENT_NOTES = [
  { name: 'The dough', text: 'Flour, water, salt and yeast, fermented slowly for 48 hours for an open, blistered crust.' },
  { name: 'San Marzano tomatoes', text: 'Crushed by hand with a pinch of salt. Nothing else goes into the sauce.' },
  { name: 'Fresh mozzarella', text: 'Torn, never shredded, so it melts in pools rather than a sheet.' },
  { name: 'Basil & olive oil', text: 'Added after the bake, so both stay bright and fragrant.' },
];
