// Haeuser nach Fotos vom Strassenrand: je Adresse Farben, Material und Fensterteilung.
// Zuordnung ueber den Grundriss (umriss.js). Eine Zeile gilt fuer alle Waende oder, mit f, nur fuer eine Himmelsrichtung;
// die erste passende Zeile gewinnt. Shader (materials.js) und Bauteile (house.js) lesen dieselbe Tabelle.
import * as THREE from 'three';
import { UM } from './umriss.js';

export const PUTZ = 0, QUER = 1, HOCH = 2, RHOMBUS = 3, PLATTE = 4, ZIEGEL = 5, BLECH = 6;
export const BAND = 1, DUNKEL = 2, BRAUN = 4, BALKON = 8, FELD = 16;
export const LOOK = [];
// w Wand, m Material, s Laeden, t Einfassung, tb deren Breite, p Sockel, ph Sockelhoehe, bl Storen, bq Anteil geschlossen, pn Feldfarbe zwischen den Fenstern,
// feld 1 = Felder nebeneinander, band Bruestungsfarbe durchgehender Balkone, bal 1 = einzelne Balkone, up/upm/upv oberer Wandteil ab Hoehe upv ('g' = ab Traufe),
// ww Fensterbreite, y0/y1 Bruestung/Sturz, sp Achsabstand (0 = fensterlos), fr Rahmen (1 dunkel, 2 braun), k Bauart
const H = (who, o) => { const [st, ...nr] = who.split(' '); LOOK.push({ keys: nr.length ? nr.map(n => st + ' ' + n) : [st], y0: .92, y1: 2.28, ww: 1.15, sp: 2.75, m: 0, p: '8c8882', ph: .42, bq: o.bl ? .3 : 0, ...o }); };
const G = '3e4246', RED = 'aa2f33';      // Raffstoren anthrazit, rot

