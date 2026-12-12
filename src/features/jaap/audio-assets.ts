import type { AudioSource } from 'expo-audio';

// Local Metro assets. Voice recordings use the built-in mantra IDs in model.ts.
export const jaapAudioAssets: {
  background: AudioSource;
  voices: Readonly<Partial<Record<string, NonNullable<AudioSource>>>>;
} = {
  background: require('../../../assets/jaap/tanpura-loop.mp3'),
  voices: {
    'shiva': require('../../../assets/jaap/voices/shiva.m4a'),
    'ganesh': require('../../../assets/jaap/voices/ganesh.m4a'),
    'radha': require('../../../assets/jaap/voices/radha.m4a'),
    'radha-krishna': require('../../../assets/jaap/voices/radha-krishna.m4a'),
    'krishna': require('../../../assets/jaap/voices/krishna.m4a'),
    'krishna-sharanam': require('../../../assets/jaap/voices/krishna-sharanam.m4a'),
    'vasudeva': require('../../../assets/jaap/voices/vasudeva.m4a'),
    'narayana': require('../../../assets/jaap/voices/narayana.m4a'),
    'govinda-damodara': require('../../../assets/jaap/voices/govinda-damodara.m4a'),
    'hari-om': require('../../../assets/jaap/voices/hari-om.m4a'),
    'jai-shri-ram': require('../../../assets/jaap/voices/jai-shri-ram.m4a'),
    'ram': require('../../../assets/jaap/voices/ram.m4a'),
    'jai-raghunath': require('../../../assets/jaap/voices/jai-raghunath.m4a'),
    'sita-ram': require('../../../assets/jaap/voices/sita-ram.m4a'),
    'ram-ram': require('../../../assets/jaap/voices/ram-ram.m4a'),
    'jai-siya-ram': require('../../../assets/jaap/voices/jai-siya-ram.m4a'),
    'har-har-mahadev': require('../../../assets/jaap/voices/har-har-mahadev.m4a'),
    'jai-bholenath': require('../../../assets/jaap/voices/jai-bholenath.m4a'),
    'shiv-shambhu': require('../../../assets/jaap/voices/shiv-shambhu.m4a'),
    'shambho-shankar': require('../../../assets/jaap/voices/shambho-shankar.m4a'),
    'jai-ganesh': require('../../../assets/jaap/voices/jai-ganesh.m4a'),
    'ganpati-bappa': require('../../../assets/jaap/voices/ganpati-bappa.m4a'),
    'gajanan': require('../../../assets/jaap/voices/gajanan.m4a'),
    'jai-hanuman': require('../../../assets/jaap/voices/jai-hanuman.m4a'),
    'jai-bajrangbali': require('../../../assets/jaap/voices/jai-bajrangbali.m4a'),
    'jai-mata-di': require('../../../assets/jaap/voices/jai-mata-di.m4a'),
    'ambe': require('../../../assets/jaap/voices/ambe.m4a'),
    'durga': require('../../../assets/jaap/voices/durga.m4a'),
    'sherawali-mata': require('../../../assets/jaap/voices/sherawali-mata.m4a'),
    'lakshmi-mata': require('../../../assets/jaap/voices/lakshmi-mata.m4a'),
    'saraswati-mata': require('../../../assets/jaap/voices/saraswati-mata.m4a'),
    'jai-jagannath': require('../../../assets/jaap/voices/jai-jagannath.m4a'),
  },
};
