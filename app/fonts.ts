import localFont from 'next/font/local';

export const fontGaramond = localFont({
  src: [
    {
      path: './fonts/CormorantGaramond-VariableFont_wght.ttf',
      weight: '400', //can add multiple weights
      style: 'normal',
    },
  ],
  variable: '--font-garamond',
  display: 'swap',
});

export const fontJost = localFont({
  src: [
    {
      path: './fonts/Jost-VariableFont_wght.ttf',
      weight: '400',
      style: 'normal',
    },
  ],
  variable: '--font-jost',
  display: 'swap',
});
