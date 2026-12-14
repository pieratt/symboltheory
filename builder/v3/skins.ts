import * as THREE from "three";

/**
 * What a block can be made of. There are more skins than shapes: every shape
 * starts in one of its own, and the last is the sketch as drawn, in flat ink. The metals forget the sketch's colours and keep only
 * which colour was which, so a two-colour sketch becomes a two-metal block.
 * The first is a black chrome: as dark as the ink on the page, and a mirror.
 * One is not lit at all: Grain paints each face with its own run of colour and
 * then roughs the whole of it up, like a print off a tired machine.
 *
 * Nothing here is a picture. The room the metals reflect is worked out, pixel
 * by pixel, from a handful of lamps: it is brighter than white where a lamp is,
 * which is what makes chrome look like chrome.
 */

/** The clock every skin that moves reads. */
export const TIME = { value: 0 };

/** Where a sun that is awake is, in the room, and how strong its light is: none when there is no such sun. Every skin reads it. */
export const SUN = { value: new THREE.Vector4(0, 0, 0, 0) };

type Look = {
  /** How far an end face's normal leans out toward its edges. */
  pillow: number;
  /** How much of the surface colour is the spectrum, and how many times it runs across the block. */
  rainbow?: number;
  bands?: number;
  /** How pale the spectrum is: 0 is full colour, 1 is white. */
  pale?: number;
  /** How far something dark is let up toward grey where it turns away from the viewer, so that a black form has sides. */
  solid?: number;
  /** How rough the grain is. Anything over nothing and the block is painted, not lit. */
  grain?: number;
  /** For a painted block: how much of its colour is kept, and how far it is then turned toward violet. */
  kept?: number;
  violet?: number;
  /** How much it is shaded like a chalk ball: darker toward its edge, and then a pale rim. */
  chalk?: number;
  /** How far a colour in it is just that colour, whatever the light. */
  flat?: number;
  /** How much it is like oil on water: black, with the colours coming up in it where it turns away from the eye. */
  slick?: number;
  /**
   * How bright a ball of it is one of the sweets: each a run of colours out from a bright place on it, after Ben's orbs for Zora, and no
   * two next to each other the same. It is a ball's own colour, so every effect that keeps a sketch's own colours has it (13 December
   * 2026: "the candy has an innate color and its messing with some of the more interesting effects": the balls were one red in each).
   */
  sweet?: number;
};

function dress<T extends THREE.Material>(material: T, look: Look): T {
  const rainbow = look.rainbow ?? 0;
  const bands = look.bands ?? 1;
  const pale = look.pale ?? 0;
  const solid = look.solid ?? 0;
  const grain = look.grain ?? 0;
  const kept = look.kept ?? 1;
  const violet = look.violet ?? 0;
  const chalk = look.chalk ?? 0;
  const flat = look.flat ?? 0;
  const slick = look.slick ?? 0;
  const sweet = look.sweet ?? 0;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSlick = { value: slick };
    shader.uniforms.uSweet = { value: sweet };
    shader.uniforms.uSun = SUN;
    shader.uniforms.uGrain = { value: grain };
    shader.uniforms.uGrainTone = { value: new THREE.Vector2(kept, violet) };
    shader.uniforms.uSolid = { value: solid };
    shader.uniforms.uChalk = { value: chalk };
    shader.uniforms.uFlat = { value: flat };
    shader.uniforms.uPillow = { value: look.pillow };
    shader.uniforms.uRainbow = { value: rainbow };
    shader.uniforms.uBands = { value: bands };
    shader.uniforms.uPale = { value: pale };
    shader.uniforms.uTime = TIME;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec3 pillow;\nattribute vec4 mark;\nuniform float uPillow;\nvarying vec4 vSbMark;\nvarying vec3 vSbAt;\nvarying vec3 vSbN;\nvarying vec2 vSbOut;\nvarying float vSbUnder;\nvarying vec3 vSbRoom;\nvarying vec3 vSbFacing;",
      )
      .replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nobjectNormal = normalize( objectNormal + uPillow * pillow );",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvSbAt = position;\nvSbMark = mark;\nvSbN = normal;\nvSbOut = ( modelViewMatrix * vec4( normal.xy, 0.0, 0.0 ) ).xy;\nvSbRoom = ( modelMatrix * vec4( position, 1.0 ) ).xyz;\nvSbUnder = vSbRoom.z;\nvSbFacing = normalize( mat3( modelMatrix ) * objectNormal );",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float uRainbow;
