import type { CheckName, FormatName } from './validators';

/**
 * Document templates: global ones plus Indian ones. Each lists the fields
 * worth keeping; anything else goes in custom fields or notes.
 */
export type FieldKind = 'id' | 'text' | 'date' | 'multiline' | 'phone' | 'money' | 'select';

export interface FieldSpec {
  key: string;
  kind: FieldKind;
  /** Gentle format check (never blocks saving). */
  check?: CheckName;
  /** Normalises how it's stored and shown. */
  format?: FormatName;
  /** How it's hidden until you press and hold. */
  mask?: 'aadhaar' | 'tail' | 'full';
  options?: readonly string[];
  numeric?: boolean;
  upper?: boolean;
  maxLength?: number;
}

export const DOC_GROUPS = ['identity', 'vehicle', 'insurance', 'health', 'certificates', 'other'] as const;
export type DocGroup = (typeof DOC_GROUPS)[number];

export const DOC_THEMES = {
  navy: ['#4E6BD8', '#2B3F8C'],
  maroon: ['#C9566C', '#7E2A47'],
  mint: ['#45DDB6', '#2AA98C'],
  sky: ['#6CC2FF', '#3B98F0'],
  amber: ['#FFC75A', '#F08A3C'],
  teal: ['#3CC9C0', '#1F7F94'],
  violet: ['#A28BFF', '#6556D8'],
  rose: ['#FF9AB0', '#E0628A'],
  leaf: ['#9BE07A', '#3FA765'],
  slate: ['#8EA3B8', '#506476'],
} as const satisfies Record<string, readonly [string, string]>;
export type DocTheme = keyof typeof DOC_THEMES;

export interface DocTemplate {
  id: string;
  group: DocGroup;
  region: 'global' | 'in';
  theme: DocTheme;
  fields: FieldSpec[];
  /** Days before expiry to remind (plus the day itself). */
  leadDays: number[];
  /** Suggest a back side when attaching images. */
  twoSided: boolean;
}

const name: FieldSpec = { key: 'name', kind: 'text' };
const dob: FieldSpec = { key: 'dob', kind: 'date' };
const issueDate: FieldSpec = { key: 'issueDate', kind: 'date' };
const expiryDate: FieldSpec = { key: 'expiryDate', kind: 'date' };
const address: FieldSpec = { key: 'address', kind: 'multiline' };
const gender: FieldSpec = { key: 'gender', kind: 'select', options: ['female', 'male', 'other'] };
const helpline: FieldSpec = { key: 'helpline', kind: 'phone' };
const STANDARD = [60, 30, 7];

const insurance = (id: string, theme: DocTheme, extra: FieldSpec[] = []): DocTemplate => ({
  id,
  group: 'insurance',
  region: 'global',
  theme,
  twoSided: false,
  leadDays: [30, 7],
  fields: [
    { key: 'policyNumber', kind: 'id', mask: 'tail', upper: true },
    { key: 'insurer', kind: 'text' },
    { key: 'insured', kind: 'text' },
    ...extra,
    { key: 'sumInsured', kind: 'money' },
    { key: 'premium', kind: 'money' },
    { key: 'startDate', kind: 'date' },
    { ...expiryDate, key: 'expiryDate' },
    helpline,
  ],
});

