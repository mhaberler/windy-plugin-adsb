import type { ExternalPluginConfig } from '@windy/interfaces';

const config: ExternalPluginConfig = {
    name: 'windy-plugin-adsb-mqtt',
    version: '0.1.0',
    title: 'ADS-B via MQTT',
    icon: '✈',
    description: 'Live aircraft from a local ADS-B receiver, Raw Frames decoded in the plugin.',
    author: 'Michael Haberler',
    repository: 'https://github.com/windycom/windy-plugin-template',
    desktopUI: 'rhpane', // required field; this plugin targets the Windy mobile app only
    mobileUI: 'small',
    desktopWidth: 220,
    routerPath: '/adsb-mqtt',
};

export default config;
