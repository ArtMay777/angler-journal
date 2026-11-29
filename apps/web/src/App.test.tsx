import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.tsx';
import type { FishingSession } from './types.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const seedSessions: FishingSession[] = [
  {
    id: 'seed-session-1',
    anglerName: 'Oleksii',
    date: '2026-04-12',
    waterBodyType: 'lake',
    waterBodyName: 'Lake Svityaz',
    caughtFish: [
      { id: 'seed-session-1-fish-1', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 2, totalWeightKg: 3.4 },
      { id: 'seed-session-1-fish-2', fishCategory: 'predatory', fishSpecies: 'perch', fishCount: 7, totalWeightKg: 1.6 },
    ],
  },
  {
    id: 'seed-session-2',
    anglerName: 'Andrii',
    date: '2026-05-17',
    waterBodyType: 'river',
    waterBodyName: 'Dnipro River',
    caughtFish: [
      { id: 'seed-session-2-fish-1', fishCategory: 'non-predatory', fishSpecies: 'carp', fishCount: 3, totalWeightKg: 5.8 },
      { id: 'seed-session-2-fish-2', fishCategory: 'predatory', fishSpecies: 'zander', fishCount: 1, totalWeightKg: 2.1 },
    ],
  },
  {
    id: 'seed-session-3',
    anglerName: 'Maksym',
    date: '2026-05-24',
    waterBodyType: 'pond',
    waterBodyName: 'Quiet Pond',
    caughtFish: [
      { id: 'seed-session-3-fish-1', fishCategory: 'non-predatory', fishSpecies: 'crucian carp', fishCount: 12, totalWeightKg: 4.2 },
      { id: 'seed-session-3-fish-2', fishCategory: 'non-predatory', fishSpecies: 'bream', fishCount: 6, totalWeightKg: 3.7 },
    ],
  },
  {
    id: 'seed-session-4',
    anglerName: 'Ihor',
    date: '2026-06-08',
    waterBodyType: 'lake',
    waterBodyName: 'Blue Lake',
    caughtFish: [
      { id: 'seed-session-4-fish-1', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 1, totalWeightKg: 4.9 },
      { id: 'seed-session-4-fish-2', fishCategory: 'non-predatory', fishSpecies: 'silver carp', fishCount: 2, totalWeightKg: 8.6 },
    ],
  },
  {
    id: 'seed-session-5',
    anglerName: 'Andrii',
    date: '2026-06-22',
    waterBodyType: 'river',
    waterBodyName: 'Desna River',
    caughtFish: [
      { id: 'seed-session-5-fish-1', fishCategory: 'predatory', fishSpecies: 'perch', fishCount: 9, totalWeightKg: 2.3 },
      { id: 'seed-session-5-fish-2', fishCategory: 'non-predatory', fishSpecies: 'carp', fishCount: 1, totalWeightKg: 6.4 },
    ],
  },
];

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: body === null ? undefined : { 'Content-Type': 'application/json' },
  });
}

