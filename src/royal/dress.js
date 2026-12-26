import { burger } from '../food.js';
// the house packaging and the two recipes the printed menu words differently
export function dress(theme, MODELS) {
Object.assign(theme, { bg: '#17140e', ink: '#c9ad6c', stripe: null, font: '118px Anton,Impact', sub: '300 34px "Josefin Sans"', by: 'by DAIR', lined: true });
// the printed menu puts caramelised onions on both steakhouse burgers
MODELS.steak = () => burger(['steak', 'onions', 'cheese', ['sauce', 'soul', { over: .3, o: 6 }]]);
MODELS.steak2 = () => burger(['steak', 'onions', 'cheese', 'steak', 'onions', 'cheese', ['sauce', 'soul', { over: .3, o: 6 }]]);
}
