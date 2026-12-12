/* The 3D figurines, once stage3d.js has made them: one picture per
 * silhouette and figure ink, keyed 'shape|#ink', as a short blob: address.
 * render.js lays a picture over the same keyline it has always drawn; until
 * one is here (or with no WebGL at all) it draws the flat print figure. */
export const FIGS = new Map();
