import * as THREE from 'three';
import { bookAccessory } from '../../core/accessories';
import { accessorySettings, type OrbConfig } from '../../core/catalog';
import { surfaceZ } from './geometry';

/**
 * An authentic open magic book in an active reading posture:
 * - Hardcover casing, spine and metallic corner accents FACE OUTWARD (+Z / toward the viewer).
 * - Thick parchment pages block FACES INWARD (-Z / toward the character's face & body).
 * - Book is opened in a natural V-shape with the spine at the front-center,
 *   angled gracefully so the character gazes directly into the open pages.
 */
export function createBook(config: OrbConfig) {
  const book = bookAccessory(config);
  if (!book) return undefined;

  const group = new THREE.Group();
  group.name = 'magic_book';
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const settings = accessorySettings(config);

  const side = book.side;
  const unit = 0.035 * book.scale;
  const clearance = config.material.id === 'fur' ? 0.16 : 0.06;

  let x: number, y: number, z: number;
  if (book.handCenter) {
    const hx = (book.handCenter[0] - 50) * 0.035;
    const hy = (50 - book.handCenter[1]) * 0.035;
    const hz = 0.14 + settings.handsZ * 0.035;
    x = hx + settings.bookX * 0.035;
    y = hy + 0.05 * book.scale + settings.bookY * 0.035;
    z = hz + 0.06 + settings.bookZ * 0.035;
  } else {
    const [bx, by] = book.anchor;
    x = (bx - 50) * 0.035;
    y = (50 - by) * 0.035;
    const pageT = 1.1 * unit;
    const behind = Math.max(
      ...[-4, 0, 4].flatMap(dx =>
        [-5, 0, 5].map(dy =>
          surfaceZ(x + dx * unit, y + dy * unit, config.shape.depth, config.shape.id)
        )
      )
    );
    z = behind + clearance + pageT * 1.35 + settings.bookZ * 0.035;
  }

  // Book dimensions
  const coverW = 6.6 * unit;      // width of each cover wing
  const coverH = 10.4 * unit;     // total height
  const coverThick = 0.24 * unit; // hardcover board thickness
  const pageT = 1.1 * unit;       // thickness of parchment page block
  const openAngle = 22 * Math.PI / 180; // V-shape wing angle opening inward toward character

  // Materials
  const coverMaterial = new THREE.MeshStandardMaterial({
    color: book.color,
    roughness: 0.52,
    metalness: 0.05,
  });
  const pagesMaterial = new THREE.MeshStandardMaterial({
    color: book.pagesColor,
    roughness: 0.94,
    metalness: 0.0,
  });
  const ribbonMaterial = new THREE.MeshStandardMaterial({
    color: '#d32f2f',
    roughness: 0.35,
    metalness: 0.08,
  });
  const goldMaterial = new THREE.MeshStandardMaterial({
    color: '#e8b03e',
    roughness: 0.26,
    metalness: 0.85,
  });
  const inkMaterial = new THREE.MeshBasicMaterial({
    color: '#3d3028',
    opacity: 0.45,
    transparent: true,
  });
  materials.push(coverMaterial, pagesMaterial, ribbonMaterial, goldMaterial, inkMaterial);

  // =========================================================================
  // 1. HARDCOVER CASING & SPINE (Facing OUTWARD +Z towards the viewer)
  // =========================================================================

  // Central Curved Spine (front-center, protruding outward)
  const spineR = 0.85 * unit;
  const spineGeom = new THREE.CylinderGeometry(
    spineR,
    spineR,
    coverH,
    16,
    1,
    true,
    -Math.PI * 0.35,
    Math.PI * 0.7
  );
  spineGeom.translate(0, 0, coverThick * 0.4);
  const spine = new THREE.Mesh(spineGeom, coverMaterial);
  spine.name = 'book_spine';
  group.add(spine);
  geometries.push(spineGeom);

  // Classical Spine Raised Bands (3 binding ribs along the outward spine)
  const ribGeom = new THREE.TorusGeometry(spineR * 1.05, 0.11 * unit, 8, 16, Math.PI * 0.7);
  ribGeom.rotateZ(Math.PI / 2);
  ribGeom.translate(0, 0, coverThick * 0.4);
  geometries.push(ribGeom);

  [-coverH * 0.28, 0, coverH * 0.28].forEach((ribY, i) => {
    const rib = new THREE.Mesh(ribGeom, coverMaterial);
    rib.name = `book_spine_rib_${i}`;
    rib.position.y = ribY;
    group.add(rib);
  });

  // Left Cover Wing (faces outward +Z, sweeps back-left)
  const leftCoverGeom = new THREE.BoxGeometry(coverW, coverH, coverThick);
  leftCoverGeom.translate(-coverW * 0.5, 0, 0);
  leftCoverGeom.rotateY(-openAngle);
  leftCoverGeom.translate(-0.15 * unit, 0, 0);
  const leftCover = new THREE.Mesh(leftCoverGeom, coverMaterial);
  leftCover.name = 'book_cover_left';
  group.add(leftCover);
  geometries.push(leftCoverGeom);

  // Right Cover Wing (faces outward +Z, sweeps back-right)
  const rightCoverGeom = new THREE.BoxGeometry(coverW, coverH, coverThick);
  rightCoverGeom.translate(coverW * 0.5, 0, 0);
  rightCoverGeom.rotateY(openAngle);
  rightCoverGeom.translate(0.15 * unit, 0, 0);
  const rightCover = new THREE.Mesh(rightCoverGeom, coverMaterial);
  rightCover.name = 'book_cover_right';
  group.add(rightCover);
  geometries.push(rightCoverGeom);

  // Gold Corners on the outward-facing cover wings
  const cornerW = 1.25 * unit;
  const cornerGeom = new THREE.BoxGeometry(cornerW, cornerW, coverThick * 1.35);
  geometries.push(cornerGeom);

  // Left cover corners
  const leftCorners = [
    [-coverW * 0.95, coverH * 0.46],
    [-coverW * 0.95, -coverH * 0.46],
  ] as const;
  leftCorners.forEach(([cx, cy], i) => {
    const c = new THREE.Mesh(cornerGeom, goldMaterial);
    c.name = `book_corner_${i}`;
    c.position.set(cx, cy, 0);
    c.rotation.y = -openAngle;
    c.position.z += coverThick * 0.15;
    group.add(c);
  });

  // Right cover corners
  const rightCorners = [
    [coverW * 0.95, coverH * 0.46],
    [coverW * 0.95, -coverH * 0.46],
  ] as const;
  rightCorners.forEach(([cx, cy], i) => {
    const c = new THREE.Mesh(cornerGeom, goldMaterial);
    c.name = `book_corner_${i + 2}`;
    c.position.set(cx, cy, 0);
    c.rotation.y = openAngle;
    c.position.z += coverThick * 0.15;
    group.add(c);
  });

  // Filigree borders on the exterior cover wings (visible to the viewer)
  const borderW = coverW * 0.78;
  const borderH = coverH * 0.82;

  // Left cover border
  const lBorderGeom = new THREE.BoxGeometry(borderW, borderH, 0.03 * unit);
  lBorderGeom.translate(-coverW * 0.52, 0, coverThick * 0.52);
  lBorderGeom.rotateY(-openAngle);
  const lBorder = new THREE.Mesh(lBorderGeom, goldMaterial);
  lBorder.name = 'book_cover_border_left';
  group.add(lBorder);
  geometries.push(lBorderGeom);

  // Right cover border
  const rBorderGeom = new THREE.BoxGeometry(borderW, borderH, 0.03 * unit);
  rBorderGeom.translate(coverW * 0.52, 0, coverThick * 0.52);
  rBorderGeom.rotateY(openAngle);
  const rBorder = new THREE.Mesh(rBorderGeom, goldMaterial);
  rBorder.name = 'book_cover_border_right';
  group.add(rBorder);
  geometries.push(rBorderGeom);

  // =========================================================================
  // 2. PARCHMENT PAGES BLOCK (Facing INWARD -Z towards character for reading)
  // =========================================================================
  const pageW = coverW * 0.94;
  const pageH = coverH * 0.94;

  // Left Page Block (inside the left cover, facing -Z toward character)
  const leftPagesGeom = new THREE.BoxGeometry(pageW, pageH, pageT);
  leftPagesGeom.translate(-pageW * 0.5, 0, -pageT * 0.5);
  leftPagesGeom.rotateY(-openAngle * 0.92);
  leftPagesGeom.translate(-0.12 * unit, 0, -coverThick * 0.5);
  const leftPages = new THREE.Mesh(leftPagesGeom, pagesMaterial);
  leftPages.name = 'book_pages_left';
  group.add(leftPages);
  geometries.push(leftPagesGeom);

  // Right Page Block (inside the right cover, facing -Z toward character)
  const rightPagesGeom = new THREE.BoxGeometry(pageW, pageH, pageT);
  rightPagesGeom.translate(pageW * 0.5, 0, -pageT * 0.5);
  rightPagesGeom.rotateY(openAngle * 0.92);
  rightPagesGeom.translate(0.12 * unit, 0, -coverThick * 0.5);
  const rightPages = new THREE.Mesh(rightPagesGeom, pagesMaterial);
  rightPages.name = 'book_pages_right';
  group.add(rightPages);
  geometries.push(rightPagesGeom);

  // Reading lines inscribed on the inward/upward facing page blocks
  [-pageH * 0.28, -pageH * 0.1, pageH * 0.08, pageH * 0.26].forEach((lineY, idx) => {
    // Left page line
    const lGeom = new THREE.BoxGeometry(pageW * 0.72, 0.08 * unit, 0.02 * unit);
    lGeom.translate(-pageW * 0.5, 0, 0);
    lGeom.rotateY(-openAngle * 0.92);
    lGeom.translate(-0.12 * unit, lineY, -coverThick * 0.5 - pageT * 1.01);
    const lLine = new THREE.Mesh(lGeom, inkMaterial);
    lLine.name = `book_text_left_${idx}`;
    group.add(lLine);
    geometries.push(lGeom);

    // Right page line
    const rGeom = new THREE.BoxGeometry(pageW * 0.72, 0.08 * unit, 0.02 * unit);
    rGeom.translate(pageW * 0.5, 0, 0);
    rGeom.rotateY(openAngle * 0.92);
    rGeom.translate(0.12 * unit, lineY, -coverThick * 0.5 - pageT * 1.01);
    const rLine = new THREE.Mesh(rGeom, inkMaterial);
    rLine.name = `book_text_right_${idx}`;
    group.add(rLine);
    geometries.push(rGeom);
  });

  // =========================================================================
  // 3. SILK RIBBON BOOKMARK (drapes over the outward spine gracefully)
  // =========================================================================
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, pageH * 0.42, -pageT * 0.4),
    new THREE.Vector3(0, pageH * 0.45, coverThick * 0.6),
    new THREE.Vector3(0.15 * unit, pageH * 0.1, coverThick * 0.9),
    new THREE.Vector3(0.28 * unit, -pageH * 0.35, coverThick * 0.95),
    new THREE.Vector3(0.42 * unit, -pageH * 0.68, coverThick * 0.85),
    new THREE.Vector3(0.35 * unit, -pageH * 0.92, coverThick * 0.65),
  ]);
  const ribbonGeom = new THREE.TubeGeometry(ribbonCurve, 24, 0.16 * unit, 8, false);
  const ribbon = new THREE.Mesh(ribbonGeom, ribbonMaterial);
  ribbon.name = 'book_ribbon';
  group.add(ribbon);
  geometries.push(ribbonGeom);

  // =========================================================================
  // 4. NATURAL READING POSTURE ORIENTATION (Tilted directly toward eye line)
  // =========================================================================
  // - Hardcover faces OUTWARD / DOWNWARD (+Z / -Y).
  // - Open pages face INWARD / UPWARD directly toward the character's eye line.
  // - Hand tracked: tilts toward eyes from either left or right hand.
  group.position.set(x, y, z);
  if (side === 'right') {
    group.rotation.x = 0.65;
    group.rotation.y = -0.40; // Turn inward toward the character's eyes from right side
    group.rotation.z = 0.16;
  } else {
    group.rotation.x = 0.65;
    group.rotation.y = 0.40;  // Turn inward toward the character's eyes from left side
    group.rotation.z = -0.16;
  }

  return { group, geometries, materials };
}
