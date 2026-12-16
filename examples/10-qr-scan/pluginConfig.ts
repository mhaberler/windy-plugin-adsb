import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-qr-scan',
    version: '0.1.0',
    title: 'QR code scanner',
    icon: '▦',
    description: 'Take a photo of a QR code, decode it with BarcodeDetector and show its contents.',
    author: 'Michael Haberler',
    repository: 'https://github.com/windycom/windy-plugin-template',
    desktopUI: 'rhpane',
    mobileUI: 'small',
    desktopWidth: 260,
    routerPath: '/qr-scan',
};

export default config;
