import { expect, test } from '@playwright/test';

test('angler journal MVP flow: seed list, filter, add, edit, delete', async ({ page }) => {
  await page.goto('/');

  const formSection = page.getByRole('region', { name: /Add fishing session|Edit fishing session/ });
  const statisticsSection = page.getByRole('region', { name: 'Catch statistics' });
  const journalSection = page.getByRole('region', { name: 'Fishing journal' });

  // 1) Fresh seed state
  await expect(page.getByRole('heading', { name: 'Angler Journal' })).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-1')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-2')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-3')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-4')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-5')).toBeVisible();
  await expect(journalSection.getByRole('article')).toHaveCount(5);
  await expect(statisticsSection.getByText('44', { exact: true })).toBeVisible();
  await expect(statisticsSection.getByText('43.0 kg', { exact: true })).toBeVisible();

  // 2) Fish category filter, Option B
  const filter = page.getByLabel('Fish category filter');
  await expect(filter).toHaveValue('all');

  await filter.selectOption('predatory');
  await expect(statisticsSection.getByText('20', { exact: true })).toBeVisible();
  await expect(statisticsSection.getByText('14.3 kg', { exact: true })).toBeVisible();

  const mixedSession = page.getByTestId('fishing-session-seed-session-2');
  await expect(mixedSession).toBeVisible();
  await expect(mixedSession.getByText('zander', { exact: true })).toBeVisible();
  await expect(mixedSession.getByText('carp', { exact: true })).toHaveCount(0);

  await expect(page.getByTestId('fishing-session-seed-session-3')).toHaveCount(0);

  await filter.selectOption('all');
  await expect(statisticsSection.getByText('44', { exact: true })).toBeVisible();
  await expect(statisticsSection.getByText('43.0 kg', { exact: true })).toBeVisible();

  // 3) Create
  await formSection.getByLabel('Your name').fill('E2E Angler');
  await formSection.getByLabel('Date').fill('2026-07-15');
  await formSection.getByLabel('Water body type').selectOption('lake');
  await formSection.getByLabel('Water body name').fill('Test Reservoir');

  await formSection.locator('#caughtFish-0-fishCategory').selectOption('predatory');
  await formSection.locator('#caughtFish-0-fishSpecies').selectOption('pike');
  await formSection.locator('#caughtFish-0-fishCount').fill('2');
  await formSection.locator('#caughtFish-0-totalWeightKg').fill('1.5');

  await formSection.getByRole('button', { name: 'Add another fish' }).click();
  await formSection.locator('#caughtFish-1-fishCategory').selectOption('non-predatory');
  await formSection.locator('#caughtFish-1-fishSpecies').selectOption('carp');
  await formSection.locator('#caughtFish-1-fishCount').fill('3');
  await formSection.locator('#caughtFish-1-totalWeightKg').fill('2.0');

  await formSection.getByRole('button', { name: 'Add fishing session' }).click();

  const createdSession = journalSection.getByRole('article').filter({ hasText: 'Test Reservoir' });
  await expect(createdSession).toBeVisible();
  await expect(createdSession).toContainText('E2E Angler');
  await expect(createdSession).toContainText('15.07.26');
  await expect(createdSession).toContainText('Lake');
  await expect(createdSession).toContainText('Test Reservoir');
  await expect(createdSession).not.toContainText('Water body name: Test Reservoir');
  await expect(createdSession.getByText('pike', { exact: true })).toBeVisible();
  await expect(createdSession.getByText('carp', { exact: true })).toBeVisible();
  await expect(createdSession.getByText('1.5 kg', { exact: true })).toBeVisible();
  await expect(createdSession.getByText('2.0 kg', { exact: true })).toBeVisible();

  await expect(statisticsSection.getByText('49', { exact: true })).toBeVisible();
  await expect(statisticsSection.getByText('46.5 kg', { exact: true })).toBeVisible();

  // 4) Edit
  await createdSession.getByRole('button', { name: 'Edit' }).click();
  await expect(formSection.getByRole('button', { name: 'Save changes' })).toBeVisible();

  await formSection.getByLabel('Your name').fill('Edited Angler');
  await formSection.getByLabel('Date').fill('2026-07-16');
  await formSection.getByLabel('Water body type').selectOption('river');
  await formSection.getByLabel('Water body name').fill('Edited River');

  await formSection.locator('#caughtFish-0-fishSpecies').selectOption('perch');
  await formSection.locator('#caughtFish-0-fishCount').fill('4');
  await formSection.locator('#caughtFish-0-totalWeightKg').fill('2.5');

  await formSection.getByRole('button', { name: 'Save changes' }).click();

  const editedSession = journalSection.getByRole('article').filter({ hasText: 'Edited River' });
  await expect(editedSession).toBeVisible();
  await expect(editedSession).toContainText('Edited Angler');
  await expect(editedSession).toContainText('16.07.26');
  await expect(editedSession).toContainText('River');
  await expect(editedSession).toContainText('Edited River');
  await expect(editedSession).not.toContainText('Water body name: Edited River');
  await expect(editedSession.getByText('perch', { exact: true })).toBeVisible();
  await expect(editedSession.getByText('carp', { exact: true })).toBeVisible();
  await expect(editedSession.getByText('2.5 kg', { exact: true })).toBeVisible();
  await expect(editedSession.getByText('2.0 kg', { exact: true })).toBeVisible();
  await expect(journalSection.getByRole('article').filter({ hasText: 'Test Reservoir' })).toHaveCount(0);

  await expect(statisticsSection.getByText('51', { exact: true })).toBeVisible();
  await expect(statisticsSection.getByText('47.5 kg', { exact: true })).toBeVisible();

  // 5) Delete
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toBe('Delete this fishing session? All caught-fish rows inside it will be deleted.');
    await dialog.accept();
  });
  await editedSession.getByRole('button', { name: 'Delete' }).click();

  await expect(journalSection.getByRole('article').filter({ hasText: 'Edited River' })).toHaveCount(0);
  await expect(page.getByTestId('fishing-session-seed-session-1')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-2')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-3')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-4')).toBeVisible();
  await expect(page.getByTestId('fishing-session-seed-session-5')).toBeVisible();
  await expect(journalSection.getByRole('article')).toHaveCount(5);
  await expect(statisticsSection.getByText('44', { exact: true })).toBeVisible();
  await expect(statisticsSection.getByText('43.0 kg', { exact: true })).toBeVisible();
});
