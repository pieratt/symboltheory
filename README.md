# symboltheory

A symbol builder. Take a dot from the dock, pull it apart into a symbol, and pull the symbol out into a block. Then give it a skin (Effects), a nature of its own (Animate) or weight (Weight).

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3010.

## Where things are

- `app/` is the one page and the bare reset it sits on.
- `builder/SymbolBuilder.tsx` is the page itself: the pointer, the tools and the frame loop.
- `builder/geometry.ts` turns a sketch into flat and solid geometry, and cuts one in two.
- `builder/shapes.ts` holds the sketches as path data.
- `builder/skins.ts` holds the Effects materials.
- `builder/physics.ts` is Weight, on Rapier 2D.