uniform float uBands;
uniform float uPale;
uniform float uTime;
uniform float uSolid;
uniform float uChalk;
uniform float uFlat;
uniform float uGrain;
uniform vec2 uGrainTone;
uniform float uSlick;
uniform float uSweet;
uniform vec4 uSun;
varying vec4 vSbMark;
varying vec3 vSbAt;
varying vec3 vSbN;
varying vec2 vSbOut;
varying float vSbUnder;
varying vec3 vSbRoom;
varying vec3 vSbFacing;
vec3 sbSpectrum( float t ) {
	return 0.5 + 0.5 * cos( 6.2831853 * ( t + vec3( 0.0, 0.33, 0.67 ) ) );
}
float sbHash( vec2 p ) {
	vec3 q = fract( vec3( p.xyx ) * 0.1031 );
	q += dot( q, q.yzx + 33.33 );
	return fract( ( q.x + q.y ) * q.z );
}
vec3 sbRamp( vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, float t ) {
	vec3 o = mix( a, b, clamp( t / 0.23, 0.0, 1.0 ) );
	o = mix( o, c, clamp( ( t - 0.23 ) / 0.27, 0.0, 1.0 ) );
	o = mix( o, d, clamp( ( t - 0.5 ) / 0.26, 0.0, 1.0 ) );
	return mix( o, e, clamp( ( t - 0.76 ) / 0.24, 0.0, 1.0 ) );
}
/* The sweets. The first two are the orbs as Ben drew them for Zora; the rest are made the same way. */
vec3 sbSweet( float which, float t ) {
	if ( which < 0.5 ) return sbRamp( vec3( 0.275, 0.8, 1.0 ), vec3( 0.482, 0.553, 1.0 ), vec3( 0.675, 0.325, 1.0 ), vec3( 0.722, 0.529, 0.749 ), vec3( 0.722, 0.961, 0.337 ), t );
	if ( which < 1.5 ) return sbRamp( vec3( 1.0, 0.86, 0.9 ), vec3( 1.0, 0.4, 0.6 ), vec3( 1.0, 0.12, 0.3 ), vec3( 0.86, 0.1, 0.36 ), vec3( 1.0, 0.62, 0.0 ), t );
	if ( which < 2.5 ) return sbRamp( vec3( 0.341, 1.0, 0.478 ), vec3( 0.635, 0.965, 0.318 ), vec3( 0.933, 0.933, 0.161 ), vec3( 0.925, 0.753, 0.22 ), vec3( 0.663, 0.075, 0.867 ), t );
	if ( which < 3.5 ) return sbRamp( vec3( 1.0, 1.0, 1.0 ), vec3( 1.0, 0.89, 0.945 ), vec3( 1.0, 0.56, 0.78 ), vec3( 1.0, 0.24, 0.6 ), vec3( 0.16, 0.12, 0.2 ), t );
	if ( which < 4.5 ) return sbRamp( vec3( 1.0, 0.98, 0.86 ), vec3( 1.0, 0.91, 0.29 ), vec3( 1.0, 0.72, 0.0 ), vec3( 1.0, 0.45, 0.0 ), vec3( 1.0, 0.18, 0.63 ), t );
	return sbRamp( vec3( 0.95, 0.85, 1.0 ), vec3( 0.78, 0.49, 1.0 ), vec3( 0.48, 0.17, 1.0 ), vec3( 0.23, 0.05, 0.64 ), vec3( 0.0, 0.83, 1.0 ), t );
}
vec3 sbRun( float t ) {
	vec3 c = mix( vec3( 0.88, 0.15, 0.06 ), vec3( 1.0, 0.44, 0.07 ), smoothstep( 0.0, 0.26, t ) );
	c = mix( c, vec3( 0.93, 0.76, 0.2 ), smoothstep( 0.24, 0.46, t ) );
	c = mix( c, vec3( 0.2, 0.78, 0.44 ), smoothstep( 0.42, 0.64, t ) );
	c = mix( c, vec3( 0.1, 0.55, 0.9 ), smoothstep( 0.62, 0.84, t ) );
	c = mix( c, vec3( 0.2, 0.27, 1.0 ), smoothstep( 0.82, 1.0, t ) );
	return c;
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
if ( uSweet > 0.0 && vSbMark.w > 0.5 && dot( vSbMark.xyz, vSbMark.xyz ) > 0.2 ) {
	/* A ball that is a sweet: its colours run out from a bright place up and to the right on it, to its far edge. */
	vec3 sbBall = normalize( vSbMark.xyz );
	float sbOut = clamp( length( sbBall.xy - vec2( 0.55, 0.49 ) ) / 1.74, 0.0, 1.0 );
	diffuseColor.rgb = uSweet * pow( sbSweet( floor( mod( vSbMark.w - 0.5, 6.0 ) ), sbOut ), vec3( 2.2 ) );
}
if ( uRainbow > 0.0 ) {
	vec3 sbN = normalize( vNormal );
	float sbT = dot( sbN, vec3( 0.62, 0.74, 0.25 ) ) * uBands + vSbAt.x * 0.5 + vSbAt.y * 0.8 + vSbAt.z * 0.35 + uTime * 0.05;
	vec3 sbC = mix( sbSpectrum( sbT ), vec3( 1.0 ), uPale );
	diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 0.15 + sbC, uRainbow );
}
if ( uSolid > 0.0 ) {
	vec3 sbF = normalize( vNormal );
	float sbAway = smoothstep( 0.08, 0.92, 1.0 - abs( sbF.z ) );
	float sbFrom = 0.62 + 0.38 * dot( normalize( sbF.xy + vec2( 0.00001 ) ), vec2( -0.56, 0.83 ) );
	float sbDark = 1.0 - smoothstep( 0.0, 0.08, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) );
	diffuseColor.rgb += uSolid * sbDark * sbAway * sbFrom;
}`,
      )
      .replace(
        "#include <opaque_fragment>",
        `#include <opaque_fragment>