// ---- Dorfstrasse ----
H('Do 4', { ohne: ['N', .5, 5.8], w: 'eca476', s: 'dee2e2', t: 'b0b0ac', tb: .14, p: '8d8a86', ph: .6, ww: 1.1, sp: 2.5 });
H('Do 2', { w: 'f0eee8', s: '9a2e2c', t: '9a9a96', tb: .14, p: '80807e', ph: .8, ww: 1.05, sp: 3.1 });
H('Do 6', { f: 'N', w: 'dededa', s: '8f9190', t: 'a8a8a4', p: '9a9894', ph: .5, sp: 3, x1: 960, x0: 938 });
H('Do 6', { f: 'N', w: '70543e', m: HOCH, sp: 0, p: '9b8a7c', ph: 1.1 });
H('Do 6', { x0: 938, w: 'dededa', s: '8f9190', t: 'a8a8a4', p: '9a9894', ph: .5, sp: 3 });
H('Do 6', { w: 'b06850', m: ZIEGEL, up: 'b0b2b2', upm: RHOMBUS, upv: 3.4, sp: 0, p: '9c9890', ph: .3 });
H('Do 6b 6c', { w: '7c644c', m: HOCH, sp: 0 });
H('Do 6a', { w: '685240', m: HOCH, sp: 0, p: '9a9890', ph: .7 });
H('Do 9', { w: 'f1f0ea', s: '227048', t: 'dcdcd6', p: 'c9c7bd', ph: .9, ww: 1.05, sp: 2.7 });
H('Do 7 5', { w: 'f1f1ee', bl: '8c9092', bq: .5, fr: 1, ww: 2, y0: .5, y1: 2.35, sp: 3.6 });
H('Do 11', { w: 'f0e6be', s: 'eeeee8', t: 'e2ddc8', p: 'aaa698', ph: .7, sp: 2.8 });
H('Do 13', { w: 'f2f1ec', s: '962e2a', t: 'b4b4b0', p: '9a9a96', ph: .7, ww: 1.1, sp: 3 });
H('Do 13a', { w: 'ece8dc', sp: 3 });
H('Do 10', { n: 2, ohne: ['N', -4.9, -.1], w: 'd8c496', s: 'ce8a78', t: 'cfc8b4', p: 'a09a8c', ph: .6, ww: 1.1, sp: 2.6 });
H('Do 1', { w: 'ead08c' });       // Rütli: eigene Fassade, Zeile nur als Platzhalter fuer den Westbau
// ---- Baumgartenstrasse, Flurweg ----
H('Ba 2', { w: 'acccbe', s: 'f2f4f2', t: 'e8eeea', p: '9fb4aa', ph: .6, ww: 1.2, sp: 2.9 });
H('Ba 4', { w: '7a7066', m: HOCH, t: 'f0f0ec', tb: .1, sp: 3.4, p: '9a9890', ph: .3 });
H('Ba 6', { w: 'f0efe9', s: '9aa0a4', p: '9a9c9c', ph: .8, sp: 3 });
H('Fl 1 3 5', { w: 'e8e0cc', s: '6a4230', p: 'a09c92', ph: .6, sp: 2.8 });
H('Fl 7 7a', { w: 'ece2bc', sp: 3.4, ww: 1.05, bl: '9a9c9c', bq: .3 });
// ---- Juchstrasse ----
H('Ju 1', { f: 'N', w: '484c50', m: BLECH, fr: 1, ww: 2.9, y0: .1, y1: 3.1, sp: 3.05, k: 2, p: '33363a', ph: .1 });
H('Ju 1', { w: '484c50', m: BLECH, up: '80888c', upm: BLECH, upv: 2.9, sp: 0, k: 2, p: 'b8b6b0', ph: .3 });
H('Ju 3', { w: 'f0efe8', s: '224a38', t: 'd8d6ce', p: '9a988f', ph: .7, sp: 2.7 });
H('Ju 5', { w: 'e2dac8', s: '4e362a', t: 'c8c0ae', p: 'a49e92', ph: .7, sp: 2.7 });
H('Ju 7', { w: 'c9b99c', s: '56392a', t: 'd0c4ac', p: '9c9486', ph: .6, sp: 2.8 });
H('Ju 7a 9', { w: 'eceef0', fr: 1, bl: '33373b', bq: .3, ww: 1.1, sp: 2.7, p: '6c7074', ph: .5 });
H('Ju 2', { w: 'f0f0ee', s: '345cb0', t: 'c8c8c4', p: '9c9c98', ph: .6, ww: 1.05, sp: 2.5 });
H('Ju 4', { w: 'e8d6ce', s: 'a42c2c', t: 'e6deda', p: 'b9aca6', ph: .6, ww: 1.1, sp: 2.6 });
H('Ju 6', { w: 'dec8ac', s: '543a2c', t: 'd8ccb8', p: 'a89c8c', ph: .6, sp: 2.7 });
H('Ju 8', { w: 'b03432', m: QUER, t: 'f2f2ee', tb: .13, p: 'a8a49c', ph: .6, ww: 1.1, sp: 3 });
H('Ju 10 10a 12 12a', { w: 'e2d8c4', s: '5a3e2e', t: 'd8d0c0', p: 'a29c90', ph: .6, sp: 2.7 });
H('Ju 11 16', { w: 'ece8dc', s: '6a4a38', sp: 2.8 });
// ---- Aarauerstrasse ----
H('Aa 18', { w: 'dcba70', s: '4c70a8', t: 'd0cabc', p: 'a49c8c', ph: .6, ww: 1.05, sp: 2.4 });
H('Aa 16', { x1: 770.5, w: 'f0f0ec', p: '9a9a96', ph: .4, sp: 3, bl: '9c9e9e' });
H('Aa 16', { w: 'a8acae', m: BLECH, fr: 1, ww: 2.8, y0: .3, y1: 2.8, sp: 3.4, k: 2, p: '6c6e70', ph: .2 });
H('Aa 8', { n: 2, w: '96acc4', t: 'd4d6d4', tb: .16, p: 'c2c4c2', ph: .5, ww: 1.1, sp: 2.55 });
H('Aa 6', { w: 'f0e4bc', s: 'd6b446', t: 'd8d2c0', p: 'a8a294', ph: .5, ww: 1, sp: 2.5 });
H('Aa 4 4a 4b', { w: 'f1f1ef', t: 'b4b6b6', tb: .12, p: 'a2a2a0', ph: .5, ww: 1.05, sp: 3 });
H('Aa 11 11a', { w: 'f1efe9', s: '8c2632', t: 'cfcdc6', p: '9c9a94', ph: .6, ww: 1.05, sp: 2.6 });
H('Aa 13', { f: 'S', w: 'f1f1ee', band: 'e4e4e0', k: 3, ww: 1.9, y0: .1, sp: 3.2 });
H('Aa 13', { w: 'f1f1ee', k: 3, ww: 1.4, sp: 3, bl: '8c9092' });
H('Aa 15', { f: 'S', w: 'f0efea', band: 'e6e4dc', ww: 1.9, y0: .1, sp: 3.4 });
H('Aa 15', { w: 'f0efea', ww: 1.3, sp: 3.1 });
H('We 51', { w: 'f1f0eb', t: 'd2d0c8', p: '9a9892', ph: .4, ww: 1.2, sp: 2.8 });
H('Aa 23', { w: 'aaacac', up: 'eee4c8', upv: 2.95, s: '7c2428', t: 'd6d0c0', p: '84888a', ph: .3, ww: 1.05, sp: 2.9 });
H('Aa 1', { w: 'f0f0ec', s: '285a46', t: 'd6d6d0', p: '9c9c96', ph: .7, ww: 1.05, sp: 2.8, bal: 1, pb: '3e7a5c' });
H('Aa 235', { w: 'f0f0ec', s: '285a46', t: 'd6d6d0', p: '9c9c96', ph: .7, ww: 1.05, sp: 2.8 });
H('Aa 227', { f: 'EW', w: 'eeebdf', k: 3, ww: 1.7, sp: 3.4, fr: 1, pn: 'b4b2aa' });
H('Aa 227', { w: 'eeebdf', k: 3, ww: 1.9, y0: .1, sp: 3.4, band: 'dcd8cc' });
H('Kn 1', { w: 'ece4c8', sp: 2.9 }); H('Wd 73', { w: 'f0f0ec', sp: 2.9 });
H('Ww 5 7', { w: 'e09a5e', ww: 1.3, sp: 3, p: 'a59c90', ph: .5 });
// ---- Weidstrasse ----
H('We 1', { f: 'SW', w: 'e07a56', k: 3, band: 'f0efec', ww: 1.9, y0: .1, sp: 3.1, bl: 'f0f0ec', bq: .4, p: '5c6468', ph: 1 });
H('We 1', { w: 'e07a56', k: 3, t: 'f0efec', tb: .08, ww: 1.5, sp: 3.4, bl: 'f0f0ec', bq: .5, p: '5c6468', ph: 1.6, gurt: 'f0efec' });
H('We 2 4 6 8 10 12 14 14a 16 16a 18 18a 20 20a 22 22a 24 24a', { f: 'W', w: 'e4ded4', ww: 1.7, y0: .3, sp: 3.2, bl: 'c9c7c0', bq: .3, bal: 1, pb: 'b0a0be' });
H('We 2 4 6 8 10 12 14 14a 16 16a 18 18a 20 20a 22 22a 24 24a', { f: 'NS', w: 'e4ded4', pn: 'a8505a', ww: 1, sp: 4 });
H('We 2 4 6 8 10 12 14 14a 16 16a 18 18a 20 20a 22 22a 24 24a', { w: 'e4ded4', ww: 1.15, sp: 2.9, bl: 'c9c7c0' });
H('We 28 30 32 34 36 38 40 42', { f: 'S', w: 'f0f0ec', bl: '8a9094', bq: .4, ww: 1.8, y0: .1, sp: 2.9, bal: 1, pb: 'e8e8e4' });
H('We 28 30 32 34 36 38 40 42', { w: 'f0f0ec', t: 'a2a6a8', tb: .06, bl: '8a9094', bq: .5, ww: 1.2, sp: 2.75 });
H('We 29', { w: 'f0f0ee', s: 'd61c2c', t: 'e4e4e0', p: '9c9c9a', ph: 1.2, ww: 1.1, sp: 2.8 });
H('We 9 9a', { w: 'f0eee8', s: '6e544a', t: 'dcdad2', p: 'aeaca4', ph: .5, ww: 1.2, sp: 3 });
H('We 31 33 35', { w: 'f0efe8', s: '6a4c3c', p: 'a4a29a', ph: .6, sp: 2.9 });
H('We 37', { w: 'e4d4b8', up: 'f6f3ea', upv: 2.7, s: '8a6250', t: 'e0dacb', p: 'a8a296', ph: .4, ww: 1.05, sp: 2.6 });
H('We 39', { w: 'e8e2d0', s: '3c4644', t: 'd4cebe', p: 'a4a094', ph: .6, sp: 2.8 });
H('We 41', { w: 'eceef0', s: '96a09b', t: 'dcdedc', p: 'a2a4a2', ph: .6, sp: 2.8 });
H('We 43', { w: 'f2f1ec', bl: '9ca0a2', ww: 1.6, sp: 3.3 });
H('We 45', { w: 'eec6a0', bl: '9ca0a2', ww: 1.7, sp: 3.4 });
H('We 44', { w: 'f3f0e6', bl: 'be2438', bq: .75, t: 'ddd2ae', tb: .1, p: 'b9b4a8', ph: .5, ww: 1.05, sp: 2.9 });
H('We 46 48', { f: 'NW', w: 'b4603f', m: ZIEGEL, sp: 0 }); H('We 46 48', { w: 'eeeadc', ww: 1.4, sp: 3.2, bl: '8f9294' });
H('We 47 49 50', { w: 'f0eee6', sp: 2.9, bl: '8f9294' });
// ---- Walterhofstrasse, Niederamtstrasse, Eichstrasse ----
H('Wh 12 14', { w: 'c4c2cc', ww: 1.3, sp: 3.1, bl: '8c9094', p: 'a4a4a8', ph: .5 });
H('Wh 4', { w: 'f1f1ee', bal: 1, pb: 'eeeeea', ww: 1.4, sp: 3, bl: '8c9094' });
H('@926,575', { w: 'f1f1ef', ww: 1.4, sp: 3, s: '3e4448', fr: 1 });
H('Wh 6 8 10', { w: 'f0eee6', ww: 1.3, sp: 3, bl: '8c9094' });
H('Ni 2 4', { f: 'S', w: 'ecedf0', bal: 1, pb: 'c4c8cc', bl: '2c40be', bq: .3, ww: 1.8, y0: .1, sp: 3.2 });
H('Ni 2 4', { w: 'b2b8ce', bl: '2c40be', bq: .35, ww: 1.2, sp: 3, p: '9a9eac', ph: .4 });
H('Ni 1 3', { f: 'S', w: 'f2f1ed', k: 3, ww: 1.9, y0: .1, sp: 3.4, band: 'a8c8b8' });
H('Ni 1 3', { w: 'f2f1ed', k: 3, ww: 1.25, sp: 3, bl: '6e7478' });
H('Ni 5 7', { f: 'SW', w: 'f2f1ed', k: 3, ww: 1.9, y0: .1, sp: 3.4, band: 'e0e2e0' }); H('Ni 5 7', { w: 'f2f1ed', k: 3, sp: 3, bl: '6e7478' });
H('Ni 11', { f: 'S', w: 'f2f1ed', k: 3, ww: 1.6, sp: 5, pn: 'd8664e' });
H('Ni 11', { f: 'W', w: 'e8e6e0', k: 3, ww: 1.9, y0: .1, sp: 3.4, band: 'bdb8ac' });
H('Ni 11', { w: 'f2f1ed', k: 3, ww: 1.3, sp: 3 });
H('Ni 10', { w: 'f1f0ec', sp: 3, bl: '8f9294' });
H('Ei 3 3a', { w: '96b0d0', ww: 1.3, sp: 3, t: 'eeeeea', tb: .08 });
H('Ei 6', { w: '98aed0', t: 'f2f2ee', tb: .08, ww: 1.5, sp: 3.4, bl: 'dcdedd', bq: .4, p: '8894a8', ph: .3 });
H('Ei 1 1a', { w: 'eceada', fr: 1, bl: G, bq: .5, ww: 2.2, y0: .6, sp: 3.8 });
// ---- Hardstrasse ----
H('Ha 1', { w: 'f0de82', s: 'f2f3ef', t: 'e8e0bc', p: 'aaa694', ph: .6, ww: 1.1, sp: 2.7 });
H('Ha 3 5', { f: 'W', w: 'e6dcc8', k: 3, band: 'dedbd2', ww: 1.9, y0: .1, sp: 3.2 });
H('Ha 3 5', { w: 'e2d8c0', m: QUER, k: 3, bl: 'f0f0ec', bq: .35, ww: 1.3, sp: 3, p: 'b4b0a6', ph: .9 });
H('Ha 4', { f: 'W', w: 'e8e6e0', k: 3, band: 'e2e2de', ww: 1.8, y0: .1, sp: 3.1, p: 'a8a8a4', ph: 1 });
H('Ha 4', { w: 'eceeee', m: PLATTE, k: 3, ww: 1.3, sp: 3.1, p: 'b0b2b0', ph: .9 });
H('Ha 6', { f: 'W', w: '3a4842', k: 3, band: 'e2e2de', bl: 'b0323a', bq: .25, ww: 1.8, y0: .1, sp: 3.1, p: 'a8a8a4', ph: 1 });
H('Ha 6', { w: 'e8eaea', m: PLATTE, k: 3, ww: 1.3, sp: 3.1, p: 'b0b2b0', ph: .9 });
H('Ha 8', { f: 'W', w: '7a4642', k: 3, band: 'dcdad2', ww: 1.8, y0: .1, sp: 3.1, p: 'a8a8a4', ph: 1 });
H('Ha 8', { w: 'd6cdb8', m: RHOMBUS, k: 3, ww: 1.2, sp: 3.4, p: '9a6a60', ph: .9 });
H('Ha 10', { f: 'W', w: '464c46', k: 3, band: 'c9c9c4', ww: 1.8, y0: .1, sp: 3.1, p: 'a8a8a4', ph: 1 });
H('Ha 10', { w: 'b9b9b4', m: PLATTE, k: 3, ww: 1.2, sp: 3.4, p: 'a2a29c', ph: .9 });
H('Ha 7', { f: 'W', w: 'e4e4e0', k: 3, band: 'dededa', ww: 1.8, y0: .1, sp: 3.1, p: 'a8a8a4', ph: 1 });
H('Ha 7', { treppe: 1, w: 'dee0e2', m: PLATTE, k: 3, bl: '8c1e28', bq: .35, ww: 1.4, sp: 2.9, p: 'b8bab8', ph: .9 });
H('Ha 9', { f: 'W', w: 'beb6ae', k: 3, band: 'd4d0c8', ww: 1.8, y0: .1, sp: 3.1, p: 'a8a8a4', ph: 1 });
H('Ha 9', { treppe: 1, w: 'beb6ae', m: PLATTE, k: 3, pn: 'a0242a', ww: 1.6, sp: 3.1, p: 'cfccc4', ph: .8 });
H('Ha 11 11a', { f: 'E', w: 'eef0f2', k: 3, fr: 1, bl: '4a4e52', bq: .6, ww: 1, y0: .5, y1: 2.35, sp: 2.3, up: '46547a', upm: QUER, upv: 'g' });
H('Ha 11 11a', { w: 'eef0f2', k: 3, fr: 1, bl: '4a4e52', bq: .4, ww: 1.1, y0: .5, y1: 2.35, sp: 3.4, up: '46547a', upm: QUER, upv: 'g' });
H('Ha 12', { f: 'WS', w: 'aab2c4', m: QUER, k: 3, fr: 1, bl: '3a3e44', bq: .3, ww: 1.2, y0: .4, sp: 3.1, bal: 1, pb: '2c5cbe' });
H('Ha 12', { w: 'aab2c4', m: QUER, k: 3, fr: 1, bl: '3a3e44', bq: .4, ww: 1.1, y0: .5, sp: 3 });
H('Ha 13 15 17', { f: 'W', w: 'f1f1ee', k: 3, ww: 1.9, y0: .1, sp: 3.4, band: 'c4d2d0' });
H('Ha 13 15 17', { w: 'f1f1ee', k: 3, ww: 1.2, sp: 3, bl: '5a5e62', bq: .35 });
// ---- Gaertnerstrasse ----
H('Gä 1', { w: 'f1efea', bl: 'b8282e', bq: .4, t: 'd8d6d0', tb: .08, p: 'aaa8a0', ph: .7, ww: 1.15, sp: 2.9 });
H('Gä 4', { w: 'f0e8ce', ww: .9, sp: 4.2, bl: G, p: 'b4b0a2', ph: .3 });
H('Gä 6', { w: 'eedaa4', ww: 1.25, sp: 3.2, bl: '6e7276', bq: .45, p: 'b2aa98', ph: .3 });
H('Gä 7 9 11 13', { w: 'f0f0ee', k: 3, fr: 1, bl: '8a8e92', bq: .35, ww: 2, y0: .3, y1: 2.35, sp: 3.6 });
// ---- Kirchrain, Bumelochstrasse ----
H('Ki 1', { f: 'EN', w: 'eeac52', t: 'a9a9a5', tb: .14, p: '8f8d88', ph: .5, ww: 1, sp: 3 });
H('Ki 1', { w: 'f2f1ec', up: 'eca850', upv: 3.2, t: 'a9a9a5', tb: .14, p: '9a9a96', ph: .4, ww: 1.05, sp: 3, bl: 'dededa', bq: .4 });
H('Ki 2', { w: 'f4e4c4', s: '801c22', t: 'e6dcc6', p: 'aea698', ph: .4, ww: 1.3, sp: 3.2 });
H('Ki 5', { box: [1044, 586, 1061, 613], f: 'EW', w: 'f8f4ea', k: 3, pn: 'beb4a6', feld: 1, fr: 1, bl: '45484c', bq: .35, ww: 1.5, y0: .5, y1: 2.35, sp: 3 });
H('Ki 5', { w: 'f8f4ea', fr: 1, bl: '45484c', bq: .35, ww: 1.4, sp: 3.4 });
H('Bu 1 1a', { w: 'd2d3d0', t: 'f0f0ec', tb: .11, p: 'a4a6a4', ph: .4, ww: 1.2, sp: 3 });
H('Bu 2', { x0: 1052.4, ohne: ['N', 0, 11.2, 9], w: 'f0e8d0', s: '28783c', t: 'e2dcc8', p: 'b0aa9c', ph: .5, ww: 1.05, sp: 2.4 });
H('Bu 2', { w: '805032', m: HOCH, sp: 0, p: 'a8a49a', ph: .6 });
H('Bu 4 6', { w: 'f1f1ee', bl: '8e9294', ww: 1.3, sp: 3.2, p: 'b4b4b0', ph: .3 });
H('Bu 27', { w: 'f2f1ee', bl: 'b02c3e', bq: .5, ww: 1.3, sp: 3.1, p: 'a8a6a0', ph: .5 });
H('Bu 29 33 34', { w: 'f0eee4', bl: '8e9294', sp: 3.1, ww: 1.4 });
H('Bu 35', { f: 'WS', w: 'f1f0ec', bal: 1, pb: '5c4636', ww: 1.8, y0: .1, sp: 3.4 }); H('Bu 35', { w: 'f1f0ec', ww: 1.5, sp: 3.3 });
H('Bu 32', { w: 'f3eedf', ww: 1.6, sp: 3.4, bal: 1, pb: 'e8e2d2', bl: '9c9a94' });
H('Bu 36', { w: 'f0e8d6', fr: 2, ww: 1.6, sp: 3.4, bl: '8a6a50', bq: .25, p: 'aaa294', ph: .5 });
H('Bu 37 37a', { w: 'f1f1ef', fr: 1, bl: '9a9da0', bq: .3, ww: 2.1, y0: .4, y1: 2.35, sp: 3.6 });
H('Bu 39', { f: 'NW', w: 'd6c8b4', s: 'd62c3a', t: 'e8e0d2', p: 'aaa294', ph: .7, ww: 1.2, sp: 3 });
H('Bu 39', { w: 'f1ebe0', s: 'd62c3a', t: 'e8e0d2', p: 'aaa294', ph: .7, ww: 1.2, sp: 3, bal: 1, pb: 'c8d4d2' });
H('Bu 41 43 45 47', { w: 'f0e8d8', sp: 3, s: '7a4c36' });
H('Bu 57', { w: 'f1f1ee', p: '5c6064', ph: .9, ww: 1.4, sp: 3, fr: 1, bl: '6a6e72' });
H('Bu 17 19 21 23 25 15', { w: 'f1efe8', sp: 3, bl: '8e9294' });
// ---- Chaletring, Winkelrain, Winkelackerstrasse, Kreuzweg ----
H('Ch 22 24 26 28', { w: 'e8e2ea', m: QUER, ww: 1.4, sp: 3, bl: 'b8b8bc', p: 'aeacb0', ph: .4 });
H('Ch 11', { w: 'eee8d8', k: 3, band: 'b8d0ce', ww: 2.2, y0: .1, sp: 3.4 });
H('Ch 20', { w: 'f1f0ec', up: '54302a', upm: QUER, upv: 2.7, s: '2854a8', fr: 0, t: 'e6e4de', tb: .07, p: 'a8a6a0', ph: .4, ww: 1.05, sp: 2.8 });
H('Ch 18 18a', { w: 'f1f1ee', s: '345ca8', sp: 2.9, p: 'a8a8a4', ph: .5 });
H('Ch 6', { w: 'f0efea', up: '342822', upm: QUER, upv: 2.75, s: '468c82', t: 'e8e6de', tb: .06, p: 'a19d92', ph: .5, ww: 1.05, sp: 2.8 });
H('Ch 8', { w: 'f2f1ed', s: 'b82632', p: 'a8a6a0', ph: .6, sp: 2.9 });
H('Ch 10 10a 10b', { w: 'f2de96', m: QUER, s: '46969e', t: 'f2f2ec', tb: .07, p: 'c8c0a4', ph: .4, ww: 1.05, sp: 2.8, bal: 1, pb: 'f2f2ee' });
H('Ch 12 12a', { w: 'c4c4c0', up: 'f0e8ce', upv: 2.4, s: '96202c', t: 'e6dec8', p: '9a9a96', ph: .3, ww: 1.1, sp: 2.9, bal: 1, pb: '36383a' });
H('Ch 14 14a 16', { w: 'eee6d2', s: '4a3a32', t: 'e0d8c6', p: 'a8a294', ph: .6, sp: 2.9 });
H('Ch 2 4', { w: 'f0ece0', s: '6e4632', sp: 2.9 });
H('Wr 9', { w: 'f2f1ed', s: 'b82632', p: 'a8a6a0', ph: .6, sp: 2.8 });
H('Wr 11 13', { w: 'f2f1ec', s: '7a5a48', p: 'a8a6a0', ph: .5, sp: 3 });
H('Wr 15', { w: 'f1e6bc', ww: 1.5, sp: 3.1, bal: 1, pb: 'f2f2ee', bl: 'e8e6da' });
H('Wr 17', { w: 'f4e2a0', s: 'f2f2ec', t: 'ece4c4', p: 'b4ae9c', ph: .5, sp: 2.9 });
H('Wr 18 20 22 24', { w: 'f0e2dc', ww: 1.6, sp: 3.3, bl: '9a9692', bq: .3, p: 'b2aaa6', ph: .4 });
H('Wr 1 1a 3 5 14 14a 19 21', { w: 'f0eee4', sp: 3.1, ww: 1.4, bl: '8e9294' });
H('Kr 33a 33c 33d 33e 33f', { w: 'f1f1ef', fr: 1, bl: '9a9da0', bq: .4, ww: 1.8, y0: .3, y1: 2.35, sp: 3.4, p: 'c4c4c0', ph: .2 });
H('Wa 1', { w: 'f1f1ef', fr: 1, bl: '9a9da0', bq: .4, ww: 1.8, y0: .3, y1: 2.35, sp: 3.4, p: 'c4c4c0', ph: .2 });
H('Wa 2', { w: 'f0e8d6', s: '543c30', t: 'e2d8c4', p: 'dec696', ph: .7, ww: 1.3, sp: 3.2 });
H('Wa 3', { w: 'f1e6bc', s: '8a8e90', t: 'e6dec2', p: 'b0aa98', ph: .5, ww: 1.2, sp: 3 });
H('Wa 4', { w: 'f1f1ed', s: 'b02c34', p: 'a8a8a2', ph: .5, sp: 3 });
H('Wa 5 6a 6b 6c 6d 6e 6f 7 8 9 10 12 14 16', { w: 'f0eee6', ww: 1.5, sp: 3.2, bl: '8e9294' });
// ---- Waldstrasse ----
H('Ws 1 1a', { w: 'f4ecda', m: QUER, s: 'c82230', t: 'eae4d4', tb: .07, p: '7a5a48', ph: .6, ww: 1.05, sp: 2.8 });
H('Ws 3', { w: 'f0ccbe', s: 'f2f1ed', t: 'f0e4dc', p: 'c4a498', ph: .5, ww: 1.1, sp: 2.8, bal: 1, pb: 'b4b8ba' });
H('Ws 5 7', { w: 'f1efea', s: 'be2434', t: 'dedcd4', p: 'a29c94', ph: .6, ww: 1.1, sp: 2.8 });
H('Ws 2', { w: 'f1f1ee', up: '484648', upm: RHOMBUS, upv: 2.9, t: 'eeeeea', tb: .08, sp: 3, p: '9c9c98', ph: .5 });
H('Ws 4', { w: 'f6e4aa', s: '74482e', t: 'b0aea6', tb: .13, p: 'a9a294', ph: .6, ww: 1.05, sp: 2.8, bal: 1, pb: '5a3e2c' });
H('Ws 6', { w: 'f1f0ec', sp: 3, s: '6a5040' });
H('Ws 9a 9b', { w: '8a5032', m: HOCH, sp: 0, p: 'a49e94', ph: .5 });
H('Ws 9', { w: 'f0e8d2', sp: 3, s: '6a4630', p: 'a49e94', ph: .6 });
// ---- Untere Schulstrasse ----
H('Un 40', { f: 'EW', w: 'f2f0ea', p: 'e4e2da', ph: .6, ww: 1.2, sp: 3, s: '6a4a38' });
H('Un 40', { w: 'f0e6b4', p: 'e4e2da', ph: .6, ww: 1.2, sp: 3, s: '6a4a38' });
H('Un 42 40a', { w: 'f1f0ec', ww: 1.2, sp: 3, s: '74503e' });
H('Un 39', { w: '8c4a3c', up: '7a3e34', upm: RHOMBUS, upv: 2.9, t: 'eeeae0', tb: .1, sp: 2.9 });
H('Un 3', { w: 'f1f1ed', bal: 1, pb: '9a9da0', ww: 1.4, sp: 3.1, bl: '8e9294' });
H('Un 5', { w: 'f2f2f0', fr: 2, ww: 2.1, y0: .5, sp: 4, k: 0 });
H('Un 7', { w: '84786c', ww: 1.6, sp: 3.4, fr: 2 });
H('Un 4 2', { w: 'f2f2f0', fr: 1, bl: '9a9da0', bq: .5, ww: 1.8, y0: .1, y1: 2.4, sp: 3.4 });
H('Sc 1', { w: 'f0eee6', sp: 3, bl: '8e9294' });
// ---- Mettlenstrasse, Niederaemterstrasse, Olten ----
H('Na 1', { w: 'dee6b4', s: '3a3e3c', t: 'd0d2bc', p: 'a4a69a', ph: .5, ww: 1.2, sp: 2.9, bal: 1, pb: '8494a4' });
H('Mh 3a 3b 3c', { f: 'SW', w: 'f0c49a', k: 3, band: 'f8f6f0', ww: 2, y0: .1, sp: 3.4 }); H('Mh 3a 3b 3c', { w: 'f8f6f0', k: 3, ww: 1.4, sp: 3.2, bl: '9a9da0' });
H('Mh 1a 1b 1c', { f: 'SW', w: 'ceb092', k: 3, band: 'd8d9d4', ww: 2, y0: .1, sp: 3.4 }); H('Mh 1a 1b 1c', { w: 'ceb092', k: 3, ww: 1.4, sp: 3.2 });
H('Mh 2 2a', { w: 'f1e8c4', k: 3, ww: 1.5, sp: 3.2, bal: 1, pb: 'f2f1ea' });
H('Mh 4', { f: 'SW', w: 'f0f0ec', k: 3, bl: 'b0323a', bq: .3, band: 'e6e6e2', ww: 2, y0: .1, sp: 3.4 }); H('Mh 4', { w: 'f0f0ec', k: 3, ww: 1.4, sp: 3.2 });
H('Mh 5 7', { w: 'b2aaa0', m: PLATTE, k: 3, ww: 1.5, sp: 3.1, bal: 1, pb: 'c8c2b8' });
H('Ho 10', { w: '5c4440', m: QUER, s: 'b0302e', t: 'e8e4dc', tb: .06, p: 'b4b0a8', ph: .7, sp: 3, bal: 1, pb: '6a4c40' });
H('Ho 6 6a', { w: 'eee2aa', s: '7a5a42', p: 'b0aa98', ph: .6, sp: 2.9 });

