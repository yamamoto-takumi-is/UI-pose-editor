export interface TexturePreset {
  id: string;
  label: string;
  url: string;
}

export const TEXTURE_PRESETS: readonly TexturePreset[] = [
  {
    id: 'paper',
    label: '紙',
    url: `${import.meta.env.BASE_URL}textures/paper.svg`,
  },
  {
    id: 'stripes',
    label: 'ストライプ',
    url: `${import.meta.env.BASE_URL}textures/stripes.svg`,
  },
  {
    id: 'dots',
    label: 'ドット',
    url: `${import.meta.env.BASE_URL}textures/dots.svg`,
  },
];