if ( uGrain > 0.0 ) {
	/* An end is a run of colour from left to right: red, orange, green, blue. */
	float sbEnd = smoothstep( 0.2, 0.92, abs( normalize( vSbN ).z ) );
	vec3 sbFace = sbRun( clamp( 0.5 + 0.9 * vSbAt.x + 0.32 * vSbAt.y, 0.0, 1.0 ) );
	sbFace = mix( sbFace, vec3( 0.42, 0.05, 0.03 ), 0.6 * smoothstep( 0.25, 0.95, vSbAt.y - vSbAt.x ) );
	/* A side is violet where it faces right, and all but black where it faces left. */
	vec2 sbD = vSbOut / max( length( vSbOut ), 0.00001 );
	float sbRight = smoothstep( -0.45, 0.65, sbD.x );
	vec3 sbSide = mix( vec3( 0.045, 0.03, 0.035 ), mix( vec3( 0.42, 0.36, 1.0 ), vec3( 0.74, 0.62, 1.0 ), 0.5 + 0.5 * sbD.y ), sbRight );
	sbSide = mix( sbSide, vec3( 0.16, 0.13, 0.7 ), 0.75 * smoothstep( 0.25, 1.0, - sbD.y ) * ( 1.0 - 0.6 * sbRight ) );
	/* And the edge between them is lit: hot on the dark side, pale on the violet. */
	float sbEdge = 1.0 - abs( 2.0 * sbEnd - 1.0 );
	vec3 sbRim = mix( vec3( 1.0, 0.24, 0.08 ), vec3( 0.8, 0.7, 1.0 ), sbRight );
	vec3 sbC = mix( mix( sbSide, sbFace, sbEnd ), sbRim, mix( 0.85, 0.4, sbRight ) * sbEdge );
	sbC = mix( sbC * uGrainTone.x, vec3( 0.6, 0.52, 1.0 ), uGrainTone.y );
	vec2 sbPx = gl_FragCoord.xy + mod( floor( uTime * 9.0 ), 64.0 ) * vec2( 37.0, 17.0 );
	float sbG = 0.6 * sbHash( floor( sbPx ) ) + 0.4 * sbHash( floor( sbPx * 0.5 ) + 61.0 ) - 0.5;
	sbC = sbC * ( 1.0 + uGrain * 0.9 * sbG ) + uGrain * 0.16 * sbG;
	gl_FragColor.rgb = pow( max( sbC, vec3( 0.0 ) ), vec3( 2.2 ) );
}
if ( uFlat > 0.0 ) {
	/* A colour in ink is that colour, where it faces the viewer, and a shade of it where it turns away from the light. */
	float sbKeep = smoothstep( 0.0, 0.08, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) );
	float sbLit = clamp( dot( normalize( vNormal ), vec3( -0.33, 0.52, 0.79 ) ), 0.0, 1.0 );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, diffuseColor.rgb * mix( 0.5, 1.0, smoothstep( 0.0, 0.79, sbLit ) ), uFlat * sbKeep );
}
if ( uChalk > 0.0 ) {
	/* A chalk ball: pale where it faces the light, greyer as it turns away, and a paler rim at its edge. */
	float sbFace = clamp( dot( normalize( vNormal ), vec3( -0.22, 0.3, 0.93 ) ), 0.0, 1.0 );
	float sbOff = sqrt( 1.0 - sbFace * sbFace );
	float sbTone = mix( 1.165, 1.085, smoothstep( 0.0, 0.4, sbOff ) );
	sbTone = mix( sbTone, 0.844, smoothstep( 0.4, 0.82, sbOff ) );
	sbTone = mix( sbTone, 0.9, smoothstep( 0.82, 0.92, sbOff ) );
	sbTone = mix( sbTone, 0.986, smoothstep( 0.92, 1.0, sbOff ) );
	gl_FragColor.rgb = diffuseColor.rgb * sbTone;
}
if ( uSlick > 0.0 ) {
	/* Oil on black. Square to the eye it is a black mirror; where it turns away the colours come up in it, and they run round with the turn of the face. */
	vec3 sbV = normalize( vNormal );
	float sbGlance = 1.0 - abs( sbV.z );
	float sbBand = smoothstep( 0.16, 0.6, sbGlance ) * ( 1.0 - 0.5 * smoothstep( 0.84, 1.0, sbGlance ) );
	vec3 sbOil = sbSpectrum( sbGlance * 1.3 + 0.17 * atan( sbV.y, sbV.x ) + 0.55 * ( vSbAt.x + vSbAt.y ) + uTime * 0.02 );
	/* And whatever light it gives back comes back in the colours of the film, which change across it. */
	float sbLum = dot( gl_FragColor.rgb, vec3( 0.3, 0.59, 0.11 ) );
	vec3 sbFilm = sbSpectrum( 1.5 * ( vSbAt.x - vSbAt.y ) + 0.5 * vSbAt.z + 1.6 * sbGlance + uTime * 0.015 );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, sbLum * ( 0.3 + 1.6 * sbFilm * sbFilm ), 0.85 * uSlick * smoothstep( 0.02, 0.3, sbLum ) );
	gl_FragColor.rgb += uSlick * sbBand * sbOil * sbOil * 0.4;
}
if ( uSun.w > 0.0 && ( uGrain > 0.0 || uFlat > 0.0 || uChalk > 0.0 ) ) {
	/* What is painted and not lit takes the sun's light all the same: warm, on whatever of it faces the sun, and less the further off. */
	vec3 sbTo = uSun.xyz - vSbRoom;
	float sbFar = length( sbTo );
	float sbOn = max( dot( normalize( vSbFacing ), sbTo / max( sbFar, 0.001 ) ), 0.0 );
	gl_FragColor.rgb += uSun.w * vec3( 1.0, 0.72, 0.36 ) * sbOn * ( 0.08 + 0.92 * max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) ) / ( 1.0 + sbFar * sbFar / 90000.0 );
}
/* What has gone a long way down under the page is darker the further down it is: a wall that has sunk through its own ground. */
gl_FragColor.rgb *= exp( min( vSbUnder + 30.0, 0.0 ) / 240.0 );`,
      );
  };
  material.customProgramCacheKey = () => `symbolbuilder|${look.pillow}|${rainbow}|${bands}|${pale}|${solid}|${grain}|${kept}|${violet}|${chalk}|${flat}|${slick}|${sweet}`;
  return material;
}

export type Skin = {
  id: string;
  name: string;
  /** The material for a layer, given which of the sketch's colours it is and what that colour was. */
  material: (slot: number, colour: string) => THREE.Material;
};

function cached(make: (slot: number, colour: string) => THREE.Material, byColour: boolean) {
  const made = new Map<string, THREE.Material>();
  return (slot: number, colour: string) => {
    const key = byColour ? colour : String(Math.min(slot, 2));
    let material = made.get(key);
    if (!material) {
      material = make(Math.min(slot, 2), colour);
      made.set(key, material);
    }
    return material;
  };
}

const metal = (colour: number, roughness: number, look: Look) =>
  dress(new THREE.MeshStandardMaterial({ color: colour, metalness: 1, roughness, envMapIntensity: 1.15 }), look);

export function makeSkins(): Skin[] {
  return [
    {
      id: "noir",
      name: "Black chrome",
      material: cached(
        (slot) =>
          slot === 0
            ? /* Black, and shinier than a black has any right to be: a dark mirror under a coat of something clear, with oil on it, so that what it reflects comes back in colours. */
              dress(
                new THREE.MeshPhysicalMaterial({
                  color: 0x0e0f13,
                  metalness: 1,
                  roughness: 0.07,
                  clearcoat: 0.7,
                  clearcoatRoughness: 0.03,
                }),
                { pillow: 0.34, solid: 0.22, slick: 1 },
              )
            : slot === 1
              ? metal(0xd8dbe2, 0.08, { pillow: 0.32 })
              : metal(0x6d7078, 0.2, { pillow: 0.32 }),
        false,
      ),
    },
    {
      id: "chrome",
      name: "Chrome",
      material: cached(
        (slot) =>
          slot === 0
            ? metal(0xf4f7ff, 0.04, { pillow: 0.3 })
            : slot === 1
              ? metal(0x1c1e24, 0.16, { pillow: 0.3 })
              : metal(0xc9ccd2, 0.32, { pillow: 0.3 }),
        false,
      ),
    },
    {
      id: "rainbow",
      name: "Rainbow",
      material: cached((slot) => {
        const material = new THREE.MeshPhysicalMaterial({
          color: slot === 1 ? 0x15151c : 0xffffff,
          metalness: 0,
          roughness: 0.22,
          clearcoat: 1,
          clearcoatRoughness: 0.06,
          iridescence: 1,
          iridescenceIOR: 1.9,
          iridescenceThicknessRange: [180, 620],
          envMapIntensity: 1.1,
        });
        return dress(material, { pillow: 0.34, rainbow: slot === 1 ? 0.35 : 0.92, bands: 0.55, pale: slot === 2 ? 0.6 : 0.12 });
      }, false),
    },
    {
      id: "gold",
      name: "Gold",
      material: cached(
        (slot) =>
          slot === 0
            ? metal(0xffc864, 0.09, { pillow: 0.3 })
            : slot === 1
              ? metal(0xf4f5f7, 0.06, { pillow: 0.3 })
              : metal(0x2b2622, 0.2, { pillow: 0.3 }),
        false,
      ),
    },
    {
      id: "gloss",
      name: "Lacquer",
      material: cached(
        (_slot, colour) =>
          dress(
            new THREE.MeshPhysicalMaterial({
              color: colour,
              metalness: 0,
              roughness: 0.3,
              clearcoat: 1,
              clearcoatRoughness: 0.04,
              envMapIntensity: 1,
            }),
            { pillow: 0.26, sweet: 1 },
          ),
        true,
      ),
    },
    {
      /* A candied apple: its colour deep and its own, hardly any of the room in it, and one soft bright spot where the light is. A ball in it is one of a bag of sweets, every one different. */
      id: "candy",
      name: "Candy",
      material: cached(
        (_slot, colour) =>
          dress(
            new THREE.MeshPhysicalMaterial({
              /* Deeper than it was drawn: the lamps here would have it brighter than it was drawn, and a red that is brighter is a thinner red. */
              color: new THREE.Color(colour).multiplyScalar(0.62),
              metalness: 0,
              roughness: 0.7,
              specularIntensity: 0.2,
              clearcoat: 1,
              clearcoatRoughness: 0.28,
              /* Even a little of the room, seen in a red, turns it to salmon. */
              envMapIntensity: 0.02,
            }),
            /* Not pillowed: flat, the parts of a symbol are all one colour. */
            { pillow: 0, sweet: 0.8 },
          ),
        true,
      ),
    },
    {
      id: "satin",
      name: "Satin",
      material: cached(
        (_slot, colour) =>
          dress(
            new THREE.MeshPhysicalMaterial({
              color: colour,
              metalness: 0,
              roughness: 0.5,
              clearcoat: 0.3,
              clearcoatRoughness: 0.35,
              envMapIntensity: 0.45,
            }),
            { pillow: 0.2, sweet: 1 },
          ),
        true,
      ),
    },
    {
      id: "grain",
      name: "Grain",
      material: cached((slot) => {
        const material = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 1, envMapIntensity: 0 });
        material.toneMapped = false;
        return dress(material, { pillow: 0, grain: 1, kept: slot === 1 ? 0.16 : 1, violet: slot === 2 ? 0.72 : 0 });
      }, false),
    },
    {
      id: "holo",
      name: "Holo",
      material: cached((slot) => {
        const material = new THREE.MeshPhysicalMaterial({
          color: slot === 1 ? 0x2a2c33 : 0xffffff,
          metalness: 1,
          roughness: slot === 1 ? 0.14 : 0.05,
          iridescence: 1,
          iridescenceIOR: 2.1,
          iridescenceThicknessRange: [120, 720],
          envMapIntensity: 1.25,
        });
        return dress(material, { pillow: 0.36, rainbow: slot === 1 ? 0.5 : 0.82, bands: 1.5, pale: 0.28 });
      }, false),
    },
    {
      id: "copper",
      name: "Copper",
      material: cached(
        (slot) =>
          slot === 0
            ? metal(0xe58a5c, 0.12, { pillow: 0.3 })
            : slot === 1
              ? metal(0x1c1e24, 0.16, { pillow: 0.3 })
              : metal(0xf4f5f7, 0.06, { pillow: 0.3 }),
        false,
      ),
    },
    {
      id: "chalk",
      name: "Chalk",
      material: cached(
        (_slot, colour) =>
          dress(new THREE.MeshStandardMaterial({ color: colour, metalness: 0, roughness: 1, envMapIntensity: 0.3 }), { pillow: 0, chalk: 1, sweet: 1 }),
        true,
      ),
    },
    {
      id: "ink",
      name: "Ink",
      material: cached(
        (_slot, colour) =>
          dress(new THREE.MeshStandardMaterial({ color: colour, metalness: 0, roughness: 0.7, envMapIntensity: 0 }), {
            pillow: 0,
            /* Nearly every shape is one black. Flat, it is that black; with depth, what faces away from the viewer is a grey. */
            solid: 0.2,
            flat: 1,
            sweet: 1,
          }),
        true,
      ),
    },
  ];
}

type Lamp = {
  /** Where it is, as a direction from the middle of the room. */
  at: [number, number, number];
  /** Half its width and half its height, as tangents. */
  wide: number;
  tall: number;
  /** How soft its edge is, as a share of its size. */
  soft: number;
  colour: [number, number, number];
  power: number;
};

/**
 * The lamps. The viewer looks down -z, so +z is the wall behind them, which is
 * what a face turned square to the viewer reflects.
 */
const LAMPS: Lamp[] = [
  /* The key: a big soft box up and to the left, behind the viewer. */
  { at: [-0.55, 0.62, 0.6], wide: 0.62, tall: 0.42, soft: 0.35, colour: [1, 0.98, 0.95], power: 9 },
  /* A long strip overhead. */
  { at: [0.1, 1, 0.05], wide: 1.3, tall: 0.16, soft: 0.5, colour: [0.95, 0.98, 1], power: 7 },
  /* A fill to the right. */
  { at: [0.85, 0.05, 0.55], wide: 0.2, tall: 0.75, soft: 0.5, colour: [1, 0.96, 0.9], power: 3.2 },
  /* Two thin rims behind the blocks, for the edges. */
  { at: [-1, 0.1, -0.5], wide: 0.09, tall: 1.1, soft: 0.6, colour: [0.85, 0.93, 1], power: 8 },
  { at: [1, 0.25, -0.6], wide: 0.07, tall: 0.9, soft: 0.6, colour: [1, 0.95, 0.9], power: 6 },
  /* Colour, for the fun of it: pink low on the left, cyan on the right, amber underneath. */
  { at: [-0.8, -0.38, 0.5], wide: 0.34, tall: 0.2, soft: 0.6, colour: [1, 0.12, 0.55], power: 4.2 },
  { at: [0.7, 0.5, -0.2], wide: 0.3, tall: 0.22, soft: 0.6, colour: [0.1, 0.8, 1], power: 4.2 },
  { at: [0.15, -0.85, 0.45], wide: 0.5, tall: 0.14, soft: 0.6, colour: [1, 0.55, 0.1], power: 2.6 },
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The room the metals reflect, ready to be lit by. */
export function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const width = 512;
  const height = 256;
  const data = new Uint16Array(width * height * 4);
  const frames = LAMPS.map((lamp) => {
    const at = new THREE.Vector3(...lamp.at).normalize();
    const up = Math.abs(at.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(up, at).normalize();
    const over = new THREE.Vector3().crossVectors(at, right);
    return { lamp, at, right, over };
  });
  const dir = new THREE.Vector3();
  for (let row = 0; row < height; row += 1) {
    const tilt = ((row + 0.5) / height - 0.5) * Math.PI;
    for (let col = 0; col < width; col += 1) {
      const round = ((col + 0.5) / width - 0.5) * Math.PI * 2;
      dir.set(Math.cos(tilt) * Math.cos(round), Math.sin(tilt), Math.cos(tilt) * Math.sin(round));
      /*
       * The room itself is the old chrome sky: white-hot along the horizon and cooling as it climbs, black just
       * under the horizon and warming toward the floor. A face square to the viewer reflects the horizon, so the
       * line falls across it.
       */
      let r: number;
      let g: number;
      let b: number;
      if (dir.y >= 0) {
        const climb = Math.pow(dir.y, 0.6);
        const glow = 2.6 * Math.exp(-(dir.y * dir.y) / 0.01);
        r = 0.92 * (1 - climb) + 0.1 * climb + glow;
        g = 1.0 * (1 - climb) + 0.14 * climb + glow;
        b = 1.14 * (1 - climb) + 0.24 * climb + glow;
      } else {
        const sink = smooth(0, 0.8, -dir.y);
        r = 0.015 + 0.7 * sink;
        g = 0.015 + 0.55 * sink;
        b = 0.02 + 0.42 * sink;
      }
      for (const { lamp, at, right, over } of frames) {
        const toward = dir.dot(at);
        if (toward <= 0.05) continue;
        const x = Math.abs(dir.dot(right) / toward);
        const y = Math.abs(dir.dot(over) / toward);
        const lit =
          (1 - smooth(lamp.wide * (1 - lamp.soft), lamp.wide, x)) * (1 - smooth(lamp.tall * (1 - lamp.soft), lamp.tall, y));
        if (lit <= 0) continue;
        r += lamp.colour[0] * lamp.power * lit;
        g += lamp.colour[1] * lamp.power * lit;
        b += lamp.colour[2] * lamp.power * lit;
      }
      const i = (row * width + col) * 4;
      data[i] = THREE.DataUtils.toHalfFloat(r);
      data[i + 1] = THREE.DataUtils.toHalfFloat(g);
      data[i + 2] = THREE.DataUtils.toHalfFloat(b);
      data[i + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const room = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  room.mapping = THREE.EquirectangularReflectionMapping;
  room.colorSpace = THREE.LinearSRGBColorSpace;
  room.minFilter = THREE.LinearFilter;
  room.magFilter = THREE.LinearFilter;
  room.needsUpdate = true;
  const generator = new THREE.PMREMGenerator(renderer);
  const lit = generator.fromEquirectangular(room).texture;
  generator.dispose();
  room.dispose();
  return lit;
}
