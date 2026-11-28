import {
  Baby,
  BadgeCheck,
  BookUser,
  Car,
  CarFront,
  FileBadge,
  FileText,
  FingerprintPattern,
  Gem,
  Globe,
  GraduationCap,
  HeartHandshake,
  HeartPulse,
  House,
  IdCard,
  Leaf,
  Plane,
  Receipt,
  ShieldCheck,
  Syringe,
  Vote,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react-native';

import { DOC_THEMES, getTemplate } from '@/features/docs/templates';

const ICONS: Record<string, LucideIcon> = {
  passport: BookUser,
  aadhaar: FingerprintPattern,
  pan: FileBadge,
  driving_licence: CarFront,
  voter_id: Vote,
  national_id: IdCard,
  residence_permit: Globe,
  vehicle_rc: Car,
  puc: Leaf,
  vehicle_insurance: ShieldCheck,
  health_insurance: HeartPulse,
  life_insurance: HeartHandshake,
  travel_insurance: Plane,
  vaccination: Syringe,
  birth_certificate: Baby,
  marriage_certificate: Gem,
  education: GraduationCap,
  property: House,
  warranty: Receipt,
  membership: BadgeCheck,
  custom: FileText,
};

export const templateIcon = (id: string): LucideIcon => ICONS[id] ?? FileText;

/** A template's icon as a component (keeps render functions free of component lookups). */
export function TemplateIcon({ template, ...props }: { template: string } & LucideProps) {
  const Icon = ICONS[template] ?? FileText;
  return <Icon {...props} />;
}
export const templateColors = (id: string): readonly [string, string] => DOC_THEMES[getTemplate(id).theme];
