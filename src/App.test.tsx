import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import { encodeShare } from './lib/share';
import { emptyShoot, sampleShoot } from './lib/shoot';
import { writeStoredShoot } from './lib/storage';

describe('Callboard app', () => {
  it('opens on a blank call sheet', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Nothing called yet.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open the editor/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /load a sample shoot/i })).toBeInTheDocument();
  });

  it('adds a scene in the editor and shows it in the right place in time', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getAllByRole('button', { name: /^edit$/i })[0]);
    expect(screen.getByRole('heading', { name: 'Edit the sheet' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add the first scene/i }));
    await user.type(screen.getByLabelText('scene 01 description'), 'The rooftop call');
    fireEvent.change(screen.getByLabelText('scene 01 shoot time'), { target: { value: '10:15' } });

    await user.click(screen.getByRole('button', { name: /view the call sheet/i }));

    const rows = screen.getAllByRole('listitem').map((row) => row.textContent ?? '');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toContain('10:15');
    expect(rows[0]).toContain('The rooftop call');
    expect(rows[0]).toContain('Scene 01');
  });

  it('builds a share link and closes the dialog with Escape', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /^share$/i }));
    const dialog = screen.getByRole('dialog', { name: 'Send the call sheet' });
    expect(dialog).toBeInTheDocument();

    const link = screen.getByLabelText('Share link') as HTMLInputElement;
    expect(link.value).toContain('#c.');
    expect(link.value.startsWith(window.location.origin)).toBe(true);
    // Blank sheet warns about missing header details — that's expected.
    expect(screen.getByText(/Missing title/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^copy$/i }));
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('warns before sharing a sheet whose header details are still empty', async () => {
    const user = userEvent.setup();
    writeStoredShoot(emptyShoot());
    render(<App />);

    await user.click(screen.getByRole('button', { name: /^share$/i }));
    const warning = screen.getByRole('note');
    expect(warning).toHaveTextContent('Missing title, date, location and general call.');
    expect(warning).toHaveTextContent('Untitled shoot');
    // The link is still available — this is a nudge, not a block.
    expect((screen.getByLabelText('Share link') as HTMLInputElement).value).toContain('#c.');
  });

  it('parses freeform notes on-device, shows the rows before adding, then adds them', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('not found', { status: 404 }));
    render(<App />);

    await user.click(screen.getAllByRole('button', { name: /^edit$/i })[0]);
    await user.click(screen.getByRole('button', { name: /try an example/i }));
    await user.click(screen.getByRole('button', { name: /parse with ai/i }));

    const preview = await screen.findByRole('list', { name: 'Parsed preview' });
    const rows = within(preview)
      .getAllByRole('listitem')
      .map((row) => row.textContent ?? '');
    expect(rows).toHaveLength(5);
    expect(rows[0]).toContain('6:15');
    expect(rows[0]).toContain('Cast');
    expect(rows[0]).toContain('Nadia');
    expect(rows[1]).toContain('6:45');
    expect(rows[1]).toContain('Scene 01');
    expect(rows[1]).toContain('rooftop standoff');
    expect(rows[4]).toContain('TBC');
    expect(rows[4]).toContain('Scene 03');
    expect(rows[4]).toContain('kitchen argument');
    expect(screen.getByText(/parsed on this device/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add to sheet/i }));
    expect(screen.getByText(/Added 3 scenes and 2 cast members/i)).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /view the call sheet/i })[0]);
    const sheetRows = screen.getAllByRole('listitem').map((row) => row.textContent ?? '');
    expect(sheetRows.some((text) => text.includes('Nadia') && text.includes('6:15'))).toBe(true);
    expect(sheetRows.some((text) => text.includes('kitchen argument'))).toBe(true);
    // Starting blank, no clash: new scenes keep their parsed numbers.
    expect(sheetRows.some((text) => text.includes('Scene 01') && text.includes('rooftop standoff'))).toBe(true);
  });

  it('opens a shared link read-only and copies it into the editor', async () => {
    const user = userEvent.setup();
    const shared = sampleShoot(new Date(2026, 11, 17));
    shared.title = 'Shared Cut';
    window.location.hash = `#${encodeShare(shared)}`;

    render(<App />);

    expect(screen.getByText(/viewing a shared call sheet/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Shared Cut' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^share$/i })).not.toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /edit a copy/i })[0]);
    expect(screen.getByRole('heading', { name: 'Edit the sheet' })).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    expect(screen.getByDisplayValue('Shared Cut')).toBeInTheDocument();
  });
});
