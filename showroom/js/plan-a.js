// Floor plan "A": two bedrooms, an open salon and dining room, a terrace and
// a planted garden. All measurements are in metres. x runs east, z runs south,
// so north is at the top of the plan.
import * as F from './furnish.js';

const EXT = 0.26, INT = 0.14;

export const planA = {
  id: 'A',
  title: 'Two-bedroom garden residence',
  beds: 2, baths: 3, interior: 174, terrace: 28, garden: 76,
  wallH: 2.9,
  cutH: 2.1,          // walls are cut at this height in the model view
  eye: 1.58,
  bounds: { x0: -11.4, z0: -2.4, x1: 16.9, z1: 13.3 },
  door: [7.95, 10.15],

  // [x0, z0, x1, z1]
  rooms: [
    { id: 'living', rect: [0, 0, 9.6, 6.6], floor: 'oak' },
    { id: 'kitchen', rect: [9.6, 0, 16, 4.4], floor: 'stoneFloor' },
    { id: 'corridor', rect: [9.6, 4.4, 16, 6.0], floor: 'oak' },
    { id: 'wc', rect: [9.6, 6.0, 11.8, 8.2], floor: 'stoneFloor' },
    { id: 'store', rect: [9.6, 8.2, 11.8, 10], floor: 'oak' },
    { id: 'master', rect: [11.8, 6.0, 16, 10], floor: 'oak' },
    { id: 'mbath', rect: [11.8, 10, 16, 12.4], floor: 'stoneFloor' },
    { id: 'hall', rect: [6.4, 6.6, 9.6, 10], floor: 'oak' },
    { id: 'bed2', rect: [2.4, 6.6, 6.4, 10.6], floor: 'oak' },
    { id: 'bath2', rect: [0, 6.6, 2.4, 10.6], floor: 'stoneFloor' },
    { id: 'terrace', rect: [-4.2, 0, 0, 6.6], floor: 'deck', outdoor: true },
    { id: 'garden', rect: [-10.5, -1.5, -4.2, 9], floor: 'grass', outdoor: true },
    { id: 'garden2', rect: [-4.2, 6.6, 0, 9], floor: 'grass', outdoor: true },
  ],

  // [x1, z1, x2, z2, thickness, openings]. An opening is [from, to, kind], measured
  // along the wall from its first point. Kinds: door, entry, open, window, glass.
  walls: [
    [0, 0, 16, 0, EXT, [[1.2, 3.6, 'window'], [5.0, 8.0, 'window'], [11.0, 14.6, 'window']]],
    [16, 0, 16, 12.4, EXT, [[4.7, 5.7, 'window'], [6.9, 9.1, 'window'], [10.6, 11.8, 'window']]],
    [16, 12.4, 11.8, 12.4, EXT],
    [11.8, 12.4, 11.8, 10, EXT],
    [11.8, 10, 6.4, 10, EXT, [[3.3, 4.4, 'entry']]],
    [6.4, 10, 6.4, 10.6, EXT],
    [6.4, 10.6, 0, 10.6, EXT, [[0.8, 3.2, 'window'], [4.7, 5.7, 'window']]],
    [0, 10.6, 0, 0, EXT, [[4.4, 4.8, 'glass'], [4.8, 6.4, 'open'], [6.4, 10.2, 'glass']]],
    [9.6, 0, 9.6, 4.4, INT, [[1.0, 3.6, 'open']]],
    [9.6, 4.4, 9.6, 6.0, INT, [[0.25, 1.35, 'open']]],
    [9.6, 4.4, 16, 4.4, INT],
    [9.6, 6.0, 16, 6.0, INT, [[0.7, 1.5, 'door'], [4.3, 5.2, 'door']]],
    [0, 6.6, 9.6, 6.6, INT, [[6.9, 9.1, 'open']]],
    [9.6, 6.0, 9.6, 10, INT, [[2.5, 3.4, 'door']]],
    [6.4, 6.6, 6.4, 10, INT, [[0.7, 1.8, 'door']]],
    [2.4, 6.6, 2.4, 10.6, INT, [[0.6, 1.4, 'door']]],
    [9.6, 8.2, 11.8, 8.2, INT],
    [11.8, 6.0, 11.8, 10, INT],
    [11.8, 10, 16, 10, INT, [[0.5, 1.4, 'door']]],
  ],

  // Standing points for the walkthrough. `links` are the places you can step to
  // from here; `at` pins the marker to a doorway when the target is out of sight.
  views: {
    entrance: { name: 'Entrance', note: 'The hall opens straight onto the salon and its west light.', pos: [7.95, 9.25], look: [7.3, 2.0], links: [{ to: 'salon' }, { to: 'dining' }, { to: 'bedroom', at: [6.4, 7.85] }] },
    salon: { name: 'Salon', note: '63 m² of living room, glazed along the terrace.', pos: [6.3, 5.5], look: [1.6, 2.7], links: [{ to: 'window' }, { to: 'terrace' }, { to: 'dining' }, { to: 'entrance' }] },
    window: { name: 'Window side', note: 'Looking back across the salon to the dining table.', pos: [0.9, 5.25], look: [6.6, 2.0], links: [{ to: 'salon' }, { to: 'terrace' }] },
    terrace: { name: 'Terrace', note: '28 m² of timber deck, level with the salon floor.', pos: [-1.5, 5.0], look: [-5.6, 1.6], links: [{ to: 'garden' }, { to: 'salon' }, { to: 'window' }] },
    garden: { name: 'Garden', note: '76 m² of lawn, hedged on three sides.', pos: [-8.6, 6.7], look: [-1.2, 2.4], links: [{ to: 'terrace' }] },
    dining: { name: 'Dining', note: 'Seats six between the salon and the kitchen.', pos: [8.9, 3.05], look: [3.4, 2.5], links: [{ to: 'kitchen' }, { to: 'salon' }, { to: 'master', at: [9.6, 5.2] }, { to: 'entrance' }] },
    kitchen: { name: 'Kitchen', note: 'A 2.6 m stone island under the north window.', pos: [10.3, 3.8], look: [14.2, 0.7], links: [{ to: 'dining' }] },
    master: { name: 'Master bedroom', note: 'East-facing, with its own bathroom behind the bed wall.', pos: [12.75, 6.55], look: [15.3, 8.9], links: [{ to: 'bath', at: [12.75, 10] }, { to: 'dining', at: [14.35, 6.0] }] },
    bath: { name: 'Master bath', note: 'A soaking tub under the window and a double vanity.', pos: [12.75, 10.65], look: [15.4, 11.6], links: [{ to: 'master', at: [12.75, 10] }] },
    bedroom: { name: 'Guest bedroom', note: 'South window, a writing desk and a private bathroom.', pos: [5.9, 7.5], look: [3.7, 9.7], links: [{ to: 'entrance', at: [6.4, 7.85] }] },
  },
  order: ['entrance', 'salon', 'window', 'terrace', 'garden', 'dining', 'kitchen', 'master', 'bath', 'bedroom'],
  start: 'entrance',

  // Room names shown on the model; each jumps into the walkthrough at that point.
  labels: [
    { text: 'Salon', at: [2.9, 3.2], view: 'salon' },
    { text: 'Dining', at: [7.4, 2.6], view: 'dining' },
    { text: 'Kitchen', at: [12.8, 2.3], view: 'kitchen' },
    { text: 'Master', at: [14.2, 8.0], view: 'master' },
    { text: 'Bath', at: [13.9, 11.2], view: 'bath' },
    { text: 'Bedroom', at: [4.3, 8.7], view: 'bedroom' },
    { text: 'Terrace', at: [-2.1, 3.3], view: 'terrace' },
    { text: 'Garden', at: [-7.4, 4.2], view: 'garden' },
  ],

  // Ceiling light positions for the walkthrough: [x, z, strength].
  lights: [[3.2, 3.3, 34], [7.4, 2.6, 22], [12.6, 2.4, 30], [8.0, 8.3, 22], [14.0, 8.0, 22], [4.3, 8.6, 20], [13.9, 11.2, 14], [12.8, 5.2, 10]],

  furnish(b) {
    // salon
    F.rug(b, 2.9, 3.0, 0, 4.8, 3.8);
    F.sofa(b, 2.8, 1.45, 0, 3.2);
    F.sofa(b, 5.15, 3.3, 270, 2.4);
    F.armchair(b, 1.05, 2.6, 90);
    F.armchair(b, 1.05, 3.7, 90);
    F.coffeeTable(b, 2.9, 3.2, 0);
    F.sideTable(b, 4.85, 1.45);
    F.slatWall(b, 3.2, 6.6 - 0.1, 180, 5.6);
    F.consoleTable(b, 3.2, 6.26, 180, 2.2);
    F.tree(b, 0.6, 0.6, 2.3, true, 2);
    F.plant(b, 9.1, 0.5, 1.1);
    // dining
    F.diningSet(b, 7.4, 2.6, 0, 1.05, 2.4, 3);
    F.pendants(b, 7.4, 2.6, 0, 3, 0.8, 1.92);
    // kitchen
    F.counter(b, 12.9, 0.31 + 0.13, 0, 5.0);
    F.tallUnits(b, 15.56, 2.5, 270, 3.0);
    F.island(b, 12.5, 2.55, 0);
    F.pendants(b, 12.5, 2.55, 90, 2, 1.2, 2.02);
    // corridor
    F.art(b, 12.8, 4.4 + 0.09, 0, 1.5, 0.9, 1.2, '#8f7a5c');
    F.rug(b, 12.8, 5.2, 0, 4.6, 0.9, '#d8ccb6');
    // powder room and store
    F.vanity(b, 11.48, 7.3, 270, 0.9, 0.44);
    F.wc(b, 10.15, 7.75, 180);
    F.wardrobe(b, 11.45, 9.1, 270, 1.5, 0.5);
    // master bedroom
    F.rug(b, 14.6, 8.3, 0, 3.2, 2.6, '#e4d9c7');
    F.bed(b, 14.6, 8.82, 180, 1.8, 2.1);
    F.wardrobe(b, 12.15, 7.6, 90, 2.6, 0.55);
    F.armchair(b, 15.3, 6.75, 205);
    // master bath
    F.vanity(b, 13.5, 12.0, 180, 2.0);
    F.tub(b, 15.4, 11.2, 0);
    F.wc(b, 12.25, 11.75, 90);
    F.rug(b, 14.3, 11.2, 0, 0.7, 1.3, '#cfc5b3');
    // entrance hall
    F.rug(b, 8.0, 8.3, 0, 1.5, 2.4, '#dcd0bb');
    F.consoleTable(b, 9.34, 7.5, 270, 1.4);
    F.art(b, 9.6 - 0.09, 7.5, 270, 0.9, 1.1, 1.3, '#c2a57e');
    F.bench(b, 6.7, 9.15, 90, 1.1);
    F.plant(b, 9.15, 9.55, 1.15);
    // guest bedroom and its bathroom
    F.rug(b, 4.3, 8.9, 0, 2.8, 1.8, '#e4d9c7');
    F.bed(b, 4.3, 7.77, 0, 1.6, 2.05, { accent: '#8f9a78' });
    F.desk(b, 3.9, 10.15, 180, 1.5);
    F.wardrobe(b, 6.07, 9.5, 270, 1.8, 0.5);
    F.vanity(b, 1.2, 6.95, 0, 1.3);
    F.shower(b, 1.2, 10.0, 0, 2.2, 1.1);
    F.wc(b, 0.4, 8.6, 90);
    // terrace
    F.planter(b, -2.1, 0.27, 0, 4.0);
    F.planter(b, -3.95, 1.7, 90, 3.4);
    F.planter(b, -3.95, 5.8, 90, 1.6);
    F.planter(b, -2.1, 6.33, 0, 4.0);
    F.outdoorSofa(b, -2.3, 1.2, 0);
    F.coffeeTable(b, -2.3, 2.4, 0, 1.1, 0.6);
    F.armchair(b, -3.25, 2.5, 90, { fabric: 'white' });
    F.tree(b, -0.6, 0.95, 2.5, true, 5);
    F.lounger(b, -1.0, 2.6, 180);
    // garden
    F.hedge(b, -10.2, 3.75, 90, 10.5);
    F.hedge(b, -7.35, -1.2, 0, 6.3);
    F.hedge(b, -5.25, 8.7, 0, 10.5);
    F.hedge(b, -4.35, -0.75, 90, 1.5);
    F.tree(b, -9.3, -0.2, 4.6, false, 1);
    F.tree(b, -5.7, -0.5, 4.0, false, 3);
    F.tree(b, -1.9, 7.9, 3.6, false, 7);
    F.diningSet(b, -7.1, 2.5, 0, 1.0, 2.2, 3, { top: 'woodLight', legs: 'woodLight', fabric: 'white', bare: true });
    F.steppingStones(b, -4.6, 4.2, -6.3, 4.2, 3);
    F.bench(b, -9.5, 5.4, 90, 1.7);
    F.plant(b, -9.4, 7.9, 1.3);
  },
};
