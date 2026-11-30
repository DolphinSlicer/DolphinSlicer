// Add primitive: each shape added to the plate as an object named after it.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { expect, test } from '@playwright/test';

test('primitives are added to the plate as objects', { tag: '@browser' }, async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('app')).toHaveAttribute('data-engine-ready', 'yes');
  const rows = page.getByTestId('object-list').locator('li');
  for (const [shape, name] of [
    ['cube', 'Cube'],
    ['cylinder', 'Cylinder'],
    ['sphere', 'Sphere'],
    ['cone', 'Cone'],
    ['disc', 'Disc'],
    ['torus', 'Torus'],
  ] as const) {
    await page.getByTestId('add-primitive').click();
    await page.getByTestId(`menu-primitive-${shape}`).click();
    await expect(rows.last()).toHaveText(name);
  }
  await expect(rows).toHaveCount(6);
});
