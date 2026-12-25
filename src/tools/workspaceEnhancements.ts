/**
 * Progressive accessibility and state helpers for tool workspaces.
 * Tool logic stays in each suite; this only completes missing labels,
 * accessible names and polite live regions on controls that need them.
 */

const CONTROL_SELECTOR = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), select, textarea';
let generatedId = 0;

function cleanText(value: string | null | undefined): string {
  return (value || '').replace(/\s+/g, ' ').trim();
}

function readableId(value: string): string {
  return cleanText(value.replace(/[-_]+/g, ' '));
}

function getLabelText(root: HTMLElement, control: HTMLElement): string {
  const wrappingLabel = control.closest('label');
  if (wrappingLabel) return cleanText(wrappingLabel.textContent);
  if (control.id) {
    const labels = Array.from(root.querySelectorAll<HTMLLabelElement>('label[for]'));
    const match = labels.find((label) => label.htmlFor === control.id);
    if (match) return cleanText(match.textContent);
  }
  return '';
}

function hasAccessibleName(root: HTMLElement, control: HTMLElement): boolean {
  if (cleanText(control.getAttribute('aria-label'))) return true;
  const labelledBy = control.getAttribute('aria-labelledby');
  if (labelledBy) {
    const hasReference = labelledBy
      .split(/\s+/)
      .some((id) => cleanText(root.querySelector(`#${CSS.escape(id)}`)?.textContent));
    if (hasReference) return true;
  }
  if (getLabelText(root, control)) return true;
  if (control instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(control.type) && cleanText(control.value)) return true;
  return false;
}

function nextId(prefix: string): string {
  generatedId += 1;
  return `${prefix}-${generatedId}`;
}

/** Associate nearby plain labels with their controls and name any unnamed inputs. */
export function enhanceToolWorkspace(root: HTMLElement | null): void {
  if (!root) return;

  // Many legacy forms render a <label> next to a control without htmlFor.
  root.querySelectorAll<HTMLLabelElement>('label').forEach((label) => {
    if (label.htmlFor || label.querySelector(CONTROL_SELECTOR) || !cleanText(label.textContent)) return;
    const target = label.parentElement?.querySelector<HTMLElement>(CONTROL_SELECTOR)
      || label.nextElementSibling?.matches(CONTROL_SELECTOR)
      ? (label.parentElement?.querySelector<HTMLElement>(CONTROL_SELECTOR)
        || (label.nextElementSibling as HTMLElement | null))
      : null;
    if (!target) return;
    if (!target.id) target.id = nextId('nova-control');
    label.htmlFor = target.id;
  });

  root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR).forEach((control) => {
    if (hasAccessibleName(root, control)) return;
    const nearbyLabel = control.parentElement?.querySelector<HTMLLabelElement>('label')
      || control.parentElement?.querySelector<HTMLElement>('span, strong');
    const fallback = cleanText(control.getAttribute('placeholder'))
      || cleanText(control.getAttribute('title'))
      || cleanText(control.getAttribute('name'))
      || cleanText(control.getAttribute('aria-description'))
      || cleanText(nearbyLabel?.textContent)
      || readableId(control.id)
      || (control instanceof HTMLSelectElement ? 'Select option' : control instanceof HTMLTextAreaElement ? 'Text input' : 'Input value');
    control.setAttribute('aria-label', fallback);
  });

  root.querySelectorAll<HTMLButtonElement>('button').forEach((button) => {
    if (cleanText(button.textContent)) return;
    if (cleanText(button.getAttribute('aria-label')) || cleanText(button.getAttribute('aria-labelledby'))) return;
    const fallback = cleanText(button.getAttribute('title')) || readableId(button.id) || 'Tool action';
    button.setAttribute('aria-label', fallback);
  });

  root.querySelectorAll<HTMLAnchorElement>('a').forEach((link) => {
    if (cleanText(link.textContent)) return;
    if (cleanText(link.getAttribute('aria-label')) || cleanText(link.getAttribute('aria-labelledby'))) return;
    const fallback = cleanText(link.getAttribute('title')) || cleanText(link.getAttribute('download')) || 'Open resource';
    link.setAttribute('aria-label', fallback);
  });
}
