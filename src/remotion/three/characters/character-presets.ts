import type { Character3DRole } from '../../../core/schemas/scene3d.schema';

export interface Character3DPreset {
  role: Character3DRole;
  displayName: string;
  skinColor: string;
  noseColor: string;
  lipColor: string;
  hairColor: string;
  beardColor?: string;
  beardSaltPepperColor?: string;
  hasBeard: boolean;
  beardStyle: 'none' | 'full' | 'salt-pepper-chin';
  hasGlasses: boolean;
  glassesStyle: 'round' | 'wayfarer';
  glassesColor: string;
  outfitStyle: 'crewneck' | 'brown-leather-jacket';
  jacketColor?: string;
  shirtColor: string;
  shirtAccentColor: string;
  hasCameraStrap: boolean;
  hairStyle: 'short-fade' | 'modern-spiky' | 'bob-wave' | 'slick-creative' | 'soft-layered';
  eyebrowColor: string;
  eyeIrisColor: string;
}

/**
 * Persistent 3D character cast for FotoAprendizaje Motion AI.
 * The 'photographer' preset is modeled directly on Johnny Mora's real reference photos:
 * warm golden-brown complexion, crisp short fade, matte-black Wayfarer frames,
 * sculpted dark beard with salt-and-pepper chin highlights, camera strap, and brown leather jacket.
 */
export const CHARACTER_3D_PRESETS: Record<Character3DRole, Character3DPreset> = {
  photographer: {
    role: 'photographer',
    displayName: 'Johnny Mora (Fotógrafo)',
    skinColor: '#A9704C',
    noseColor: '#9C6340',
    lipColor: '#8B4D3E',
    hairColor: '#19171A',
    beardColor: '#1B191C',
    beardSaltPepperColor: '#B6BDC6',
    hasBeard: true,
    beardStyle: 'salt-pepper-chin',
    hasGlasses: true,
    glassesStyle: 'wayfarer',
    glassesColor: '#14161B',
    outfitStyle: 'brown-leather-jacket',
    jacketColor: '#6A3B22',
    shirtColor: '#161A22',
    shirtAccentColor: '#FF6B4A',
    hasCameraStrap: true,
    hairStyle: 'short-fade',
    eyebrowColor: '#171518',
    eyeIrisColor: '#241812',
  },
  student: {
    role: 'student',
    displayName: 'Sofía (Estudiante)',
    skinColor: '#DDA480',
    noseColor: '#CE9470',
    lipColor: '#B56D5C',
    hairColor: '#3D2418',
    hasBeard: false,
    beardStyle: 'none',
    hasGlasses: false,
    glassesStyle: 'round',
    glassesColor: '#334155',
    outfitStyle: 'crewneck',
    shirtColor: '#2B5B84',
    shirtAccentColor: '#F59E0B',
    hasCameraStrap: true,
    hairStyle: 'bob-wave',
    eyebrowColor: '#351F14',
    eyeIrisColor: '#4A3122',
  },
  'photoshop-teacher': {
    role: 'photoshop-teacher',
    displayName: 'Profe Alex (Photoshop)',
    skinColor: '#D09672',
    noseColor: '#C28763',
    lipColor: '#A86755',
    hairColor: '#1E1B24',
    beardColor: '#1E1B24',
    hasBeard: false,
    beardStyle: 'none',
    hasGlasses: true,
    glassesStyle: 'round',
    glassesColor: '#38BDF8',
    outfitStyle: 'crewneck',
    shirtColor: '#172554',
    shirtAccentColor: '#38BDF8',
    hasCameraStrap: false,
    hairStyle: 'slick-creative',
    eyebrowColor: '#1A1720',
    eyeIrisColor: '#28364A',
  },
  client: {
    role: 'client',
    displayName: 'Elena (Madre / Cliente)',
    skinColor: '#DDA480',
    noseColor: '#CE9470',
    lipColor: '#B7675B',
    hairColor: '#4B2E1E',
    hasBeard: false,
    beardStyle: 'none',
    hasGlasses: false,
    glassesStyle: 'round',
    glassesColor: '#94A3B8',
    outfitStyle: 'crewneck',
    shirtColor: '#7C2D46',
    shirtAccentColor: '#FBBF24',
    hasCameraStrap: false,
    hairStyle: 'soft-layered',
    eyebrowColor: '#43281A',
    eyeIrisColor: '#4D3222',
  },
};
