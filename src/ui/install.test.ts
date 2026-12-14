import { describe, expect, it } from 'vitest';
import { shouldOfferInstall, type InstallContext } from './install';

const safariTab: InstallContext = { standalone: false, displayStandalone: false, appleTouch: true, dismissed: false };

describe('the Home Screen note', () => {
  it('is offered in a Safari tab on an iPhone', () => {
    expect(shouldOfferInstall(safariTab)).toBe(true);
  });

  it('is never offered from the Home Screen', () => {
    expect(shouldOfferInstall({ ...safariTab, standalone: true })).toBe(false);
    expect(shouldOfferInstall({ ...safariTab, displayStandalone: true })).toBe(false);
  });

  it('stays away once dismissed', () => {
    expect(shouldOfferInstall({ ...safariTab, dismissed: true })).toBe(false);
  });

  it('is not offered on a desktop browser', () => {
    expect(shouldOfferInstall({ ...safariTab, standalone: undefined, appleTouch: false })).toBe(false);
  });
});
