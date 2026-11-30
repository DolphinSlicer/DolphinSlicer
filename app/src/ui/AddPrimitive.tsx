// The Objects card's Add primitive button: a menu of shapes, each added to the plate as an object.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { Box, Circle, Cone, Cylinder, Disc, type LucideIcon, Shapes, Torus } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { SupportShape } from '../engine/types';
import { N_, tr } from '../i18n/i18n';
import { addPrimitive } from '../state/primitives';
import { useApp } from '../state/store';
import { SHAPE_NAMES, SUPPORT_SHAPES } from '../state/supportVolumes';
import { ContextMenu } from './PlateToolbar';

const ICONS: Record<SupportShape, LucideIcon> = { cube: Box, cylinder: Cylinder, sphere: Circle, cone: Cone, disc: Disc, torus: Torus };

export function AddPrimitiveButton() {
  const importing = useApp((s) => s.importing);
  const [menu, setMenu] = useState<DOMRect | null>(null);
  const label = tr(N_('Add primitive'));
  return (
    <>
      <button
        type="button"
        className="icon-btn"
        aria-label={label}
        data-tip={label}
        aria-haspopup="menu"
        aria-expanded={!!menu}
        disabled={importing}
        onClick={(e) => setMenu(menu ? null : e.currentTarget.getBoundingClientRect())}
        data-testid="add-primitive"
      >
        <Shapes size={16} />
      </button>
      {/* On the page itself: a card's blur would be what fixed positions are relative to. */}
      {menu &&
        createPortal(
          <ContextMenu
            x={menu.left}
            y={menu.bottom + 4}
            label={label}
            testid="primitive-menu"
            onClose={() => setMenu(null)}
            items={SUPPORT_SHAPES.map((shape) => ({
              id: `primitive-${shape}`,
              label: () => tr(SHAPE_NAMES[shape]),
              keys: '',
              icon: ICONS[shape],
              enabled: () => true,
              run: () => void addPrimitive(shape),
            }))}
          />,
          document.body,
        )}
    </>
  );
}
