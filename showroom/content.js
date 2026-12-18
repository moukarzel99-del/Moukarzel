// Everything a non-developer needs to change lives in this file:
// the brand, the contact details, and the list of projects.
// The names below are placeholders. Replace them with your own.

export const brand = {
  name: 'Aldervane',
  descriptor: 'Development',
  // The sentence shown in the entrance hall, one array item per line.
  quote: ['Step inside before', 'the first stone is laid.'],
  contact: {
    // WhatsApp number in international format, digits only (for example 96170123456).
    // Leave empty and the button opens WhatsApp without a recipient.
    whatsapp: '',
    phone: '+000 00 000 000',
    email: 'visit@aldervane.example',
  },
};

// Each project becomes one lit frame in the hall.
//   building.style   'terrace' (flat roof, timber screens) or 'chalet' (pitched roof)
//   building.floors  × building.perFloor = number of homes
//   setting          'garden' | 'coast' | 'snow' | 'alpine'
//   status           home number → 'reserved' | 'sold' (everything else is available)
export const projects = [
  {
    id: 'orchard',
    name: 'Orchard House',
    place: 'Garden district',
    unit: 'Residence',
    units: 'residences',
    completion: 'Spring 2028',
    line: 'Eight garden residences behind a screen of oak.',
    setting: 'garden',
    building: { style: 'terrace', floors: 4, perFloor: 2, bays: 3, bayW: 3.4, depth: 13, wood: '#9c7a55', body: '#e9e1d2', seed: 11 },
    plan: 'A',
    status: { 2: 'reserved', 3: 'sold', 6: 'sold', 7: 'reserved' },
  },
  {
    id: 'quay',
    name: 'Quay Terraces',
    place: 'Harbour front',
    unit: 'Apartment',
    units: 'apartments',
    completion: 'Autumn 2027',
    line: 'Fifteen apartments stepping down to the water.',
    setting: 'coast',
    building: { style: 'terrace', floors: 5, perFloor: 3, bays: 2, bayW: 3.7, depth: 12, wood: '#8a6c4c', body: '#f1ede5', seed: 23 },
    plan: 'A',
    status: { 1: 'sold', 4: 'sold', 5: 'reserved', 8: 'sold', 9: 'sold', 12: 'reserved', 13: 'sold' },
  },
  {
    id: 'larch',
    name: 'Larch Lodge',
    place: 'High valley',
    unit: 'Chalet',
    units: 'chalets',
    completion: 'Winter 2027',
    line: 'Six chalets under one timber roof, a short walk from the lift.',
    setting: 'snow',
    building: { style: 'chalet', floors: 3, perFloor: 2, bays: 2, bayW: 3.7, depth: 11, wood: '#74492a', seed: 5 },
    plan: 'A',
    status: { 1: 'sold', 4: 'reserved', 6: 'sold' },
  },
  {
    id: 'meadow',
    name: 'High Meadow',
    place: 'Upper pastures',
    unit: 'Chalet',
    units: 'chalets',
    completion: 'Summer 2028',
    line: 'Eight chalets turned toward the afternoon sun.',
    setting: 'alpine',
    building: { style: 'chalet', floors: 2, perFloor: 4, bays: 2, bayW: 3.5, depth: 11, wood: '#9c6b3b', seed: 31 },
    plan: 'A',
    status: { 2: 'reserved', 5: 'sold' },
  },
];

export const floorNames = ['Ground floor', 'First floor', 'Second floor', 'Third floor', 'Fourth floor', 'Fifth floor', 'Sixth floor'];
