/** Plan which pages go into which output file for the PDF splitter. */
export interface SplitGroup {
  /** Download name for this output file. */
  name: string;
  /** Zero-based page indices, in output order. */
  indices: number[];
}

/**
 * Build the split plan.
 * - combine: all selected pages go into one file.
 * - separate: one file per selected page.
 */
export function buildSplitGroups(selected: number[], separate: boolean): SplitGroup[] {
  if (selected.length === 0) throw new Error('Select at least one page to split.');
  if (new Set(selected).size !== selected.length) throw new Error('The same page was selected more than once.');

  if (!separate) {
    return [{ name: 'selected-pages.pdf', indices: [...selected] }];
  }

  return selected.map((index) => ({ name: `page-${index + 1}.pdf`, indices: [index] }));
}
