import { createElement } from 'react';
import {
  BedDouble,
  Bike,
  Bus,
  CarTaxiFront,
  CircleDollarSign,
  Clapperboard,
  Fuel,
  Gem,
  GraduationCap,
  House,
  Landmark,
  Laptop,
  Luggage,
  Pill,
  Plane,
  ShieldCheck,
  Shirt,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Store,
  TrainFront,
  TramFront,
  Tv,
  UtensilsCrossed,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';

const ICONS: Record<string, LucideIcon> = {
  general: CircleDollarSign,
  online_shopping: ShoppingCart,
  groceries: ShoppingBasket,
  dining: UtensilsCrossed,
  food_delivery: Bike,
  movies: Clapperboard,
  entertainment: Tv,
  flights: Plane,
  hotels: BedDouble,
  rail: TrainFront,
  bus: Bus,
  cabs: CarTaxiFront,
  travel: Luggage,
  fuel: Fuel,
  utilities: Zap,
  telecom: Smartphone,
  rent: House,
  education: GraduationCap,
  insurance: ShieldCheck,
  government: Landmark,
  wallet: Wallet,
  jewellery: Gem,
  electronics: Laptop,
  fashion: Shirt,
  health: Pill,
  departmental: Store,
  transit: TramFront,
};

export const categoryIcon = (id: string): LucideIcon => ICONS[id] ?? CircleDollarSign;

/** A category's icon, drawn by id. */
export function CategoryGlyph({ id, size, color }: { id: string; size: number; color: string }) {
  return createElement(categoryIcon(id), { size, color, strokeWidth: 2.2 });
}
