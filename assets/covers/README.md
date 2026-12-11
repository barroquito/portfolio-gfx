Sleeve covers baked into the GLB by tools/model-turntable.py: 1024 px crops of each project's key art from RECAP.
The web no longer shows these. It loads public/images/sleeves/JP-00x.webp at runtime (src/scripts/turntable-scene.ts),
because the GLB's ETC1S compression smeared the art. Next GLB rebuild can drop these textures.

Web covers (public/images/sleeves), "duotono de imprenta": a real photo from each project as a bermellón halftone,
Anton title overprinted in ink, Jorge's handwritten number. Sources:
- JP-001 Li-Onna: LI-ONNA/EVENTO SAKE/REEL-FOTOS (frame at 40 %)
- JP-002 F1 Week: SDD/F1 WEEK/ARTES/SDD_ST_F1_02.png
- JP-003 One More: ONE MORE/ARTES/One More_REEL_Sep14.mp4 (frame at 80 %)
- JP-004 Noche: HOUDINNI/ARTES/Houdinni_ST Animada_MACARENA.mp4 (frame at 0.5 s)
- JP-005 BULK: TFG/BURGIR.png