// Texel je Zeile: Farben als sRGB-Bytes
const W = 9, lin = v => v ** 2.2;
// Fotofarbe an die Bildausgabe anpassen: die Tonwertkurve verstaerkt Buntheit, darum hier etwas zuruecknehmen
export const hex = h => { const c = [0, 2, 4].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)), l = c[0] * .3 + c[1] * .55 + c[2] * .15; return c.map(v => Math.round(255 * Math.min(1, (l + (v - l) * .76) * 1.08) ** (1 / 2.2))); };
export function floors(o, eave) { if (o.n) return [o.n, Math.min(3.3, (eave + .25) / o.n)]; const a = Math.floor((eave + .251) / 2.8), b = Math.floor((eave + .251) / 2.55), rows = Math.max(1, a, b); return [rows, b > a && b > 1 ? (eave + .25) / b : 2.8]; }
for (const o of LOOK) o.fl = (o.band ? BAND : 0) + (o.fr === 1 ? DUNKEL : o.fr === 2 ? BRAUN : 0) + (o.bal ? BALKON : 0) + (o.feld ? FELD : 0);
export const pbC = o => o.band || o.pb || 'd6d4ce';
export function lookTexture() {
  const d = new Uint8Array(W * LOOK.length * 4);
  LOOK.forEach((o, r) => {
    const px = (i, c, a) => d.set([...c, a], (r * W + i) * 4), z = '000000';
    px(0, hex(o.w), o.m); px(1, hex(o.s || z), o.s ? 255 : 0); px(2, hex(o.t || z), o.t ? Math.round((o.tb ?? .11) * 100) : 0); px(3, hex(o.p), Math.round(o.ph * 50));
    px(4, hex(o.bl || '6c6c66'), Math.round((o.bl ? o.bq : .15) * 255)); px(5, hex(o.pn || o.gurt || pbC(o)), o.pn ? 255 : 0); px(6, hex(o.up || z), o.upm || 0);
    px(7, [o.up ? o.upv === 'g' ? 255 : Math.round(o.upv * 40) : 0, Math.round(o.ww * 50), Math.round(o.y0 * 50)], Math.round(o.y1 * 50)); px(8, [Math.round(o.sp * 40), o.fl, (o.gurt ? 1 : 0) + (o.n || 0) * 2], 255);
  });
  const t = new THREE.DataTexture(d, W, LOOK.length); t.needsUpdate = true; return t;
}

