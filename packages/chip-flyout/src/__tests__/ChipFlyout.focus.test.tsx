import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@solidjs/testing-library';
import { createSignal } from 'solid-js';
import { ChipFlyout } from '../ChipFlyout.js';
import { OPTIONS, trigger, panel, setupChipFlyoutTest } from './ChipFlyout.fixtures.js';

setupChipFlyoutTest();

describe('ChipFlyout — focus management', () => {
  const TABS = [
    { id: 'mangadex', label: 'MangaDex' },
    { id: 'local', label: 'Local' },
  ];

  it('moves focus into the search input on open', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onSearchInput={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(document.activeElement).toBe(document.querySelector('.cujuju-cf-search'));
  });

  it('moves focus to the active tab on open when there is no search input', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} tabs={TABS} activeTab="local" />
    ));
    fireEvent.click(trigger(container));
    expect(document.activeElement?.textContent).toBe('Local');
  });

  it('moves focus to the panel itself when it has no search input or tabs', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(document.activeElement).toBe(panel());
  });

  it('restores focus to the trigger when Escape closes the panel', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onSearchInput={() => {}} />
    ));
    fireEvent.click(trigger(container));
    document.querySelector<HTMLInputElement>('.cujuju-cf-search')!.focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger(container));
  });

  it('restores focus to the trigger when the close button closes the panel', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onSearchInput={() => {}} />
    ));
    fireEvent.click(trigger(container));
    const close = document.querySelector<HTMLButtonElement>('.cujuju-glass-menu-close')!;
    close.focus();
    fireEvent.click(close);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger(container));
  });

  it('does not pull focus to the trigger when an outside click closes the panel', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onSearchInput={() => {}} />
    ));
    fireEvent.click(trigger(container));
    document.querySelector<HTMLInputElement>('.cujuju-cf-search')!.focus();
    fireEvent.pointerDown(document.body);
    expect(panel()).toBeNull();
    expect(document.activeElement).not.toBe(trigger(container));
  });

  it('keeps focus in the panel when a controlled parent vetoes the close', () => {
    render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} open={true} onOpenChange={() => {}} onSearchInput={() => {}} />
    ));
    const search = document.querySelector<HTMLInputElement>('.cujuju-cf-search')!;
    search.focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(panel()).not.toBeNull();
    expect(document.activeElement).toBe(search);
  });

  function renderParentControlled() {
    const [open, setOpen] = createSignal(false);
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} open={open()} onOpenChange={setOpen} onSearchInput={() => {}} />
    ));
    return { container, setOpen };
  }

  it('moves focus into the panel on a parent-driven open', () => {
    const { setOpen } = renderParentControlled();
    setOpen(true);
    expect(document.activeElement).toBe(document.querySelector('.cujuju-cf-search'));
  });

  it('restores focus to the trigger on a parent-driven close', () => {
    const { container, setOpen } = renderParentControlled();
    setOpen(true);
    document.querySelector<HTMLInputElement>('.cujuju-cf-search')!.focus();
    setOpen(false);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trigger(container));
  });

  it('does not take focus when mounted open', () => {
    render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} open={true} onOpenChange={() => {}} onSearchInput={() => {}} />
    ));
    expect(panel()).not.toBeNull();
    expect(document.activeElement).toBe(document.body);
  });

  it('skips the search input on a coarse pointer, so no soft keyboard opens', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }) as unknown as MediaQueryList);
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onSearchInput={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(document.activeElement).toBe(panel());
  });
});
