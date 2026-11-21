export interface Skin {
  name: string;
  palette: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
    textAlt: string;
    highlight: string;
    spectrum: string[];
  };
  fontFamily: string;
  sprites?: {
    mainBg?: string;
    buttons?: string;
  };
}

export const defaultSkin: Skin = {
  name: 'Edge',
  palette: {
    primary: '#00ff00',
    secondary: '#00cc00',
    background: '#0a0a0a',
    text: '#00ff00',
    textAlt: '#00aa00',
    highlight: '#00ffff',
    spectrum: ['#003300', '#00ff00', '#00ffff']
  },
  fontFamily: 'monospace'
};