export const DOC_TEMPLATES: DocTemplate[] = [
  // Identity
  {
    id: 'passport',
    group: 'identity',
    region: 'global',
    theme: 'navy',
    twoSided: false,
    leadDays: [270, 180, 60, 30],
    fields: [
      {
        key: 'number',
        kind: 'id',
        check: 'passport',
        format: 'upper',
        mask: 'tail',
        upper: true,
        maxLength: 12,
      },
      name,
      { key: 'nationality', kind: 'text' },
      dob,
      gender,
      { key: 'placeOfIssue', kind: 'text' },
      issueDate,
      expiryDate,
    ],
  },
  {
    id: 'aadhaar',
    group: 'identity',
    region: 'in',
    theme: 'amber',
    twoSided: true,
    leadDays: [],
    fields: [
      {
        key: 'number',
        kind: 'id',
        check: 'aadhaar',
        format: 'aadhaar',
        mask: 'aadhaar',
        numeric: true,
        maxLength: 14,
      },
      name,
      dob,
      gender,
      { key: 'vid', kind: 'id', mask: 'tail', numeric: true, maxLength: 19 },
      address,
    ],
  },
  {
    id: 'pan',
    group: 'identity',
    region: 'in',
    theme: 'sky',
    twoSided: false,
    leadDays: [],
    fields: [
      { key: 'number', kind: 'id', check: 'pan', format: 'upper', mask: 'tail', upper: true, maxLength: 10 },
      name,
      { key: 'fatherName', kind: 'text' },
      dob,
    ],
  },
  {
    id: 'driving_licence',
    group: 'identity',
    region: 'global',
    theme: 'teal',
    twoSided: true,
    leadDays: STANDARD,
    fields: [
      { key: 'number', kind: 'id', format: 'upper', mask: 'tail', upper: true, maxLength: 20 },
      name,
      dob,
      { key: 'vehicleClass', kind: 'text' },
      { key: 'issuer', kind: 'text' },
      issueDate,
      expiryDate,
      address,
    ],
  },
  {
    id: 'voter_id',
    group: 'identity',
    region: 'in',
    theme: 'slate',
    twoSided: true,
    leadDays: [],
    fields: [
      { key: 'number', kind: 'id', check: 'epic', format: 'upper', mask: 'tail', upper: true, maxLength: 10 },
      name,
      { key: 'fatherName', kind: 'text' },
      dob,
      gender,
      { key: 'constituency', kind: 'text' },
    ],
  },
  {
    id: 'national_id',
    group: 'identity',
    region: 'global',
    theme: 'violet',
    twoSided: true,
    leadDays: STANDARD,
    fields: [
      { key: 'number', kind: 'id', format: 'upper', mask: 'tail', upper: true, maxLength: 24 },
      name,
      { key: 'country', kind: 'text' },
      dob,
      issueDate,
      expiryDate,
    ],
  },
  {
    id: 'residence_permit',
    group: 'identity',
    region: 'global',
    theme: 'maroon',
    twoSided: true,
    leadDays: [120, 60, 30, 7],
    fields: [
      { key: 'number', kind: 'id', format: 'upper', mask: 'tail', upper: true, maxLength: 24 },
      name,
      { key: 'permitType', kind: 'text' },
      { key: 'country', kind: 'text' },
      issueDate,
      expiryDate,
    ],
  },

  // Vehicle
  {
    id: 'vehicle_rc',
    group: 'vehicle',
    region: 'in',
    theme: 'navy',
    twoSided: true,
    leadDays: STANDARD,
    fields: [
      { key: 'regNumber', kind: 'id', check: 'vehicleReg', format: 'vehicleReg', upper: true, maxLength: 14 },
      { key: 'owner', kind: 'text' },
      { key: 'makeModel', kind: 'text' },
      { key: 'fuel', kind: 'select', options: ['petrol', 'diesel', 'cng', 'electric', 'hybrid'] },
      { key: 'chassis', kind: 'id', mask: 'tail', upper: true },
      { key: 'engine', kind: 'id', mask: 'tail', upper: true },
      { key: 'regDate', kind: 'date' },
      { key: 'expiryDate', kind: 'date' },
    ],
  },
  {
    id: 'puc',
    group: 'vehicle',
    region: 'in',
    theme: 'leaf',
    twoSided: false,
    leadDays: [15, 3],
    fields: [
      { key: 'certificateId', kind: 'id', upper: true },
      { key: 'regNumber', kind: 'id', check: 'vehicleReg', format: 'vehicleReg', upper: true, maxLength: 14 },
      issueDate,
      expiryDate,
    ],
  },
  insurance('vehicle_insurance', 'sky', [
    { key: 'regNumber', kind: 'id', check: 'vehicleReg', format: 'vehicleReg', upper: true, maxLength: 14 },
  ]),

  // Insurance
  insurance('health_insurance', 'mint', [{ key: 'memberId', kind: 'id', mask: 'tail', upper: true }]),
  insurance('life_insurance', 'violet', [{ key: 'nominee', kind: 'text' }]),
  insurance('travel_insurance', 'amber'),

  // Health
  {
    id: 'vaccination',
    group: 'health',
    region: 'global',
    theme: 'mint',
    twoSided: false,
    leadDays: [30],
    fields: [
      { key: 'vaccine', kind: 'text' },
      name,
      { key: 'doses', kind: 'text' },
      { key: 'lastDose', kind: 'date' },
      { key: 'certificateId', kind: 'id', upper: true },
      { key: 'expiryDate', kind: 'date' },
    ],
  },

  // Certificates
  {
    id: 'birth_certificate',
    group: 'certificates',
    region: 'global',
    theme: 'rose',
    twoSided: false,
    leadDays: [],
    fields: [
      { key: 'registrationNumber', kind: 'id', upper: true },
      name,
      dob,
      { key: 'placeOfBirth', kind: 'text' },
    ],
  },
  {
    id: 'marriage_certificate',
    group: 'certificates',
    region: 'global',
    theme: 'rose',
    twoSided: false,
    leadDays: [],
    fields: [
      { key: 'registrationNumber', kind: 'id', upper: true },
      { key: 'spouses', kind: 'text' },
      { key: 'marriageDate', kind: 'date' },
      { key: 'issuer', kind: 'text' },
    ],
  },
  {
    id: 'education',
    group: 'certificates',
    region: 'global',
    theme: 'violet',
    twoSided: false,
    leadDays: [],
    fields: [
      { key: 'degree', kind: 'text' },
      { key: 'institution', kind: 'text' },
      { key: 'year', kind: 'text', numeric: true, maxLength: 4 },
      { key: 'rollNumber', kind: 'id', upper: true },
      { key: 'grade', kind: 'text' },
    ],
  },
  {
    id: 'property',
    group: 'certificates',
    region: 'global',
    theme: 'amber',
    twoSided: false,
    leadDays: [],
    fields: [
      { key: 'registrationNumber', kind: 'id', upper: true },
      { key: 'owner', kind: 'text' },
      address,
      { key: 'registrationDate', kind: 'date' },
    ],
  },

  // Other
  {
    id: 'warranty',
    group: 'other',
    region: 'global',
    theme: 'teal',
    twoSided: false,
    leadDays: [30],
    fields: [
      { key: 'product', kind: 'text' },
      { key: 'store', kind: 'text' },
      { key: 'serialNumber', kind: 'id', upper: true },
      { key: 'invoiceNumber', kind: 'id', upper: true },
      { key: 'purchaseDate', kind: 'date' },
      { key: 'expiryDate', kind: 'date' },
      { key: 'price', kind: 'money' },
      helpline,
    ],
  },
  {
    id: 'membership',
    group: 'other',
    region: 'global',
    theme: 'maroon',
    twoSided: true,
    leadDays: [14],
    fields: [
      { key: 'organisation', kind: 'text' },
      { key: 'memberId', kind: 'id', mask: 'tail', upper: true },
      name,
      { key: 'plan', kind: 'text' },
      expiryDate,
      helpline,
    ],
  },
  {
    id: 'custom',
    group: 'other',
    region: 'global',
    theme: 'slate',
    twoSided: true,
    leadDays: STANDARD,
    fields: [{ key: 'number', kind: 'id', mask: 'tail' }, name, issueDate, expiryDate],
  },
];

const BY_ID = new Map(DOC_TEMPLATES.map((t) => [t.id, t]));

export function getTemplate(id: string | null | undefined): DocTemplate {
  return BY_ID.get(id ?? '') ?? BY_ID.get('custom')!;
}

export const isTemplateId = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id);

/** The field shown as the document's number (first ID-like field). */
export function primaryField(t: DocTemplate): FieldSpec | null {
  return t.fields.find((f) => f.kind === 'id') ?? null;
}

/** Templates for one group, Indian ones first when the person is in India. */
export function templatesIn(group: DocGroup, preferIndia: boolean): DocTemplate[] {
  const list = DOC_TEMPLATES.filter((t) => t.group === group);
  return preferIndia
    ? [...list.filter((t) => t.region === 'in'), ...list.filter((t) => t.region !== 'in')]
    : list;
}
