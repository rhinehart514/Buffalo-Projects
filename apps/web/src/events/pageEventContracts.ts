export interface PageBlock {
  /** The heading line's text, or null for a list item, row, or preamble. */
  heading: string | null;
  /** The block's Markdown, lines as they appear on the page. */
  text: string;
}
