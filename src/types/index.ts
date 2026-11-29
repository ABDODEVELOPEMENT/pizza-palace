import type { MediaKey } from '@/data/media';

export type CategoryId = 'pizzas' | 'sides' | 'specials';

export type ProductTag = 'popular' | 'veggie' | 'meat' | 'new';

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: CategoryId;
  /** Base price in cents (Medium for pizzas). */
  price: number;
  description: string;
  longDescription?: string;
  image: string;
  gallery?: string[];
  /** Art-directed photography from the media registry (preferred over legacy image paths). */
  photo?: MediaKey;
  photos?: MediaKey[];
  tags: ProductTag[];
  badge?: 'Popular' | "Chef's Choice" | 'New';
  ingredients: string[];
  calories?: number;
  /** Pizzas are customisable (size, crust, toppings). */
  customizable?: boolean;
}

export interface SizeOption {
  id: 'small' | 'medium' | 'large' | 'xlarge';
  label: string;
  inches: number;
  /** Delta vs. the medium base price, in cents. */
  delta: number;
}

export interface CrustOption {
  id: string;
  label: string;
  price: number;
}

export interface Topping {
  id: string;
  label: string;
  price: number;
}

export interface CartLine {
  key: string;
  productId: string;
  name: string;
  image: string;
  unitPrice: number;
  quantity: number;
  details: string[];
  /** Free-text kitchen instructions, e.g. "well done". */
  note?: string;
  /** Option ids for customizable pizzas, so the server can re-price the line itself. */
  config?: LineConfig;
}

export interface LineConfig {
  size: SizeOption['id'];
  crust: string;
  toppings: string[];
}

export type OrderStatus = 'received' | 'preparing' | 'baking' | 'ready' | 'out_for_delivery' | 'completed' | 'cancelled';

export type Fulfilment = 'delivery' | 'pickup';

export interface Location {
  id: string;
  name: string;
  street: string;
  city: string;
  phone: string;
  image: string;
  lat: number;
  lng: number;
  main?: boolean;
  zips: string[];
}

export interface Review {
  id: string;
  name: string;
  avatar?: string;
  rating: number;
  date: string;
  text: string;
  image?: string;
  verified: boolean;
}
