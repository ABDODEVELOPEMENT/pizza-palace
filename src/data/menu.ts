import type { CategoryId, CrustOption, Product, SizeOption, Topping } from '@/types';
import { mediaSrc, type MediaKey } from './media';


/** Use art-directed photography from "images new"; extra keys become the product gallery. */
const photo = (key: MediaKey, ...more: MediaKey[]) => ({ image: mediaSrc(key, 800), photo: key, photos: [key, ...more] });

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: 'pizzas', label: 'Pizzas' },
  { id: 'sides', label: 'Sides' },
  { id: 'specials', label: 'Specials' },
];

export const SIZES: SizeOption[] = [
  { id: 'small', label: 'Small', inches: 10, delta: -1500 },
  { id: 'medium', label: 'Medium', inches: 12, delta: 0 },
  { id: 'large', label: 'Large', inches: 14, delta: 2000 },
  { id: 'xlarge', label: 'X-Large', inches: 16, delta: 3500 },
];

export const CRUSTS: CrustOption[] = [
  { id: 'original', label: 'Original', price: 0 },
  { id: 'hand-tossed', label: 'Hand-Tossed', price: 0 },
  { id: 'thin', label: 'Thin Crust', price: 0 },
  { id: 'stuffed', label: 'Stuffed Crust', price: 1500 },
];

export const TOPPINGS: Topping[] = [
  { id: 'cheese', label: 'Extra Cheese', price: 1000 },
  { id: 'mushrooms', label: 'Mushrooms', price: 800 },
  { id: 'olives', label: 'Black Olives', price: 800 },
  { id: 'peppers', label: 'Bell Peppers', price: 800 },
  { id: 'onions', label: 'Onions', price: 600 },
  { id: 'jalapenos', label: 'Jalapeños', price: 800 },
];

const pizza = (p: Omit<Product, 'category' | 'customizable'>): Product => ({
  ...p,
  category: 'pizzas',
  customizable: true,
});