// Waende den Zeilen zuordnen; g sind die Wandgruppen aus house.js
export function assign(world, groups) {
  const b = world.b;
  // Waende reichen bis zum tiefsten Punkt unter das Gelaende: Hoehe 0 auf den Boden davor legen, sonst stecken Tueren und Fenster darin
  for (const g of groups) { if (g.ov === 1 || g.kd % 10 > 3.5 || g.len < 1.5) continue; let y = 0; for (const f of [.2, .5, .8]) y += world.height(g.ox - g.nz * g.len * f + g.nx * .6, g.oz + g.nx * g.len * f + g.nz * .6) / 3; const d = Math.round(Math.min(y - g.oy, g.eave - 2.3) * 100); if (d < 25) continue; g.oy += d / 100; g.eave -= d / 100; for (const i of g.i) for (let v = i; v < i + 3; v++) { b.wall[v * 4 + 1] -= d; b.wall[v * 4 + 3] -= d; } }
  for (const g of groups) if (g.kd === 4 && Math.hypot(g.ox - g.nz * g.len / 2 - 1076.6, g.oz + g.nx * g.len / 2 - 595.8) < 1) for (const i of g.i) for (let v = i; v < i + 3; v++) b.kind[v * 2] = 84;      // Kirchengiebel: brauner Putz, keine Fenster
  const byKey = new Map(); LOOK.forEach((o, i) => o.keys.forEach(k => (byKey.get(k) || byKey.set(k, []).get(k)).push(i)));
  const polys = []; for (const [k, l] of byKey) for (const s of UM[k] || []) { const p = s.map(v => v / 10); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); } polys.push({ p, l, k, x0, x1, z0, z1 }); }
  for (const o of LOOK) if (o.box) { const [x0, z0, x1, z1] = o.box; polys.push({ p: [x0, z0, x1, z0, x1, z1, x0, z1], l: byKey.get(o.keys[0]), x0, x1, z0, z1 }); }
  const cell = new Map(); for (const q of polys) for (let i = q.x0 - 2 >> 4; i <= q.x1 + 2 >> 4; i++) for (let j = q.z0 - 2 >> 4; j <= q.z1 + 2 >> 4; j++) { const c = i + ',' + j; (cell.get(c) || cell.set(c, []).get(c)).push(q); }
  const sd = (p, x, z) => { let m = 1e9, ins = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ax = p[j], az = p[j + 1], dx = p[i] - ax, dz = p[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(ax + dx * t - x, az + dz * t - z)); if (p[i + 1] > z !== az > z && x < -dx * (z - p[i + 1]) / (az - p[i + 1]) + p[i]) ins = !ins; } return ins ? -m : m; };
  let n = 0; for (const g of groups) {
    if (g.ov === 1 || g.kd % 10 > 3.5) continue; const vote = new Map();
    for (const f of [.15, .5, .85]) { const u = g.len * f, x = g.ox - g.nz * u - g.nx * .7, z = g.oz + g.nx * u - g.nz * .7; let bq = null, bd = .45; for (const q of cell.get((x >> 4) + ',' + (z >> 4)) || []) { const d = sd(q.p, x, z); if (d < bd) { bd = d; bq = q; } } if (bq) vote.set(bq, (vote.get(bq) || 0) + 1); }
    const q = [...vote].sort((a, c) => c[1] - a[1])[0]; if (!q || q[1] < 2) continue;
    const dir = Math.abs(g.nx) > Math.abs(g.nz) ? g.nx > 0 ? 'E' : 'W' : g.nz > 0 ? 'S' : 'N', mx = g.ox - g.nz * g.len / 2, r = q[0].l.find(i => { const o = LOOK[i]; return (!o.f || o.f.includes(dir)) && !(mx < o.x0) && !(mx > o.x1); }); if (r === undefined) continue;
    const o = LOOK[r], annex = g.kd % 10 === 1, kd = (g.kd > 9.5 ? 10 : 0) + (o.k !== undefined && !annex ? o.k : g.kd % 10); g.kd = kd; g.ov = 2; g.seed = r; for (const i of g.i) for (let v = i; v < i + 3; v++) { b.kind[v * 2] = 40 + kd; b.kind[v * 2 + 1] = r; } n++;
  }
  return n;
}
