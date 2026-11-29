import {
  ageFrom,
  bmi,
  normalizeMedical,
  parseList,
  selectContacts,
  emptyContact,
  emptyMedical,
  telUri,
} from '@/features/medical/model';

import {
  allTags,
  checklistProgress,
  convertNote,
  emptyNote,
  isEmptyNote,
  normalizeNote,
  parseTags,
  selectNotes,
  type NoteData,
} from '../model';

let n = 0;
const id = () => `i${++n}`;
const note = (key: string, data: Partial<NoteData>, extra: object = {}) => ({
  id: key,
  type: 'note',
  createdAt: 1,
  updatedAt: 1,
  ...extra,
  data: { ...emptyNote(), ...data },
});

describe('notes', () => {
  it('parses and counts tags', () => {
    expect(parseTags('#Travel, work ideas, travel')).toEqual(['travel', 'work-ideas']);
    const list = selectNotes([note('a', { tags: ['travel'] }), note('b', { tags: ['travel', 'home'] })]);
    expect(allTags(list)).toEqual([
      { tag: 'travel', count: 2 },
      { tag: 'home', count: 1 },
    ]);
  });

  it('puts pinned notes first, then the latest edited', () => {
    const list = selectNotes([
      note('old', {}, { updatedAt: 1 }),
      note('new', {}, { updatedAt: 5 }),
      note('pin', {}, { favorite: true }),
    ]);
    expect(list.map((x) => x.id)).toEqual(['pin', 'new', 'old']);
  });

  it('converts between text and checklists without losing lines', () => {
    const list = convertNote({ ...emptyNote(), body: '- Milk\n• Eggs\n[x] Bread\n\n' }, 'checklist', id);
    expect(list.items.map((i) => i.text)).toEqual(['Milk', 'Eggs', 'Bread']);
    list.items[1]!.done = true;
    expect(checklistProgress(list)).toEqual({ done: 1, total: 3 });
    expect(convertNote(list, 'text', id).body).toBe('☐ Milk\n☑ Eggs\n☐ Bread');
  });

  it('knows an empty note and cleans a draft', () => {
    expect(isEmptyNote({ ...emptyNote('checklist'), items: [{ id: 'x', text: '  ', done: false }] })).toBe(
      true,
    );
    const d = normalizeNote({
      ...emptyNote('checklist'),
      title: ' Groceries ',
      items: [
        { id: 'a', text: ' Milk ', done: false },
        { id: 'b', text: '', done: false },
      ],
      tags: ['#Home', 'home'],
    });
    expect(d).toMatchObject({ title: 'Groceries', items: [{ text: 'Milk' }], tags: ['home'] });
  });
});

describe('medical', () => {
  it('parses lists and cleans a profile', () => {
    expect(parseList('Peanuts, penicillin\nDust; Peanuts')).toEqual(['Peanuts', 'penicillin', 'Dust']);
    const d = normalizeMedical({
      ...emptyMedical(' Me '),
      medications: [
        { name: ' Metformin ', dose: '500 mg', schedule: '' },
        { name: ' ', dose: '', schedule: '' },
      ],
    });
    expect(d.person).toBe('Me');
    expect(d.medications).toEqual([{ name: 'Metformin', dose: '500 mg', schedule: '' }]);
  });

  it('works out BMI and age', () => {
    expect(bmi('170', '65')).toBe(22.5);
    expect(bmi('', '65')).toBeNull();
    expect(ageFrom('1994-02-14', new Date(2026, 1, 13))).toBe(31);
    expect(ageFrom('1994-02-14', new Date(2026, 1, 14))).toBe(32);
  });

  it('lists the primary contact first and makes call links', () => {
    const c = (key: string, name: string, primary = false) => ({
      id: key,
      type: 'contact',
      createdAt: 1,
      updatedAt: 1,
      data: { ...emptyContact(), name, phone: '1', primary },
    });
    expect(
      selectContacts([c('a', 'Zara'), c('b', 'Arjun'), c('c', 'Mum', true)]).map((x) => x.data.name),
    ).toEqual(['Mum', 'Arjun', 'Zara']);
    expect(telUri('+91 98765-43210')).toBe('tel:+919876543210');
  });
});