export const PRODUCTS: Product[] = [
  pizza({
    id: 'p1',
    slug: 'margherita',
    name: 'Margherita',
    price: 5500,
    description: 'Fresh tomatoes, mozzarella, basil, and our signature tomato sauce.',
    ...photo('pizza-chef-basil'),
    tags: ['popular', 'veggie'],
    badge: 'Popular',
    ingredients: ['San Marzano tomato sauce', 'Fresh mozzarella', 'Basil', 'Extra virgin olive oil'],
    calories: 250,
  }),
  pizza({
    id: 'p2',
    slug: 'pepperoni',
    name: 'Pepperoni Pizza',
    price: 7500,
    description: 'Loaded with premium pepperoni and mozzarella cheese over our signature tomato sauce. A classic favorite!',
    longDescription:
      'Our Pepperoni Pizza is made with fresh dough, signature tomato sauce, 100% mozzarella cheese, and premium pepperoni. Baked to perfection for a crispy crust and amazing flavor.',
    ...photo('pizza-pepperoni', 'pizza-cheese-pull', 'pizza-chef-oven'),
    tags: ['popular', 'meat'],
    badge: 'Popular',
    ingredients: ['Fresh dough', 'Signature tomato sauce', '100% mozzarella', 'Premium pepperoni', 'Oregano'],
    calories: 300,
  }),
  pizza({
    id: 'p3',
    slug: 'supreme',
    name: 'Supreme',
    price: 7000,
    description: 'Pepperoni, sausage, olives, bell peppers, onions, and mushrooms.',
    ...photo('pizza-slicing', 'pizza-hero'),
    tags: ['popular', 'meat'],
    ingredients: ['Pepperoni', 'Italian sausage', 'Black olives', 'Bell peppers', 'Red onions', 'Mushrooms'],
    calories: 320,
  }),
  pizza({
    id: 'p4',
    slug: 'bbq-chicken',
    name: 'BBQ Chicken',
    price: 7000,
    description: 'Grilled chicken, BBQ sauce, red onions, and mozzarella cheese.',
    ...photo('pizza-chicken-vegetables'),
    tags: ['meat'],
    ingredients: ['Grilled chicken', 'Smoky BBQ sauce', 'Red onions', 'Mozzarella', 'Cilantro'],
    calories: 310,
  }),
  pizza({
    id: 'p5',
    slug: 'veggie-delight',
    name: 'Veggie Delight',
    price: 6000,
    description: 'Bell peppers, olives, onions, tomatoes, and fresh basil on a crispy crust.',
    ...photo('veggie-delight'),
    tags: ['veggie'],
    ingredients: ['Bell peppers', 'Black olives', 'Red onions', 'Tomatoes', 'Basil', 'Mozzarella'],
    calories: 240,
  }),
  pizza({
    id: 'p6',
    slug: 'hawaiian',
    name: 'Hawaiian',
    price: 6500,
    description: 'Smoked ham, sweet pineapple, and mozzarella. Love it or hate it!',
    ...photo('hawaiian'),
    tags: ['meat'],
    ingredients: ['Smoked ham', 'Pineapple', 'Mozzarella', 'Tomato sauce'],
    calories: 280,
  }),
  pizza({
    id: 'p7',
    slug: 'meat-lovers',
    name: 'Meat Lovers',
    price: 8000,
    description: 'Pepperoni, sausage, bacon, ham, and seasoned beef for serious appetites.',
    ...photo('meat-lovers'),
    tags: ['meat', 'new'],
    badge: 'New',
    ingredients: ['Pepperoni', 'Italian sausage', 'Bacon', 'Ham', 'Seasoned beef', 'Mozzarella'],
    calories: 360,
  }),
  pizza({
    id: 'p8',
    slug: 'four-cheese',
    name: 'Four Cheese',
    price: 7000,
    description: 'Mozzarella, parmesan, gorgonzola, and ricotta on a garlic butter base.',
    ...photo('four-cheese'),
    tags: ['veggie', 'new'],
    badge: "Chef's Choice",
    ingredients: ['Mozzarella', 'Parmesan', 'Gorgonzola', 'Ricotta', 'Garlic butter'],
    calories: 330,
  }),
  {
    id: 's1',
    slug: 'garlic-bread',
    name: 'Garlic Bread',
    category: 'sides',
    price: 2000,
    description: 'Toasted bread with garlic butter and herbs, served with marinara sauce.',
    ...photo('garlic-bread'),
    tags: ['popular', 'veggie'],
    ingredients: ['Fresh baguette', 'Garlic butter', 'Parsley', 'Marinara sauce'],
    calories: 180,
  },
  {
    id: 's2',
    slug: 'cheesy-garlic-knots',
    name: 'Cheesy Garlic Knots',
    category: 'sides',
    price: 2500,
    description: 'Hand-tied dough knots brushed with garlic butter and parmesan.',
    ...photo('garlic-knots'),
    tags: ['veggie', 'new'],
    badge: 'New',
    ingredients: ['Pizza dough', 'Garlic butter', 'Parmesan', 'Herbs'],
    calories: 210,
  },
  {
    id: 's3',
    slug: 'dipping-sauce-trio',
    name: 'Dipping Sauce Trio',
    category: 'sides',
    price: 1000,
    description: 'Ranch, marinara, and garlic aioli — the perfect crust companions.',
    ...photo('dipping-sauces'),
    tags: ['veggie'],
    ingredients: ['Ranch', 'Marinara', 'Garlic aioli'],
    calories: 120,
  },
  {
    id: 'x1',
    slug: 'family-feast',
    name: 'Family Feast',
    category: 'specials',
    price: 19900,
    description: 'Two large pizzas of your choice, garlic bread, and a dipping sauce trio.',
    ...photo('pizza-feast', 'restaurant-feast'),
    tags: ['popular'],
    badge: 'Popular',
    ingredients: ['2 × Large pizzas', 'Garlic bread', 'Dipping sauce trio'],
  },
  {
    id: 'x2',
    slug: 'pepperoni-party',
    name: 'Pepperoni Party',
    category: 'specials',
    price: 12900,
    description: 'An X-Large pepperoni pizza loaded with double pepperoni.',
    ...photo('pizza-cheese-pull'),
    tags: ['meat'],
    ingredients: ['X-Large pizza', 'Double pepperoni', 'Mozzarella'],
  },
  {
    id: 'x3',
    slug: 'lunch-slice-deal',
    name: 'Lunch Slice Deal',
    category: 'specials',
    price: 4500,
    description: 'Two jumbo slices and a side of garlic bread. Weekdays 11 AM – 3 PM.',
    ...photo('lunch-slice-deal'),
    tags: ['new'],
    badge: 'New',
    ingredients: ['2 × Jumbo slices', 'Garlic bread'],
  },
];

export const getProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);

/** Categories that actually have products — the menu UI is driven by data, not hard-coded tabs. */
export const MENU_CATEGORIES = CATEGORIES.filter((c) => PRODUCTS.some((p) => p.category === c.id));

/** Dietary labels are only shown when the data supports them. */
export const DIETARY_LABEL: Partial<Record<Product['tags'][number], string>> = { veggie: 'Vegetarian' };
