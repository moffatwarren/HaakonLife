// The kinds of table the server keeps, by the key a browser names them with (see tables.js).
import * as poker from './poker.js';
import * as hockey from './hockey.js';
import * as race from './race.js';
import * as brawl from './brawl.js';
import * as honk from './honk.js';
import * as afterhours from './afterhours.js';

export default { poker, hockey1: hockey.one, hockey2: hockey.two, hockey3: hockey.three, race, brawl, honk, ahdm: afterhours };
