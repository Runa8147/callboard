import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';
import { encodeShare } from './lib/share';
import { sampleShoot } from './lib/shoot';

describe('First Call app', () => {
  it('opens on a time-ordered sample call sheet', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'The Long Way Home' })).toBeInTheDocument();
    expect(screen.getByText('General call')).toBeInTheDocument();
    expect(screen.getByText('7:30')).toBeInTheDocument();
    expect(screen.getByText('Sample shoot.')).toBeInTheDocument();

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(7);
    expect(rows[0]).toHaveTextContent('7:45');
    expect(rows[0]).toHaveTextContent('Maya Chen');
    expect(rows[1]).toHaveTextContent('8:15');
    expect(rows[1]).toHaveTextContent('Scene 01');
    expect(rows[6]).toHaveTextContent('1:45');
    expect(rows[6]).toHaveTextContent('Maya leaves the house for good');
  });

  it('adds a scene in the editor and shows it in the right place in time', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getAllByRole('button', { name: /^edit$/i })[0]);
    expect(screen.getByRole('heading', { name: 'Edit the sheet' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add scene/i }));
    await user.type(screen.getByLabelText('scene 05 description'), 'The rooftop call');
    fireEvent.change(screen.getByLabelText('scene 05 shoot time'), { target: { value: '10:15' } });

    await user.click(screen.getByRole('button', { name: /view the call sheet/i }));

    const rows = screen.getAllByRole('listitem').map((row) => row.textContent ?? '');
    const rooftop = rows.findIndex((text) => text.includes('The rooftop call'));
    expect(rooftop).toBe(4);
    expect(rows[rooftop]).toContain('10:15');
    expect(rows[rooftop - 1]).toContain('The letter arrives');
    expect(rows[rooftop + 1]).toContain('Kitchen argument');
  });

  it('builds a share link and closes the dialog with Escape', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /^share$/i }));
    const dialog = screen.getByRole('dialog', { name: 'Send the call sheet' });
    expect(dialog).toBeInTheDocument();

    const link = screen.getByLabelText('Share link') as HTMLInputElement;
    expect(link.value).toContain('#s1.');
    expect(link.value.startsWith(window.location.origin)).toBe(true);

    await user.click(screen.getByRole('button', { name: /^copy$/i }));
    expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
