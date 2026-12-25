// Which trees grow where, and how wide they are when you ski into one.
import { R as HERE } from './resort.js';
export const WOODS = { breckenridge: [['fir', 11], ['fir', 27], ['spruce', 5], ['spruce', 58], ['young', 7], ['pine', 9], ['krum', 3], ['aspen', 21], ['snag', 13], ['fir', 91]], 'granite-peak': [['fir', 11], ['maple', 27], ['spruce', 5], ['maple', 58], ['young', 7], ['oak', 9], ['krum', 3], ['aspen', 21], ['snag', 13], ['maple', 91]] }; WOODS['jackson-hole'] = WOODS.zermatt = WOODS.breckenridge;
const kind = k => (WOODS[HERE.id] || WOODS.breckenridge)[k][0];
// how much of a tree stops you, measured from the middle: the trunk and the stiff inner branches. An evergreen is a lot wider than its trunk
const GIRTH = { fir: [.2, .06, 1.5], spruce: [.2, .074, 1.75], young: [.12, .12, 1], pine: [.14, .015, 1], krum: [.5, 0, 1], maple: [.12, .02, 1], oak: [.12, .027, 1], aspen: [.1, .017, 1], snag: [.1, .02, 1] }, REACH = { fir: .15, spruce: .19, young: .27 };
export const core = (k, h) => { const [a, b, c] = GIRTH[kind(k)]; return Math.min(c, a + b * h); };
// and how far out the branches at your height reach
export const reach = (k, h) => Math.min(3.2, Math.max(core(k, h) + .35, (REACH[kind(k)] || 0) * h));
