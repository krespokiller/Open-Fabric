// What changes from one business to another. Everything else in this folder takes its look from here.
import { createTheme, type MantineColorsTuple } from '@mantine/core';

export type Look = {
  /** Ten shades of the colour of the business, from the lightest to the darkest. The seventh is the one of the buttons. */
  accent: MantineColorsTuple;
  /** A letter for reading and one for titles. Both come installed: see README. */
  font: string;
  titles: string;
  /** Corners, in pixels: 2 is sober, 14 is friendly. */
  corner: number;
  /** The paper behind everything, by day and by night. */
  paper: { light: string; dark: string };
};

export const themeOf = (look: Look) => createTheme({
  // Red and green are darker than those of Mantine: a word in colour has to be read on paper. A session of the line found it.
  colors: {
    accent: look.accent,
    red: ['#fff5f5', '#ffe3e3', '#ffc9c9', '#ffa8a8', '#ff8787', '#f0605f', '#d9383a', '#c02a2a', '#a6221f', '#7f1a17'],
    teal: ['#e6fcf5', '#c3fae8', '#96f2d7', '#63e6be', '#38d9a9', '#20c997', '#12b886', '#0ca678', '#0b6e55', '#094f3d'],
    green: ['#ebf7f1', '#d3ecdf', '#a8d9c0', '#7ac4a0', '#53b184', '#2f8f62', '#1f7a50', '#196643', '#145338', '#0e3f2a'],
  },
  primaryColor: 'accent', primaryShade: 6, autoContrast: true, luminanceThreshold: 0.18,
  fontFamily: look.font, headings: { fontFamily: look.titles, fontWeight: '650', sizes: { h1: { fontSize: '1.65rem', lineHeight: '1.2' }, h2: { fontSize: '1.15rem', lineHeight: '1.3' } } },
  defaultRadius: look.corner, cursorType: 'pointer', focusRing: 'auto', respectReducedMotion: true,
  other: { paper: look.paper },
  components: {
    Button: { defaultProps: { size: 'md' } }, TextInput: { defaultProps: { size: 'md', withAsterisk: false } }, Select: { defaultProps: { size: 'md', withAsterisk: false } }, NumberInput: { defaultProps: { size: 'md', withAsterisk: false } },
    // The head of a window is not the head of the page: without this, who listens to the page hears two.
    ModalHeader: { defaultProps: { role: 'presentation' } }, DrawerHeader: { defaultProps: { role: 'presentation' } },
    PasswordInput: { defaultProps: { size: 'md', withAsterisk: false } }, Textarea: { defaultProps: { size: 'md', withAsterisk: false, autosize: true, minRows: 2 } }, Paper: { defaultProps: { withBorder: true } },
  },
});

/** A look to begin with. Change it for the one of the business. */
export const LOOK: Look = {
  accent: ['#eef4f1', '#dbe7e1', '#b3cfc1', '#88b59f', '#649f82', '#4d916f', '#1f6b4a', '#195a3e', '#134a32', '#0b3a26'],
  font: "'Figtree Variable', system-ui, sans-serif", titles: "'Bricolage Grotesque Variable', 'Figtree Variable', sans-serif", corner: 10, paper: { light: '#f7f7f4', dark: '#141614' },
};