function mockFetchByRoute(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    return Promise.resolve(handler(url, init));
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function getFormSection() {
  return screen.getByRole('heading', { name: /^(Add fishing session|Edit fishing session)$/ }).closest('section') as HTMLElement;
}

function fillSessionFields(values: Partial<Record<'anglerName' | 'date' | 'waterBodyType' | 'waterBodyName', string>>) {
  const form = getFormSection();
  if (values.anglerName !== undefined) fireEvent.change(within(form).getByLabelText('Your name'), { target: { value: values.anglerName } });
  if (values.date !== undefined) fireEvent.change(within(form).getByLabelText('Date'), { target: { value: values.date } });
  if (values.waterBodyType !== undefined) fireEvent.change(within(form).getByLabelText('Water body type'), { target: { value: values.waterBodyType } });
  if (values.waterBodyName !== undefined) fireEvent.change(within(form).getByLabelText('Water body name'), { target: { value: values.waterBodyName } });
}

function fillRow(index: number, values: Partial<Record<'fishCategory' | 'fishSpecies' | 'fishCount' | 'totalWeightKg', string>>) {
  const form = getFormSection();
  if (values.fishCategory !== undefined) fireEvent.change(within(form).getByLabelText('Fish category', { selector: `#caughtFish-${index}-fishCategory` }), { target: { value: values.fishCategory } });
  if (values.fishSpecies !== undefined) fireEvent.change(within(form).getByLabelText('Fish species', { selector: `#caughtFish-${index}-fishSpecies` }), { target: { value: values.fishSpecies } });
  if (values.fishCount !== undefined) fireEvent.change(within(form).getByLabelText('Fish count', { selector: `#caughtFish-${index}-fishCount` }), { target: { value: values.fishCount } });
  if (values.totalWeightKg !== undefined) fireEvent.change(within(form).getByLabelText('Total weight', { selector: `#caughtFish-${index}-totalWeightKg` }), { target: { value: values.totalWeightKg } });
}

describe('Fishing journal App', () => {
  it('shows loading, then seed sessions and 44 fish / 43.0 kg statistics', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);

    expect(screen.getByText('Loading fishing sessions...')).toBeInTheDocument();
    expect(await screen.findByText('43.0 kg')).toBeInTheDocument();
    expect(screen.getByText('44')).toBeInTheDocument();
    const session = screen.getByTestId('fishing-session-seed-session-1');
    expect(session).toHaveTextContent('12.04.26');
    expect(session).toHaveTextContent(/Your name:\s*Oleksii\s*\|\s*Date:\s*12\.04\.26\s*\|\s*Water body type:\s*Lake/);
    expect(within(session).queryByText('Water body name: Lake Svityaz')).not.toBeInTheDocument();
    expect(screen.queryByText('seed-session-1')).not.toBeInTheDocument();
  });

  it('filters by category with option B row visibility and stats', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fireEvent.change(screen.getByLabelText('Fish category filter'), { target: { value: 'predatory' } });
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('14.3 kg')).toBeInTheDocument();
    expect(screen.queryByTestId('fishing-session-seed-session-3')).not.toBeInTheDocument();
    const session2 = screen.getByTestId('fishing-session-seed-session-2');
    expect(within(session2).getByText('zander')).toBeInTheDocument();
    expect(within(session2).queryByText('carp')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Fish category filter'), { target: { value: 'non-predatory' } });
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('28.7 kg')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Fish category filter'), { target: { value: 'all' } });
    expect(screen.getByText('44')).toBeInTheDocument();
    expect(screen.getByText('43.0 kg')).toBeInTheDocument();
  });

  it('creates a session with multiple fish rows, accepts comma weight, and refetches', async () => {
    let sessions = [...seedSessions];
    let postBody: Record<string, unknown> | undefined;
    const fetchMock = mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(sessions);
      if (url.endsWith('/api/fishing-sessions') && method === 'POST') {
        postBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        expect((postBody.caughtFish as Array<Record<string, unknown>>)[0]).not.toHaveProperty('id');
        const created: FishingSession = {
          id: 'new-session',
          ...(postBody as Omit<FishingSession, 'id'>),
          caughtFish: (postBody.caughtFish as Array<Record<string, unknown>>).map((row, i) => ({ id: `new-row-${i + 1}`, ...row })) as FishingSession['caughtFish'],
        };
        sessions = [...sessions, created];
        return mockJsonResponse(created, 201);
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fillSessionFields({ anglerName: 'New Angler', date: '01.07.26', waterBodyType: 'lake', waterBodyName: 'New Lake' });
    fillRow(0, { fishCategory: 'predatory', fishSpecies: 'pike', fishCount: '1', totalWeightKg: '6,5' });
    fireEvent.click(screen.getByRole('button', { name: 'Add another fish' }));
    fillRow(1, { fishCategory: 'non-predatory', fishSpecies: 'carp', fishCount: '2', totalWeightKg: '3.0' });
    fireEvent.click(screen.getByRole('button', { name: 'Add fishing session' }));

    await screen.findByTestId('fishing-session-new-session');
    expect(fetchMock).toHaveBeenCalledWith('/api/fishing-sessions', expect.objectContaining({ method: 'POST' }));
    expect(postBody?.date).toBe('2026-07-01');
    expect(((postBody?.caughtFish as Array<Record<string, unknown>>)[0].totalWeightKg as number)).toBe(6.5);
  });

  it('removes an extra row and prevents removal of the last row', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    const form = getFormSection();
    expect(within(form).queryByRole('button', { name: 'Remove fish' })).not.toBeInTheDocument();
    fireEvent.click(within(form).getByRole('button', { name: 'Add another fish' }));
    const removeButtons = within(form).getAllByRole('button', { name: 'Remove fish' });
    expect(removeButtons).toHaveLength(2);
    fireEvent.click(removeButtons[1]);
    expect(within(form).queryByLabelText('Fish category', { selector: '#caughtFish-1-fishCategory' })).not.toBeInTheDocument();
    expect(within(form).queryByRole('button', { name: 'Remove fish' })).not.toBeInTheDocument();
  });

  it('scrolls to and focuses the form when Edit is clicked', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      writable: true,
      value: scrollIntoView,
    });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fireEvent.click(within(screen.getByTestId('fishing-session-seed-session-1')).getByRole('button', { name: 'Edit' }));

    expect(scrollIntoView).toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Edit fishing session' })).toHaveFocus();
  });

  it('formats typed Date digits, uses ISO payload, supports calendar and Escape, and prefills edit', async () => {
    let sessions = [...seedSessions];
    let postBody: Record<string, unknown> | undefined;
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(sessions);
      if (url.endsWith('/api/fishing-sessions') && method === 'POST') {
        postBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        const created: FishingSession = {
          id: 'new-session',
          ...(postBody as Omit<FishingSession, 'id'>),
          caughtFish: (postBody.caughtFish as Array<Record<string, unknown>>).map((row, i) => ({ id: `n-${i}`, ...row })) as FishingSession['caughtFish'],
        };
        sessions = [...sessions, created];
        return mockJsonResponse(created, 201);
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    const form = getFormSection();
    const dateInput = within(form).getByLabelText('Date') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '111126' } });
    expect(dateInput.value).toBe('11.11.26');

    fireEvent.click(within(form).getByRole('button', { name: 'Open calendar' }));
    expect(screen.getByRole('dialog', { name: 'Choose date' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Choose date' }), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Choose date' })).not.toBeInTheDocument());

    fireEvent.click(within(form).getByRole('button', { name: 'Open calendar' }));
    fireEvent.click(screen.getByRole('button', { name: '15' }));
    expect(dateInput.value).toMatch(/15\.\d{2}\.\d{2}/);

    fillSessionFields({ anglerName: 'Date Angler', waterBodyType: 'lake', waterBodyName: 'Date Lake' });
    fillRow(0, { fishCategory: 'predatory', fishSpecies: 'pike', fishCount: '1', totalWeightKg: '1' });
    fireEvent.click(within(form).getByRole('button', { name: 'Add fishing session' }));
    await screen.findByTestId('fishing-session-new-session');
    expect(postBody?.date).toMatch(/^\d{4}-\d{2}-15$/);

    fireEvent.click(within(screen.getByTestId('fishing-session-seed-session-1')).getByRole('button', { name: 'Edit' }));
    expect(within(getFormSection()).getByLabelText('Date')).toHaveValue('12.04.26');
  });

  it('edits preserving existing row IDs and adding a new row', async () => {
    let sessions = [...seedSessions];
    let putBody: Record<string, unknown> | undefined;
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(sessions);
      if (url.endsWith('/api/fishing-sessions/seed-session-1') && method === 'PUT') {
        putBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
        const updated = { id: 'seed-session-1', ...(putBody as Omit<FishingSession, 'id'>) } as FishingSession;
        updated.caughtFish = (putBody.caughtFish as Array<Record<string, unknown>>).map((row, i) => ({
          id: typeof row.id === 'string' ? row.id : `new-${i}`,
          fishCategory: row.fishCategory as FishingSession['caughtFish'][number]['fishCategory'],
          fishSpecies: row.fishSpecies as string,
          fishCount: row.fishCount as number,
          totalWeightKg: row.totalWeightKg as number,
        }));
        sessions = sessions.map((s) => (s.id === 'seed-session-1' ? updated : s));
        return mockJsonResponse(updated);
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fireEvent.click(within(screen.getByTestId('fishing-session-seed-session-1')).getByRole('button', { name: 'Edit' }));
    const form = getFormSection();
    expect(within(form).getByLabelText('Your name')).toHaveValue('Oleksii');
    expect(within(form).getByLabelText('Fish species', { selector: '#caughtFish-0-fishSpecies' })).toHaveValue('pike');
    fireEvent.click(within(form).getByRole('button', { name: 'Add another fish' }));
    fillRow(2, { fishCategory: 'non-predatory', fishSpecies: 'carp', fishCount: '1', totalWeightKg: '2.0' });
    fireEvent.click(within(form).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(putBody).toBeDefined());
    const rows = (putBody?.caughtFish as Array<Record<string, unknown>>) ?? [];
    expect(rows[0].id).toBe('seed-session-1-fish-1');
    expect(rows[1].id).toBe('seed-session-1-fish-2');
    expect(rows[2]).not.toHaveProperty('id');
  });

  it('confirms session delete and updates UI', async () => {
    let sessions = [...seedSessions];
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(sessions);
      if (url.endsWith('/api/fishing-sessions/seed-session-1') && method === 'DELETE') {
        sessions = sessions.filter((s) => s.id !== 'seed-session-1');
        return new Response(null, { status: 204 });
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');
    fireEvent.click(within(screen.getByTestId('fishing-session-seed-session-1')).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByTestId('fishing-session-seed-session-1')).not.toBeInTheDocument());
    expect(confirmSpy).toHaveBeenCalledWith('Delete this fishing session? All caught-fish rows inside it will be deleted.');
  });

  it('shows backend inline Date error for field date', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      if (url.endsWith('/api/fishing-sessions') && method === 'POST') {
        return mockJsonResponse({ field: 'date', message: 'Date must be a valid date' }, 400);
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fillSessionFields({ anglerName: 'A', date: '11.11.2', waterBodyType: 'lake', waterBodyName: 'L' });
    fillRow(0, { fishCategory: 'predatory', fishSpecies: 'pike', fishCount: '1', totalWeightKg: '1' });
    fireEvent.click(screen.getByRole('button', { name: 'Add fishing session' }));

    expect(await screen.findByText('Date must be a valid date')).toBeInTheDocument();
  });

  it('shows nested inline API error for caughtFish.0.fishSpecies', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      if (url.endsWith('/api/fishing-sessions') && method === 'POST') {
        return mockJsonResponse({ field: 'caughtFish.0.fishSpecies', message: 'Fish species does not match the selected category' }, 400);
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fillSessionFields({ anglerName: 'A', date: '2026-07-01', waterBodyType: 'lake', waterBodyName: 'L' });
    fillRow(0, { fishCategory: 'predatory', fishSpecies: 'pike', fishCount: '1', totalWeightKg: '1' });
    fireEvent.click(screen.getByRole('button', { name: 'Add fishing session' }));

    expect(await screen.findByText('Fish species does not match the selected category')).toBeInTheDocument();
  });

  it('shows load error/retry and empty states', async () => {
    let calls = 0;
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') {
        calls += 1;
        if (calls === 1) throw new TypeError('Failed to fetch');
        return mockJsonResponse([]);
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    expect(await screen.findByText('Could not load fishing sessions')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('No fishing sessions yet')).toBeInTheDocument();
  });

  it('shows category empty state', async () => {
    const predatoryOnly = seedSessions.filter((s) => s.caughtFish.every((r) => r.fishCategory === 'predatory'));
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(predatoryOnly);
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('5.0 kg');
    fireEvent.change(screen.getByLabelText('Fish category filter'), { target: { value: 'non-predatory' } });
    expect(await screen.findByText('No fishing sessions in this fish category')).toBeInTheDocument();
    expect(screen.getByText('0.0 kg')).toBeInTheDocument();
  });

  it('shows caughtFish.0.id 400 error inline and verbatim', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      if (url.endsWith('/api/fishing-sessions') && method === 'POST') {
        return mockJsonResponse(
          { field: 'caughtFish.0.id', message: 'Caught-fish row ID must belong to this fishing session' },
          400,
        );
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fillSessionFields({ anglerName: 'A', date: '2026-07-01', waterBodyType: 'lake', waterBodyName: 'L' });
    fillRow(0, { fishCategory: 'predatory', fishSpecies: 'pike', fishCount: '1', totalWeightKg: '1' });
    fireEvent.click(screen.getByRole('button', { name: 'Add fishing session' }));

    expect(
      await screen.findByText('Caught-fish row ID must belong to this fishing session'),
    ).toBeInTheDocument();
  });

  it('shows Submitting... and disables submit during unresolved create request', async () => {
    let resolveCreate: ((value: Response) => void) | undefined;
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse(seedSessions);
      if (url.endsWith('/api/fishing-sessions') && method === 'POST') {
        return new Promise<Response>((resolve) => {
          resolveCreate = resolve;
        });
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('43.0 kg');

    fillSessionFields({ anglerName: 'A', date: '2026-07-01', waterBodyType: 'lake', waterBodyName: 'L' });
    fillRow(0, { fishCategory: 'predatory', fishSpecies: 'pike', fishCount: '1', totalWeightKg: '1' });
    fireEvent.click(screen.getByRole('button', { name: 'Add fishing session' }));

    const submittingButton = await screen.findByRole('button', { name: 'Submitting...' });
    expect(submittingButton).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Add fishing session' })).not.toBeInTheDocument();

    resolveCreate?.(
      mockJsonResponse({
        id: 'new-session',
        anglerName: 'A',
        date: '2026-07-01',
        waterBodyType: 'lake',
        waterBodyName: 'L',
        caughtFish: [{ id: 'r1', fishCategory: 'predatory', fishSpecies: 'pike', fishCount: 1, totalWeightKg: 1 }],
      }, 201),
    );

    await screen.findByRole('button', { name: 'Add fishing session' });
  });

  it('keeps previous data and shows Retry when post-mutation refetch fails', async () => {
    let getCalls = 0;
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') {
        getCalls += 1;
        if (getCalls === 1) return mockJsonResponse(seedSessions);
        if (getCalls === 2) throw new TypeError('Failed to fetch');
        return mockJsonResponse(seedSessions);
      }
      if (url.endsWith('/api/fishing-sessions/seed-session-1') && method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<App />);
    await screen.findByText('43.0 kg');

    fireEvent.click(within(screen.getByTestId('fishing-session-seed-session-1')).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Could not load fishing sessions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByTestId('fishing-session-seed-session-1')).toBeInTheDocument();
    expect(screen.getByText('43.0 kg')).toBeInTheDocument();
    expect(screen.getByText('44')).toBeInTheDocument();
  });

  it('clears stale caught-fish row errors when a row is removed', async () => {
    mockFetchByRoute((url, init) => {
      const method = init?.method ?? 'GET';
      if (url.endsWith('/api/fishing-sessions') && method === 'GET') return mockJsonResponse([]);
      if (url.endsWith('/api/fishing-sessions') && method === 'POST') {
        return mockJsonResponse({ field: 'caughtFish.1.fishCount', message: 'Fish count must be an integer of at least 1' }, 400);
      }
      return mockJsonResponse({ message: 'Not found' }, 404);
    });

    render(<App />);
    await screen.findByText('No fishing sessions yet');

    const form = screen.getByRole('region', { name: 'Add fishing session' });
    fireEvent.change(within(form).getByLabelText('Your name'), { target: { value: 'A' } });
    fireEvent.change(within(form).getByLabelText('Date'), { target: { value: '2026-07-01' } });
    fireEvent.change(within(form).getByLabelText('Water body type'), { target: { value: 'lake' } });
    fireEvent.change(within(form).getByLabelText('Water body name'), { target: { value: 'L' } });
    fireEvent.change(within(form).getByLabelText('Fish count', { selector: '#caughtFish-0-fishCount' }), { target: { value: '1' } });
    fireEvent.change(within(form).getByLabelText('Total weight', { selector: '#caughtFish-0-totalWeightKg' }), { target: { value: '1' } });

    fireEvent.click(within(form).getByRole('button', { name: 'Add another fish' }));
    fireEvent.change(within(form).getByLabelText('Fish count', { selector: '#caughtFish-1-fishCount' }), { target: { value: '0' } });
    fireEvent.change(within(form).getByLabelText('Total weight', { selector: '#caughtFish-1-totalWeightKg' }), { target: { value: '1' } });

    fireEvent.click(within(form).getByRole('button', { name: 'Add fishing session' }));

    expect(await within(form).findByText('Fish count must be an integer of at least 1')).toBeInTheDocument();

    fireEvent.click(within(form).getAllByRole('button', { name: 'Remove fish' })[0]);

    expect(within(form).queryByText('Fish count must be an integer of at least 1')).not.toBeInTheDocument();
    expect(document.getElementById('caughtFish-0-fishCount')).not.toHaveAttribute('aria-invalid', 'true');
  });
});
